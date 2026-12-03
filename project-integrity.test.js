import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const app = readFileSync('js/app.js', 'utf8');
const storage = readFileSync('js/storage/indexed-db.js', 'utf8');
const storageFacade = readFileSync('js/storage.js', 'utf8');
const sw = readFileSync('sw.js', 'utf8');
const css = readFileSync('css/app.css', 'utf8');
const timeBead = readFileSync('js/timeline/current-time-bead.js', 'utf8');
const taskDrag = readFileSync('js/tasks/task-drag.js', 'utf8');
const workflow = readFileSync('.github/workflows/time-engine-tests.yml', 'utf8');

const appEntry = html.match(/<script\s+type="module"\s+src="([^"]*js\/app\.js\?v=[^"]+)"/);
assert.ok(appEntry, 'HTML has exactly the expected module application entry');
assert.equal((html.match(/js\/app\.js\?v=/g) || []).length, 1, 'HTML loads the app module once');
assert.ok(sw.includes(`'./${appEntry[1].replace(/^\.\//, '')}'`), 'Service Worker precaches the exact application entry URL');
assert.match(sw, /const CACHE = 'ritm-v1098-drag-swipe-arbitration'/, 'current-time axis fix increments the Service Worker cache generation');
assert.ok(html.includes('./css/app.css?v=20261202-6'), 'HTML loads the current stylesheet version');
assert.ok(sw.includes("'./css/app.css?v=20261202-6'"), 'Service Worker precaches the current stylesheet URL');
assert.ok(sw.includes("'./js/timeline/current-time-bead.js?v=20261202-6'"), 'Service Worker precaches the current-time marker module');
assert.ok(css.includes('html,body{height:100%;overflow:hidden;overscroll-behavior:none}'), 'mobile document scrolling is disabled');
assert.ok(css.includes('body{padding-bottom:0!important}'), 'fixed mobile dock does not create document overflow');
assert.ok(css.includes('.app{height:100vh;height:100dvh;min-height:0;overflow:hidden;display:flex;flex-direction:column}'), 'mobile app shell is constrained to the viewport');
assert.ok(css.includes('.layout{flex:1 1 auto;min-height:0;overflow:hidden}'), 'mobile layout cannot extend the document');
assert.ok(css.includes('#dayContent{min-height:0;flex:1 1 auto;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;}'), 'day schedule retains its single inner vertical scroll surface');
assert.ok(css.includes('#dayContent,.panel{scrollbar-width:none!important;-ms-overflow-style:none!important}'), 'mobile scrollbars are visually hidden without disabling scrolling');
assert.ok(css.includes('#dayContent::-webkit-scrollbar,.panel::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}'), 'WebKit scrollbars are hidden on mobile scroll surfaces');
assert.ok(timeBead.includes('const desiredCenter = targetColon - beadColonOffset - rootRect.left') && !timeBead.includes('safeLeft'), 'current-time bead center stays anchored to the timeline colon without edge clamping');
assert.match(app, /createSerializedStateWriter/, 'application keeps serialized state writes');
assert.match(app, /daySwipeHost\.addEventListener\('touchstart'/, 'day swipe has a native touch-event path for iOS Safari');
assert.match(app, /daySwipeHost\.addEventListener\('touchmove'/, 'touch movement updates the day swipe preview');
assert.match(app, /function moveDaySwipe\(x,y,id\)\{[^}]*taskDrag\.getTouchDragState\(\)\?\.started[^}]*resetDaySwipe\(\)/, 'day paging yields once a task drag has actually started');
assert.match(app, /daySwipeHost\.addEventListener\('touchend'/, 'touch end commits a horizontal day change');
assert.match(app, /daySwipeHost\.addEventListener\('pointerdown',e=>\{if\(e\.pointerType==='touch'\)return/, 'touch input is handled once through native touch events, not duplicate pointer events');
assert.match(app, /daySwipeExcluded='\.planner-date-sticky,button,input,textarea,select,\.drag-ghost,\.tasktools/, 'day swipe can begin on task cards while controls and drag overlays remain excluded');
assert.match(taskDrag, /scrollHost\.scrollTop \+= pendingDragScroll/, 'touch scrolling on task cards targets the inner day viewport');
assert.match(taskDrag, /Math\.abs\(deltaYFromStart\) > Math\.abs\(deltaX\) \* 1\.15/, 'vertical scrolling and horizontal day paging use separate gesture axes');
assert.match(css, /#dayView\{touch-action:pan-y\}/, 'the full day workspace preserves native vertical scrolling while accepting horizontal gestures');

assert.match(storage, /DB_NAME='ritm-local',DB_VERSION=1,STORE='app'/, 'existing IndexedDB identity and version remain stable');
assert.match(storage, /\.get\('state'\)/, 'existing persisted state key remains stable');
assert.match(storage, /\.put\(value,'state'\)/, 'writes continue to use the existing state key');
assert.doesNotMatch(storage, /deleteDatabase|\.clear\s*\(/, 'storage adapter contains no destructive database reset');
assert.match(storageFacade, /storage\/indexed-db\.js/, 'modular storage facade delegates to the existing adapter');

assert.match(workflow, /for test_file in \*\.test\.js; do/, 'CI discovers and executes every test file, including future additions');
assert.match(workflow, /node --experimental-default-type=module "\$test_file"/, 'CI runs the discovered tests as ES modules');
console.log('project integrity: app entry, offline entry cache, storage contract and complete CI test discovery passed');
