import { maxVoiceMinutes, minVoiceMinutes } from '@/../../common/script/starterVoice';

const actions = {
  study: ['Review one topic for', 'Answer five practice questions on', 'Explain one idea from'],
  fitness: ['Warm up and practice', 'Set out what I need for', 'Write down my next session for'],
  creative: ['Make a rough draft for', 'Gather three references for', 'Save one idea for'],
  routine: ['Take the smallest step toward', 'Prepare what I need for', 'Set a time tomorrow for'],
};

const minuteWords = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const tens = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60 };

export function spokenMinutes (answer) {
  const text = answer.toLowerCase();
  if (/\bhalf (?:an? )?hour\b/.test(text)) return 30;
  if (/\bquarter (?:of )?an? hour\b/.test(text)) return 15;

  const duration = text.match(/\b(\d+(?:\.\d+)?)\s*(seconds?|minutes?|hours?|mins?|hrs?)?\b/);
  const words = text.split(/[^a-z]+/);
  const wordIndex = words.findIndex(word => minuteWords.includes(word) || tens[word]);
  let value;
  let unit;
  if (duration) {
    value = Number(duration[1]);
    unit = duration[2];
  } else if (wordIndex !== -1) {
    const word = words[wordIndex];
    const next = minuteWords.indexOf(words[wordIndex + 1]);
    const hasUnitDigit = tens[word] && next > 0 && next < 10;
    value = tens[word] ? tens[word] + (hasUnitDigit ? next : 0) : minuteWords.indexOf(word);
    unit = words[wordIndex + (hasUnitDigit ? 2 : 1)];
  } else if (/\ban? hour\b/.test(text)) {
    return 60;
  }

  if (/^(hour|hr)/.test(unit)) value *= 60;
  if (/^second/.test(unit)) value /= 60;
  return Number.isInteger(value) && value >= minVoiceMinutes && value <= maxVoiceMinutes
    ? value : null;
}

export function suggestStarterTasks (goal, time) {
  const title = goal.trim().replace(/[.!?]+$/, '').slice(0, 65);
  if (!title) return [];
  const minutes = Math.min(maxVoiceMinutes, Math.max(minVoiceMinutes, Number.parseInt(time, 10) || 15));
  let type = 'routine';
  if (/study|exam|school|learn|homework|revision/i.test(title)) type = 'study';
  else if (/fitness|workout|run|gym|volleyball|exercise|train/i.test(title)) type = 'fitness';
  else if (/write|paint|design|draw|music|create|video/i.test(title)) type = 'creative';

  const subject = type === 'study'
    ? title.replace(/^(?:study|revise|prepare|learn)(?:\s+for)?\s+/i, '')
    : title;
  return actions[type].map((action, index) => {
    const duration = index === 0 ? ` for ${minutes} minutes` : '';
    return `${action} ${subject}${duration}`.slice(0, 100);
  });
}

export function reviewedTitles (tasks) {
  if (!Array.isArray(tasks) || tasks.length < 1 || tasks.length > 3) return [];
  if (tasks.some(task => typeof task !== 'string' || !task.trim() || task.trim().length > 100)) return [];
  const titles = tasks.map(task => task.trim());
  return new Set(titles.map(title => title.toLowerCase())).size === titles.length ? titles : [];
}
