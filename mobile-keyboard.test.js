import assert from 'node:assert/strict';
import { createFrameCoalescer } from './js/ui/mobile-keyboard.js';

const frames = [];
let calls = 0;
const schedule = createFrameCoalescer(callback => { frames.push(callback); return frames.length; }, () => { calls++; });
schedule();
schedule();
schedule();
assert.equal(frames.length, 1, 'multiple viewport events before a frame schedule only one synchronization');
frames.shift()();
assert.equal(calls, 1, 'the coalesced synchronization runs once');
schedule();
assert.equal(frames.length, 1, 'a later event can schedule the next frame');
frames.shift()();
assert.equal(calls, 2, 'the scheduler resets after each completed frame');
console.log('mobile keyboard viewport scheduler: assertions passed');
