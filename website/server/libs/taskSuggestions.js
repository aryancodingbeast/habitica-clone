const maxTitleLength = 100;
const suggestionPrefix = /^(?:Spend 5 minutes on|Recall three takeaways from|Review and improve one part of|Take the first action from|Choose the next action after):/i;

function cleanTitle (text) {
  return (text || '').replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
}

function completedFollowUp (title) {
  if (/\b(study|review|read|learn|practice)\b/i.test(title)) return `Recall three takeaways from: ${title}`;
  if (/\b(draft|write|edit|design|build)\b/i.test(title)) return `Review and improve one part of: ${title}`;
  if (/\b(plan|outline|prepare|schedule)\b/i.test(title)) return `Take the first action from: ${title}`;
  return `Choose the next action after: ${title}`;
}

function isOriginalTask (task) {
  return cleanTitle(task.text) && !suggestionPrefix.test(task.text.trim());
}

export function suggestTasks (active, completed) {
  const used = new Set([...active, ...completed].map(task => cleanTitle(task.text).toLowerCase()));
  const suggestions = [];

  function add (task, text, reason) {
    const title = cleanTitle(text.slice(0, maxTitleLength));
    if (!title || used.has(title.toLowerCase()) || suggestions.length >= 3) return false;
    used.add(title.toLowerCase());
    suggestions.push({ title, source: cleanTitle(task.text).slice(0, maxTitleLength), reason });
    return true;
  }

  const recent = completed.find(isOriginalTask);
  if (recent) add(recent, completedFollowUp(cleanTitle(recent.text)), 'completed');

  const checklistTask = active.find(task => isOriginalTask(task) && task.checklist?.some(item => (
    !item.completed && add(task, cleanTitle(item.text), 'checklist')
  )));

  active.some(task => isOriginalTask(task) && task !== checklistTask
    && add(task, `Spend 5 minutes on: ${cleanTitle(task.text)}`, 'active'));

  completed.forEach(task => {
    if (isOriginalTask(task)) add(task, completedFollowUp(cleanTitle(task.text)), 'completed');
  });
  return suggestions;
}
