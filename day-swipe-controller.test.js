import assert from 'node:assert/strict';
import { createDaySwipeController } from './js/ui/day-swipe-controller.js';

function setup({excluded=false,primary=true,gestureAvailable=true}={}){
  const listeners={},classes=new Set(),styles={transition:'',transform:''},released=[],renders=[],selected=[];
  let gesture=null,nextId=0;
  const daySwipeEl={
    style:{...styles,removeProperty(name){delete this[name]}},
    classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)},
    offsetWidth:320,
  };
  const host={addEventListener:(name,fn)=>{listeners[name]=fn}};
  const arbiter={
    get:id=>id===undefined?gesture:(gesture?.id===id?gesture:null),
    begin:eventId=>{if(!gestureAvailable)return null;if(gesture)return gesture.eventId===eventId?gesture:null;gesture={id:++nextId,mode:null,eventId};return gesture},
    resolve:(id,dx,dy)=>{if(gesture?.id!==id)return null;gesture.mode=Math.abs(dx)>Math.abs(dy)*1.15?'horizontal':'vertical';return gesture.mode},
    release:id=>{released.push(id);if(gesture?.id===id)gesture=null},
  };
  const addDays=(date,delta)=>new Date(date.getTime()+delta*86400000);
  let current=new Date(2026,11,6);
  const controller=createDaySwipeController({
    daySwipeHost:host,daySwipeEl,gestureArbiter:arbiter,addDays,
    getSelected:()=>current,setSelected:value=>{current=value;selected.push(value)},
    render:()=>renders.push(true),
  });
  const pointer=(type,{x=100,y=100,id=1,isPrimary=primary,target={closest:()=>excluded}}={})=>{
    let prevented=false;
    const event={clientX:x,clientY:y,pointerId:id,isPrimary,target,preventDefault:()=>{prevented=true}};
    listeners[type](event);
    return {prevented};
  };
  return {pointer,daySwipeEl,classes,released,renders,selected,controller,get current(){return current}};
}
const horizontal=setup();
horizontal.pointer('pointerdown');
assert.ok(horizontal.classes.has('swipe-preview'));
const move=horizontal.pointer('pointermove',{x:190,y:105});
assert.equal(move.prevented,true);
assert.equal(horizontal.daySwipeEl.style.transform,'translateX(90px)');
horizontal.pointer('pointerup',{x:190,y:105});
assert.equal(horizontal.current.getDate(),5,'rightward movement pages to the previous day');
assert.equal(horizontal.renders.length,1);
assert.equal(horizontal.released.length,1);
assert.equal(horizontal.daySwipeEl.style.transform,'');
assert.ok(!horizontal.classes.has('swipe-preview'));

const reverse=setup();
reverse.pointer('pointerdown',{x:180});
reverse.pointer('pointermove',{x:80,y:100});
reverse.pointer('pointerup',{x:80,y:100});
assert.equal(reverse.current.getDate(),7,'leftward movement pages to the next day');

const vertical=setup();
vertical.pointer('pointerdown');
vertical.pointer('pointermove',{x:105,y:190});
vertical.pointer('pointerup',{x:105,y:190});
assert.equal(vertical.renders.length,0,'vertical scrolling never pages the calendar');
assert.equal(vertical.selected.length,0);
assert.ok(!vertical.classes.has('swipe-preview'));

const short=setup();
short.pointer('pointerdown');
short.pointer('pointermove',{x:150,y:102});
short.pointer('pointerup',{x:150,y:102});
assert.equal(short.renders.length,0,'short horizontal movement does not change the date');

const excludedCase=setup({excluded:true});
excludedCase.pointer('pointerdown');
excludedCase.pointer('pointermove',{x:200,y:100});
excludedCase.pointer('pointerup',{x:200,y:100});
assert.equal(excludedCase.renders.length,0,'interactive controls and task cards are excluded');

const secondary=setup({primary:false});
secondary.pointer('pointerdown');
assert.equal(secondary.classes.size,0,'non-primary pointers are ignored');

const canceled=setup();
canceled.pointer('pointerdown');
canceled.pointer('pointermove',{x:200,y:100});
canceled.pointer('pointercancel',{});
assert.equal(canceled.renders.length,0);
assert.equal(canceled.released.length,1);
assert.equal(canceled.daySwipeEl.style.transform,'');


const concurrent=setup();
concurrent.pointer('pointerdown',{id:1});
concurrent.pointer('pointerdown',{id:2});
concurrent.pointer('pointermove',{id:2,x:220,y:100});
concurrent.pointer('pointerup',{id:2,x:220,y:100});
assert.equal(concurrent.current.getDate(),6,'a second primary pointer cannot borrow or release the active gesture');
concurrent.pointer('pointermove',{id:1,x:190,y:100});
concurrent.pointer('pointerup',{id:1,x:190,y:100});
assert.equal(concurrent.current.getDate(),5,'the original pointer retains ownership until it ends');

const unavailable=setup({gestureAvailable:false});
unavailable.pointer('pointerdown');
assert.equal(unavailable.classes.size,0,'a swipe cannot start when another gesture owns the arbiter');
console.log('day swipe controller: paging direction, gesture arbitration, exclusions, vertical scroll, thresholds and cancellation passed');
