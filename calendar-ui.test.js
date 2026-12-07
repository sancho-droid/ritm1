import assert from 'node:assert/strict';
import { createCalendarUI } from './js/calendar/calendar-ui.js';
import { dateKey,createDateUtils } from './js/calendar/date-utils.js';

class FakeElement{
  constructor(tag='div'){
    this.tagName=tag;this.children=[];this.className='';this.textContent='';this.attributes={};this.handlers={};this.listeners={};this.style={};
    this.classList={
      add:name=>{const values=new Set(this.className.split(/\s+/).filter(Boolean));values.add(name);this.className=[...values].join(' ')},
      remove:name=>{this.className=this.className.split(/\s+/).filter(value=>value&&value!==name).join(' ')},
      contains:name=>this.className.split(/\s+/).includes(name),
    };
  }
  replaceChildren(...children){this.children=[...children]}
  append(...children){this.children.push(...children)}
  setAttribute(name,value){this.attributes[name]=value}
  addEventListener(name,fn,options){(this.listeners[name]??=[]).push({fn,options})}
  dispatch(name,event={}){for(const entry of this.listeners[name]||[])entry.fn(event)}
  click(){this.onclick?.({target:this,preventDefault(){},stopPropagation(){}})}
}
const selectors=['#datePickerDayPanel','#datePickerDayTasks','#datePickerDayTitle','#datePickerDayCount','#datePickerGrid','#dateMonthTitle','#datePrevMonth','#dateNextMonth','#dateTodayBtn','#datePickerDayClose','#datePickerDayGo','#weekStrip'];
const elements=new Map(selectors.map(selector=>[selector,new FakeElement()]));
globalThis.document={createElement:tag=>new FakeElement(tag)};
const $=selector=>elements.get(selector);
const {dateObj,addDays,weekBounds}=createDateUtils(()=>new Date(2026,11,6));
let selected=dateObj('2026-12-02'),today=dateObj('2026-12-06'),renderCount=0,shown=[],closed=[];
const tasksForDate=date=>dateKey(date)==='2026-12-02'?[{name:'Личная задача',time:'09:00'}]:[];
const db={family:[{name:'Семейное событие',date:'2026-12-02',time:'10:00',state:'active',hidden:false,sourceTaskId:null}]};
const ui=createCalendarUI({
  $,getDb:()=>db,getSelected:()=>selected,setSelected:value=>{selected=value},getToday:()=>today,
  key:dateKey,dateObj,addDays,weekBounds,labelDate:date=>dateKey(date),
  tasksForDate,countForDate:date=>tasksForDate(date).length+(dateKey(date)==='2026-12-02'?1:0),
  hasImportantTaskOnDate:date=>dateKey(date)==='2026-12-02',
  showModal:id=>shown.push(id),closeModal:id=>closed.push(id),render:()=>{renderCount++},
});

ui.renderWeekStrip();
assert.equal($('#weekStrip').children.length,7,'week strip always renders seven days');
assert.ok($('#weekStrip').children[2].classList.contains('selected'),'selected weekday is marked');
assert.ok($('#weekStrip').children[6].classList.contains('today'),'today is marked independently');
assert.ok($('#weekStrip').children[2].classList.contains('has-tasks'),'days with tasks retain their marker');
$('#weekStrip').children[3].click();
assert.equal(dateKey(selected),'2026-12-03','weekday selection updates the selected date');
assert.equal(renderCount,1,'weekday selection requests a screen render');

ui.openDatePicker();
assert.deepEqual(shown,['datePickerModal']);
assert.equal($('#datePickerGrid').children.length,49,'month picker renders seven weekday labels and 42 date cells');
assert.match($('#dateMonthTitle').textContent,/декабрь 2026/);
const decemberSecond=$('#datePickerGrid').children.find(button=>button.classList.contains('selected'));
assert.ok(decemberSecond,'current selected date is highlighted in the month grid');
const decemberSecondCell=$('#datePickerGrid').children.find(button=>button.children[0]?.textContent===2&&button.className.includes('outside')===false);
decemberSecondCell.click();
assert.equal($('#datePickerDayTasks').children.length,2,'day details combine personal tasks and active unlinked family events');
assert.equal($('#datePickerDayCount').textContent,'2 задачи');
assert.equal($('#datePickerDayPanel').classList.contains('hidden'),false);
$('#datePickerDayClose').click();
assert.equal($('#datePickerDayPanel').classList.contains('hidden'),true,'closing day details hides the detail panel');

const decemberThird=$('#datePickerGrid').children.find(button=>button.children[0]?.textContent===3&&button.className.includes('outside')===false);
decemberThird.click();
$('#datePickerDayGo').click();
assert.equal(dateKey(selected),'2026-12-03','Go selects the date shown in day details');
assert.equal(closed.at(-1),'datePickerModal');
assert.equal(renderCount,2);

ui.openDatePicker();
$('#dateNextMonth').click();
assert.match($('#dateMonthTitle').textContent,/январь 2027/,'month navigation crosses the year boundary');
$('#datePrevMonth').click();
assert.match($('#dateMonthTitle').textContent,/декабрь 2026/);
$('#dateTodayBtn').click();
assert.equal(dateKey(selected),'2026-12-06','Today returns the picker selection to the current date');

ui.renderWeekStrip();
const weekStrip=$('#weekStrip');
weekStrip.dispatch('pointerdown',{clientX:120,clientY:10,pointerId:7});
weekStrip.dispatch('pointermove',{clientX:30,clientY:12,pointerId:7});
weekStrip.dispatch('pointerup',{clientX:30,clientY:12,pointerId:7});
assert.equal(dateKey(selected),'2026-12-13','horizontal week swipe advances by seven days');
let prevented=false,stopped=false;
weekStrip.dispatch('click',{preventDefault(){prevented=true},stopPropagation(){stopped=true}});
assert.equal(prevented,true,'the synthetic click after a week swipe is suppressed');
assert.equal(stopped,true);
weekStrip.dispatch('pointerdown',{clientX:50,clientY:10,pointerId:8});
weekStrip.dispatch('pointercancel',{pointerId:8});
assert.equal(weekStrip.classList.contains('swipe-preview'),false,'cancelled week gestures clear their preview state');

ui.openDatePicker();
const grid=$('#datePickerGrid');
grid.dispatch('pointerdown',{clientX:50,clientY:120});
grid.dispatch('pointermove',{clientX:51,clientY:20});
grid.dispatch('pointerup',{clientX:51,clientY:20});
assert.match($('#dateMonthTitle').textContent,/январь 2027/,'vertical month swipe advances the date picker');
assert.equal(grid.style.transform,'','month swipe clears its temporary transform');
grid.dispatch('pointercancel',{});
assert.equal(grid.classList.contains('swipe-preview'),false,'cancelled month gestures clear their preview state');
console.log('calendar UI: weekday states, date details, month navigation, week swipe and month swipe passed');
