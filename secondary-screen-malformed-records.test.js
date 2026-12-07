import assert from 'node:assert/strict';
import { normalizeState, validState } from './js/storage/state-normalizer.js';
import { createSecondaryScreenRenderers, safeShelfItems, safeHabitDates } from './js/screens/secondary-screens.js';

class FakeElement {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.style={};this.attributes={};this.className='';this.textContent='';this.innerHTML='';}
  replaceChildren(...children){this.children=[...children];}
  append(...children){this.children.push(...children);}
  setAttribute(name,value){this.attributes[name]=value;}
}
const selectors=['#lists','#shelfItems','#diaryEntries','#habitItems','#childTasks','#childBalance','#childGoalTitle','#childGoalProgress','#childGoalBar','#childTaskCount','#childMoneyLog'];
const roots=Object.fromEntries(selectors.map(selector=>[selector,new FakeElement()]));
globalThis.document={
  querySelector(selector){return roots[selector]||null;},
  createElement(tag){return new FakeElement(tag);}
};

const state={
  tasks:[],family:[null,false,{id:'family-1',name:'Event',date:'2026-02-31'}],lists:[null,false,{id:'list-1',name:'List',items:[null,false,{id:'item-1',name:'Valid item'}]},{id:'list-2',name:'Legacy list without items'},{id:'list-3',name:'Legacy list with malformed items',items:'broken'}],
  shelf:[null,false,{id:'shelf-1',name:'Valid shelf item'}],
  diary:[null,false,{id:'diary-1',date:'broken',text:'Entry',photos:['data:image/png;base64,abc',null,false,{src:'invalid'}]}],
  habits:[null,false,{id:'habit-1',name:'Walk',doneDates:['2026-12-07','not-a-date',null]}],
  childTasks:[null,false,{id:'child-task-1',name:'Read',date:'broken'}],
  childMoney:[null,false,{id:'money-1',kind:'in',amount:'broken',at:'broken'}],
  childGoal:{name:'Goal',amount:'broken'}
};
assert.equal(validState(state),true,'malformed optional legacy records must not lock the entire application');
assert.deepEqual(safeShelfItems(state.shelf),[state.shelf[2]],'shelf picker receives only object records without mutating the stored collection');
assert.equal(state.shelf.length,3,'safe shelf projection preserves malformed legacy entries in storage');
assert.equal(safeHabitDates(state.habits[2].doneDates),null,'habit history with invalid entries is marked unavailable instead of filtered for writes');
assert.deepEqual(state.habits[2].doneDates,['2026-12-07','not-a-date',null],'habit projection does not rewrite malformed stored dates');
const normalized=normalizeState(state);
for(const key of ['family','lists','shelf','diary','habits','childTasks','childMoney']){
  assert.equal(normalized[key],state[key],key+' keeps the exact original collection and records');
}
const screens=createSecondaryScreenRenderers({
  getDb:()=>normalized,
  persist:()=>{},
  key:()=> '2026-12-07',
  dateObj:value=>new Date(value+'T12:00:00')
});
assert.doesNotThrow(()=>screens.renderLists());
assert.doesNotThrow(()=>screens.renderShelf());
assert.doesNotThrow(()=>screens.renderDiary());
const diaryCard=roots['#diaryEntries'].children[0];
const diaryGallery=diaryCard.children.find(child=>child.className==='diary-gallery');
assert.equal(diaryGallery.children.length,1,'diary gallery renders only usable string photo sources');
assert.doesNotThrow(()=>screens.renderHabits());
const habitRow=roots['#habitItems'].children[0];
const habitToggle=habitRow.children[0];
assert.equal(habitToggle.disabled,true,'a habit with malformed completion history cannot be toggled');
assert.equal(habitRow.children[2].textContent,'История недоступна');
habitToggle.checked=true;
habitToggle.onchange();
assert.deepEqual(state.habits[2].doneDates,['2026-12-07','not-a-date',null],'attempted completion changes preserve every malformed legacy history entry');
assert.doesNotThrow(()=>screens.renderChild());
for(const key of ['family','lists','shelf','diary','habits','childTasks','childMoney']){
  assert.equal(normalized[key],state[key],key+' remains unchanged after rendering');
}
delete globalThis.document;
console.log('secondary screens: malformed optional legacy records remain preserved and do not block boot or rendering');
