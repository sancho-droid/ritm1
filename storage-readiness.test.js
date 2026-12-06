import assert from 'node:assert/strict';
import { createStorageReadinessGate } from './js/storage/readiness-gate.js';

function element() {
  const attributes = new Set();
  return {
    inert: false,
    setAttribute(name) { attributes.add(name); },
    removeAttribute(name) { attributes.delete(name); },
    hasAttribute(name) { return attributes.has(name); },
  };
}

const app = element();
const dock = element();
const gate = createStorageReadinessGate([app, dock]);

assert.equal(gate.isReady(), false);
assert.equal(app.inert, true);
assert.equal(dock.inert, true);
assert.equal(app.hasAttribute('aria-busy'), true);
assert.equal(dock.hasAttribute('aria-busy'), true);

gate.release();
assert.equal(gate.isReady(), true);
assert.equal(app.inert, false);
assert.equal(dock.inert, false);
assert.equal(app.hasAttribute('aria-busy'), false);
assert.equal(dock.hasAttribute('aria-busy'), false);

gate.release();
assert.equal(gate.isReady(), true, 'releasing the gate is idempotent');
console.log('storage readiness gate: all assertions passed');
