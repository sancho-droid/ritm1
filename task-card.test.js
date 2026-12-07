import assert from 'node:assert/strict';
import { createTaskCardRenderer } from './js/tasks/task-card.js';

class FakeElement {
  constructor(tag='div') { this.tagName=tag; this.children=[]; this.dataset={}; this.style={setProperty(){}}; this.className=''; this.classList={toggle(){},add(){},remove(){}}; this.attributes={}; this.textContent=''; this._innerHTML=''; }
  set innerHTML(value) { this._innerHTML=value; }
  get innerHTML() { return this._innerHTML; }
  querySelector(selector) { if(!this.nodes)this.nodes={}; return this.nodes[selector] ||= new FakeElement(selector); }
  append(node) { this.children.push(node); }
  insertBefore(node) { this.children.unshift(node); }
  replaceChildren(...nodes) { this.children=[...nodes]; }
  setAttribute(name,value) { this.attributes[name]=value; }
  addEventListener(name,fn) { this.listeners ||= {}; this.listeners[name]=fn; }
  closest() { return null; }
}
const document={createElement:tag=>new FakeElement(tag)};
const db={tasks:[{id:'t1',name:'Тест',time:'09:00',duration:30,category:'Работа'}],family:[],occurrences:{}};
let persisted=0,completed=[];
const renderer=createTaskCardRenderer({
  document,window:{scrollY:0},clearTimeout,
  TimeEngine:{timelineTimeForTask:()=> '09:00'},renderTaskIcon(){},isImportantTask:()=>false,
  categoryColor:()=> '#123456',minutesToClock:()=> '09:30',taskStartMinutes:()=>540,
  occurrenceKey:(id,date)=>`${id}@${date}`,key:()=> '2026-12-02',getSelected:()=>new Date(2026,11,2),getDb:()=>db,
  applyTaskCompletion:(task,done)=>{completed.push({task,done});task.done=done},persist:()=>{persisted++},
  openTaskActionMenu(){},startTaskDrag(){},getTouchDragState:()=>null,setTouchDragState(){},
});
const card=renderer(db.tasks[0]);
assert.equal(card.className,'task');
assert.equal(card.dataset.taskId,'t1');
assert.equal(card.querySelector('.tasktitle').textContent,'Тест');
assert.equal(card.querySelector('.category-name').textContent,'Работа');
assert.equal(card.children[0].textContent,'09:00');
assert.equal(card.querySelector('.taskmeta').children[0].textContent,'09:00 – 09:30');
card.querySelector('.check').onclick();
assert.equal(completed.length,1);
assert.equal(completed[0].done,true);
assert.equal(persisted,1);

db.family=[null,false,{id:'family-1',personalDone:false}];
const familyCard=renderer({id:'family-1',sourceId:'family-1',isFamily:true,name:'Семейное событие',time:'10:00',category:'Семья'});
familyCard.querySelector('.check').onclick();
assert.equal(db.family[2].personalDone,true,'family completion skips malformed legacy records while finding the matching event');
assert.equal(persisted,2);

const malformedRepeatTask={id:'legacy-repeat',name:'Старое повторение',repeat:'daily',done:false};
db.tasks.push(malformedRepeatTask);
const malformedRepeatCard=renderer({...malformedRepeatTask,id:'legacy-repeat@2026-12-02',seriesId:'legacy-repeat',occurrenceDate:'2026-12-02'});
malformedRepeatCard.querySelector('.check').onclick();
assert.equal(malformedRepeatTask.done,true,'malformed recurrence metadata completes the original one-off task');
assert.equal(db.occurrences['legacy-repeat@2026-12-02'],undefined,'invalid recurrence data does not create an occurrence completion record');
assert.equal(persisted,3);
console.log('task card renderer: structure, time range, completion and malformed legacy assertions passed');
