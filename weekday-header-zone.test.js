import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css=readFileSync('css/app.css','utf8');
const html=readFileSync('index.html','utf8');
const sw=readFileSync('sw.js','utf8');

assert.match(css,/\.planner-date-sticky #weekStrip\{[\s\S]*?overflow:visible!important/,'week strip allows its visual overlay to extend beyond its own box');
assert.match(css,/\.planner-date-sticky #weekStrip::after\{[\s\S]*?left:-14px;[\s\S]*?right:0;[\s\S]*?bottom:-156px/,'overlay extends to the schedule frame edge on the left and below the week controls');
assert.match(css,/\.planner-date-sticky #weekStrip::after\{[\s\S]*?backdrop-filter:blur\(14px\)[\s\S]*?mask-image:linear-gradient\(to bottom,transparent 0px,#000 12px,#000 36%,transparent 43%,transparent 51%,#000 58%,#000 76%,transparent 100%\)/,'blur and tint are masked to a gradual band, leaving the progress area clear');
assert.match(css,/\.planner-date-sticky #weekStrip \.week-day\{[\s\S]*?z-index:1/,'weekday buttons remain sharp above the fade layer');
assert.match(css,/#dayContent\{min-height:0;flex:1 1 auto;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;\}/,'native schedule scrolling remains unchanged');
assert.ok(html.includes('css/app.css?v=20261205-5'),'HTML loads the refreshed stylesheet');
assert.ok(sw.includes('ritm-v1170-weekday-fade-early') && sw.includes('css/app.css?v=20261205-5'),'service worker cache is refreshed');
assert.match(css,/transparent 0px,#000 12px/,'fade begins five pixels before the weekday buttons, accounting for the six-pixel strip inset');
console.log('weekday fade zone: placement, width, mask, controls and native scroll passed');
