import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css=readFileSync('css/app.css','utf8');
const html=readFileSync('index.html','utf8');
const app=readFileSync('js/app.js','utf8');
const sw=readFileSync('sw.js','utf8');

assert.match(css,/\.planner-date-sticky\{[\s\S]*?position:absolute!important;[\s\S]*?z-index:20!important;[\s\S]*?backdrop-filter:blur\(14px\) saturate\(125%\)/,'the date and weekday header forms an anchored translucent glass layer');
assert.match(css,/\.planner-date-sticky::before\{[\s\S]*?height:32px;[\s\S]*?backdrop-filter:blur\(18px\)[\s\S]*?transparent 0%/,'the upper rounded edge fades into the glass header without a hard cutoff');
assert.match(css,/\.planner-date-sticky::after\{[\s\S]*?bottom:-38px;[\s\S]*?height:48px;[\s\S]*?backdrop-filter:blur\(20px\)[\s\S]*?transparent 100%/,'the lower edge uses a wider, softer blur fade into the scrolling schedule');
assert.match(css,/#dayContent\{[\s\S]*?position:absolute;[\s\S]*?inset:0 auto 0 0;[\s\S]*?isolation:isolate;[\s\S]*?padding:calc\(var\(--ritm-planner-header-height,104px\) \+ 8px\)[\s\S]*?overflow-y:auto;/,'the schedule scroll viewport extends behind the header while retaining its own native scroll surface');
assert.match(app,/new ResizeObserver\(syncPlannerHeaderHeight\)/,'header height is measured rather than hardcoded for different screen widths');
assert.match(app,/plannerDayView\.style\.setProperty\('--ritm-planner-header-height'/,'measured header height reserves the initial content position');
assert.match(html,/class="planner-date-sticky"[\s\S]*?id="dayContent"/,'the existing DOM order and independent header/content elements are preserved');
assert.ok(html.includes('css/app.css?v=20261205-8')&&html.includes('js/app.js?v=20261205-3'),'HTML loads the refreshed stylesheet and header measurement');
assert.ok(sw.includes('ritm-v1200-soft-header-edges')&&sw.includes('css/app.css?v=20261205-8')&&sw.includes('js/app.js?v=20261205-3'),'service worker refreshes both updated assets');
assert.match(css,/#dayContent\{[\s\S]*?touch-action:pan-y/,'native vertical touch scrolling remains enabled');
console.log('paper-layer header: anchored glass, measured overlap, fade edge and native scrolling passed');
