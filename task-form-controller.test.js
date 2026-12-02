import assert from 'node:assert/strict';
import { createTaskFormController } from './js/ui/task-form-controller.js';
class FakeElement {
  constructor(){this.value='';this.checked=false;this.style={display:''};this.textContent='';}
}
const selectors=['#taskModalTitle','#taskName','#taskTime','#taskEndTime','#taskDurationPicker','#taskDate','#taskScheduleMode','#taskNote','#taskShare','#taskRepeat','#repeatEvery','#repeatEnd','#taskDelete'];
const fields=new Map(selectors.map(selector=>[selector,new FakeElement()]));
const weekdays=[1,2,3,4,5,6,0].map(value=>({value:String(value),checked:false}));
const document={querySelectorAll:selector=>selector==='#repeatWeekdays input'?weekdays:[]};
let editing='previous',editingOccurrenceDate='previous-date',durationCustomOpen=false,selected=new Date(2026,11,2);
let syncCount=0,modeSyncCount=0,category=null,repeatUpdateCount=0,shown=[];
const db={
  tasks:[
    {id:'t1',name:'Базовая задача',date:'2026-12-01',time:'09:00',duration:60,category:'Работа',note:'База',shared:true,repeat:{type:'weekly',every:2,end:'2027-01-01',weekdays:[1,3]},scheduleMode:'parallel',movedTo:'2026-12-05'},
    {id:'t2',name:'Задача без конца',date:'2026-12-02',time:'10:00',duration:35,category:'Здоровье'},
  ],
  occurrences:{'t1@2026-12-03':{name:'Изменённое выполнение',time:'10:15',endTime:'11:00',duration:45,category:'Личное',note:'Заметка выполнения',scheduleMode:'fixed',shared:false}},
};
const controller=createTaskFormController({
  $:selector=>fields.get(selector),document,getDb:()=>db,
  setEditing:value=>{editing=value},setEditingOccurrenceDate:value=>{editingOccurrenceDate=value},
  occurrenceKey:(id,date)=>`${id}@${date}`,minutesToClock:minutes=>`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`,
  taskStartMinutes:task=>task.time==='10:00'?600:task.time==='09:00'?540:615,
  taskFormTime:{setDurationCustomOpen:value=>{durationCustomOpen=value}},syncDurationPreset:()=>{syncCount++},
  key:()=> '2026-12-02',getSelected:()=>selected,syncTaskModeButtons:()=>{modeSyncCount++},
  renderCategoryOptions:value=>{category=value},updateRepeatFields:()=>{repeatUpdateCount++},showModal:id=>shown.push(id),
});
controller.openTask();
assert.equal(editing,null);
assert.equal(editingOccurrenceDate,null);
assert.equal(fields.get('#taskModalTitle').textContent,'Новая задача');
assert.equal(fields.get('#taskName').value,'');
assert.equal(fields.get('#taskTime').value,'');
assert.equal(fields.get('#taskEndTime').value,'');
assert.equal(fields.get('#taskDurationPicker').value,'');
assert.equal(fields.get('#taskDate').value,'2026-12-02');
assert.equal(fields.get('#taskScheduleMode').value,'fixed');
assert.equal(category,'Личное');
assert.equal(fields.get('#taskRepeat').value,'none');
assert.equal(fields.get('#repeatEvery').value,2);
assert.equal(fields.get('#repeatEnd').value,'');
assert.equal(fields.get('#taskDelete').style.display,'none');
assert.equal(durationCustomOpen,false);
assert.equal(syncCount,1);
assert.equal(modeSyncCount,1);
assert.equal(repeatUpdateCount,1);

controller.openTask('t1','2026-12-03','2026-12-04');
assert.equal(editing,'t1');
assert.equal(editingOccurrenceDate,'2026-12-03');
assert.equal(fields.get('#taskModalTitle').textContent,'Изменить задачу');
assert.equal(fields.get('#taskName').value,'Изменённое выполнение');
assert.equal(fields.get('#taskTime').value,'10:15');
assert.equal(fields.get('#taskEndTime').value,'11:00');
assert.equal(fields.get('#taskDurationPicker').value,'00:45');
assert.equal(fields.get('#taskDate').value,'2026-12-04','explicit display date wins over moved and occurrence dates');
assert.equal(fields.get('#taskScheduleMode').value,'fixed');
assert.equal(category,'Личное');
assert.equal(fields.get('#taskNote').value,'Заметка выполнения');
assert.equal(fields.get('#taskShare').checked,false);
assert.equal(fields.get('#taskRepeat').value,'weekly');
assert.equal(fields.get('#repeatEvery').value,2);
assert.equal(fields.get('#repeatEnd').value,'2027-01-01');
assert.deepEqual(weekdays.map(input=>input.checked),[true,false,true,false,false,false,false]);
assert.equal(fields.get('#taskDelete').style.display,'block');
assert.equal(durationCustomOpen,false,'45 minutes is a duration preset');

controller.openTask('t2');
assert.equal(fields.get('#taskEndTime').value,'10:35','missing end time is derived from start plus duration');
assert.equal(fields.get('#taskDurationPicker').value,'00:35');
assert.equal(durationCustomOpen,true,'non-preset duration opens the manual duration field');
assert.equal(fields.get('#taskDate').value,'2026-12-02');
assert.equal(fields.get('#taskDelete').style.display,'block');
assert.deepEqual(shown,['taskModal','taskModal','taskModal']);
console.log('task form controller: new task defaults, occurrence overlay, date precedence, repeat fields and duration hydration passed');
