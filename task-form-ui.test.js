import assert from 'node:assert/strict';
import { createTaskFormUi } from './js/ui/task-form-ui.js';

function classList() {
  const values = new Set();
  return {
    values,
    toggle(name, force) { if (force) values.add(name); else values.delete(name); },
    contains(name) { return values.has(name); },
  };
}
const select = {
  options: [],
  _value: '',
  replaceChildren() { this.options = []; this._value = ''; },
  append(option) { this.options.push(option); if (!this._value) this._value = option.value; },
  set value(value) { this._value = value; },
  get value() { return this._value; },
};
const repeat = { value: 'none' };
const weekdays = { classList: classList() };
const interval = { classList: classList() };
const repeatEnd = { classList: classList() };
const scheduleMode = { value: 'flexible' };
const buttons = [
  { dataset: { taskMode: 'fixed' }, classList: classList(), setAttribute(name, value) { this[name] = value; } },
  { dataset: { taskMode: 'flexible' }, classList: classList(), setAttribute(name, value) { this[name] = value; } },
];
const elements = {
  '#taskCategory': select, '#taskRepeat': repeat,
  '#repeatWeekdays': weekdays, '#repeatInterval': interval, '#repeatEndWrap': repeatEnd,
  '#taskScheduleMode': scheduleMode,
};
const $ = selector => elements[selector] || null;
const document = {
  createElement(tag) { assert.equal(tag, 'option'); return { value: '', textContent: '' }; },
  querySelectorAll(selector) { assert.equal(selector, '[data-task-mode]'); return buttons; },
};
let categories = ['Личное', 'Работа', 'Здоровье'];
const ui = createTaskFormUi({ $, document, getCategories: () => categories });

ui.renderCategoryOptions('Работа');
assert.deepEqual(select.options.map(option => option.value), categories);
assert.equal(select.value, 'Работа');
ui.renderCategoryOptions('Удалённая категория');
assert.equal(select.value, 'Личное');
categories = [];
ui.renderCategoryOptions('Личное');
assert.equal(select.options.length, 0);
assert.equal(select.value, '');

repeat.value = 'weekly';
ui.updateRepeatFields();
assert.equal(weekdays.classList.contains('hidden'), false);
assert.equal(interval.classList.contains('hidden'), true);
assert.equal(repeatEnd.classList.contains('hidden'), false);
repeat.value = 'interval';
ui.updateRepeatFields();
assert.equal(weekdays.classList.contains('hidden'), true);
assert.equal(interval.classList.contains('hidden'), false);
repeat.value = 'none';
ui.updateRepeatFields();
assert.equal(repeatEnd.classList.contains('hidden'), true);

ui.syncTaskModeButtons();
assert.equal(buttons[0].classList.contains('active'), false);
assert.equal(buttons[1].classList.contains('active'), true);
assert.equal(buttons[1]['aria-pressed'], 'true');
scheduleMode.value = '';
ui.syncTaskModeButtons();
assert.equal(buttons[0].classList.contains('active'), true);
assert.equal(buttons[0]['aria-pressed'], 'true');
console.log('task form UI: category rendering, repeat visibility and schedule-mode state passed');
