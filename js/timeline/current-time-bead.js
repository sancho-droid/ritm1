/** Owns the current-time marker lifecycle and its DOM positioning. */
export function createCurrentTimeBeadController({ $, document, TimeEngine, key, getSelected, collectTimelineAnchors, ResizeObserver: ResizeObserverImpl, requestAnimationFrame: raf }) {
  let resizeObserver = null;
  let cachedList = null;
  let cachedAnchors = null;
  let cachedPositionForMinute = null;
  let refreshScheduled = false;

  function alignHorizontalAxis(root, list, bead) {
    const firstRail = list.querySelector('.task-time-rail');
    if (!firstRail) return;
    const railNode = firstRail.firstChild;
    if (!railNode || railNode.nodeType !== Node.TEXT_NODE || railNode.textContent.length < 3) return;
    const railRange = document.createRange(); railRange.setStart(railNode, 2); railRange.setEnd(railNode, 3);
    const railColon = railRange.getBoundingClientRect();
    const beadNode = bead.firstChild;
    if (!beadNode || beadNode.nodeType !== Node.TEXT_NODE || beadNode.textContent.length < 3) return;
    const beadRange = document.createRange(); beadRange.setStart(beadNode, 2); beadRange.setEnd(beadNode, 3);
    const beadColon = beadRange.getBoundingClientRect(), beadRect = bead.getBoundingClientRect();
    const beadColonOffset = (beadColon.left + beadColon.right) / 2 - (beadRect.left + beadRect.right) / 2;
    const targetColon = (railColon.left + railColon.right) / 2;
    const rootRect = root.getBoundingClientRect();
    const beadHalfWidth = beadRect.width / 2;
    const rootWidth = root.clientWidth || rootRect.width;
    const desiredCenter = targetColon - beadColonOffset - rootRect.left;
    const minCenter = beadHalfWidth;
    const maxCenter = Math.max(minCenter, rootWidth - beadHalfWidth);
    const safeCenter = Math.min(maxCenter, Math.max(minCenter, desiredCenter));
    bead.style.left = safeCenter + 'px';
  }

  function update() {
    const root = $('#scheduledTasks');
    const bead = root?.querySelector('.current-time-bead');
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list) return;
    if (!list.querySelector('.task')) { cachedList = list; cachedAnchors = []; cachedPositionForMinute = null; bead.style.display = 'none'; return; }
    const now = new Date(), minute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    if (key(getSelected()) !== key(now)) { cachedList = list; cachedAnchors = []; cachedPositionForMinute = null; bead.style.display = 'none'; return; }
    if (cachedList !== list || cachedAnchors === null || !cachedPositionForMinute) { refreshGeometry(); return; }

    const label = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    if (bead.textContent !== label) {
      bead.textContent = label;
      bead.setAttribute('aria-label', 'Текущее время ' + label);
      alignHorizontalAxis(root, list, bead);
    }
    const position = cachedPositionForMinute(minute);
    if (position === null) { bead.style.display = 'none'; return; }
    const initialPosition = bead.dataset.positioned !== 'true';
    if (initialPosition) bead.style.transition = 'none';
    bead.style.top = position + 'px'; bead.style.display = 'flex';
    if (initialPosition) { bead.getBoundingClientRect(); bead.style.removeProperty('transition'); bead.dataset.positioned = 'true'; }
  }

  function refreshGeometry() {
    const root = $('#scheduledTasks');
    const bead = root?.querySelector('.current-time-bead');
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list) return;
    cachedList = list;
    if (!list.querySelector('.task')) { cachedAnchors = []; cachedPositionForMinute = null; bead.style.display = 'none'; return; }
    const now = new Date();
    if (key(getSelected()) !== key(now)) { cachedAnchors = []; cachedPositionForMinute = null; bead.style.display = 'none'; return; }
    const rootRect = root.getBoundingClientRect();
    const label = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    if (bead.textContent !== label) { bead.textContent = label; bead.setAttribute('aria-label', 'Текущее время ' + label); }
    alignHorizontalAxis(root, list, bead);
    cachedAnchors = collectTimelineAnchors({ items: list.children, rootTop: rootRect.top, now, TimeEngine });
    cachedPositionForMinute = TimeEngine.prepareTimeScalePosition(cachedAnchors);
    update();
  }

  function scheduleRefresh() {
    if (refreshScheduled) return;
    refreshScheduled = true;
    raf(() => { refreshScheduled = false; refreshGeometry(); });
  }

  function mount(list, divider) {
    const root = $('#scheduledTasks'); root.style.position = 'relative';
    const bead = document.createElement('div'); bead.className = 'current-time-bead'; bead.setAttribute('aria-hidden', 'false'); root.append(bead);
    resizeObserver?.disconnect(); resizeObserver = null; cachedList = null; cachedAnchors = null; cachedPositionForMinute = null;
    if (typeof ResizeObserverImpl === 'function') {
      resizeObserver = new ResizeObserverImpl(scheduleRefresh);
      resizeObserver.observe(list); resizeObserver.observe(divider);
      for (const item of list.children) resizeObserver.observe(item);
    }
    scheduleRefresh();
  }

  function disconnect() { resizeObserver?.disconnect(); resizeObserver = null; cachedList = null; cachedAnchors = null; cachedPositionForMinute = null; refreshScheduled = false; }
  return { mount, update, refreshGeometry, disconnect };
}
