// Event player (D3-4, docs/ui-ux-plan.md §4.5): the store has already applied a command; the player shows its events one
// after another so the map catches up — a unit walks hex by hex (Moved), a shot flies from shooter to target and bursts
// on a hit (Fired), a destroyed unit fades where it stood (UnitDestroyed). Events without a duration take effect at once.
// It keeps a view of its own (where a moving unit is shown, units already removed from the state) and never decides an
// outcome: every result comes from the event. Time comes in through step(ms); the page drives it with services/clock.
const MS = { Moved: 170, Fired: 380, UnitDestroyed: 450 };

/** → { push(events, before), step(ms), frame(), busy(), skip(), speed(n?) } */
export function createAnimator() {
  let queue = [], at = 0, speed = 1;
  let held = {};     // unit id → hex it is shown on until its queued moves play
  let ghosts = {};   // unit id → the unit as it was, shown until its UnitDestroyed plays
  const movesLeft = id => queue.some(e => e.type === 'Moved' && e.unit === id);

  function finish(e) {   // the event's lasting effect on the view
    if (e.type === 'Moved') { held[e.unit] = e.to; if (!movesLeft(e.unit)) delete held[e.unit]; }
    if (e.type === 'UnitDestroyed') delete ghosts[e.unit];
  }

  return {
    /** Queue a command's events. before: the state the command started from (for units the command removed). */
    push(events, before) {
      for (const e of events) {
        if (e.type === 'Moved' && !(e.unit in held)) held[e.unit] = e.from;
        if (e.type === 'UnitDestroyed' && before?.units[e.unit]) ghosts[e.unit] = before.units[e.unit];
      }
      for (const e of events.filter(x => MS[x.type])) {   // a volley (one Fired per weapon) flies as one shot
        const last = queue.at(-1);
        if (e.type === 'Fired' && last?.type === 'Fired' && last.unit === e.unit && last.target === e.target && !e.at && !last.at) queue[queue.length - 1] = { ...last, hits: last.hits + e.hits };
        else queue.push(e);
      }
    },
    step(ms) {
      at += ms * speed;
      while (queue.length && at >= MS[queue[0].type]) { at -= MS[queue[0].type]; finish(queue.shift()); }
      if (!queue.length) at = 0;
    },
    /**
     * What to draw now: pos { unit: { from, to, k, facing? } } (k 0–1 along the step), ghosts [{ unit, alpha }],
     * shot { unit, target (id) | at (hex), k, hit } or null, focus { hex } | { unit }: where the current event happens
     * (the camera follows it), or null.
     */
    frame() {
      const e = queue[0], k = e ? Math.min(1, at / MS[e.type]) : 0, pos = {};
      for (const [id, h] of Object.entries(held)) pos[id] = { from: h, to: h, k: 0 };
      if (e?.type === 'Moved') pos[e.unit] = { from: e.from, to: e.to, k, facing: e.facing };
      const ghostList = Object.values(ghosts).map(u => ({ unit: u, alpha: e?.type === 'UnitDestroyed' && e.unit === u.id ? 1 - k : 1 }));
      let shot = null;
      if (e?.type === 'Fired') shot = { unit: e.unit, target: e.target ?? null, at: e.at ?? e.hex ?? null, k, hit: e.hits > 0 };
      const focus = !e ? null : e.type === 'Moved' ? { hex: e.to } : e.type === 'Fired' ? (e.target ? { unit: e.target } : { hex: e.at ?? e.hex }) : { unit: e.unit };
      return { pos, ghosts: ghostList, shot, focus };
    },
    busy: () => queue.length > 0,
    /** Jump to the end: everything shown where the state has it. */
    skip() { queue = []; at = 0; held = {}; ghosts = {}; },
    speed(n) { if (n) speed = n; return speed; },
  };
}
