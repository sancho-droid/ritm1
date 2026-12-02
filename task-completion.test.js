import assert from 'node:assert/strict';
import { createTaskCompletionDomain } from './js/tasks/task-completion.js';
import { parseClock } from './time-engine.js';
import { createDateUtils } from './js/calendar/date-utils.js';
const {dateObj}=createDateUtils(()=>new Date(2026,11,2));
const {applyTaskCompletion}=createTaskCompletionDomain({parseClock,dateObj});
const now=new Date(2026,11,2,9,15,30);

const early={id:'early',date:'2026-12-02',time:'10:00',duration:60,done:false};
applyTaskCompletion(early,true,now);
assert.equal(early.done,true,'completion toggles the task on');
assert.equal(early.doneAt,now.toISOString(),'completion timestamp is retained');
assert.equal(early.actualTime,'09:15','actual completion clock is recorded');
assert.equal(early.completionKind,'early','completion before scheduled start is marked early');

const late={id:'late',date:'2026-12-02',time:'08:00',done:false};
applyTaskCompletion(late,true,now);
assert.equal(late.completionKind,'on-time-or-late','completion at or after planned start is not marked early');

const planned={id:'planned',time:'09:00',duration:30,done:true,doneAt:'old',actualTime:'08:00',completionKind:'early',plannedTime:'11:00',plannedEndTime:'12:00',plannedDuration:60};
applyTaskCompletion(planned,false,now);
assert.equal(planned.done,false,'uncompletion toggles the task off');
assert.equal(planned.doneAt,null,'uncompletion clears completion timestamp');
assert.equal(planned.time,'11:00','uncompletion restores planned start');
assert.equal(planned.endTime,'12:00','uncompletion restores planned end');
assert.equal(planned.duration,60,'uncompletion restores planned duration');
for(const key of ['actualTime','completionKind','plannedTime','plannedEndTime','plannedDuration'])assert.equal(key in planned,false,`${key} is cleared after restoration`);

const unchanged={done:false,time:'12:00'};
applyTaskCompletion(unchanged,false,now);
assert.equal(unchanged.done,false,'reapplying the current state is a no-op');
assert.equal('doneAt' in unchanged,false,'no-op does not add metadata');
console.log('task completion domain: early, late, restore and idempotence assertions passed');
