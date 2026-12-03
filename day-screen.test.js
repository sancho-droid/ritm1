import assert from 'node:assert/strict';
import { createDayScreenRenderer } from './js/screens/day-screen.js';

class FakeElement {
  constructor(tag='div'){
    this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.textContent='';this.className='';this.parent=null;
    this.style={width:'',setProperty(){},removeProperty(){}};
    const classes=new Set();
    this.classList={
      add:(...names)=>names.forEach(name=>classes.add(name)),
      remove:(...names)=>names.forEach(name=>classes.delete(name)),
      contains:name=>classes.has(name),
    };
    this._nodes={};
  }
  append(...nodes){nodes.forEach(node=>{node.parent=this;this.children.push(node)})}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  setAttribute(name,value){this.attributes[name]=value}
  querySelector(selector){return this._nodes[selector] ||= new FakeElement(selector)}
}
const roots=new Map([
  ['#dateTitle',new FakeElement('span')],['#jumpDate',new FakeElement('input')],
  ['#progressBar',new FakeElement('div')],['#progressPct',new FakeElement('span')],
  ['#focusPct',new FakeElement('span')],['#taskCount',new FakeElement('span')],
  ['#scheduledTasks',new FakeElement('div')],['#unscheduled',new FakeElement('div')],
  ['#dayContent .unscheduled-divider',new FakeElement('div')],
]);
const document={createElement:tag=>new FakeElement(tag)};
const selected=new Date(2026,11,2);
const personal={id:'task-1',name:'Личная',time:'09:00'};
const family={id:'family-1',name:'Семейная встреча',date:'2026-12-02',time:'11:00',state:'active',personalDone:true};
let expandedDate=null,expandedKey='stale-gap',modelInput=null,mounted=null;
const gap={id:'gap-first',start:'06:00',end:'09:00',duration:180};
const renderer=createDayScreenRenderer({
  $:selector=>roots.get(selector),document,TimeEngine:{formatClock:minute=>`${minute}`},
  key:()=> '2026-12-02',tasksForDate:()=>[personal],getDb:()=>({family:[family]}),getSelected:()=>selected,
  buildTimelineModel:input=>{
    modelInput=input;
    return {timed:[personal],free:[{id:'free-1',name:'Без времени'}],pct:50,timeScale:{start:360,end:1380},freeGaps:[gap],overlapGroups:[],groupByIndex:new Map()};
  },
  labelDate:()=> 'среда, 2 декабря',
  createTimelineRenderIndex:()=>({freeGapByAfterIndex:new Map([[-1,gap]]),gapByGroup:new Map(),lastIndexByGroup:new Map()}),
  renderCalendar(){},renderWeekStrip(){},
  getExpandedFreeGapDate:()=>expandedDate,setExpandedFreeGapDate:value=>{expandedDate=value},
  getExpandedFreeGapKey:()=>expandedKey,setExpandedFreeGapKey:value=>{expandedKey=value},
  renderFreeGap:(value,isExpanded)=>{assert.equal(value,gap);assert.equal(isExpanded,false);return new FakeElement('button')},
  taskCard:task=>{const card=new FakeElement('article');card._task=task;return card},
  currentTimeBead:{mount:(list,divider)=>{mounted={list,divider}}},
});
renderer();
assert.equal(modelInput.tasks.length,2,'personal and family events are combined');
assert.equal(modelInput.tasks[1].id,'family-family-1');
assert.equal(modelInput.tasks[1].category,'Семья');
assert.equal(modelInput.tasks[1].done,true);
assert.equal(modelInput.dateKey,'2026-12-02');
assert.equal(roots.get('#dateTitle').textContent,'среда, 2 декабря');
assert.equal(roots.get('#jumpDate').value,'2026-12-02');
assert.equal(roots.get('#progressBar').style.width,'50%');
assert.equal(roots.get('#progressPct').textContent,'50%');
assert.equal(roots.get('#taskCount').textContent,'2 задач');
assert.equal(expandedDate,'2026-12-02');
assert.equal(expandedKey,null,'stale expanded free-gap selection is reset on a new date');
const schedule=roots.get('#scheduledTasks').children[0];
assert.equal(schedule.className,'schedule-list timed-schedule-list');
assert.equal(schedule.dataset.timeStart,'360');
assert.equal(schedule.dataset.timeEnd,'1380');
assert.equal(schedule.children[0].className,'schedule-day-boundary schedule-day-boundary-start');
assert.equal(schedule.children[1].tagName,'button','first free gap precedes timed tasks');
assert.equal(schedule.children[2]._task,personal);
assert.equal(schedule.children[0].textContent,'00:00');
assert.equal(schedule.children[3].textContent,'23:59','the lower full-day boundary follows the final timed task');
const unscheduled=roots.get('#unscheduled');
assert.equal(unscheduled.classList.contains('hidden'),false);
assert.equal(unscheduled.children[0].className,'schedule-list unscheduled-list');
assert.equal(unscheduled.children[0].children[0]._task.name,'Без времени');
assert.equal(roots.get('#dayContent .unscheduled-divider').classList.contains('hidden'),false);
assert.equal(mounted.list,schedule);
assert.equal(mounted.divider,roots.get('#dayContent .unscheduled-divider'));
console.log('day screen: personal/family composition, progress, time boundaries, free gap, unscheduled list and current-time mount passed');

const overlapRoots=new Map([
  ['#dateTitle',new FakeElement('span')],['#jumpDate',new FakeElement('input')],
  ['#progressBar',new FakeElement('div')],['#progressPct',new FakeElement('span')],
  ['#focusPct',new FakeElement('span')],['#taskCount',new FakeElement('span')],
  ['#scheduledTasks',new FakeElement('div')],['#unscheduled',new FakeElement('div')],
  ['#dayContent .unscheduled-divider',new FakeElement('div')],
]);
const overlapTasks=[{id:'overlap-a',time:'10:00'},{id:'overlap-b',time:'10:00',done:true}];
const group={start:600,end:630,indices:[0,1]};
const overlapRenderer=createDayScreenRenderer({
  $:selector=>overlapRoots.get(selector),document,TimeEngine:{formatClock:minute=>`minute-${minute}`},
  key:()=> '2026-12-02',tasksForDate:()=>overlapTasks,getDb:()=>({family:[]}),getSelected:()=>selected,
  buildTimelineModel:()=>({timed:overlapTasks,free:[],pct:100,timeScale:{start:360,end:1380},freeGaps:[],overlapGroups:[group],groupByIndex:new Map([[0,group],[1,group]])}),
  labelDate:()=> 'среда, 2 декабря',
  createTimelineRenderIndex:()=>({freeGapByAfterIndex:new Map(),gapByGroup:new Map(),lastIndexByGroup:new Map([[group,1]])}),
  renderCalendar(){},renderWeekStrip(){},getExpandedFreeGapDate:()=> '2026-12-02',setExpandedFreeGapDate(){},
  getExpandedFreeGapKey:()=>null,setExpandedFreeGapKey(){},renderFreeGap(){throw new Error('no free gap expected')},
  taskCard:task=>{const card=new FakeElement('article');card._task=task;return card},
  currentTimeBead:{mount(){}},
});
overlapRenderer();
const overlapSchedule=overlapRoots.get('#scheduledTasks').children[0];
assert.equal(overlapSchedule.children.length,3,'overlap group is bracketed by the two full-day boundary labels');
assert.equal(overlapSchedule.children[0].textContent,'00:00');
assert.equal(overlapSchedule.children[2].textContent,'23:59');
const overlapElement=overlapSchedule.children[1];
assert.equal(overlapElement.className,'overlap-task-group');
assert.equal(overlapElement.dataset.startMinute,'600');
assert.equal(overlapElement.children[0].textContent,'minute-600');
assert.equal(overlapElement.children[1]._task,overlapTasks[0]);
assert.equal(overlapElement.children[2]._task,overlapTasks[1]);
assert.equal(overlapElement.children[2].classList.contains('completed-schedule-task'),true);
assert.equal(overlapRoots.get('#unscheduled').classList.contains('hidden'),true);
console.log('day screen: overlapping task group and completed card rendering passed');
