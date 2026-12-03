import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCurrentTimeBeadController } from './js/timeline/current-time-bead.js';

let bead, observed = [], disconnected = 0, collected = 0, prepared = 0, positioned = 0, observerCallback;
let rootTop = 100, scrollHandler, removedScrollHandler;
const childA = {}, childB = {};
const railTextNode = { nodeType: 3, textContent: '10:00' };
const beadTextNode = { nodeType: 3, textContent: '12:34' };
const rail = { firstChild: railTextNode };
const list = {
  children: [childA, childB],
  querySelector: selector => selector === '.task' ? {} : selector === '.task-time-rail' ? rail : null,
};
const scrollHost = {
  addEventListener(type, callback) { if (type === 'scroll') scrollHandler = callback; },
  removeEventListener(type, callback) { if (type === 'scroll') removedScrollHandler = callback; },
};
const root = {
  style: {}, append() { throw new Error('current-time bead must not be mounted inside the clipped schedule root'); },
  closest: selector => selector === '#dayContent' ? scrollHost : null,
  querySelector(selector) { return selector === '.timed-schedule-list' ? list : null; },
  getBoundingClientRect: () => ({ top: rootTop, left: 100 }),
};
globalThis.Node = { TEXT_NODE: 3 };
const document = {
  body: { append(node) { bead = node; } },
  querySelector: selector => selector === '.current-time-bead' ? bead : null,
  createElement: () => ({
    className: '',
    style: { removeProperty(name) { delete this[name]; } },
    dataset: {}, firstChild: beadTextNode, setAttribute() {}, remove() { if (bead === this) bead = null; },
    getBoundingClientRect: () => ({ left: 0, right: 40, width: 40 }),
  }),
  createRange: () => {
    let selectedNode;
    return {
      setStart(node) { selectedNode = node; },
      setEnd() {},
      getBoundingClientRect() {
        return selectedNode === railTextNode
          ? { left: 110, right: 112 }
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
const today = new Date();
const controller = createCurrentTimeBeadController({
  $: selector => selector === '#scheduledTasks' ? root : null,
  document, TimeEngine: { prepareTimeScalePosition: () => { prepared++; return () => { positioned++; return 123; }; } },
  key: date => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
  getSelected: () => today,
  collectTimelineAnchors: () => { collected++; return [{ minute: 600, y: 1 }]; },
  ResizeObserver: Observer, requestAnimationFrame: callback => callback(),
});
controller.mount(list, {});
assert.equal(root.style.position, 'relative');
assert.ok(bead, 'current-time bead is mounted directly under document.body outside clipped ancestors');
assert.equal(observed.length, 4, 'observer tracks timeline, divider and individual timeline rows');
assert.equal(bead.style.display, 'flex', 'marker appears when a task and timeline position exist');
assert.equal(bead.style.top, '223px', 'fixed marker includes the timeline root viewport offset');
assert.equal(bead.style.left, '110px', 'marker center stays on the rail colon even when that means its left edge extends beyond the timeline root');
assert.match(bead.textContent, /^\d{2}:\d{2}$/);
assert.equal(collected, 1, 'timeline geometry is measured on initial mount');
assert.equal(prepared, 1, 'interpolation data is prepared once when geometry is measured');
assert.equal(positioned, 1);

rootTop = 50;
scrollHandler();
assert.equal(bead.style.top, '173px', 'scroll immediately updates only the viewport offset');
assert.equal(collected, 1, 'scroll reuses cached task geometry instead of measuring every row');
assert.equal(prepared, 1, 'scroll reuses the prepared interpolation function');
assert.equal(positioned, 2, 'scroll updates the marker position');

controller.update();
controller.update();
controller.update();
assert.equal(collected, 1, 'one-second clock updates reuse cached geometry instead of measuring every row');
assert.equal(prepared, 1, 'one-second clock updates reuse the prepared interpolation function');
assert.equal(positioned, 5, 'the marker still tracks the live clock on each update');
observerCallback();
assert.equal(collected, 2, 'a resize notification refreshes the cached geometry');
assert.equal(prepared, 2, 'a resize notification prepares the new interpolation function once');
assert.equal(positioned, 6);

list.querySelector = () => null;
controller.update();
assert.equal(bead.style.display, 'none', 'marker hides when no timed task remains');
controller.disconnect();
assert.equal(disconnected, 1, 'observer can be disconnected cleanly');
assert.equal(removedScrollHandler, scrollHandler, 'scroll listener is removed on disconnect');
const appCss = readFileSync(new URL('./css/app.css', import.meta.url), 'utf8');
assert.doesNotMatch(appCss, /\.current-time-bead\{[^}]*transition\s*:/, 'current-time marker must not animate its top position and lag behind scrolling');
console.log('current-time bead: scroll updates reuse cached geometry without CSS transition lag');
