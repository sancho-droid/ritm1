import assert from 'node:assert/strict';
import { createDateUtils } from './js/calendar/date-utils.js';
import { createTaskDomain } from './js/tasks/task-domain.js';
import { createTaskDeletionController } from './js/tasks/task-deletion.js';
const fixedNow=new Date(2026,11,2);
const {dateObj,addDays,weekBounds}=createDateUtils(()=>fixedNow);
const key=date=>{
  const value=date instanceof Date?date:dateObj(date);
  return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
};
function makeController(db,{scope='1',preservePast}={}){
  let deletingTask=null,persisted=0,closed=[] ,scopeCalls=0,preserved=[];
  const {occursOn}=createTaskDomain({getDb:()=>db,key,dateObj});
  const controller=createTaskDeletionController({
    getDb:()=>db,key,dateObj,addDays,weekBounds,occursOn,occurrenceKey:(id,date)=>`${id}@${date}`,
    getNow:()=>fixedNow,chooseDeleteScope:()=>{scopeCalls++;return Promise.resolve(scope)},
    preservePastOccurrences:(task,until)=>{preserved.push({task,until});preservePast?.(task,until)},
    setDeletingTask:value=>{deletingTask=value},closeModal:id=>closed.push(id),persist:()=>{persisted++},
  });
  return {controller,get deletingTask(){return deletingTask},get persisted(){return persisted},closed,get scopeCalls(){return scopeCalls},preserved};
}

const ordinary={id:'ordinary',name:'Обычная'};
const ordinaryDb={
  tasks:[ordinary,{id:'keep'}],
  occurrences:{'ordinary@2026-12-02':{done:true},'keep@2026-12-02':{done:false}},
  family:[null,false,{id:'family-linked',sourceTaskId:'ordinary'},{id:'family-keep',sourceTaskId:'keep'}],
};
const ordinaryController=makeController(ordinaryDb);
ordinaryController.controller.askDelete({id:'ordinary',fromEditor:true});
assert.equal(ordinaryController.scopeCalls,0,'non-repeating deletion never asks for a repeat scope');
assert.deepEqual(ordinaryDb.tasks.map(task=>task.id),['keep']);
assert.deepEqual(Object.keys(ordinaryDb.occurrences),['keep@2026-12-02']);
assert.deepEqual(ordinaryDb.family,[null,false,{id:'family-keep',sourceTaskId:'keep'}],'single deletion preserves malformed family records');
assert.equal(ordinaryController.deletingTask,null);
assert.deepEqual(ordinaryController.closed,['taskModal']);
assert.equal(ordinaryController.persisted,1);

const singleDb={
  tasks:[{id:'repeat',date:'2026-11-30',repeat:{type:'daily'}}],
  occurrences:{'repeat@2026-12-02':{done:true,note:'keep'},'repeat@2026-12-03':{done:false}},
  family:[{id:'linked',sourceTaskId:'repeat'}],
};
const singleController=makeController(singleDb);
singleController.controller.deleteRepeatScope({seriesId:'repeat',occurrenceDate:'2026-12-02',fromEditor:true},'1');
assert.deepEqual(singleDb.occurrences['repeat@2026-12-02'],{done:true,note:'keep',skipped:true,movedTo:null});
assert.deepEqual(singleDb.occurrences['repeat@2026-12-03'],{done:false});
assert.equal(singleDb.tasks.length,1);
assert.equal(singleDb.family.length,1,'deleting one occurrence keeps linked family data');
assert.equal(singleController.persisted,1);
assert.deepEqual(singleController.closed,['taskModal']);

const weekDb={
  tasks:[{id:'weekly',date:'2026-11-30',repeat:{type:'weekly',weekdays:[3,5]}}],
  occurrences:{
    'weekly@2026-12-02':{note:'selected'},
    'weekly@2026-12-01':{movedTo:'2026-12-03',note:'moved into week'},
    'weekly@2026-12-07':{movedTo:'2026-12-07',note:'outside week'},
  },family:[],
};
const weekController=makeController(weekDb);
weekController.controller.deleteRepeatScope({seriesId:'weekly',occurrenceDate:'2026-12-02'},'2');
assert.equal(weekDb.occurrences['weekly@2026-12-02'].skipped,true);
assert.equal(weekDb.occurrences['weekly@2026-12-04'].skipped,true,'all recurring occurrences later in the current week are skipped');
assert.equal(weekDb.occurrences['weekly@2026-12-01'].skipped,true,'moved occurrence inside the current week is skipped');
assert.equal(weekDb.occurrences['weekly@2026-12-01'].movedTo,null);
assert.equal(weekDb.occurrences['weekly@2026-12-07'].skipped,undefined,'moved occurrence outside the week is retained');
assert.equal(weekController.persisted,1);

const pastTask={id:'past-series',date:'2026-11-25',repeat:{type:'daily'}};
const pastDb={tasks:[pastTask],occurrences:{
  'past-series@2026-11-30':{done:true},
  'past-series@2026-12-03':{done:false},
  'past-series@2026-11-29':{movedTo:'2026-12-04'},
},family:[null,false,{id:'family',sourceTaskId:'past-series'}]};
const pastController=makeController(pastDb);
pastController.controller.deleteRepeatScope({seriesId:'past-series'},'3');
assert.deepEqual(pastController.preserved,[{task:pastTask,until:'2026-12-01'}]);
assert.equal(pastTask.repeat.end,'2026-12-01','past series is ended yesterday instead of being removed');
assert.equal(pastDb.occurrences['past-series@2026-11-30'].skipped,undefined);
assert.equal(pastDb.occurrences['past-series@2026-12-03'].skipped,true);
assert.equal(pastDb.occurrences['past-series@2026-12-03'].movedTo,null);
assert.equal(pastDb.occurrences['past-series@2026-11-29'].skipped,true,'moved future execution is also blocked');
assert.deepEqual(pastDb.family,[null,false],'ending a recurring series preserves malformed family records');

const futureDb={tasks:[{id:'future-series',date:'2026-12-03',repeat:{type:'daily'}}],occurrences:{'future-series@2026-12-04':{done:true}},family:[null,false,{id:'future-family',sourceTaskId:'future-series'}]};
const futureController=makeController(futureDb);
futureController.controller.deleteRepeatScope({seriesId:'future-series'},'3');
assert.equal(futureDb.tasks.length,0,'future-only series is removed');
assert.equal(Object.keys(futureDb.occurrences).some(id=>id.startsWith('future-series@')),false);
assert.deepEqual(futureDb.family,[null,false],'deleting a future-only series preserves malformed family records');

const malformedRepeatDb={tasks:[{id:'legacy-repeat',date:'2026-12-02',repeat:'daily'}],occurrences:{},family:[]};
const malformedRepeatController=makeController(malformedRepeatDb);
malformedRepeatController.controller.askDelete({seriesId:'legacy-repeat',occurrenceDate:'2026-12-02'});
assert.equal(malformedRepeatController.scopeCalls,0,'malformed recurrence metadata does not open the repeat-scope dialog');
assert.equal(malformedRepeatDb.tasks.length,0,'malformed recurrence metadata is handled as a one-off deletion');

const repeatDb={tasks:[{id:'ask-series',date:'2026-11-30',repeat:{type:'daily'}}],occurrences:{},family:[]};
const repeatController=makeController(repeatDb,{scope:'1'});
repeatController.controller.askDelete({seriesId:'ask-series',occurrenceDate:'2026-12-02'});
assert.equal(repeatController.scopeCalls,1);
assert.equal(repeatController.deletingTask.seriesId,'ask-series');
await Promise.resolve();
assert.equal(repeatDb.occurrences['ask-series@2026-12-02'].skipped,true,'chosen scope is applied after the confirmation promise resolves');
console.log('task deletion: direct non-repeat deletion, one occurrence, week scope, end-series and future-series deletion passed');
