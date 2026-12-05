import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const sw = readFileSync('sw.js', 'utf8');
const storage = readFileSync('js/storage/indexed-db.js', 'utf8');

const diagnosticsStart = html.indexOf('<!-- runtime diagnostics: begin -->');
const diagnosticsEnd = html.indexOf('<!-- runtime diagnostics: end -->');
const moduleEntry = html.indexOf('<script type="module" src="./js/app.js?');
assert.ok(diagnosticsStart >= 0 && diagnosticsEnd > diagnosticsStart, 'early runtime diagnostics block exists');
assert.ok(moduleEntry > diagnosticsEnd, 'diagnostics listeners are installed before the application module');
const diagnostics = html.slice(diagnosticsStart, diagnosticsEnd);
const inlineScript = diagnostics.match(/<script>([\\s\\S]*?)<\\/script>/);
assert.ok(inlineScript, 'diagnostic bootstrap is a standalone classic script');
assert.doesNotThrow(() => new Function(inlineScript[1]), 'diagnostic bootstrap has valid JavaScript syntax');
assert.match(diagnostics, /addEventListener\\('error'/, 'global error listener captures startup and resource errors');
assert.match(diagnostics, /addEventListener\\('unhandledrejection'/, 'unhandled promise rejections are captured');
assert.match(diagnostics, /addEventListener\\('securitypolicyviolation'/, 'blocked scripts and resources can be diagnosed');
assert.match(diagnostics, /textContent\\s*=\\s*report/, 'diagnostic details are rendered as text, not executable markup');
assert.match(diagnostics, /navigator\\.clipboard\\.writeText/, 'diagnostics can be copied from supported browsers');
assert.match(diagnostics, /parsed\\.search\\s*=\\s*''/, 'query strings are removed from diagnostic URLs');
assert.doesNotMatch(diagnostics, /indexedDB|localStorage|sessionStorage|fetch\\s*\\(/, 'diagnostics do not read or transmit planner data');
assert.match(sw, /const CACHE = 'ritm-v1214-week-progress-spacing'/, 'new cache generation refreshes the native-scroll marker on existing clients');
assert.match(storage, /DB_NAME='ritm-local',DB_VERSION=1,STORE='app'/, 'existing IndexedDB identity remains unchanged');
assert.doesNotMatch(storage, /deleteDatabase|\\.clear\\s*\\(/, 'diagnostic change does not add destructive storage operations');
console.log('runtime diagnostics: early error capture, safe rendering, URL redaction and storage isolation passed');
