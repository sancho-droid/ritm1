import assert from 'node:assert/strict';
import { safeDateSortKey, formatSafeDate, safeHabitDates } from './js/screens/secondary-screens.js';

assert.equal(safeDateSortKey('2026-12-07'), '2026-12-07');
assert.equal(safeDateSortKey(undefined), '');
assert.equal(safeDateSortKey({}), '');

assert.equal(formatSafeDate('2026-12-07'), '7 дек.');
assert.equal(formatSafeDate(undefined), 'Дата не указана');
assert.equal(formatSafeDate('not-a-date'), 'Дата не указана');
assert.equal(formatSafeDate(''), 'Дата не указана');

assert.deepEqual(safeHabitDates(['2026-12-07', null, 42]), ['2026-12-07']);
assert.deepEqual(safeHabitDates(undefined), []);
assert.deepEqual(safeHabitDates('2026-12-07'), []);

console.log('secondary screen legacy-data guards passed');
