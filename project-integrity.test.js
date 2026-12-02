import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const app = readFileSync('js/app.js', 'utf8');
const storage = readFileSync('js/storage/indexed-db.js', 'utf8');
const storageFacade = readFileSync('js/storage.js', 'utf8');
const sw = readFileSync('sw.js', 'utf8');
const workflow = readFileSync('.github/workflows/time-engine-tests.yml', 'utf8');

const appEntry = html.match(/<script\s+type="module"\s+src="([^"]*js\/app\.js\?v=[^"]+)"/);
assert.ok(appEntry, 'HTML has exactly the expected module application entry');
assert.equal((html.match(/js\/app\.js\?v=/g) || []).length, 1, 'HTML loads the app module once');
assert.ok(sw.includes(`'./${appEntry[1].replace(/^\.\//, '')}'`), 'Service Worker precaches the exact application entry URL');
assert.match(sw, /const CACHE = 'ritm-v1090-vertical-task-drag'/, 'startup fix increments the Service Worker cache generation so existing clients fetch fresh modules');
assert.match(app, /createSerializedStateWriter/, 'application keeps serialized state writes');
assert.match(app, /e\.target\.closest\('button,input,textarea,select,\.task,\.taskbody,\.drag-ghost,\.unscheduled-list/, 'touching a task cannot start the day-level horizontal swipe gesture');

assert.match(storage, /DB_NAME='ritm-local',DB_VERSION=1,STORE='app'/, 'existing IndexedDB identity and version remain stable');
assert.match(storage, /\.get\('state'\)/, 'existing persisted state key remains stable');
assert.match(storage, /\.put\(value,'state'\)/, 'writes continue to use the existing state key');
assert.doesNotMatch(storage, /deleteDatabase|\.clear\s*\(/, 'storage adapter contains no destructive database reset');
assert.match(storageFacade, /storage\/indexed-db\.js/, 'modular storage facade delegates to the existing adapter');

assert.match(workflow, /for test_file in \*\.test\.js; do/, 'CI discovers and executes every test file, including future additions');
assert.match(workflow, /node --experimental-default-type=module "\$test_file"/, 'CI runs the discovered tests as ES modules');
console.log('project integrity: app entry, offline entry cache, storage contract and complete CI test discovery passed');
