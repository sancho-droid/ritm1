/**
 * Builds the deterministic data model consumed by the day timeline renderer.
 * DOM creation and task mutations stay in app.js; this module only derives
 * the visible task order, free-time gaps, scale bounds and overlap groups.
 */
export function createTimelineModel({ TimeEngine, key, dateObj, tasksForDate }) {
  if (!TimeEngine || typeof key !== 'function' || typeof dateObj !== 'function' || typeof tasksForDate !== 'function') {
    throw new TypeError('createTimelineModel requires TimeEngine and date helpers');
  }

  return function buildTimelineModel({ tasks, dateKey, selectedDate, now = new Date() }) {
    const day = Array.isArray(tasks) ? tasks : [];
    const timedInput = [], free = [];
    let done = 0;
    for (const task of day) {
      if (task.done) done++;
      if (task.time) timedInput.push(task);
      else free.push(task);
    }
    const timed = TimeEngine.orderTimedTasksForDisplay(timedInput, selectedDate, now);
    free.sort((a, b) => {
      if (!!a.done !== !!b.done) return a.done ? -1 : 1;
      const at = a.doneAt || '';
      const bt = b.doneAt || '';
      if (a.done && b.done && at !== bt) return at.localeCompare(bt);
      return (Number(a.freeOrder) || 0) - (Number(b.freeOrder) || 0);
    });
    const pct = day.length ? Math.round(done / day.length * 100) : 0;
    const timeScale = TimeEngine.timeScaleBounds(timed, now);

    const todayKey = key(now);
    let freeGaps = [];
    if (dateKey >= todayKey) {
      const previousDate = dateObj(dateKey);
      previousDate.setDate(previousDate.getDate() - 1);
      const previousDayTasks = tasksForDate(previousDate);
      freeGaps = TimeEngine.freeGapsForDay(timed, dateKey, {
        todayKey,
        nowMinutes: now.getHours() * 60 + now.getMinutes(),
        previousDayTasks,
        dayStartMinutes: 6 * 60,
        dayEndMinutes: 23 * 60,
      });
    }

    const overlapGroups = TimeEngine.timeScaleOverlapGroups(timed, now);
    const groupByIndex = new Map();
    overlapGroups.forEach(group => group.indices.forEach(index => groupByIndex.set(index, group)));

    return { day, timed, free, done, pct, timeScale, freeGaps, overlapGroups, groupByIndex };
  };
}
