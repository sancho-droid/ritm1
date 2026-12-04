/** Collect time-to-pixel anchors from the rendered timeline without mutating DOM. */
export function collectTimelineAnchors({ items, rootTop, now, TimeEngine, includeDayBounds = false }) {
  const anchors = [];
  const addLocalAnchor = (time, y) => {
    if (!Number.isFinite(time) || !Number.isFinite(y)) return;
    const minute = Math.max(TimeEngine.DAY_START_MINUTES, Math.min(TimeEngine.DAY_END_MINUTES, time));
    anchors.push({ minute, y });
  };
  const addViewportAnchor = (time, y) => addLocalAnchor(time, y - rootTop);
  const rows = [...(items || [])];
  const renderedCards = [];
  for (const item of rows) {
    const cards = item.matches?.('.taskbody')
      ? [item]
      : [...(item.querySelectorAll?.('.taskbody') || [])];
    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) renderedCards.push(rect);
    }
  }

  // The full-day endpoints are anchored to the outermost rendered card edges.
  // Interior time is then interpolated from actual task and free-gap geometry.
  if (includeDayBounds && renderedCards.length) {
    addViewportAnchor(TimeEngine.DAY_START_MINUTES, renderedCards[0].top);
  }

  let previousPointTask = false;
  for (const item of rows) {
    const rect = item.getBoundingClientRect();
    if (item.classList.contains('overlap-task-group')) {
      const start = Number(item.dataset.startMinute), end = Number(item.dataset.endMinute);
      if (rect.height > 0) {
        addViewportAnchor(start, rect.top);
        addViewportAnchor(end, rect.bottom);
      }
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
          if (end !== null && planned !== null) {
            duration = end - planned;
            if (duration < 0) duration += TimeEngine.DAY_MINUTES;
          }
        }
      }
      const card = item.querySelector('.taskbody') || item;
      const cardRect = card.getBoundingClientRect();
      if (cardRect.height <= 0) { previousPointTask = false; continue; }
      TimeEngine.timeScaleTaskAnchors(display, duration, cardRect.top - rootTop, cardRect.bottom - rootTop)
        .forEach(point => addLocalAnchor(point.minute, point.y));
      previousPointTask = duration === 0;
    } else if (item.classList.contains('free-time-compact') || item.classList.contains('free-time-gap')) {
      let start = Number(item.dataset.startMinute), end = Number(item.dataset.endMinute);
      if (previousPointTask && Number.isFinite(start)) start += 1;
      if (rect.height > 0) {
        addViewportAnchor(start, rect.top);
        addViewportAnchor(end, rect.bottom);
      }
      previousPointTask = false;
    }
  }

  if (includeDayBounds && renderedCards.length) {
    addViewportAnchor(TimeEngine.DAY_END_MINUTES, renderedCards[renderedCards.length - 1].bottom);
  }
  return anchors;
}
