import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCurrentTimeBeadController } from './js/timeline/current-time-bead.js';

let bead = null, observed = [], disconnected = 0, observerCallback;
let rootVisible = true, scrollTop = 0, secondCardBottom = 600;
const railTextNode = { nodeType: 3, textContent: '10:00' };
const rail = { firstChild: railTextNode };
const cardA = { getBoundingClientRect: () => ({ top: 200 - scrollTop, bottom: 260 - scrollTop, left: 20, right: 280, width: 260, height: 60 }) };
const cardB = { getBoundingClientRect: () => ({ top: 500 - scrollTop, bottom: secondCardBottom - scrollTop, left: 20, right: 280, width: 260, height: secondCardBottom - 500 }) };
let cards = [cardA, cardB];
const list = {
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
  getBoundingClientRect: () => ({ top: 100, left: 0, width: rootVisible ? 320 : 0, height: rootVisible ? 800 : 0 }),
};
globalThis.Node = { TEXT_NODE: 3 };
globalThis.window = {
  addEventListener() {},
  removeEventListener() {},
};
const document = {
  body: { append() { throw new Error('live bead must not be mounted in a second overlay'); } },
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
  document,
  TimeEngine: { DAY_END_MINUTES: 1439 },
  key: date => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
  getSelected: () => today,
  ResizeObserver: Observer,
  requestAnimationFrame: callback => callback(),
});
controller.mount(list, {});
assert.ok(bead, 'current-time bead is mounted in the native scroll surface');
assert.equal(observed.length, 4, 'observer tracks the list, divider and each visible task card');
assert.equal(bead.style.display, 'flex', 'marker appears when timed cards define a measurable scale');
assert.equal(bead.style.left, '114px', 'marker center stays aligned to the time-rail colon in scroll-content coordinates');
const now = new Date();
const minute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
const expectedTop = 200 + 400 * minute / 1439;
assert.ok(Math.abs(parseFloat(bead.style.top) - expectedTop) < 1, 'marker maps the current clock minute across the first-card top and last-card bottom');
assert.match(bead.textContent, /^\\d{2}:\\d{2}$/);

const firstTop = bead.style.top;
scrollTop = 50;
controller.update();
assert.ok(Math.abs(parseFloat(bead.style.top) - parseFloat(firstTop)) < 0.1, 'native scrolling does not shift the content-relative bead position');
assert.equal(observed.length, 4, 'scrolling does not remeasure task geometry');

secondCardBottom = 800;
observerCallback();
const refreshedTop = parseFloat(bead.style.top);
const expectedRefreshedTop = 200 + 600 * minute / 1439;
assert.ok(Math.abs(refreshedTop - expectedRefreshedTop) < 2, 'resize recalculates the scale when the final card edge moves');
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
assert.equal(bead, null, 'disconnect removes the marker from the scroll surface');

const appCss = readFileSync(new URL('./css/app.css', import.meta.url), 'utf8');
assert.doesNotMatch(appCss, /\\.current-time-bead\\{[^}]*transition\\s*:/, 'current-time marker must not animate its position');
assert.match(appCss, /\\.current-time-bead\\{position:absolute!important;z-index:2147483000!important\\}/, 'current-time bead moves with the native scroll surface');
assert.match(appCss, /\\.drag-time-bead\\{position:fixed!important;z-index:2147483001!important\\}/, 'drag-time bead keeps its independent viewport layer');
assert.match(appCss, /\\.drag-ghost\\{z-index:2147483002!important\\}/, 'the dragged task card remains above both time beads');
assert.match(appCss, /\\.modalback\\{[^}]*z-index:10000!important/, 'modal overlays remain below the live-time bead layer');
assert.match(appCss, /\\.current-time-bead\\{[^}]*width:48px;min-width:48px;height:22px;padding:0 4px/, 'desktop current-time bead matches the drag marker width');
assert.match(appCss, /@media\\(max-width:600px\\)\\{\\.current-time-bead\\{[^}]*width:41px;min-width:41px;height:22px;padding:0 2px/, 'mobile current-time bead matches the drag marker width');
console.log('current-time bead: card-edge scale, content-relative coordinates and native scrolling passed');
