import assert from 'node:assert/strict';
import { createTaskActionMenu } from './js/tasks/task-action-menu.js';

class FakeElement {
  constructor(tag='div') { this.tagName=tag; this.children=[]; this.className=''; this.textContent=''; this.listeners={}; this.parent=null; }
  append(child) { child.parent=this; this.children.push(child); }
  querySelector(selector) { return selector==='.task-action-menu' ? this.children.find(x=>x.className==='task-action-menu')||null : null; }
  remove() { if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this); this.parent=null; }
  contains(target) { for(let node=target;node;node=node.parent)if(node===this)return true; return false; }
}
const documentListeners=new Map();
const document={
  createElement:tag=>new FakeElement(tag),
  addEventListener:(name,fn)=>documentListeners.set(name,fn),
  removeEventListener:(name,fn)=>{if(documentListeners.get(name)===fn)documentListeners.delete(name)},
};
const timers=[];
const calls=[];
const menuFactory=createTaskActionMenu({
  document,setTimeout:fn=>timers.push(fn),
  openTask:(...args)=>calls.push(['edit',...args]),
  openMove:task=>calls.push(['move',task]),
  askDelete:task=>calls.push(['delete',task]),
});
const task={id:'base',seriesId:'series',occurrenceDate:'2026-12-03',name:'Проверка'};
const container=new FakeElement();
const menu=menuFactory(task,container);
assert.equal(container.children[0],menu);
assert.deepEqual(menu.children.map(x=>x.textContent),['Редактировать','Перенести','Удалить']);
timers.shift()();
assert.equal(documentListeners.has('pointerdown'),true,'outside-click listener is installed');
menu.children[0].onclick();
assert.deepEqual(calls.shift(),['edit','series','2026-12-03']);
assert.equal(container.children.length,0,'selection closes the menu');
assert.equal(documentListeners.has('pointerdown'),false,'selection releases the document listener');

const second=menuFactory(task,container);
timers.shift()();
second.children[1].onclick();
assert.deepEqual(calls.shift(),['move',task]);
assert.equal(documentListeners.has('pointerdown'),false);

const third=menuFactory(task,container);
timers.shift()();
third.children[2].onclick();
assert.deepEqual(calls.shift(),['delete',task]);
assert.equal(documentListeners.has('pointerdown'),false);

const fourth=menuFactory(task,container);
timers.shift()();
const outside=new FakeElement();
documentListeners.get('pointerdown')({target:outside});
assert.equal(container.children.length,0,'outside pointer closes the menu');
assert.equal(documentListeners.has('pointerdown'),false,'outside close releases the document listener');

const fifth=menuFactory(task,container);
const sixth=menuFactory(task,container);
assert.equal(container.children.length,1,'opening a menu replaces the previous menu');
assert.equal(container.children[0],sixth);
console.log('task action menu: actions, recurring occurrence identity, replacement and listener cleanup passed');
