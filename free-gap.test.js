import assert from 'node:assert/strict';
import { createFreeGapRenderer } from './js/screens/free-gap.js';
class FakeElement {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.textContent='';this.className='';this.innerHTML='';this.parent=null}
  append(...nodes){nodes.forEach(node=>{node.parent=this;this.children.push(node)})}
  setAttribute(name,value){this.attributes[name]=value}
}
let expandedKey=null,renderCount=0;
const actions=[];
const gap={id:'gap-1',start:'06:00',end:'24:00',duration:180};
const renderFreeGap=createFreeGapRenderer({
  document:{createElement:tag=>new FakeElement(tag)},
  TimeEngine:{parseClock:value=>value==='06:00'?360:null},
  formatFreeDuration:minutes=>`${minutes} минут`,
  getExpandedFreeGapKey:()=>expandedKey,
  setExpandedFreeGapKey:value=>{expandedKey=value},
  renderDay:()=>{renderCount++},
  openFreeGapAction:(action,value)=>actions.push({action,value}),
});
const compact=renderFreeGap(gap,false);
assert.equal(compact.tagName,'button');
assert.equal(compact.className,'free-time-compact');
assert.equal(compact.dataset.startMinute,'360');
assert.equal(compact.dataset.endMinute,'1440');
assert.equal(compact.textContent,'180 минут свободно');
assert.equal(compact.attributes['aria-label'],'180 минут свободно. Показать действия');
compact.onclick();
assert.equal(expandedKey,'gap-1');
assert.equal(renderCount,1);

const expanded=renderFreeGap(gap,true);
assert.equal(expanded.className,'free-time-gap');
assert.equal(expanded.dataset.startMinute,'360');
assert.equal(expanded.dataset.endMinute,'1440');
const [title,actionContainer]=expanded.children;
assert.equal(title.className,'free-time-gap-title');
assert.equal(title.attributes['aria-label'],'Свернуть меню свободного времени');
assert.deepEqual(actionContainer.children.map(button=>button.attributes['aria-label']),['Добавить','Для себя','Планы','С полки']);
assert.deepEqual(actionContainer.children.map(button=>button.className),[
  'free-time-action free-time-action-add','free-time-action free-time-action-self',
  'free-time-action free-time-action-planning','free-time-action free-time-action-shelf',
]);
assert.ok(actionContainer.children.every(button=>button.children.length===2));
assert.ok(actionContainer.children[0].children[0].innerHTML.includes('<svg'));
actionContainer.children.forEach((button,index)=>button.onclick());
assert.deepEqual(actions.map(item=>item.action),['add','self','planning','shelf']);
assert.ok(actions.every(item=>item.value===gap));
title.onclick();
assert.equal(expandedKey,null);
assert.equal(renderCount,2);
console.log('free gap: compact/expanded state, day boundaries, action order, labels, icons and callbacks passed');
