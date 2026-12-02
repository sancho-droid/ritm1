import assert from 'node:assert/strict';
import { createTaskTimeHelpers } from './js/tasks/task-time.js';
const engine={
  parseClock:value=>value==='09:30'?570:null,
  durationOf:task=>Number(task?.duration)>0?Number(task.duration):1,
};
const {minutesToClock,formatDuration,taskStartMinutes,taskDurationMinutes}=createTaskTimeHelpers(engine);
assert.equal(minutesToClock(0),'00:00');
assert.equal(minutesToClock(90),'01:30');
assert.equal(minutesToClock(1440),'00:00');
assert.equal(minutesToClock(1500),'01:00');
assert.equal(minutesToClock(-1),'23:59');
assert.equal(formatDuration(0),'00:00');
assert.equal(formatDuration(-5),'00:00');
assert.equal(formatDuration(90),'01:30');
assert.equal(formatDuration(1500),'25:00');
assert.equal(taskStartMinutes({time:'09:30'}),570);
assert.equal(taskStartMinutes({time:'bad'}),null);
assert.equal(taskDurationMinutes({duration:45}),45);
assert.equal(taskDurationMinutes({duration:0}),1);
assert.equal(taskStartMinutes(null),null);
assert.equal(taskDurationMinutes(null),1);
console.log('task time helpers: day wrapping, duration formatting and time-engine delegation passed');
