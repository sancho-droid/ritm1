import assert from 'node:assert/strict';
import { normalizeState, validState } from './js/storage/state-normalizer.js';

const validFixture={tasks:[],family:[],lists:[]};
assert.equal(validState(null),false,'null is not a valid persisted state');
assert.equal(validState(validFixture),true,'empty required collections define a valid state');
assert.equal(validState({tasks:[],family:[]}),false,'missing required collections are rejected');
assert.equal(validState({...validFixture,tasks:[null]}),false,'null task records are rejected');
assert.equal(validState({...validFixture,tasks:['task']}),false,'primitive task records are rejected');
assert.equal(validState({...validFixture,family:[null,false,[]]}),true,'malformed family events do not invalidate the persisted state');
assert.equal(validState({...validFixture,lists:[{name:'List'}]}),true,'legacy lists without an items collection do not block startup');
assert.equal(validState({...validFixture,lists:[null,false,{name:'List',items:[null,false,'legacy']},{name:'Broken items',items:'legacy'}]}),true,'malformed list records and items do not invalidate the persisted state');
assert.equal(validState({...validFixture,lists:[{name:'List',items:[{id:'item-1'}]}]}),true,'well-formed list records are accepted');
assert.equal(validState({...validFixture,occurrences:[]}),false,'occurrence map must be a record');
assert.equal(validState({...validFixture,occurrences:{'task-1@2026-12-03':'bad'}}),false,'occurrence entries must be records');
assert.equal(validState({...validFixture,categoryColors:'blue'}),false,'category colors must be a record');
assert.equal(validState({...validFixture,categories:[null]}),false,'categories must contain strings');
assert.equal(validState({...validFixture,diary:[false]}),true,'malformed optional legacy records do not invalidate the entire saved state');
for(const key of ['shelf','diary','habits','childTasks','childMoney'])assert.equal(validState({...validFixture,[key]:[null,false,'legacy']}),true,`${key} retains malformed legacy entries without blocking boot`);

const source={
  tasks:[{id:'task-1',name:'Existing task',date:'2026-12-02',category:'Новая категория'}],
  family:[],lists:[],
  occurrences:{'task-1@2026-12-03':{skipped:true}},
  customField:{keep:true},
  categoryColors:{'Личное':'#123456'}
};
const normalized=normalizeState(source);
assert.equal(normalized.tasks,source.tasks,'normalization preserves task collection identity as before');
assert.equal(normalized.tasks[0].scheduleMode,'fixed','missing schedule mode receives the existing default');
assert.ok(normalized.categories.includes('Новая категория'),'existing task categories are retained');
assert.equal(normalized.categoryColors['Личное'],'#123456','custom category colors are retained');
assert.ok(normalized.categoryColors['Новая категория'],'missing category colors receive a palette color');
assert.equal(normalized.occurrences,source.occurrences,'occurrence records are preserved');
assert.deepEqual(normalized.customField,{keep:true},'unknown persisted fields survive normalization');
for(const key of ['shelf','diary','habits','childTasks','childMoney'])assert.deepEqual(normalized[key],[],`${key} receives an empty default only when absent`);
assert.equal(normalized.childGoal,null,'missing child goal defaults to null');
const legacyOptional={...validFixture,family:[null,false],lists:[null,false,{name:'List',items:[null,false]},{name:'Broken items',items:'legacy'}],diary:[null,{date:'broken'}],habits:['legacy'],childTasks:[null],childMoney:[false]};
const normalizedLegacy=normalizeState(legacyOptional);
for(const key of ['family','lists','diary','habits','childTasks','childMoney'])assert.equal(normalizedLegacy[key],legacyOptional[key],`${key} keeps the original collection and malformed records untouched`);
console.log('state normalizer: persisted shape, optional defaults and custom fields assertions passed');
