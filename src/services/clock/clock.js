// The only reader of time (animations, autosave timers). Logic never asks the clock (CLAUDE.md). env: the global object
// (window in a browser); tests pass a fake.
export function createClock(env = globalThis) {
  const now = () => env.performance?.now?.() ?? Date.now();
  const raf = env.requestAnimationFrame ? cb => env.requestAnimationFrame(cb) : cb => env.setTimeout(() => cb(now()), 16);
  return {
    now,
    /** fn(time) every frame until the returned stop() is called. */
    onFrame(fn) {
      let on = true;
      const tick = t => { if (!on) return; fn(t); raf(tick); };
      raf(tick);
      return () => { on = false; };
    },
    /** fn once after ms; returns cancel(). */
    after(ms, fn) { const id = env.setTimeout(fn, ms); return () => env.clearTimeout(id); },
  };
}
