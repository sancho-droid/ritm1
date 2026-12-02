/** Small DOM adapter for modal visibility and one-of-many scope dialogs. */
export function createModalController({ getElement }) {
  if (typeof getElement !== 'function') throw new TypeError('getElement must be a function');

  function showModal(id) {
    getElement(id)?.classList.add('show');
  }

  function closeModal(id) {
    getElement(id)?.classList.remove('show');
  }

  function chooseValue({ modalId, cancelId, selector, valueAttribute }) {
    return new Promise(resolve => {
      const modal = getElement(modalId);
      if (!modal) {
        resolve(null);
        return;
      }
      let settled = false;
      const options = [...modal.querySelectorAll(selector)];
      const cancel = getElement(cancelId);
      const finish = value => {
        if (settled) return;
        settled = true;
        closeModal(modalId);
        options.forEach(button => { button.onclick = null; });
        if (cancel) cancel.onclick = null;
        modal.onclick = null;
        resolve(value);
      };
      options.forEach(button => { button.onclick = () => finish(button.dataset[valueAttribute]); });
      if (cancel) cancel.onclick = () => finish(null);
      modal.onclick = event => { if (event.target === modal) finish(null); };
      showModal(modalId);
    });
  }

  function chooseRepeatScope() {
    return chooseValue({ modalId: 'repeatScopeModal', cancelId: 'repeatScopeCancel', selector: '[data-repeat-scope]', valueAttribute: 'repeatScope' });
  }

  function chooseDeleteScope() {
    return chooseValue({ modalId: 'repeatDeleteScopeModal', cancelId: 'deleteScopeCancel', selector: '[data-delete-scope]', valueAttribute: 'deleteScope' });
  }

  return { showModal, closeModal, chooseRepeatScope, chooseDeleteScope };
}
