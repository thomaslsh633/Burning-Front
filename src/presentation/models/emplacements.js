// Unit structures built in code (structure batch 3, docs/structure-model-plan.md §4, docs/structure-references.md): the
// German concrete weapon pits of the Tobruk family from TM-E 30-451 (US War Department, 1945), chapter V: the Vf 58c
// Ringstand (Fig. 2: 3.71 × 2.34 m in plan, neck opening 0.81 m, walls 0.38 m) bare, with an MG 42 on its ring rail, a
// periscope and frame aerial, or a crank mast; the mortar Tobruk (Fig. 3: opening 1.98 m) with a GrW 34; and a PaK 40
// behind a concrete parapet with Type 630's embrasure (±32°30′, Fig. 5). Model space as team-weapons.js (x toward the
// unit's facing, y left, z up, metres), the origin on the ground at the structure's middle. Only the roof slab, flush with
// the ground, and the neck show; a pit is its inner wall down to a dark floor (FLOOR) as deep as the map's 35° view can
// see past the slab's nearest edge (deeper, the wall nearest the viewer would show beyond the slab), and what stands in it
// ends there (guns here, men by sprites.js: a rider is cut at the model's lowest point). A builder takes the side's
// palette (paletteOf).
import { Mesh } from './bake.js';
import { TEAM_WEAPONS, mg42Body } from './team-weapons.js';
import { VEHICLES } from './vehicles.js';
import { beam } from './props.js';

const SLAB = 0.10, I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const materials = M => ({
  con: M.mat([158, 154, 144], { spec: .04, noise: 1.4 }), wall: M.mat([110, 107, 99], { spec: .02, noise: 1.2, shadow: false, dirt: 0 }),
  pit: M.mat([36, 35, 32], { noise: .3, shadow: false, dirt: 0 }), steel: M.mat([60, 62, 58], { spec: .3, noise: .5 }), black: M.mat([22, 24, 26], { shadow: false, noise: 0 }),
  glass: M.mat([168, 182, 178], { spec: .9, shadow: false, noise: 0 }), rope: M.mat([150, 138, 108], { spec: .02, noise: .6 }),
});
const ring = (n, r, c = [0, 0], a0 = 0) => Array.from({ length: n }, (_, k) => { const a = a0 + (k / n) * 2 * Math.PI; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });

/** How far from c along direction d the convex polygon's edge is. */
function hit(poly, c, d) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], e = [q[0] - p[0], q[1] - p[1]], den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-12) continue;
    const w = [p[0] - c[0], p[1] - c[1]], t = (w[0] * e[1] - w[1] * e[0]) / den, u = (w[0] * d[1] - w[1] * d[0]) / den;
    if (t > 1e-9 && u > -1e-9 && u < 1 + 1e-9) best = Math.min(best, t);
  }
  return best;
}
/** A flat top at height z over the convex polygon `outer`, round the convex hole `hole` (both seen from c inside the hole):
 *  fanned along rays from c through every corner of both, so neither edge is cut. */
function topWithHole(M, outer, hole, c, z, m) {
  const as = [...outer, ...hole].map(p => Math.atan2(p[1] - c[1], p[0] - c[0])).sort((a, b) => a - b);
  const at = (poly, a) => { const d = [Math.cos(a), Math.sin(a)], t = hit(poly, c, d); return [c[0] + d[0] * t, c[1] + d[1] * t, z]; };
  for (let i = 0; i < as.length; i++) {
    const a0 = as[i], a1 = i + 1 < as.length ? as[i + 1] : as[0] + 2 * Math.PI;
    if (a1 - a0 > 1e-9) M.quad(at(hole, a0), at(hole, a1), at(outer, a1), at(outer, a0), m, [c[0], c[1], z - 1]);
  }
}
/** A flat top at height z over a convex outline. */
function top(M, poly, z, m) {
  const c = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]), up = [0, 0, 1];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; M.tri([c[0], c[1], z], [p[0], p[1], z], [q[0], q[1], z], up, up, up, m); });
}
/** The upright sides of a convex outline from the ground to z (a slab's edge). */
function sides(M, poly, z, m) {
  const c = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]);
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; M.quad([p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], z], [p[0], p[1], z], m, [c[0], c[1], z / 2]); });
}
/** A pit's inside under a convex opening: its wall from z0 down to `floor`, then the dark floor (seen from above only). */
function well(M, K, hole, z0, floor) {
  const c = hole.reduce((s, p) => [s[0] + p[0] / hole.length, s[1] + p[1] / hole.length], [0, 0]);
  hole.forEach((p, i) => { const q = hole[(i + 1) % hole.length]; M.quad([p[0], p[1], floor], [q[0], q[1], floor], [q[0], q[1], z0], [p[0], p[1], z0], K.wall, [c[0], c[1], z0 + 5]); });
  for (let i = 0; i < hole.length; i++) { const p = hole[i], q = hole[(i + 1) % hole.length], up = [0, 0, 1]; M.tri([c[0], c[1], floor], [p[0], p[1], floor], [q[0], q[1], floor], up, up, up, K.pit); }
}
/** Mesh g moved by t and cut at height z (a gun standing in a pit: below its floor nothing shows). */
function placed(M, g, t, z = -Infinity) { const o = new Mesh(); o.add(g, I3, t); M.add(z > -Infinity ? o.above(z) : o, I3, [0, 0, 0]); }

// ---------- Vf 58c Ringstand (Fig. 2): the gun pit (neck) at the front, the magazine and entrance behind ----------
const R58 = {
  outline: [[1.855, -0.70], [1.855, 0.70], [1.40, 1.17], [-1.855, 1.17], [-1.855, -1.17], [1.40, -1.17]],   // 3.71 × 2.34 m, the pit end chamfered
  neck: [0.78, 0], rIn: 0.405, rOut: 0.62, top: 0.22, floor: -0.42,   // opening 0.81 m; a 0.215 m collar (walls 0.38 m, the rail on it)
  split: -0.20, stair: [[-1.40, -0.40], [-0.40, -0.40], [-0.40, 0.40], [-1.40, 0.40]], stairFloor: -0.30,   // the entrance: steps down toward the magazine
};
function ringstand(M, K) {
  const { outline, neck, rIn, rOut, top, floor, split, stair, stairFloor } = R58, SEG = 24;
  const front = [...outline.slice(0, 3), [split, 1.17], [split, -1.17], outline[5]], back = [[split, -1.17], [split, 1.17], ...outline.slice(3, 5)];   // the roof in two, a hole in each
  topWithHole(M, front, ring(SEG, rOut, neck), neck, SLAB, K.con);
  topWithHole(M, back, stair, [-0.90, 0], SLAB, K.con);
  sides(M, outline, SLAB, K.con);
  // the neck: inner wall from the collar top down to the floor, the collar's top and outer side down to the slab; the steel ring rail
  M.lathe('z', [neck[0], neck[1], floor], [[0, rIn], [top - floor, rIn, K.wall], [top - floor, rOut, K.con], [SLAB - floor, rOut, K.con]], SEG, K.con);
  M.lathe('z', [neck[0], neck[1], floor], [[0, 0], [0, rIn]], SEG, K.pit);
  M.lathe('z', [neck[0], neck[1], top], [[0, rIn - .01], [.035, rIn - .01], [.035, rIn + .05], [0, rIn + .05]], SEG, K.steel);
  // the entrance: its walls, two steps down from the back, the dark floor under the roof
  well(M, K, stair, SLAB, stairFloor);
  M.box(-1.40, -1.15, -.40, .40, stairFloor, -.10, K.wall); M.box(-1.15, -0.90, -.40, .40, stairFloor, -.20, K.wall);
}
/** The MG 42 on a mount clamped to the ring rail, its muzzle over the slab's front: gun palette { gun, wood, grip, black }. */
const MG = { x: 1.38, bz: 0.52 };   // the gun's frame origin over the slab, its bore height
function mgOnRail(M, K) {
  const g = new Mesh(), L = (ax, o, prof, seg, m) => g.lathe(ax, o, prof, seg, m);
  mg42Body(g, L, { gun: g.mat([46, 48, 50], { spec: .35, noise: .4 }), wood: g.mat([104, 62, 36], { spec: .15, noise: .9 }), grip: g.mat([58, 40, 30], { spec: .25, noise: .5 }), K: { black: g.mat([22, 24, 26], { shadow: false, noise: 0 }) } }, MG.bz);
  placed(M, g, [MG.x, 0, 0]);
  const [nx] = R58.neck, x0 = nx + R58.rIn + .02, top = R58.top + .035;
  M.box(x0 - .06, x0 + .06, -.06, .06, top, top + .07, K.steel);                                   // clamp on the rail
  beam(M, [x0, 0, top + .06], [MG.x - .03, 0, MG.bz - .08], .022, K.steel);                        // arm up to the cradle
  M.box(MG.x - .12, MG.x + .05, -.03, .03, MG.bz - .085, MG.bz - .037, K.steel);                   // cradle under the receiver
}
/** A straight periscope through the roof (as on Type 629) and a frame aerial on a pole. */
function periscopeAndAerial(M, K) {
  M.lathe('z', [-0.40, -0.80, SLAB], [[0, .09], [.06, .09], [.06, .045], [.92, .045], [.92, 0]], 10, K.steel);
  M.box(-0.47, -0.31, -0.86, -0.74, SLAB + .92, SLAB + 1.08, K.steel); M.box(-0.311, -0.30, -0.84, -0.76, SLAB + .95, SLAB + 1.04, K.glass);   // head, window to the front
  const p = [-1.30, 0.80], h = 2.3;
  M.lathe('z', [p[0], p[1], SLAB], [[0, .10], [.05, .10], [.05, .03], [h, .03], [h, 0]], 8, K.steel);
  for (const [a, b] of [[[0, -.40, 0], [0, .40, 0]], [[0, .40, 0], [0, .40, .50]], [[0, .40, .50], [0, -.40, .50]], [[0, -.40, .50], [0, -.40, 0]]]) beam(M, [p[0] + a[0], p[1] + a[1], SLAB + h + a[2]], [p[0] + b[0], p[1] + b[1], SLAB + h + b[2]], .014, K.steel);
}
/** A Kurbelmast Km 9: four telescoped tubes to 9 m with a dipole on top, cranked from a box at its foot, on three guy ropes. */
function crankMast(M, K) {
  const p = [-1.00, 0.80], H = 9;
  M.box(p[0] - .16, p[0] + .16, p[1] - .14, p[1] + .14, SLAB, SLAB + .34, K.steel); M.box(p[0] + .16, p[0] + .2, p[1] - .02, p[1] + .02, SLAB + .2, SLAB + .24, K.black);   // base and crank
  const tubes = [[.34, 2.6, .075], [2.6, 4.8, .06], [4.8, 7.0, .045], [7.0, H, .032]];
  for (const [z0, z1, r] of tubes) M.lathe('z', [p[0], p[1], SLAB + z0], [[0, 0], [0, r], [z1 - z0 + .05, r], [z1 - z0 + .05, 0]], 8, K.steel);
  beam(M, [p[0], p[1] - .6, SLAB + H - .1], [p[0], p[1] + .6, SLAB + H - .1], .012, K.steel);
  for (const [x, y] of [[0.40, 2.05], [-2.20, 1.15], [-1.05, -2.00]]) { beam(M, [p[0], p[1], SLAB + 5.6], [x, y, .06], .008, K.rope); beam(M, [x, y, 0], [x, y, .3], .03, K.steel); }
}

// ---------- the mortar Tobruk (Fig. 3, the 5 cm one, at the 8 cm GrW 34's size: the Vf 69): an octagonal pit ----------
const RM = { slab: 1.75, open: 0.99, floor: -0.45, gun: [-0.25, 0, -1.05] };   // apothems: roof 3.5 m across, opening 1.98 m
function mortarTobruk(M, K, P) {
  const oct = a => ring(8, a / Math.cos(Math.PI / 8), [0, 0], Math.PI / 8), outer = oct(RM.slab), hole = oct(RM.open);
  topWithHole(M, outer, hole, [0, 0], SLAB, K.con);
  sides(M, outer, SLAB, K.con);
  well(M, K, hole, SLAB, RM.floor);
  placed(M, TEAM_WEAPONS.m81(P, { de: true, crew: 2 }), RM.gun, RM.floor);   // the GrW 34 on the pit floor, the bomb over its muzzle
}

// ---------- PaK 40 behind a concrete parapet: Type 630's embrasure (±32°30′) brought down to a field work ----------
const PK = { gun: 0.9, front: [1.55, 1.85], side: [1.45, 1.75], back: -0.55, h: 1.0, sill: 0.70, rear: 0.55, arc: (32.5 * Math.PI) / 180 };
function pakParapet(M, K, P) {
  const { gun, front: [x0, x1], side: [y0, y1], back, h, sill, rear, arc } = PK, ny = x => (x - gun) * Math.tan(arc);
  for (const s of [1, -1]) {
    const f = [[x0, s * ny(x0)], [x1, s * ny(x1)], [x1, s * y0], [x0, s * y1]];   // front wall either side of the embrasure, its outer corner cut
    M.hex8([...f.map(([x, y]) => [x, y, 0]), ...f.map(([x, y]) => [x, y, h])], K.con);
    const w = [[x0, s * y0], [x0, s * y1], [back, s * y1], [back, s * y0]];
    M.hex8([...w.map(([x, y]) => [x, y, 0]), [x0, s * y0, h], [x0, s * y1, h], [back, s * y1, rear], [back, s * y0, rear]], K.con);   // side wall, stepping down to the rear
  }
  const e = [[x0, -ny(x0)], [x1, -ny(x1)], [x1, ny(x1)], [x0, ny(x0)]];   // the embrasure's sill under the barrel
  M.hex8([...e.map(([x, y]) => [x, y, 0]), ...e.map(([x, y]) => [x, y, sill])], K.con);
  placed(M, TEAM_WEAPONS.pak40(P, { crew: 2 }), [gun, 0, 0]);
}

// ---------- Pantherturm as the Italian emplacements of the Hitler Line (1944): a Panther's turret, cupola and all (the
// panther_a model's, v214 builder), on its ring in an octagonal concrete roof flush with the ground, the crew rooms dug
// out of sight below. The turret is the model's turret part (models.json pivot) and turns on its own ----------
const PT = { slab: 2.0, collar: [0.98, 1.12, 0.06], ring: [-0.1, 0, 1.88] };   // roof apothem; ring collar inner, outer radius, height; the Panther builder's turret ring centre
function pantherturm(M, K, P) {
  const [r0, r1, h] = PT.collar, z = SLAB + h, roof = ring(8, PT.slab / Math.cos(Math.PI / 8), [0, 0], Math.PI / 8);
  top(M, roof, SLAB, K.con);
  sides(M, roof, SLAB, K.con);
  M.lathe('z', [0, 0, SLAB], [[0, r0], [0, r1], [h, r1], [h, r0], [0, r0]], 32, K.con);   // the ring's collar
  M.lathe('z', [0, 0, SLAB], [[0, 0], [0, r0], [h, r0], [h, 0]], 32, K.steel);            // the ring under the turret floor
  const all = VEHICLES.panther(P), t = new Mesh(), at = (A, i) => A.slice(i, i + 3);
  t.mats = all.mats;
  for (let j = 0; j < all.M.length; j++) if (all.G[j]) {
    const i = j * 9, c = k => (all.C[i + k] < 0 ? undefined : at(all.C, i + k));
    t.tri(at(all.P, i), at(all.P, i + 3), at(all.P, i + 6), at(all.N, i), at(all.N, i + 3), at(all.N, i + 6), all.M[j], c(0), c(3), c(6), all.UV[j]);
  }
  M.grp = 1; M.add(t, I3, [-PT.ring[0], -PT.ring[1], z - PT.ring[2]]); M.grp = 0;
}

// ---------- Tourelle de 75 mm R modèle 1905 (the French fortress turret), raised for firing: a round steel cap 2.90 m
// across rising 1.03 m above its armoured collar (avant-cuirasse), a low domed roof (280 mm), two 75 mm barrels cut down
// to 1.555 m out of its wall, set in the fort's round concrete roof flush with the ground. The cap and its barrels are
// the turret part (it turns all the way round) ----------
const TO = { slab: 2.25, collar: [1.47, 1.95, 0.12], cap: 1.45, rise: 1.03, guns: [0.30, 0.62] };   // the guns ±y apart, their bores over the collar
function tourelle(M, K) {
  const [r0, r1, h] = TO.collar, z = SLAB + h, steel = M.mat([92, 96, 90], { spec: .25, noise: .6 });
  M.lathe('z', [0, 0, 0], [[0, 0], [0, TO.slab], [SLAB, TO.slab], [SLAB, 0]], 40, K.con);
  M.lathe('z', [0, 0, SLAB], [[0, r0], [0, r1], [h * .6, r1], [h, r1 - .12], [h, r0], [0, r0]], 40, steel);   // the collar, its outer edge bevelled
  M.grp = 1;
  M.lathe('z', [0, 0, z], [[0, 0], [0, TO.cap], [TO.rise - .06, TO.cap], [TO.rise, TO.cap - .10], [TO.rise + .05, TO.cap * .5], [TO.rise + .06, 0]], 40, steel);
  for (const sy of [-1, 1]) {
    const y = sy * TO.guns[0], bz = z + TO.guns[1];
    M.lathe('x', [TO.cap - .08, y, bz], [[0, 0], [0, .16], [.11, .16], [.11, 0]], 16, steel);                 // the port's boss on the wall
    M.lathe('x', [TO.cap, y, bz], [[0, 0], [0, .07], [.45, .06], [.47, .075], [.55, .075], [.55, 0]], 16, steel);   // the barrel's end
    M.lathe('x', [TO.cap + .551, y, bz], [[0, 0], [0, .0375], [.006, .0375], [.006, 0]], 12, K.black);       // its bore
  }
  M.grp = 0;
}

const build = (...parts) => P => { const M = new Mesh(), K = materials(M); for (const f of parts) f(M, K, P); return M; };
/** Builders by `builder` id (data/art/models.json, class `structure`): paletteOf(paint) → Mesh. */
export const EMPLACEMENTS = {
  tobruk_58c: build(ringstand),
  tobruk_58c_mg42: build(ringstand, mgOnRail),
  tobruk_58c_command: build(ringstand, periscopeAndAerial),
  tobruk_58c_relay: build(ringstand, crankMast),
  tobruk_mortar: build(mortarTobruk),
  pak40_parapet: build(pakParapet),
  pantherturm: build(pantherturm),
  tourelle: build(tourelle),
};
/** The model frame's places (data/art/models.json riders and pivots): the 58c's neck, the MG, the mortar, PaK, Pantherturm and Tourelle. */
export const WORKS = { R58, MG, RM, PK, PT, TO };
