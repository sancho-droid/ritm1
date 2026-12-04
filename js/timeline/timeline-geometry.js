/** Collect time-to-pixel anchors from the rendered timeline without mutating DOM. */
export function collectTimelineAnchors({ items, rootTop, now, TimeEngine, includeDayBounds = false }) {
  const anchors = [];
  const addAnchor = (time, y) => {
    if (Number.isFinite(time) && Number.isFinite(y)) anchors.push({ minute: time, y: y - rootTop });
  };
  let previousPointTask = false;
  for (const item of items || []) {
    const rect = item.getBoundingClientRect();
    if (item.classList.contains('overlap-task-group')) {
      const start = Number(item.dataset.startMinute), end = Number(item.dataset.endMinute);
      if (rect.height > 0) { addAnchor(start, rect.top); addAnchor(end, rect.bottom); }
      previousPointTask = false;
    } else if (item.classList.contains('task') && item._task) {
      const task = item._task, planned = TimeEngine.parseClock(task.time);
      const display = TimeEngine.parseClock(TimeEngine.timelineTimeForTask(task, now) ?? task.time);
      if (display === null || rect.height <= 0) { previousPointTask = false; continue; }
      let duration = 0;
      if (!task.done && task.scheduleMode !== 'parallel') {
        const raw = Number(task.duration);
        if (Number.isFinite(raw) && raw > 0) duration = Math.round(raw);
        else if (task.endTime) {
          const end = TimeEngine.parseClock(task.endTime);
          if (end !== null && planned !== null) { duration = end - planned; if (duration < 0) duration += TimeEngine.DAY_MINUTES; }
        }
      }
      const card = item.querySelector('.taskbody') || item;
      const cardRect = card.getBoundingClientRect();
      if (cardRect.height <= 0) { previousPointTask = false; continue; }
      TimeEngine.timeScaleTaskAnchors(display, duration, cardRect.top - rootTop, cardRect.bottom - rootTop)
        .forEach(point => anchors.push(point));
      previousPointTask = duration === 0;
    } else if (item.classList.contains('free-time-compact') || item.classList.contains('free-time-gap')) {
      let start = Number(item.dataset.startMinute), end = Number(item.dataset.endMinute);
      if (previousPointTask && Number.isFinite(start)) start += 1;
      if (rect.height > 0) { addAnchor(start, rect.top); addAnchor(end, rect.bottom); }
      previousPointTask = false;
    }
  }
  return anchors;
}
