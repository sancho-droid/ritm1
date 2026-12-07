import assert from 'node:assert/strict';
import { safeDateSortKey, formatSafeDate, safeHabitDates, safeMoneyAmount, safeGoalAmount, formatMoneyAmount } from './js/screens/secondary-screens.js';

assert.equal(safeDateSortKey('2026-12-07'), '2026-12-07');
assert.equal(safeDateSortKey('2026-02-31'), '');
assert.equal(safeDateSortKey('2026-12-07T10:30:00'), '2026-12-07T10:30:00');
assert.equal(safeDateSortKey('2026-12-07Tbroken'), '');
assert.equal(safeDateSortKey(undefined), '');
assert.equal(safeDateSortKey({}), '');

assert.equal(formatSafeDate('2026-12-07'), '7 дек.');
assert.equal(formatSafeDate(undefined), 'Дата не указана');
assert.equal(formatSafeDate('not-a-date'), 'Дата не указана');
assert.equal(formatSafeDate('2026-02-31'), 'Дата не указана');
assert.equal(formatSafeDate(''), 'Дата не указана');

assert.equal(safeHabitDates(['2026-12-07', null, 42]), null,'malformed habit history is not filtered into a writable replacement');
assert.deepEqual(safeHabitDates(undefined), []);
assert.equal(safeHabitDates('2026-12-07'), null);
assert.equal(safeMoneyAmount(125),125);
assert.equal(safeMoneyAmount('125'),125,'legacy numeric strings remain supported');
assert.equal(safeMoneyAmount(''),null);
assert.equal(safeMoneyAmount(null),null);
assert.equal(safeMoneyAmount(true),null);
assert.equal(safeMoneyAmount(-5),null);
assert.equal(safeMoneyAmount('not-a-number'),null);
assert.equal(safeGoalAmount(250),250);
assert.equal(safeGoalAmount('250'),250,'legacy numeric goal amounts remain supported');
assert.equal(safeGoalAmount(''),null);
assert.equal(safeGoalAmount(null),null);
assert.equal(safeGoalAmount(true),null);
assert.equal(safeGoalAmount(-5),null);
assert.equal(safeGoalAmount('not-a-number'),null);
assert.equal(safeGoalAmount('1e309'),null);
assert.equal(formatMoneyAmount({kind:'in',amount:125}),'+125 ₽');
assert.equal(formatMoneyAmount({kind:'out',amount:125}),'−125 ₽');
assert.equal(formatMoneyAmount({kind:'unknown',amount:125}),'Тип операции недоступен');
assert.equal(formatMoneyAmount({kind:'in',amount:null}),'Сумма недоступна');


console.log('secondary screen legacy-data guards passed');
