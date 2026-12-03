/** Owns the current-time marker lifecycle and its DOM positioning. */
export function createCurrentTimeBeadController({ $, document, TimeEngine, key, getSelected, collectTimelineAnchors, ResizeObserver: ResizeObserverImpl, requestAnimationFrame: raf }) {
  let resizeObserver = null;
  let cachedList = null;
  let cachedAnchors = null;
  let cachedPositionForMinute = null;
  let refreshScheduled = false;
  let viewportUpdateScheduled = false;
  let scrollHost = null;

  // Scrolling only changes the timeline's viewport offset. Reuse the measured
  // content-relative time scale instead of measuring every task on every frame.
  const handleViewportMove = () => {
    if (viewportUpdateScheduled) return;
    viewportUpdateScheduled = true;
    raf(() => {
      viewportUpdateScheduled = false;
      update();
    });
  };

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
    // The marker's geometric center must stay on the time-rail colon.
    // Never clamp this coordinate: clamping moves the current time off the timeline.
    const desiredCenter = targetColon - beadColonOffset - rootRect.left;
    bead.style.left = (rootRect.left + desiredCenter) + 'px';
  }

  function update() {
    const root = $('#scheduledTasks');
    const bead = document.querySelector('.current-time-bead');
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
    bead.style.top = (root.getBoundingClientRect().top + position) + 'px'; bead.style.display = 'flex';
    if (initialPosition) { bead.getBoundingClientRect(); bead.style.removeProperty('transition'); bead.dataset.positioned = 'true'; }
  }

  function refreshGeometry() {
    const root = $('#scheduledTasks');
    const bead = document.querySelector('.current-time-bead');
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
    document.querySelector('.current-time-bead')?.remove?.();
    const bead = document.createElement('div'); bead.className = 'current-time-bead'; bead.setAttribute('aria-hidden', 'false');
    document.body.append(bead);
    resizeObserver?.disconnect(); resizeObserver = null; cachedList = null; cachedAnchors = null; cachedPositionForMinute = null;
    if (typeof ResizeObserverImpl === 'function') {
      resizeObserver = new ResizeObserverImpl(scheduleRefresh);
      resizeObserver.observe(list); resizeObserver.observe(divider);
      for (const item of list.children) resizeObserver.observe(item);
    }
    scrollHost = root.closest?.('#dayContent') || document.querySelector?.('#dayContent') || null;
    scrollHost?.addEventListener('scroll', handleViewportMove, { passive: true });
    globalThis.window?.addEventListener?.('scroll', handleViewportMove, { passive: true });
    globalThis.window?.addEventListener?.('resize', scheduleRefresh, { passive: true });
    scheduleRefresh();
  }

  function disconnect() {
    scrollHost?.removeEventListener('scroll', handleViewportMove);
    scrollHost = null;
    globalThis.window?.removeEventListener?.('scroll', handleViewportMove);
    globalThis.window?.removeEventListener?.('resize', scheduleRefresh);
    resizeObserver?.disconnect();
    resizeObserver = null;
    document.querySelector('.current-time-bead')?.remove?.();
    cachedList = null; cachedAnchors = null; cachedPositionForMinute = null;
    refreshScheduled = false; viewportUpdateScheduled = false;
  }
  return { mount, update, refreshGeometry, disconnect };
}
