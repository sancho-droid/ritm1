import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('css/app.css', 'utf8');
const html = readFileSync('index.html', 'utf8');
const sw = readFileSync('sw.js', 'utf8');

assert.match(css, /#dayContent::before\{[\s\S]*?position:sticky;[\s\S]*?top:0;[\s\S]*?z-index:20;[\s\S]*?height:26px;[\s\S]*?margin-bottom:-26px;[\s\S]*?pointer-events:none;[\s\S]*?linear-gradient\(to bottom/,
  'a sticky gradient overlay fades scrolling schedule cards at the top edge of the native scrollport');
assert.match(css, /#dayContent::before\{[\s\S]*?backdrop-filter:blur\(5px\) saturate\(115%\)/,
  'the scroll-edge overlay blurs the task cards beneath it while leaving card text and controls untouched');
assert.match(css, /#dayContent\{min-height:0;flex:1 1 auto;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;\}/,
  'the fade uses the existing native scroll host without replacing its scroll behavior');
assert.match(html, /css\/app\.css\?v=20261205-2/, 'HTML requests the refreshed stylesheet');
assert.match(sw, /ritm-v1140-week-header-fade/, 'service worker cache generation is refreshed');
assert.match(sw, /css\/app\.css\?v=20261205-2/, 'offline cache precaches the refreshed stylesheet');
console.log('weekday header fade: scroll-edge overlay and cache assertions passed');
