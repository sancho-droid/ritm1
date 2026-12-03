/**
 * One owner per physical gesture. Once an axis or drag is selected it remains
 * locked until the matching pointer/touch sequence ends or is cancelled.
 */
export function createGestureArbiter({ threshold = 16, axisRatio = 1.15 } = {}) {
  let active = null;
  function begin(id) {
    if (active) return active.id === id ? active : null;
    active = { id, mode: 'pending' };
    return active;
  }
  function get(id) {
    return active && (id === undefined || active.id === id) ? active : null;
  }
  function claim(id, mode) {
    if (!active || active.id !== id) return false;
    if (active.mode === mode) return true;
    if (active.mode !== 'pending') return false;
    active.mode = mode;
    return true;
  }
  function resolve(id, deltaX, deltaY) {
    if (!active || active.id !== id) return null;
    if (active.mode !== 'pending') return active.mode;
    if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY) ||
        Math.hypot(deltaX, deltaY) < threshold) return 'pending';
    const x = Math.abs(deltaX), y = Math.abs(deltaY);
    if (y > x * axisRatio) active.mode = 'vertical';
    else if (x > y * axisRatio) active.mode = 'horizontal';
    else active.mode = 'vertical'; // Ambiguous diagonals default to the native vertical scroll axis.
    return active.mode;
  }
  function release(id) {
    if (!active || (id !== undefined && active.id !== id)) return null;
    const finished = active;
    active = null;
    return finished;
  }
  return { begin, get, claim, resolve, release };
}
