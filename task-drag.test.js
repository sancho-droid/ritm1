import assert from 'node:assert/strict';
import * as TimeEngine from './time-engine.js';
import { dragRulerMinuteAtPosition, findDragInsertionIndex, indexDragItems, resolveTaskDragDrop, snapDragMinute } from './js/tasks/task-drag.js';

assert.equal(snapDragMinute(0), 0);
assert.equal(snapDragMinute(2), 0);
assert.equal(snapDragMinute(3), 5);
assert.equal(snapDragMinute(62), 60);
assert.equal(snapDragMinute(63), 65);
assert.equal(snapDragMinute(1439), 1435);
assert.equal(snapDragMinute(-30), 0);
assert.equal(snapDragMinute(Number.NaN), null);

assert.deepEqual(resolveTaskDragDrop(null), { type: 'none' });
assert.deepEqual(resolveTaskDragDrop({ started: false, moved: true, previewTime: '10:00' }), { type: 'none' });
assert.deepEqual(resolveTaskDragDrop({ started: true, moved: false, previewTime: '10:00' }), { type: 'none' });
assert.deepEqual(resolveTaskDragDrop({ started: true, moved: true, dropToUnscheduled: true, previewTime: '10:00' }), { type: 'unscheduled' });
assert.deepEqual(resolveTaskDragDrop({ started: true, moved: true, previewTime: '10:15', reorder: true }), { type: 'time', time: '10:15' });
assert.deepEqual(resolveTaskDragDrop({ started: true, moved: true, reorder: true }), { type: 'reorder' });
assert.deepEqual(resolveTaskDragDrop({ started: true, moved: true }), { type: 'cancel' });

console.log('task drag: 5-minute snapping, bounds, invalid values and drop precedence passed');

// Exercise the controller's real document-level pointer-up/cancel wiring.
const listeners = new Map();
const fakeDocument = {
  addEventListener(type, handler) { listeners.set(type, handler); },
  querySelector() { return null; },
};
const fakeWindow = {
  clearTimeout() {},
  requestAnimationFrame(callback) { callback(); return 1; },
  scrollBy() {},
  getComputedStyle() { return { transform: 'none' }; },
};
const actions = [];
const controller = (await import('./js/tasks/task-drag.js')).createTaskDragController({
  document: fakeDocument,
  window: fakeWindow,
  TimeEngine: { timeScaleMinuteAtPosition: () => null, formatClock: () => '00:00' },
  onDropToUnscheduled: task => actions.push(['unscheduled', task.id]),
  onDropToTime: (task, time) => actions.push(['time', task.id, time]),
  onReorder: list => actions.push(['reorder', list.id]),
  onCancel: list => actions.push(['cancel', list.id]),
});
const source = { classList: { remove() {} }, closest(selector) { return selector === '.unscheduled-list' ? null : null; } };
const timedTask = { id: 'timed-1' };
controller.setTouchDragState({ pointerId: 7, started: true, moved: true, dropToUnscheduled: true, source, task: timedTask });
listeners.get('pointerup')({ pointerId: 7, clientX: 20, clientY: 20 });
assert.deepEqual(actions.pop(), ['unscheduled', 'timed-1']);
assert.equal(controller.getTouchDragState(), null, 'pointer-up always releases the active drag state');

controller.setTouchDragState({ pointerId: 10, started: true, moved: true, reorder: true, previewTime: '12:35', source, task: { id: 'timed-2' } });
listeners.get('pointerup')({ pointerId: 10, clientX: 20, clientY: 20 });
assert.deepEqual(actions.pop(), ['time', 'timed-2', '12:35']);

const list = { id: 'free-list' };
const freeSource = { classList: { remove() {} }, closest(selector) { return selector === '.unscheduled-list' ? list : null; } };
controller.setTouchDragState({ pointerId: 8, started: true, moved: true, reorder: true, source: freeSource, task: { id: 'free-1' } });
listeners.get('pointerup')({ pointerId: 8, clientX: 20, clientY: 20 });
assert.deepEqual(actions.pop(), ['reorder', 'free-list']);

controller.setTouchDragState({ pointerId: 9, started: true, moved: true, reorder: false, source: freeSource, task: { id: 'free-2' } });
listeners.get('pointercancel')({ pointerId: 9 });
assert.deepEqual(actions.pop(), ['cancel', 'free-list']);
assert.equal(controller.getTouchDragState(), null, 'pointer-cancel releases the active drag state');

console.log('task drag controller: pointer-up, reorder and cancellation callbacks passed');


for (let y=100;y<=1100;y+=37){
  const anchors=[{minute:0,y:100},{minute:1439,y:1100}];
  const expected=TimeEngine.timeScaleMinuteAtPosition(anchors,y);
  assert.equal(dragRulerMinuteAtPosition(100,1100,y),expected,'direct drag interpolation matches the previous generic time-scale inverse');
}
assert.equal(dragRulerMinuteAtPosition(100,1100,100),0);
assert.equal(dragRulerMinuteAtPosition(100,1100,1100),1439);
assert.equal(dragRulerMinuteAtPosition(100,1100,99),0,'dragging above the first card clamps to 00:00');
assert.equal(dragRulerMinuteAtPosition(100,1100,1101),1439,'dragging below the last card clamps to 23:59');
assert.equal(dragRulerMinuteAtPosition(100,100,100),null);
assert.equal(dragRulerMinuteAtPosition(Number.NaN,1100,100),null);
console.log('task drag: clamped card-edge ruler interpolation assertions passed');


const measuredRects=[];
const insertionItems=[{top:0,bottom:10},{top:10,bottom:20},{top:20,bottom:30},{top:30,bottom:40}];
assert.equal(findDragInsertionIndex(insertionItems,15,item=>{measuredRects.push(item);return item;}),2,
  'drag insertion preserves the original strict midpoint comparison');
assert.deepEqual(measuredRects,insertionItems.slice(0,3),
  'each visited row is measured exactly once and rows after the insertion point are not measured');
const allMeasured=[];
assert.equal(findDragInsertionIndex(insertionItems,100,item=>{allMeasured.push(item);return item;}),-1);
assert.equal(allMeasured.length,insertionItems.length,'all rows are measured once when insertion is after the final row');
console.log('task drag: insertion geometry is measured once per visited row');


const sourceRow={},rowA={},rowB={},rowC={};
const indexedRows=indexDragItems([rowA,sourceRow,rowB,rowC],sourceRow);
assert.deepEqual(indexedRows.items,[rowA,rowB,rowC]);
assert.equal(indexedRows.sourceIndex,1);
assert.equal(indexedRows.originalIndexByItem.get(rowC),3);
assert.equal(indexedRows.originalIndexByItem.get(sourceRow),1);
console.log('task drag: original row indices are pre-indexed once');
