import assert from 'node:assert/strict';
import { createDateUtils } from './js/calendar/date-utils.js';
import { createTaskDomain } from './js/tasks/task-domain.js';
import { createTaskSaveController } from './js/tasks/task-save-controller.js';

const now=new Date(2026,11,6,9,0);
const {dateObj,addDays,weekBounds}=createDateUtils(()=>now);
const key=value=>{
  const date=value instanceof Date?value:dateObj(value);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
};
const occurrenceKey=(id,date)=>id+'@'+date;
function harness(db,{editing=null,occurrenceDate=null,scope='1',conflicts=[]}={}){
  let selected=null,persisted=0,closed=0,preserved=[];
  const {occursOn}=createTaskDomain({getDb:()=>db,key,dateObj});
  const controller=createTaskSaveController({
    getDb:()=>db,getEditing:()=>editing,getEditingOccurrenceDate:()=>occurrenceDate,
    chooseRepeatScope:async()=>scope,key,dateObj,addDays,weekBounds,occursOn,occurrenceKey,
    findTaskConflicts:()=>conflicts,
    applyOccurrenceEdit(task,date,values){
      const id=occurrenceKey(task.id,date),existing=db.occurrences[id]||{};
      db.occurrences[id]={...existing,name:values.name,time:values.time||'',endTime:values.endTime||'',duration:values.duration||0,category:values.category||'Личное',note:values.note||'',scheduleMode:values.scheduleMode||'fixed',icon:values.icon||'',preserved:!!existing.preserved};
    },
    preservePastOccurrences:(task,until)=>preserved.push({id:task.id,until}),
    getNow:()=>now,createId:()=> 'generated-id',
    setSelected:value=>{selected=value},closeModal:id=>{assert.equal(id,'taskModal');closed++},
    persist:()=>{persisted++},
  });
  return {controller,get selected(){return selected},get persisted(){return persisted},get closed(){return closed},preserved};
}

const newDb={tasks:[],family:[],lists:[],occurrences:{}};
const create=harness(newDb);
const fresh={id:'new-task',name:'Новая',date:'2026-12-07',time:'10:00',shared:false};
assert.deepEqual(await create.controller.saveTask(fresh),{status:'saved'});
assert.equal(newDb.tasks[0],fresh,'new task is added without changing its payload');
assert.equal(create.selected.getDate(),7);
assert.equal(create.persisted,1);
assert.equal(create.closed,1);

const editDb={
  tasks:[{id:'edit',name:'До',date:'2026-12-06',repeat:{type:'none'},freeOrder:7,customField:{keep:true}}],
  family:[null,false,{id:'projection',sourceTaskId:'edit'},{id:'keep',sourceTaskId:'other'}],
  lists:[],occurrences:{},
};
const edit=harness(editDb,{editing:'edit'});
const edited={id:'edit',name:'После',date:'2026-12-08',shared:false};
assert.deepEqual(await edit.controller.saveTask(edited),{status:'saved'});
assert.equal(editDb.tasks[0].name,'После');
assert.equal(editDb.tasks[0].freeOrder,7,'editing preserves unscheduled ordering metadata');
assert.deepEqual(editDb.tasks[0].customField,{keep:true},'editing preserves unknown task metadata');
assert.equal(editDb.tasks[0].repeat,undefined,'choosing no repetition still removes the previous repeat rule');
assert.deepEqual(editDb.family,[null,false,{id:'keep',sourceTaskId:'other'}],'unsharing removes only the linked projection and preserves malformed legacy family records');

const shareDb={tasks:[],family:[null,false],lists:[],occurrences:{}};
const share=harness(shareDb);
const shared={id:'shared',name:'Событие',date:'2026-12-07',time:'11:00',endTime:'12:00',shared:true};
await share.controller.saveTask(shared);
assert.deepEqual(shareDb.family.slice(0,2),[null,false],'sharing a task preserves malformed legacy family records');
assert.equal(shareDb.family[2].sourceTaskId,'shared');
assert.equal(shareDb.family[2].endTime,'12:00');

const malformedRepeatDb={tasks:[{id:'legacy-repeat',date:'2026-12-01',repeat:'daily'}],family:[],lists:[],occurrences:{}};
const malformedRepeatEdit=harness(malformedRepeatDb,{editing:'legacy-repeat',occurrenceDate:'2026-12-02',scope:null});
assert.equal((await malformedRepeatEdit.controller.saveTask({id:'legacy-repeat',name:'Исправленная',date:'2026-12-02'})).status,'saved','malformed recurrence metadata is treated as a one-off task, not a repeat-scope edit');
assert.equal(malformedRepeatDb.tasks[0].repeat,undefined,'saving the repaired legacy task clears malformed recurrence metadata');

const conflictDb={tasks:[],family:[],lists:[],occurrences:{}};
const conflict=harness(conflictDb,{conflicts:[{task:{id:'collision'},date:'2026-12-06'}]});
const blocked=await conflict.controller.saveTask({id:'blocked',date:'2026-12-06'});
assert.equal(blocked.status,'conflict');
assert.equal(conflictDb.tasks.length,0,'conflicts do not mutate persisted state');
assert.equal(conflict.persisted,0);
const override=harness(conflictDb,{conflicts:[{task:{id:'collision'},date:'2026-12-06'}]});
assert.equal((await override.controller.saveTask({id:'allowed',date:'2026-12-06'},{allowOverlap:true})).status,'saved');

const repeatDb={
  tasks:[{id:'series',name:'Повтор',date:'2026-12-01',repeat:{type:'daily'}}],
  family:[{id:'family-series',sourceTaskId:'series'}],
  lists:[],occurrences:{'series@2026-12-07':{movedTo:'2026-12-09',note:'Сохранить'}},
};
const single=harness(repeatDb,{editing:'series',occurrenceDate:'2026-12-07',scope:'1'});
const occurrenceEdit={id:'series',name:'Изменённое',date:'2026-12-10',time:'13:00',shared:false};
assert.equal((await single.controller.saveTask(occurrenceEdit)).status,'saved');
assert.equal(repeatDb.occurrences['series@2026-12-07'].name,'Изменённое');
assert.equal(repeatDb.occurrences['series@2026-12-07'].movedFrom,true);
assert.equal(repeatDb.occurrences['series@2026-12-07'].movedTo,'2026-12-10');
assert.equal(repeatDb.family.length,1,'editing one occurrence does not remove the series family projection');
const returnedOccurrence={...occurrenceEdit,date:'2026-12-07'};
assert.equal((await single.controller.saveTask(returnedOccurrence)).status,'saved');
assert.equal(repeatDb.occurrences['series@2026-12-07'].movedTo,undefined,'returning a moved recurring occurrence to its source date clears its move target');
assert.equal(repeatDb.occurrences['series@2026-12-07'].movedFrom,undefined,'returning a moved recurring occurrence clears its moved-from marker');

const truncateDb={
  tasks:[{id:'future-series',name:'Серия',date:'2026-12-08',repeat:{type:'daily'}}],
  family:[null,false,{id:'linked',sourceTaskId:'future-series'}],
  lists:[],occurrences:{'future-series@2026-12-09':{done:true}},
};
const truncate=harness(truncateDb,{editing:'future-series',occurrenceDate:'2026-12-09',scope:'3'});
const splitTask={id:'future-series',name:'Новая отдельная',date:'2026-12-09',shared:false};
assert.equal((await truncate.controller.saveTask(splitTask)).status,'saved');
assert.equal(truncateDb.tasks.length,1);
assert.equal(truncateDb.tasks[0].id,'generated-id');
assert.equal(truncateDb.tasks[0].date,'2026-12-09');
assert.equal(truncateDb.tasks[0].done,false);
assert.deepEqual(truncateDb.family,[null,false],'ending a series removes only its valid family projection');
assert.deepEqual(truncateDb.occurrences,{});
assert.equal(truncate.persisted,1);

const weeklyDb={
  tasks:[{id:'weekly-series',name:'Ежедневно',date:'2026-12-01',repeat:{type:'daily'}}],
  family:[],lists:[],occurrences:{},
};
const weekly=harness(weeklyDb,{editing:'weekly-series',occurrenceDate:'2026-12-08',scope:'2'});
assert.equal((await weekly.controller.saveTask({id:'weekly-series',name:'Изменено',date:'2026-12-08'})).status,'saved');
const weeklyDates=Object.keys(weeklyDb.occurrences).sort();
assert.deepEqual(weeklyDates,[
  'weekly-series@2026-12-08','weekly-series@2026-12-09','weekly-series@2026-12-10',
  'weekly-series@2026-12-11','weekly-series@2026-12-12','weekly-series@2026-12-13',
],'week scope updates only current and future occurrences in the selected week');

const expiredWeekDb={
  tasks:[{id:'monday-series',name:'Понедельник',date:'2026-11-30',repeat:{type:'weekly',weekdays:[1]}}],
  family:[],lists:[],occurrences:{},
};
const expiredWeek=harness(expiredWeekDb,{editing:'monday-series',occurrenceDate:'2026-12-01',scope:'2'});
assert.equal((await expiredWeek.controller.saveTask({id:'monday-series',date:'2026-12-01'})).status,'no-occurrences');
assert.deepEqual(expiredWeekDb.occurrences,{},'a past week with no remaining occurrences is left unchanged');
assert.equal(expiredWeek.persisted,0);

const pastSeriesDb={
  tasks:[{id:'past-series',name:'Старая серия',date:'2026-12-01',repeat:{type:'daily'},customField:'preserve-on-split'}],
  family:[{id:'past-projection',sourceTaskId:'past-series'}],
  lists:[],occurrences:{'past-series@2026-12-03':{done:true}},
};
const pastSeries=harness(pastSeriesDb,{editing:'past-series',occurrenceDate:'2026-12-08',scope:'3'});
assert.equal((await pastSeries.controller.saveTask({id:'past-series',name:'Отдельная задача',date:'2026-12-08'})).status,'saved');
assert.equal(pastSeriesDb.tasks.length,2,'ending an existing series preserves its historical task and creates a new task');
assert.equal(pastSeriesDb.tasks[0].repeat.end,'2026-12-05','the old series ends yesterday');
assert.equal(pastSeriesDb.tasks[1].id,'generated-id');
assert.equal(pastSeriesDb.tasks[1].date,'2026-12-08');
assert.equal(pastSeriesDb.tasks[1].customField,'preserve-on-split','splitting a series preserves unknown task metadata');
assert.equal(pastSeriesDb.tasks[1].repeat,undefined,'the split task remains non-repeating when the form disables repetition');
assert.equal(pastSeriesDb.occurrences['past-series@2026-12-03'].done,true,'past occurrence data is retained');
assert.equal(pastSeriesDb.family.length,0);

const missingDb={tasks:[],family:[],lists:[],occurrences:{}};
const missing=harness(missingDb,{editing:'deleted-task'});
assert.equal((await missing.controller.saveTask({id:'deleted-task',name:'Не должна воскреснуть',date:'2026-12-06'})).status,'missing-task');
assert.equal(missingDb.tasks.length,0,'saving a stale editor never silently loses or recreates a deleted task');
assert.equal(missing.persisted,0);
assert.equal(missing.closed,0);

const cancelDb={tasks:[{id:'cancel',repeat:{type:'daily'}}],family:[],lists:[],occurrences:{}};
const cancel=harness(cancelDb,{editing:'cancel',occurrenceDate:'2026-12-06',scope:null});
assert.equal((await cancel.controller.saveTask({id:'cancel',date:'2026-12-06'})).status,'cancelled');
assert.equal(cancelDb.tasks[0].id,'cancel');
assert.equal(cancel.persisted,0);
const movedOneOffDb={
  tasks:[{id:'moved-one-off',name:'До переноса',date:'2026-12-06',time:'08:00',duration:30,endTime:'08:30',note:'Старая заметка',freeOrder:4,customField:'keep-task-meta'}],
  family:[],lists:[],occurrences:{
    'moved-one-off@2026-12-06':{movedTo:'2026-12-10',movedFrom:true,time:'10:00',endTime:'10:30',done:true,doneAt:'2026-12-06T10:30:00',note:'Старая заметка',customField:'keep'}
  },
};
const movedOneOffEdit=harness(movedOneOffDb,{editing:'moved-one-off',occurrenceDate:'2026-12-06'});
const movedOneOffValues={id:'moved-one-off',name:'После переноса',date:'2026-12-10',time:'11:00',duration:45,endTime:'11:45',note:'Новая заметка',shared:false};
assert.equal((await movedOneOffEdit.controller.saveTask(movedOneOffValues)).status,'saved');
assert.equal(movedOneOffDb.tasks[0].date,'2026-12-06','editing a moved one-off keeps its source occurrence date in the series record');
assert.equal(movedOneOffDb.tasks[0].freeOrder,4,'editing a moved one-off preserves its source ordering metadata');
assert.equal(movedOneOffDb.tasks[0].customField,'keep-task-meta','editing a moved one-off preserves unknown task metadata');
assert.equal(movedOneOffDb.occurrences['moved-one-off@2026-12-06'].movedTo,'2026-12-10');
assert.equal(movedOneOffDb.occurrences['moved-one-off@2026-12-06'].time,'11:00');
assert.equal(movedOneOffDb.occurrences['moved-one-off@2026-12-06'].done,true,'editing preserves completion stored on the moved occurrence');
assert.equal(movedOneOffDb.occurrences['moved-one-off@2026-12-06'].customField,'keep');
const movedOneOffDomain=createTaskDomain({getDb:()=>movedOneOffDb,key,dateObj});
const movedProjection=movedOneOffDomain.tasksForDate('2026-12-10');
assert.equal(movedProjection.length,1,'editing a moved one-off never creates a duplicate on its target date');
assert.equal(movedProjection[0].occurrenceDate,'2026-12-06');
assert.equal(movedProjection[0].displayDate,'2026-12-10');
assert.equal(movedProjection[0].name,'После переноса');
assert.equal(movedProjection[0].note,'Новая заметка');
assert.equal(movedProjection[0].done,true);
assert.equal(movedOneOffDomain.tasksForDate('2026-12-06').length,0,'the moved one-off remains hidden on its source date');
const movedBackValues={...movedOneOffValues,date:'2026-12-06'};
assert.equal((await movedOneOffEdit.controller.saveTask(movedBackValues)).status,'saved');
assert.equal(movedOneOffDb.occurrences['moved-one-off@2026-12-06'].movedTo,undefined,'moving the edited one-off back to its source date clears the move projection');
assert.equal(movedOneOffDomain.tasksForDate('2026-12-06').length,1,'returning a moved one-off restores exactly one source-date projection');
const editAfterReturn={...movedBackValues,name:'После возврата',time:'12:00',duration:30,endTime:'12:30',note:'Обновлено после возврата'};
assert.equal((await movedOneOffEdit.controller.saveTask(editAfterReturn)).status,'saved');
assert.equal(movedOneOffDb.occurrences['moved-one-off@2026-12-06'].time,'12:00','a retained one-off snapshot receives subsequent edits even after its move flags are cleared');
assert.equal(movedOneOffDomain.tasksForDate('2026-12-06').length,1);
assert.equal(movedOneOffDomain.tasksForDate('2026-12-06')[0].name,'После возврата');
assert.equal(movedOneOffDomain.tasksForDate('2026-12-06')[0].note,'Обновлено после возврата');
console.log('task save controller: moved one-off edits preserve occurrence identity, completion and target date');
console.log('task save controller: creation, edit, sharing, conflicts, overlap override, recurrence scope and cancel assertions passed');
