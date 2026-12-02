import assert from 'node:assert/strict';
import { createTaskOrderController } from './js/tasks/task-order.js';

let db={
  tasks:[
    {id:'plain',name:'Обычная'},
    {id:'single-series',name:'Серия без повтора',repeat:{type:'none'}},
    {id:'weekly-series',name:'Повтор',repeat:{type:'weekly'}},
  ],
  occurrences:{'weekly-series@2026-12-03':{done:true,note:'Сохранить заметку'}},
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
  {_task:{id:'missing'}},
];
saveOrder({querySelectorAll:selector=>{assert.equal(selector,'.unscheduled-task');return rows}});
assert.equal(db.tasks.find(task=>task.id==='plain').freeOrder,0);
assert.deepEqual(db.occurrences['weekly-series@2026-12-03'],{done:true,note:'Сохранить заметку',freeOrder:1});
assert.equal(db.tasks.find(task=>task.id==='single-series').freeOrder,2);
assert.equal(db.tasks.find(task=>task.id==='missing'),undefined);
assert.equal(persisted,1,'state is persisted once after all rows are processed');

const nextDb={tasks:[{id:'plain'}],occurrences:{}};
db=nextDb;
saveOrder({querySelectorAll:()=>[{_task:{id:'plain'}}]});
assert.equal(nextDb.tasks[0].freeOrder,0,'controller reads the latest state instead of retaining a stale database reference');
assert.equal(persisted,2);
console.log('task order: plain, recurring occurrence, non-recurring series, missing task and persistence assertions passed');
