import assert from 'node:assert/strict';
import { createQuickAddPreviewRenderer } from './js/screens/quick-add-preview.js';
class FakeElement {
  constructor(tag='div'){
    this.tagName=tag;this.children=[];this.textContent='';this.className='';this.attributes={};this.parent=null;
    const classes=new Set();
    this.classList={add:(...names)=>names.forEach(name=>classes.add(name)),remove:(...names)=>names.forEach(name=>classes.delete(name)),toggle:(name,force)=>{if(force)classes.add(name);else classes.delete(name)},contains:name=>classes.has(name)};
  }
  append(...nodes){nodes.forEach(node=>{node.parent=this;this.children.push(node)})}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  setAttribute(name,value){this.attributes[name]=value}
}
const preview=new FakeElement('div'),input={value:''};
let choice='time',gap={start:'13:00',duration:90},parseCalls=[];
const parsed={name:'Позаниматься',date:'2026-12-03',time:'',duration:0,repeat:{type:'weekly',weekdays:[1,2,3,4,5]}};
const ambiguous={...parsed,ambiguity:{time:'10:30',date:'2026-12-04'}};
let currentParsed=null;
const render=createQuickAddPreviewRenderer({
  $:selector=>selector==='#quickAddPreview'?preview:input,
  document:{createElement:tag=>new FakeElement(tag)},
  parseQuickTask:(text,date)=>{parseCalls.push({text,date,choice});return currentParsed},
  getQuickAddDate:()=>new Date(2026,11,3),getSelected:()=>new Date(2026,11,2),getQuickAddGap:()=>gap,
  getQuickParseChoice:()=>choice,setQuickParseChoice:value=>{choice=value},
  formatDuration:minutes=>`${minutes} мин`,labelDate:date=>`Дата ${date.toISOString().slice(0,10)}`,dateObj:value=>new Date(value+'T00:00:00'),
});
render();
assert.equal(preview.children[0].textContent,'В расписание: 13:00 · 90 мин');
assert.equal(preview.classList.contains('has-choices'),false);

currentParsed=parsed;
input.value='Позаниматься по будням';
render();
assert.equal(preview.children[0].textContent,'Позаниматься');
assert.deepEqual(preview.children[1].children.map(chip=>chip.textContent),['Дата 2026-12-03','13:00','Длительность 90 мин','По будням']);
assert.equal(preview.classList.contains('has-choices'),false);

gap=null;
currentParsed=ambiguous;
render();
assert.equal(preview.classList.contains('has-choices'),true);
const choices=preview.children[2];
assert.equal(choices.className,'quick-parse-choices');
assert.equal(choices.children[0].textContent,'10:30 · время');
assert.equal(choices.children[0].className,'quick-parse-choice active');
assert.ok(choices.children[1].textContent.endsWith(' · дата'));
assert.equal(choices.children[1].className,'quick-parse-choice');
choices.children[1].onclick();
assert.equal(choice,'date');
assert.equal(preview.children[2].children[1].className,'quick-parse-choice active');
assert.equal(parseCalls.at(-1).choice,'date','selecting date reparses using the new ambiguity choice');
preview.children[2].children[0].onclick();
assert.equal(choice,'time');
assert.equal(parseCalls.at(-1).choice,'time');

currentParsed=null;
input.value='';
gap=null;
render();
assert.equal(preview.children[0].textContent,'Напиши название задачи');
console.log('quick-add preview: empty state, gap defaults, metadata chips and ambiguity choices passed');
