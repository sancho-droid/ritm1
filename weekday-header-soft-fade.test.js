import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('css/app.css', 'utf8');
const html = readFileSync('index.html', 'utf8');
const sw = readFileSync('sw.js', 'utf8');

assert.ok(css.includes('.planner-date-sticky{\n    position:relative!important;\n    z-index:4;\n    isolation:isolate;'), 'the existing weekday header owns the overlay without changing its layout position');
assert.ok(css.includes('.planner-date-sticky::after{') && css.includes('top:calc(100% - 1px);') && css.includes('pointer-events:none;'), 'the fade is an absolute visual layer extending from the existing header');
assert.ok(css.includes('height:clamp(112px,22vw,164px);') && css.includes('transparent 100%);'), 'the transition gradually fades out below the header without a hard separator');
assert.ok(css.includes('backdrop-filter:blur(12px) saturate(115%);') && css.includes('mask-image:linear-gradient(to bottom,#000 0%,#000 10%,transparent 100%);'), 'blur intensity is masked smoothly toward the bottom edge');
assert.ok(css.includes('#dayContent{min-height:0;flex:1 1 auto;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;}'), 'the existing native scroll host remains unchanged');
assert.ok(html.includes('css/app.css?v=20261205-3'), 'HTML requests the updated stylesheet');
assert.ok(sw.includes('ritm-v1150-weekday-soft-fade'), 'service worker cache generation is refreshed');
assert.ok(sw.includes('css/app.css?v=20261205-3'), 'offline cache precaches the updated stylesheet');
console.log('weekday header soft fade: overlay, gradient mask and native scroll assertions passed');
