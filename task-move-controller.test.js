import assert from 'node:assert/strict';
import { createDateUtils } from './js/calendar/date-utils.js';
import { createTaskMoveController } from './js/tasks/task-move-controller.js';

const now=new Date(2026,11,6,9,0);
const {dateObj}=createDateUtils(()=>now);
const key=value=>{
  const date=value instanceof Date?value:dateObj(value);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
};
const occurrenceKey=(id,date)=>id+'@'+date;
function harness(db){
  let selected=dateObj('2026-12-06'),pending={task:{id:'pending'}},movingTask={id:'moving'},planning=true;
  const persisted=[],closed=[],warnings=[];
  const controller=createTaskMoveController({
    getDb:()=>db,key,dateObj,occurrenceKey,getSelected:()=>selected,
    taskDurationMinutes:task=>Number(task.duration)||0,
    taskStartMinutes:task=>task.time?Number(task.time.slice(0,2))*60+Number(task.time.slice(3,5)):null,
    parseClock:value=>/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?Number(value.slice(0,2))*60+Number(value.slice(3,5)):null,
    minutesToClock:minutes=>{const value=((minutes%1440)+1440)%1440;return String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0')},
    findTaskConflicts:()=>[],
    warnTaskConflict:(task,date,time)=>warnings.push({task,date,time}),
    setPendingDragMove:value=>{pending=value},setSelected:value=>{selected=value},
    setMovingTask:value=>{movingTask=value},setPlanningCalendarMode:value=>{planning=value},
    closeModal:id=>closed.push(id),persist:()=>persisted.push(true),
  });
  return {controller,get selected(){return selected},get pending(){return pending},get movingTask(){return movingTask},get planning(){return planning},persisted,closed,warnings};
}

const plainDb={tasks:[{id:'plain',time:'09:00',duration:60,endTime:'10:00'}],family:[],lists:[],occurrences:{}};
const plain=harness(plainDb);
assert.equal(plain.controller.commitDraggedTaskTime({id:'plain',time:'09:00',duration:60,endTime:'10:00'},'2026-12-06','11:30'),true);
assert.equal(plainDb.tasks[0].time,'11:30');
assert.equal(plainDb.tasks[0].endTime,'12:30');
assert.equal(plain.pending,null);
assert.deepEqual(plain.closed,['dragConflictModal','dragTimeModal']);
assert.equal(plain.persisted.length,1);

const recurringDb={
  tasks:[{id:'series',repeat:{type:'daily'},time:'08:00',duration:30,endTime:'08:30'}],
  family:[],lists:[],occurrences:{'series@2026-12-06':{note:'keep',done:true}},
};
const recurring=harness(recurringDb);
assert.equal(recurring.controller.commitDraggedTaskTime({id:'series',seriesId:'series',occurrenceDate:'2026-12-06',repeat:{type:'daily'},time:'08:00',duration:30,endTime:'08:30'},'2026-12-06','09:15'),true);
assert.deepEqual(recurringDb.occurrences['series@2026-12-06'],{note:'keep',done:true,time:'09:15',endTime:'09:45'});
assert.equal(recurringDb.tasks[0].time,'08:00','moving one occurrence does not mutate the series template');

const fallbackOccurrenceDb={
  tasks:[{id:'fallback-series',repeat:{type:'daily'},time:'08:00'}],
  family:[],lists:[],occurrences:{},
};
const fallbackOccurrence=harness(fallbackOccurrenceDb);
assert.equal(fallbackOccurrence.controller.commitDraggedTaskTime({
  id:'fallback-series',seriesId:'fallback-series',repeat:{type:'daily'},time:'08:00',duration:30,
},'2026-12-07','09:00'),true);
assert.deepEqual(fallbackOccurrenceDb.occurrences['fallback-series@2026-12-07'],{
  time:'09:00',endTime:'09:30',
},'drag-time fallback uses the actual target occurrence date');

const missingSeriesDb={tasks:[],family:[],lists:[],occurrences:{}};
const missingSeries=harness(missingSeriesDb);
assert.equal(missingSeries.controller.commitDraggedTaskTime({
  id:'missing@2026-12-06',seriesId:'missing',occurrenceDate:'2026-12-06',time:'08:00',
},'2026-12-06','09:00'),false,'a stale drag cannot report success when its source series disappeared');
assert.equal(missingSeries.persisted.length,0,'a stale drag does not persist an unchanged database');

const oneOffDb={tasks:[{id:'one-off',date:'2026-12-06',repeat:null,time:'08:00',duration:30,endTime:'08:30'}],family:[],lists:[],occurrences:{}};
const oneOff=harness(oneOffDb);
const oneOffProjection={...oneOffDb.tasks[0],id:'one-off@2026-12-06',seriesId:'one-off',occurrenceDate:'2026-12-06',displayDate:'2026-12-06'};
assert.equal(oneOff.controller.commitDraggedTaskTime(oneOffProjection,'2026-12-06','09:00'),true,'a projected non-repeating task can still be dragged to a new time');
assert.equal(oneOffDb.tasks[0].time,'09:00');
assert.equal(oneOffDb.tasks[0].endTime,'09:30');

const oneOffUnscheduledDb={tasks:[{id:'one-off',date:'2026-12-06',repeat:null,time:'08:00',endTime:'08:30'}],family:[],lists:[],occurrences:{}};
const oneOffUnscheduled=harness(oneOffUnscheduledDb);
assert.equal(oneOffUnscheduled.controller.commitDraggedTaskWithoutTime({...oneOffUnscheduledDb.tasks[0],id:'one-off@2026-12-06',seriesId:'one-off',occurrenceDate:'2026-12-06'}),true,'a projected non-repeating task can still be unscheduled');
assert.equal(oneOffUnscheduledDb.tasks[0].time,'');
assert.equal(oneOffUnscheduledDb.tasks[0].endTime,'');

const oneOffMoveDb={tasks:[{id:'one-off',date:'2026-12-06',repeat:null,time:'08:00',duration:30,endTime:'08:30'}],family:[],lists:[],occurrences:{}};
const oneOffMove=harness(oneOffMoveDb);
assert.equal(oneOffMove.controller.moveTaskToDate({...oneOffMoveDb.tasks[0],id:'one-off@2026-12-06',seriesId:'one-off',occurrenceDate:'2026-12-06'},'2026-12-10','10:00'),true,'a projected non-repeating task can still move to another date');
assert.deepEqual(oneOffMoveDb.occurrences['one-off@2026-12-06'],{movedTo:'2026-12-10',movedFrom:true,time:'10:00',endTime:'10:30'});
assert.equal(oneOffMoveDb.tasks[0].date,'2026-12-06','the original one-off task keeps its template date');
const movedOneOffProjection={...oneOffMoveDb.tasks[0],id:'one-off@2026-12-06',seriesId:'one-off',occurrenceDate:'2026-12-06',displayDate:'2026-12-10',time:'10:00',duration:30,endTime:'10:30'};
assert.equal(oneOffMove.controller.commitDraggedTaskTime(movedOneOffProjection,'2026-12-10','11:00'),true,'dragging a moved one-off updates its occurrence snapshot');
assert.equal(oneOffMoveDb.occurrences['one-off@2026-12-06'].time,'11:00');
assert.equal(oneOffMoveDb.occurrences['one-off@2026-12-06'].endTime,'11:30');
assert.equal(oneOffMoveDb.tasks[0].time,'08:00','dragging a moved one-off does not rewrite the source task template');
assert.equal(oneOffMove.controller.commitDraggedTaskWithoutTime(movedOneOffProjection),true,'unscheduling a moved one-off updates its occurrence snapshot');
assert.equal(oneOffMoveDb.occurrences['one-off@2026-12-06'].time,'');
assert.equal(oneOffMoveDb.occurrences['one-off@2026-12-06'].endTime,'');
assert.equal(oneOffMoveDb.tasks[0].time,'08:00','unscheduling a moved one-off does not rewrite the source task template');

const unscheduledDb={
  tasks:[{id:'series',repeat:{type:'daily'},time:'08:00',endTime:'08:30'}],
  family:[],lists:[],occurrences:{'series@2026-12-06':{note:'keep',time:'08:00',endTime:'08:30'}},
};
const unscheduled=harness(unscheduledDb);
assert.equal(unscheduled.controller.commitDraggedTaskWithoutTime({id:'series',seriesId:'series',occurrenceDate:'2026-12-06',repeat:{type:'daily'},time:'08:00'}),true);
assert.deepEqual(unscheduledDb.occurrences['series@2026-12-06'],{note:'keep',time:'',endTime:''});
assert.equal(unscheduledDb.tasks[0].time,'08:00');
assert.equal(unscheduled.persisted.length,1);

const conflictDb={tasks:[{id:'conflict',time:'09:00'}],family:[],lists:[],occurrences:{}};
const conflict=harness(conflictDb);
conflict.controller.moveDraggedTaskToTime=undefined;
const conflictController=createTaskMoveController({
  getDb:()=>conflictDb,key,dateObj,occurrenceKey,getSelected:()=>dateObj('2026-12-06'),
  taskDurationMinutes:()=>0,taskStartMinutes:()=>null,parseClock:value=>value==='10:00'?600:null,
  minutesToClock:()=>'',findTaskConflicts:()=>[{task:{id:'other'},date:'2026-12-06'}],
  warnTaskConflict:()=>{},setPendingDragMove:()=>{},setSelected:()=>{},setMovingTask:()=>{},setPlanningCalendarMode:()=>{},
  closeModal:()=>{},persist:()=>{},
});
assert.equal(conflictController.moveDraggedTaskToTime({id:'conflict',time:'09:00',date:'2026-12-06'},'10:00').status,'conflict');
assert.equal(conflictDb.tasks.length,1,'overlap conflict does not mutate task state');
assert.equal(conflictController.moveDraggedTaskToTime({id:'conflict',time:'09:00',date:'2026-12-06'},'10:00',{allowOverlap:true}).status,'saved');

const moveDb={
  tasks:[{id:'plain',date:'2026-12-06',time:'08:00',duration:45,endTime:'08:45'}],
  family:[],lists:[],occurrences:{},
};
const move=harness(moveDb);
const moveTask={id:'plain',date:'2026-12-06',time:'08:00',duration:45,endTime:'08:45'};
assert.equal(move.controller.moveTaskToDate(moveTask,'2026-12-09','10:15'),true);
assert.deepEqual(moveDb.tasks[0],{id:'plain',date:'2026-12-09',time:'10:15',duration:45,endTime:'11:00'});
assert.equal(key(move.selected),'2026-12-09');
assert.equal(move.movingTask,null);
assert.equal(move.planning,false);
assert.ok(move.warnings.length===1);
assert.ok(move.closed.includes('moveModal'));
assert.equal(move.persisted.length,1);

const movedOccurrenceDb={
  tasks:[{id:'series',repeat:{type:'weekly'},date:'2026-12-01',time:'08:00'}],
  family:[],lists:[],occurrences:{'series@2026-12-06':{note:'retain'}},
};
const movedOccurrence=harness(movedOccurrenceDb);
movedOccurrence.controller.moveTaskToDate({id:'series',seriesId:'series',occurrenceDate:'2026-12-06',repeat:{type:'weekly'},time:'08:00',duration:30},'2026-12-10','12:00');
assert.deepEqual(movedOccurrenceDb.occurrences['series@2026-12-06'],{note:'retain',movedTo:'2026-12-10',movedFrom:true,time:'12:00',endTime:'12:30'});
assert.equal(movedOccurrenceDb.tasks[0].date,'2026-12-01','moving one occurrence leaves the series template date unchanged');

const missingMoveDb={tasks:[],family:[],lists:[],occurrences:{}};
const missingMove=harness(missingMoveDb);
assert.equal(missingMove.controller.moveTaskToDate({id:'deleted-task',time:'08:00'},'2026-12-10','10:00'),false);
assert.deepEqual(missingMoveDb.occurrences,{},'a stale move cannot create an orphan occurrence');
assert.equal(missingMove.persisted.length,0,'a stale move does not persist');
assert.equal(key(missingMove.selected),'2026-12-06','a stale move does not change the selected date');

const missingSeriesMove=harness(missingMoveDb);
assert.equal(missingSeriesMove.controller.moveTaskToDate({id:'deleted@2026-12-06',seriesId:'deleted',occurrenceDate:'2026-12-06',time:'08:00'},'2026-12-10','10:00'),false);
assert.deepEqual(missingMoveDb.occurrences,{},'a missing recurring parent cannot receive orphan occurrence metadata');
assert.equal(missingSeriesMove.persisted.length,0);


const staleSeriesDb={tasks:[{id:'stale-series',repeat:null,time:'08:00',endTime:'08:30'}],family:[],lists:[],occurrences:{}};
const staleSeries=harness(staleSeriesDb);
const staleOccurrence={id:'stale-series@2026-12-06',seriesId:'stale-series',occurrenceDate:'2026-12-06',repeat:{type:'daily'},time:'08:00',duration:30,endTime:'08:30'};
assert.equal(staleSeries.controller.commitDraggedTaskTime(staleOccurrence,'2026-12-06','09:00'),false,'a stale occurrence cannot rewrite the now non-repeating source task');
assert.equal(staleSeries.controller.commitDraggedTaskWithoutTime(staleOccurrence),false,'a stale occurrence cannot unschedule the now non-repeating source task');
assert.equal(staleSeries.controller.moveTaskToDate(staleOccurrence,'2026-12-10','09:00'),false,'a stale occurrence cannot create a move record after repetition was disabled');
assert.equal(staleSeriesDb.tasks[0].time,'08:00');
assert.deepEqual(staleSeriesDb.occurrences,{});
assert.equal(staleSeries.persisted.length,0);

const missingOccurrenceDateDb={tasks:[{id:'dated-series',repeat:{type:'daily'},time:'08:00'}],family:[],lists:[],occurrences:{}};
const missingOccurrenceDate=harness(missingOccurrenceDateDb);
assert.equal(missingOccurrenceDate.controller.moveTaskToDate({id:'dated-series',seriesId:'dated-series',time:'08:00'},'2026-12-10','09:00'),false,'calendar move requires a concrete occurrence date');
assert.deepEqual(missingOccurrenceDateDb.occurrences,{});
assert.equal(missingOccurrenceDate.persisted.length,0);

const malformedRepeatDb={tasks:[{id:'legacy-repeat',date:'2026-12-06',repeat:'daily',time:'08:00'}],family:[],lists:[],occurrences:{}};
const malformedRepeat=harness(malformedRepeatDb);
assert.equal(malformedRepeat.controller.commitDraggedTaskTime({id:'legacy-repeat@2026-12-06',seriesId:'legacy-repeat',occurrenceDate:'2026-12-06',repeat:'daily',time:'08:00'},'2026-12-06','09:00'),true,'malformed recurrence metadata is handled as a one-off task during drag-time changes');
assert.equal(malformedRepeatDb.tasks[0].time,'09:00');
assert.deepEqual(malformedRepeatDb.occurrences,{},'invalid recurrence metadata does not create an unnecessary occurrence record');

const invalidDb={tasks:[{id:'plain',time:'09:00'}],family:[],lists:[],occurrences:{}};
const invalid=harness(invalidDb);
assert.equal(invalid.controller.commitDraggedTaskTime({id:'plain',time:'09:00'},'2026-12-06','bad'),false);
assert.equal(invalidDb.tasks[0].time,'09:00');
assert.equal(invalid.persisted.length,0);
console.log('task move controller: timed drag, unscheduling, overlap, date move, recurring occurrence and invalid-time assertions passed');
