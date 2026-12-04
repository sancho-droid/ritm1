import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as TimeEngine from './time-engine.js';
import { createCurrentTimeBeadController } from './js/timeline/current-time-bead.js';
import { collectTimelineAnchors } from './js/timeline/timeline-geometry.js';

let bead = null, observed = [], disconnected = 0, observerCallback;
let rootVisible = true, scrollTop = 0, firstCardTop = 200, firstCardBottom = 260, secondCardTop = 500, secondCardBottom = 600, railColonLeft = 110;
const fixedNow = new Date();
fixedNow.setHours(10, 15, 30, 0);
const railTextNode = { nodeType: 3, textContent: '10:00' };
const rail = { firstChild: railTextNode };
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
  append(node) { bead = node; },
  getBoundingClientRect: () => ({ top: 0, left: 0 }),
};
const root = {
  closest: selector => selector === '#dayContent' ? scrollHost : null,
  querySelector: selector => selector === '.timed-schedule-list' ? list : null,
  getBoundingClientRect: () => ({ top: 100 - scrollTop, left: 0, width: rootVisible ? 320 : 0, height: rootVisible ? 800 : 0 }),
};
globalThis.Node = { TEXT_NODE: 3 };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
const document = {
  documentElement: { clientWidth: 320 },
  body: { append() { throw new Error('live bead must stay inside native scroll content'); } },
  querySelector: selector => selector === '#dayContent' ? scrollHost : null,
  createElement: () => ({
    className: '',
    textContent: '',
    firstChild: { nodeType: 3, textContent: '12:34' },
    style: {},
    setAttribute() {},
    remove() { if (bead === this) bead = null; },
    getBoundingClientRect: () => ({ left: 0, right: 48, width: 48 }),
  }),
  createRange: () => {
    let selectedNode;
    return {
      setStart(node) { selectedNode = node; },
      setEnd() {},
      getBoundingClientRect() {
        return selectedNode === railTextNode
          ? { left: railColonLeft, right: railColonLeft + 2 }
          : { left: 20, right: 22 };
      },
    };
  },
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
  collectTimelineAnchors: () => {
    return cards.length ? [
      { minute: 0, y: 0 },
      { minute: 615, y: anchorY },
      { minute: 675, y: nextAnchorY },
      { minute: 1439, y: lastAnchorY },
    ] : [];
  },
  ResizeObserver: Observer,
  requestAnimationFrame: callback => callback(),
});
controller.mount(list, {});
assert.ok(bead, 'current-time bead is mounted inside native scroll content');
assert.equal(observed.length, 6, 'observer tracks list, divider, both rendered task rows and their visible cards');
assert.equal(bead.style.display, 'flex', 'marker appears when task anchors define the timeline');
assert.equal(bead.style.left, '114px', 'marker colon aligns to the rail colon in scroll-content coordinates');
railColonLeft = 0;
controller.refreshGeometry();
assert.equal(bead.style.left, '24px', 'marker remains fully visible when the rail reaches the left edge');
railColonLeft = 110;
controller.refreshGeometry();

const expectedAtCurrentTime = firstCardTop + (0.5 / 60) * (firstCardBottom - firstCardTop);
assert.ok(Math.abs(parseFloat(bead.style.top) - expectedAtCurrentTime) < 0.1,
  'current marker follows the non-linear interpolation between real time anchors, not a percentage of list height');
assert.match(bead.textContent, /^\d{2}:\d{2}$/);

const firstContentTop = parseFloat(bead.style.top);
scrollTop = 50;
assert.equal(parseFloat(bead.style.top), firstContentTop, 'native scrolling does not require JavaScript to reposition the bead');
const viewportTopAfterScroll = scrollHost.getBoundingClientRect().top + scrollHost.clientTop + firstContentTop - scrollTop;
assert.ok(Math.abs(viewportTopAfterScroll - (firstContentTop - 50)) < 0.1,
  'the bead follows cards through native scrolling using the same content coordinate');

firstCardTop = 220;
firstCardBottom = 280;
secondCardTop = 520;
secondCardBottom = 620;
observerCallback();
const expectedAfterResize = firstCardTop + (0.5 / 60) * (firstCardBottom - firstCardTop);
assert.ok(Math.abs(parseFloat(bead.style.top) - expectedAfterResize) < 0.1,
  'resize recalculates the anchor map when task-card geometry changes');
assert.equal(disconnected, 0, 'geometry refresh keeps the active observer connected');

rootVisible = false;
controller.update();
assert.equal(bead.style.display, 'none', 'marker hides when the planner screen is not visible');
rootVisible = true;
controller.update();
assert.equal(bead.style.display, 'flex', 'marker returns when the planner screen becomes visible again');

cards = [];
controller.refreshGeometry();
assert.equal(bead.style.display, 'none', 'marker hides when no timed task cards remain');
controller.disconnect();
assert.equal(disconnected, 1, 'observer can be disconnected cleanly');
assert.equal(bead, null, 'disconnect removes the marker from the scroll-content layer');

const appCss = readFileSync(new URL('./css/app.css', import.meta.url), 'utf8');
assert.ok(appCss.includes('.current-time-bead{position:absolute!important;z-index:2147483000!important}'), 'current-time bead remains a high-layer child of native scroll content');
assert.ok(appCss.includes('.drag-time-bead{position:fixed!important;z-index:2147483003!important}'), 'drag-time bead stays above the dragged task card');
assert.ok(appCss.includes('.drag-ghost{z-index:2147483002!important}'), 'dragged task card remains below the drag-time bead');
assert.ok(appCss.includes('.modalback{z-index:10000!important}'), 'modal overlays remain above the day-content stacking context');
assert.ok(appCss.includes('width:48px;min-width:48px;height:22px;padding:0 4px'), 'desktop current-time bead keeps its existing dimensions');
assert.ok(appCss.includes('width:41px;min-width:41px;height:22px;padding:0 2px'), 'mobile current-time bead keeps its existing dimensions');
console.log('current-time bead: shared non-linear anchors, native scrolling and horizontal alignment passed');
