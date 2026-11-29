import moment from 'moment';
import { model as User } from '../models/user';
import logger from './logger';

export function focusDay (user, date = new Date()) {
  return moment(date).utcOffset(user.getUtcOffset())
    .subtract(user.preferences.dayStart || 0, 'hours').startOf('day');
}

export function focusStatus (user, now = new Date()) {
  const focus = user.focus || {};
  const last = focus.lastCompletionAt || user.auth?.timestamps?.created;
  const inactiveDays = last ? focusDay(user, now).diff(focusDay(user, last), 'days') : 0;
  const active = Boolean(focus.comebackEndsAt && focus.comebackEndsAt > now);
  return {
    firstLootTaskId: focus.firstLootTaskId,
    firstLootAt: focus.firstLootAt,
    repeatTaskId: focus.repeatTaskId,
    comebackEligible: !active && !focus.comebackEarnedAt && inactiveDays >= 3 && inactiveDays <= 14,
    comebackActive: active,
    comebackEndsAt: focus.comebackEndsAt,
    comebackHits: focus.comebackCompletedIds?.length || 0,
    comebackEarnedAt: focus.comebackEarnedAt,
  };
}

export async function recordFocusScores (user, scores) {
  const taskIds = scores.filter(({ task, direction }) => (
    direction === 'up' && task.type !== 'reward'
  )).map(({ task }) => task._id);
  if (!taskIds.length) return;

  const now = new Date();
  const key = { _id: user._id };

  // Group and private task scores share this timestamp, without retaining task text.
  try {
    await User.updateOne(key, { $max: { 'focus.lastCompletionAt': now } }).exec();
    if (user.focus?.firstLootTaskId && !user.focus.firstLootAt
      && taskIds.includes(user.focus.firstLootTaskId)) {
      await User.updateOne({
        ...key,
        'focus.firstLootTaskId': user.focus.firstLootTaskId,
        'focus.firstLootAt': { $exists: false },
      }, { $set: { 'focus.firstLootAt': now } }).exec();
    }

    if (!user.focus?.comebackEndsAt || user.focus.comebackEarnedAt) return;
    const hits = user.focus.comebackTaskIds.filter(id => taskIds.includes(id));

    // Match the current quest, so a late score cannot affect a later restart.
    const activeQuest = {
      ...key,
      'focus.comebackEndsAt': { $eq: user.focus.comebackEndsAt, $gt: now },
      'focus.comebackEarnedAt': { $exists: false },
    };
    await User.updateOne(activeQuest, {
      $addToSet: {
        'focus.comebackCompletedIds': { $each: hits },
        'focus.comebackDays': focusDay(user, now).format('YYYY-MM-DD'),
      },
    }).exec();
    await User.updateOne({
      ...activeQuest,
      'focus.comebackCompletedIds.2': { $exists: true },
      'focus.comebackDays.1': { $exists: true },
    }, { $set: { 'focus.comebackEarnedAt': now } }).exec();
  } catch (err) {
    // Task scoring has already committed and should not be retried by the client.
    logger.error(err);
  }
}
