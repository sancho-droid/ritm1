import assert from 'node:assert/strict';
import { createTaskOrderController } from './js/tasks/task-order.js';

let db={
  tasks:[
    {id:'plain',name:'Обычная'},
    {id:'single-series',name:'Серия без повтора',repeat:{type:'none'}},
    {id:'weekly-series',name:'Повтор',repeat:{type:'weekly'}},
    {id:'moved-oneoff',name:'Перенесённая'},
    {id:'returned-oneoff',name:'Возвращённая'},
    {id:'legacy-repeat',name:'Старое повторение',repeat:'daily'},
  ],
  occurrences:{
    'weekly-series@2026-12-03':{done:true,note:'Сохранить заметку'},
    'moved-oneoff@2026-12-01':{movedTo:'2026-12-03',movedFrom:true,note:'Сохранить перенос'},
    'returned-oneoff@2026-12-01':{done:true,note:'Сохранить завершение'},
  },
};
let persisted=0;
const saveOrder=createTaskOrderController({
  getDb:()=>db,
  occurrenceKey:(id,date)=>`${id}@${date}`,
  persist:()=>{persisted++},
});
const rows=[
  {_task:{id:'plain'}},
  {_task:{id:'weekly-series',seriesId:'weekly-series',occurrenceDate:'2026-12-03'}},
  {_task:{id:'single-series',seriesId:'single-series',occurrenceDate:'2026-12-03'}},
  {_task:{id:'moved-oneoff',seriesId:'moved-oneoff',occurrenceDate:'2026-12-01',displayDate:'2026-12-03'}},
  {_task:{id:'returned-oneoff',seriesId:'returned-oneoff',occurrenceDate:'2026-12-01'}},
  {_task:{id:'legacy-repeat',seriesId:'legacy-repeat',occurrenceDate:'2026-12-01',repeat:'daily'}},
  {_task:{id:'missing'}},
];
saveOrder({querySelectorAll:selector=>{assert.equal(selector,'.unscheduled-task');return rows}});
assert.equal(db.tasks.find(task=>task.id==='plain').freeOrder,0);
assert.deepEqual(db.occurrences['weekly-series@2026-12-03'],{done:true,note:'Сохранить заметку',freeOrder:1});
assert.equal(db.tasks.find(task=>task.id==='single-series').freeOrder,2);
assert.deepEqual(db.occurrences['moved-oneoff@2026-12-01'],{movedTo:'2026-12-03',movedFrom:true,note:'Сохранить перенос',freeOrder:3},'moved one-off ordering updates its occurrence snapshot without dropping move metadata');
assert.deepEqual(db.occurrences['returned-oneoff@2026-12-01'],{done:true,note:'Сохранить завершение',freeOrder:4},'one-off snapshots remain the source of order after a move is cleared');
assert.equal(db.tasks.find(task=>task.id==='legacy-repeat').freeOrder,5,'malformed recurrence metadata falls back to the one-off task order');
assert.equal(db.occurrences['legacy-repeat@2026-12-01'],undefined,'invalid recurrence data does not create an occurrence order record');
assert.equal(db.tasks.find(task=>task.id==='missing'),undefined);
assert.equal(persisted,1,'state is persisted once after all rows are processed');

const nextDb={tasks:[{id:'plain'}],occurrences:{}};
db=nextDb;
saveOrder({querySelectorAll:()=>[{_task:{id:'plain'}}]});
assert.equal(nextDb.tasks[0].freeOrder,0,'controller reads the latest state instead of retaining a stale database reference');
assert.equal(persisted,2);
console.log('task order: plain, recurring occurrence, non-recurring series, missing task and persistence assertions passed');
