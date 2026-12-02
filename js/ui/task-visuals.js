/** Shared task icon and category-color presentation helpers. */
const CATEGORY_PALETTE = ['#8b7cf6','#42b98b','#4388e8','#e5a63b','#dc6c91','#26a6ad','#9a78d1','#7d91a8'];
const ICON_PATHS = {
  '🏋️':'<path d="M6 9v6M3.5 10v4M9 7v10M15 7v10M18 9v6M20.5 10v4M9 12h6"/>',
  '💼':'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
  '📚':'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5zM4 5.5v12M8 7h8M8 11h8"/>',
  '🏠':'<path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/>',
  '👨‍👧':'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M14 17a5 5 0 0 1 7 4"/>',
  '🚗':'<path d="m5 11 1.5-5h11L19 11l2 2v5h-2v2h-2v-2H7v2H5v-2H3v-5zM5 11h14M7 15h.01M17 15h.01"/>',
  '🩺':'<path d="M7 3v5a5 5 0 0 0 10 0V3M5 3h4M15 3h4M12 13v3a4 4 0 0 0 8 0v-1"/><circle cx="20" cy="13" r="1"/>',
  '🛒':'<path d="M3 4h2l2.2 11.5a2 2 0 0 0 2 1.5h8.6a2 2 0 0 0 1.9-1.4L22 8H6M10 21h.01M18 21h.01"/>',
  '🎯':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'
};
const FALLBACK_ICON_PATH = '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 12h8"/>';

export function createTaskVisuals({ getDb }) {
  if (typeof getDb !== 'function') throw new TypeError('getDb must be a function');

  function renderTaskIcon(element, value) {
    if (!value) {
      element.replaceChildren();
      return;
    }
    const path = ICON_PATHS[value] || FALLBACK_ICON_PATH;
    element.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
  }

  function categoryColor(name) {
    const db = getDb();
    db.categoryColors = db.categoryColors || {};
    if (!db.categoryColors[name]) {
      db.categoryColors[name] = CATEGORY_PALETTE[Math.max(0, db.categories.indexOf(name)) % CATEGORY_PALETTE.length];
    }
    return db.categoryColors[name];
  }

  return { renderTaskIcon, categoryColor };
}
