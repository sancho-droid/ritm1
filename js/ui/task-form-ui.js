/** Presentational helpers for the task editor controls. */
export function createTaskFormUi({ $, document, getCategories }) {
  if (typeof $ !== 'function') throw new TypeError('$ must be a DOM query function');
  if (!document || typeof document.createElement !== 'function') throw new TypeError('document must support createElement');
  if (typeof getCategories !== 'function') throw new TypeError('getCategories must be a function');

  function renderCategoryOptions(selectedValue) {
    const select = $('#taskCategory');
    if (!select) return;
    const stored = getCategories();
    const categories = Array.isArray(stored) ? stored : ['Личное'];
    select.replaceChildren();
    categories.forEach(name => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.append(option);
    });
    if (selectedValue && categories.includes(selectedValue)) select.value = selectedValue;
    else if (categories.length) select.value = categories[0];
  }

  function updateRepeatFields() {
    const value = $('#taskRepeat').value;
    $('#repeatWeekdays').classList.toggle('hidden', value !== 'weekly');
    $('#repeatInterval').classList.toggle('hidden', value !== 'interval');
    $('#repeatEndWrap').classList.toggle('hidden', value === 'none');
  }

  function syncTaskModeButtons() {
    const value = $('#taskScheduleMode').value || 'fixed';
    document.querySelectorAll('[data-task-mode]').forEach(button => {
      const active = button.dataset.taskMode === value;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  return { renderCategoryOptions, updateRepeatFields, syncTaskModeButtons };
}
