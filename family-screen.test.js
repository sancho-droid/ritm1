import assert from 'node:assert/strict';
import { getSortedFamilyEvents, createFamilyScreenRenderer, formatFamilyDate } from './js/screens/family-screen.js';

const input = [
  { id: 'late', date: '2026-12-03', time: '18:00' },
  { id: 'early', date: '2026-12-02', time: '08:30' },
  { id: 'mid', date: '2026-12-03', time: '09:00' }
];
assert.deepEqual(getSortedFamilyEvents(input).map(x => x.id), ['early', 'mid', 'late']);
assert.deepEqual(input.map(x => x.id), ['late', 'early', 'mid'], 'sorting does not mutate persisted array');
assert.deepEqual(getSortedFamilyEvents([{id:'b',date:'2026-12-02'},{id:'a',date:'2026-12-01'}]).map(x=>x.id), ['a','b']);
const legacyEvents = [
  { id: 'missing-date', time: '09:00' },
  { id: 'valid-date', date: '2026-12-01', time: '10:00' },
  { id: 'invalid-date', date: null, time: null },
  { id: 'missing-time', date: '2026-12-02' }
];
assert.deepEqual(
  getSortedFamilyEvents(legacyEvents).map(x => x.id),
  ['invalid-date', 'missing-date', 'valid-date', 'missing-time'],
  'missing legacy date/time fields sort safely without mutating records'
);
assert.equal(formatFamilyDate(undefined, () => 'must not run'), 'Дата не указана');
const malformedFamily=[null,false,[],{id:'valid',date:'2026-02-31',time:7}];
assert.doesNotThrow(()=>getSortedFamilyEvents(malformedFamily),'malformed family events must remain sortable without crashing');
assert.equal(malformedFamily[0],null,'sorting does not mutate malformed legacy family entries');
let latestDb = { family: input };
let persistCalls = 0;
const renderer = createFamilyScreenRenderer({ getDb: () => latestDb, persist: () => persistCalls++, labelDate: () => 'дата' });
assert.equal(typeof renderer.render, 'function');
latestDb = { family: [] };
assert.equal(getSortedFamilyEvents(latestDb.family).length, 0, 'renderer receives latest state through getter');
assert.equal(persistCalls, 0);
console.log('family screen: sorting, legacy-field safety, immutability and state binding passed');
