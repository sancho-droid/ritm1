import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as TimeEngine from './time-engine.js';

// Hidden one-second start offset applies only to calculations, never to stored/displayed clock strings.
const adjacentFirst = { id: 'first', time: '12:00', duration: 60 };
const adjacentSecond = { id: 'second', time: '13:00', duration: 120 };
const firstInterval = TimeEngine.conflictInterval(adjacentFirst);
const secondInterval = TimeEngine.conflictInterval(adjacentSecond);
assert.equal(firstInterval.start, 12 * 60 + 1 / 60, 'every task start is shifted by exactly one second in conflict calculations');
assert.equal(firstInterval.end, 13 * 60, 'the first task keeps its original calculated end');
assert.equal(secondInterval.start, 13 * 60 + 1 / 60, 'the next task starts one calculation-second after the shared displayed minute');
assert.equal(secondInterval.end, 15 * 60, 'the next task keeps its original calculated end');
assert.equal(firstInterval.start < secondInterval.end && secondInterval.start < firstInterval.end, false,
  'tasks ending and starting at the same displayed minute do not conflict');
const sameStartFirst = TimeEngine.conflictInterval({ id: 'same-a', time: '12:00', duration: 60 });
const sameStartSecond = TimeEngine.conflictInterval({ id: 'same-b', time: '12:00', duration: 60 });
assert.equal(sameStartFirst.start < sameStartSecond.end && sameStartSecond.start < sameStartFirst.end, true,
  'two tasks assigned the same start time still conflict');
assert.equal(adjacentFirst.time, '12:00', 'the stored/displayed start string remains unchanged');
assert.equal(adjacentSecond.time, '13:00', 'the stored/displayed start string remains unchanged for the adjacent task');
assert.equal(TimeEngine.conflictInterval({ time: '', duration: 30 }), null, 'tasks without a start time do not create a timed conflict interval');
assert.equal(TimeEngine.conflictInterval({ time: '23:59', duration: 2 }).end, 24 * 60 + 1,
  'an interval crossing midnight retains its original end boundary');
console.log('hidden one-second conflict interval: assertions passed');

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8') + readFileSync(new URL('./css/app.css', import.meta.url), 'utf8') + readFileSync(new URL('./js/app.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/tasks/task-card.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/tasks/task-drag.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/storage.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/storage/indexed-db.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/tasks/task-domain.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/calendar/date-utils.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/calendar/calendar-ui.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/ui/mobile-keyboard.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/timeline/timeline-model.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/timeline/timeline-geometry.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/timeline/current-time-bead.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/screens/day-screen.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/screens/quick-add-preview.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/screens/quick-add-controller.js', import.meta.url), 'utf8') + readFileSync(new URL('./js/tasks/task-deletion.js', import.meta.url), 'utf8');
const dayScreen = readFileSync(new URL('./js/screens/day-screen.js', import.meta.url), 'utf8');
const dragController = readFileSync(new URL('./js/tasks/task-drag.js', import.meta.url), 'utf8');
const taskDeletion = readFileSync(new URL('./js/tasks/task-deletion.js', import.meta.url), 'utf8');
const taskMoveController = readFileSync(new URL('./js/tasks/task-move-controller.js', import.meta.url), 'utf8');
const serviceWorker = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
const timeBeadController = readFileSync(new URL('./js/timeline/current-time-bead.js', import.meta.url), 'utf8');
assert.match(html, /const seed=\{tasks:\[\],family:\[\],lists:\[\]\}/, 'a fresh install starts with empty personal and family lists, not demo records');
assert.match(html, /import \* as TimeEngine from '\.\.\/time-engine\.js\?v=20261202-3'/);
assert.match(serviceWorker, /'\.\/time-engine\.js\?v=20261202-3'/, 'service worker precaches the versioned module URL used by the app');
assert.match(html, /\.planner-date-sticky\{[^}]*background:linear-gradient\(to bottom/, 'the planner header uses a single continuous gradient instead of layered blur');
assert.doesNotMatch(html, /\.planner-date-sticky::before\{|\.planner-date-sticky::after\{|\.planner-date-sticky\{[^}]*backdrop-filter:blur\(/, 'the planner header has no extra blur layers or pseudo-element bands');
assert.match(html, /#dayContent\{[^}]*isolation:isolate/, 'scroll content stays in a lower stacking context than the glass header');
assert.match(html, /#dayView:not\(\.hidden\)::after\{[^}]*pointer-events:none;[^}]*background:linear-gradient\(to bottom/, 'the mobile schedule has a non-interactive bottom fade matching the fixed header treatment');
assert.match(html, /#dayView:not\(\.hidden\)::after\{[^}]*inset:auto -13px 0/, 'the bottom fade reaches both inner edges of the mobile schedule frame');
assert.match(html, /\.quick-fab\{z-index:12;\}/, 'the quick-add button stays above the bottom fade without being dimmed');
assert.match(html, /\.quick-fab\{right:16px;bottom:calc\(79px \+ env\(safe-area-inset-bottom\)\);/, 'the quick-add button keeps equal visual spacing from the schedule frame edges');
assert.match(html, /\.week-day\{[^}]*background:var\(--panel2\)/, 'weekday buttons retain their own opaque surfaces above the glass backdrop');
assert.match(html, /\.timed-schedule-list \.task\{grid-template-columns:52px minmax\(0,1fr\) auto\}/);
assert.match(html, /\.timed-schedule-list \.taskbody\{grid-column:2\}/);
assert.match(html, /\.timed-schedule-list \.tasktools\{grid-column:3\}/);
assert.match(html, /\.timed-schedule-list \.task-time-rail\{[^}]*align-self:center/);
assert.doesNotMatch(html, /\.timed-schedule-list \.task-time-rail\{transform:translateX\(-5px\)\}/, 'the time rail stays centered in its grid track so the live bead is not forced right by the edge clamp');
assert.match(html, /@media\(max-width:600px\)\{\.timed-schedule-list \.task\{grid-template-columns:43px minmax\(0,1fr\) auto\}\}/);
assert.doesNotMatch(html, /\.timed-schedule-list \.task-time-range\{display:none\}/, 'planned time range remains visible inside task cards');
assert.match(html, /justify-self:stretch;align-self:center[^}]*text-align:center/, 'time rail labels are centered in the same column as the current-time bead');
assert.match(html, /\.timed-schedule-list>\.task>\.task-time-rail\{width:calc\(100% \+ 1px\)\}/, 'regular-task time labels are centered in the full frame-to-card gutter on desktop');
assert.match(html, /\.timed-schedule-list>\.overlap-task-group>\.task-time-rail\{width:calc\(100% \+ 6px\)\}/, 'overlap-group time labels are centered in the full frame-to-card gutter on desktop');
assert.match(html, /\.schedule-list \.overlap-task-group>\.task \.taskbody\{grid-column:2;grid-row:1;width:calc\(100% \+ 15px\);height:auto!important;min-height:58px;margin-left:-5px/, 'overlap task cards extend to the same horizontal edge as regular timed cards');
assert.match(html, /\.timed-schedule-list>\.task\{min-height:0!important;margin:0!important\}/, 'timed task rows override legacy minimum heights and margins');
assert.match(html, /\.timed-schedule-list>\.task>\.taskbody\{min-height:0!important;margin:0!important\}/, 'timed task card bodies do not reserve extra vertical space');
assert.match(html, /\.timed-schedule-list\{gap:4px!important\}/, 'timed task rows keep only a compact four-pixel separation');
assert.match(html, /\.timed-schedule-list>\.overlap-task-group>\.task\{min-height:0!important;margin:0!important\}/, 'overlap task rows override legacy minimum heights and margins');
assert.match(html, /\.timed-schedule-list>\.task>\.task-time-rail,[\s\S]*?width:calc\(100% \+ 14px\);[\s\S]*?margin-left:-14px/, 'mobile time rail includes the panel border and padding in the frame-to-card gutter');
assert.match(html, /\.timed-schedule-list>\.overlap-task-group>\.task-time-rail\{[\s\S]*?width:calc\(100% \+ 14px\);[\s\S]*?margin-left:-14px/, 'overlap time rail uses the same frame-edge reference on mobile');
assert.match(html, /range\.className='task-time-range'/, 'task card still renders its planned time range');
assert.match(html, /range\.textContent=end&&end!==t\.time\?t\.time\+' – '\+end:t\.time/, 'task card shows start and end for timed tasks with a range');
assert.match(html, /rail\.className='task-time-rail'/);
assert.match(html, /TimeEngine\.timelineTimeForTask\(t,new Date\(\)\)/);
assert.match(html, /TimeEngine\.timeScaleBounds\(timed, now\)/, 'the visible timeline bounds use one consistent render timestamp');
assert.doesNotMatch(dayScreen, /schedule-day-boundary|dayStartBoundary|dayEndBoundary|00:00|23:59/, 'the schedule contains no visible or spacer boundary labels');
assert.match(dragController, /collectTimelineAnchors\(\{ items: list\.children, rootTop: rootRect\.top, now, TimeEngine \}\)/, 'drag captures the same rendered timeline anchors as the live marker');
assert.match(html, /completionKind:occurrence\?\.completionKind\?\?task\.completionKind/);
assert.match(html, /completionKind:occurrence\.completionKind\?\?task\.completionKind/);
assert.match(html, /\.current-time-bead\{position:absolute/);
assert.match(html, /function measureAnchors\(list, root, now\)/, 'the live bead measures the full rendered time-anchor map');
assert.match(html, /TimeEngine\.prepareTimeScalePosition\(cachedAnchors\)/, 'the live bead interpolates from the same task and free-gap anchors as the schedule');
assert.match(html, /if \(cachedAnchors\.length < 2\)/, 'the live bead stays hidden when fewer than two measurable time anchors exist');
assert.match(html, /TimeEngine\.timeScaleOverlapGroups\(timed, now\)/,
  'overlapping tasks are grouped before they are rendered');
assert.match(html, /\.schedule-list \.overlap-task-group>\.task \.task-time-rail\{display:block\}/, 'every overlapping task keeps its own start-time label');
assert.match(html, /groupEl\.className='overlap-task-group'/,
  'overlapping tasks are rendered in a shared visual group');
assert.match(html, /groupEl\.style\.setProperty\('--overlap-count',String\(group\.indices\.length\)\)/,
  'the shared start-time rail spans every naturally stacked overlap card');
assert.match(html, /card\.style\.removeProperty\('height'\)/,
  'overlap cards retain their intrinsic compact height');
assert.doesNotMatch(dayScreen.slice(dayScreen.indexOf('const appendOverlapGroup='),dayScreen.indexOf('timed.forEach')),
  /item\.card\.style\.gridColumn|marginTop|style\.height|gridTemplateRows|baseHeight|groupHeight/,
  'overlap rendering never creates empty duration-sized card areas or side-by-side lanes');
assert.match(html, /item\.classList\.contains\('overlap-task-group'\)/,
  'the current-time bead uses the shared overlap-group boundaries');
assert.match(html, /state\.source\.closest\('\.overlap-task-group'\)/,
  'drag displacement treats an overlap group as one timeline row');
assert.match(html, /item\.dataset\.startMinute/);
assert.match(html, /const card = item\.querySelector\('\.taskbody'\) \|\| item/);
assert.match(html, /new ResizeObserverImpl\(scheduleRefresh\)/, 'bead recalculates after task-card geometry changes');
assert.match(html, /currentTimeBead\.update\(\);const now=/, 'bead follows the live clock');
assert.match(html, /scrollHost\.append\(bead\)/, 'current-time marker is mounted inside the native scroll content');
assert.match(html, /currentBead\.style\.top = lastContentPosition \+ 'px'/, 'live bead keeps a stable content coordinate while native scrolling moves it with the cards');
assert.doesNotMatch(html, /scrollHost\.addEventListener\?\.\('scroll', handleScroll/, 'live bead does not chase compositor scrolling with JavaScript scroll events');
console.log('left time rail UI integration: assertions passed');

const desktopRailRule = html.indexOf('.timed-schedule-list .task{grid-template-columns:52px');
const mobileRailRule = html.indexOf('.timed-schedule-list .task{grid-template-columns:43px');
const legacyMobileGrid = html.indexOf('.schedule-list .task,.unscheduled-list .schedule-task{grid-template-columns:minmax(0,1fr) auto');
assert.ok(desktopRailRule > 0 && desktopRailRule > legacyMobileGrid, 'rail grid overrides legacy mobile grid');
assert.ok(mobileRailRule > legacyMobileGrid, 'mobile rail grid overrides legacy mobile grid');

assert.match(html, /TimeEngine\.timeScaleTaskAnchors\(display, duration, cardRect\.top - rootTop, cardRect\.bottom - rootTop\)/,
  'bead uses each visible bordered card top and bottom as its interval anchors');
assert.match(html, /now\.getSeconds\(\) \/ 60/, 'bead interpolates continuously between minute ticks');
assert.match(html, /},1000\);/,
  'bead geometry refreshes every second');
assert.match(html, /\.current-time-bead\{position:absolute;z-index:7;left:0;top:0;[^}]*transform:translate\(-50%,-50%\)/,
  'bead uses measured horizontal position without a CSS position transition');
assert.doesNotMatch(html, /\.current-time-bead\{[^}]*transition:/,
  'current-time bead position changes immediately during scrolling');
assert.match(html, /\.current-time-bead\{position:absolute;z-index:10000;width:48px;min-width:48px;height:22px;padding:0 4px\}/, 'desktop current-time bead matches the drag marker width');
assert.match(html, /\.drag-time-bead\{position:fixed!important;z-index:2147483003!important\}/, 'the dragged-card bead stays above the current-time bead in viewport coordinates');
assert.match(html, /\.current-time-bead\{position:absolute!important;z-index:2147483000!important\}/, 'current-time bead uses the native scroll content layer independently of the fixed drag-time bead');
assert.match(html, /\.drag-time-bead\{position:fixed!important;z-index:2147483003!important\}/, 'drag-time bead uses viewport coordinates independently of the live bead');
assert.match(html, /\.drag-ghost\{z-index:2147483002!important\}/, 'the dragged card remains above the current-time bead');
assert.match(html, /\.current-time-bead\{position:absolute;z-index:7;left:0;top:0;/,
  'bead horizontal position is measured from the real grid track rather than hardcoded');
assert.match(timeBeadController, /getTimeBeadViewportLeft\(firstRail, bead, document, viewportWidth\)/, 'live bead uses the shared clamped viewport-axis measurement');
assert.match(timeBeadController, /export function getTimeBeadAxisCenter/, 'the exact bead-axis measurement is independently reusable');
assert.match(dragController, /getTimeBeadViewportLeft\(rail, marker, document, viewportWidth\)/, 'drag bead uses the same clamped viewport-axis measurement');
assert.match(timeBeadController, /bead\.style\.left = \(viewportLeft - hostRect\.left - scrollHost\.clientLeft \+ scrollHost\.scrollLeft\) \+ 'px'/, 'live bead converts the shared viewport axis into scroll-host content coordinates');
assert.match(html, /@media\(max-width:600px\)\{\.current-time-bead\{position:absolute;z-index:10000;width:41px;min-width:41px;height:22px;padding:0 2px/,
  'mobile bead matches the centered 43px time rail');
console.log('proportional bead geometry and centered rail integration: assertions passed');
assert.doesNotMatch(html,/class="drag-handle"/, 'task cards no longer show a separate drag button');
assert.match(html,/dragSurface\.addEventListener\('pointerdown'/, 'the full task card is the drag surface');
assert.match(html,/\.schedule-list \.taskbody\{touch-action:none;cursor:grab\}/, 'the full card surface supports pointer drag on touch devices');
assert.match(html,/e\.target\.closest\('button,input,select,textarea,a,\[data-no-drag\]'\)/, 'task actions remain interactive and do not start a drag');
assert.doesNotMatch(html,/\.task\.drag-source\{[^}]*outline:1px dashed/, 'the old card position has no dashed outline');
assert.match(html,/onCancel:\(\)=>render\(\)/, 'an abandoned unscheduled reorder restores the original rendered order');
assert.match(dragController,/else if \(list\) onCancel\?\.\(list\)/, 'pointer cancellation restores an unscheduled list after live DOM reordering');
assert.match(dragController,/state\.dragScaleAnchors = localAnchors\.map\(point => \(\{ minute: point\.minute, y: point\.y \+ contentOffset \}\)\)/, 'drag stores the shared anchor map in native scroll-content coordinates');
assert.match(dragController,/TimeEngine\.timeScaleMinuteAtPosition\(state\.dragScaleAnchors \|\| \[\], centerContentY\)/, 'drag converts pointer position to time through the shared inverse anchor map');
assert.ok(dragController.includes('state.dragScaleTop = anchorYs.length ? Math.min(...anchorYs) : NaN'), 'the upper drag bound comes from the shared full-day anchor map');
assert.ok(dragController.includes('state.dragScaleBottom = anchorYs.length ? Math.max(...anchorYs) : NaN'), 'the lower drag bound comes from the shared full-day anchor map');
assert.doesNotMatch(dragController,/function dragTimeScaleAnchors/, 'drag no longer allocates a temporary anchor array for each pointer update');
assert.match(dragController,/const topY = event\.clientY - state\.grabOffsetY/, 'drag time is measured from the dragged card center');
assert.match(dragController,/query\('\.timed-schedule-list \.taskbody', query\('#scheduledTasks'\)\)/, 'undated drag ghost aligns horizontally with timed cards, leaving the time rail unobstructed');
assert.match(dragController,/state\.ghostLeft = referenceRect\.left;\s*state\.ghostWidth = referenceRect\.width/, 'undated drag ghost uses the same horizontal left edge and width as scheduled task cards');
assert.match(dragController,/height: `\$\{state\.ghostHeight\}px`/, 'undated drag ghost preserves the original card height');
assert.match(dragController,/TimeEngine\.timeScaleMinuteAtPosition\(state\.dragScaleAnchors \|\| \[\], centerContentY\)/, 'drag converts the card center through the shared timeline geometry');
assert.match(dragController,/centerContentY = host && hostRect/, 'internal scrolling preserves the ruler position relative to its card edges');
assert.match(dragController,/const minY = state\.dragScaleTop, maxY = state\.dragScaleBottom/, 'drag range is bounded by the fixed top and bottom edges');
assert.match(dragController,/const centerY = topY \+ state\.ghostHeight \/ 2/, 'drag preview bead stays attached to the dragged card center across every crossed card');
assert.doesNotMatch(dragController,/taskDuration===0&&centerY>=cardRect\.top&&centerY<=cardRect\.bottom/, 'crossed cards cannot take control of the preview bead position');
assert.match(dragController,/marker\.style\.transition = 'none'/, 'drag preview bead has no easing delay and remains attached to the dragged card');
assert.doesNotMatch(dragController,/TimeEngine\.timeScaleMinuteAtPosition\(anchors, topY\)/, 'drag no longer maps the card top edge to a time');
assert.match(dragController,/document\.body\.append\(marker\)/, 'drag-time bead is mounted in the same unclipped viewport overlay');
assert.match(dragController,/marker\.style\.top = `\$\{markerViewportY\}px`/, 'drag bead stays on the dragged card center inside the scale and clamps to the card edges outside it');
assert.match(dragController,/const atTop = centerContentY < minY/, 'dragging above the first time anchor pins the bead to 00:00');
assert.match(dragController,/const atBottom = centerContentY > maxY/, 'dragging below the last time anchor pins the bead to 23:59');
assert.match(dragController,/getTimeBeadViewportLeft\(rail, marker, document, viewportWidth\)/, 'fixed drag bead uses the shared clamped viewport axis');
assert.doesNotMatch(dragController,/event\.clientX < rootRect\.left \|\| event\.clientX > rootRect\.right/, 'drag bead is not hidden when the pointer leaves the timed-list horizontal bounds');
assert.match(dragController,/Math\.round\(minute \/ 5\) \* 5/, 'drag preview snaps to five-minute increments');
assert.match(dragController,/const snapped = atTop \? 0 : atBottom \? TimeEngine\.DAY_END_MINUTES : snapDragMinute\(minute\)/,'drag clamps both day boundaries and snaps interior times to five minutes');
assert.doesNotMatch(dragController,/TimeEngine\.timeScalePosition\(anchors, snapped\)/, 'preview time snapping does not reposition the bead away from the dragged card');
assert.match(dragController,/function dragItemRect\(item\)/, 'drag geometry can ignore temporary visual transforms');
assert.match(dragController,/while \(node && node !== list\)/, 'drag geometry removes transforms from the full ancestor chain');
assert.match(dragController,/function updateDragDisplacement\(state, event\)/, 'neighboring schedule cards receive temporary visual displacement');
assert.match(dragController,/findDragInsertionIndex\(items, centerY, dragItemRect\)/,'drag insertion reuses one measured rectangle per visited row');
assert.match(dragController,/indexDragItems\(all, sourceContainer\)/,'drag displacement pre-indexes original row positions');
assert.doesNotMatch(dragController,/all\.indexOf\(item\)/,'drag displacement avoids repeated linear index searches');
assert.match(dragController,/item\.style\.transform = `translateY\(\$\{shift\}px\)`/, 'neighboring cards move visually without changing their layout data');
assert.match(dragController,/item\.style\.removeProperty\('transform'\)/, 'temporary visual displacement can be removed');
assert.match(dragController,/updateDragDisplacement\(state, event\);\s*updateTimedDragPreview\(state, event\)/, 'schedule displacement updates during pointer movement');
assert.match(dragController,/function clearTaskDrag\(state\)/, 'all displaced cards return to their original visual positions when dragging ends');
assert.match(html,/now\.getSeconds\(\) \/ 60/, 'live current-time bead retains second-level precision independently of drag snapping');
assert.doesNotMatch(dragController,/Math\.round\(minute\)\)/, 'drag preview no longer uses one-minute precision');
assert.match(dragController,/marker\.textContent = state\.task\.time \|\| '00:00'/, 'undated tasks start with a measurable clock-shaped bead so its colon can align to the live time axis');
assert.match(html,/function commitDraggedTaskWithoutTime\(task\)/, 'timed tasks have a dedicated path back to the undated list');
assert.match(taskMoveController,/original\.time='';\s*original\.endTime=''/, 'returning a task to the undated list clears its start and end while retaining its duration');
assert.match(dragController,/state\.dropToUnscheduled = true/, 'dragging a timed task over the undated list activates the return drop target');
assert.match(dragController,/onDropToUnscheduled\?\.\(state\.task\)/, 'dropping a timed task in the undated list clears its scheduled time');
assert.match(dragController,/zone\.className = 'unscheduled-list unscheduled-drop-zone'/, 'an empty undated list receives a temporary visible drop target during drag');
assert.match(html,/if\(t\.isFamily\|\| \(t\.time&&t\.done\)\)return;[\s\S]*?dragSurface\.addEventListener/, 'family and completed timed cards are not draggable');
assert.match(dragController,/const root = query\('#scheduledTasks'\), list = query\('\.timed-schedule-list', root\)/, 'all task drags create a timeline preview target');
assert.match(dragController,/onDropToTime\?\.\(state\.task, drop\.time\)/, 'dropping a dated or undated card on the schedule commits its assigned time');
assert.match(dragController,/state\.reorder = event\.clientX >= rect\.left && event\.clientX <= rect\.right && event\.clientY >= rect\.top && event\.clientY <= rect\.bottom/, 'undated cards distinguish list sorting from dropping into the schedule');
assert.match(dragController,/if \(state\.reorder\) \{[\s\S]*?return;\s*\}\s*\}/, 'leaving the unscheduled list exits its sorting branch before evaluating drop targets');
assert.match(dragController,/state\.reorder = false;\s*updateDragDisplacement\(state, event\);\s*updateTimedDragPreview\(state, event\)/, 'outside the unscheduled list, drag returns to timeline placement and visual slot preview');
assert.match(dragController,/drop\.type === 'reorder' && list/, 'sorting within the unscheduled list remains supported');
assert.match(html,/function moveDraggedTaskToTime\(task,time,\{allowOverlap=false\}=\{\}\)/, 'successful drag has a dedicated persistence path with explicit overlap choice');
assert.match(html,/conflicts=findTaskConflicts\(task,date,time\)/, 'drag gathers every overlapping blocking task before committing');
assert.match(html,/function showDragConflict\(task,date,time,conflicts\)/, 'drag opens a conflict decision dialog');
assert.match(html,/id="dragConflictCombine"/, 'user can explicitly combine overlapping tasks');
assert.match(html,/id="dragConflictChange"/, 'user can choose a different time after a conflict');
assert.match(html,/id="dragConflictCancel"/, 'user can cancel and restore the original task placement');
assert.match(html,/function openDragTimeEditor\(\)/, 'change-time action opens a dedicated time editor');
assert.match(html,/findTaskConflicts\(task,date,time\);if\(conflicts.length\)/, 'a second conflict after changing time requires another decision');
assert.match(html,/moveDraggedTaskToTime\(pendingDragMove.task,pendingDragMove.time,\{allowOverlap:true\}\)/, 'combine explicitly commits an overlapping placement');
assert.match(html,/if\(other\.done\|\|sameTaskOccurrence\(candidate,other\)\|\|other\?\.scheduleMode==='parallel'\)continue;/, 'completed tasks do not block a time slot after they release it');

const dragPreviewAnchors = [{ minute: 13 * 60, y: 100 }, { minute: 14 * 60, y: 200 }];
const draggedCardCenter = 115;
const mappedDragMinute = TimeEngine.timeScaleMinuteAtPosition(dragPreviewAnchors, draggedCardCenter);
assert.equal(TimeEngine.formatClock(Math.round(mappedDragMinute)), '13:09',
  'a card centered over 13:09 previews 13:09, not the time at its top edge');
assert.equal(TimeEngine.formatClock(Math.round(TimeEngine.timeScaleMinuteAtPosition(dragPreviewAnchors, 100))), '13:00',
  'regression fixture demonstrates why using the card top edge produced an earlier time');

const firstTaskAnchors = TimeEngine.timeScaleTaskAnchors(12 * 60, 30, 100, 200);
const nextTaskAnchors = TimeEngine.timeScaleTaskAnchors(12 * 60 + 30, 30, 212, 312);
const sharedBoundary = TimeEngine.timeScalePosition([...firstTaskAnchors, ...nextTaskAnchors], 12 * 60 + 30);
assert.equal(sharedBoundary, 200, 'at a shared timestamp the bead axis lands on the previous card bottom border');
assert.equal(TimeEngine.timeScalePosition([...firstTaskAnchors, ...nextTaskAnchors], 12 * 60), 100,
  'task start aligns with the top border of the card');
assert.equal(TimeEngine.timeScalePosition([...firstTaskAnchors, ...nextTaskAnchors], 12 * 60 + 15), 150,
  'during the task the bead axis interpolates inside the card');
assert.ok(TimeEngine.timeScalePosition([...firstTaskAnchors, ...nextTaskAnchors], 12 * 60 + 30 + 0.001) > 212,
  'after the shared boundary the bead continues from the next card top, preserving the visible inter-card gap');
assert.equal(TimeEngine.timeScalePosition([...firstTaskAnchors, ...nextTaskAnchors], 12 * 60 + 45), 262,
  'the next task is interpolated from its own top edge to its bottom edge');
console.log('shared task-boundary geometry: assertions passed');

const pointTaskDragAnchors = [
  { minute: 11 * 60 + 45, y: 100 }, { minute: 11 * 60 + 45, y: 150 },
  { minute: 11 * 60 + 50, y: 162 }, { minute: 11 * 60 + 50, y: 212 }
];
for (const y of [100, 112, 125, 149, 150]) {
  assert.equal(TimeEngine.formatClock(TimeEngine.timeScaleMinuteAtPosition(pointTaskDragAnchors, y)), '11:45',
    'the entire first durationless task card retains 11:45 during drag');
}
for (const y of [162, 175, 190, 211, 212]) {
  assert.equal(TimeEngine.formatClock(TimeEngine.timeScaleMinuteAtPosition(pointTaskDragAnchors, y)), '11:50',
    'the entire next durationless task card switches cleanly to 11:50');
}
assert.ok(TimeEngine.timeScaleMinuteAtPosition(pointTaskDragAnchors, 156) > 11 * 60 + 45,
  'only the visual gap between durationless cards interpolates between their times');
console.log('durationless drag-card time lock: assertions passed');
const fixedDayRuler = [{ minute: 0, y: 100 }, { minute: 1439, y: 1100 }];
assert.equal(TimeEngine.timeScaleMinuteAtPosition(fixedDayRuler, 100), 0,
  'the top edge of the available timeline always represents midnight');
assert.equal(TimeEngine.timeScaleMinuteAtPosition(fixedDayRuler, 600), 719.5,
  'the ruler distributes all 1,439 minute steps uniformly through the available height');
assert.equal(TimeEngine.timeScaleMinuteAtPosition(fixedDayRuler, 1100), 1439,
  'the bottom edge of the available timeline always represents 23:59');
assert.equal(TimeEngine.formatClock(Math.max(0, Math.min(1435, Math.round(TimeEngine.timeScaleMinuteAtPosition(fixedDayRuler, 1100) / 5) * 5))), '23:55',
  'the final five-minute snap remains inside the 23:59 day boundary');
console.log('fixed full-day drag ruler: assertions passed');


// Bottom quick-add menu replaces the old inline field and offers expansion to the full form.
assert.doesNotMatch(html, /id="quickInlineForm"/, 'top inline quick-add form is removed');
assert.match(html, /id="quickFab"[^>]*aria-label="Быстро добавить задачу"/, 'bottom plus opens quick-add');
assert.match(html, /id="quickAddExpand"[^>]*>Развернуть</, 'compact quick-add provides a labeled header expansion control');
assert.match(html, /\$\('#quickFab'\)\.onclick=\(\)=>openQuickAdd\(/, 'plus consistently opens the compact quick-add flow');
assert.match(html, /\$\('#quickAddExpand'\)\.onclick=quickAddController\.expandQuickAdd/, 'expand action is delegated to the quick-add controller');
assert.match(html, /const parsed=raw\?parseQuickTask\(raw,getQuickAddDate\(\)\|\|getSelected\(\)\):null;/, 'empty quick-add input skips parsing instead of blocking expansion');
assert.match(html, /if\(!parsed\?\.name\)\{\s*\$\('#taskDate'\)\.value=key\(getQuickAddDate\(\)\|\|getSelected\(\)\);\s*setTimeout\(\(\)=>\$\('#taskName'\)\.focus\(\),80\);\s*return;/, 'empty expansion opens a clean task form focused on its name');
assert.match(html, /\$\('#taskName'\)\.value=parsed\.name;/, 'non-empty quick-add text is still transferred into the full task form');
assert.match(html, /\.quick-add-expand-head\{min-height:0;min-width:0;[^}]*border:0;[^}]*background:transparent/,
  'the expand action is styled as plain text without a button frame or fill');
assert.match(html, /\.quick-add-expand-head:hover\{background:transparent/,
  'hover does not restore a button background');
assert.match(html, /\.overlap-task-group\{display:grid;grid-template-columns:52px minmax\(0,1fr\);grid-auto-rows:auto/,
  'overlapping tasks keep a dedicated time rail and a single full-width card column');
assert.match(html, /\.overlap-task-group\{grid-template-columns:43px minmax\(0,1fr\);column-gap:5px/,
  'mobile overlap groups preserve the time rail without squeezing cards into side-by-side lanes');
assert.match(html, /groupEl\.style\.setProperty\('--overlap-count',String\(group\.indices\.length\)\)/,
  'the shared start-time rail spans the naturally stacked overlap cards');
assert.doesNotMatch(dayScreen.slice(dayScreen.indexOf('const appendOverlapGroup='),dayScreen.indexOf('timed.forEach')),
  /baseHeight|groupHeight|marginTop|style\.height|gridTemplateRows|overlap-lanes/,
  'overlap rendering never scales card height or positions cards in empty duration-sized lanes');
console.log('bottom quick-add interface: assertions passed');
assert.doesNotMatch(html, /\$\('#quickInlineForm'\)/, 'tab switching never touches the removed inline quick-add form');
assert.doesNotMatch(html, /quickAddToShelfBtn/, 'quick-add markup and handlers contain no references to the removed shelf button');
assert.ok(html.includes("import { parseQuickTask as parseQuickTaskText } from '../quick-add-parser.js?v=20261128-3';"), 'quick-add parser is loaded as a versioned module');
assert.match(html, /quick-add-expand-head/, 'expand action is placed in the quick-add header');
assert.doesNotMatch(html, /id="quickAddModal"[^]*?aria-label="Закрыть"/, 'quick-add modal no longer has a close-cross control');
assert.ok(html.includes('document.activeElement?.blur?.()'), 'expanding quick-add blurs the text field before opening the full task form');
assert.match(html, /quick-parse-choices/, 'ambiguous dotted date/time values show explicit choices');
assert.ok(html.includes('.quick-add-modal .quick-preview.has-choices{display:block!important}'), 'quick-add preview becomes visible only when date/time clarification is needed');
assert.ok(html.includes("box.classList.toggle('has-choices',!!quickParsed.ambiguity)"), 'ambiguity controls the clarification preview visibility');
assert.ok(serviceWorker.includes("'./quick-add-parser.js?v=20261128-3'"), 'service worker precaches the versioned quick-add parser module');



// Same-start and transitively overlapping tasks share a visual time group.
const uiOverlapNow=new Date(2026,10,24,12,30);
assert.deepEqual(TimeEngine.timeScaleOverlapGroups([
  {id:'long',time:'12:00',duration:120},
  {id:'short',time:'12:00',duration:60},
  {id:'later',time:'13:30',duration:30}
],uiOverlapNow),[
  {start:720,end:840,indices:[0,1,2],lanes:[0,1,1],laneCount:2}
],'the current-time bead uses the full interval of a same-start overlap group');
console.log('overlap group UI integration: assertions passed');


// Delete scope is offered only when the referenced parent task is genuinely recurring.
assert.match(taskDeletion, /function askDelete\(item\)\{\s*setDeletingTask\(item\);\s*const db=getDb\(\),series=item\.seriesId\?db\.tasks\.find\(task=>task\.id===item\.seriesId\):null;\s*if\(isRecurringTask\(series\)\)/,
  'delete period chooser is restricted to tasks with a supported repeat rule');
assert.match(taskDeletion, /function isRecurringTask\(task\)\{[^}]*'daily'[^}]*'interval'/,
  'malformed and unknown repeat values are not classified as recurring');
assert.doesNotMatch(taskDeletion, /if\(item\.seriesId&&getDb\(\)\.tasks\.find\(task=>task\.id===item\.seriesId\)\?\.repeat\?\.type!=='none'\)/,
  'a seriesId alone never triggers the recurring delete scope chooser');
assert.match(taskDeletion, /else deleteSingleTask\(item\)/,
  'a non-recurring task is deleted immediately without opening a confirmation dialog');
assert.doesNotMatch(html, /id="deleteConfirmModal"|\$\('#confirmDeleteBtn'\)/,
  'the obsolete single-task delete confirmation UI is removed');
assert.match(taskDeletion, /function deleteRepeatScope\(item,scope\)\{[^]*?if\(item\.fromEditor\)closeModal\('taskModal'\);\s*persist\(\);/,
  'deleting a recurring occurrence from the editor closes the editor after the scope is applied');

assert.match(html, /#dayContent\{position:relative\}/, 'the scroll host establishes a stable content coordinate system for the marker');
