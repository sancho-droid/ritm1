import assert from 'node:assert/strict';
import { createTaskVisuals } from './js/ui/task-visuals.js';

let db = { categories: ['Личное', 'Работа', 'Здоровье'], categoryColors: {} };
const visuals = createTaskVisuals({ getDb: () => db });

const element = {
  innerHTML: '<old/>',
  cleared: false,
  replaceChildren() { this.cleared = true; this.innerHTML = ''; },
};
visuals.renderTaskIcon(element, '💼');
assert.match(element.innerHTML, /^<svg viewBox="0 0 24 24" aria-hidden="true">/);
assert.match(element.innerHTML, /<rect x="3" y="7" width="18" height="14"/);
visuals.renderTaskIcon(element, 'неизвестная иконка');
assert.match(element.innerHTML, /<rect x="4" y="4" width="16" height="16"/);
visuals.renderTaskIcon(element, '');
assert.equal(element.cleared, true);
assert.equal(element.innerHTML, '');

assert.equal(visuals.categoryColor('Личное'), '#8b7cf6');
assert.equal(visuals.categoryColor('Работа'), '#42b98b');
assert.equal(visuals.categoryColor('Новая категория'), '#8b7cf6');
assert.equal(visuals.categoryColor('Работа'), '#42b98b');
assert.deepEqual(db.categoryColors, {
  'Личное': '#8b7cf6', 'Работа': '#42b98b', 'Новая категория': '#8b7cf6'
});

// The renderer must read the latest database reference, not a stale startup object.
db = { categories: ['Дом'], categoryColors: { 'Дом': '#123456' } };
assert.equal(visuals.categoryColor('Дом'), '#123456');
console.log('task visuals: known/fallback/empty icons and stable category color assignment passed');
