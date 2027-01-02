import assert from 'node:assert/strict';
import { createFrameCoalescer,syncMobileKeyboardUi } from './js/ui/mobile-keyboard.js';

const frames=[];
let calls=0;
const schedule=createFrameCoalescer(callback=>{frames.push(callback);return frames.length},()=>{calls++});
schedule();schedule();schedule();
assert.equal(frames.length,1,'multiple viewport events before a frame schedule only one synchronization');
frames.shift()();
assert.equal(calls,1,'the coalesced synchronization runs once');
schedule();
assert.equal(frames.length,1,'a later event can schedule the next frame');
frames.shift()();
assert.equal(calls,2,'the scheduler resets after each completed frame');

const original={window:globalThis.window,document:globalThis.document,getComputedStyle:globalThis.getComputedStyle,requestAnimationFrame:globalThis.requestAnimationFrame};
const values=new Map();
const rootStyle={
  getPropertyValue(name){return values.get(name)||''},
  setProperty(name,value){values.set(name,value)},
  removeProperty(name){values.delete(name)},
};
const bodyClasses=new Set();
const body={classList:{toggle(name,enabled){if(enabled)bodyClasses.add(name);else bodyClasses.delete(name)},contains:name=>bodyClasses.has(name)}};
const modalClasses=new Set(['show']);
const container={
  scrollTop:10,scrollCalls:[],
  getBoundingClientRect:()=>({top:50,bottom:420}),
  scrollTo(options){this.scrollCalls.push(options);this.scrollTop=options.top},
};
const modal={classList:{contains:name=>modalClasses.has(name)},querySelector:selector=>selector===':scope > .modal'?container:null};
const field={
  disabled:false,readOnly:false,isContentEditable:false,
  matches:selector=>selector==='input,textarea,select',
  closest:selector=>selector==='.modalback.show'?modal:null,
  getBoundingClientRect:()=>({top:390,bottom:440}),
};
const button={disabled:false,readOnly:false,isContentEditable:false,matches:()=>false,closest:()=>null};
const panel={getBoundingClientRect:()=>({top:100})};
const dock={getBoundingClientRect:()=>({top:440,height:60})};
const top={},tabs={};
const docRoot={style:rootStyle};
const document={
  activeElement:field,body,documentElement:docRoot,
  querySelector(selector){return ({'.top':top,'#mainTabs':tabs,'#mobileDock':dock,'main.panel':panel})[selector]||null},
};
const viewport={height:500,offsetTop:10,addEventListener(){}};
const rafQueue=[];
globalThis.requestAnimationFrame=callback=>{rafQueue.push(callback);return rafQueue.length};
globalThis.getComputedStyle=element=>element===dock?{display:'block'}:{};
globalThis.document=document;
globalThis.window={innerHeight:800,visualViewport:viewport,matchMedia:()=>({matches:true}),addEventListener(){}};

try{
  syncMobileKeyboardUi();
  assert.equal(bodyClasses.has('keyboard-open'),true,'editable focus plus a reduced visual viewport marks the keyboard as open');
  assert.equal(values.get('--ritm-visual-viewport-height'),'500px');
  assert.equal(values.get('--ritm-visual-viewport-top'),'10px');
  assert.equal(values.get('--ritm-modal-max-height'),'484px');
  assert.equal(values.get('--ritm-task-modal-max-height'),'484px');
  assert.equal(values.get('--ritm-day-panel-height'),'332px','the day panel accounts for the visible viewport and mobile dock');
  while(rafQueue.length)rafQueue.shift()();
  assert.deepEqual(container.scrollCalls,[{top:48,behavior:'smooth'}],'the focused field is scrolled above the keyboard-obscured modal edge');

  document.activeElement=button;
  syncMobileKeyboardUi();
  assert.equal(bodyClasses.has('keyboard-open'),false,'non-editable focus closes keyboard layout mode');
  for(const name of ['--ritm-visual-viewport-height','--ritm-visual-viewport-top','--ritm-modal-max-height','--ritm-task-modal-max-height'])assert.equal(values.has(name),false,name+' is removed when the keyboard closes');
}finally{
  for(const [name,value] of Object.entries(original)){
    if(value===undefined)delete globalThis[name];
    else globalThis[name]=value;
  }
}
console.log('mobile keyboard viewport scheduler and focused-field visibility assertions passed');
