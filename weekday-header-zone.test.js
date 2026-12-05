import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css=readFileSync('css/app.css','utf8');
const html=readFileSync('index.html','utf8');
const app=readFileSync('js/app.js','utf8');
const sw=readFileSync('sw.js','utf8');
const calendar=readFileSync('js/calendar/calendar-ui.js','utf8');

assert.match(css,/\.planner-date-sticky\{[\s\S]*?position:absolute!important;[\s\S]*?background:linear-gradient\(to bottom,[\s\S]*?transparent 100%\)!important;/,'the planner header uses one continuous background gradient with no blur layers');
assert.doesNotMatch(css,/\.planner-date-sticky::before\{|\.planner-date-sticky::after\{|backdrop-filter:blur\(/,'the planner header has no separate blur or edge overlays');
assert.match(css,/\.planner-date-sticky \.week-day\{background:transparent;\}/,'weekday buttons reveal the single gradient behind the header');
assert.match(css,/\.planner-date-sticky \.week-day\.selected\{background:var\(--accent\);/,'selected weekday buttons retain their full accent fill above the header gradient');
assert.match(css,/\.planner-date-sticky \.week-day\.today:not\(\.selected\)\{border-color:var\(--accent\);box-shadow:inset 0 0 0 1px var\(--accent\);\}/,'the unselected current weekday is outlined independently');
assert.match(calendar,/dateString===key\(getSelected\(\)\)\?' selected':' '\)\+\(dateString===key\(getToday\(\)\)\?' today':' '\)/,'the weekday strip renders current-day and selected-day states independently');
assert.match(css,/#dayContent\{[\s\S]*?position:absolute;[\s\S]*?inset:0 auto 0 0;[\s\S]*?isolation:isolate;[\s\S]*?padding:calc\(var\(--ritm-planner-header-height,104px\) \+ 8px\)[\s\S]*?overflow-y:auto;/,'the schedule scroll viewport extends behind the header while retaining its own native scroll surface');
assert.match(app,/new ResizeObserver\(syncPlannerHeaderHeight\)/,'header height is measured rather than hardcoded for different screen widths');
assert.match(app,/plannerDayView\.style\.setProperty\('--ritm-planner-header-height'/,'measured header height reserves the initial content position');
assert.match(html,/class="planner-date-sticky"[\s\S]*?id="dayContent"/,'the existing DOM order and independent header/content elements are preserved');
assert.ok(html.includes('css/app.css?v=20261205-11')&&html.includes('js/app.js?v=20261205-3'),'HTML loads the refreshed stylesheet and header measurement');
assert.ok(sw.includes('ritm-v1212-weekday-selection-states')&&sw.includes('css/app.css?v=20261205-10')&&sw.includes('js/app.js?v=20261205-3'),'service worker refreshes both updated assets');
assert.match(css,/#dayContent\{[\s\S]*?touch-action:pan-y/,'native vertical touch scrolling remains enabled');
console.log('paper-layer header: anchored glass, measured overlap, fade edge and native scrolling passed');
