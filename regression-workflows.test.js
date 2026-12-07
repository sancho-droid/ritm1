import assert from 'node:assert/strict';
import { createDateUtils } from './js/calendar/date-utils.js';
import { createTaskDomain, createTaskOccurrenceEditor } from './js/tasks/task-domain.js';
import { createTaskSaveController } from './js/tasks/task-save-controller.js';
import { createTaskMoveController } from './js/tasks/task-move-controller.js';
import { createTaskDeletionController } from './js/tasks/task-deletion.js';
import { createSerializedStateWriter } from './state-write-queue.js';
import { normalizeState, validState } from './js/storage/state-normalizer.js';

const now=new Date(2026,11,6,9,0);
const {dateObj,addDays,weekBounds}=createDateUtils(()=>now);
const key=value=>{
  const date=value instanceof Date?value:dateObj(value);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
};
const occurrenceKey=(id,date)=>id+'@'+date;
const db={
  tasks:[
    {id:'series',name:'Ежедневная задача',date:'2026-12-01',time:'08:00',endTime:'08:30',duration:30,repeat:{type:'daily'},customTaskField:'preserve'},
    {id:'single',name:'Разовая задача',date:'2026-12-06',time:'12:00',endTime:'12:30',duration:30},
  ],
  family:[],lists:[],occurrences:{},categories:['Личное'],shelf:[],
};
const savedSnapshots=[],pendingWrites=[];
const writer=createSerializedStateWriter(async snapshot=>{savedSnapshots.push(snapshot)});
const persist=()=>pendingWrites.push(writer(db));
const domain=createTaskDomain({getDb:()=>db,key,dateObj});
const occurrenceEditor=createTaskOccurrenceEditor({
  getDb:()=>db,key,dateObj,addDays,occursOn:domain.occursOn,occurrenceKey,
});
let selected=null,closed=[];
const save=createTaskSaveController({
  getDb:()=>db,getEditing:()=> 'series',getEditingOccurrenceDate:()=> '2026-12-07',
  chooseRepeatScope:async()=> '1',key,dateObj,addDays,weekBounds,occursOn:domain.occursOn,occurrenceKey,
  findTaskConflicts:()=>[],applyOccurrenceEdit:occurrenceEditor.applyOccurrenceEdit,
  preservePastOccurrences:occurrenceEditor.preservePastOccurrences,
  getNow:()=>now,createId:()=> 'generated-id',
  setSelected:value=>{selected=value},closeModal:id=>closed.push(id),persist,
});
const editResult=await save.saveTask({
  id:'series',name:'Обновлённая задача',date:'2026-12-07',time:'09:00',endTime:'09:45',
  duration:45,repeat:{type:'daily'},shared:false,category:'Работа',note:'изменение одного выполнения',
});
assert.deepEqual(editResult,{status:'saved'});
assert.equal(db.tasks[0].name,'Ежедневная задача','editing one occurrence does not mutate the recurring template');
assert.equal(db.tasks[0].customTaskField,'preserve');
assert.equal(db.occurrences['series@2026-12-07'].name,'Обновлённая задача');
assert.equal(db.occurrences['series@2026-12-07'].duration,45);
assert.equal(selected.getDate(),7);
assert.deepEqual(closed,['taskModal']);

const move=createTaskMoveController({
  getDb:()=>db,key,dateObj,occurrenceKey,getSelected:()=>selected,
  taskDurationMinutes:task=>Number(task.duration)||0,
  taskStartMinutes:task=>task.time?Number(task.time.slice(0,2))*60+Number(task.time.slice(3,5)):null,
  parseClock:value=>/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?Number(value.slice(0,2))*60+Number(value.slice(3,5)):null,
  minutesToClock:minutes=>{const value=((minutes%1440)+1440)%1440;return String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0')},
  findTaskConflicts:()=>[],warnTaskConflict:()=>{},
  setPendingDragMove:()=>{},setSelected:value=>{selected=value},setMovingTask:()=>{},
  setPlanningCalendarMode:()=>{},closeModal:id=>closed.push(id),persist,
});
const occurrenceToMove=domain.tasksForDate('2026-12-07').find(task=>task.seriesId==='series'&&task.occurrenceDate==='2026-12-07');
assert.ok(occurrenceToMove,'the edited occurrence is projected with its original recurring-task metadata');
assert.equal(move.moveTaskToDate(occurrenceToMove,'2026-12-09','10:00'),true);
assert.deepEqual(db.occurrences['series@2026-12-07'],{
  name:'Обновлённая задача',time:'10:00',endTime:'10:45',duration:45,
  scheduleMode:'fixed',category:'Работа',icon:'',note:'изменение одного выполнения',
  preserved:false,movedTo:'2026-12-09',movedFrom:true,
});
assert.equal(key(selected),'2026-12-09');

const deletion=createTaskDeletionController({
  getDb:()=>db,key,dateObj,addDays,weekBounds,occursOn:domain.occursOn,occurrenceKey,getNow:()=>now,
  chooseDeleteScope:async()=> '1',preservePastOccurrences:occurrenceEditor.preservePastOccurrences,
  setDeletingTask:()=>{},closeModal:id=>closed.push(id),persist,
});
deletion.deleteRepeatScope({seriesId:'series',occurrenceDate:'2026-12-08'},'1');
assert.equal(db.occurrences['series@2026-12-08'].skipped,true);

deletion.deleteSingleTask({id:'single'});
assert.equal(db.tasks.some(task=>task.id==='single'),false,'single-task deletion removes only the selected task');
assert.equal(db.tasks.some(task=>task.id==='series'),true,'deleting a single task leaves the recurring series intact');

await Promise.all(pendingWrites);
assert.ok(savedSnapshots.length>=4,'save, move and delete transitions each persist an isolated snapshot');
const reloaded=normalizeState(savedSnapshots.at(-1));
assert.equal(validState(reloaded),true,'the persisted integration snapshot passes storage validation');
assert.equal(reloaded.tasks[0].customTaskField,'preserve','unknown task fields survive persistence and normalization');
const reloadedDomain=createTaskDomain({getDb:()=>reloaded,key,dateObj});
const moved=reloadedDomain.tasksForDate('2026-12-09').find(task=>task.seriesId==='series'&&task.occurrenceDate==='2026-12-07');
assert.ok(moved,'moved recurring occurrence is projected on its destination date after reload');
assert.equal(moved.occurrenceDate,'2026-12-07','source occurrence identity is retained after transfer');
assert.equal(moved.displayDate,'2026-12-09','destination display date is retained after transfer');
assert.equal(moved.time,'10:00');
assert.equal(reloadedDomain.tasksForDate('2026-12-08').some(task=>task.seriesId==='series'),false,'deleted occurrence stays hidden after reload');
console.log('regression workflows: edit one repeat, move occurrence, delete occurrence and single task, serialize, validate and reload passed');
