import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCurrentTimeBeadController } from './js/timeline/current-time-bead.js';

let bead, observed = [], disconnected = 0, collected = 0, prepared = 0, positioned = 0, observerCallback;
let rootTop = 100, scrollTop = 0, railColonLeft = 110, rootVisible = true;
const childA = {}, childB = {};
const railTextNode = { nodeType: 3, textContent: '10:00' };
const beadTextNode = { nodeType: 3, textContent: '12:34' };
const rail = { firstChild: railTextNode };
const list = {
  children: [childA, childB],
  querySelector: selector => selector === '.task' ? {} : selector === '.task-time-rail' ? rail : null,
};
const hostListeners = new Map(), windowListeners = new Map();
const scrollHost = {
  scrollLeft: 0, clientTop: 0, clientLeft: 0, clientWidth: 320,
  get scrollTop() { return scrollTop; },
  append() { throw new Error('current-time bead must not be mounted inside the clipped scroll host'); },
  addEventListener(type, callback) { hostListeners.set(type, callback); },
  removeEventListener(type, callback) { if (hostListeners.get(type) === callback) hostListeners.delete(type); },
  getBoundingClientRect: () => ({ top: 0, left: 0 }),
};
const root = {
  style: {}, append() { throw new Error('current-time bead must be mounted in the scroll-content layer'); },
  closest: selector => selector === '#dayContent' ? scrollHost : null,
  querySelector(selector) { return selector === '.timed-schedule-list' ? list : null; },
  getBoundingClientRect: () => ({ top: rootTop, left: 100, width: rootVisible ? 320 : 0, height: rootVisible ? 800 : 0 }),
};
globalThis.Node = { TEXT_NODE: 3 };
globalThis.window = {
  addEventListener(type, callback) { windowListeners.set(type, callback); },
  removeEventListener(type, callback) { if (windowListeners.get(type) === callback) windowListeners.delete(type); },
};
const document = {
  body: { append(node) { bead = node; } },
  querySelector: selector => selector === '#dayContent' ? scrollHost : selector === '.current-time-bead' ? bead : null,
  createElement: () => ({
    className: '',
    style: { removeProperty(name) { delete this[name]; } },
    dataset: {}, firstChild: beadTextNode, setAttribute() {}, remove() { if (bead === this) bead = null; },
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
assert.ok(bead, 'current-time bead is mounted in the body overlay, outside the clipped scroll host');
assert.ok(hostListeners.has('scroll'), 'inner scroll updates the viewport-positioned bead');
assert.ok(windowListeners.has('scroll'), 'document scrolling updates the viewport-positioned bead');
assert.equal(observed.length, 4, 'observer tracks timeline, divider and individual timeline rows');
assert.equal(bead.style.display, 'flex', 'marker appears when a task and timeline position exist');
assert.equal(bead.style.top, '223px', 'marker uses the existing root-relative timeline position projected into viewport coordinates');
assert.equal(bead.style.left, '114px', 'marker center stays on the time-rail colon in scroll-content coordinates with the drag marker width');
assert.match(bead.textContent, /^\d{2}:\d{2}$/);
assert.equal(collected, 1, 'timeline geometry is measured on initial mount');
assert.equal(prepared, 1, 'interpolation data is prepared once when geometry is measured');
assert.equal(positioned, 1);

rootTop = 50;
scrollTop = 50;
hostListeners.get('scroll')();
assert.equal(bead.style.top, '173px', 'body overlay tracks the same timeline position as the scroll host moves');
assert.equal(collected, 1, 'scrolling does not remeasure every task');
assert.equal(prepared, 1, 'scrolling reuses the prepared interpolation function');
assert.equal(positioned, 2);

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

railColonLeft = 20;
controller.refreshGeometry();
assert.equal(bead.style.left, '24px', 'the current-time bead uses the drag marker center alignment without a viewport clamp offset');
rootVisible = false;
controller.update();
assert.equal(bead.style.display, 'none', 'the body overlay hides when the planner screen is not visible');
rootVisible = true;
controller.update();
assert.equal(bead.style.display, 'flex', 'the body overlay returns when the planner screen becomes visible again');

list.querySelector = () => null;
controller.update();
assert.equal(bead.style.display, 'none', 'marker hides when no timed task remains');
controller.disconnect();
assert.equal(disconnected, 1, 'observer can be disconnected cleanly');
assert.equal(bead, null, 'disconnect removes the marker from the body overlay');
assert.equal(hostListeners.has('scroll'), false, 'disconnect removes the inner scroll listener');
assert.equal(windowListeners.has('scroll'), false, 'disconnect removes the window scroll listener');
const appCss = readFileSync(new URL('./css/app.css', import.meta.url), 'utf8');
assert.doesNotMatch(appCss, /\.current-time-bead\{[^}]*transition\s*:/, 'current-time marker must not animate its position');
assert.match(appCss, /\.current-time-bead\{position:fixed!important;z-index:2147483000!important\}/, 'current-time bead is in a viewport overlay above clipped schedule areas');
assert.match(appCss, /\.drag-ghost\{z-index:2147483002!important\}/, 'the dragged task card remains above the current-time bead');
assert.match(appCss, /\.modalback\{[^}]*z-index:10000!important/, 'modal overlays remain below the live-time bead layer');
assert.match(appCss, /\.current-time-bead\{[^}]*width:48px;min-width:48px;height:22px;padding:0 4px/, 'desktop current-time bead matches the drag marker width');
assert.match(appCss, /@media\(max-width:600px\)\{\.current-time-bead\{[^}]*width:41px;min-width:41px;height:22px;padding:0 2px/, 'mobile current-time bead matches the drag marker width');
assert.doesNotMatch(readFileSync(new URL('./js/timeline/current-time-bead.js', import.meta.url), 'utf8'), /clampedCenter|minCenter|maxCenter/, 'current-time bead must not shift away from the rail at viewport edges');
console.log('current-time bead: matches drag marker alignment, escapes clipping, and follows scroll in the top overlay');
