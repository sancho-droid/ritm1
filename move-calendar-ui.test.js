import assert from 'node:assert/strict';
import { createMoveCalendarUI } from './js/calendar/move-calendar-ui.js';
import { dateKey, createDateUtils } from './js/calendar/date-utils.js';

class FakeElement{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.className='';this.textContent='';this.attributes={};this.handlers={};this.classList={add:name=>{const values=new Set(this.className.split(/\s+/).filter(Boolean));values.add(name);this.className=[...values].join(' ')}}}
  replaceChildren(...children){this.children=[...children]}
  append(...children){this.children.push(...children)}
  setAttribute(name,value){this.attributes[name]=value}
  set onclick(fn){this.handlers.click=fn}
  click(){this.handlers.click?.()}
}
const elements=new Map();
for(const selector of ['#moveDayTitle','#moveDayCount','#moveDayTasks','#moveCalendar','#moveMonthTitle'])elements.set(selector,new FakeElement());
globalThis.document={createElement:tag=>new FakeElement(tag)};
const $=selector=>elements.get(selector);
const {dateObj,addDays}=createDateUtils(()=>new Date(2026,11,2));
let selected='2026-12-02',month=new Date(2026,11,1),planning=true,moving=null;
const tasksForMoveDate=date=>dateKey(date)==='2026-12-02'?[{id:'one',name:'Первая задача',time:'09:00',duration:30}]:[];
const ui=createMoveCalendarUI({
  $,getMoveSelectedDate:()=>selected,setMoveSelectedDate:value=>{selected=value},
  getMoveMonthDate:()=>month,setMoveMonthDate:value=>{month=value},
  getPlanningCalendarMode:()=>planning,getMovingTask:()=>moving,getToday:()=>new Date(2026,11,2),
  key:dateKey,dateObj,addDays,labelDate:date=>dateKey(date),tasksForMoveDate,
  sameMovingOccurrence:()=>false,hasImportantTaskOnDate:()=>false,
  taskDurationMinutes:task=>task.duration,formatDuration:minutes=>String(minutes)+'m',openTaskActionMenu:()=>{}
});
ui.renderMoveDay();
assert.equal($('#moveDayTitle').textContent,'Задачи · 2026-12-02','selected day heading is rendered');
assert.equal($('#moveDayCount').textContent,'1 шт.','selected day task count is rendered');
assert.equal($('#moveDayTasks').children.length,1,'task row is rendered');
assert.equal($('#moveCalendar').children.length,49,'calendar has seven weekday labels and 42 date cells');
assert.match($('#moveMonthTitle').textContent,/декабрь 2026/,'month title is rendered');
const decemberThird=$('#moveCalendar').children[10];
decemberThird.click();
assert.equal(selected,'2026-12-03','selecting a date updates selected day');
assert.equal(month.getMonth(),11,'selecting a date keeps the correct month');
assert.equal($('#moveDayCount').textContent,'0 шт.','selected day task count refreshes');
console.log('move calendar UI: day list, month grid and date selection assertions passed');
