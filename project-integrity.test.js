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
const gestureArbiter = readFileSync('js/ui/gesture-arbiter.js', 'utf8');
const workflow = readFileSync('.github/workflows/time-engine-tests.yml', 'utf8');

const appEntry = html.match(/<script\s+type="module"\s+src="([^"]*js\/app\.js\?v=[^"]+)"/);
assert.ok(appEntry, 'HTML has exactly the expected module application entry');
assert.equal((html.match(/js\/app\.js\?v=/g) || []).length, 1, 'HTML loads the app module once');
assert.ok(sw.includes(`'./${appEntry[1].replace(/^\.\//, '')}'`), 'Service Worker precaches the exact application entry URL');
assert.match(sw, /const CACHE = 'ritm-v1125-native-scroll-bead-day-swipe'/, 'native scroll bead and day gesture changes increment the Service Worker cache generation');
assert.ok(sw.includes("'./js/ui/gesture-arbiter.js?v=20261203-1'"), 'Service Worker precaches the shared gesture arbiter');



assert.ok(css.includes('html,body{height:100%;overflow:hidden;overscroll-behavior:none}'), 'mobile document scrolling is disabled');
assert.ok(css.includes('body{padding-bottom:0!important}'), 'fixed mobile dock does not create document overflow');
assert.ok(css.includes('.app{height:100vh;height:100dvh;min-height:0;overflow:hidden;display:flex;flex-direction:column}'), 'mobile app shell is constrained to the viewport');
assert.ok(css.includes('.layout{flex:1 1 auto;min-height:0;overflow:hidden}'), 'mobile layout cannot extend the document');
assert.ok(css.includes('#dayContent{min-height:0;flex:1 1 auto;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;}'), 'day schedule retains its single inner vertical scroll surface');
assert.ok(css.includes('#dayContent,.panel{scrollbar-width:none!important;-ms-overflow-style:none!important}'), 'mobile scrollbars are visually hidden without disabling scrolling');
assert.match(css,/\.timed-schedule-list \.taskbody\{width:calc\(100% \+ 15px\);margin-left:-5px\}/,'timed task cards reduce their leftward expansion by five pixels while preserving the right-side expansion');
assert.match(css,/\.current-time-bead\{[^}]*width:48px;min-width:48px;height:22px;padding:0 4px/,'desktop current-time bead matches the drag marker width');
assert.match(css,/\.timed-schedule-list \.task-time-rail\{[^}]*justify-self:stretch;[^}]*text-align:center/,'time labels and the live bead share the geometric center of the rail');
assert.ok(css.includes('.timed-schedule-list>.task>.task-time-rail{width:calc(100% + 1px)}'), 'regular-task time label is centered across the full desktop frame-to-card gutter');
assert.ok(css.includes('.timed-schedule-list>.overlap-task-group>.task-time-rail{width:calc(100% + 6px)}'), 'overlap-group time label is centered across the full desktop frame-to-card gutter');
assert.ok(css.includes('width:calc(100% + 14px);') && css.includes('margin-left:-14px;'), 'mobile rail spans from the panel frame edge to the card edge');
assert.ok(css.includes('.timed-schedule-list>.overlap-task-group>.task-time-rail{') && css.includes('margin-left:-14px;'), 'overlap-group rail shares the frame-edge reference on mobile');
assert.ok(!css.includes('.timed-schedule-list .task-time-rail{transform:translateX(-5px)}'), 'the time rail stays centered in its grid track so the viewport clamp cannot push the live bead right');
assert.ok(timeBead.includes('getTimeBeadViewportLeft(firstRail, bead, document, viewportWidth)'), 'current-time marker remains fully visible inside the viewport edges');
assert.match(css,/@media\(max-width:600px\)\{\.current-time-bead\{[^}]*width:41px;min-width:41px;height:22px;padding:0 2px/,'mobile current-time bead matches the drag marker width');
assert.ok(css.includes('#dayContent::-webkit-scrollbar,.panel::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}'), 'WebKit scrollbars are hidden on mobile scroll surfaces');


assert.ok(timeBead.includes('TimeEngine.prepareTimeScalePosition(cachedAnchors)') && timeBead.includes('collectTimelineAnchors'), 'current-time bead uses the shared non-linear task and free-gap anchor map');
assert.ok(!timeBead.includes('CARD_EDGE_GAP'), 'current-time scale endpoints match the exact task-card edges');
assert.ok(!taskDrag.includes('cardEdgeGap'), 'drag-time scale endpoints match the exact task-card edges');

assert.ok(taskDrag.includes('getTimeBeadViewportLeft(rail, marker, document, viewportWidth)'), 'drag marker shares the live-time bead horizontal axis');
assert.ok(taskDrag.includes('marker.style.top = `${markerViewportY}px`'), 'drag-time bead uses clamped viewport coordinates while following the dragged card');
assert.ok(taskDrag.includes('const atTop = centerContentY < minY') && taskDrag.includes('const atBottom = centerContentY > maxY'), 'drag-time bead remains pinned to both time-scale endpoints outside the card area');
assert.ok(css.includes('.drag-time-bead{position:fixed!important;z-index:2147483003!important}'), 'drag-time bead stays above the dragged task card');

const unscheduledDropStart = taskDrag.indexOf('if (!unscheduledList && state.task.time');
const unscheduledDropBranch = taskDrag.slice(unscheduledDropStart, taskDrag.indexOf('return;', unscheduledDropStart));
assert.ok(unscheduledDropBranch.includes('updateTimedDragPreview(state, event)') && !unscheduledDropBranch.includes("marker.style.display = 'none'"), 'drag marker remains clamped at 23:59 while crossing unscheduled task cards');
assert.ok(css.includes('.drag-ghost{z-index:2147483002!important}'), 'dragged task card stays below the drag-time bead');
assert.match(app, /createSerializedStateWriter/, 'application keeps serialized state writes');


assert.match(app, /gestureArbiter\.resolve\(daySwipeStart\.gestureId,dx,dy\)/, 'day paging uses the shared gesture owner');
assert.match(taskDrag, /gestureArbiter\.claim\(state\.gestureId, 'drag'\)/, 'task drag claims ownership before activating');
assert.match(taskDrag, /if \(mode === 'vertical'\)[\s\S]*queueDragScroll\(deltaY\)/, 'vertical scrolling is routed only to the vertical gesture owner');
assert.match(taskDrag, /innerCanScroll = !!scrollHost && scrollHost\.scrollHeight > scrollHost\.clientHeight \+ 1/, 'drag auto-scroll selects the actual inner scroll viewport when it can scroll');
assert.match(taskDrag, /scrollRect\.top \+ 64[\s\S]*scrollRect\.bottom - 64/, 'active task drag retains edge-triggered schedule auto-scroll');
assert.match(gestureArbiter, /active\.mode !== 'pending'/, 'a claimed gesture cannot be replaced by another action');


assert.match(app, /daySwipeExcluded='\.planner-date-sticky,button,input,textarea,select,\.drag-ghost,\.tasktools/, 'day swipe can begin on task cards while controls and drag overlays remain excluded');
assert.match(taskDrag, /scrollHost\.scrollTop \+= pendingDragScroll/, 'touch scrolling on task cards targets the inner day viewport');
assert.match(gestureArbiter, /axisRatio = 1\.15/, 'gesture arbitration uses a deliberate axis threshold');
assert.match(gestureArbiter, /active\.mode = 'vertical'/, 'ambiguous movement defaults to vertical scrolling rather than starting a second action');
assert.match(app, /gestureArbiter\.get\(daySwipeStart\.gestureId\)\?\.mode==='horizontal'\)e\.preventDefault\(\)/, 'horizontal paging suppresses native vertical scroll once it owns the gesture');
assert.match(css, /#dayView\{touch-action:pan-y\}/, 'the full day workspace preserves native vertical scrolling while accepting horizontal gestures');

assert.match(storage, /DB_NAME='ritm-local',DB_VERSION=1,STORE='app'/, 'existing IndexedDB identity and version remain stable');
assert.match(storage, /\.get\('state'\)/, 'existing persisted state key remains stable');
assert.match(storage, /\.put\(value,'state'\)/, 'writes continue to use the existing state key');
assert.doesNotMatch(storage, /deleteDatabase|\.clear\s*\(/, 'storage adapter contains no destructive database reset');
assert.match(storageFacade, /storage\/indexed-db\.js/, 'modular storage facade delegates to the existing adapter');

assert.match(workflow, /for test_file in \*\.test\.js; do/, 'CI discovers and executes every test file, including future additions');
assert.match(workflow, /node --experimental-default-type=module "\$test_file"/, 'CI runs the discovered tests as ES modules');
console.log('project integrity: app entry, offline entry cache, storage contract and complete CI test discovery passed');
