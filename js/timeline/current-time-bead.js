/** Measure the exact text-glyph axis used by both the live-time and drag markers. */
export function getTimeBeadAxisCenter(rail, bead, document) {
  const colonCenter = element => {
    const findColon = node => {
      if (node?.nodeType === 3) {
        const index = node.textContent.indexOf(':');
        return index >= 0 ? { node, index } : null;
      }
      const children = node?.childNodes || (node?.firstChild ? [node.firstChild] : []);
      for (const child of children) {
        const match = findColon(child);
        if (match) return match;
      }
      return null;
    };
    const match = findColon(element);
    if (!match) return null;
    const range = document.createRange();
    range.setStart(match.node, match.index);
    range.setEnd(match.node, match.index + 1);
    const rect = range.getBoundingClientRect();
    return rect?.width > 0 ? (rect.left + rect.right) / 2 : null;
  };
  const railColon = colonCenter(rail);
  const beadColon = colonCenter(bead);
  const beadRect = bead?.getBoundingClientRect?.();
  if (!Number.isFinite(railColon) || !Number.isFinite(beadColon) || !(beadRect?.width > 0)) return null;
  const beadCenter = (beadRect.left + beadRect.right) / 2;
  return railColon - (beadColon - beadCenter);
}

/** Return the exact clamped viewport left coordinate shared by live and drag markers. */
export function getTimeBeadViewportLeft(rail, bead, document, viewportWidth) {
  const axisCenter = getTimeBeadAxisCenter(rail, bead, document);
  const beadWidth = bead?.getBoundingClientRect?.().width;
  if (!Number.isFinite(axisCenter) || !(beadWidth > 0) || !(viewportWidth > 0)) return null;
  const halfWidth = beadWidth / 2;
  return Math.max(halfWidth, Math.min(viewportWidth - halfWidth, axisCenter));
}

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
  let horizontalAlignFrame = 0;

  function alignHorizontalAxis(list, bead) {
    const firstRail = list.querySelector('.task-time-rail');
    if (!firstRail) return;
    const viewportWidth = document.documentElement?.clientWidth || globalThis.window?.innerWidth || 0;
    const viewportLeft = getTimeBeadViewportLeft(firstRail, bead, document, viewportWidth);
    if (!Number.isFinite(viewportLeft)) return;
    // Both live and drag markers use the same clamped viewport coordinate.
    bead.style.left = viewportLeft + 'px';
  }

  let lastContentPosition = NaN;
  function updateViewportTop() {
    if (!currentBead || !scrollHost || !Number.isFinite(lastContentPosition)) return;
    const hostRect = scrollHost.getBoundingClientRect();
    currentBead.style.top = (hostRect.top + scrollHost.clientTop + lastContentPosition - scrollHost.scrollTop) + 'px';
  }

  function handleScroll() {
    updateViewportTop();
    if (horizontalAlignFrame) return;
    horizontalAlignFrame = raf(() => {
      horizontalAlignFrame = 0;
      if (cachedList && currentBead) alignHorizontalAxis(cachedList, currentBead);
    });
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
    lastContentPosition = contentPosition;
    updateViewportTop();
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
    if (cachedAnchors.length < 2) {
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
    scrollHost?.removeEventListener?.('scroll', handleScroll);
    scrollHost = root.closest?.('#dayContent') || document.querySelector?.('#dayContent');
    if (!scrollHost) throw new Error('Current-time marker requires the #dayContent scroll host');
    document.body.append(bead);
    lastContentPosition = NaN;
    scrollHost.addEventListener?.('scroll', handleScroll, { passive: true });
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
    scrollHost?.removeEventListener?.('scroll', handleScroll);
    scrollHost = null;
    lastContentPosition = NaN;
    cachedList = null;
    cachedAnchors = null;
    cachedPositionForMinute = null;
    refreshScheduled = false;
    if (horizontalAlignFrame) {
      globalThis.window?.cancelAnimationFrame?.(horizontalAlignFrame);
      horizontalAlignFrame = 0;
    }
  }

  return { mount, update, refreshGeometry, disconnect };
}
