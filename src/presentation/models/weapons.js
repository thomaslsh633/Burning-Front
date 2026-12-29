// Small arms (D7-2g, docs/character-plan.md §4): the unit data's weapon ids mapped to models (data/art/small-arms.json),
// each built from gear.js shapes and shared parts in the §4.1 frame and placed where a pose puts the weapon.
import { euler, solid } from './gear.js';

const mul = (R, v) => [0, 1, 2].map(r => R[r * 3] * v[0] + R[r * 3 + 1] * v[1] + R[r * 3 + 2] * v[2]);

/** The model id for weapon id `id` (table = data/art/small-arms.json): the first rule of `weapons` that matches. */
export function weaponFor(table, id) {
  const rule = table.weapons.find(r => new RegExp(r.match).test(id));
  if (!rule || !table.models[rule.model]) throw new Error(`no small-arms model for ${id}`);
  return rule.model;
}

/**
 * Model `model` added to mesh M in the weapon frame { R, h } (poseFor's `weapon`: R turns the §4.1 frame into model
 * space, h is its origin) scaled by k (the man's height scale). Shapes and parts placed as in gear.js.
 */
export function addWeapon(M, table, model, { R, h }, k = 1) {
  const m = table.models[model];
  if (!m) throw new Error(`no small-arms model ${model}`);
  const mats = {};
  for (const pl of [{ shapes: m.shapes ?? [] }, ...(m.parts ?? [])]) {
    const shapes = pl.shapes ?? table.parts[pl.part]?.shapes;
    if (!shapes) throw new Error(`${model}: no part ${pl.part}`);
    const PR = euler(pl.rot), at = pl.at ?? [0, 0, 0];
    for (const sh of shapes) {
      const g = solid(sh), hex = table.paint[sh.paint];
      if (!g || !hex) throw new Error(`${model}: a shape is no box or lathe, or has no paint ${sh.paint}`);
      const col = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) * (sh.shade ?? 1)), SR = euler(sh.rot);
      const mat = (mats[sh.paint] ??= M.mat([128, 128, 128], { spec: sh.paint === 'metal' ? 0.35 : 0.1, noise: 0.15, dirt: 0.1 }));
      for (const y of sh.mirror ? [1, -1] : [1]) {
        const fl = v => [v[0], v[1] * y, v[2]];
        const Pv = [], Nv = [];   // each vertex once: a corner is shared by several triangles
        const P = i => (Pv[i] ??= mul(R, fl(mul(PR, mul(SR, g.P.slice(i * 3, i * 3 + 3)).map((x, e) => x + (sh.at?.[e] ?? 0))).map((x, e) => x + at[e]))).map((x, e) => (x + h[e]) * k));
        const N = i => (Nv[i] ??= mul(R, fl(mul(PR, mul(SR, g.N.slice(i * 3, i * 3 + 3))))));
        for (let t = 0; t < g.I.length; t += 3) { const [a, b, c] = [g.I[t], g.I[t + 1], g.I[t + 2]]; M.tri(P(a), P(b), P(c), N(a), N(b), N(c), mat, col, col, col); }
      }
    }
  }
}
