import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCurrentTimeBeadController } from './js/timeline/current-time-bead.js';

let bead, observed = [], disconnected = 0, collected = 0, prepared = 0, positioned = 0, observerCallback;
let rootTop = 100, scrollTop = 0, railColonLeft = 110;
const childA = {}, childB = {};
const railTextNode = { nodeType: 3, textContent: '10:00' };
const beadTextNode = { nodeType: 3, textContent: '12:34' };
const rail = { firstChild: railTextNode };
const list = {
  children: [childA, childB],
  querySelector: selector => selector === '.task' ? {} : selector === '.task-time-rail' ? rail : null,
};
const scrollHost = {
  scrollLeft: 0, clientTop: 0, clientLeft: 0, clientWidth: 320,
  get scrollTop() { return scrollTop; },
  append(node) { bead = node; },
  getBoundingClientRect: () => ({ top: 0, left: 0 }),
};
const root = {
  style: {}, append() { throw new Error('current-time bead must be mounted in the scroll-content layer'); },
  closest: selector => selector === '#dayContent' ? scrollHost : null,
  querySelector(selector) { return selector === '.timed-schedule-list' ? list : null; },
  getBoundingClientRect: () => ({ top: rootTop, left: 100 }),
};
globalThis.Node = { TEXT_NODE: 3 };
const document = {
  body: { append() { throw new Error('current-time bead must not be mounted under body as a fixed overlay'); } },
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
assert.ok(bead, 'current-time bead is mounted inside the scroll host, not under body');
assert.equal(observed.length, 4, 'observer tracks timeline, divider and individual timeline rows');
assert.equal(bead.style.display, 'flex', 'marker appears when a task and timeline position exist');
assert.equal(bead.style.top, '223px', 'marker uses stable scroll-content coordinates');
assert.equal(bead.style.left, '114px', 'marker center stays on the time-rail colon in scroll-content coordinates with the drag marker width');
assert.match(bead.textContent, /^\d{2}:\d{2}$/);
assert.equal(collected, 1, 'timeline geometry is measured on initial mount');
assert.equal(prepared, 1, 'interpolation data is prepared once when geometry is measured');
assert.equal(positioned, 1);

rootTop = 50;
scrollTop = 50;
controller.update();
assert.equal(bead.style.top, '223px', 'marker keeps the same content coordinate while native scrolling moves it with its cards');
assert.equal((Number.parseFloat(bead.style.top) - scrollTop) + 'px', '173px', 'marker viewport position follows scrollTop without a scroll event or JavaScript animation');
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

list.querySelector = () => null;
controller.update();
assert.equal(bead.style.display, 'none', 'marker hides when no timed task remains');
controller.disconnect();
assert.equal(disconnected, 1, 'observer can be disconnected cleanly');
assert.equal(bead, null, 'disconnect removes the marker from the scroll host');
const appCss = readFileSync(new URL('./css/app.css', import.meta.url), 'utf8');
assert.doesNotMatch(appCss, /\.current-time-bead\{[^}]*transition\s*:/, 'current-time marker must not animate its position');
assert.match(appCss, /#dayContent\{position:relative\}/, 'the scroll host establishes the marker content coordinate system');
assert.match(appCss, /\.current-time-bead\{[^}]*width:48px;min-width:48px;height:22px;padding:0 4px/, 'desktop current-time bead matches the drag marker width');
assert.match(appCss, /@media\(max-width:600px\)\{\.current-time-bead\{[^}]*width:41px;min-width:41px;height:22px;padding:0 2px/, 'mobile current-time bead matches the drag marker width');
assert.doesNotMatch(readFileSync(new URL('./js/timeline/current-time-bead.js', import.meta.url), 'utf8'), /clampedCenter|minCenter|maxCenter/, 'current-time bead must not shift away from the rail at viewport edges');
console.log('current-time bead: matches drag marker horizontal alignment and follows native scroll content');
