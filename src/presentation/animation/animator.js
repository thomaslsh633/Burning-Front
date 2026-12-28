// Event player (D3-4, docs/ui-ux-plan.md §4.5): the store has already applied a command; the player shows its events one
// after another so the map catches up — a unit walks hex by hex (Moved), a shot flies from shooter to target and bursts
// on a hit (Fired), a destroyed unit fades where it stood (UnitDestroyed), a killed man stands until his ModelKilled
// plays, falls (FALL ms, alongside the next events) and lies where he fell (the last FALLEN casualties are kept), a squad
// works while its build / repair / clearing event plays (WORK, the worker in `by`). Events without a duration take effect at once.
// Effects (T7) run on their own clock alongside the queue: a shot's impact where it lands (from when its Fired ends; the
// last IMPACTS are kept, so explosions leave their scorch) and a step's trail (from when its Moved starts); `live()` is
// true while any is young (LIVE ms), so the page keeps drawing after the queue empties without holding up input.
// It keeps a view of its own (where a moving unit is shown, units already removed from the state) and never decides an
// outcome: every result comes from the event. Time comes in through step(ms); the page drives it with services/clock.
// With game data a mover plays at its weight class (motion.js, v207): its time per hex, its turns animated at its turning
// speed (a step that changes the facing turns first, a Turned event plays as a turn), a long move sped up to fit its cap.
// Without data a step plays MS.Moved and a turn snaps.
import { MOTION, motionClass } from './motion.js';

const WORK = ['ConstructionStarted', 'StructureRebuilding', 'StructureRebuilt', 'WreckClearing', 'WreckCleared', 'Repaired', 'MineCleared'];
const MS = { Moved: 170, Fired: 380, UnitDestroyed: 450, ModelKilled: 0, ...Object.fromEntries(WORK.map(t => [t, 600])) }, FALLEN = 60, FALL = 300;
export const LIVE = 1400;   // ms an effect is drawn for (the renderer's bursts, up to 300 ms apart and 1000 ms long, and trails end within it)
const IMPACTS = 40;
const turnBy = (a, b) => { const d = ((((b - a) % 6) + 9) % 6) - 3; return d === -3 ? 3 : d; };   // the shorter way round, in 60° steps
const around = (a, d, k) => (((a + d * k) % 6) + 6) % 6;   // facing k of the way through a turn of d steps
const durOf = e => e.dur ?? MS[e.type];
const timed = e => e.type in MS || e.dur > 0;   // played in the queue (else it takes effect at once)

/** { data } (optional: movers play at their weight class) → { push(events, before) → started, step(ms) → started, frame(), busy(), live(), skip() → not started, speed(n?) } */
export function createAnimator({ data = null } = {}) {
  let queue = [], at = 0, speed = 1;
  let held = {};     // unit id → { hex, facing } it is shown at until its queued moves and turns play
  let ghosts = {};   // unit id → the unit as it was, shown until its UnitDestroyed plays
  let fallen = [];   // [{ unit (as it was), member, hex, facing, k (0–1 through his fall) }], oldest first
  const movesLeft = id => queue.some(e => (e.type === 'Moved' || e.type === 'Turned') && e.unit === id);
  let impacts = [];   // [{ unit, target, hex, weapon, shots, hits, seed, ms }]: shots landed, newest last (the last IMPACTS)
  let trails = [];    // [{ unit, from, to, dur, ms }]: steps walked or driven in the last LIVE ms
  let seed = 0;
  let told = null;   // the queue head already reported as started (sound follows playback)
  const started = () => {
    const e = queue[0]; if (!e || e === told) return [];
    told = e;
    if (e.type === 'Moved') trails.push({ unit: e.unit, from: e.from, to: e.to, dur: durOf(e) - (e.turnMs ?? 0), ms: Math.min(LIVE, at) - (e.turnMs ?? 0) });   // it began `at` ago, driving once it has turned
    return [e];
  };

  function finish(e) {   // the event's lasting effect on the view
    if (e.type === 'Moved' || e.type === 'Turned') {
      held[e.unit] = e.type === 'Moved' ? { hex: e.to, facing: e.facing ?? held[e.unit]?.facing } : { hex: held[e.unit].hex, facing: e.to };
      if (!movesLeft(e.unit)) delete held[e.unit];
    }
    if (e.type === 'UnitDestroyed') delete ghosts[e.unit];
    if (e.type === 'ModelKilled' && ghosts[e.unit]) ghosts[e.unit] = { ...ghosts[e.unit], members: ghosts[e.unit].members.map((m, i) => (i === e.member ? { ...m, hp: 0 } : m)) };
    if (e.type === 'ModelKilled' && e.body) fallen = [...fallen, { unit: e.body, member: e.member, hex: e.hex, facing: e.facing, k: 0 }].slice(-FALLEN);
    if (e.type === 'Fired' && e.lands) for (const v of e.volley ?? [e])   // one impact per weapon of a volley
      impacts = [...impacts, { unit: e.unit, target: e.target ?? null, hex: e.lands, weapon: v.weapon ?? null, shots: v.shots ?? 1, hits: v.hits ?? 0, seed: ++seed, ms: Math.min(LIVE, at) }].slice(-IMPACTS);   // it landed `at` ago
  }

  return {
    /** Queue a command's events. before: the state the command started from (for units the command removed).
     *  → the events that happen now: those without a duration, and the first queued one if nothing was playing. */
    push(events, before) {
      const where = {};   // unit id → { hex, facing } as the events so far leave it (where a man falls)
      events = events.map(e => {
        if (e.type === 'Moved') where[e.unit] = { hex: e.to, facing: e.facing ?? where[e.unit]?.facing };
        if (e.type === 'Fired') return { ...e, lands: e.at ?? e.hex ?? where[e.target]?.hex ?? before?.units[e.target]?.pos ?? null };   // where it lands
        const u = before?.units[e.unit];
        if (e.type !== 'ModelKilled' || !u) return e;
        return { ...e, body: u, hex: where[e.unit]?.hex ?? u.pos, facing: where[e.unit]?.facing ?? u.facing };
      });
      const faced = {}, total = {};   // unit id → facing as the events so far leave it; → the ms its moves and turns take
      events = events.map(e => {   // weight class: each step's and turn's time (turning first), before the cap
        if (e.type !== 'Moved' && e.type !== 'Turned') return e;
        const u = before?.units[e.unit], c = data && u ? MOTION[motionClass(u, data)] : null;
        const was = e.type === 'Turned' ? e.from : faced[e.unit] ?? u?.facing, now = e.type === 'Turned' ? e.to : e.facing ?? was;
        faced[e.unit] = now;
        if (!c) return e;
        const turn = was == null || now == null ? 0 : turnBy(was, now), turnMs = (Math.abs(turn) * 60 * 1000) / c.dps;
        const dur = turnMs + (e.type === 'Moved' ? c.ms : 0);
        total[e.unit] = (total[e.unit] ?? 0) + dur;
        return { ...e, face0: was, turn, turnMs, dur, cap: c.cap };
      });
      events = events.map(e => (e.dur > 0 && total[e.unit] > e.cap ? { ...e, dur: (e.dur * e.cap) / total[e.unit], turnMs: (e.turnMs * e.cap) / total[e.unit] } : e));   // a long move fits its cap
      for (const e of events) {
        if ((e.type === 'Moved' || (e.type === 'Turned' && timed(e))) && !(e.unit in held)) {
          const u = before?.units[e.unit];
          held[e.unit] = { hex: e.type === 'Moved' ? e.from : u.pos, facing: e.face0 ?? u?.facing };
        }
        if (e.type === 'UnitDestroyed' && before?.units[e.unit]) ghosts[e.unit] = before.units[e.unit];
      }
      for (const e of events.filter(timed)) {   // a volley (one Fired per weapon) flies as one shot
        const last = queue.at(-1);
        const part = x => ({ weapon: x.weapon, shots: x.shots, hits: x.hits });
        if (e.type === 'Fired' && last?.type === 'Fired' && last.unit === e.unit && last.target === e.target && !e.at && !last.at) queue[queue.length - 1] = { ...last, hits: last.hits + e.hits, volley: [...(last.volley ?? [part(last)]), part(e)] };
        else queue.push(e);
      }
      return [...events.filter(x => !timed(x)), ...started()];
    },
    /** Advance playback by ms. → the events that started playing meanwhile. */
    step(ms) {
      ms = Math.max(0, ms);   // a frame stamped before the playback start (requestAnimationFrame vs now) must not run time back
      at += ms * speed;
      for (const f of fallen) if (f.k < 1) f.k = Math.min(1, f.k + (ms * speed) / FALL);
      for (const x of [...impacts, ...trails]) x.ms = Math.min(LIVE, x.ms + ms * speed);
      trails = trails.filter(t => t.ms < LIVE);
      const out = [];
      while (queue.length && at >= durOf(queue[0])) { at -= durOf(queue[0]); finish(queue.shift()); out.push(...started()); }
      if (!queue.length) at = 0;
      return out;
    },
    /**
     * What to draw now: pos { unit: { from, to, k, facing? } } (k 0–1 along the step; facing between two directions while
     * it turns, 0–6), ghosts [{ unit, alpha }],
     * shot { unit, target (id) | at (hex), k, hit, weapon? (id) } or null, standing { unit: [member index] } (killed, shown alive until
     * their ModelKilled plays), owner { unit: team } (the team such a unit had when they were killed: a gun whose crew the shot
     * killed has none in the state, its crew still shows in its side's uniform), fallen [{ unit, member, hex, facing, k }] (casualties where they fell; k < 1 while falling),
     * work { unit, k, sweep? } or null (the squad working now; sweep while it clears a mine), focus { hex } | { unit }: where the current event happens
     * (the camera follows it), or null; impacts [{ unit, target, hex, weapon, shots, hits, seed, ms }] (shots landed, ms since,
     * LIVE once over; the renderer draws the burst and any scorch it leaves), trails [{ unit, from, to, dur, ms }] (steps, ms since each began).
     */
    frame() {
      const e = queue[0], k = e ? (durOf(e) ? Math.min(1, at / durOf(e)) : 1) : 0, pos = {}, standing = {}, owner = {};
      for (const q of queue) if (q.type === 'ModelKilled') { (standing[q.unit] ??= []).push(q.member); if (q.body) owner[q.unit] = q.body.team; }
      for (const [id, h] of Object.entries(held)) pos[id] = { from: h.hex, to: h.hex, k: 0, ...(h.facing == null ? {} : { facing: h.facing }) };
      if (e?.type === 'Moved') {
        const t = e.turnMs ?? 0, turning = at < t;
        pos[e.unit] = { from: e.from, to: e.to, k: turning ? 0 : Math.min(1, (at - t) / (durOf(e) - t)), facing: turning ? around(e.face0, e.turn, at / t) : e.facing };
      }
      if (e?.type === 'Turned') pos[e.unit] = { from: held[e.unit].hex, to: held[e.unit].hex, k: 0, facing: around(e.from, e.turn, k) };
      const ghostList = Object.values(ghosts).map(u => ({ unit: u, alpha: e?.type === 'UnitDestroyed' && e.unit === u.id ? 1 - k : 1 }));
      let shot = null;
      if (e?.type === 'Fired') shot = { unit: e.unit, target: e.target ?? null, at: e.at ?? e.hex ?? null, k, hit: e.hits > 0, ...(e.weapon ? { weapon: e.weapon } : {}) };
      const work = WORK.includes(e?.type) ? { unit: e.by ?? e.unit, k, ...(e.type === 'MineCleared' ? { sweep: true } : {}) } : null;
      const focus = !e ? null : e.type === 'Moved' ? { hex: e.to } : e.type === 'Fired' ? (e.target ? { unit: e.target } : { hex: e.at ?? e.hex }) : { unit: work?.unit ?? e.unit };
      return { pos, ghosts: ghostList, shot, standing, owner, fallen, work, focus, impacts: impacts.map(x => ({ ...x })), trails: trails.map(x => ({ ...x })) };
    },
    busy: () => queue.length > 0 || fallen.some(f => f.k < 1),
    live() { return this.busy() || impacts.some(x => x.ms < LIVE) || trails.length > 0; },
    /** Jump to the end: everything shown where the state has it. → the events that had not started. */
    skip() {
      const rest = queue.filter(e => e !== told);
      for (const e of queue) if (['ModelKilled', 'Fired'].includes(e.type)) finish(e);
      for (const f of fallen) f.k = 1;
      for (const x of impacts) x.ms = LIVE;   // bursts over; their scorch stays
      queue = []; at = 0; held = {}; ghosts = {}; trails = [];
      return rest;
    },
    speed(n) { if (n) speed = n; return speed; },
  };
}
