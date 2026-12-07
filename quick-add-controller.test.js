import assert from 'node:assert/strict';
import { createQuickAddController } from './js/screens/quick-add-controller.js';
const fields={
  '#quickAddText':{value:'',focused:0,focus(){this.focused++}},
  '#taskDate':{value:''},'#taskName':{value:'',focused:0,focus(){this.focused++}},
  '#taskTime':{value:''},'#taskEndTime':{value:''},'#taskDurationPicker':{value:''},'#taskRepeat':{value:''},
};
const weekdays=[1,2,3].map(value=>({value:String(value),checked:false}));
const document={activeElement:{blurCount:0,blur(){this.blurCount++}},querySelectorAll:selector=>selector==='#repeatWeekdays input'?weekdays:[]};
const selected=new Date(2026,11,2),today=new Date(2026,11,2),baseDate=new Date(2026,11,5);
let quickAddDate=null,quickAddGap=null,quickAddShelfItemId=null,choice='date',currentParsed=null,selectedDate=selected;
let shown=[],closed=[],focusTimers=[],previewCount=0,openedTasks=0,persisted=0,conflicts=[],alerts=[],category=null,repeatUpdates=0;
const db={tasks:[],shelf:[null,false,{id:'shelf-1'},{id:'keep-1'}]};
const controller=createQuickAddController({
  $:selector=>fields[selector],document,setTimeout:fn=>focusTimers.push(fn),
  getSelected:()=>selectedDate,getToday:()=>today,setQuickAddDate:value=>{quickAddDate=value},getQuickAddDate:()=>quickAddDate,
  setQuickAddGap:value=>{quickAddGap=value},getQuickAddGap:()=>quickAddGap,
  setQuickAddShelfItemId:value=>{quickAddShelfItemId=value},getQuickAddShelfItemId:()=>quickAddShelfItemId,
  setQuickParseChoice:value=>{choice=value},
  parseQuickTask:(text,date)=>{assert.equal(date,quickAddDate||selectedDate);return currentParsed},
  renderQuickPreview:()=>{previewCount++},showModal:id=>shown.push(id),closeModal:id=>closed.push(id),openTask:()=>{openedTasks++},
  key:date=>date instanceof Date?`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`:date,
  minutesToClock:minutes=>`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`,
  renderCategoryOptions:value=>{category=value},updateRepeatFields:()=>{repeatUpdates++},
  warnTaskConflict:(...args)=>conflicts.push(args),getDb:()=>db,setSelected:value=>{selectedDate=value},
  dateObj:value=>new Date(value+'T00:00:00'),taskStartMinutes:()=>840,persist:()=>{persisted++},
  createId:()=> 'task-new',alertUser:message=>alerts.push(message),
});

controller.openQuickAdd('day','Начать',baseDate,{gap:{start:'14:00',duration:60},shelfItemId:'shelf-1'});
assert.notEqual(quickAddDate,baseDate,'base date is copied, not retained by reference');
assert.equal(quickAddDate.getDate(),5);
assert.equal(fields['#quickAddText'].value,'Начать');
assert.equal(quickAddGap.start,'14:00');
assert.equal(quickAddShelfItemId,'shelf-1');
assert.equal(choice,'time');
assert.equal(previewCount,1);
assert.deepEqual(shown,['quickAddModal']);
assert.equal(focusTimers.length,1);
focusTimers.shift()();
assert.equal(fields['#quickAddText'].focused,1);

controller.openQuickAdd('other');
assert.equal(quickAddDate.getDate(),2,'non-day sources use today');
assert.equal(quickAddGap,null);
assert.equal(quickAddShelfItemId,null);
focusTimers.shift()();

choice='date';
controller.onInput();
assert.equal(choice,'time','typing resets ambiguous parsing to time-first');
assert.equal(previewCount,3);

controller.openQuickAdd('day','',baseDate);
controller.expandQuickAdd();
assert.equal(document.activeElement.blurCount,1);
assert.equal(openedTasks,1);
assert.equal(fields['#taskDate'].value,'2026-12-05');
assert.equal(focusTimers.length,2,'opening and expanding schedule their respective focus callbacks');
focusTimers.shift()();
focusTimers.shift()();
assert.equal(fields['#taskName'].focused,1);

currentParsed={name:'Повторяющаяся задача',date:'2026-12-06',time:'09:15',endTime:'10:00',duration:45,category:'Работа',repeat:{type:'weekly',weekdays:[1,3]}};
controller.openQuickAdd('day','Повторяющаяся задача',baseDate);
controller.expandQuickAdd();
assert.equal(fields['#taskName'].value,'Повторяющаяся задача');
assert.equal(fields['#taskDate'].value,'2026-12-06');
assert.equal(fields['#taskTime'].value,'09:15');
assert.equal(fields['#taskEndTime'].value,'10:00');
assert.equal(fields['#taskDurationPicker'].value,'00:45');
assert.equal(category,'Работа');
assert.equal(fields['#taskRepeat'].value,'weekly');
assert.deepEqual(weekdays.map(item=>item.checked),[true,false,true]);
assert.equal(repeatUpdates,1);

currentParsed=null;
controller.submitQuickAdd({preventDefault(){}});
assert.deepEqual(alerts,['Напиши название задачи.']);
assert.equal(db.tasks.length,0);
assert.equal(persisted,0);

currentParsed={name:'Встреча',date:'2026-12-07',time:'',duration:0,category:'Личное',repeat:{type:'daily'}};
controller.openQuickAdd('day','Встреча',baseDate,{gap:{start:'14:00',duration:60},shelfItemId:'shelf-1'});
controller.submitQuickAdd({preventDefault(){}});
assert.equal(db.tasks.length,1);
assert.deepEqual(db.tasks[0],{id:'task-new',name:'Встреча',time:'14:00',duration:60,endTime:'15:00',date:'2026-12-07',category:'Личное',icon:'',note:'',done:false,shared:false,repeat:{type:'daily'}});
assert.deepEqual(db.shelf,[null,false,{id:'keep-1'}],'removing a valid shelf item preserves malformed legacy entries without throwing');
assert.equal(selectedDate.toISOString().slice(0,10),'2026-12-07');
assert.equal(quickAddGap,null);
assert.equal(quickAddShelfItemId,null);
assert.equal(fields['#quickAddText'].value,'');
assert.equal(conflicts.length,1);
assert.equal(persisted,1);
assert.ok(closed.includes('quickAddModal'));
console.log('quick-add controller: open, date selection, expansion, ambiguity reset, gap defaults, shelf removal and persistence passed');
