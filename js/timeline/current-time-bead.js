/** Owns the current-time marker lifecycle and its DOM positioning. */
export function createCurrentTimeBeadController({
  $, document, TimeEngine, key, getSelected, collectTimelineAnchors,
  getNow = () => new Date(),
  ResizeObserver: ResizeObserverImpl, requestAnimationFrame: raf,
}) {
  let resizeObserver = null;
  let cachedList = null;
  let cachedAnchors = null;
  let cachedPositionForMinute = null;
  let refreshScheduled = false;
  let scrollHost = null;
  let currentBead = null;

  function alignHorizontalAxis(list, bead) {
    const firstRail = list.querySelector('.task-time-rail');
    if (!firstRail || !scrollHost) return;
    const railNode = firstRail.firstChild;
    const textNodeType = globalThis.Node?.TEXT_NODE ?? 3;
    if (!railNode || railNode.nodeType !== textNodeType || railNode.textContent.length < 3) return;
    const railRange = document.createRange();
    railRange.setStart(railNode, 2);
    railRange.setEnd(railNode, 3);
    const railColon = railRange.getBoundingClientRect();

    const beadNode = bead.firstChild;
    if (!beadNode || beadNode.nodeType !== textNodeType || beadNode.textContent.length < 3) return;
    const beadRange = document.createRange();
    beadRange.setStart(beadNode, 2);
    beadRange.setEnd(beadNode, 3);
    const beadColon = beadRange.getBoundingClientRect();
    const beadRect = bead.getBoundingClientRect();
    const beadColonOffset = (beadColon.left + beadColon.right) / 2 - (beadRect.left + beadRect.right) / 2;
    const targetColon = (railColon.left + railColon.right) / 2;
    const desiredCenter = targetColon - beadColonOffset;
    const hostRect = scrollHost.getBoundingClientRect();
    const viewportWidth = scrollHost.clientWidth || document.documentElement?.clientWidth || globalThis.window?.innerWidth || desiredCenter * 2;
    const halfWidth = beadRect.width / 2;
    const desiredCenterInHost = desiredCenter - hostRect.left - scrollHost.clientLeft;
    const clampedCenter = Math.max(halfWidth, Math.min(viewportWidth - halfWidth, desiredCenterInHost));
    bead.style.left = (clampedCenter + scrollHost.scrollLeft) + 'px';
  }

  function measureAnchors(list, root, now) {
    if (!scrollHost || typeof collectTimelineAnchors !== 'function') return [];
    const rootRect = root.getBoundingClientRect();
    const hostRect = scrollHost.getBoundingClientRect();
    const contentOffset = rootRect.top - hostRect.top - scrollHost.clientTop + scrollHost.scrollTop;
    const localAnchors = collectTimelineAnchors({
      items: list.children,
      rootTop: rootRect.top,
      now,
      TimeEngine,
      includeDayBounds: true,
    });
    return localAnchors.map(point => ({ minute: point.minute, y: point.y + contentOffset }));
  }

  function update() {
    const root = $('#scheduledTasks');
    const bead = currentBead;
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list || !scrollHost) return;
    const rootRect = root.getBoundingClientRect();
    if (rootRect.width === 0 && rootRect.height === 0) {
      cachedList = null;
      cachedAnchors = null;
      cachedPositionForMinute = null;
      bead.style.display = 'none';
      return;
    }
    if (cachedList !== list || !cachedPositionForMinute) {
      scheduleRefresh();
      return;
    }
    const now = getNow();
    if (key(getSelected()) !== key(now)) {
      bead.style.display = 'none';
      return;
    }
    const label = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    if (bead.textContent !== label) {
      bead.textContent = label;
      bead.setAttribute('aria-label', 'Текущее время ' + label);
    }
    const minute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const contentPosition = cachedPositionForMinute(minute);
    if (!Number.isFinite(contentPosition)) {
      bead.style.display = 'none';
      return;
    }
    bead.style.top = contentPosition + 'px';
    bead.style.display = 'flex';
  }

  function refreshGeometry() {
    const root = $('#scheduledTasks');
    const bead = currentBead;
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list || !scrollHost) return;
    const now = getNow();
    cachedList = list;
    cachedAnchors = measureAnchors(list, root, now);
    cachedPositionForMinute = TimeEngine.prepareTimeScalePosition(cachedAnchors);
    if (!cachedAnchors.length || !Number.isFinite(cachedPositionForMinute(TimeEngine.DAY_START_MINUTES)) || !Number.isFinite(cachedPositionForMinute(TimeEngine.DAY_END_MINUTES))) {
      bead.style.display = 'none';
      return;
    }
    if (key(getSelected()) !== key(now)) {
      bead.style.display = 'none';
      return;
    }
    const label = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    if (bead.textContent !== label) {
      bead.textContent = label;
      bead.setAttribute('aria-label', 'Текущее время ' + label);
    }
    alignHorizontalAxis(list, bead);
    update();
  }

  function scheduleRefresh() {
    if (refreshScheduled) return;
    refreshScheduled = true;
    raf(() => {
      refreshScheduled = false;
      refreshGeometry();
    });
  }

  function mount(list, divider) {
    const root = $('#scheduledTasks');
    currentBead?.remove?.();
    resizeObserver?.disconnect();
    resizeObserver = null;
    const bead = document.createElement('div');
    bead.className = 'current-time-bead';
    bead.setAttribute('aria-hidden', 'false');
    currentBead = bead;
    scrollHost = root.closest?.('#dayContent') || document.querySelector?.('#dayContent');
    if (!scrollHost) throw new Error('Current-time marker requires the #dayContent scroll host');
    scrollHost.append(bead);
    cachedList = null;
    cachedAnchors = null;
    cachedPositionForMinute = null;
    if (typeof ResizeObserverImpl === 'function') {
      resizeObserver = new ResizeObserverImpl(scheduleRefresh);
      resizeObserver.observe(list);
      if (divider) resizeObserver.observe(divider);
      for (const item of list.children) resizeObserver.observe(item);
      for (const card of list.querySelectorAll('.taskbody')) resizeObserver.observe(card);
    }
    globalThis.window?.removeEventListener?.('resize', scheduleRefresh);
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
