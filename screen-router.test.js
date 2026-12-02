import assert from 'node:assert/strict';
import { createScreenRouter } from './js/screens/screen-router.js';
class FakeElement {
  constructor(dataset={}){
    this.dataset=dataset;this.textContent='';this.style={display:''};this.className='';
    const classes=new Set();
    this.classList={
      add:(...names)=>names.forEach(name=>classes.add(name)),
      toggle:(name,force)=>{if(force)classes.add(name);else classes.delete(name)},
      contains:name=>classes.has(name),
    };
  }
}
const views=new Map(['day','family','lists','diary','habits','child'].map(name=>['#'+name+'View',new FakeElement()]));
const nav=['day','family','lists','diary','habits','child'].map(name=>new FakeElement({tab:name}));
const dock=['day','family','lists','diary','habits','child'].map(name=>new FakeElement({tab:name}));
const roots=new Map([
  ...views,
  ['#familyCount',new FakeElement()],['#focusPct',new FakeElement()],
  ['#addBtn',new FakeElement()],['#quickFab',new FakeElement()],
]);
const document={querySelectorAll:selector=>selector==='.tab'?nav:selector==='#mobileDock button'?dock:[]};
let tab='day',selected=new Date(2026,11,2),savedDates=[],rendered=[];
const db={family:[
  {id:'a',state:'active',date:'2026-12-02',personalDone:true},
  {id:'b',state:'active',date:'2026-12-02',personalDone:false},
  {id:'c',state:'background',date:'2026-12-02'},
]};
const router=createScreenRouter({
  $:selector=>roots.get(selector),document,getDb:()=>db,getTab:()=>tab,setTabState:value=>{tab=value},
  getSelected:()=>selected,key:()=> '2026-12-02',tasksForDate:()=>[{done:true},{done:false}],
  saveCalendarView:dateKey=>savedDates.push(dateKey),
  renderers:Object.fromEntries(['day','family','lists','diary','habits','child'].map(name=>[name,()=>rendered.push(name)])),
});
router.render();
assert.deepEqual(rendered,['day']);
assert.deepEqual(savedDates,['2026-12-02']);
assert.equal(roots.get('#familyCount').textContent,' · 3');
assert.equal(roots.get('#focusPct').textContent,'');

router.setTab('family');
assert.equal(tab,'family');
assert.equal(views.get('#familyView').classList.contains('hidden'),false);
assert.equal(views.get('#dayView').classList.contains('hidden'),true);
assert.equal(nav.find(button=>button.dataset.tab==='family').classList.contains('active'),true);
assert.equal(dock.find(button=>button.dataset.tab==='family').classList.contains('active'),true);
assert.equal(roots.get('#addBtn').classList.contains('hidden'),true);
assert.equal(roots.get('#quickFab').style.display,'grid');
assert.equal(roots.get('#focusPct').textContent,'50%','completion summary includes active personal family events only');
assert.equal(rendered.at(-1),'family');

for(const name of ['lists','diary','habits','child'])router.setTab(name);
assert.deepEqual(rendered,['day','family','lists','diary','habits','child']);
router.setTab('day');
assert.equal(roots.get('#focusPct').textContent,'50%','day view retains its own progress renderer value');
assert.equal(rendered.at(-1),'day');
assert.equal(savedDates.length,7,'each render persists the selected calendar date');
console.log('screen router: six tabs, active navigation, add controls, completion summary and renderer dispatch passed');
