import assert from 'node:assert/strict';
import { createModalController } from './js/ui/modal-controller.js';

function makeButton(value, attribute) {
  return { dataset: { [attribute]: value }, onclick: null };
}
function makeModal(buttons = []) {
  return {
    classList: { values: new Set(), add(value) { this.values.add(value); }, remove(value) { this.values.delete(value); }, contains(value) { return this.values.has(value); } },
    buttons, onclick: null,
    querySelectorAll(selector) { return selector.includes('repeat-scope') ? this.buttons : this.buttons; },
  };
}

const repeat = makeModal([makeButton('1', 'repeatScope'), makeButton('2', 'repeatScope'), makeButton('3', 'repeatScope')]);
const remove = makeModal([makeButton('1', 'deleteScope'), makeButton('2', 'deleteScope'), makeButton('3', 'deleteScope')]);
const repeatCancel = { onclick: null };
const deleteCancel = { onclick: null };
const elements = { repeatScopeModal: repeat, repeatScopeCancel: repeatCancel, repeatDeleteScopeModal: remove, deleteScopeCancel: deleteCancel, ordinary: makeModal() };
const controller = createModalController({ getElement: id => elements[id] });

controller.showModal('ordinary');
assert.equal(elements.ordinary.classList.contains('show'), true);
controller.closeModal('ordinary');
assert.equal(elements.ordinary.classList.contains('show'), false);

const repeatChoice = controller.chooseRepeatScope();
assert.equal(repeat.classList.contains('show'), true);
repeat.buttons[1].onclick();
assert.equal(await repeatChoice, '2');
assert.equal(repeat.classList.contains('show'), false);
assert.ok(repeat.buttons.every(button => button.onclick === null));
assert.equal(repeatCancel.onclick, null);
assert.equal(repeat.onclick, null);

const deleteChoice = controller.chooseDeleteScope();
remove.onclick({ target: remove });
assert.equal(await deleteChoice, null);
assert.equal(remove.classList.contains('show'), false);
assert.ok(remove.buttons.every(button => button.onclick === null));

const cancelChoice = controller.chooseDeleteScope();
deleteCancel.onclick();
assert.equal(await cancelChoice, null);
assert.equal(deleteCancel.onclick, null);

const missing = createModalController({ getElement: () => null });
assert.equal(await missing.chooseRepeatScope(), null);
console.log('modal controller: visibility, scope selection, cancellation and cleanup passed');
