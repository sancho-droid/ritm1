import assert from 'node:assert/strict';
import { collectTimelineAnchors } from './js/timeline/timeline-geometry.js';
import * as TimeEngine from './time-engine.js';

function item({ classes = [], top = 0, bottom = 0, dataset = {}, task = null, body = null } = {}) {
  return {
    classList: { contains: name => classes.includes(name) },
    dataset,
    _task: task,
    getBoundingClientRect: () => ({ top, bottom, left: 20, right: 280, width: 260, height: bottom - top }),
    querySelector: () => body,
    querySelectorAll: selector => selector === '.taskbody' && body ? [body] : [],
  };
}
const body = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom, left: 20, right: 280, width: 260, height: bottom - top }) });
const now = new Date('2026-12-02T12:15:00');

const timed = item({ classes: ['task'], top: 120, bottom: 180, task: { time: '12:00', duration: 30 }, body: body(120, 180) });
const point = item({ classes: ['task'], top: 220, bottom: 260, task: { time: '13:00', duration: 0 }, body: body(220, 260) });
const gap = item({ classes: ['free-time-compact'], top: 270, bottom: 300, dataset: { startMinute: '780', endMinute: '810' } });
const overlap = item({ classes: ['overlap-task-group'], top: 320, bottom: 400, dataset: { startMinute: '840', endMinute: '900' }, body: body(340, 380) });
const anchors = collectTimelineAnchors({ items: [timed, point, gap, overlap], rootTop: 100, now, TimeEngine });
assert.deepEqual(anchors.slice(0, 2), [{ minute: 720, y: 20 }, { minute: 750, y: 80 }], 'timed task anchors use the task body bounds relative to the timeline root');
assert.deepEqual(anchors.slice(2, 4), [{ minute: 780, y: 140 }, { minute: 781, y: 160 }], 'durationless task anchors preserve the point-event interval');
assert.deepEqual(anchors.slice(4, 6), [{ minute: 781, y: 170 }, { minute: 810, y: 200 }], 'the free-time gap starts one minute after a preceding point task');
assert.deepEqual(anchors.slice(6), [{ minute: 840, y: 220 }, { minute: 900, y: 300 }], 'overlap groups contribute their shared interval edges');

const hidden = item({ classes: ['task'], top: 10, bottom: 10, task: { time: '14:00', duration: 30 }, body: body(10, 10) });
assert.deepEqual(collectTimelineAnchors({ items: [hidden], rootTop: 0, now, TimeEngine }), [], 'zero-height hidden cards do not create timeline anchors');
console.log('timeline geometry: assertions passed');


// The live bead and drag controller opt into the same full-day card-edge bounds.
const boundedAnchors = collectTimelineAnchors({
  items: [timed, point, gap, overlap],
  rootTop: 100,
  now,
  TimeEngine,
  includeDayBounds: true,
});
assert.deepEqual(boundedAnchors[0], { minute: 0, y: 20 }, '00:00 is anchored to the first visible card top');
assert.deepEqual(boundedAnchors.at(-1), { minute: 1439, y: 280 }, '23:59 is anchored to the last visible card bottom');
assert.equal(TimeEngine.timeScalePosition(boundedAnchors, 735), 50,
  'the shared time map interpolates inside the actual rendered task interval');
assert.equal(TimeEngine.timeScaleMinuteAtPosition(boundedAnchors, 50), 735,
  'the inverse map used by drag returns the same time for the same card coordinate');
