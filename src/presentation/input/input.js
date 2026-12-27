// Raw pointer and key events → intents: tap → tapHex (off the map: tapOutside), one-finger / mouse drag → dragHex (each new hex under the pointer; the
// turn stage aims with it) and, once it moved past STILL_PX, pan { dx, dy } (CSS px since the last move; 2026-12-11: the board
// scrolls by it outside the turn stage) and no tap at the end, a press held still for LONG_MS → longPress (and no tap), mouse
// wheel and two-finger pinch → zoom (continuous), two-finger twist → rotate by the twist's own angle (continuous). Keys
// (attachKeys): docs/ui-ux-plan.md §5.3. The canvas takes every touch itself (touch-action none). toHex(x, y) → { c, r } | null
// is the view's pixel-to-hex mapping; the input never decides what an intent means.

const LONG_MS = 450, STILL_PX = 10, TWIST_DEG = 1, PINCH = 1.01;

/** canvas: the element; toHex: view mapping; onIntent(intent). Returns a detach function. */
export function attach(canvas, toHex, onIntent) {
  const down = new Map();   // pointerId → position
  let pinch = null;          // { start distance, last factor, angle of the last twist step } while two fingers are down
  let dragged = null;        // last hex key sent as dragHex
  let press = null;          // { timer, x, y, fired } for the long press of a single pointer
  let moved = false;         // the single pointer went past STILL_PX: a drag, not a tap
  const hexOf = e => { const box = canvas.getBoundingClientRect(); return toHex((e.clientX - box.left) * (canvas.width / box.width), (e.clientY - box.top) * (canvas.height / box.height)); };
  const two = () => [...down.values()];
  const dist = () => { const [a, b] = two(); return Math.hypot(a.x - b.x, a.y - b.y); };
  const angle = () => { const [a, b] = two(); return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI; };
  const endPress = () => { if (press) clearTimeout(press.timer); };
  const onDown = e => {
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    endPress(); press = null; moved = false;
    if (down.size === 1) {
      const h = hexOf(e);
      press = { x: e.clientX, y: e.clientY, fired: false, timer: setTimeout(() => { if (h && press) { press.fired = true; onIntent({ type: 'longPress', c: h.c, r: h.r }); } }, LONG_MS) };
    }
    if (down.size === 2) pinch = { d0: dist(), sent: 1, a0: angle() };
  };
  const onMove = e => {
    const last = down.get(e.pointerId);
    if (!last) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (press && !press.fired && Math.hypot(e.clientX - press.x, e.clientY - press.y) > STILL_PX) { endPress(); press = null; moved = true; }
    if (down.size === 1) {
      if (moved) onIntent({ type: 'pan', dx: e.clientX - last.x, dy: e.clientY - last.y });
      const h = hexOf(e);
      if (h && `${h.c},${h.r}` !== dragged) { dragged = `${h.c},${h.r}`; onIntent({ type: 'dragHex', c: h.c, r: h.r }); }
    }
    if (pinch && down.size === 2) {
      const f = dist() / pinch.d0;
      if (Math.abs(Math.log(f / pinch.sent)) > Math.log(PINCH)) { onIntent({ type: 'zoom', factor: f / pinch.sent }); pinch.sent = f; }
      const turn = ((angle() - pinch.a0 + 540) % 360) - 180;
      if (Math.abs(turn) >= TWIST_DEG) { onIntent({ type: 'rotate', deg: turn }); pinch.a0 = angle(); }
    }
  };
  const onUp = e => {
    const wasPinch = pinch != null, long = press?.fired;
    endPress(); press = null;
    down.delete(e.pointerId);
    dragged = null;
    if (down.size < 2) pinch = down.size ? pinch : null;
    if (wasPinch || long || moved || e.type === 'pointercancel') return;
    const h = hexOf(e);
    onIntent(h ? { type: 'tapHex', c: h.c, r: h.r } : { type: 'tapOutside' });
  };
  const onWheel = e => { e.preventDefault(); onIntent({ type: 'zoom', factor: Math.exp(-e.deltaY * 0.0015) }); };   // trackpads send small steps
  const onMenu = e => e.preventDefault();   // a long press opens the inspect card, not the browser menu
  const events = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onUp, wheel: onWheel, contextmenu: onMenu };
  for (const [k, f] of Object.entries(events)) canvas.addEventListener(k, f, k === 'wheel' ? { passive: false } : undefined);
  return () => { endPress(); for (const [k, f] of Object.entries(events)) canvas.removeEventListener(k, f); };
}

/** Keyboard (PC, docs/ui-ux-plan.md §5.3): key → intent. */
export const KEYS = {
  ' ': { type: 'tapButton', id: 'end' }, Tab: { type: 'tapButton', id: 'next' }, a: { type: 'tapButton', id: 'attack' },
  z: { type: 'tapButton', id: 'undo' }, l: { type: 'tapButton', id: 'roster' }, Escape: { type: 'back' }, q: { type: 'rotate', step: -1 }, e: { type: 'rotate', step: 1 },
  '+': { type: 'zoom', factor: 1.25 }, '=': { type: 'zoom', factor: 1.25 }, '-': { type: 'zoom', factor: 0.8 },
};

/** target: the document (or window); onIntent(intent). Keys typed into a field are left alone. Returns a detach function. */
export function attachKeys(target, onIntent) {
  const onKey = e => {
    const intent = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!intent || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    e.preventDefault(); onIntent(intent);
  };
  target.addEventListener('keydown', onKey);
  return () => target.removeEventListener('keydown', onKey);
}
