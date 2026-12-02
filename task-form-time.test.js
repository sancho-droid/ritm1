import assert from 'node:assert/strict';
import * as TimeEngine from './time-engine.js';
import { parseClockInput } from './js/ui/time-input.js';
import { createTaskTimeHelpers } from './js/tasks/task-time.js';
import { createTaskFormTimeController } from './js/ui/task-form-time.js';
class FakeElement {
  constructor(value=''){
    this.value=value;this.dataset={};this.focusCount=0;this.listeners={};
    const classes=new Set();
    this.classList={toggle:(name,force)=>{if(force)classes.add(name);else classes.delete(name)},contains:name=>classes.has(name)};
  }
  addEventListener(name,fn){this.listeners[name]=fn}
  focus(){this.focusCount++}
}
const fields={
  '#taskDurationPicker':new FakeElement('35 минут'),
  '#taskTime':new FakeElement('09:00'),
  '#taskEndTime':new FakeElement(''),
  '#durationCustomWrap':new FakeElement(),
  '#durationCustomBtn':new FakeElement(),
  '#durationField .duration-presets':new FakeElement(),
};
const presets=[15,30,45,60,120].map(value=>{const button=new FakeElement();button.dataset.durationMin=String(value);return button});
const document={querySelectorAll:selector=>selector==='#durationField [data-duration-min]'?presets:[]};
const {minutesToClock}=createTaskTimeHelpers(TimeEngine);
const controller=createTaskFormTimeController({
  $:selector=>fields[selector],document,TimeEngine,parseClockInput,minutesToClock,
});
controller.bindDurationPresetControls();
assert.equal(controller.readDuration(),35);
let input=new FakeElement('4 часа 30 минут');
assert.equal(controller.formatDurationInput(input),true);
assert.equal(input.value,'04:30');
input=new FakeElement('непонятно');
assert.equal(controller.formatDurationInput(input),false);
input=new FakeElement('');
assert.equal(controller.formatDurationInput(input),true);

fields['#taskTime'].value='23:30';
fields['#taskEndTime'].value='00:30';
fields['#taskDurationPicker'].value='';
controller.updateTaskTiming('end');
assert.equal(fields['#taskDurationPicker'].value,'01:00','end before start means an overnight duration');
assert.equal(presets.find(button=>button.dataset.durationMin==='60').classList.contains('active'),true);

fields['#taskTime'].value='09:00';
fields['#taskEndTime'].value='';
fields['#taskDurationPicker'].value='01:00';
controller.updateTaskTiming('start');
assert.equal(fields['#taskEndTime'].value,'10:00');

fields['#taskTime'].value='09:00';
fields['#taskEndTime'].value='10:15';
fields['#taskDurationPicker'].value='';
controller.updateTaskTiming('start');
assert.equal(fields['#taskDurationPicker'].value,'01:15');

fields['#taskTime'].value='14:00';
fields['#taskDurationPicker'].value='01:30';
controller.updateTaskTiming('duration');
assert.equal(fields['#taskEndTime'].value,'15:30');
assert.equal(controller.getDurationCustomOpen(),true,'custom duration opens the manual field');
assert.equal(fields['#durationCustomWrap'].classList.contains('hidden'),false);

presets.find(button=>button.dataset.durationMin==='45').listeners.click();
assert.equal(fields['#taskDurationPicker'].value,'00:45');
assert.equal(fields['#taskEndTime'].value,'14:45');
assert.equal(controller.getDurationCustomOpen(),false,'selecting a preset closes the custom field');
assert.equal(presets.find(button=>button.dataset.durationMin==='45').classList.contains('active'),true);
assert.equal(fields['#durationCustomWrap'].classList.contains('hidden'),true);

let prevented=0,stopped=0;
fields['#durationField .duration-presets'].listeners.click({
  target:{closest:selector=>selector==='#durationCustomBtn'?fields['#durationCustomBtn']:null},
  preventDefault(){prevented++},stopPropagation(){stopped++},
});
assert.equal(controller.getDurationCustomOpen(),true);
assert.equal(fields['#durationCustomBtn'].classList.contains('active'),true);
assert.equal(fields['#taskDurationPicker'].focusCount,1);
assert.equal(prevented,1);
assert.equal(stopped,1);

controller.setDurationCustomOpen(false);
controller.syncDurationPreset();
assert.equal(fields['#durationCustomWrap'].classList.contains('hidden'),true);
fields['#taskDurationPicker'].value='invalid';
assert.equal(controller.readDuration(),0);
fields['#taskEndTime'].value='15:00';
controller.updateTaskTiming('duration');
assert.equal(fields['#taskEndTime'].value,'');
console.log('task form time: duration parsing, overnight synchronization, presets and manual input visibility passed');
