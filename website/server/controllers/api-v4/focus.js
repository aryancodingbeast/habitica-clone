import { authWithHeaders } from '../../middlewares/auth';
import { model as User } from '../../models/user';
import { Task, daily as Daily } from '../../models/task';
import { BadRequest, NotFound } from '../../libs/errors';
import { createTasks } from '../../libs/tasks';
import { setNextDue } from '../../libs/tasks/utils';
import { focusDay, focusStatus } from '../../libs/focus';
import { suggestTasks } from '../../libs/taskSuggestions';

const api = {};

api.suggestions = {
  method: 'GET',
  url: '/focus/suggestions',
  middlewares: [authWithHeaders()],
  async handler (req, res) {
    const personal = {
      userId: res.locals.user._id,
      'group.id': { $exists: false },
      'challenge.id': { $exists: false },
    };
    const [active, completed] = await Promise.all([
      Task.find({ ...personal, type: { $in: ['todo', 'daily', 'habit'] }, completed: { $ne: true } })
        .select('text checklist').sort({ createdAt: -1 }).limit(100).lean().exec(),
      Task.find({ ...personal, type: { $in: ['todo', 'daily'] }, completed: true })
        .select('text').sort({ dateCompleted: -1, updatedAt: -1 }).limit(30).lean().exec(),
    ]);
    res.respond(200, suggestTasks(active, completed));
  },
};

function taskTitles (titles, min, max) {
  if (!Array.isArray(titles) || titles.length < min || titles.length > max
    || titles.some(title => typeof title !== 'string' || !title.trim() || title.trim().length > 100)) {
    throw new BadRequest('Enter a title for each task, up to 100 characters.');
  }
  const unique = new Set(titles.map(title => title.trim().toLowerCase()));
  if (unique.size !== titles.length) throw new BadRequest('Give each task a different title.');
  return titles.map(title => title.trim());
}

async function updatePlan (userId, change) {
  const session = await User.startSession();
  try {
    return await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session).exec();
      if (!user) throw new NotFound('User not found.');
      const tasks = await change(user, session);
      return { tasks, focus: focusStatus(user) };
    });
  } finally {
    await session.endSession();
  }
}

api.status = {
  method: 'GET',
  url: '/focus',
  middlewares: [authWithHeaders()],
  async handler (req, res) {
    const { user } = res.locals;
    const status = focusStatus(user);
    if (status.firstLootTaskId && !status.firstLootAt) {
      const starter = await Task.findOne({ _id: status.firstLootTaskId, userId: user._id })
        .select('completed dateCompleted').lean().exec();

      if (!starter) {
        delete status.firstLootTaskId;
      } else if (starter.completed && starter.dateCompleted) {
        await User.updateOne({
          _id: user._id,
          'focus.firstLootTaskId': status.firstLootTaskId,
          'focus.firstLootAt': { $exists: false },
        }, { $set: { 'focus.firstLootAt': starter.dateCompleted } }).exec();
        status.firstLootAt = starter.dateCompleted;
      }
    }
    res.respond(200, status);
  },
};

api.startFirstLoot = {
  method: 'POST',
  url: '/focus/first-loot',
  middlewares: [authWithHeaders()],
  async handler (req, res) {
    const { tasks: selections } = req.body;
    const titles = taskTitles(selections, 1, 3);
    const data = await updatePlan(res.locals.user._id, async (user, session) => {
      if (user.focus.firstLootAt || (user.focus.firstLootTaskId && await Task.exists({
        _id: user.focus.firstLootTaskId,
        userId: user._id,
      }).session(session))) return [];
      const body = titles.map(text => ({ type: 'todo', text, priority: 0.1 }));
      const tasks = await createTasks({ ...req, body }, res, { user, session });
      user.focus.firstLootTaskId = tasks[0]._id;
      await user.save({ session });
      return tasks;
    });
    res.respond(200, data);
  },
};

api.repeatFirstLoot = {
  method: 'POST',
  url: '/focus/first-loot/repeat',
  middlewares: [authWithHeaders()],
  async handler (req, res) {
    const data = await updatePlan(res.locals.user._id, async (user, session) => {
      if (user.focus.repeatTaskId) return [];
      if (!user.focus.firstLootAt) throw new BadRequest('Finish your First Loot task first.');
      const starter = await Task.findOne({
        _id: user.focus.firstLootTaskId,
        userId: user._id,
      }).session(session).exec();
      if (!starter) throw new NotFound('The starter task was deleted.');
      const body = {
        type: 'daily',
        text: starter.text,
        startDate: focusDay(user).add(1, 'day').toDate(),
        frequency: 'daily',
        everyX: 1,
        priority: 0.1,
      };
      const tasks = await createTasks({ ...req, body }, res, { user, session });
      user.focus.repeatTaskId = tasks[0]._id;
      await user.save({ session });
      return tasks;
    });
    res.respond(200, data);
  },
};

api.startComeback = {
  method: 'POST',
  url: '/focus/comeback',
  middlewares: [authWithHeaders()],
  async handler (req, res) {
    const titles = taskTitles(req.body.tasks, 3, 3);
    const { pauseDailyId } = req.body;
    if (pauseDailyId && typeof pauseDailyId !== 'string') throw new BadRequest('Choose a personal Daily to pause.');

    const data = await updatePlan(res.locals.user._id, async (user, session) => {
      const status = focusStatus(user);
      if (status.comebackActive) return [];
      if (!status.comebackEligible) throw new BadRequest('A Comeback Quest is not available right now.');

      const body = titles.map(text => ({ type: 'todo', text, priority: 0.1 }));
      const tasks = await createTasks({ ...req, body }, res, { user, session });
      const dayStart = user.preferences.dayStart || 0;
      const start = focusDay(user).add(dayStart, 'hours');
      user.focus.comebackEndsAt = start.clone().add(7, 'days').toDate();
      if (pauseDailyId) {
        const task = await Daily.findOne({
          _id: pauseDailyId,
          userId: user._id,
          'group.id': { $exists: false },
          'challenge.id': { $exists: false },
        }).session(session).exec();
        if (!task) throw new BadRequest('Choose a personal Daily to pause.');
        task.focusPauseFrom = start.toDate();
        task.focusPauseUntil = user.focus.comebackEndsAt;
        setNextDue(task, user);
        await task.save({ session });
      }
      user.focus.comebackTaskIds = tasks.map(task => task._id);
      user.focus.comebackCompletedIds = [];
      user.focus.comebackDays = [];
      await user.save({ session });
      return tasks;
    });
    res.respond(200, data);
  },
};

export default api;
