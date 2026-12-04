import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as TimeEngine from './time-engine.js';
import { createCurrentTimeBeadController, getTimeBeadAxisCenter, getTimeBeadViewportLeft } from './js/timeline/current-time-bead.js';
import { collectTimelineAnchors } from './js/timeline/timeline-geometry.js';

let bead = null, observed = [], disconnected = 0, observerCallback, scrollHandler = null;
let rootVisible = true, scrollTop = 0, firstCardTop = 200, firstCardBottom = 260, secondCardTop = 500, secondCardBottom = 600, railCenter = 110, railColonCenter = 116, beadColonOffset = 4;
const fixedNow = new Date();
fixedNow.setHours(10, 15, 30, 0);
const rail = {
  firstChild: { nodeType: 3, textContent: '10:00' },
  getBoundingClientRect: () => ({ left: railCenter - 20, right: railCenter + 20, width: 40 }),
};
const cardA = { getBoundingClientRect: () => ({ top: firstCardTop - scrollTop, bottom: firstCardBottom - scrollTop, left: 20, right: 280, width: 260, height: firstCardBottom - firstCardTop }) };
const cardB = { getBoundingClientRect: () => ({ top: secondCardTop - scrollTop, bottom: secondCardBottom - scrollTop, left: 20, right: 280, width: 260, height: secondCardBottom - secondCardTop }) };
let cards = [cardA, cardB];
const makeTaskRow = (task, card) => ({
  _task: task,
  classList: { contains: name => name === 'task' },
  getBoundingClientRect: () => card.getBoundingClientRect(),
  querySelector: selector => selector === '.taskbody' ? card : null,
});
const rows = [
  makeTaskRow({ time: '10:15', duration: 60, done: false }, cardA),
  makeTaskRow({ time: '11:15', duration: 30, done: false }, cardB),
];
const list = {
  children: rows,
  querySelector: selector => selector === '.task-time-rail' ? rail : null,
  querySelectorAll: selector => selector === '.taskbody' ? cards : [],
};
const scrollHost = {
  scrollLeft: 0, clientTop: 0, clientLeft: 0, clientWidth: 320,
  get scrollTop() { return scrollTop; },
  addEventListener(type, handler) { if (type === 'scroll') scrollHandler = handler; },
  removeEventListener(type) { if (type === 'scroll') scrollHandler = null; },
  getBoundingClientRect: () => ({ top: 0, left: 0 }),
};
const root = {
  closest: selector => selector === '#dayContent' ? scrollHost : null,
  querySelector: selector => selector === '.timed-schedule-list' ? list : null,
  getBoundingClientRect: () => ({ top: 100 - scrollTop, left: 0, width: rootVisible ? 320 : 0, height: rootVisible ? 800 : 0 }),
};
globalThis.window = { addEventListener() {}, removeEventListener() {} };
const document = {
  documentElement: { clientWidth: 320 },
  body: { append(node) { bead = node; } },
  querySelector: selector => selector === '#dayContent' ? scrollHost : null,
  createRange: () => {
    let selectedNode;
    return {
      setStart(node) { selectedNode = node; },
      setEnd() {},
      getBoundingClientRect() {
        if (selectedNode === rail.firstChild) return { left: railColonCenter - 1, right: railColonCenter + 1, width: 2 };
        return { left: 24 + beadColonOffset - 1, right: 24 + beadColonOffset + 1, width: 2 };
      },
    };
  },
  createElement: () => ({
    className: '',
    textContent: '',
    firstChild: { nodeType: 3, textContent: '12:34' },
    style: {},
    setAttribute() {},
    remove() { if (bead === this) bead = null; },
    getBoundingClientRect: () => ({ left: 0, right: 48, width: 48 }),
  }),
};
class Observer {
  constructor(callback) { observerCallback = callback; }
  observe(target) { observed.push(target); }
  disconnect() { disconnected++; }
}
const controller = createCurrentTimeBeadController({
  $: selector => selector === '#scheduledTasks' ? root : null,
  document,
  TimeEngine,
  key: date => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
  getSelected: () => fixedNow,
  getNow: () => fixedNow,
  collectTimelineAnchors,
  ResizeObserver: Observer,
  requestAnimationFrame: callback => callback(),
});
controller.mount(list, {});
assert.ok(bead, 'current-time bead is mounted in the viewport overlay layer');
assert.equal(typeof scrollHandler, 'function', 'live marker tracks the native scroll host to preserve its viewport position');
assert.equal(observed.length, 6, 'observer tracks list, divider, both rendered task rows and their visible cards');
assert.equal(bead.style.display, 'flex', 'marker appears when task anchors define the timeline');
assert.equal(bead.style.left, '112px', 'live marker uses the exact viewport axis measured from the time-label colon');
const dragMarkerProbe = { firstChild: { nodeType: 3, textContent: '10:15' }, getBoundingClientRect: () => ({ left: 0, right: 48, width: 48 }) };
assert.equal(getTimeBeadAxisCenter(rail, dragMarkerProbe, document), getTimeBeadAxisCenter(rail, bead, document), 'live and drag markers resolve the exact same shared axis');
assert.equal(getTimeBeadViewportLeft(rail, dragMarkerProbe, document, 320), getTimeBeadViewportLeft(rail, bead, document, 320),
  'live and drag markers use one shared clamped viewport-left calculation');
railCenter = 20;
railColonCenter = 26;
controller.refreshGeometry();
assert.equal(bead.style.left, '24px', 'marker stays fully visible when the rail axis reaches the left edge');
railCenter = 110;
railColonCenter = 116;
controller.refreshGeometry();

const expectedAtCurrentTime = firstCardTop + (0.5 / 60) * (firstCardBottom - firstCardTop);
assert.ok(Math.abs(parseFloat(bead.style.top) - expectedAtCurrentTime) < 0.1,
  'current marker follows the non-linear interpolation between real time anchors, not a percentage of list height');
assert.match(bead.textContent, /^\d{2}:\d{2}$/);

const firstViewportTop = parseFloat(bead.style.top);
scrollTop = 50;
scrollHandler();
assert.ok(Math.abs(parseFloat(bead.style.top) - (firstViewportTop - 50)) < 0.1,
  'fixed live marker is explicitly translated with native scroll so it remains over the same timeline position');

firstCardTop = 220;
firstCardBottom = 280;
secondCardTop = 520;
secondCardBottom = 620;
observerCallback();
const expectedAfterResize = firstCardTop + (0.5 / 60) * (firstCardBottom - firstCardTop);
assert.ok(Math.abs(parseFloat(bead.style.top) - (expectedAfterResize - scrollTop)) < 0.1,
  'resize recalculates the anchor map when task-card geometry changes');
assert.equal(disconnected, 0, 'geometry refresh keeps the active observer connected');

rootVisible = false;
controller.update();
assert.equal(bead.style.display, 'none', 'marker hides when the planner screen is not visible');
rootVisible = true;
controller.update();
assert.equal(bead.style.display, 'flex', 'marker returns when the planner screen becomes visible again');

cards = [];
rows.length = 0;
controller.refreshGeometry();
assert.equal(bead.style.display, 'none', 'marker hides when no timed task cards remain');
controller.disconnect();
assert.equal(disconnected, 1, 'observer can be disconnected cleanly');
assert.equal(bead, null, 'disconnect removes the marker from the scroll-content layer');

const appCss = readFileSync(new URL('./css/app.css', import.meta.url), 'utf8');
assert.ok(appCss.includes('.current-time-bead{position:fixed!important;z-index:2147483000!important}'), 'current-time bead uses the viewport coordinate system shared with the drag marker');
assert.ok(appCss.includes('.drag-time-bead{position:fixed!important;z-index:2147483003!important}'), 'drag-time bead stays above the dragged task card');
assert.ok(appCss.includes('.drag-ghost{z-index:2147483002!important}'), 'dragged task card remains below the drag-time bead');
assert.ok(appCss.includes('.modalback{z-index:10000!important}'), 'modal overlays remain above the day-content stacking context');
assert.ok(appCss.includes('width:48px;min-width:48px;height:22px;padding:0 4px'), 'desktop current-time bead keeps its existing dimensions');
assert.ok(appCss.includes('width:41px;min-width:41px;height:22px;padding:0 2px'), 'mobile current-time bead keeps its existing dimensions');
assert.equal(scrollHandler, null, 'disconnect removes the scroll listener');
console.log('current-time bead: shared viewport axis, non-linear anchors and synchronized scroll passed');
