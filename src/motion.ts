// Animation timing shared by the pages.

/** Whether the phone asks for less motion: then drawings jump between key poses instead of moving. */
export const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Calls `cb` on the next frame; returns a cancel function. */
export function nextFrame(cb: (now: number) => void): () => void {
  if (typeof requestAnimationFrame === 'function') {
    const id = requestAnimationFrame(cb);
    return () => cancelAnimationFrame(id);
  }
  const id = setTimeout(() => cb(performance.now()), 16);
  return () => clearTimeout(id);
}

/**
 * Calls `tick` every frame with the seconds since the last one, until it returns false or
 * the returned stop function is called.
 */
export function everyFrame(tick: (dt: number) => boolean): () => void {
  let last = performance.now();
  let stopped = false;
  let cancel = () => {};
  const loop = (now: number) => {
    if (stopped) return;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (tick(dt)) cancel = nextFrame(loop);
  };
  cancel = nextFrame(loop);
  return () => {
    stopped = true;
    cancel();
  };
}
