import assert from 'node:assert/strict';
import { createTaskFormSubmitController } from './js/ui/task-form-submit.js';

function setup({db={tasks:[],occurrences:{}},editing=null,editingOccurrenceDate=null,weekdays=[1,3],repeat='none',saveResult={status:'saved'},clockValid=true,saveTaskImpl=null}={}){
  const values={
    taskTime:{value:'09:15'},taskEndTime:{value:'10:00'},taskDurationPicker:{value:'45'},
    taskRepeat:{value:repeat},repeatEvery:{value:'3'},repeatEnd:{value:'2026-12-31'},
    taskName:{value:'  Новая задача  '},taskDate:{value:'2026-12-06'},taskCategory:{value:'Работа'},
    taskScheduleMode:{value:'fixed'},taskNote:{value:'  заметка  '},taskShare:{checked:true},
  };
  const form={onsubmit:null};
  const alerts=[],conflicts=[],saved=[];
  const controller=createTaskFormSubmitController({
    $:selector=>selector==='#taskForm'?form:values[selector.slice(1)],
    document:{querySelectorAll:()=>weekdays.map(value=>({value:String(value)}))},
    getDb:()=>db,getEditing:()=>editing,getEditingOccurrenceDate:()=>editingOccurrenceDate,
    occurrenceKey:(id,date)=>id+'@'+date,
    formatClockInput:()=>clockValid,formatDurationInput:()=>true,readDuration:()=>45,
    updateTaskTiming:mode=>saved.push({updated:mode}),
    taskSaveController:{saveTask:async(task,options)=>{saved.push({task,options});return saveTaskImpl?saveTaskImpl(task,options):saveResult}},
    showTaskSaveConflict:items=>conflicts.push(items),alertUser:message=>alerts.push(message),
    createId:()=>'new-id',
  });
  controller.bind();
  return {controller,form,values,alerts,conflicts,saved,db};
}
const event=()=>({prevented:false,preventDefault(){this.prevented=true}});
const plain=setup();
const plainEvent=event();
await plain.form.onsubmit(plainEvent);
assert.equal(plainEvent.prevented,true);
assert.equal(plain.saved[1].task.id,'new-id');
assert.equal(plain.saved[1].task.name,'Новая задача');
assert.equal(plain.saved[1].task.note,'заметка');
assert.equal(plain.saved[1].task.duration,45);
assert.equal(plain.saved[1].task.repeat,undefined,'non-repeating task does not persist an empty repeat object');
assert.equal(plain.saved[1].options.allowOverlap,false);

const weekly=setup({repeat:'weekly',weekdays:[2,4]});
await weekly.form.onsubmit(event());
assert.deepEqual(weekly.saved[1].task.repeat,{type:'weekly',weekdays:[2,4],end:'2026-12-31'});

const noWeekdays=setup({repeat:'weekly',weekdays:[]});
await noWeekdays.form.onsubmit(event());
assert.equal(noWeekdays.saved.filter(item=>item.task).length,0,'invalid weekly form does not reach persistence');
assert.equal(noWeekdays.alerts.length,1);

const oldTask={
  id:'existing',done:true,doneAt:'2026-12-01T10:00:00Z',actualTime:'08:55',completionKind:'manual',
  icon:'⭐',plannedTime:'08:00',plannedEndTime:'09:00',plannedDuration:60,
  repeat:{type:'daily'},
};
const editedDb={tasks:[oldTask],occurrences:{'existing@2026-12-06':{icon:'🔥'}}};
const edited=setup({db:editedDb,editing:'existing',editingOccurrenceDate:'2026-12-06'});
await edited.form.onsubmit(event());
const editedTask=edited.saved[1].task;
assert.equal(editedTask.id,'existing');
assert.equal(editedTask.icon,'🔥');
assert.equal(editedTask.done,true);
assert.equal(editedTask.doneAt,undefined,'recurring task completion metadata remains occurrence-scoped');
assert.equal(editedTask.actualTime,undefined);
assert.equal(editedTask.completionKind,undefined);
assert.equal(editedTask.plannedTime,'08:00');
assert.equal(editedTask.plannedEndTime,'09:00');
assert.equal(editedTask.plannedDuration,60);

const malformedLegacyTask={
  id:'legacy-repeat',repeat:'daily',done:true,
  doneAt:'2026-12-01T10:00:00Z',actualTime:'08:55',completionKind:'manual'
};
const malformedLegacy=setup({
  db:{tasks:[malformedLegacyTask],occurrences:{}},
  editing:'legacy-repeat',editingOccurrenceDate:'2026-12-06',repeat:'none'
});
await malformedLegacy.form.onsubmit(event());
assert.equal(malformedLegacy.saved[1].task.doneAt,'2026-12-01T10:00:00Z','malformed recurrence metadata does not discard one-off completion timestamps');
assert.equal(malformedLegacy.saved[1].task.actualTime,'08:55');
assert.equal(malformedLegacy.saved[1].task.completionKind,'manual');

const invalid=setup({clockValid:false});
await invalid.form.onsubmit(event());
assert.equal(invalid.saved.length,0,'invalid clock input is rejected before timing updates or persistence');
assert.equal(invalid.alerts.length,1);

const missingTask=setup({saveResult:{status:'missing-task'}});
await missingTask.form.onsubmit(event());
assert.equal(missingTask.alerts.length,1,'a stale task editor reports that its source task disappeared');
assert.equal(missingTask.saved.filter(item=>item.task).length,1,'the form submits once and lets the Tasks controller reject the stale source');

const conflict=setup({saveResult:{status:'conflict',conflicts:[{task:{id:'other'}}]}});
await conflict.form.onsubmit(event());
assert.equal(conflict.conflicts.length,1);

const override=setup();
override.controller.allowOverlapOnce();
await override.form.onsubmit(event());
await override.form.onsubmit(event());
assert.equal(override.saved[1].options.allowOverlap,true);
assert.equal(override.saved[3].options.allowOverlap,false,'overlap override is consumed by one submission only');


let resolvePendingSave;
const duplicateSubmit=setup({saveTaskImpl:()=>new Promise(resolve=>{resolvePendingSave=resolve})});
const firstSubmit=duplicateSubmit.form.onsubmit(event());
await Promise.resolve();
const secondSubmitEvent=event();
await duplicateSubmit.form.onsubmit(secondSubmitEvent);
assert.equal(secondSubmitEvent.prevented,true,'a repeated native submit is still prevented while a save is pending');
assert.equal(duplicateSubmit.saved.filter(item=>item.task).length,1,'a second submit cannot start a duplicate save while the first is pending');
resolvePendingSave({status:'saved'});
await firstSubmit;

console.log('task form submit: creation, recurrence, validation, occurrence metadata, conflict and one-shot override assertions passed');
