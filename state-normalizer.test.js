import assert from 'node:assert/strict';
import { normalizeState, validState } from './js/storage/state-normalizer.js';

assert.equal(validState(null),false,'null is not a valid persisted state');
assert.equal(validState({tasks:[],family:[],lists:[]}),true,'required collections define a valid state');
assert.equal(validState({tasks:[],family:[]}),false,'missing required collections are rejected');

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
console.log('state normalizer: persisted shape, optional defaults and custom fields assertions passed');
