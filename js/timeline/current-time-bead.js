/** Owns the current-time marker lifecycle and its DOM positioning. */
export function createCurrentTimeBeadController({ $, document, TimeEngine, key, getSelected, ResizeObserver: ResizeObserverImpl, requestAnimationFrame: raf }) {
  let resizeObserver = null;
  let cachedList = null;
  let cachedBounds = null;
  let refreshScheduled = false;
  let scrollHost = null;
  let currentBead = null;

  function alignHorizontalAxis(list, bead) {
    const firstRail = list.querySelector('.task-time-rail');
    if (!firstRail || !scrollHost) return;
    const railNode = firstRail.firstChild;
    if (!railNode || railNode.nodeType !== Node.TEXT_NODE || railNode.textContent.length < 3) return;
    const railRange = document.createRange();
    railRange.setStart(railNode, 2);
    railRange.setEnd(railNode, 3);
    const railColon = railRange.getBoundingClientRect();
    const beadNode = bead.firstChild;
    if (!beadNode || beadNode.nodeType !== Node.TEXT_NODE || beadNode.textContent.length < 3) return;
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

  function measureBounds(list) {
    if (!scrollHost) return null;
    const cards = [...list.querySelectorAll('.taskbody')];
    if (!cards.length) return null;
    let top = Infinity, bottom = -Infinity;
    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      if (rect.height <= 0 || rect.width <= 0) continue;
      top = Math.min(top, rect.top);
      bottom = Math.max(bottom, rect.bottom);
    }
    if (!Number.isFinite(top) || !Number.isFinite(bottom) || bottom <= top) return null;
    const hostRect = scrollHost.getBoundingClientRect();
    const origin = hostRect.top + scrollHost.clientTop;
    return {
      top: top - origin + scrollHost.scrollTop,
      bottom: bottom - origin + scrollHost.scrollTop,
    };
  }

  function update() {
    const root = $('#scheduledTasks');
    const bead = currentBead;
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list || !scrollHost) return;
    const rootRect = root.getBoundingClientRect();
    if (rootRect.width === 0 && rootRect.height === 0) {
      cachedList = null;
      cachedBounds = null;
      bead.style.display = 'none';
      return;
    }
    if (cachedList !== list || !cachedBounds) {
      scheduleRefresh();
      return;
    }
    const now = new Date();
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
    const ratio = minute / TimeEngine.DAY_END_MINUTES;
    const contentPosition = cachedBounds.top + (cachedBounds.bottom - cachedBounds.top) * ratio;
    // The bead lives inside the scroll content, so the browser moves it with the cards.
    // Keeping this in content coordinates avoids fixed-overlay drift during native momentum scroll.
    bead.style.top = contentPosition + 'px';
    bead.style.display = 'flex';
  }

  function refreshGeometry() {
    const root = $('#scheduledTasks');
    const bead = currentBead;
    const list = root?.querySelector('.timed-schedule-list');
    if (!bead || !list || !scrollHost) return;
    cachedList = list;
    cachedBounds = measureBounds(list);
    if (!cachedBounds) {
      bead.style.display = 'none';
      return;
    }
    const now = new Date();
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
    cachedBounds = null;
    if (typeof ResizeObserverImpl === 'function') {
      resizeObserver = new ResizeObserverImpl(scheduleRefresh);
      resizeObserver.observe(list);
      if (divider) resizeObserver.observe(divider);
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
    cachedBounds = null;
    refreshScheduled = false;
  }

  return { mount, update, refreshGeometry, disconnect };
}
