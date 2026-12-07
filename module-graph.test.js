import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
const files=['js/app.js','js/storage.js','js/storage/readiness-gate.js','js/storage/lifecycle-controller.js','js/tasks/task-save-controller.js','js/tasks/task-move-controller.js','js/ui/gesture-arbiter.js','js/storage/indexed-db.js','js/storage/state-normalizer.js','js/tasks/task-domain.js','js/tasks/task-completion.js','js/tasks/task-card.js','js/tasks/task-action-menu.js','js/tasks/task-order.js','js/tasks/task-time.js','js/tasks/task-deletion.js','js/tasks/task-drag.js','js/calendar/date-utils.js','js/calendar/calendar-ui.js','js/calendar/move-calendar-ui.js','js/ui/mobile-keyboard.js','js/ui/time-input.js','js/ui/task-form-time.js','js/ui/task-form-controller.js','js/ui/task-form-submit.js','js/ui/day-swipe-controller.js','js/ui/modal-controller.js','js/ui/task-form-ui.js','js/ui/task-visuals.js','js/timeline/timeline-model.js','js/timeline/timeline-geometry.js','js/timeline/current-time-bead.js','js/timeline/timeline-render-index.js','js/screens/secondary-screens.js','js/screens/secondary-screen-data.js','js/screens/family-screen.js','js/screens/day-screen.js','js/screens/free-gap.js','js/screens/quick-add-preview.js','js/screens/quick-add-controller.js','js/screens/screen-router.js'];
const sw=readFileSync('sw.js','utf8');
for(const file of files){
  const source=readFileSync(file,'utf8');
  for(const match of source.matchAll(/from\s+['"](\.[^'"]+)['"]/g)){
    const specifier=match[1],[relative,query='']=specifier.split('?');
    const resolved=path.normalize(path.join(path.dirname(file),relative));
    assert.ok(existsSync(resolved),`${file} import resolves: ${specifier}`);
    const cacheEntry=`'./${resolved.split(path.sep).join('/')}${query?'?'+query:''}'`;
    assert.ok(sw.includes(cacheEntry),`Service Worker precaches imported module: ${cacheEntry}`);
  }
}
console.log('module graph: all imports resolve and are precached');
