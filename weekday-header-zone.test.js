import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css=readFileSync('css/app.css','utf8');
const html=readFileSync('index.html','utf8');
const sw=readFileSync('sw.js','utf8');

assert.doesNotMatch(css,/backdrop-filter|filter:\\s*blur|#weekStrip::after|Weekday fade/i,'all blur and weekday fade layers are removed');
assert.match(css,/\\.planner-date-sticky\\{[^}]*padding-top:7px;flex:none;/,'weekday header returns to its normal layout without an overlay stacking context');
assert.match(css,/#dayContent\\{min-height:0;flex:1 1 auto;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;\\}/,'native schedule scrolling remains unchanged');
assert.ok(html.includes('css/app.css?v=20261205-6'),'HTML loads the reset stylesheet');
assert.ok(sw.includes('ritm-v1180-no-blur-reset') && sw.includes('css/app.css?v=20261205-6'),'service worker cache is refreshed for existing clients');
console.log('no-blur reset: all blur layers removed; calendar layout and native scroll preserved');
