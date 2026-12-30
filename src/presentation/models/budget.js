// How sprites get baked (docs/performance-plan.md steps 1–2). Every sprite maker (soldiers, vehicles, guns, props,
// structures, line pieces) asks through one object, bake(make, job): `make` bakes the sprite here, `job` describes it as
// plain data for the bake worker (bake-worker.js). Two kinds share that interface:
// - createBakeBudget: bakes here, at most `ms` a frame (the first bake of a frame always runs, so every frame makes progress);
// - createBakeQueue: posts the job to the worker (a few at a time) and returns nothing until its sprite comes back, then
//   wakes the page.
// A maker refused a sprite draws what it already has (a nearby angle, the man's last look) or nothing; missed() counts
// refusals, so a cache drawn while one was refused knows to draw again.

/** { ms (Infinity: never refuse), now() } → { startFrame(), bake(make) → make()'s value or undefined when refused, pending(), missed() } */
export function createBakeBudget({ ms = 8, now = () => performance.now() } = {}) {
  let spent = 0, baked = 0, refused = false, misses = 0;
  return {
    startFrame() { spent = 0; baked = 0; refused = false; },
    bake(make) {
      if (baked && spent >= ms) { refused = true; misses++; return undefined; }
      const t0 = now(), v = make();
      baked++; spent += now() - t0;
      return v;
    },
    /** whether this frame refused a bake: draw another frame */
    pending: () => refused,
    missed: () => misses,
  };
}

// sprites back from the worker that no maker has asked for again yet (a zoom changed the bake scale meanwhile)
const UNCLAIMED = 2000;
// jobs out at the worker at once, by class: few, so what a frame no longer shows (a walk frame gone by) is never baked,
// and the ground's props and buildings always have a slot of their own beside the units
const SLOTS = { units: 2, terrain: 1 }, UNITS = new Set(['shape', 'part', 'figure']);

/**
 * The bake worker's queue. A frame's misses are wanted; endFrame() posts them (units first in the order asked, then the
 * rest) into the free slots with post(job) (job: { kind, key, … }); what does not fit is asked for again by a later frame
 * if still shown. receive({ kind, key, sprite | error }) takes the worker's answer and calls wake() (draw a frame: the
 * maker that asked takes the sprite then). A job the worker failed is baked here instead, through `local`, so its error
 * shows where it would have without a worker; lost() (the worker itself failed) does that for every job. A bake without
 * a job always runs through `local`. terrainNews(): whether drawing the ground's props, buildings and line pieces again
 * could change anything (one came back since last asked, or none is on its way, so its misses must be asked again).
 * → the budget's interface plus endFrame(), terrainNews(), receive(msg), lost()
 */
export function createBakeQueue({ post, wake = () => {}, local = createBakeBudget() }) {
  const asked = new Map(), ready = new Map(), failed = new Set(), wanted = { units: new Map(), terrain: new Map() };
  let misses = 0, gone = false, landed = 0;
  const id = job => `${job.kind}|${job.key}`, classOf = kind => (UNITS.has(kind) ? 'units' : 'terrain');
  const out = c => { let n = 0; for (const x of asked.values()) if (x === c) n++; return n; };
  return {
    startFrame: local.startFrame,
    endFrame() {
      for (const c of ['units', 'terrain']) {
        let free = SLOTS[c] - out(c);
        for (const [k, job] of wanted[c]) { if (free-- <= 0) break; asked.set(k, c); post(job); }
        wanted[c].clear();
      }
    },
    bake(make, job) {
      const k = job && id(job);
      if (!job || gone || failed.delete(k)) return local.bake(make);
      if (ready.has(k)) { const v = ready.get(k); ready.delete(k); return v; }
      if (!asked.has(k)) wanted[classOf(job.kind)].set(k, job);
      misses++;
      return undefined;
    },
    pending: local.pending,
    missed: () => misses + local.missed(),
    terrainNews() { const news = landed > 0 || out('terrain') === 0; landed = 0; return news; },
    receive({ kind, key, sprite, error }) {
      const k = id({ kind, key }), c = asked.get(k);
      if (!c) return;
      asked.delete(k);
      if (c === 'terrain') landed++;
      if (error) failed.add(k);
      else { ready.set(k, sprite); if (ready.size > UNCLAIMED) ready.delete(ready.keys().next().value); }
      wake();
    },
    lost() { gone = true; asked.clear(); wake(); },
  };
}
