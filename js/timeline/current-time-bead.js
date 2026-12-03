/** Owns the current-time marker lifecycle and its DOM positioning. */
export function createCurrentTimeBeadController({ $, document, TimeEngine, key, getSelected, collectTimelineAnchors, ResizeObserver: ResizeObserverImpl, requestAnimationFrame: raf }) {
  let resizeObserver = null;
  let cachedList = null;
  let cachedAnchors = null;
  let cachedPositionForMinute = null;
  let refreshScheduled = false;
  let viewportUpdateScheduled = false;
  let scrollHost = null;
  let currentBead = null;

  // The marker lives in a body-level fixed overlay to escape scroll clipping.
  // Cached timeline geometry is reused while scroll events update only viewport position.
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
    // The marker is rendered in the body overlay, so keep its center on the same
    // measured rail colon in viewport coordinates, exactly like the drag marker.
    const desiredCenter = targetColon - beadColonOffset;
    bead.style.left = desiredCenter + 'px';
  }

  function update() {
    const root = $('#scheduledTasks');
    const bead = currentBead;
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list || !scrollHost) return;
    const rootRect = root.getBoundingClientRect();
    if (rootRect.width === 0 && rootRect.height === 0) {
      cachedList = null; cachedAnchors = null; cachedPositionForMinute = null;
      bead.style.display = 'none';
      return;
    }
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
    // The body-level fixed overlay is outside #dayContent's clipping region.
    // Keep the exact same root-relative timeline position, projected into the viewport.
    bead.style.top = (rootRect.top + position) + 'px';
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

  function scheduleViewportUpdate() {
    if (viewportUpdateScheduled) return;
    viewportUpdateScheduled = true;
    raf(() => { viewportUpdateScheduled = false; update(); });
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
    scrollHost?.removeEventListener?.('scroll', scheduleViewportUpdate);
    scrollHost = root.closest?.('#dayContent') || document.querySelector?.('#dayContent');
    if (!scrollHost) throw new Error('Current-time marker requires the #dayContent scroll host');
    document.body.append(bead);
    scrollHost.addEventListener?.('scroll', scheduleViewportUpdate, { passive: true });
    globalThis.window?.addEventListener?.('scroll', scheduleViewportUpdate, { passive: true });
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
    globalThis.window?.removeEventListener?.('scroll', scheduleViewportUpdate);
    scrollHost?.removeEventListener?.('scroll', scheduleViewportUpdate);
    resizeObserver?.disconnect();
    resizeObserver = null;
    currentBead?.remove?.();
    currentBead = null;
    scrollHost = null;
    cachedList = null;
    cachedAnchors = null;
    cachedPositionForMinute = null;
    refreshScheduled = false;
    viewportUpdateScheduled = false;
  }
  return { mount, update, refreshGeometry, disconnect };
}
