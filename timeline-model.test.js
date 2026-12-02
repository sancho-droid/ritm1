import assert from 'node:assert/strict';
import { createTimelineModel } from './js/timeline/timeline-model.js';

const calls = [];
const TimeEngine = {
  orderTimedTasksForDisplay(tasks, date, now) {
    calls.push(['order', date, now]);
    return [...tasks].sort((a, b) => a.time.localeCompare(b.time));
  },
  timeScaleBounds(tasks, now) {
    calls.push(['bounds', tasks.length, now]);
    return tasks.length ? { start: 480, end: 1380 } : null;
  },
  freeGapsForDay(tasks, dateKey, options) {
    calls.push(['gaps', tasks.length, dateKey, options]);
    return [{ id: 'gap-1', afterIndex: -1, duration: 60 }];
  },
  timeScaleOverlapGroups(tasks, now) {
    calls.push(['overlaps', tasks.length, now]);
    return [{ indices: [0, 1], start: 600, end: 660 }];
  },
};
const key = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const dateObj = value => new Date(`${value}T12:00:00`);
const previousDayRequests = [];
const tasksForDate = date => { previousDayRequests.push(key(date)); return [{ id: 'previous-day-task' }]; };
const build = createTimelineModel({ TimeEngine, key, dateObj, tasksForDate });
const now = new Date(2026, 11, 2, 9, 30);
const tasks = [
  { id: 'later', time: '12:00', done: false },
  { id: 'earlier', time: '10:00', done: true },
  { id: 'free-later', done: false, freeOrder: 2 },
  { id: 'free-done-old', done: true, doneAt: '2026-12-01T10:00:00', freeOrder: 0 },
  { id: 'free-done-new', done: true, doneAt: '2026-12-02T10:00:00', freeOrder: 1 },
];
const model = build({ tasks, dateKey: '2026-12-02', selectedDate: dateObj('2026-12-02'), now });
assert.deepEqual(model.timed.map(task => task.id), ['earlier', 'later']);
assert.deepEqual(model.free.map(task => task.id), ['free-done-old', 'free-done-new', 'free-later']);
assert.equal(model.done, 3);
assert.equal(model.pct, 60);
assert.deepEqual(model.timeScale, { start: 480, end: 1380 });
assert.deepEqual(model.freeGaps.map(gap => gap.id), ['gap-1']);
assert.equal(model.overlapGroups.length, 1);
assert.equal(model.groupByIndex.get(0), model.overlapGroups[0]);
assert.equal(model.groupByIndex.get(1), model.overlapGroups[0]);
assert.deepEqual(previousDayRequests, ['2026-12-01']);
const gapCall = calls.find(call => call[0] === 'gaps');
assert.equal(gapCall[2], '2026-12-02');
assert.equal(gapCall[3].todayKey, '2026-12-02');
assert.equal(gapCall[3].nowMinutes, 570);
assert.equal(gapCall[3].dayStartMinutes, 360);
assert.equal(gapCall[3].dayEndMinutes, 1380);
assert.equal(gapCall[3].previousDayTasks[0].id, 'previous-day-task');

const past = build({ tasks, dateKey: '2026-12-01', selectedDate: dateObj('2026-12-01'), now });
assert.deepEqual(past.freeGaps, [], 'past dates do not receive free-time suggestions');
assert.deepEqual(previousDayRequests, ['2026-12-01'], 'past dates do not trigger a previous-day query');
assert.equal(past.pct, 60);

const empty = build({ tasks: [], dateKey: '2026-12-02', selectedDate: dateObj('2026-12-02'), now });
assert.equal(empty.pct, 0);
assert.equal(empty.done, 0);
assert.equal(empty.timeScale, null);
assert.deepEqual(empty.free, []);
console.log('timeline model: task partitioning, progress, time scale, free gaps and overlap index passed');
