import { generateUser } from '../../../helpers/api-integration/v4';
import { model as User } from '../../../../website/server/models/user';

describe('Focus features', () => {
  it('suggests a follow-up and an unfinished checklist step from the user’s own tasks', async () => {
    const [user, other] = await Promise.all([generateUser(), generateUser()]);
    const done = await user.post('/tasks/user', { type: 'todo', text: 'Read chapter two' });
    await user.post('/tasks/user', {
      type: 'todo',
      text: 'Prepare the slides',
      checklist: [{ text: 'Sketch an outline' }],
    });
    await other.post('/tasks/user', { type: 'todo', text: 'Private task from a different account' });
    await user.post(`/tasks/${done._id}/score/up`);

    const suggestions = await user.get('/focus/suggestions');
    expect(suggestions).to.deep.include({
      title: 'Recall three takeaways from: Read chapter two',
      source: 'Read chapter two',
      reason: 'completed',
    });
    expect(suggestions).to.deep.include({
      title: 'Sketch an outline',
      source: 'Prepare the slides',
      reason: 'checklist',
    });
    expect(suggestions.some(task => task.source.includes('different account'))).to.equal(false);
  });

  it('adopts First Loot once, rewards a real completion, and offers one Daily', async () => {
    const user = await generateUser();
    const tasks = ['Write one paragraph', 'Outline my next section'];
    const first = await user.post('/focus/first-loot', { tasks });
    const replay = await user.post('/focus/first-loot', { tasks });

    expect(first.tasks).to.have.length(2);
    expect(replay.tasks).to.have.length(0);
    expect(first.focus.firstLootTaskId).to.equal(first.tasks[0]._id);
    expect(first.focus.firstLootAt).to.be.undefined;

    await user.post(`/tasks/${first.tasks[0]._id}/score/up`);
    expect((await user.get('/focus')).firstLootAt).to.exist;

    const repeat = await user.post('/focus/first-loot/repeat');
    const repeated = await user.post('/focus/first-loot/repeat');
    expect(repeat.tasks[0]).to.include({ type: 'daily', text: tasks[0] });
    expect(repeated.tasks).to.have.length(0);
  });

  it('offers an eligible comeback and pauses just the selected personal Daily', async () => {
    const user = await generateUser();
    const daily = await user.post('/tasks/user', { type: 'daily', text: 'Read a chapter' });
    await User.updateOne({ _id: user._id }, {
      $set: { 'focus.lastCompletionAt': new Date(Date.now() - 4 * 86400000) },
    }).exec();

    expect((await user.get('/focus')).comebackEligible).to.equal(true);
    const result = await user.post('/focus/comeback', {
      tasks: ['Read one page', 'Capture one takeaway', 'Choose tomorrow’s first page'],
      pauseDailyId: daily._id,
    });
    expect(result.tasks).to.have.length(3);
    expect(result.focus.comebackActive).to.equal(true);
    const paused = await user.get(`/tasks/${daily._id}`);
    expect(paused.focusPauseUntil).to.equal(result.focus.comebackEndsAt);
    expect(paused.isDue).to.equal(false);
  });
});
