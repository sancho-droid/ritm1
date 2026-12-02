import assert from 'node:assert/strict';
import { parseClockInput, formatClockInput, maskClockDigits } from './js/ui/time-input.js';

assert.equal(parseClockInput('09:05'),545);
assert.equal(parseClockInput('9:05'),545);
assert.equal(parseClockInput('23:59'),1439);
assert.equal(parseClockInput('24:00'),NaN);
assert.equal(parseClockInput('12:60'),NaN);
assert.equal(parseClockInput('12.30'),NaN);
assert.equal(parseClockInput(''),null);
assert.equal(parseClockInput('99:59',true),5999);
assert.equal(parseClockInput('100:00',true),NaN);

const field=value=>({value});
let input=field('930');
assert.equal(formatClockInput(input),true);
assert.equal(input.value,'09:30');
input=field('1234');
assert.equal(formatClockInput(input),true);
assert.equal(input.value,'12:34');
input=field('9:05');
assert.equal(formatClockInput(input),true);
assert.equal(input.value,'09:05');
input=field('');
assert.equal(formatClockInput(input),true);
assert.equal(input.value,'');
input=field('2560');
assert.equal(formatClockInput(input),false);
input=field('9959');
assert.equal(formatClockInput(input,true),true);
assert.equal(input.value,'99:59');

input=field('1'); maskClockDigits(input); assert.equal(input.value,'1');
input=field('123'); maskClockDigits(input); assert.equal(input.value,'1:23');
input=field('1234'); maskClockDigits(input); assert.equal(input.value,'12:34');
input=field('12a:3b4'); maskClockDigits(input); assert.equal(input.value,'12:34');
console.log('time input: parsing, validation, normalization, extended hours and digit mask passed');
