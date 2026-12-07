import assert from 'node:assert/strict';
import { formatFamilyDate } from './js/screens/family-screen.js';

let calls = 0;
const labelDate = date => {
  calls++;
  assert.equal(Number.isFinite(date.getTime()), true);
  return 'valid date';
};
assert.equal(formatFamilyDate('2026-12-07', labelDate), 'valid date');
assert.equal(formatFamilyDate(undefined, labelDate), 'Дата не указана');
assert.equal(formatFamilyDate('not-a-date', labelDate), 'Дата не указана');
assert.equal(formatFamilyDate('2026-02-31', labelDate), 'Дата не указана');
assert.equal(calls, 1, 'invalid legacy dates must not reach the date formatter');

console.log('family screen legacy-date guard passed');
