/**
 * Pointer-driven task drag controller.
 * DOM geometry and gesture lifecycle live here; task mutations remain in app.js
 * and are supplied through callbacks so occurrence/date persistence stays owned
 * by the existing domain layer.
 */
export function indexDragItems(items, sourceContainer) {
  const orderedItems = [], originalIndexByItem = new Map();
  let sourceIndex = -1;
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    originalIndexByItem.set(item, index);
    if (item === sourceContainer) sourceIndex = index;
    else orderedItems.push(item);
  }
  return { items: orderedItems, originalIndexByItem, sourceIndex };
}

export function findDragInsertionIndex(items, centerY, getRect) {
  for (let index = 0; index < items.length; index++) {
    const rect = getRect(items[index]);
    if (centerY < (rect.top + rect.bottom) / 2) return index;
  }
  return -1;
}

export function dragRulerMinuteAtPosition(top, bottom, y) {
  if (!Number.isFinite(top) || !Number.isFinite(bottom) || !Number.isFinite(y) || bottom <= top) return null;
  const clampedY = Math.max(top, Math.min(bottom, y));
  return (clampedY - top) * 1439 / (bottom - top);
}

export function snapDragMinute(minute) {
  if (!Number.isFinite(minute)) return null;
  return Math.max(0, Math.min(1435, Math.round(minute / 5) * 5));
}

export function resolveTaskDragDrop(state) {
  if (!state?.started || !state?.moved) return { type: 'none' };
  if (state.dropToUnscheduled) return { type: 'unscheduled' };
  if (state.previewTime) return { type: 'time', time: state.previewTime };
  if (state.reorder) return { type: 'reorder' };
  return { type: 'cancel' };
}

export function createTaskDragController(deps) {
  const {
    document, window, TimeEngine, gestureArbiter, collectTimelineAnchors,
    onDropToUnscheduled, onDropToTime, onReorder, onCancel,
  } = deps;
  const query = (selector, root = document) => root?.querySelector(selector);
  let touchDragState = null;
  let dragScrollFrame = 0;
  let pendingDragScroll = 0;

  function queueDragScroll(delta) {
    pendingDragScroll += delta;
    if (dragScrollFrame) return;
    dragScrollFrame = window.requestAnimationFrame(() => {
      const scrollHost = query('#dayContent');
      if (scrollHost && scrollHost.getBoundingClientRect().height > 0 && scrollHost.scrollHeight > scrollHost.clientHeight + 1) {
        scrollHost.scrollTop += pendingDragScroll;
      } else {
        window.scrollBy(0, pendingDragScroll);
      }
      pendingDragScroll = 0;
      dragScrollFrame = 0;
    });
  }

  function dragItemRect(item) {
    const rect = item.getBoundingClientRect();
    const list = item.closest('.timed-schedule-list');
    let translateY = 0, node = item;
    while (node && node !== list) {
      const transform = window.getComputedStyle(node).transform;
      if (transform && transform !== 'none') {
        const is3d = transform.startsWith('matrix3d(');
        const values = transform.slice(is3d ? 9 : 7, -1).split(',');
        translateY += Number(values[is3d ? 13 : 5]) || 0;
      }
      node = node.parentElement;
    }
    return { top: rect.top - translateY, bottom: rect.bottom - translateY, left: rect.left, right: rect.right, height: rect.height };
  }

  function clearDragDisplacement() {
    const list = query('#scheduledTasks .timed-schedule-list');
    if (!list) return;
    for (const item of list.children) {
      item.classList.remove('drag-displaced');
      item.style.removeProperty('transform');
    }
  }

  function updateDragDisplacement(state, event) {
    const list = query('#scheduledTasks .timed-schedule-list');
    if (!list) return;
    const all = [...list.children];
    const sourceContainer = state.source.parentElement === list ? state.source : (state.source.closest('.overlap-task-group') || state.source);
    const sourceInList = sourceContainer.parentElement === list;
    const indexedItems = indexDragItems(all, sourceContainer);
    const items = indexedItems.items;
    const centerY = event.clientY - state.grabOffsetY + state.ghostHeight / 2;
    const insertionIndex = findDragInsertionIndex(items, centerY, dragItemRect);
    const targetIndex = insertionIndex < 0 ? items.length : insertionIndex;
    const sourceIndex = sourceInList ? indexedItems.sourceIndex : -1;
    const targetOriginalIndex = sourceInList && targetIndex >= sourceIndex ? targetIndex + 1 : targetIndex;
    const shiftSize = Math.max(state.ghostHeight, sourceContainer.offsetHeight) + 7;
    items.forEach((item, index) => {
      const originalIndex = indexedItems.originalIndexByItem.get(item);
      let shift = 0;
      if (sourceInList) {
        if (targetOriginalIndex > sourceIndex && originalIndex > sourceIndex && originalIndex < targetOriginalIndex) shift = -shiftSize;
        else if (targetOriginalIndex < sourceIndex && originalIndex >= targetOriginalIndex && originalIndex < sourceIndex) shift = shiftSize;
      } else if (index >= targetIndex) shift = shiftSize;
      if (shift) {
        item.classList.add('drag-displaced');
        item.style.transform = `translateY(${shift}px)`;
      } else {
        item.classList.remove('drag-displaced');
        item.style.removeProperty('transform');
      }
    });
  }


  function startTaskDrag(state) {
    if (touchDragState !== state || state.started) return;
    if (gestureArbiter && !gestureArbiter.claim(state.gestureId, 'drag')) return;
    state.started = true;
    state.scrolling = false;
    window.clearTimeout(state.timer);
    {
      const root = query('#scheduledTasks');
      const list = query('.timed-schedule-list', root);
      const host = query('#dayContent');
      const rootRect = root?.getBoundingClientRect();
      const hostRect = host?.getBoundingClientRect();
      const now = new Date();
      const localAnchors = list && rootRect && typeof collectTimelineAnchors === 'function'
        ? collectTimelineAnchors({ items: list.children, rootTop: rootRect.top, now, TimeEngine, includeDayBounds: true })
        : [];
      const contentOffset = host && hostRect
        ? rootRect.top - hostRect.top - host.clientTop + host.scrollTop
        : window.scrollY;
      state.dragScaleAnchors = localAnchors.map(point => ({ minute: point.minute, y: point.y + contentOffset }));
      const anchorYs = state.dragScaleAnchors.map(point => point.y).filter(Number.isFinite);
      state.dragScaleTop = anchorYs.length ? Math.min(...anchorYs) : NaN;
      state.dragScaleBottom = anchorYs.length ? Math.max(...anchorYs) : NaN;
      state.dragScrollHost = host || null;
    }
    if (state.source.closest('.unscheduled-list')) {
      const reference = query('.timed-schedule-list .taskbody', query('#scheduledTasks'));
      if (reference) {
        const referenceRect = reference.getBoundingClientRect();
        state.ghostLeft = referenceRect.left;
        state.ghostWidth = referenceRect.width;
      }
    }
    state.source.classList.add('dragging', 'drag-source');
    // Expose a temporary drop target when the free-task list is empty.
    const unscheduledRoot = query('#unscheduled'), unscheduledDivider = query('.unscheduled-divider', query('#dayContent'));
    if (!state.source.closest('.unscheduled-list') && state.task.time && unscheduledRoot && !query('.unscheduled-list', unscheduledRoot)) {
      state.unscheduledRoot = unscheduledRoot;
      state.unscheduledDivider = unscheduledDivider;
      state.unscheduledWasHidden = unscheduledRoot.classList.contains('hidden');
      state.unscheduledDividerWasHidden = !!unscheduledDivider?.classList.contains('hidden');
      unscheduledRoot.classList.remove('hidden');
      unscheduledDivider?.classList.remove('hidden');
      const zone = document.createElement('div');
      zone.className = 'unscheduled-list unscheduled-drop-zone';
      zone.textContent = 'Перетащи сюда, чтобы убрать время';
      Object.assign(zone.style, { minHeight: '58px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed var(--line)', borderRadius: '14px', color: 'var(--muted)', fontSize: '12px', padding: '12px' });
      unscheduledRoot.append(zone);
      state.dropZone = zone;
    }
    const ghost = state.card.cloneNode(true);
    ghost.classList.add('drag-ghost');
    Object.assign(ghost.style, { width: `${state.ghostWidth}px`, height: `${state.ghostHeight}px`, minHeight: `${state.ghostHeight}px`, maxHeight: `${state.ghostHeight}px`, left: `${state.ghostLeft}px`, top: `${state.lastY - state.grabOffsetY}px`, boxSizing: 'border-box', overflow: 'hidden' });
    document.body.append(ghost);
    state.ghost = ghost;
    {
      const root = query('#scheduledTasks'), list = query('.timed-schedule-list', root), rail = query('.task-time-rail', list);
      if (root && list) {
        const marker = document.createElement('div');
        marker.className = 'current-time-bead drag-time-bead';
        marker.setAttribute('aria-hidden', 'true');
        marker.textContent = state.task.time || '00:00';
        const width = window.matchMedia('(max-width: 600px)').matches ? 41 : 48;
        root.style.position = 'relative';
        marker.style.width = `${width}px`;
        marker.style.transition = 'none';
        document.body.append(marker);
        const railNode = rail?.firstChild;
        if (railNode && railNode.nodeType === 3 && railNode.textContent.length >= 3) {
          const railRange = document.createRange();
          railRange.setStart(railNode, 2);
          railRange.setEnd(railNode, 3);
          const railColon = railRange.getBoundingClientRect();
          const markerNode = marker.firstChild;
          if (markerNode && markerNode.nodeType === 3 && markerNode.textContent.length >= 3) {
            const markerRange = document.createRange();
            markerRange.setStart(markerNode, 2);
            markerRange.setEnd(markerNode, 3);
            const markerColon = markerRange.getBoundingClientRect(), markerRect = marker.getBoundingClientRect();
            const markerColonOffset = (markerColon.left + markerColon.right) / 2 - (markerRect.left + markerRect.right) / 2;
            const targetColon = (railColon.left + railColon.right) / 2;
            const desiredCenter = targetColon - markerColonOffset;
            const viewportWidth = document.documentElement?.clientWidth || window.innerWidth || desiredCenter * 2;
            const halfWidth = markerRect.width / 2;
            marker.style.left = `${Math.max(halfWidth, Math.min(viewportWidth - halfWidth, desiredCenter))}px`;
          } else marker.style.left = '0px';
        } else marker.style.left = '0px';
        state.marker = marker;
      }
    }
  }

  function updateTimedDragPreview(state, event) {
    const root = query('#scheduledTasks'), list = query('.timed-schedule-list', root), marker = state.marker;
    if (!root || !list || !marker) { state.previewTime = null; return; }
    const minY = state.dragScaleTop, maxY = state.dragScaleBottom;
    if (!Number.isFinite(minY) || !Number.isFinite(maxY) || maxY <= minY) { state.previewTime = null; marker.style.display = 'none'; return; }
    const topY = event.clientY - state.grabOffsetY;
    const centerY = topY + state.ghostHeight / 2;
    const host = state.dragScrollHost;
    const hostRect = host?.getBoundingClientRect();
    const centerContentY = host && hostRect
      ? centerY - hostRect.top - host.clientTop + host.scrollTop
      : centerY + window.scrollY;
    const atTop = centerContentY <= minY;
    const atBottom = centerContentY >= maxY;
    const minute = atTop ? 0 : atBottom ? TimeEngine.DAY_END_MINUTES
      : TimeEngine.timeScaleMinuteAtPosition(state.dragScaleAnchors || [], centerContentY);
    if (minute === null || !Number.isFinite(minute)) { state.previewTime = null; marker.style.display = 'none'; return; }
    const snapped = atTop ? 0 : atBottom ? TimeEngine.DAY_END_MINUTES : snapDragMinute(minute);
    state.previewTime = TimeEngine.formatClock(snapped);
    if (marker.textContent !== state.previewTime) marker.textContent = state.previewTime;
    const clampedContentY = Math.max(minY, Math.min(maxY, centerContentY));
    const markerViewportY = host && hostRect
      ? hostRect.top + host.clientTop + clampedContentY - host.scrollTop
      : clampedContentY - window.scrollY;
    marker.style.top = `${markerViewportY}px`;
    marker.style.display = 'flex';
  }

  function clearTaskDrag(state) {
    window.clearTimeout(state.timer);
    clearDragDisplacement();
    state.ghost?.remove();
    state.marker?.remove();
    if (state.dropZone) {
      state.dropZone.remove();
      if (state.unscheduledWasHidden) state.unscheduledRoot?.classList.add('hidden');
      if (state.unscheduledDividerWasHidden) state.unscheduledDivider?.classList.add('hidden');
    }
    state.source?.classList.remove('dragging', 'drag-source');
  }

  document.addEventListener('pointermove', event => {
    const state = touchDragState;
    if (!state || event.pointerId !== state.pointerId) return;
    const deltaY = state.lastY - event.clientY;
    state.lastX = event.clientX;
    state.lastY = event.clientY;
    if (!state.started) {
      const deltaX = event.clientX - state.startX;
      const deltaYFromStart = event.clientY - state.startY;
      const distance = Math.hypot(deltaX, deltaYFromStart);
      const mode = gestureArbiter
        ? gestureArbiter.resolve(state.gestureId, deltaX, deltaYFromStart)
        : (distance > 16 && Math.abs(deltaYFromStart) > Math.abs(deltaX) * 1.15 ? 'vertical' : 'pending');
      if (distance > 16) {
        window.clearTimeout(state.timer);
        state.scrolling = true;
      }
      if (mode === 'vertical') {
        event.preventDefault();
        queueDragScroll(deltaY);
      }
      return;
    }
    event.preventDefault();
    if (Math.hypot(event.clientX - state.startX, event.clientY - state.startY) > 3) state.moved = true;
    const scrollHost = query('#dayContent');
    const innerCanScroll = !!scrollHost && scrollHost.scrollHeight > scrollHost.clientHeight + 1;
    const scrollRect = innerCanScroll
      ? scrollHost.getBoundingClientRect()
      : { top: 0, bottom: window.innerHeight };
    if (event.clientY < scrollRect.top + 64) queueDragScroll(-14);
    else if (event.clientY > scrollRect.bottom - 64) queueDragScroll(14);
    if (state.ghost) {
      state.ghost.style.left = `${state.ghostLeft}px`;
      state.ghost.style.top = `${event.clientY - state.grabOffsetY}px`;
    }
    const unscheduledList = state.source.closest('.unscheduled-list');
    state.dropToUnscheduled = false;
    if (unscheduledList) {
      const rect = unscheduledList.getBoundingClientRect();
      state.reorder = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (state.reorder) {
        clearDragDisplacement();
        const siblings = [...unscheduledList.querySelectorAll('.unscheduled-task')].filter(el => el !== state.source);
        const target = siblings.find(el => event.clientY < el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2);
        if (target) unscheduledList.insertBefore(state.source, target);
        else unscheduledList.append(state.source);
        state.previewTime = null;
        if (state.marker) state.marker.style.display = 'none';
        return;
      }
    }
    const unscheduledRoot = query('#unscheduled'), unscheduledRect = unscheduledRoot?.getBoundingClientRect();
    if (!unscheduledList && state.task.time && unscheduledRect && event.clientX >= unscheduledRect.left && event.clientX <= unscheduledRect.right && event.clientY >= unscheduledRect.top && event.clientY <= unscheduledRect.bottom) {
      state.dropToUnscheduled = true;
      state.reorder = false;
      clearDragDisplacement();
      state.previewTime = null;
      updateTimedDragPreview(state, event);
      return;
    }
    state.reorder = false;
    updateDragDisplacement(state, event);
    updateTimedDragPreview(state, event);
  });

  document.addEventListener('pointerup', event => {
    const state = touchDragState;
    if (!state || event.pointerId !== state.pointerId) return;
    if (state.started && !state.reorder && state.moved) updateTimedDragPreview(state, event);
    touchDragState = null;
    clearTaskDrag(state);
    gestureArbiter?.release(state.gestureId);
    const drop = resolveTaskDragDrop(state);
    if (drop.type === 'none') return;
    const list = state.source.closest('.unscheduled-list');
    if (drop.type === 'unscheduled') onDropToUnscheduled?.(state.task);
    else if (drop.type === 'time') onDropToTime?.(state.task, drop.time);
    else if (drop.type === 'reorder' && list) onReorder?.(list);
    else if (list) onCancel?.(list);
  });

  document.addEventListener('pointercancel', event => {
    const state = touchDragState;
    if (!state || event.pointerId !== state.pointerId) return;
    const list = state.source.closest('.unscheduled-list');
    touchDragState = null;
    clearTaskDrag(state);
    gestureArbiter?.release(state.gestureId);
    if (list) onCancel?.(list);
  });

  return {
    startTaskDrag,
    getTouchDragState: () => touchDragState,
    setTouchDragState: value => { touchDragState = value; },
    clearTaskDrag,
  };
}
