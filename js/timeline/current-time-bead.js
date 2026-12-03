/** Owns the current-time marker lifecycle and its DOM positioning. */
export function createCurrentTimeBeadController({ $, document, TimeEngine, key, getSelected, collectTimelineAnchors, ResizeObserver: ResizeObserverImpl, requestAnimationFrame: raf }) {
  let resizeObserver = null;
  let cachedList = null;
  let cachedAnchors = null;
  let cachedPositionForMinute = null;
  let refreshScheduled = false;
  let scrollHost = null;
  let currentBead = null;

  // The marker lives in the scrollable content layer. Native scrolling moves
  // it with the task cards, so no scroll-event-driven viewport chasing is needed.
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
    const hostRect = scrollHost.getBoundingClientRect();
    // Absolute coordinates are measured in the scroll host's content space.
    const hostLeft = hostRect.left + (scrollHost.clientLeft || 0);
    const scrollLeft = scrollHost.scrollLeft || 0;
    const beadHalfWidth = (bead.getBoundingClientRect().width || bead.offsetWidth || 54) / 2;
    const minCenter = scrollLeft + beadHalfWidth;
    const maxCenter = Math.max(minCenter, scrollLeft + (scrollHost.clientWidth || 0) - beadHalfWidth);
    const desiredCenter = targetColon - beadColonOffset - hostLeft + scrollLeft;
    // Keep the full pill inside the visible scroll viewport near the left/right edges.
    const clampedCenter = Math.min(maxCenter, Math.max(minCenter, desiredCenter));
    bead.style.left = clampedCenter + 'px';
  }

  function update() {
    const root = $('#scheduledTasks');
    const bead = currentBead;
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list || !scrollHost) return;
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
    const rootRect = root.getBoundingClientRect();
    const hostRect = scrollHost.getBoundingClientRect();
    // Convert the root-relative timeline position into scroll-content space.
    // rootRect.top moves opposite to scrollTop, so their sum remains stable
    // while the browser performs native momentum scrolling.
    const contentTop = rootRect.top - hostRect.top - (scrollHost.clientTop || 0) + (scrollHost.scrollTop || 0) + position;
    bead.style.top = contentTop + 'px';
    bead.style.display = 'flex';
  }

  function refreshGeometry() {
    const root = $('#scheduledTasks');
    const bead = currentBead;
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list || !scrollHost) return;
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
    const root = $('#scheduledTasks');
    root.style.position = 'relative';
    currentBead?.remove?.();
    const bead = document.createElement('div');
    bead.className = 'current-time-bead';
    bead.setAttribute('aria-hidden', 'false');
    currentBead = bead;
    scrollHost = root.closest?.('#dayContent') || document.querySelector?.('#dayContent');
    if (!scrollHost) throw new Error('Current-time marker requires the #dayContent scroll host');
    scrollHost.append(bead);
    resizeObserver?.disconnect();
    resizeObserver = null;
    cachedList = null;
    cachedAnchors = null;
    cachedPositionForMinute = null;
    if (typeof ResizeObserverImpl === 'function') {
      resizeObserver = new ResizeObserverImpl(scheduleRefresh);
      resizeObserver.observe(list);
      resizeObserver.observe(divider);
      for (const item of list.children) resizeObserver.observe(item);
    }
    globalThis.window?.addEventListener?.('resize', scheduleRefresh, { passive: true });
    scheduleRefresh();
  }

  function disconnect() {
    globalThis.window?.removeEventListener?.('resize', scheduleRefresh);
    resizeObserver?.disconnect();
    resizeObserver = null;
    currentBead?.remove?.();
    currentBead = null;
    scrollHost = null;
    cachedList = null;
    cachedAnchors = null;
    cachedPositionForMinute = null;
    refreshScheduled = false;
  }
  return { mount, update, refreshGeometry, disconnect };
}
