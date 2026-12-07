/** Keep every user entry point inert until the persisted state has loaded safely. */
export function createStorageReadinessGate(elements) {
  const targets = Array.from(elements || []).filter(Boolean);
  let ready = false;

  for (const element of targets) {
    element.inert = true;
    element.setAttribute?.('aria-busy', 'true');
  }

  return {
    isReady() {
      return ready;
    },
    release() {
      if (ready) return;
      ready = true;
      for (const element of targets) {
        element.inert = false;
        element.removeAttribute?.('aria-busy');
      }
    },
  };
}
