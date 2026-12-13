// Event player (D3-4, docs/ui-ux-plan.md §4.5): the store has already applied a command; the player shows its events one
// after another so the map catches up — a unit walks hex by hex (Moved), a shot flies from shooter to target and bursts
// on a hit (Fired), a destroyed unit fades where it stood (UnitDestroyed), a killed man stands until his ModelKilled
// plays, falls (FALL ms, alongside the next events) and lies where he fell (the last FALLEN casualties are kept), a squad
// works while its build / repair / clearing event plays (WORK, the worker in `by`). Events without a duration take effect at once.
// It keeps a view of its own (where a moving unit is shown, units already removed from the state) and never decides an
// outcome: every result comes from the event. Time comes in through step(ms); the page drives it with services/clock.
const WORK = ['ConstructionStarted', 'StructureRebuilding', 'StructureRebuilt', 'WreckClearing', 'WreckCleared', 'Repaired', 'MineCleared'];
const MS = { Moved: 170, Fired: 380, UnitDestroyed: 450, ModelKilled: 0, ...Object.fromEntries(WORK.map(t => [t, 600])) }, FALLEN = 60, FALL = 300;

/** → { push(events, before) → started, step(ms) → started, frame(), busy(), skip() → not started, speed(n?) } */
export function createAnimator() {
  let queue = [], at = 0, speed = 1;
  let held = {};     // unit id → hex it is shown on until its queued moves play
  let ghosts = {};   // unit id → the unit as it was, shown until its UnitDestroyed plays
  let fallen = [];   // [{ unit (as it was), member, hex, facing, k (0–1 through his fall) }], oldest first
  const movesLeft = id => queue.some(e => e.type === 'Moved' && e.unit === id);
  let told = null;   // the queue head already reported as started (sound follows playback)
  const started = () => { const e = queue[0]; if (!e || e === told) return []; told = e; return [e]; };

  function finish(e) {   // the event's lasting effect on the view
    if (e.type === 'Moved') { held[e.unit] = e.to; if (!movesLeft(e.unit)) delete held[e.unit]; }
    if (e.type === 'UnitDestroyed') delete ghosts[e.unit];
    if (e.type === 'ModelKilled' && ghosts[e.unit]) ghosts[e.unit] = { ...ghosts[e.unit], members: ghosts[e.unit].members.map((m, i) => (i === e.member ? { ...m, hp: 0 } : m)) };
    if (e.type === 'ModelKilled' && e.body) fallen = [...fallen, { unit: e.body, member: e.member, hex: e.hex, facing: e.facing, k: 0 }].slice(-FALLEN);
  }

  return {
    /** Queue a command's events. before: the state the command started from (for units the command removed).
     *  → the events that happen now: those without a duration, and the first queued one if nothing was playing. */
    push(events, before) {
      const where = {};   // unit id → { hex, facing } as the events so far leave it (where a man falls)
      events = events.map(e => {
        if (e.type === 'Moved') where[e.unit] = { hex: e.to, facing: e.facing ?? where[e.unit]?.facing };
        const u = before?.units[e.unit];
        if (e.type !== 'ModelKilled' || !u) return e;
        return { ...e, body: u, hex: where[e.unit]?.hex ?? u.pos, facing: where[e.unit]?.facing ?? u.facing };
      });
      for (const e of events) {
        if (e.type === 'Moved' && !(e.unit in held)) held[e.unit] = e.from;
        if (e.type === 'UnitDestroyed' && before?.units[e.unit]) ghosts[e.unit] = before.units[e.unit];
      }
      for (const e of events.filter(x => x.type in MS)) {   // a volley (one Fired per weapon) flies as one shot
        const last = queue.at(-1);
        if (e.type === 'Fired' && last?.type === 'Fired' && last.unit === e.unit && last.target === e.target && !e.at && !last.at) queue[queue.length - 1] = { ...last, hits: last.hits + e.hits };
        else queue.push(e);
      }
      return [...events.filter(x => !(x.type in MS)), ...started()];
    },
    /** Advance playback by ms. → the events that started playing meanwhile. */
    step(ms) {
      ms = Math.max(0, ms);   // a frame stamped before the playback start (requestAnimationFrame vs now) must not run time back
      at += ms * speed;
      for (const f of fallen) if (f.k < 1) f.k = Math.min(1, f.k + (ms * speed) / FALL);
      const out = [];
      while (queue.length && at >= MS[queue[0].type]) { at -= MS[queue[0].type]; finish(queue.shift()); out.push(...started()); }
      if (!queue.length) at = 0;
      return out;
    },
    /**
     * What to draw now: pos { unit: { from, to, k, facing? } } (k 0–1 along the step), ghosts [{ unit, alpha }],
     * shot { unit, target (id) | at (hex), k, hit, weapon? (id) } or null, standing { unit: [member index] } (killed, shown alive until
     * their ModelKilled plays), fallen [{ unit, member, hex, facing, k }] (casualties where they fell; k < 1 while falling),
     * work { unit, k, sweep? } or null (the squad working now; sweep while it clears a mine), focus { hex } | { unit }: where the current event happens
     * (the camera follows it), or null.
     */
    frame() {
      const e = queue[0], k = e ? (MS[e.type] ? Math.min(1, at / MS[e.type]) : 1) : 0, pos = {}, standing = {};
      for (const q of queue) if (q.type === 'ModelKilled') (standing[q.unit] ??= []).push(q.member);
      for (const [id, h] of Object.entries(held)) pos[id] = { from: h, to: h, k: 0 };
      if (e?.type === 'Moved') pos[e.unit] = { from: e.from, to: e.to, k, facing: e.facing };
      const ghostList = Object.values(ghosts).map(u => ({ unit: u, alpha: e?.type === 'UnitDestroyed' && e.unit === u.id ? 1 - k : 1 }));
      let shot = null;
      if (e?.type === 'Fired') shot = { unit: e.unit, target: e.target ?? null, at: e.at ?? e.hex ?? null, k, hit: e.hits > 0, ...(e.weapon ? { weapon: e.weapon } : {}) };
      const work = WORK.includes(e?.type) ? { unit: e.by ?? e.unit, k, ...(e.type === 'MineCleared' ? { sweep: true } : {}) } : null;
      const focus = !e ? null : e.type === 'Moved' ? { hex: e.to } : e.type === 'Fired' ? (e.target ? { unit: e.target } : { hex: e.at ?? e.hex }) : { unit: work?.unit ?? e.unit };
      return { pos, ghosts: ghostList, shot, standing, fallen, work, focus };
    },
    busy: () => queue.length > 0 || fallen.some(f => f.k < 1),
    /** Jump to the end: everything shown where the state has it. → the events that had not started. */
    skip() { const rest = queue.filter(e => e !== told); for (const e of queue) if (e.type === 'ModelKilled') finish(e); for (const f of fallen) f.k = 1; queue = []; at = 0; held = {}; ghosts = {}; return rest; },
    speed(n) { if (n) speed = n; return speed; },
  };
}
