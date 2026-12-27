// Vehicles drawn from blueprints (D7-3 Phase 2 on, docs/vehicle-model-plan.md): no v214 builder. Sizes come from published
// data (each model's `source` in data/art/models.json); proportions and part positions were measured on the orthographic
// reference renders the user supplied (3d_blender_ref: side, top, front views), or on scale drawings where none exists.
// Only numbers are taken: nothing is imported. Same frame and conventions as vehicles.js (x forward, y left, z up,
// metres, origin on the ground; triangles built while `M.grp = 1` are the turret).
import { Mesh } from './bake.js';
import { v112Mats, extrudeXZ, v5Loft, v5Rod, v5Track, v5RoadWheel, v5Tyre, v5Stack, v5Hull2, v112Sprocket } from './vehicles.js';

// ---- kit ----
/** A closed section from its +y half, listed from the bottom outer corner round to the top (mirrored to −y). */
const sym = h => [...h, ...[...h].reverse().map(([y, z]) => [-y, z])];
/** A hull lofted through cross-sections [x, half section] (sym), front or rear first. */
const loft = (M, st, m) => v5Loft(M, st.map(([x, h]) => [x, sym(h)]), m);
/** A steel link track round the wheels { x, z, r } at y = yc: their convex hull (or `path`, a closed [x, z] loop given
 *  instead, e.g. a top run sagging onto the wheels) cut into links `pitch` long (each 80 % of it, so the gaps show),
 *  `thick` deep and w wide, a grouser on each link's outer face. */
function linkTrack(M, run, yc, w, thick, pitch, m, path) {
  const H = path ?? v5Hull2(run.flatMap(c => Array.from({ length: 32 }, (_, k) => [c.x + c.r * Math.cos((k * Math.PI) / 16), c.z + c.r * Math.sin((k * Math.PI) / 16)])));
  const seg = H.map((p, i) => { const q = H[(i + 1) % H.length]; return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])]; }), L = seg.reduce((s, g) => s + g[2], 0);
  const c = H.reduce((q, p) => [q[0] + p[0] / H.length, q[1] + p[1] / H.length], [0, 0]);
  const at = s => { s = ((s % L) + L) % L; for (const [p, q, l] of seg) { if (s <= l) return [p[0] + ((q[0] - p[0]) * s) / l, p[1] + ((q[1] - p[1]) * s) / l]; s -= l; } return H[0]; };
  const n = Math.round(L / pitch), y0 = yc - w / 2, y1 = yc + w / 2;
  for (let k = 0; k < n; k++) {
    const a = at((k * L) / n), b = at(((k + 0.8) * L) / n), t = [b[0] - a[0], b[1] - a[1]], tl = Math.hypot(...t) || 1;
    let o = [t[1] / tl, -t[0] / tl]; const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (o[0] * (mid[0] - c[0]) + o[1] * (mid[1] - c[1]) < 0) o = [-o[0], -o[1]];
    const P = (p, d, y) => [p[0] + o[0] * d, y, p[1] + o[1] * d];
    M.hex8([P(a, 0, y0), P(b, 0, y0), P(b, thick, y0), P(a, thick, y0), P(a, 0, y1), P(b, 0, y1), P(b, thick, y1), P(a, thick, y1)], m);
    const g0 = [mid[0] - (t[0] / tl) * 0.018, mid[1] - (t[1] / tl) * 0.018], g1 = [mid[0] + (t[0] / tl) * 0.018, mid[1] + (t[1] / tl) * 0.018], ya = yc - w * 0.35, yb = yc + w * 0.35;
    const h0 = [mid[0] - (t[0] / tl) * 0.004, mid[1] - (t[1] / tl) * 0.004], h1 = [mid[0] + (t[0] / tl) * 0.004, mid[1] + (t[1] / tl) * 0.004];
    M.hex8([P(g0, thick, ya), P(g1, thick, ya), P(h1, thick + 0.028, ya), P(h0, thick + 0.028, ya), P(g0, thick, yb), P(g1, thick, yb), P(h1, thick + 0.028, yb), P(h0, thick + 0.028, yb)], m);
    const e = at(((k + 1) * L) / n), pa = y0 + w * 0.1, pb = y1 - w * 0.1;                                       // the pin across the gap to the next link
    M.hex8([P(b, thick * 0.3, pa), P(e, thick * 0.3, pa), P(e, thick * 0.7, pa), P(b, thick * 0.7, pa), P(b, thick * 0.3, pb), P(e, thick * 0.3, pb), P(e, thick * 0.7, pb), P(b, thick * 0.7, pb)], m);
  }
}
/** A hull through rings of points [x, y, z] (each ring listed the same way round), closed flat at both ends; `smooth`:
 *  the sides shaded with normals averaged over the faces round each point (a rounded body), the ends flat. */
function rings(M, R, m, smooth = false) {
  const all = R.flat(), c = [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length);
  const face = (a, b, d) => { const u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => d[k] - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return n[0] * (a[0] - c[0]) + n[1] * (a[1] - c[1]) + n[2] * (a[2] - c[2]) < 0 ? n.map(t => -t) : n; };
  const acc = R.map(r => r.map(() => [0, 0, 0])), unit = v => { const l = Math.hypot(...v) || 1; return v.map(t => t / l); };
  for (let s = 0; s + 1 < R.length; s++) for (let i = 0; i < R[s].length; i++) { const j = (i + 1) % R[s].length;
    if (!smooth) { M.quad(R[s][i], R[s][j], R[s + 1][j], R[s + 1][i], m, c); continue; }
    const n = face(R[s][i], R[s][j], R[s + 1][i]); for (const [t, k] of [[s, i], [s, j], [s + 1, j], [s + 1, i]]) for (let e = 0; e < 3; e++) acc[t][k][e] += n[e]; }
  if (smooth) for (let s = 0; s + 1 < R.length; s++) for (let i = 0; i < R[s].length; i++) { const j = (i + 1) % R[s].length, N = (t, k) => unit(acc[t][k]);
    M.tri(R[s][i], R[s][j], R[s + 1][j], N(s, i), N(s, j), N(s + 1, j), m); M.tri(R[s][i], R[s + 1][j], R[s + 1][i], N(s, i), N(s + 1, j), N(s + 1, i), m); }
  for (const P of [R[0], R[R.length - 1]]) { const o = [0, 1, 2].map(k => P.reduce((s, p) => s + p[k], 0) / P.length);
    for (let i = 0; i < P.length; i++) M.quad(P[i], P[(i + 1) % P.length], o, o, m, c); }
}
/** A plan polygon from its +y half [x, y] listed front to rear, mirrored (turrets, superstructures). */
const plan = h => [...h, ...[...h].reverse().map(([x, y]) => [x, -y])];
const scalePlan = (P, k, dx = 0) => P.map(([x, y]) => [x * k + dx, y * k]);
const lathe = (M, ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
/** A gun barrel along x from [x, y, z]: steps [[length, radius], …] (each from the end of the last). */
function barrel(M, [x, y, z], steps, m, seg = 12) {
  const prof = [[0, 0]]; let at = 0;
  for (const [l, r] of steps) { prof.push([at, r], [at + l, r]); at += l; }
  prof.push([at, 0]);
  lathe(M, 'x', [x, y, z], prof, seg, m);
}
/** Both tracks wrapped round the wheels { x, z, r }[] (road wheels, sprocket, idler, return rollers): their convex hull,
 *  `thick` m deep, centred at ±yc, w m wide; the road wheels (centres at height rz), sprocket and idler are drawn too. */
function tracks(M, K, { yc, w, run, thick = 0.07, pitch = 0.15, road = [], R, rz = R, rw, sprocket, idler, rollers = [], rr = 0.1 }) {
  const pts = [];
  for (const c of run) for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12; pts.push([c.x + (c.r + thick) * Math.cos(a), c.z + (c.r + thick) * Math.sin(a)]); }
  const belt = v5Hull2(pts);
  for (const f of [1, -1]) {
    v5Track(M, belt, f * yc - w / 2, f * yc + w / 2, thick, pitch, K.trk, K.trkR);
    for (const x of road) v5RoadWheel(M, x, f * yc, rz, R, rw ?? w * 0.8, f, K.tyre, K.wheel, K.dark);
    if (sprocket) v112Sprocket(M, sprocket.x, f * yc, sprocket.z, sprocket.r, f, K);
    if (idler) lathe(M, 'y', [idler.x, f * yc, idler.z], [[-w * 0.4 * f, 0], [-w * 0.4 * f, idler.r], [w * 0.4 * f, idler.r], [w * 0.4 * f, idler.r * 0.3], [w * 0.5 * f, idler.r * 0.25], [w * 0.5 * f, 0]], 20, K.wheel);
    for (const x of rollers) lathe(M, 'y', [x, f * yc, rr.z ?? rr], [[-w * 0.35 * f, 0], [-w * 0.35 * f, 0.09], [w * 0.35 * f, 0.09], [w * 0.35 * f, 0]], 12, K.wheel);
  }
}
/** A side panel (skirt, mudguard) from its side outline [x, z], y0 … y1, both sides. */
const sides = (M, poly, y0, y1, m) => { extrudeXZ(M, poly, y0, y1, m); extrudeXZ(M, poly, -y1, -y0, m); };
/** A dark opening plate on both sides' outer faces (mud chutes, vision slits): x0 … x1, z0 … z1, at ±y. */
const slot = (M, x0, x1, z0, z1, y, m, d = 0.012) => { M.box(x0, x1, y - d, y + d, z0, z1, m); M.box(x0, x1, -y - d, -y + d, z0, z1, m); };
/** A turned head lamp facing forward. */
const lamp = (M, K, x, y, z, r = 0.09) => { lathe(M, 'x', [x, y, z], [[0, 0], [0, r], [r * 0.6, r], [r * 0.9, r * 0.75], [r * 0.9, 0]], 12, K.dark); lathe(M, 'x', [x + r * 0.9, y, z], [[0, 0], [0, r * 0.7], [0.01, 0]], 12, K.glass); };

/** Open-topped walls (crew compartments, beds): plan ring A at z0 leaning to ring B at z1 (each a height, or a function of
 *  x: a rim that rises along the vehicle, a foot that steps up), t m thick; the inside in mi. */
function tub(M, A, B, z0, z1, t, m, mi = m) {
  const n = A.length, c = A.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]), Z = typeof z1 === 'function' ? z1 : () => z1;
  const Z0 = typeof z0 === 'function' ? z0 : () => z0, foot = ([x, y]) => [x, y, Z0(x)];
  const inset = R => R.map(([x, y]) => { const dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1; return [x - (dx / l) * t, y - (dy / l) * t]; });
  const Ai = inset(A), Bi = inset(B), zt = Z(c[0]), zm = (Z0(c[0]) + zt) / 2, top = ([x, y]) => [x, y, Z(x)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, mx = (A[i][0] + A[j][0]) / 2, my = (A[i][1] + A[j][1]) / 2, far = [c[0] + (mx - c[0]) * 9, c[1] + (my - c[1]) * 9, zm];
    M.quad(foot(A[i]), foot(A[j]), top(B[j]), top(B[i]), m, [c[0], c[1], zm]);
    M.quad(foot(Ai[i]), foot(Ai[j]), top(Bi[j]), top(Bi[i]), mi, far);
    M.quad(top(B[i]), top(B[j]), top(Bi[j]), top(Bi[i]), m, [c[0], c[1], zt - 1]);
  }
  return Ai;
}
/** A flat plate on polygon P (plan) at height z, facing up (floors, roof plates). */
const deck = (M, Pl, z, m) => M.prismXY(Pl, z - 0.02, z, m);
/** A block whose top face is inset ix along x and iy along y (hatches, covers, bins, castings; negative: an overhang). */
const frustum = (M, x0, x1, y0, y1, z0, z1, ix, iy, m) => M.hex8([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
  [x0 + ix, y0 + iy, z1], [x1 - ix, y0 + iy, z1], [x1 - ix, y1 - iy, z1], [x0 + ix, y1 - iy, z1]], m);
/** A plate from a to b ([x, z]) across y0 … y1, t thick along o (its outward normal in x-z): panels on slopes, spare links. */
const slab = (M, a, b, y0, y1, o, t, m) => M.hex8([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]],
  [a[0] + o[0] * t, y0, a[1] + o[1] * t], [b[0] + o[0] * t, y0, b[1] + o[1] * t], [b[0] + o[0] * t, y1, b[1] + o[1] * t], [a[0] + o[0] * t, y1, a[1] + o[1] * t]], m);
/** The span a … b (both > 0) on side f (1: left, −1: right), low end first. */
const onSide = (f, a, b) => (f > 0 ? [a, b] : [-b, -a]);

/** Scale a built mesh by (sx, sy, sz) about the origin, normals kept true (a larger sister vehicle on the same layout). */
function stretch(M, sx, sy, sz) {
  for (let i = 0; i < M.P.length; i += 3) { M.P[i] *= sx; M.P[i + 1] *= sy; M.P[i + 2] *= sz; const n = [M.N[i] / sx, M.N[i + 1] / sy, M.N[i + 2] / sz], l = Math.hypot(...n) || 1; M.N[i] = n[0] / l; M.N[i + 1] = n[1] / l; M.N[i + 2] = n[2] / l; }
  return M;
}
/** A pressed steel wheel facing out to side f: R, wd wide, dished `dish` m to its hub cap, `bolts` nuts on the dish. */
function disc(M, K, x, y, z, R, wd, f, bolts, dish = 0.04) {
  lathe(M, 'y', [x, y, z], [[-wd / 2 * f, 0], [-wd / 2 * f, R], [wd / 2 * f, R], [wd / 2 * f, R * 0.9], [(wd / 2 + dish * 0.5) * f, R * 0.75], [(wd / 2 + dish) * f, R * 0.35], [(wd / 2 + dish) * f, 0]], 20, K.hull);
  lathe(M, 'y', [x, y + (wd / 2 + dish) * f, z], [[0, 0], [0, R * 0.2], [0.03 * f, R * 0.15], [0.03 * f, 0]], 10, K.hull);
  for (let k = 0; k < bolts; k++) { const t = (k * 2 * Math.PI) / bolts;
    lathe(M, 'y', [x + R * 0.5 * Math.cos(t), y + (wd / 2 + dish * 0.75) * f, z + R * 0.5 * Math.sin(t)], [[0, 0], [0, 0.014], [0.012 * f, 0.014], [0.012 * f, 0]], 5, K.dark); }
}
/** A spoked or disc truck wheel with its mudguard arc over it (both sides at ±y). */
function axle(M, K, x, y, R, w, { guard = true, z = R, gy = 0.12 } = {}) {
  for (const f of [1, -1]) {
    v5Tyre(M, x, f * y, z, R, w, f, K.tyre, K.wheel, K.dark, 20);
    if (!guard) continue;
    const ya = f * (y - w / 2 - gy / 2), yb = f * (y + w / 2 + gy / 2), at = (k, r) => { const t = Math.PI * (0.05 + (0.9 * k) / 8); return [x + Math.cos(t) * r, z + Math.sin(t) * r]; };
    for (let k = 0; k < 8; k++) { const [a, b, c, d] = [at(k, R + 0.06), at(k + 1, R + 0.06), at(k + 1, R + 0.1), at(k, R + 0.1)];
      M.hex8([[a[0], ya, a[1]], [b[0], ya, b[1]], [c[0], ya, c[1]], [d[0], ya, d[1]], [a[0], yb, a[1]], [b[0], yb, b[1]], [c[0], yb, c[1]], [d[0], yb, d[1]]], K.hull); }
  }
}
/** The 2 cm Flakvierling 38: 1.81 m wide over the shields, 1.3 m (L/65) barrels (Wikipedia, "2 cm Flak 30, Flak 38 and
 *  Flakvierling 38"); measured on the user's blueprint and renders scaled to that width (≈ 0.0024 m/px). Base cross with its
 *  levelling feet on the deck (hull part, it does not traverse); turret part (grp 1) around [x, 0, z]: turntable and upper
 *  carriage, the trunnion drum, four guns in two stacked pairs 0.48 m apart (receivers, side magazines, barrels) elevated
 *  20° through the gap between the two shield wings (4 cm plates, the upper halves folded back), the ammunition box ahead,
 *  the layer's seat, the sight column and the linkage rod to the cradle behind (also on the Hardpoint's ground base:
 *  emplacements.js). */
export function flakvierling(M, K, x, z) {
  const dark = K.dark, hull = K.hull;
  M.box(x - 1.31, x + 0.56, -0.06, 0.06, z, z + 0.12, dark); M.box(x + 0.24, x + 0.36, -0.66, 0.66, z, z + 0.12, dark);   // base cross
  for (const [px, py] of [[x + 0.56, 0], [x - 1.31, 0], [x + 0.3, 0.66], [x + 0.3, -0.66]]) lathe(M, 'z', [px, py, z], [[0, 0], [0, 0.1], [0.03, 0.1], [0.03, 0.04], [0.16, 0.04], [0.16, 0]], 10, dark);   // feet
  M.grp = 1;
  lathe(M, 'z', [x, 0, z + 0.12], [[0, 0], [0, 0.48], [0.06, 0.48], [0.06, 0.4], [0.12, 0.38], [0.12, 0]], 24, dark);   // turntable
  M.box(x - 0.35, x + 0.35, -0.3, 0.3, z + 0.24, z + 0.55, hull);                                           // upper carriage
  for (const f of [1, -1]) M.box(x - 0.2, x + 0.2, f > 0 ? 0.26 : -0.32, f > 0 ? 0.32 : -0.26, z + 0.55, z + 0.8, hull);   // trunnion brackets
  const zc = z + 0.78, el = (20 * Math.PI) / 180, c = Math.cos(el), s = Math.sin(el);
  lathe(M, 'y', [x, 0, zc], [[-0.26, 0], [-0.26, 0.24], [0.26, 0.24], [0.26, 0]], 20, hull);                  // trunnion drum
  // a point on a gun's axis: l along it from the drum, n across it (up), at y
  const at = (l, n, y) => [x + l * c - n * s, y, zc + l * s + n * c];
  const rbox = (l0, l1, n, y, hn, hy, m) => M.hex8([at(l0, n - hn, y - hy), at(l1, n - hn, y - hy), at(l1, n - hn, y + hy), at(l0, n - hn, y + hy),
    at(l0, n + hn, y - hy), at(l1, n + hn, y - hy), at(l1, n + hn, y + hy), at(l0, n + hn, y + hy)], m);
  for (const y of [0.24, -0.24]) for (const n of [0.13, -0.13]) {
    rbox(-0.3, 0.32, n, y, 0.06, 0.055, K.gun);                                                              // receiver
    rbox(-0.12, 0.12, n + 0.02, y + Math.sign(y) * 0.1, 0.08, 0.035, dark);                                    // magazine on its outer side
    v5Rod(M, at(0.32, n, y), at(0.6, n, y), 0.045, K.gun, 10); v5Rod(M, at(0.6, n, y), at(1.48, n, y), 0.018, K.gun, 8);
    v5Rod(M, at(1.48, n, y), at(1.62, n, y), 0.03, K.gun, 8);                                                 // jacket, barrel, flash hider
  }
  for (const f of [1, -1]) {                                                                                // shield wings, 4 cm, outboard of the guns
    const y0 = f * 0.32, y1 = f * 0.905, yn = f * 0.8, P = (px, py, pz, t = 0) => [x + px - t, py, z + pz];
    M.hex8([P(0.41, y0, 0.25), P(0.41, yn, 0.25), P(0.41, yn, 0.25, 0.04), P(0.41, y0, 0.25, 0.04),
      P(0.33, y0, 0.78), P(0.33, y1, 0.78), P(0.33, y1, 0.78, 0.04), P(0.33, y0, 0.78, 0.04)], hull);
    M.hex8([P(0.33, y0, 0.78), P(0.33, y1, 0.78), P(0.33, y1, 0.78, 0.04), P(0.33, y0, 0.78, 0.04),
      P(0.12, y0, 1.14), P(0.12, y1 - f * 0.04, 1.14), P(0.12, y1 - f * 0.04, 1.14, 0.04), P(0.12, y0, 1.14, 0.04)], hull);
  }
  M.box(x + 0.42, x + 0.62, -0.21, 0.21, z + 0.2, z + 0.72, hull);                                           // ammunition box
  M.box(x + 0.61, x + 0.63, -0.04, 0.04, z + 0.6, z + 0.66, dark);                                           // its handle
  // behind: the layer's seat on its arm, the sight column and the linkage rod to the cradle
  M.box(x - 0.95, x - 0.35, -0.05, 0.05, z + 0.4, z + 0.48, dark);
  M.box(x - 0.95, x - 0.68, -0.2, 0.2, z + 0.5, z + 0.56, K.seat); M.box(x - 0.98, x - 0.92, -0.2, 0.2, z + 0.56, z + 0.82, K.seat);
  M.box(x - 0.42, x - 0.3, -0.07, 0.07, z + 0.55, z + 1.35, hull);                                           // sight column
  M.box(x - 0.66, x - 0.4, -0.08, 0.08, z + 1.14, z + 1.3, dark); lathe(M, 'x', [x - 0.68, 0, z + 1.22], [[0, 0], [0, 0.05], [0.05, 0.05], [0.05, 0]], 10, dark);   // sight head
  v5Rod(M, [x - 0.6, 0.1, z + 1.24], [x + 0.05, 0.1, zc + 0.25], 0.02, dark, 6);                             // linkage
  M.grp = 0;
}

// ---- British ----

/** Matilda II (A12) Mk III–V: 5.61 × 2.59 × 2.52 m; skirted running gear with five mud chutes a side, 2-pdr in a cast turret
 *  with the commander's cupola, rear deck with the radiator louvres (reference renders measured at the published length). */
function buildMatilda(P) {
  // Measured on the reference (side, top, front views and part metrics), scaled to the published 5.61 × 2.59 × 2.52 m.
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  // running gear: idler ahead, a larger leading wheel, 10 small road wheels in bogies, sprocket at the rear, 6 return rollers
  const road = [1.6, 1.19, 0.867, 0.456, 0.129, -0.282, -0.605, -1.016, -1.329, -1.74], rollers = [2.07, 1.04, 0.29, -0.45, -1.19, -1.78];
  const idler = { x: 2.486, z: 0.669, r: 0.235 }, sprocket = { x: -2.205, z: 0.603, r: 0.33 };
  tracks(M, K, { yc: 1.03, w: 0.355, thick: 0.08, road, R: 0.12, rz: 0.207, rw: 0.2, sprocket, idler,
    run: [idler, { x: 2.069, z: 0.326, r: 0.18 }, ...road.map(x => ({ x, z: 0.207, r: 0.12 })), sprocket, ...rollers.map(x => ({ x, z: 0.88, r: 0.0675 }))] });
  for (const f of [1, -1]) v5RoadWheel(M, 2.069, f * 1.03, 0.326, 0.18, 0.2, f, K.tyre, K.wheel, dark);
  // lower nose between the tracks: a rounded plate (front view: bottom 0.33 m)
  loft(M, [20, 45, 70, 90].map(t => { const a = (t * Math.PI) / 180, h = 0.37 * Math.sin(a); return [2.3 + 0.37 * Math.cos(a), [[0.82, 0.7 - h], [0.82, 0.7 + h]]]; })
    .concat([[-2.45, [[0.82, 0.33], [0.82, 1.07]]], [-2.65, [[0.82, 0.55], [0.82, 1.0]]]]), hull);
  // upper hull, skirt to skirt: glacis falling to the nose, flat deck, the rear deck sloping to the tail (side view tops)
  // (front: a trapezoid superstructure, full width at x 1.22 and ±0.55 m at x 1.9, its sides sloping to the lower guards)
  const up = (x, ys, zs, yk, yt, zd) => [x, [[ys, 1.0], [ys, zs], [yk, zs], [yt, zd], [0, zd]]];
  loft(M, [up(2.5, 1.23, 1.18, 0.57, 0.55, 1.12), up(2.2, 1.23, 1.24, 0.6, 0.55, 1.26), up(1.9, 1.23, 1.3, 0.64, 0.55, 1.4), up(1.22, 1.23, 1.42, 1.22, 1.13, 1.48),
    up(-0.8, 1.23, 1.46, 1.22, 1.1, 1.5), up(-1.45, 1.23, 1.44, 1.22, 1.1, 1.47), up(-2.0, 1.23, 1.38, 1.22, 1.1, 1.4), up(-2.55, 1.23, 1.28, 1.22, 1.1, 1.3), up(-2.72, 1.05, 1.16, 1.04, 0.95, 1.18)], hull);
  // skirts (one plate a side, side-view outline) and the track-guard horns ahead of the nose
  sides(M, [[2.79, 1.05], [2.5, 1.18], [2.2, 1.24], [1.9, 1.3], [1.22, 1.42], [-0.8, 1.46], [-1.45, 1.44], [-2.0, 1.38], [-2.55, 1.28], [-2.74, 1.14],
    [-2.76, 0.95], [-2.62, 0.62], [-2.35, 0.32], [-2.05, 0.2], [1.95, 0.2], [2.35, 0.3], [2.62, 0.55], [2.77, 0.82]], 1.23, 1.29, hull);
  sides(M, [[2.5, 1.0], [2.79, 0.97], [2.79, 1.05], [2.5, 1.18]], 0.82, 1.23, hull);
  // mud chutes (dark openings) with the hinged covers below them
  for (const [a, b] of [[1.1, 2.0], [0.35, 0.97], [-0.38, 0.22], [-1.12, -0.52], [-1.8, -1.26]]) slot(M, a, b, 0.7, 0.91, 1.293, dark, 0.006);
  for (const c of [1.33, 0.73, -0.16, -0.75, -1.48]) { M.box(c - 0.23, c + 0.23, 1.29, 1.31, 0.43, 0.665, hull); M.box(c - 0.23, c + 0.23, -1.31, -1.29, 0.43, 0.665, hull); }
  // front: head lamps, the driver's visor block, stowage on the right guard, a crowbar along the right side
  for (const s of [1, -1]) lamp(M, K, 2.38, s * 0.635, 0.98, 0.12);
  M.box(1.84, 2.02, -0.26, 0.2, 1.3, 1.46, hull); M.box(2.02, 2.03, -0.18, 0.12, 1.36, 1.4, dark);
  M.box(1.98, 2.56, -1.22, -0.87, 1.21, 1.31, hull);
  v5Rod(M, [1.0, -1.27, 1.22], [-0.78, -1.27, 1.22], 0.025, dark);
  // rear deck: six raised louvre covers, side bins, the radiator grille of round slats in its tubular frame, silencer
  for (const y of [-0.735, -0.44, -0.145, 0.145, 0.44, 0.735]) M.box(-1.24, -0.38, y - 0.09, y + 0.09, 1.47, 1.55, hull);
  for (const s of [1, -1]) M.box(-1.3, -0.3, s > 0 ? 0.95 : -1.22, s > 0 ? 1.22 : -0.95, 1.46, 1.58, hull);
  loft(M, [[-1.45, [[0.9, 1.4], [0.9, 1.46]]], [-2.54, [[0.9, 1.24], [0.9, 1.3]]]], dark);
  for (let k = 0; k < 13; k++) { const y = -0.78 + k * 0.13; v5Rod(M, [-1.48, y, 1.49], [-2.52, y, 1.33], 0.05, hull, 8); }
  for (const s of [1, -1]) { v5Rod(M, [-1.42, s * 0.93, 1.5], [-2.6, s * 0.93, 1.36], 0.025, dark); v5Rod(M, [-2.6, s * 0.93, 1.36], [-2.74, s * 0.93, 1.18], 0.025, dark); }
  v5Rod(M, [-2.6, 0.93, 1.36], [-2.6, -0.93, 1.36], 0.025, dark);
  lathe(M, 'y', [-2.68, -0.7, 0.98], [[0, 0], [0, 0.1], [1.4, 0.1], [1.4, 0]], 12, dark);
  // turret (ring centre x 0.33): cast, sides leaning in, front plate sloped back; the left roof (cupola) higher than the right
  M.grp = 1;
  const lo = [[1.22, 0.5], [1.12, 0.72], [0.95, 0.81], [0.4, 0.84], [-0.1, 0.82], [-0.32, 0.72], [-0.46, 0.52], [-0.52, 0.28]];
  const hi = [[0.95, 0.55], [0.9, 0.64], [0.8, 0.69], [0.35, 0.71], [-0.12, 0.7], [-0.28, 0.62], [-0.38, 0.46], [-0.44, 0.26]];
  const mix = (k, bulge = 0) => plan(lo.map(([x, y], i) => [x + (hi[i][0] - x) * k, (y + (hi[i][1] - y) * k) * (1 + bulge)]));
  v5Stack(M, [[1.48, mix(0)], [1.62, mix(0.12, 0.01)], [1.9, mix(0.5, 0.015)], [2.22, mix(1)]], hull);
  const roof = (dx, k) => [[0.9 - dx, -0.04], [0.9 - dx, 0.6 * k], [0.8 - dx * 0.8, 0.66 * k], [0.35, 0.68 * k], [-0.12, 0.67 * k], [-0.28, 0.6 * k], [-0.38 * k, 0.44 * k], [-0.43 * k, 0.25 * k], [-0.43 * k, -0.04]];
  v5Stack(M, [[2.2, roof(0, 1)], [2.42, roof(0.4, 0.94)]], hull);                                                  // the raised left roof
  lathe(M, 'z', [0.13, 0.29, 2.4], [[0, 0], [0, 0.36], [0.06, 0.36], [0.07, 0.3], [0.1, 0.3], [0.1, 0]], 20, hull);          // cupola
  M.box(-0.05, 0.5, -0.5, -0.15, 2.2, 2.25, hull);                                                                  // loader's hatch
  M.box(1.02, 1.37, -0.4, 0.4, 1.59, 2.03, hull);                                                                   // mantlet
  barrel(M, [1.37, 0, 1.784], [[1.24, 0.042], [0.06, 0.05]], K.gun);                                                  // 2-pdr
  barrel(M, [1.37, -0.287, 1.78], [[0.17, 0.025]], K.gun, 8);                                                       // coaxial Besa
  M.box(0.08, 0.68, -0.92, -0.86, 1.55, 2.0, hull);                                                                 // discharger bracket
  for (const y of [-0.8, -0.92]) v5Rod(M, [0.2, y, 1.72], [0.56, y, 2.1], 0.05, dark, 10);                          // smoke dischargers
  M.box(-0.72, -0.36, -0.05, 0.32, 1.9, 2.2, hull); M.box(-0.56, -0.12, 0.38, 0.82, 1.86, 2.16, hull); M.box(-0.13, 0.25, -0.92, -0.59, 1.86, 2.16, hull);   // stowage boxes
  lamp(M, K, 0.22, 0.75, 2.32, 0.09);                                                                               // turret lamp
  M.grp = 0;
  return M;
}

/** Humber armoured car Mk III: 4.57 × 2.18 × 2.34 m (Bovington data sheet); measured on the reference renders (HumberAC):
 *  sloped armoured hull on four large wheels with angular guards, three-man turret with the 15 mm and 7.92 mm Besas. */
/** A flat mudguard over a wheel: top plate at zt from x a to b, end flaps down to [x, z] at each end, |y| y0 … y1, both sides. */
function guard(M, m, a, b, zt, rear, front, y0, y1) {
  for (const f of [1, -1]) {
    const [ya, yb] = [f * y0, f * y1], plate = (p, q) => M.hex8([[p[0], ya, p[1]], [q[0], ya, q[1]], [q[0], yb, q[1]], [p[0], yb, p[1]],
      [p[0], ya, p[1] + 0.03], [q[0], ya, q[1] + 0.03], [q[0], yb, q[1] + 0.03], [p[0], yb, p[1] + 0.03]], m);
    plate([a, zt], [b, zt]); plate(rear, [a, zt]); plate([b, zt], front);
  }
}
function buildHumber(P) {
  // Measured on the reference (side, end, top views and part metrics), scaled to the published 4.57 × 2.18 × 2.39 m.
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  // wheels (r 0.505, wheelbase 2.62 m), axles and differentials under the hull
  for (const x of [1.35, -1.27]) {
    axle(M, K, x, 0.93, 0.505, 0.28, { guard: false });
    v5Rod(M, [x, -0.9, 0.5], [x, 0.9, 0.5], 0.055, dark); lathe(M, 'y', [x, -0.18, 0.5], [[0, 0], [0, 0.17], [0.36, 0.17], [0.36, 0]], 12, dark);
  }
  // hull: a box with a long glacis to the roof, the upper sides sloping in above the mudguards, the rear plate sloping under the engine deck
  const sec = (x, w, b, t) => [x, [[w - 0.13, b], [w, b + 0.12], [w, Math.min(1.35, t - 0.1)], [w - 0.15, t - 0.02], [0, t]]];
  loft(M, [[2.27, [[0.4, 0.9], [0.5, 0.92], [0.5, 1.06], [0.45, 1.09], [0, 1.1]]], sec(2.02, 0.55, 0.63, 1.34), sec(1.7, 0.6, 0.61, 1.6), sec(1.35, 0.63, 0.61, 1.89),
    sec(-1.25, 0.63, 0.61, 1.89), sec(-1.84, 0.63, 0.63, 1.8), [-2.1, [[0.45, 0.7], [0.56, 0.78], [0.56, 1.35], [0.46, 1.42], [0, 1.43]]],
    [-2.27, [[0.35, 0.95], [0.45, 0.97], [0.45, 1.04], [0.38, 1.06], [0, 1.07]]]], hull);
  M.box(1.3, 1.6, -0.3, 0.3, 1.7, 1.84, hull); M.box(1.6, 1.61, -0.22, 0.22, 1.73, 1.79, dark);                         // driver's visor hood
  // mudguards: flat tops with angled end flaps (side view), bins on them, the rear louvre cover and the louvred tail plate
  guard(M, hull, 0.85, 1.85, 1.215, [0.71, 0.74], [2.05, 0.99], 0.6, 1.1);
  guard(M, hull, -1.76, -0.7, 1.27, [-1.92, 0.94], [-0.62, 0.74], 0.6, 1.1);
  for (const f of [1, -1]) {
    M.box(0.87, 1.46, f > 0 ? 0.68 : -1.05, f > 0 ? 1.05 : -0.68, 1.24, 1.52, hull);                                  // front bins
    M.box(-1.55, -0.76, f > 0 ? 0.68 : -1.05, f > 0 ? 1.05 : -0.68, 1.3, 1.54, hull);                                 // rear bins (jerrycans)
    for (let k = 0; k < 4; k++) lathe(M, 'z', [-1.45 + k * 0.2, f * 0.87, 1.54], [[0, 0], [0, 0.04], [0.04, 0.04], [0.04, 0]], 8, dark);
    lamp(M, K, 2.0, f * 0.7, 1.3, 0.08);
    v5Rod(M, [1.95, f * 0.62, 1.45], [2.02, f * 0.92, 1.82], 0.012, dark); M.box(2.0, 2.03, f * 0.92 - 0.08, f * 0.92 + 0.08, 1.8, 1.9, dark);   // mirrors
  }
  M.hex8([[-1.82, -0.5, 1.76], [-1.2, -0.5, 1.84], [-1.2, 0.5, 1.84], [-1.82, 0.5, 1.76], [-1.82, -0.5, 1.84], [-1.2, -0.5, 1.9], [-1.2, 0.5, 1.9], [-1.82, 0.5, 1.84]], hull);
  for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6, x = -1.86 - t * 0.38, z = 1.76 - t * 0.66; v5Rod(M, [x, -0.42, z], [x, 0.42, z], 0.025, dark, 6); }
  // right side: the spare wheel between the axles; left side: the side door and a bin below it
  v5Tyre(M, -0.22, -0.8, 1.2, 0.47, 0.28, -1, K.tyre, K.wheel, dark, 20);
  M.box(-0.1, 0.62, 0.63, 0.66, 0.91, 1.47, hull); M.box(-0.75, -0.15, 0.63, 1.02, 0.74, 1.27, hull);
  v5Rod(M, [0.65, 0.65, 1.62], [-0.15, 0.65, 1.62], 0.02, dark);                                                       // stowed rifle
  // turret (ring centre x 0.05): sides leaning in, the 15 mm and 7.92 mm Besa in a mantlet, twin smoke dischargers on the right
  M.grp = 1;
  lathe(M, 'z', [0.05, 0, 1.8], [[0, 0], [0, 0.72], [0.12, 0.72], [0.12, 0]], 28, hull);                              // ring collar
  v5Stack(M, [[1.92, plan([[0.62, 0.5], [0.47, 0.78], [-0.75, 0.78], [-0.92, 0.5]])], [2.37, plan([[0.52, 0.4], [0.4, 0.64], [-0.68, 0.64], [-0.84, 0.42]])]], hull);
  M.box(-0.48, 0.05, -0.52, 0.52, 2.37, 2.39, hull); M.box(-0.22, -0.2, -0.52, 0.52, 2.37, 2.4, dark);                 // two-piece roof hatch
  for (const [x, y, r] of [[0.31, 0.42, 0.06], [0.34, 0.12, 0.1], [0.2, -0.41, 0.07]]) lathe(M, 'z', [x, y, 2.37], [[0, 0], [0, r], [0.04, r], [0.06, r * 0.5], [0.06, 0]], 12, hull);
  M.box(0.55, 0.82, -0.2, 0.26, 1.93, 2.18, hull);                                                                    // mantlet
  barrel(M, [0.82, -0.03, 2.07], [[0.25, 0.05], [1.0, 0.035], [0.1, 0.045]], K.gun);                                  // 15 mm Besa
  barrel(M, [0.82, 0.16, 2.06], [[0.12, 0.03], [0.38, 0.013]], K.gun, 8);                                              // 7.92 mm Besa
  for (const z of [2.07, 2.19]) lathe(M, 'x', [0.5, -0.36, z], [[0, 0], [0, 0.05], [0.25, 0.05], [0.25, 0]], 10, dark);   // smoke dischargers
  lathe(M, 'z', [-0.86, 0.3, 2.25], [[0, 0], [0, 0.02], [0.12, 0.02], [0.13, 0.05], [0.17, 0.05], [0.17, 0]], 8, dark);   // rear lamp post
  M.grp = 0;
  return M;
}

/** Daimler Dingo scout car Mk II: 3.18 × 1.71 × 1.50 m, wheelbase 1.98 m (Daimler data, Bovington); no reference model:
 *  drawn from the published drawings: low open-topped sloped hull, the roof folded back, four wheels with full guards. */
function buildDingo(P) {
  // Measured on the reference (side, end, top views) with the length at the published 3.18 m; the width (the reference is
  // 5 % narrow) and the compartment roof (published height 1.50 m; the real car had no turret) are stretched to the
  // published figures at the end. Front +x: the perforated locker; the engine is at the rear under a louvred deck.
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  for (const x of [0.99, -0.86]) axle(M, K, x, 0.69, 0.38, 0.2, { guard: false });
  // lower hull between the wheels, the bonnet falling to the locker, the engine deck and its louvred tail
  const sec = (x, w, b, t) => [x, [[w - 0.06, b], [w, b + 0.08], [w, t - 0.02], [w - 0.03, t], [0, t]]];
  loft(M, [sec(1.48, 0.45, 0.42, 0.55), sec(1.25, 0.5, 0.42, 0.97), sec(0.72, 0.6, 0.34, 1.07), sec(-0.45, 0.6, 0.34, 1.08),
    sec(-0.66, 0.52, 0.38, 1.16), sec(-1.42, 0.5, 0.5, 1.16), sec(-1.58, 0.42, 0.75, 1.03)], hull);
  for (let k = 0; k < 5; k++) { const t = (k + 0.5) / 5, x = -1.43 - t * 0.14, z = 1.15 - t * 0.12; v5Rod(M, [x, -0.36, z + 0.01], [x, 0.36, z + 0.01], 0.012, dark, 6); }
  // mudguards over both axles: flat tops with angled end plates
  guard(M, hull, 0.5, 1.43, 0.92, [0.42, 0.53], [1.48, 0.6], 0.6, 0.81);
  guard(M, hull, -1.17, -0.24, 0.92, [-1.36, 0.61], [-0.16, 0.53], 0.5, 0.81);
  // full-width front locker, its face perforated, lid brackets, the blackout lamps on it
  M.box(1.25, 1.5, -0.81, 0.81, 0.5, 0.96, hull);
  for (let k = 0; k < 10; k++) for (const [z, dy] of [[0.79, 0], [0.67, 0.08]]) { const y = -0.72 + k * 0.16 + dy; if (y < 0.75) lathe(M, 'x', [1.5, y, z], [[0, 0], [0, 0.025], [0.008, 0.025], [0.008, 0]], 6, dark); }
  for (const f of [1, -1]) { M.box(1.5, 1.59, f * 0.74 - 0.015, f * 0.74 + 0.015, 0.88, 0.93, dark); M.box(1.5, 1.59, f * 0.74 - 0.015, f * 0.74 + 0.015, 0.57, 0.61, dark); }
  for (const f of [1, -1]) lathe(M, 'z', [1.12, f * 0.6, 0.96], [[0, 0], [0, 0.03], [0.04, 0.03], [0.05, 0.07], [0.1, 0.07], [0.14, 0.04], [0.16, 0]], 12, dark);
  // fighting compartment: hexagonal, the walls leaning in to a closed roof; bins on the front, smoke dischargers on the sides
  v5Stack(M, [[1.07, plan([[0.73, 0.53], [0.42, 0.64], [-0.26, 0.64], [-0.45, 0.42]])], [1.45, plan([[0.69, 0.45], [0.4, 0.56], [-0.22, 0.56], [-0.32, 0.36]])]], hull);
  for (const y of [-0.3, 0.05]) M.box(0.7, 0.75, y, y + 0.22, 1.12, 1.36, hull);                                       // front bins
  for (const f of [1, -1]) {
    M.box(0.45, 0.62, f > 0 ? 0.55 : -0.66, f > 0 ? 0.66 : -0.55, 1.12, 1.34, hull);                                 // side bins
    for (let k = 0; k < 3; k++) v5Rod(M, [0.2 - k * 0.06, f * 0.63, 1.2 + k * 0.05], [0.2 - k * 0.06 - 0.05, f * 0.63, 1.34 + k * 0.05], 0.03, dark, 8);   // smoke dischargers
    M.box(-0.36, -0.2, f * 0.6 - 0.06, f * 0.6 + 0.06, 1.1, 1.22, hull); lathe(M, 'z', [-0.3, f * 0.6, 1.22], [[0, 0], [0, 0.05], [0.18, 0.04], [0.18, 0]], 10, hull);   // vision cowl
    v5Rod(M, [-0.44, f * 0.45, 1.12], [-0.59, f * 0.45, 1.41], 0.03, dark, 8);                                       // roof stays
    M.box(-0.12, 0.28, f * 0.6, f * 0.62, 0.59, 1.04, hull);                                                           // side doors
  }
  v5Rod(M, [-0.6, -0.5, 1.42], [-0.6, 0.5, 1.42], 0.035, dark, 8);
  extrudeXZ(M, [[0.7, 1.04], [0.76, 1.02], [0.99, 1.32], [0.94, 1.36]], -0.72, -0.64, hull);                           // driver's flap, open
  extrudeXZ(M, [[0.82, 1.0], [0.87, 0.99], [0.97, 1.12], [0.93, 1.14]], 0.64, 0.7, hull);
  v5Rod(M, [0.33, -0.61, 0.46], [-0.22, -0.61, 0.46], 0.03, dark, 8); v5Rod(M, [-0.22, -0.61, 0.46], [-0.32, -0.61, 0.6], 0.03, dark, 8);   // exhaust
  // turret (ring centre x 0.22, offset 0.15 to the left): sloped faces, a stub gun in a small mantlet, a sight dome, roof hatch
  M.grp = 1;
  const T = h => plan(h).map(([x, y]) => [x, y + 0.15]);
  lathe(M, 'z', [0.22, 0.15, 1.43], [[0, 0], [0, 0.3], [0.03, 0.3], [0.03, 0]], 32, hull);                             // ring collar
  v5Stack(M, [[1.45, T([[0.57, 0.22], [0.47, 0.3], [-0.05, 0.3], [-0.12, 0.22]])], [1.75, T([[0.41, 0.16], [0.36, 0.22], [0.02, 0.22], [-0.02, 0.16]])]], hull);
  M.box(0.0, 0.18, 0.0, 0.3, 1.75, 1.765, hull); M.box(0.18, 0.37, 0.0, 0.3, 1.75, 1.765, hull);                       // two-piece hatch
  M.hex8([[0.5, 0.02, 1.55], [0.5, 0.28, 1.55], [0.47, 0.28, 1.68], [0.47, 0.02, 1.68], [0.55, 0.02, 1.55], [0.55, 0.28, 1.55], [0.52, 0.28, 1.68], [0.52, 0.02, 1.68]], hull);   // mantlet plate
  M.box(0.53, 0.54, 0.16, 0.26, 1.63, 1.65, dark);                                                                     // sight slit
  barrel(M, [0.53, 0.09, 1.62], [[0.06, 0.04], [0.17, 0.022], [0.02, 0.028]], K.gun);
  lathe(M, 'z', [0.21, 0.44, 1.6], [[0, 0], [0, 0.05], [0.07, 0.05], [0.1, 0.035], [0.11, 0]], 12, hull);                 // sight dome
  M.grp = 0;
  return stretch(M, 1, 1.715 / 1.625, 1.5 / 1.46);
}

/** Valentine II hull and running gear (Bishop's chassis): 5.41 × 2.63 m, six road wheels a side (the end ones larger),
 *  three return rollers, front idler, rear sprocket (Fletcher, Valentine Infantry Tank, Osprey New Vanguard 238). */
/** The Valentine chassis (the Bishop's), from the user's Bishop blueprint at the published 5.64 m over the track guards:
 *  front idler and rear sprocket raised, three-wheel bogies (0.61 and 0.50 m wheels, Valentine data), their brackets and
 *  arms, three return rollers under the top run, lower hull ±0.72 m from a 0.42 m belly, the upper hull ±0.87 m, track
 *  guards ±0.74–1.38 m (0.64–1.0 m) running out to wedge tips. The hull deck is 1.3 m up to x −0.6, the engine deck 1.17 m
 *  with its louvre bars and the sloped engine cover. own: running gear and hull only (the Archer draws its own guards
 *  and engine deck). */
function valentine(M, K, own = false) {
  const big = [1.355, -1.641], small = [0.802, 0.299, -0.571, -1.074];
  const wheels = [...big.map(x => ({ x, z: 0.345, r: 0.296 })), ...small.map(x => ({ x, z: 0.285, r: 0.237 }))];
  tracks(M, K, { yc: 1.09, w: 0.36, thick: 0.045, run: [{ x: 2.193, z: 0.526, r: 0.29 }, { x: -2.309, z: 0.66, r: 0.29 }, ...wheels],
    sprocket: { x: -2.309, z: 0.66, r: 0.29 }, idler: { x: 2.193, z: 0.526, r: 0.29 } });
  for (const f of [1, -1]) for (const { x, z, r } of wheels) v5RoadWheel(M, x, f * 1.09, z, r, 0.26, f, K.tyre, K.wheel, K.dark);
  // suspension, measured on the Archer render: per bogie a bracket tapering down from the hull side (feet either side),
  // an arm to the big wheel and one to the beam of the small pair, the stub axles; a return roller on each bracket and
  // one between, under the top run
  const run = x => 0.816 + ((2.193 - x) / 4.502) * 0.134;                                                          // the top run's underside
  for (const f of [1, -1]) {
    const y = v => f * v;
    for (const [xc, b, s1, s2] of [[0.875, 1.355, 0.802, 0.299], [-1.155, -1.641, -1.074, -0.571]]) {
      M.hex8([[xc - 0.27, y(0.72), 0.9], [xc + 0.27, y(0.72), 0.9], [xc + 0.095, y(0.72), 0.53], [xc - 0.095, y(0.72), 0.53],
        [xc - 0.27, y(0.9), 0.9], [xc + 0.27, y(0.9), 0.9], [xc + 0.095, y(0.9), 0.53], [xc - 0.095, y(0.9), 0.53]], K.hull);
      for (const d of [-1, 1]) M.box(xc + d * 0.25 - 0.07, xc + d * 0.25 + 0.07, Math.min(y(0.72), y(0.8)), Math.max(y(0.72), y(0.8)), 0.74, 0.81, K.hull);
      const P = [xc, y(0.88), 0.56], mid = [(s1 + s2) / 2, y(0.88), 0.32];
      v5Rod(M, P, [b, y(0.88), 0.345], 0.045, K.dark, 6); v5Rod(M, P, mid, 0.045, K.dark, 6);
      v5Rod(M, [s1, y(0.88), 0.285], [s2, y(0.88), 0.285], 0.04, K.dark, 6);
    }
    for (const { x, z } of wheels) v5Rod(M, [x, y(0.8), z], [x, y(0.97), z], 0.05, K.dark, 6);
    for (const x of [0.875, -0.14, -1.155]) lathe(M, 'y', [x, f > 0 ? 0.88 : -1.26, run(x) - 0.1], [[0, 0], [0, 0.095], [0.38, 0.095], [0.38, 0]], 8, K.wheel);
  }
  const sec = (x, zb, w, zt, zr) => [x, [[w - 0.08, zb], [w, zb + 0.08], [w, 1.0], [0.87, 1.0], [0.87, zt], [0.75, zr], [0, zr]]];
  loft(M, [[2.62, [[0.5, 0.72], [0.6, 0.78], [0.6, 0.95], [0.6, 0.96], [0.6, 0.97], [0.5, 1.0], [0, 1.0]]], sec(2.35, 0.42, 0.72, 1.15, 1.3),
    sec(-0.6, 0.42, 0.72, 1.15, 1.3), sec(-0.7, 0.42, 0.72, 1.12, 1.17), sec(-2.38, 0.45, 0.72, 1.12, 1.17),
    [-2.6, [[0.55, 0.62], [0.62, 0.7], [0.62, 0.8], [0.62, 0.82], [0.62, 0.84], [0.5, 0.86], [0, 0.86]]]], K.hull);
  // track guards: box sections out to wedge tips (front low, rear higher)
  const g = (x, z0, z1) => [x, [[0.74, z0], [1.3, z0], [1.38, z0 + Math.min(0.1, (z1 - z0) / 3)], [1.38, z1], [0.74, z1]]];
  if (!own) for (const f of [1, -1]) v5Loft(M, [g(2.82, 0.62, 0.68), g(2.55, 0.64, 1.0), g(-2.55, 0.64, 1.0), g(-2.82, 0.72, 0.8)].map(([x, s]) => [x, s.map(([y, z]) => [f * y, z])]), K.hull);
  // nose: the louvred plate, lamps, the driver's hood
  for (let k = 0; k < 4; k++) M.box(2.6, 2.63, -0.33, 0.33, 0.8 + k * 0.05, 0.82 + k * 0.05, K.dark);
  for (const y of [-0.45, 0.55]) lamp(M, K, 2.5, y, 0.96, 0.09);
  M.box(1.46, 1.81, -0.25, 0.25, 1.3, 1.4, K.hull);
  // engine deck: louvre bars, the sloped engine cover with its slats
  if (own) return;
  for (const x of [-0.69, -0.87, -1.05, -1.23]) v5Rod(M, [x, -0.68, 1.22], [x, 0.68, 1.22], 0.03, K.dark, 6);
  M.hex8([[-1.5, -0.6, 1.17], [-1.5, 0.6, 1.17], [-2.5, 0.6, 1.17], [-2.5, -0.6, 1.17], [-1.5, -0.6, 1.42], [-1.5, 0.6, 1.42], [-2.5, 0.6, 1.22], [-2.5, -0.6, 1.22]], K.hull);
  for (let k = 0; k < 7; k++) { const t = (k + 0.5) / 7; M.box(-1.55 - t * 0.9, -1.5 - t * 0.9 + 0.04, -0.55, 0.55, 1.405 - t * 0.2, 1.43 - t * 0.2, K.dark); }
}
function buildBishop(P) {
  // The user's Bishop blueprint (side, front, rear, top), scaled to the published 5.64 × 2.77 m; the vent pipe is 2.90 m
  // up (published "10 ft", 3.0 m, rounded). The fixed superstructure is a hexagon in plan, its walls upright.
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  valentine(M, K);
  const H = plan([[1.12, 0.66], [0.65, 0.95], [-0.245, 0.95], [-0.555, 0.66]]);
  v5Stack(M, [[1.3, H], [2.37, H], [2.56, plan([[1.03, 0.64], [0.6, 0.95], [-0.245, 0.95], [-0.555, 0.66]])]], hull);
  // gun shield box in front, the 25-pdr over its cradle and buffer
  M.hex8([[1.4, -0.33, 1.35], [1.4, 0.33, 1.35], [1.12, 0.33, 1.35], [1.12, -0.33, 1.35], [1.47, -0.33, 2.31], [1.47, 0.33, 2.31], [1.12, 0.33, 2.37], [1.12, -0.33, 2.37]], hull);
  M.box(1.47, 1.49, -0.1, 0.1, 1.88, 2.1, dark);
  lathe(M, 'x', [1.49, 0, 1.985], [[0, 0], [0, 0.12], [0.19, 0.12], [0.19, 0.083], [1.105, 0.083], [1.105, 0]], 14, K.gun);
  M.box(1.46, 2.26, -0.09, 0.09, 1.74, 1.88, K.gun); barrel(M, [2.26, 0, 1.81], [[0.22, 0.04]], K.gun, 10);
  // roof: hatch plate, the hatch ring, vent pipe, the rear ventilator box
  M.box(0.56, 1.0, 0.0, 0.68, 2.56, 2.575, hull);
  lathe(M, 'z', [-0.33, 0.06, 2.56], [[0, 0], [0, 0.17], [0.035, 0.17], [0.035, 0.13], [0.02, 0.13], [0.02, 0]], 20, hull);
  lathe(M, 'z', [0.03, -0.42, 2.56], [[0, 0], [0, 0.05], [0.34, 0.05], [0.34, 0]], 10, dark);
  M.box(-0.55, -0.15, -0.3, 0.1, 2.56, 2.63, hull);
  // rear: double doors, the ammunition boxes on the rear face
  M.box(-0.565, -0.555, -0.005, 0.005, 1.4, 2.3, dark);
  for (const y of [-0.55, 0.55]) for (const z of [1.55, 1.95, 2.25]) M.box(-0.6, -0.555, y - 0.04, y + 0.04, z, z + 0.05, dark);   // hinges
  for (let k = 0; k < 5; k++) M.box(-0.88, -0.555, -0.05, 0.25, 1.75 + k * 0.155, 1.87 + k * 0.155, hull);
  // stowage on the guards: the drum (left, rear), toolbox (right, front), track links (left, front), tarpaulin roll (right, rear),
  // the lamp post (right, front), silencer (left, rear)
  lathe(M, 'x', [-1.4, 1.15, 1.44], [[0, 0], [0, 0.2], [1.1, 0.2], [1.1, 0]], 16, hull);
  for (const x of [-0.5, -1.2]) M.box(x - 0.03, x + 0.03, 1.1, 1.2, 1.0, 1.26, dark);
  M.box(1.34, 1.74, -1.15, -0.84, 1.0, 1.2, hull);
  for (let k = 0; k < 4; k++) M.box(1.26 + k * 0.09, 1.33 + k * 0.09, 0.9, 1.3, 1.0, 1.05, K.trk ?? dark);
  lathe(M, 'x', [-2.19, -1.08, 1.13], [[0, 0], [0, 0.13], [0.79, 0.13], [0.79, 0]], 12, K.canvas);
  v5Rod(M, [2.33, -1.08, 1.0], [2.33, -1.08, 1.42], 0.015, dark, 6); M.box(2.3, 2.38, -1.13, -1.03, 1.42, 1.5, dark);
  lathe(M, 'x', [-2.52, 0.85, 1.08], [[0, 0], [0, 0.08], [0.32, 0.08], [0.32, 0]], 12, dark);
  return M;
}

/** Archer (17-pdr SP Valentine): 6.68 × 2.76 × 2.25 m over the gun, 15 t, crew of four, the 17-pdr facing over the
 *  engine deck (en.wikipedia "Archer (tank destroyer)"). The Valentine chassis (the Bishop's) turned round: the model's
 *  front is the gun's way, the Valentine's tail (the fixed gun fires inside an arc round the hull's front). The fighting
 *  compartment and the gun measured on the user's reference render (3d_blender_ref GB44_Archer_Custom_guns: its six
 *  views and part metrics, 142.6 px/m) and laid out on the user's 4-view drawing: the open compartment on the Valentine's
 *  nose, its front plate sloped on from the glacis, the sides leaning in, the rim rising to the arrow-shaped gun shield;
 *  the 17-pdr through the shield's point, the barrel out 1.0 m past the tail; the breech, ammunition racks and floor
 *  inside; the searchlight, the stowage tube on the front plate, the silencer and its pipes, the cable reel; the
 *  Archer's own track guards and side skirts, the stowage boxes on the track covers and the engine deck between them with its louvred
 *  cooling grilles, the gun's travelling lock under the barrel. The aerials are left off. */
function buildArcher(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  valentine(M, K, true);
  stretch(M, -1, -1, 1);                                                                                          // turned round: the Valentine's tail is +x
  // ---- fighting compartment: walls from the deck (1.3 m) flaring to ±1.06 m at 1.55 m, then leaning in to the rim,
  // which rises from 1.98 m over the front plate to 2.22 m at the shield; the shield an arrow pointing to the gun's way
  const A0 = plan([[-2.5, 0.42], [-2.3, 0.87], [-0.75, 0.9], [0.1, 0.8], [0.7, 0.03]]);
  const A1 = plan([[-2.3, 0.45], [-2.05, 1.06], [-0.75, 1.08], [0.0, 0.92], [0.6, 0.03]]);
  const B = plan([[-1.97, 0.5], [-1.78, 0.93], [-0.62, 0.95], [0.02, 0.62], [0.36, 0.03]]);
  const rim = x => { const P0 = [[-2.0, 1.98], [-0.75, 2.12], [-0.35, 2.2], [0.4, 2.16]]; for (let i = 1; i < P0.length; i++) if (x <= P0[i][0] || i === P0.length - 1)
    return P0[i - 1][1] + ((P0[i][1] - P0[i - 1][1]) * Math.max(0, x - P0[i - 1][0])) / (P0[i][0] - P0[i - 1][0]); };
  tub(M, A0, A1, 1.3, 1.55, 0.03, hull, K.inner);
  const Ai = tub(M, A1, B, 1.55, rim, 0.03, hull, K.inner);
  deck(M, Ai, 1.42, K.inner);
  // ---- 17-pdr: out through a hole in the shield's point (its collar and hood), the mantlet recessed behind it, the barrel (out to 3.82 m) and its muzzle brake; breech and recoil guard
  const gz = 1.74;
  lathe(M, 'x', [0.42, 0, gz], [[0, 0.105], [0, 0.15], [0.17, 0.15], [0.19, 0.13], [0.19, 0.105]], 6, hull);     // the port's collar at the shield's point
  lathe(M, 'x', [0.46, 0, gz], [[0, 0], [0, 0.105], [0.01, 0.105], [0.01, 0]], 16, dark);                        // the hole, dark round the barrel
  lathe(M, 'x', [0.16, 0, gz], [[0, 0], [0, 0.12], [0.24, 0.11], [0.28, 0.09], [0.28, 0]], 14, hull);            // mantlet, recessed behind it
  M.box(0.36, 0.52, -0.1, 0.1, 1.9, 2.02, hull);                                                                  // the sight hood over the port
  barrel(M, [0.44, 0, gz], [[0.66, 0.072], [2.57, 0.056], [0.15, 0.075]], K.gun);
  M.box(3.71, 3.78, -0.08, 0.08, gz - 0.025, gz + 0.025, dark);                                                   // the brake's ports
  M.box(-0.5, 0.4, -0.17, 0.17, gz - 0.12, gz + 0.12, K.gun); M.box(-0.95, -0.5, -0.2, 0.2, gz - 0.02, gz + 0.02, dark);   // breech, recoil guard
  lathe(M, 'y', [-0.1, -0.22, gz - 0.05], [[0, 0], [0, 0.1], [-0.02, 0.1], [-0.02, 0]], 10, dark);              // elevating handwheel
  for (const f of [1, -1]) for (let k = 0; k < 4; k++) lathe(M, 'x', [-1.85, f * (0.62 + (k % 2) * 0.12), 1.5 + Math.floor(k / 2) * 0.12], [[0, 0], [0, 0.05], [0.7, 0.05], [0.7, 0]], 8, K.gun);   // rounds in their racks
  // ---- on the rim and the front plate: the searchlight, the stowage tube
  v5Rod(M, [-1.05, 0.96, rim(-1.05)], [-1.05, 0.96, 2.15], 0.03, dark, 6);
  lathe(M, 'x', [-1.13, 0.96, 2.18], [[0, 0], [0, 0.07], [0.12, 0.07], [0.15, 0.05], [0.15, 0]], 12, dark);
  v5Rod(M, [-2.72, -0.33, 1.15], [-2.08, -0.62, 1.97], 0.075, hull, 10);
  // ---- on the guards: the silencer and its pipes (right), the cable reel (left, front)
  lathe(M, 'x', [-1.0, -1.15, 1.39], [[0, 0], [0, 0.065], [0.65, 0.065], [0.65, 0]], 12, dark);
  v5Rod(M, [-0.35, -1.15, 1.39], [0.45, -0.95, 1.3], 0.035, dark, 6); v5Rod(M, [-1.0, -1.15, 1.39], [-1.55, -1.2, 1.2], 0.035, dark, 6);
  for (const x of [-0.85, -0.5]) M.box(x - 0.03, x + 0.03, -1.18, -1.08, 1.0, 1.33, dark);
  lathe(M, 'y', [-2.45, 1.08, 1.2], [[0, 0], [0, 0.17], [0.14, 0.17], [0.14, 0]], 14, dark);
  // ---- track guards (the render's): ±0.78–1.39 m, the top 1.17 m, the side skirt down to 0.9 m amidships and to 0.72 m
  // towards the wedge tips at both ends
  const g = (x, z0, z1) => [x, [[0.78, z0], [1.33, z0], [1.39, z0 + Math.min(0.05, (z1 - z0) / 3)], [1.39, z1], [0.78, z1]]];
  const G = [g(-2.86, 0.8, 0.98), g(-2.5, 0.72, 1.17), g(-2.2, 0.72, 1.17), g(-1.2, 0.86, 1.17), g(-0.6, 0.9, 1.17), g(1.2, 0.9, 1.17),
    g(1.8, 0.78, 1.17), g(2.25, 0.72, 1.17), g(2.45, 0.72, 1.16), g(2.8, 0.85, 0.95)];
  for (const f of [1, -1]) v5Loft(M, G.map(([x, sec]) => [x, sec.map(([y, z]) => [f * y, z])]), hull);
  // ---- over the engine, between the compartment and the tail: the stowage boxes on the track covers (left 0.23–1.66 m,
  // right 0.44–1.66 m and a small one behind it, ±0.75–1.3 m, 1.38 and 1.33 m high), the engine deck between them (1.5 m
  // falling to 1.42 m, then the tail plate sloping to 1.15 m) with its louvred cooling grilles
  M.box(0.23, 1.66, 0.755, 1.3, 1.17, 1.38, hull);
  M.box(0.44, 1.66, -1.29, -0.75, 1.17, 1.38, hull);
  M.box(1.7, 2.0, -1.23, -0.84, 1.17, 1.33, hull);
  const dz = x => 1.5 - (x - 0.3) * 0.044;
  M.hex8([[0.3, -0.78, 1.17], [2.1, -0.78, 1.17], [2.1, -0.78, dz(2.1)], [0.3, -0.78, 1.5], [0.3, 0.78, 1.17], [2.1, 0.78, 1.17], [2.1, 0.78, dz(2.1)], [0.3, 0.78, 1.5]], hull);
  M.hex8([[2.1, -0.78, 1.0], [2.62, -0.78, 0.86], [2.62, -0.78, 1.15], [2.1, -0.78, dz(2.1)], [2.1, 0.78, 1.0], [2.62, 0.78, 0.86], [2.62, 0.78, 1.15], [2.1, 0.78, dz(2.1)]], hull);
  for (const f of [1, -1]) for (const [x0, x1] of [[0.62, 1.45], [1.55, 2.0]]) {
    const [a, b] = f > 0 ? [0.12, 0.7] : [-0.7, -0.12], n = Math.round((x1 - x0) / 0.09);
    M.box(x0, x1, a, b, dz(x1) - 0.01, dz(x1) + 0.005, dark);
    for (let k = 0; k <= n; k++) { const x = x0 + 0.03 + (k * (x1 - x0 - 0.06)) / n; M.box(x - 0.018, x + 0.018, a + 0.01, b - 0.01, dz(x) - 0.005, dz(x) + 0.015, hull); }
  }
  for (let k = 0; k < 4; k++) { const t = (k + 0.5) / 4, x = 2.15 + t * 0.4, z = dz(2.1) - t * 0.27; M.box(x - 0.02, x + 0.02, -0.5, 0.5, z, z + 0.02, dark); }   // tail grille
  v5Rod(M, [0.3, 1.05, 1.43], [1.35, 1.05, 1.43], 0.025, dark, 6);                                                     // handrail on the left box
  for (const x of [0.32, 1.33]) M.box(x - 0.02, x + 0.02, 1.03, 1.07, 1.38, 1.43, dark);
  // ---- the gun's travelling lock on the tail, under the barrel: an A-frame and the cradle round the barrel
  for (const f of [1, -1]) v5Rod(M, [2.4, f * 0.2, 1.16], [2.55, f * 0.05, 1.63], 0.035, dark, 6);
  M.box(2.48, 2.62, -0.1, 0.1, 1.6, 1.67, dark);
  for (const f of [1, -1]) M.box(2.48, 2.62, f > 0 ? 0.065 : -0.1, f > 0 ? 0.1 : -0.065, 1.67, 1.79, dark);
  return M;
}

/** Churchill IV (A22) infantry tank: 7.44 × 3.25 × 2.49 m (en.wikipedia "Churchill tank"), the 6-pdr turret. Drawn on
 *  the user's reference render (3d_blender_ref Churchill MK.III: side, top, front views and part metrics) in its own
 *  frame, then scaled to the published size: length over the track horns (its 8.64 m → 7.44 m), width over the air
 *  intakes (4.09 → 3.25 m, which brings its track to 0.59 m, the published 22 in), height to the cupola (3.00 →
 *  2.49 m). The tracks wrap the panniers: eleven small road wheels a side under the side plates, the idler and sprocket
 *  high at the horns; the track guards over the top run running out to the horn caps; the side escape doors and the air
 *  intakes; the plated guard tops; the driver's plate with the hull Besa and the visor over a lower nose; the welded
 *  hexagonal turret (the user's Churchill III/IV drawing) with its bustle, mantlet,
 *  6-pdr and coaxial Besa, the commander's cupola. Left off: the rear jettison fuel tank and its pipe (not part of the
 *  published length), aerials, tools. avre: the AVRE (the user's reference render Churchill MK.III AVRE): the Petard's
 *  loading trough (26 in long, 9½ in bore) on its mounting plate in place of the 6-pdr and the coaxial Besa. */
function buildChurchill(P, kind) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  // running gear (reference frame: x forward, the render's metres): eleven 0.445 m road wheels, the end ones raised,
  // idler ahead and sprocket behind, 0.46 m, 1.32 m up
  const road = [2.605, 2.033, 1.461, 0.888, 0.316, -0.256, -0.828, -1.4, -1.973];
  const idler = { x: 3.942, z: 1.321, r: 0.4645 }, sprocket = { x: -3.289, z: 1.321, r: 0.4645 }, ends = [{ x: 3.359, z: 0.473, r: 0.215 }, { x: -2.702, z: 0.531, r: 0.215 }];
  tracks(M, K, { yc: 1.368, w: 0.748, thick: 0.08, pitch: 0.24, road, R: 0.2225, rz: 0.302, rw: 0.5, sprocket, idler,
    run: [idler, sprocket, ...ends, ...road.map(x => ({ x, z: 0.302, r: 0.2225 }))] });
  for (const f of [1, -1]) for (const { x, z, r } of ends) v5RoadWheel(M, x, f * 1.368, z, r, 0.5, f, K.tyre, K.wheel, dark);
  // hull between the tracks: the lower nose ahead, the driver's plate, the roof, the lower engine deck to the tail
  const h = (zb, zt) => [[0.97, zb], [0.97, zt], [0, zt]];
  loft(M, [[3.7, h(0.62, 1.36)], [3.62, h(0.53, 1.38)], [2.96, h(0.53, 1.5)], [2.95, h(0.53, 1.82)], [2.85, h(0.53, 1.97)],
    [-1.6, h(0.53, 1.97)], [-1.8, h(0.53, 1.82)], [-3.85, h(0.53, 1.82)], [-3.96, h(0.7, 1.7)]], hull);
  // panniers: the side plate between the runs (its lower lip), the recessed band under the guard, the track guard over
  // the top run out to the horn caps
  sides(M, [[3.55, 1.52], [3.75, 1.3], [3.55, 0.95], [3.0, 0.62], [-2.75, 0.62], [-2.95, 0.95], [-2.9, 1.52]], 0.97, 1.76, hull);
  sides(M, [[3.6, 1.75], [3.6, 1.52], [-3.0, 1.52], [-3.0, 1.75]], 0.97, 1.7, hull);
  slot(M, -2.7, 2.95, 0.7, 0.81, 1.77, hull, 0.015);
  sides(M, [[4.69, 1.55], [4.55, 1.8], [4.3, 1.95], [4.0, 2.02], [2.7, 2.0], [-2.98, 2.0], [-3.55, 1.95], [-3.8, 1.82], [-3.96, 1.6], [-3.96, 1.4],
    [-3.85, 1.33], [-3.5, 1.33], [-3.2, 1.55], [-3.0, 1.75], [3.0, 1.75], [3.5, 1.55], [3.9, 1.44], [4.4, 1.25], [4.6, 1.31]], 0.97, 1.81, hull);
  // the guard tops: a row of overlapping rectangular plates along the straight run (the drawing's top view)
  for (const f of [1, -1]) for (let k = 0; k < 15; k++) {
    const x0 = 2.7 - k * 0.379, x1 = x0 - 0.379, [a, b] = f > 0 ? [1.0, 1.78] : [-1.78, -1.0];
    M.hex8([[x1, a, 2.0], [x0, a, 2.0], [x0, a, 2.005], [x1, a, 2.04], [x1, b, 2.0], [x0, b, 2.0], [x0, b, 2.005], [x1, b, 2.04]], hull);
    M.box(x1 - 0.012, x1 + 0.012, a + 0.02, b - 0.02, 2.0, 2.043, dark);                                            // the seam
  }
  for (const f of [1, -1]) {
    // air intake on the pannier; the round escape door with its hinge straps
    const [o, i] = [f * 2.047, f * 1.76], c = (y, z0, z1) => [[-2.172, y, z0], [-0.384, y, z0], [-0.384, y, z1], [-2.172, y, z1]];
    M.hex8(f > 0 ? [...c(i, 1.13, 1.9), ...c(o, 1.2, 1.62)] : [...c(o, 1.2, 1.62), ...c(i, 1.13, 1.9)], hull);
    lathe(M, 'y', [1.713, f * 1.76, 1.2], [[0, 0], [0, 0.36], [0.05 * f, 0.36], [0.06 * f, 0.33], [0.06 * f, 0]], 16, hull);
    for (const z of [1.15, 1.38]) M.box(1.95, 2.3, f > 0 ? 1.76 : -1.8, f > 0 ? 1.8 : -1.76, z, z + 0.06, hull);
  }
  // driver's plate: the hull Besa in its ball (left), the visor and its hinge bars (right); roof hatches and periscopes;
  // the engine deck doors
  lathe(M, 'x', [2.95, 0.348, 1.53], [[0, 0], [0, 0.148], [0.08, 0.13], [0.12, 0.08], [0.13, 0]], 12, hull);
  if (kind === 'croc') {
    // the Crocodile: the flame projector in an armoured housing where the hull Besa was; the trailer's coupling on the tail
    M.box(2.95, 3.12, 0.13, 0.57, 1.38, 1.7, hull);
    barrel(M, [3.12, 0.348, 1.53], [[0.12, 0.075], [0.4, 0.045], [0.08, 0.06]], K.gun, 10);
    M.box(-4.06, -3.95, -0.22, 0.22, 0.78, 0.98, dark);
    lathe(M, 'x', [-4.06, 0, 0.88], [[0, 0], [0, 0.07], [0.04, 0.09], [0.04, 0]], 12, dark);
  } else barrel(M, [3.06, 0.348, 1.53], [[0.2, 0.022]], K.gun, 8);
  lathe(M, 'x', [2.95, -0.48, 1.62], [[0, 0], [0, 0.24], [0.04, 0.22], [0.04, 0]], 14, hull);
  for (const z of [1.52, 1.68]) M.box(2.95, 2.99, -0.8, -0.55, z, z + 0.05, hull);
  M.box(1.66, 2.32, 0.02, 0.7, 1.97, 2.0, hull); M.box(1.66, 2.32, -0.77, -0.09, 1.97, 2.0, hull); M.box(1.985, 1.99, -0.77, 0.7, 2.0, 2.005, dark);
  for (const y of [-0.68, 0.04, 0.6]) lathe(M, 'z', [2.5, y, 1.97], [[0, 0], [0, 0.09], [0.12, 0.09], [0.12, 0]], 8, hull);
  for (const f of [1, -1]) M.box(-3.7, -2.63, f > 0 ? 0.44 : -0.89, f > 0 ? 0.89 : -0.44, 1.82, 1.87, hull);
  M.box(-3.7, -2.63, -0.01, 0.01, 1.82, 1.875, dark);
  // ---- turret (ring centre x 0.33): welded, an uneven hexagon in plan (the drawing's top view at the render's size): the
  // wide front face, the sides spreading to their widest (the cupola's side further back), two rear plates closing to a
  // narrow rear face; upright walls, the roof edge chamfered and rounded down to the front face; the bustle box, the mantlet with the 6-pdr and the coaxial Besa, the roof hatches and periscopes
  if (kind !== 'bp' && kind !== 'arv') {
  M.grp = 1;
  lathe(M, 'z', [0.33, 0, 1.97], [[0, 0], [0, 0.95], [0.13, 0.95], [0.13, 0]], 24, hull);
  const hex = (d, df) => [[1.6 - df, 0.96 - d], [-0.35, 1.17 - d], [-0.93 + d, 0.51 - d / 2], [-0.93 + d, -0.51 + d / 2], [0.17, -1.14 + d], [1.6 - df, -0.96 + d]];
  v5Stack(M, [[2.1, hex(0, 0)], [2.68, hex(0, 0)], [2.79, hex(0.05, 0.15)], [2.86, hex(0.12, 0.45)]], hull);
  M.box(-1.486, -0.9, -0.48, 0.45, 2.13, 2.787, hull);
  M.box(1.244, 1.7, -0.2, 0.35, 2.08, 2.59, hull);
  if (kind === 'avre') {
    // the Petard: mounting plate, spigot block, the trough (bore dark), its lower bracket, side lever and stays
    M.box(1.6, 1.66, -0.39, 0.33, 2.2, 2.6, hull); M.box(1.5, 1.66, -0.12, 0.06, 2.27, 2.44, hull);
    lathe(M, 'x', [1.63, -0.03, 2.35], [[0, 0], [0, 0.15], [0.05, 0.183], [0.72, 0.183], [0.775, 0.17], [0.775, 0.125], [0.7, 0.125], [0.7, 0]], 18, K.gun);
    lathe(M, 'x', [2.32, -0.03, 2.35], [[0, 0], [0, 0.124], [0.01, 0.124], [0.01, 0]], 16, dark);
    M.box(1.6, 1.72, -0.25, 0.14, 2.03, 2.2, hull); M.box(1.7, 1.78, 0.1, 0.34, 2.32, 2.47, hull);
    for (const x of [1.98, 1.7]) v5Rod(M, [x, -0.03, 2.17], [x, -0.03, 2.03], 0.022, dark, 6);
  } else if (kind === 'na75') {
    // the NA75: a Sherman's M34 mount welded on the front, the 75 mm M3 and a coaxial .30 (CoH3 75mm_churchill_he_uk)
    M.box(1.7, 1.8, -0.47, 0.4, 2.13, 2.61, hull);
    lathe(M, 'x', [1.8, -0.065, 2.369], [[0, 0], [0, 0.21], [0.1, 0.18], [0.16, 0.12], [0.16, 0]], 14, hull);
    barrel(M, [1.96, -0.065, 2.369], [[2.5, 0.05]], K.gun);
    barrel(M, [1.8, 0.2, 2.42], [[0.22, 0.022]], K.gun, 8);
  } else {
    // the 6-pounder with its muzzle counterweight, or the OQF 75 mm (CoH3 75mm_churchill_uk): longer, thicker, a plain collar
    barrel(M, [1.7, -0.065, 2.369], kind === '75' ? [[2.25, 0.065], [0.12, 0.076]] : [[1.8, 0.055], [0.15, 0.07], [0.2, 0.1]], K.gun);
    barrel(M, [1.7, 0.141, 2.408], [[0.22, 0.022]], K.gun, 8);
  }
  if (kind === 'cmd') for (const [x, y] of [[-0.55, 0.45], [-0.6, -0.5]]) {                                    // the command tank's two aerials on the turret roof
    lathe(M, 'z', [x, y, 2.86], [[0, 0], [0, 0.06], [0.08, 0.05], [0.08, 0]], 8, dark);
    v5Rod(M, [x, y, 2.94], [x, y, 5.3], 0.01, dark, 5);
  }
  M.box(-0.074, 0.41, -0.92, -0.29, 2.856, 2.876, hull); M.box(-0.39, 0.09, -0.846, -0.217, 2.856, 2.88, hull);
  for (const y of [-0.54, 0.61]) lathe(M, 'z', [0.64, y, 2.86], [[0, 0], [0, 0.07], [0.06, 0.07], [0.06, 0]], 8, hull);
  lathe(M, 'z', [0.75, 0.04, 2.86], [[0, 0], [0, 0.12], [0.03, 0.12], [0.03, 0]], 10, hull);
  M.grp = 0;
  }
  stretch(M, 0.861, kind === 'bp' ? 0.794 * 3.44 / 3.25 : 0.794, 0.83);                                            // to the published size (the A43's wider hull)
  if (kind === 'bp') { blackPrinceTurret(M, K); return M; }
  if (kind === 'arv') { churchillARV(M, K); return M; }
  // the commander's cupola, drawn at the final size so it stays round (centre x 0.03, y 0.35, on the roof at 2.37 m)
  M.grp = 1;
  lathe(M, 'z', [0.034, 0.355, 2.36], [[0, 0], [0, 0.41], [0.07, 0.41], [0.08, 0.36], [0.1, 0.34], [0.1, 0]], 12, hull);
  M.box(-0.19, 0.25, 0.23, 0.35, 2.46, 2.48, hull); M.box(-0.19, 0.25, 0.37, 0.49, 2.46, 2.48, hull);
  M.grp = 0;
  return M;
}

/** The Churchill ARV Mk II (drawn at the final size on the Churchill IV hull): the turret replaced by a fixed box
 *  superstructure with a dummy gun and a roof hatch, the front A-frame jib raised over the nose on its hull brackets and
 *  stayed back to the superstructure, the hook block, the rear earth spade folded up on the tail, a winch drum. */
function churchillARV(M, K) {
  const hull = K.hull, dark = K.dark, R = 1.635;                                                                 // the hull roof
  v5Stack(M, [[R, plan([[1.1, 0.7], [0.9, 0.9], [-0.75, 0.9]])], [2.2, plan([[0.95, 0.6], [0.8, 0.8], [-0.7, 0.8]])]], hull);
  M.box(-0.45, 0.25, -0.35, 0.35, 2.2, 2.24, hull); M.box(-0.11, -0.09, -0.35, 0.35, 2.24, 2.245, dark);          // roof hatch
  const fx = z => 1.1 - (z - R) / (2.2 - R) * 0.15;                                                              // the superstructure front at z
  barrel(M, [fx(1.95), -0.05, 1.95], [[0.25, 0.08], [1.55, 0.045]], K.gun, 10);                                  // dummy gun
  // the A-frame jib: hull brackets on the nose, two legs to the head over the nose, stays back to the superstructure
  const head = [3.55, 0, 3.0];
  for (const f of [1, -1]) {
    M.box(2.56, 2.74, f * 0.6 - 0.06, f * 0.6 + 0.06, 1.24, 1.42, dark);
    v5Rod(M, [2.65, f * 0.6, 1.36], [head[0], f * 0.1, head[2]], 0.055, hull, 8);
    v5Rod(M, [head[0] - 0.05, f * 0.1, head[2] - 0.02], [0.95, f * 0.4, 2.2], 0.02, dark, 5);
  }
  M.box(head[0] - 0.12, head[0] + 0.12, -0.16, 0.16, head[2] - 0.1, head[2] + 0.1, dark);                         // head block
  v5Rod(M, [head[0], 0, head[2] - 0.1], [head[0], 0, 2.05], 0.012, K.black, 4); M.box(head[0] - 0.08, head[0] + 0.08, -0.08, 0.08, 1.85, 2.05, dark);   // hoist cable, hook block
  // winch drum on the engine deck behind the superstructure, the earth spade folded up on the tail
  lathe(M, 'y', [-1.3, -0.55, 1.82], [[0, 0], [0, 0.18], [1.1, 0.18], [1.1, 0]], 14, dark);                    // sits on the deck
  for (const f of [1, -1]) M.box(-1.42, -1.18, f * 0.55, f * 0.61, R, 1.86, dark);                              // brackets against the drum ends
  M.box(-3.52, -3.41, -0.85, 0.85, 0.9, 1.5, hull);
  for (const f of [1, -1]) M.box(-3.55, -3.41, f * 0.7 - 0.05, f * 0.7 + 0.05, 0.85, 1.55, dark);
}

/** The Black Prince (A43) turret (grp 1), drawn at the final size on the Churchill's ring (x 0.28): a large welded box
 *  turret, the front leaning back behind a wide external mantlet, the sides and the overhanging rear bustle leaning in, the
 *  roof chamfered; the 17-pounder (muzzle at 5.40 m, 8.81 m overall from the tail), the coaxial Besa, the commander's
 *  cupola (left), the loader's hatch, periscopes and the 2-inch smoke bomb thrower. */
function blackPrinceTurret(M, K) {
  const hull = K.hull, dark = K.dark;
  M.grp = 1;
  lathe(M, 'z', [0.28, 0, 1.6], [[0, 0], [0, 0.9], [0.07, 0.9], [0.07, 0]], 24, hull);                             // ring
  const lv = (z, f, s, r) => [z, plan([[f, s - 0.3], [f - 0.32, s], [r + 0.3, s], [r, s - 0.28]])];
  v5Stack(M, [lv(1.66, 1.36, 1.1, -1.24), lv(2.4, 1.26, 1.05, -1.18), lv(2.5, 1.14, 0.97, -1.12)], hull);
  const fx = z => 1.36 - (z - 1.66) / 0.74 * 0.1, side = z => 1.1 - (z - 1.66) / 0.74 * 0.05;                     // the front plate's x, the side's y at z
  M.hex8([[fx(1.8), -0.44, 1.8], [1.46, -0.44, 1.8], [1.46, 0.44, 1.8], [fx(1.8), 0.44, 1.8], [fx(2.3), -0.44, 2.3], [1.46, -0.44, 2.3], [1.46, 0.44, 2.3], [fx(2.3), 0.44, 2.3]], hull);   // mantlet
  M.box(1.46, 1.52, -0.14, 0.14, 1.94, 2.14, hull);
  barrel(M, [1.52, 0, 2.04], [[0.3, 0.1], [3.44, 0.065], [0.14, 0.085]], K.gun);                                    // 17-pounder
  barrel(M, [1.46, 0.27, 2.12], [[0.2, 0.022]], K.gun, 8);                                                         // coaxial Besa
  lathe(M, 'z', [-0.45, 0.45, 2.5], [[0, 0], [0, 0.34], [0.09, 0.34], [0.11, 0.3], [0.13, 0.28], [0.13, 0]], 14, hull);   // cupola
  M.box(-0.68, -0.22, 0.38, 0.52, 2.63, 2.72, hull);
  M.box(-0.75, -0.1, -0.85, -0.2, 2.5, 2.53, hull); M.box(-0.43, -0.42, -0.85, -0.2, 2.53, 2.535, dark);         // loader's hatch
  for (const y of [-0.55, 0.05]) M.box(0.55, 0.7, y - 0.07, y + 0.07, 2.5, 2.6, dark);                            // periscopes
  v5Rod(M, [0.75, -0.62, 2.5], [0.95, -0.62, 2.66], 0.04, dark, 8);                                               // smoke bomb thrower
  for (const f of [1, -1]) M.hex8([[-1.0, f * side(1.85), 1.85], [-0.3, f * side(1.85), 1.85], [-0.3, f * (side(1.85) + 0.13), 1.85], [-1.0, f * (side(1.85) + 0.13), 1.85],
    [-1.0, f * side(2.2), 2.2], [-0.3, f * side(2.2), 2.2], [-0.3, f * (side(2.2) + 0.13), 2.2], [-1.0, f * (side(2.2) + 0.13), 2.2]], hull);   // side stowage bins
  M.grp = 0;
}

/** CMP (Canadian Military Pattern) 15cwt 4×4 with the No. 13 cab: 4.32 × 2.13 × 2.29 m, wheelbase 2.54 m (CMP data,
 *  Gregg, Canadian Military Pattern Vehicles); no reference model: the published drawings: the short bonnet, the
 *  reverse-sloped windscreen, the GS body. kind: gs (canvas tilt; also the Pheasant's tractor and the repair and supply
 *  truck), medical (box ambulance body), aa (open bed with a quad .303 anti-aircraft mount). */
function buildCMP(P, kind) {
  // The user's reference (3d_blender_ref cmp_chevrolet_c15a_15cwt: a C15A with the No. 13 cab and the GS body, side, end,
  // top and under views) and its 15cwt GP blueprint (orthographic: side, front, rear, top) at the published 171 in (4.34 m)
  // length: the blueprint then has the 101 in wheelbase (2.54 m), the cab roof at 2.32 m (published 90 in) and the tilt
  // at 2.56 m (published 97–102 in by source). Mirror arms kept inside the published 88 in (2.235 m) width.
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  for (const x of [1.535, -1.03]) {
    axle(M, K, x, 0.85, 0.45, 0.33, { guard: false });
    v5Rod(M, [x, -0.85, 0.45], [x, 0.85, 0.45], 0.05, dark); lathe(M, 'y', [x, -0.12, 0.45], [[0, 0], [0, 0.19], [0.24, 0.19], [0.24, 0]], 14, dark);   // axle, differential
  }
  M.box(-2.07, 2.0, -0.45, 0.45, 0.6, 0.8, dark);                                                              // chassis rails
  lathe(M, 'x', [-0.2, -0.72, 0.62], [[0, 0], [0, 0.13], [0.5, 0.13], [0.5, 0]], 12, dark);                     // fuel tank
  // No. 13 cab, lower: the block between the wheels, the bonnet sloping from the windscreen (1.62 m) down to the front panel
  // (1.38 m; grille, lamps), the big rounded front fenders flaring out to the full width with the cab sides above them
  const top = x => (x > 1.45 ? 1.62 - (x - 1.45) * 0.44 : 1.62);
  loft(M, [[0.27, [[0.6, 0.75], [0.6, 1.62], [0, 1.62]]], [1.45, [[0.6, 0.75], [0.6, 1.62], [0, 1.62]]], [2.0, [[0.6, 0.8], [0.6, 1.38], [0, 1.38]]]], hull);
  M.box(2.0, 2.02, -0.25, 0.25, 0.85, 1.34, K.grille);
  for (const f of [1, -1]) { lathe(M, 'x', [1.97, f * 0.42, 1.2], [[0, 0], [0, 0.13], [0.05, 0.13], [0.08, 0.1], [0.08, 0]], 14, dark); lathe(M, 'x', [2.04, f * 0.42, 1.2], [[0, 0], [0, 0.09], [0.01, 0]], 12, K.glass); }
  const arch = [[2.02, 0.8], [1.98, 1.0], [1.86, 1.15], [1.7, 1.24], [1.52, 1.27], [1.32, 1.24], [1.12, 1.13], [0.96, 0.97], [0.86, 0.8]];
  for (let i = 0; i + 1 < arch.length; i++) {
    const [p, q] = [arch[i], arch[i + 1]];
    sides(M, [[p[0], p[1]], [q[0], q[1]], [q[0], top(q[0])], [p[0], top(p[0])]], 0.88, 0.93, hull);
    for (const f of [1, -1]) M.hex8([[p[0], f * 0.6, p[1]], [q[0], f * 0.6, q[1]], [q[0], f * 1.07, q[1] - 0.04], [p[0], f * 1.07, p[1] - 0.04],
      [p[0], f * 0.6, p[1] + 0.03], [q[0], f * 0.6, q[1] + 0.03], [q[0], f * 1.07, q[1]], [p[0], f * 1.07, p[1]]], hull);
  }
  sides(M, [[0.86, 0.93], [0.27, 0.93], [0.27, 1.62], [0.86, 1.62]], 0.6, 0.93, hull);
  sides(M, [[0.85, 0.62], [0.35, 0.62], [0.35, 0.93], [0.85, 0.93]], 0.65, 0.88, dark);                          // step and battery box
  lathe(M, 'z', [1.62, 0.95, 1.2], [[0, 0], [0, 0.08], [0.55, 0.08], [0.58, 0.05], [0.58, 0]], 12, dark);        // air cleaner on the left fender
  // brush guard over the bumper
  M.box(2.02, 2.17, -1.0, 1.0, 0.66, 0.82, dark);
  for (const f of [1, -1]) v5Rod(M, [2.12, f * 0.33, 0.82], [2.12, f * 0.33, 1.22], 0.03, dark, 6);
  v5Rod(M, [2.12, -0.33, 1.1], [2.12, 0.33, 1.1], 0.025, dark, 6);
  // upper cab: the windscreen leaning forward to 2.2 m, the roof rising to 2.32 m at the back; glass, roof hatch, mirrors
  M.hex8([[1.43, -0.93, 1.62], [1.43, 0.93, 1.62], [0.27, 0.93, 1.62], [0.27, -0.93, 1.62], [1.54, -0.9, 2.2], [1.54, 0.9, 2.2], [0.27, 0.9, 2.32], [0.27, -0.9, 2.32]], hull);
  for (const f of [1, -1]) {
    M.hex8([[1.45, f * 0.03, 1.7], [1.45, f * 0.76, 1.7], [1.44, f * 0.76, 1.7], [1.44, f * 0.03, 1.7], [1.55, f * 0.03, 2.13], [1.55, f * 0.76, 2.13], [1.54, f * 0.76, 2.13], [1.54, f * 0.03, 2.13]], K.glass);
    M.box(0.51, 1.35, f * 0.925 - 0.005, f * 0.925 + 0.005, 1.69, 2.08, K.glass);
    v5Rod(M, [1.45, f * 0.9, 1.7], [1.45, f * 1.06, 1.72], 0.012, dark, 6); M.box(1.43, 1.47, f * 1.06 - 0.05, f * 1.06 + 0.05, 1.66, 1.84, dark);   // mirror
  }
  M.box(0.6, 1.1, 0.05, 0.75, 2.24, 2.3, hull);                                                                 // roof hatch
  // the spare wheel upright behind the cab
  lathe(M, 'x', [-0.045, 0, 1.6], [[0, 0], [0, 0.3], [0.01, 0.32], [0.01, 0.41], [0.03, 0.45], [0.27, 0.45], [0.29, 0.41], [0.29, 0.32], [0.3, 0.3], [0.3, 0]], 20, K.tyre);
  M.box(-0.07, -0.04, -0.08, 0.08, 0.95, 1.6, dark);
  // body: plank sides with lockers; GS: the flat-topped tilt with rounded edges and a window each side; the ambulance's box
  // body; or the open bed with the AA mount and the tilt hoops stripped
  const B = plan([[-0.07, 1.08], [-2.07, 1.08]]);
  M.box(-2.17, -2.07, -0.06, 0.06, 0.7, 0.85, dark);                                                           // tow hook
  for (const f of [1, -1]) M.box(-2.09, -2.07, f * 0.85 - 0.06, f * 0.85 + 0.06, 1.0, 1.1, K.lamp);              // tail lamps
  deck(M, B, 0.95, K.wood);
  if (kind === 'medical') {
    M.box(-2.07, -0.07, -1.08, 1.08, 0.95, 2.45, K.canvas);
    const white = M.mat([206, 200, 186], { spec: 0.03, noise: 0.8 });                                     // the cross's white field
    for (const f of [1, -1]) { M.box(-1.6, -0.6, f * 1.09 - 0.005, f * 1.09 + 0.005, 1.45, 2.05, white); M.box(-1.32, -0.88, f * 1.097 - 0.003, f * 1.097 + 0.003, 1.68, 1.82, K.lamp); M.box(-1.17, -1.03, f * 1.097 - 0.003, f * 1.097 + 0.003, 1.53, 1.97, K.lamp); }
    return M;
  }
  const Ai = tub(M, B, B, 0.95, 1.55, 0.03, hull, K.inner);
  deck(M, Ai, 0.97, K.inner);
  for (const f of [1, -1]) for (const [a, b] of [[-0.9, -0.3], [-2.0, -1.45]]) M.box(a, b, f * 1.08 - 0.03, f * 1.08 + 0.03, 1.02, 1.42, hull);   // lockers
  if (kind === 'aa') {
    lathe(M, 'z', [-1.05, 0, 0.97], [[0, 0], [0, 0.12], [0.9, 0.06], [0.9, 0]], 10, dark);                      // pedestal
    for (const y of [0.12, -0.12]) for (const dz of [0, 0.16]) barrel(M, [-1.3, y, 1.87 + dz], [[0.45, 0.035], [0.55, 0.012]], K.gun, 8);
    for (const y of [0.12, -0.12]) lathe(M, 'z', [-1.15, y, 1.97], [[0, 0], [0, 0.09], [0.04, 0.09], [0.04, 0]], 12, dark);   // drum magazines
    M.box(-1.35, -0.95, -0.35, 0.35, 1.77, 1.92, dark);
    for (const x of [-0.12, -1.07, -2.02]) { M.box(x - 0.025, x + 0.025, -1.06, 1.06, 2.48, 2.52, dark);         // the hoops, stripped
      for (const f of [1, -1]) M.box(x - 0.025, x + 0.025, f * 1.06 - 0.025, f * 1.06 + 0.025, 1.55, 2.5, dark); }
    return M;
  }
  const tilt = [[1.1, 1.55], [1.1, 2.46], [1.07, 2.52], [1.0, 2.56], [0, 2.56]];
  loft(M, [[-0.07, tilt], [-2.08, tilt]], K.canvas);
  for (const f of [1, -1]) M.box(-1.67, -1.3, f * 1.1 - 0.005, f * 1.1 + 0.005, 2.01, 2.25, dark);              // tilt windows
  return M;
}

/** Chevrolet WB 30-cwt 4×2 as the Long Range Desert Group stripped it: 5.3 × 2.1 m, 1.8 m to the body (IWM, the
 *  recovered LRDG truck), 134 in (3.40 m) wheelbase (truck-encyclopedia); no reference model: the published description.
 *  Doors, windscreen and roof removed, the condenser can on the bumper, single sand tyres, the steel body with sand
 *  channels on its sides, fuel tins and bedrolls. kind: mg (twin Vickers K forward of the passenger, a Vickers on a pedestal
 *  over the tail) or 2pdr (the twin Vickers K and a 2-pounder on its platform in the body, firing over the tail). */
function buildLRDG(P, kind) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark, R = 0.46, FX = 1.8, RX = -1.6;
  // axle beams ending on the wheel discs (the rear one in the differential), U-bolts, leaf springs, chassis rails on them
  const WI = 0.8 - 0.135;                                                                                      // the wheels' inner faces
  for (const x of [FX, RX]) {
    axle(M, K, x, 0.8, R, 0.27, { guard: false });
    for (const [a, b] of x === RX ? [[-WI, -0.12], [0.12, WI]] : [[-WI, WI]]) M.box(x - 0.05, x + 0.05, a, b, R - 0.05, R + 0.05, dark);
    for (const f of [1, -1]) { M.box(x - 0.05, x + 0.05, f * 0.4 - 0.05, f * 0.4 + 0.05, R + 0.05, 0.57, dark); M.box(x - 0.45, x + 0.45, f * 0.4 - 0.05, f * 0.4 + 0.05, 0.53, 0.57, dark); }
  }
  lathe(M, 'y', [RX, -0.12, R], [[0, 0], [0, 0.19], [0.24, 0.19], [0.24, 0]], 14, dark);                       // differential
  M.box(-2.55, 2.45, -0.45, 0.45, 0.57, 0.74, dark);                                                           // chassis rails
  // front: bumper with the condenser can and its pipe, the radiator grille, the rounded bonnet
  M.box(2.45, 2.57, -0.95, 0.95, 0.55, 0.7, dark);
  for (const f of [1, -1]) M.box(2.4, 2.46, f * 0.4 - 0.04, f * 0.4 + 0.04, 0.55, 0.72, dark);
  lathe(M, 'z', [2.51, 0.3, 0.7], [[0, 0], [0, 0.09], [0.36, 0.09], [0.38, 0.05], [0.38, 0]], 12, dark);
  v5Rod(M, [2.51, 0.3, 1.06], [2.36, 0.3, 1.24], 0.025, dark, 6);
  loft(M, [[2.38, [[0.4, 0.74], [0.42, 1.2], [0.3, 1.32], [0, 1.34]]], [1.28, [[0.45, 0.74], [0.47, 1.26], [0.34, 1.38], [0, 1.4]]]], hull);
  M.box(2.38, 2.41, -0.3, 0.3, 0.78, 1.22, K.grille);
  for (let k = 0; k < 7; k++) { const y = -0.27 + k * 0.09; M.box(2.4, 2.42, y - 0.012, y + 0.012, 0.78, 1.22, dark); }
  for (const f of [1, -1]) for (let k = 0; k < 4; k++) { const x = 1.5 + k * 0.12, y = 0.41 + ((2.38 - x) / 1.1) * 0.05; M.box(x - 0.025, x + 0.025, f * y - 0.008, f * y + 0.008, 1.0, 1.18, K.grille); }   // bonnet louvres
  // front wings over the wheels down to the running boards, the head lamps on their stalks
  const arc = Array.from({ length: 10 }, (_, k) => { const t = 0.12 + (k / 9) * (Math.PI - 0.24); return [FX + Math.cos(t) * 0.6, R + Math.sin(t) * 0.6]; });
  arc.push([1.0, 0.76], [0.4, 0.76]);
  for (let i = 0; i + 1 < arc.length; i++) { const [p, q] = [arc[i], arc[i + 1]];
    for (const f of [1, -1]) M.hex8([[p[0], f * 0.44, p[1]], [q[0], f * 0.44, q[1]], [q[0], f * 1.0, q[1]], [p[0], f * 1.0, p[1]],
      [p[0], f * 0.44, p[1] + 0.035], [q[0], f * 0.44, q[1] + 0.035], [q[0], f * 1.0, q[1] + 0.035], [p[0], f * 1.0, p[1] + 0.035]], hull); }
  const wz = x => { for (let i = 0; i + 1 < arc.length; i++) { const [p, q] = [arc[i], arc[i + 1]]; if ((x - p[0]) * (x - q[0]) <= 0) return p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]) + 0.035; } };   // the wing's top at x
  for (const f of [1, -1]) { v5Rod(M, [2.18, f * 0.66, wz(2.18)], [2.18, f * 0.66, 1.03], 0.025, dark, 6); lamp(M, K, 2.15, f * 0.66, 1.12, 0.09); }
  // the open cab: scuttle and dash, floor, bench seat, right-hand steering, the sun compass on the dash
  M.box(1.08, 1.28, -0.72, 0.72, 0.74, 1.45, hull);
  M.box(0.38, 1.08, -0.72, 0.72, 0.74, 0.8, K.inner);
  M.box(0.45, 0.85, -0.7, 0.7, 0.8, 1.0, K.seat); M.box(0.38, 0.48, -0.7, 0.7, 1.0, 1.4, K.seat);
  v5Rod(M, [1.08, -0.4, 1.15], [0.9, -0.4, 1.36], 0.025, dark, 6);
  lathe(M, 'z', [0.9, -0.4, 1.34], [[0, 0.17], [0, 0.2], [0.03, 0.2], [0.03, 0.17], [0, 0.17]], 18, K.black);   // steering wheel rim
  M.box(0.88, 0.92, -0.58, -0.22, 1.35, 1.37, K.black);
  v5Rod(M, [1.2, -0.12, 1.45], [1.2, -0.12, 1.55], 0.015, dark, 5); lathe(M, 'z', [1.2, -0.12, 1.55], [[0, 0], [0, 0.08], [0.015, 0.08], [0.02, 0]], 14, K.wheel);   // sun compass
  // body: subframe on the rails, steel sides, the sand channels in brackets along both sides, tail lamps, tow hook
  M.box(-2.65, 0.35, -0.45, 0.45, 0.74, 1.03, dark);
  const B = plan([[0.35, 1.0], [-2.65, 1.0]]);
  const Ai = tub(M, B, B, 1.03, 1.45, 0.03, hull, K.inner);
  deck(M, Ai, 1.05, K.wood);
  for (const f of [1, -1]) {
    const [ya, yb] = onSide(f, 1.0, 1.05);                                                                    // on the wall's outer face
    for (const [z0, z1] of [[1.04, 1.22], [1.25, 1.43]]) { M.box(-2.35, -0.15, ya, yb, z0, z1, dark);
      M.box(-2.33, -0.17, f * 1.05 - 0.004, f * 1.05 + 0.004, z0 + 0.05, z1 - 0.05, K.black); }                   // channel and its groove
    for (const x of [-0.4, -2.1]) M.box(x - 0.04, x + 0.04, ...onSide(f, 1.0, 1.06), 1.04, 1.45, K.black);        // brackets
    M.box(-2.67, -2.65, f * 0.85 - 0.06, f * 0.85 + 0.06, 1.1, 1.2, K.lamp);
  }
  M.box(-2.75, -2.65, -0.06, 0.06, 0.62, 0.74, dark);
  // load: fuel tins against the front board, bedrolls and ammunition boxes
  for (let i = 0; i < 6; i++) for (const f of [1, -1]) { const y = f * (0.12 + i * 0.14); M.box(0.0, 0.3, y - 0.065, y + 0.065, 1.05, 1.4, i % 2 ? K.canvas : dark); }
  for (const [x, y] of [[-0.55, 0.55], [-0.55, -0.55]]) lathe(M, 'y', [x, y - 0.35, 1.17], [[0, 0], [0, 0.12], [0.7, 0.12], [0.7, 0]], 12, K.canvas);
  for (const [x, y] of [[-1.15, 0.7], [-1.15, -0.7], [-2.3, 0.6], [-2.3, -0.6]]) M.box(x - 0.2, x + 0.2, y - 0.12, y + 0.12, 1.05, 1.3, dark);
  // twin Vickers K on a post forward of the passenger (left), pan magazines on top
  v5Rod(M, [1.2, 0.45, 1.45], [1.2, 0.45, 1.62], 0.03, dark, 8);
  M.box(1.02, 1.36, 0.37, 0.53, 1.62, 1.72, K.gun);
  for (const y of [0.4, 0.5]) { barrel(M, [1.36, y, 1.67], [[0.5, 0.018], [0.06, 0.026]], K.gun, 8); lathe(M, 'z', [1.17, y, 1.72], [[0, 0], [0, 0.07], [0.03, 0.07], [0.03, 0]], 12, dark); }
  for (const y of [0.4, 0.5]) v5Rod(M, [1.02, y, 1.67], [0.92, y, 1.6], 0.012, dark, 5);                            // spade grips
  if (kind === '2pdr') {
    // the 2-pounder on its platform in the body, firing over the tail: hub, top carriage, cheeks, the shield leaning back
    // from the muzzle side, the tube (L/52, to x −2.6), recoil cylinders, breech ring
    const xt = -1.0, zt = 1.8, sx = z => xt - 0.34 + (z - 1.35) * 0.36;
    lathe(M, 'z', [xt - 0.1, 0, 1.05], [[0, 0], [0, 0.26], [0.18, 0.24], [0.18, 0]], 20, hull);
    M.box(xt - 0.25, xt + 0.5, -0.24, 0.24, 1.23, 1.37, hull);
    for (const f of [1, -1]) M.box(xt - 0.05, xt + 0.45, ...onSide(f, 0.135, 0.185), 1.37, 1.71, hull);           // cheeks up to the cradle
    const sh = (y0, y1, y2, y3, z0, z1) => M.hex8([[sx(z0), y0, z0], [sx(z0), y1, z0], [sx(z1), y3, z1], [sx(z1), y2, z1],
      [sx(z0) + 0.012, y0, z0], [sx(z0) + 0.012, y1, z0], [sx(z1) + 0.012, y3, z1], [sx(z1) + 0.012, y2, z1]], hull);
    for (const f of [1, -1]) { const [a, b] = onSide(f, 0.06, 0.62), [c, d] = onSide(f, 0.06, 0.48);
      sh(a, b, a, b, 1.35, 2.01); sh(a, b, c, d, 2.01, 2.15); }                                                  // shield halves, top outer corners cut
    M.hex8([[sx(1.35), -0.06, 1.35], [sx(1.35), 0.06, 1.35], [sx(1.67), 0.06, 1.67], [sx(1.67), -0.06, 1.67],
      [sx(1.35) + 0.012, -0.06, 1.35], [sx(1.35) + 0.012, 0.06, 1.35], [sx(1.67) + 0.012, 0.06, 1.67], [sx(1.67) + 0.012, -0.06, 1.67]], hull);
    for (const f of [1, -1]) { const [y0, y1] = onSide(f, 0.185, 0.3), b = z => sx(z) + 0.012;                      // brackets: shield back to the cheeks
      M.hex8([[b(1.51), y0, 1.51], [xt - 0.05, y0, 1.51], [xt - 0.05, y1, 1.51], [b(1.51), y1, 1.51], [b(1.57), y0, 1.57], [xt - 0.05, y0, 1.57], [xt - 0.05, y1, 1.57], [b(1.57), y1, 1.57]], dark); }
    M.box(xt - 0.7, xt + 0.7, -0.135, 0.135, 1.62, 1.71, hull);                                                   // cradle (the recoil cylinders in it)
    M.box(xt + 0.42, xt + 0.7, -0.09, 0.09, 1.71, zt + 0.1, K.gun);                                               // breech ring on the cradle
    barrel(M, [xt - 1.6, 0, zt], [[0.02, 0.04], [1.38, 0.034], [0.02, 0.04], [0.6, 0.048]], K.gun, 14);           // L/52 tube to the breech
    M.box(xt + 0.15, xt + 0.4, 0.1, 0.16, 1.71, 1.85, dark);                                                      // sight
  } else {
    // Vickers on a pedestal over the tail: column, cradle, receiver, the water-jacketed barrel, ammunition box
    lathe(M, 'z', [-1.85, 0, 1.05], [[0, 0], [0, 0.12], [0.06, 0.08], [0.69, 0.06], [0.69, 0]], 12, dark);
    M.box(-2.0, -1.72, -0.08, 0.08, 1.74, 1.84, dark);
    M.box(-1.95, -1.62, -0.07, 0.07, 1.84, 1.98, K.gun);
    barrel(M, [-2.61, 0, 1.91], [[0.06, 0.03], [0.6, 0.055]], K.gun, 12);
    M.box(-1.86, -1.66, 0.07, 0.23, 1.8, 1.94, dark);
    for (const f of [1, -1]) v5Rod(M, [-1.62, f * 0.05, 1.9], [-1.5, f * 0.05, 1.86], 0.012, dark, 5);
  }
  return M;
}

/** The Crusader III turret (grp 1): a flat front plate with the 6-pounder in a box mantlet, the sides pointed at x 0.55 m. */
function crusader3Turret(M, K) {
  const hull = K.hull, lv = (z, h) => [z, plan(h)];
  v5Stack(M, [lv(1.47, [[1.29, 0.6], [0.55, 0.72], [-0.4, 0.6]]), lv(1.6, [[1.3, 0.72], [0.55, 0.98], [-0.68, 0.72]]),
    lv(1.87, [[1.3, 0.55], [0.55, 0.75], [-0.67, 0.6]]), lv(2.05, [[0.55, 0.5], [0.3, 0.55], [-0.62, 0.5]])], hull);
  frustum(M, -0.2, 0.3, -0.47, 0.47, 2.05, 2.08, 0.01, 0.01, hull);                                                 // split roof hatch
  frustum(M, 0.04, 0.06, -0.47, 0.47, 2.08, 2.09, 0, 0, K.dark);
  lathe(M, 'z', [0.9, 0.22, 1.96], [[0, 0], [0, 0.11], [0.05, 0.09], [0.07, 0]], 12, hull);                          // vent
  for (const [x, y] of [[0.7, 0.45], [0.55, -0.33], [-0.25, -0.15]]) frustum(M, x - 0.07, x + 0.07, y - 0.05, y + 0.05, 2.0, 2.14, 0.01, 0.01, K.dark);   // periscopes
  for (const [x, z] of [[1.08, 1.86], [-0.5, 2.03]]) for (const f of [1, -1]) lathe(M, 'z', [x, f * 0.53, z], [[0, 0], [0, 0.09], [0.07, 0.07], [0.1, 0]], 10, hull);   // domes
  frustum(M, -0.98, -0.56, -0.54, 0.54, 1.56, 1.95, 0.06, 0, hull);                                                  // rear stowage box
  frustum(M, 1.3, 1.37, -0.13, 0.32, 1.54, 1.78, 0, 0, hull);                                                         // box mantlet
  barrel(M, [1.37, 0, 1.6], [[0.13, 0.08], [1.25, 0.06], [0.23, 0.075]], K.gun, 12);                                 // 6-pounder
  barrel(M, [1.37, 0.17, 1.68], [[0.12, 0.022]], K.gun, 8);                                                           // coaxial Besa
}

/** The Crusader AA Mk I turret (grp 1): open-topped sloped walls round the 40 mm Bofors, a slot up the front plate for it. */
function crusaderAATurret(M, K) {
  const hull = K.hull, dark = K.dark, fn = [0.815, 0.58];                                                         // the front plate's outward normal
  const Ai = tub(M, plan([[1.57, 0.97], [-0.39, 0.97]]), plan([[0.83, 0.73], [-0.07, 0.73]]), 1.5, 2.54, 0.03, hull, K.inner);
  deck(M, Ai, 1.53, K.inner);
  slab(M, [1.485, 1.62], [0.83, 2.54], -0.12, 0.22, fn, 0.006, K.black);                                         // the gun slot
  // the Bofors: cradle and receiver, the auto-loader guides, the recoil spring housing, the barrel and its flash hider
  M.box(0.33, 1.38, -0.16, 0.16, 1.7, 1.98, dark);
  M.box(0.43, 0.75, -0.1, 0.1, 1.98, 2.28, dark);
  frustum(M, -0.17, 0.43, -0.5, -0.1, 1.53, 1.75, 0.05, 0.05, dark);                                               // the mount's base
  lathe(M, 'x', [1.38, 0, 1.85], [[0, 0], [0, 0.09], [0.35, 0.09], [0.35, 0.06], [0.4, 0.06], [0.4, 0]], 14, K.gun);
  barrel(M, [1.78, 0, 1.85], [[1.33, 0.045], [0.15, 0.06]], K.gun, 12);
  lathe(M, 'y', [-0.16, 0, 2.47], [[-0.71, 0], [-0.71, 0.075], [0.71, 0.075], [0.71, 0]], 12, K.canvas);              // rolled sheet over the rear wall
  v5Rod(M, [-0.42, 0.15, 1.66], [-0.19, 0.15, 2.33], 0.07, dark, 10);                                               // spare barrel case
  lathe(M, 'z', [0.48, -0.42, 1.53], [[0, 0], [0, 0.05], [0.3, 0.05], [0.3, 0.17], [0.36, 0.17], [0.36, 0]], 14, dark);   // gunner's seat
  v5Rod(M, [0.6, -0.5, 2.2], [1.25, -0.5, 2.2], 0.015, dark, 6);                                                     // the sight bar and its ring sight
  lathe(M, 'x', [1.05, -0.5, 2.2], [[0, 0], [0, 0.09], [0.012, 0.09], [0.012, 0.075], [0, 0.075]], 16, dark);
  lathe(M, 'y', [0.62, 0.16, 1.88], [[0, 0], [0, 0.11], [0.025, 0.11], [0.025, 0]], 14, dark);                       // elevation handwheel
}

/** Crusader II (A15 Mk VI A, 2-pounder) on the user's Crusader III reference render: the same hull, Christie running gear,
 *  side plates, bins and jettison tank; the Mk II's own turret, internal mantlet, 2-pounder and the hull Besa turret from the
 *  user's Crusader II render (both 1:1: the 0.81 m wheels are the published 32 in). Rear sprocket, front idler.
 *  `mark` 3: the Crusader III from its render: the flat-fronted turret, the 6-pounder, a round cover where the Besa turret was;
 *  'aa': the Crusader III AA Mk I from its render: the same cover, the open 40 mm Bofors turret. */
function buildCrusader(P, mark = 2) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  // ---- running gear: five 0.81 m Christie wheels (pairs 0.30 m wide) 0.865 m apart, the idler ahead, the sprocket behind
  const yc = 1.158, R = 0.4065, rz = 0.465, road = [1.847, 0.982, 0.117, -0.748, -1.613];
  const sprocket = { x: -2.394, z: 0.594, r: 0.353 }, idler = { x: 2.747, z: 0.711, r: 0.252 };
  tracks(M, K, { yc, w: 0.275, thick: 0.05, pitch: 0.12, sprocket, idler,
    run: [{ ...sprocket, r: 0.3 }, idler, ...road.map(x => ({ x, z: rz, r: R }))] });
  for (const f of [1, -1]) {
    for (const x of road) for (const d of [-0.085, 0.085]) v5RoadWheel(M, x, f * (yc + d), rz, R, 0.12, f, K.tyre, K.wheel, dark);
    for (const x of road) M.hex8([[x + 0.06, f * 0.98, 0.56], [x + 0.36, f * 0.98, 0.7], [x + 0.36, f * 0.98, 0.78], [x + 0.06, f * 0.98, 0.64],
      [x + 0.06, f * 1.01, 0.56], [x + 0.36, f * 1.01, 0.7], [x + 0.36, f * 1.01, 0.78], [x + 0.06, f * 1.01, 0.64]], dark);   // the leading arms
  }
  // ---- lower hull between the tracks: the nose plates, the belly, the rear plate
  M.prismXZ([[2.6, 0.36], [2.99, 0.76], [2.86, 1.1], [2.32, 1.25], [-2.9, 1.25], [-2.95, 0.85], [-2.7, 0.36]], -0.98, 0.98, hull);
  for (const f of [1, -1]) {
    lamp(M, K, 2.9, f * 0.52, 1.0, 0.075);                                                                           // head lamps on the nose
    lathe(M, 'x', [2.97, f * 0.3, 0.74], [[0, 0], [0, 0.06], [0.04, 0.05], [0.04, 0]], 8, dark);                     // tow hooks
    lathe(M, 'x', [-2.82, f * 0.5, 0.62], [[0, 0], [0, 0.06], [-0.04, 0.05], [-0.04, 0]], 8, dark);
  }
  // ---- over the tracks: the riveted side plates with their shaped ends, the guard tops, the bins and air cleaners
  const side = [[-2.95, 0.63], [2.85, 0.62], [2.98, 0.77], [2.82, 1.09], [-2.8, 1.09], [-2.99, 0.88]];
  for (const f of [1, -1]) {
    const [o0, o1] = onSide(f, 1.31, 1.358), [g0, g1] = onSide(f, 0.98, 1.31);
    M.prismXZ(side, o0, o1, hull);
    for (const x of [2.64, 0.9, -0.72, -2.36]) frustum(M, x - 0.012, x + 0.012, ...onSide(f, 1.358, 1.368), 0.63, 1.09, 0, 0, hull);   // panel joints
    for (let x = 2.75; x > -2.9; x -= 0.22) for (const z of [0.68, 1.04]) lathe(M, 'y', [x, f * 1.358, z], [[0, 0], [0, 0.013], [0.009 * f, 0.009], [0.009 * f, 0]], 5, dark);
    frustum(M, -2.85, 2.82, g0, g1, 1.09, 1.12, 0, 0, hull);                                                         // guard top
    M.prismXZ([[1.54, 1.12], [1.54, 1.25], [2.25, 1.22], [2.82, 1.1], [2.82, 1.09]], g0, g1, hull);                  // front guard box
    frustum(M, 0.22, 1.54, ...onSide(f, 0.98, 1.31), 1.12, 1.42, 0.01, 0.01, hull);                                  // bins
    frustum(M, -1.46, 0.21, ...onSide(f, 0.98, 1.31), 1.12, 1.4, 0.01, 0.01, hull);
    for (const x of [0.88, -0.62]) frustum(M, x - 0.01, x + 0.01, ...onSide(f, 0.97, 1.32), 1.2, 1.38, 0, 0, dark);  // their lid hinges
    lathe(M, 'x', [-2.75, f * 1.14, 1.235], [[0, 0], [0, 0.12], [0.75, 0.12], [0.75, 0]], 14, hull);                 // air cleaners
    for (const x of [-2.6, -2.2]) frustum(M, x - 0.03, x + 0.03, ...onSide(f, 1.0, 1.28), 1.12, 1.3, 0, 0, dark);
  }
  // ---- superstructure: the front plate with the driver's hood (right) and the Besa turret (left), the deck, the engine deck
  M.prismXZ([[2.32, 1.25], [2.22, 1.44], [1.3, 1.47], [-1.8, 1.47], [-1.9, 1.4], [-2.85, 1.4], [-2.9, 1.25]], -0.98, 0.98, hull);
  M.prismXZ([[1.37, 1.47], [1.37, 1.56], [2.0, 1.56], [2.22, 1.44]], -0.81, -0.09, hull);                            // driver's hood
  frustum(M, 2.1, 2.16, -0.62, -0.28, 1.46, 1.52, 0, 0, K.black);                                                     // its visor
  frustum(M, 1.5, 1.85, -0.72, -0.18, 1.56, 1.58, 0.01, 0.01, hull);
  if (mark !== 2) lathe(M, 'z', [1.9, 0.39, 1.44], [[0, 0], [0, 0.32], [0.04, 0.31], [0.06, 0.2], [0.065, 0]], 18, hull);   // cover plate
  else {
    lathe(M, 'z', [1.86, 0.42, 1.28], [[0, 0], [0, 0.3], [0.18, 0.3], [0.24, 0.24], [0.27, 0.12], [0.28, 0]], 18, hull);   // Besa turret
    barrel(M, [2.12, 0.42, 1.38], [[0.12, 0.04], [0.4, 0.018]], K.gun, 8);
  }
  frustum(M, -1.62, -0.92, -0.7, 0.7, 1.47, 1.5, 0.02, 0.02, hull);                                                  // engine deck plates
  for (const y of [-0.5, 0, 0.5]) frustum(M, -2.75, -1.98, y - 0.2, y + 0.2, 1.4, 1.43, 0.01, 0.01, hull);
  for (let k = 0; k < 7; k++) frustum(M, -2.7 + k * 0.1, -2.66 + k * 0.1, -0.88, 0.88, 1.4, 1.44, 0, 0, dark);        // grille slats
  for (const f of [1, -1]) v5Rod(M, [-2.3, f * 0.78, 1.4], [-2.3, f * 0.78, 1.55], 0.04, dark, 8), v5Rod(M, [-2.3, f * 0.78, 1.55], [-2.05, f * 0.9, 1.55], 0.04, dark, 8);   // exhaust pipes
  // ---- the jettison fuel tank on its frame behind the rear plate
  lathe(M, 'y', [-3.08, 0, 1.385], [[-0.6, 0], [-0.6, 0.2], [-0.58, 0.24], [0.58, 0.24], [0.6, 0.2], [0.6, 0]], 20, hull);
  for (const y of [-0.35, 0.35]) lathe(M, 'y', [-3.08, y, 1.385], [[-0.02, 0], [-0.02, 0.25], [0.02, 0.25], [0.02, 0]], 20, dark);
  for (const y of [-0.45, 0.45]) v5Rod(M, [-2.9, y, 1.3], [-3.0, y, 1.25], 0.03, dark, 6);
  // ---- turret (grp 1): the Mk II's faceted turret, wider over its sloped lower plates, the roof hatches and vents
  M.grp = 1;
  const lv = (z, h) => [z, plan(h)];
  if (mark !== 2) { (mark === 3 ? crusader3Turret : crusaderAATurret)(M, K); M.grp = 0; return M; }
  v5Stack(M, [lv(1.47, [[0.92, 0.68], [0.48, 0.86], [-0.76, 0.66]]), lv(1.62, [[1.0, 0.785], [0.51, 0.98], [-0.89, 0.77]]),
    lv(1.7, [[1.0, 0.78], [0.5, 0.96], [-0.87, 0.75]]), lv(2.08, [[0.97, 0.52], [0.45, 0.62], [-0.6, 0.47]])], hull);
  frustum(M, -0.55, -0.05, -0.36, 0.36, 2.08, 2.11, 0.01, 0.01, hull);                                              // split roof hatch
  frustum(M, -0.31, -0.29, -0.36, 0.36, 2.11, 2.12, 0, 0, dark);
  lathe(M, 'z', [0.14, 0, 2.08], [[0, 0], [0, 0.12], [0.06, 0.1], [0.08, 0]], 12, hull);                             // vent
  for (const [x, y] of [[0.55, -0.35], [0.15, -0.55], [-0.2, 0.5]]) frustum(M, x - 0.07, x + 0.07, y - 0.05, y + 0.05, 2.08, 2.2, 0.01, 0.01, dark);   // periscopes
  for (const f of [1, -1]) lathe(M, 'z', [0.86, f * 0.55, 2.0], [[0, 0], [0, 0.08], [0.06, 0.06], [0.09, 0]], 10, hull);   // lamp / vision domes
  frustum(M, -1.02, -0.6, -0.45, 0.45, 1.62, 1.95, 0.06, 0, hull);                                                   // rear stowage box
  // the internal mantlet (a drum across the front), the 2-pounder, the coaxial Besa
  lathe(M, 'y', [1.13, 0, 1.75], [[-0.42, 0], [-0.42, 0.21], [-0.38, 0.24], [0.38, 0.24], [0.42, 0.21], [0.42, 0]], 18, hull);
  barrel(M, [1.3, 0, 1.66], [[0.25, 0.055], [0.98, 0.038]], K.gun, 12);
  lathe(M, 'x', [2.48, 0, 1.66], [[0, 0], [0, 0.045], [0.05, 0.045], [0.05, 0]], 12, K.gun);
  barrel(M, [1.33, -0.24, 1.66], [[0.27, 0.022]], K.gun, 8);
  M.grp = 0;
  return M;
}

/** Cruiser Tank Mk VIII Centaur IV (A27L, 95 mm close-support howitzer): 6.35 × 2.91 × 2.49 m. Five dual Christie road
 *  wheels a side (the track's top run resting on them), the idler ahead and the sprocket behind; the lower hull between the
 *  tracks with its nose plate, tow hooks and bar; over the tracks a narrow lip (the riveted hull side set back under it)
 *  between the front and rear guards, wedges deepening to their ends; the louvred bins on the guards, the tools; the superstructure with the upright driver's plate (visor, hull
 *  Besa), the driver's hatch and periscopes; the engine deck with the access frame, the rear hatches and hinges, the
 *  fillers and the louvred grille over the rear plate. The turret: six bolted faces, the roof sloping down to the front,
 *  the external mantlet box and the howitzer with its muzzle counterweight, the bolts, the pistol port, the commander's
 *  twin-flap hatch, the loader's hatch, the vent and the periscope. Measured on the user's two 4-view drawings (line and
 *  colour, the colour one with a metre bar), the Cromwell IV sheet and model photos; scaled to the published height. */
function buildCentaur(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  // ---- running gear: 0.76 m road wheels (pairs 0.32 m wide) 0.93 m apart, the idler ahead, the sprocket behind
  const yc = 1.245, R = 0.38, rz = 0.44, road = [1.97, 1.04, 0.11, -0.82, -1.75];
  const sprocket = { x: -2.5, z: 0.675, r: 0.28 }, idler = { x: 2.71, z: 0.59, r: 0.23 };
  tracks(M, K, { yc, w: 0.36, thick: 0.05, pitch: 0.12, sprocket, idler,
    run: [{ ...sprocket, r: 0.19 }, idler, ...road.map(x => ({ x, z: rz, r: R }))] });
  for (const f of [1, -1]) for (const x of road) for (const d of [-0.085, 0.085]) v5RoadWheel(M, x, f * (yc + d), rz, R, 0.14, f, K.tyre, K.wheel, dark);
  // ---- lower hull between the tracks: the nose plate, the belly, the rear plate; tow hooks and the towing bar
  M.prismXZ([[2.97, 0.55], [2.97, 1.02], [2.8, 1.17], [-2.92, 1.17], [-2.92, 0.6], [-2.8, 0.42], [2.8, 0.42]], -1.04, 1.04, hull);
  for (const f of [1, -1]) for (const x of [2.97, -2.92]) {
    const d = x > 0 ? 1 : -1;
    lathe(M, 'x', [x, f * 0.68, 0.72], [[0, 0], [0, 0.06], [0.04 * d, 0.05], [0.04 * d, 0]], 8, dark);
    v5Rod(M, [x + 0.04 * d, f * 0.68 - 0.04, 0.7], [x + 0.1 * d, f * 0.68 - 0.04, 0.6], 0.014, dark, 5); v5Rod(M, [x + 0.04 * d, f * 0.68 + 0.04, 0.7], [x + 0.1 * d, f * 0.68 + 0.04, 0.6], 0.014, dark, 5);
    v5Rod(M, [x + 0.1 * d, f * 0.68 - 0.04, 0.6], [x + 0.1 * d, f * 0.68 + 0.04, 0.6], 0.014, dark, 5);
  }
  v5Rod(M, [3.0, -0.82, 0.94], [3.0, 0.82, 0.94], 0.025, dark, 6);
  for (const y of [-0.82, 0.82]) v5Rod(M, [2.97, y, 0.94], [3.0, y, 0.94], 0.03, dark, 6);
  // ---- over the tracks: a narrow lip between the front and rear guards (the hull side set back under it, riveted, its
  // joint straps), the guard tops; the front and rear guards deepening as wedges to their ends (side plate, top plates)
  const lip = [[-1.065, 1.1], [1.4, 1.1], [1.4, 1.17], [-1.065, 1.17]];
  const front = [[1.4, 1.1], [1.4, 1.17], [3.05, 1.12], [3.17, 1.05], [3.19, 0.96], [3.12, 0.86], [2.64, 0.78]];
  const rear = [[-1.065, 1.1], [-1.065, 1.17], [-2.68, 1.17], [-3.17, 0.86], [-3.17, 0.81], [-2.53, 0.87]];
  for (const f of [1, -1]) {
    const [o0, o1] = onSide(f, 1.42, 1.45), [g0, g1] = onSide(f, 1.04, 1.45);
    for (const pr of [lip, front, rear]) M.prismXZ(pr, o0, o1, hull);
    frustum(M, -1.065, 1.4, g0, g1, 1.15, 1.17, 0, 0, hull);
    for (const P of [[[1.4, 1.17], [3.05, 1.12], [3.17, 1.05], [3.19, 0.96], [3.12, 0.86]], [[-1.065, 1.17], [-2.68, 1.17], [-3.17, 0.86]]]) for (let i = 0; i + 1 < P.length; i++) {
      const [a, b] = [P[i], P[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n = P[0][0] > 0 ? [dz / l, -dx / l] : [-dz / l, dx / l];
      slab(M, a, b, g0, g1, n, 0.02, hull);
    }
    for (let x = 3.0; x > -3.0; x -= 0.25) lathe(M, 'y', [x, f * 1.45, 1.135], [[0, 0], [0, 0.014], [0.01 * f, 0.01], [0.01 * f, 0]], 6, dark);   // rivets along the lip
    for (const [x, z0, z1] of [[2.64, 0.79, 1.13], [-2.52, 0.88, 1.17]]) M.hex8([[x - 0.012, f * 1.45, z0], [x + 0.012, f * 1.45, z0], [x + 0.012, f * 1.45, z1], [x - 0.012, f * 1.45, z1],
      [x - 0.012, f * 1.462, z0 + 0.01], [x + 0.012, f * 1.462, z0 + 0.01], [x + 0.012, f * 1.462, z1 - 0.01], [x - 0.012, f * 1.462, z1 - 0.01]], hull);   // guard joints
    for (const z of [0.95, 1.08]) for (let x = 2.4; x > -2.6; x -= 0.3) lathe(M, 'y', [x, f * 1.04, z], [[0, 0], [0, 0.014], [0.01 * f, 0.01], [0.01 * f, 0]], 6, dark);   // the hull side's rivets
    for (const x of [1.0, -0.2, -1.2]) frustum(M, x - 0.012, x + 0.012, ...onSide(f, 1.04, 1.052), 0.9, 1.15, 0, 0, hull);
    slab(M, [2.6, 1.0], [3.05, 0.95], o0 - f * 0.012, o1 + f * 0.012, [0, 1], 0.015, hull);                          // stamped rib
    // louvred bins on the guards, ahead of and behind the tool space
    const [b0, b1] = onSide(f, 0.96, 1.43);
    for (const [xa, xb] of [[-0.23, 2.55], [-2.43, -1.35]]) {
      frustum(M, xa, xb, b0, b1, 1.17, 1.31, 0.01, 0.01, hull);
      for (const y of [1.04, 1.14, 1.24, 1.34]) frustum(M, xa + 0.06, xb - 0.06, ...onSide(f, y - 0.012, y + 0.012), 1.31, 1.318, 0, 0, dark);
      for (const [u0, u1] of [[xa - 0.008, xa], [xb, xb + 0.008]]) for (const z of [1.2, 1.24, 1.28]) frustum(M, u0, u1, ...onSide(f, 0.99, 1.4), z, z + 0.015, 0, 0, dark);   // louvres on the ends
    }
  }
  // tools on the left guard between the bins: the shovel and the crowbar
  v5Rod(M, [-0.3, 1.18, 1.2], [-1.0, 1.18, 1.2], 0.018, K.wood, 5); M.hex8([[-1.0, 1.1, 1.18], [-1.25, 1.1, 1.18], [-1.25, 1.26, 1.18], [-1.0, 1.26, 1.18], [-1.0, 1.1, 1.2], [-1.25, 1.1, 1.2], [-1.25, 1.26, 1.2], [-1.0, 1.26, 1.2]], K.steel);
  v5Rod(M, [-0.28, 1.34, 1.19], [-1.3, 1.34, 1.19], 0.016, K.steel, 5);
  // ---- superstructure: the upright driver's plate, the panniers, the rear slope over the rear plate
  M.prismXZ([[2.2, 1.17], [2.2, 1.47], [-2.75, 1.47], [-2.96, 1.35], [-2.96, 1.17]], -0.94, 0.94, hull);
  frustum(M, 2.2, 2.24, -0.66, -0.3, 1.24, 1.42, 0, 0.01, hull); frustum(M, 2.24, 2.25, -0.6, -0.36, 1.32, 1.36, 0, 0, K.black);   // driver's visor
  lathe(M, 'x', [2.2, 0.26, 1.32], [[0, 0], [0, 0.14], [0.03, 0.13], [0.03, 0]], 16, hull);                          // Besa mount
  lathe(M, 'x', [2.23, 0.26, 1.32], [[0, 0], [0, 0.07], [0.05, 0.06], [0.08, 0.03], [0.08, 0]], 10, dark); barrel(M, [2.31, 0.26, 1.32], [[0.16, 0.018]], K.gun, 8);
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; lathe(M, 'x', [2.23, 0.26 + 0.11 * Math.cos(a), 1.32 + 0.11 * Math.sin(a)], [[0, 0], [0, 0.012], [0.01, 0.01], [0.01, 0]], 5, dark); }
  frustum(M, 1.55, 1.89, -0.66, -0.16, 1.47, 1.5, 0.01, 0.01, hull);                                                // driver's hatch
  for (const y of [-0.53, -0.23, 0.42]) frustum(M, 1.98, 2.08, y - 0.06, y + 0.06, 1.47, 1.55, 0.01, 0.01, dark);   // periscopes
  // the engine deck: the access frame, the rear hatches with hinges, the fillers, the louvred grille over the rear plate
  frustum(M, -1.22, -0.75, -0.68, 0.68, 1.47, 1.53, 0.02, 0.02, hull); frustum(M, -1.15, -0.82, -0.36, 0.36, 1.53, 1.56, 0.01, 0.01, hull);
  for (const y of [-0.35, 0.35]) frustum(M, -2.56, -1.27, y - 0.008, y + 0.008, 1.47, 1.48, 0, 0, dark);
  for (const y of [-0.55, 0, 0.55]) for (const x of [-1.32, -2.0]) v5Rod(M, [x, y - 0.08, 1.49], [x, y + 0.08, 1.49], 0.018, dark, 5);
  for (const f of [1, -1]) for (const x of [-0.94, -1.44]) lathe(M, 'z', [x, f * 0.77, 1.47], [[0, 0], [0, 0.065], [0.025, 0.06], [0.025, 0]], 10, dark);
  frustum(M, -2.86, -2.56, -0.82, 0.82, 1.47, 1.5, 0.01, 0.01, dark);
  for (let k = 0; k < 7; k++) { const x = -2.83 + k * 0.04; frustum(M, x, x + 0.018, -0.8, 0.8, 1.5, 1.515, 0, 0, hull); }
  // the rear plate: the stowage box, lamps, the shackles
  frustum(M, -2.99, -2.92, -0.2, 0.2, 0.95, 1.1, 0, 0, hull);
  for (const f of [1, -1]) { frustum(M, -2.97, -2.92, ...onSide(f, 0.5, 0.62), 1.05, 1.11, 0, 0.01, dark); frustum(M, -2.97, -2.92, ...onSide(f, 0.24, 0.32), 0.62, 0.78, 0, 0, dark); }
  lathe(M, 'z', [0.48, 0, 1.47], [[0, 0], [0, 0.8], [0.03, 0.8], [0.03, 0]], 32, dark);                              // turret ring
  // ---- turret (grp 1): six bolted faces, the roof sloping down from x 0.25 m to the front plate
  M.grp = 1;
  const T = plan([[1.46, 0.7], [0.27, 0.88], [-0.51, 0.58]]), Tr = plan([[0.26, 0.86], [0.27, 0.88], [-0.51, 0.58]]);
  v5Stack(M, [[1.47, T], [2.04, T], [2.17, Tr]], hull);
  const c0 = [0.4, 0], face = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); let n = [dy / l, -dx / l]; if (n[0] * ((a[0] + b[0]) / 2 - c0[0]) + n[1] * ((a[1] + b[1]) / 2 - c0[1]) < 0) n = [-n[0], -n[1]]; return { a, u: [dx / l, dy / l], l, n }; };
  // a square stud or plate on face F at t (0 … 1 along it), height z: hs half size, d proud
  const stud = (F, t, z, hs, d, m) => { const p = [F.a[0] + F.u[0] * F.l * t, F.a[1] + F.u[1] * F.l * t], q = (s, h, k) => [p[0] + F.u[0] * s * hs * k + F.n[0] * h, p[1] + F.u[1] * s * hs * k + F.n[1] * h];
    const r = (s, h, k) => [...q(s, h, k)]; M.hex8([[...r(-1, 0, 1), z - hs], [...r(1, 0, 1), z - hs], [...r(1, 0, 1), z + hs], [...r(-1, 0, 1), z + hs],
      [...r(-1, d, 0.6), z - hs * 0.6], [...r(1, d, 0.6), z - hs * 0.6], [...r(1, d, 0.6), z + hs * 0.6], [...r(-1, d, 0.6), z + hs * 0.6]], m); };
  for (let i = 0; i < T.length; i++) { const F = face(T[i], T[(i + 1) % T.length]);
    for (const t of F.l > 1 ? [0.12, 0.38, 0.62, 0.88] : [0.25, 0.75]) for (const z of [1.58, 1.82, 1.98]) if (!(Math.abs(F.n[0]) > 0.9 && F.n[0] > 0 && Math.abs(t - 0.5) < 0.3)) stud(F, t, z, 0.032, 0.03, hull); }
  for (const f of [1, -1]) { const F = face(T[f > 0 ? 1 : 4], T[f > 0 ? 2 : 3]); stud(F, 0.33, 1.86, 0.11, 0.025, hull); stud(F, 0.33, 1.86, 0.05, 0.05, dark); }   // pistol ports
  // the howitzer: the mantlet box, the sight, the tube and its muzzle counterweight
  const gy = -0.04, gz = 1.74;
  frustum(M, 1.46, 1.6, -0.18, 0.3, 1.6, 1.9, 0, 0.02, hull);
  frustum(M, 1.6, 1.64, 0.15, 0.27, 1.72, 1.84, 0, 0.01, dark); frustum(M, 1.64, 1.645, 0.17, 0.25, 1.76, 1.8, 0, 0, K.black);
  lathe(M, 'x', [1.6, gy, gz], [[0, 0], [0, 0.1], [0.06, 0.08], [0.08, 0.06], [0.08, 0]], 14, hull);
  barrel(M, [1.68, gy, gz], [[0.45, 0.055]], K.gun, 14);
  lathe(M, 'x', [2.13, gy, gz], [[0, 0], [0, 0.085], [0.02, 0.1], [0.33, 0.1], [0.35, 0.085], [0.35, 0]], 16, K.gun);
  lathe(M, 'x', [2.48, gy, gz], [[0, 0], [0, 0.055], [0.003, 0.055], [0.003, 0]], 10, K.black);
  // the roof: the commander's twin-flap hatch, the loader's hatch, the vent, the periscope, lifting eyes
  lathe(M, 'z', [0.29, 0.38, 2.17], [[0, 0.3], [0, 0.4], [0.05, 0.4], [0.05, 0.3], [0, 0.3]], 24, hull);
  for (const s of [1, -1]) frustum(M, 0.29 + (s > 0 ? 0 : -0.29), 0.29 + (s > 0 ? 0.29 : 0), 0.15, 0.61, 2.2, 2.23, 0.02, 0.02, hull);
  frustum(M, 0.0, 0.62, -0.62, -0.12, 2.17, 2.2, 0.02, 0.02, hull);
  lathe(M, 'z', [1.09, -0.05, 2.06], [[0, 0], [0, 0.13], [0.06, 0.12], [0.08, 0.08], [0.08, 0]], 14, hull);
  frustum(M, 0.92, 1.07, -0.47, -0.33, 2.17, 2.33, 0.01, 0.01, hull); frustum(M, 1.07, 1.075, -0.45, -0.35, 2.26, 2.3, 0, 0, K.glass);
  for (const [x, y] of [[1.3, 0.55], [1.3, -0.55], [-0.4, 0.45], [-0.4, -0.45]]) v5Rod(M, [x - 0.04, y, 2.06 + (x > 0 ? 0 : 0.11)], [x + 0.04, y, 2.06 + (x > 0 ? 0 : 0.11)], 0.015, dark, 5);
  M.grp = 0;
  return stretch(M, 1, 1, 1.06);
}

// ---- Afrikakorps ----

/** Sd.Kfz. 250 "alte" (Ausf. A, faceted hull): 4.56 × 1.945 × 1.66 m (Jentz and Doyle, Panzer Tracts 15-3), the MG shield to
 *  1.96 m; measured on the getoutlines Sd.Kfz. 250/1 blueprint (side, top and front views, CC BY 4.0) scaled to that length,
 *  the running gear checked against the reference renders (sdkfz_250_Mortar_HalfTrack). kind: mg (250/1, shielded MG 34),
 *  radio (250/3, frame aerial), mortar (250/7, 8 cm mortar in the open compartment), 20mm (250/9, roofed, 2 cm KwK 38 in the
 *  open hexagonal turret). */
function build250(P, kind) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark, yc = 0.76;
  // running gear: sprocket ahead, five interleaved road wheels (the rearmost turning the track as the idler), steered front axle
  const road = [-0.037, -0.42, -0.776, -1.233, -1.69], sprocket = { x: 0.58, z: 0.466, r: 0.27 };
  tracks(M, K, { yc, w: 0.26, thick: 0.06, pitch: 0.1, sprocket, run: [sprocket, ...road.map(x => ({ x, z: 0.38, r: 0.32 })), { x: -1.74, z: 0.44, r: 0.26 }] });
  road.forEach((x, i) => { for (const f of [1, -1]) v5RoadWheel(M, x, f * (yc + (i % 2 ? -0.05 : 0.05)), 0.38, 0.31, 0.09, f, K.tyre, K.wheel, dark); });
  for (const f of [1, -1]) v5Tyre(M, 1.743, f * 0.74, 0.4, 0.4, 0.2, f, K.tyre, K.wheel, dark, 18);
  v5Rod(M, [1.743, -0.62, 0.4], [1.743, 0.62, 0.4], 0.04, dark);
  // track guards and the front wings (outer edge at the published width), the step between them
  M.box(-2.2, 0.95, 0.6, 0.9725, 0.93, 0.97, hull); M.box(-2.2, 0.95, -0.9725, -0.6, 0.93, 0.97, hull);
  sides(M, [[0.95, 0.97], [1.4, 0.93], [1.4, 0.9], [0.95, 0.93]], 0.6, 0.9725, hull);
  sides(M, [[1.4, 0.93], [2.22, 0.93], [2.22, 0.9], [1.4, 0.9]], 0.55, 0.9725, hull);
  sides(M, [[2.22, 0.93], [2.3, 0.56], [2.27, 0.55], [2.19, 0.9]], 0.55, 0.9725, hull);
  // the bonnet: the driver's visor plate falling from the rim, the roof sloping to the nose, the flared sides narrowing ahead
  loft(M, [[0.26, [[0.58, 0.32], [0.58, 0.68], [0.86, 0.97], [0.8, 1.3], [0.5, 1.65]]], [0.4, [[0.58, 0.32], [0.58, 0.68], [0.85, 0.97], [0.79, 1.2], [0.6, 1.39]]],
    [0.78, [[0.58, 0.32], [0.58, 0.68], [0.82, 0.97], [0.763, 1.09], [0.58, 1.355]]], [2.08, [[0.5, 0.4], [0.5, 0.68], [0.45, 0.97], [0.4, 1.01], [0.36, 1.22]]],
    [2.27, [[0.45, 0.52], [0.45, 0.56], [0.42, 0.6], [0.4, 0.62], [0.3, 0.64]]]], hull);
  // the crew compartment: walls in three facets (lower hull, the flare over the tracks, the upper plates leaning in to the rim),
  // the rear plate leaning forward; under it the lower hull
  M.box(-2.2, 0.3, -0.58, 0.58, 0.32, 0.68, hull);
  const R = [[0.68, [[0.3, 0.58], [-1.0, 0.58], [-2.1, 0.58], [-2.267, 0.45]]], [0.97, [[0.3, 0.86], [-1.0, 0.88], [-1.95, 0.82], [-2.17, 0.55]]],
    [1.3, [[0.3, 0.8], [-1.0, 0.91], [-1.95, 0.815], [-2.06, 0.58]]], [1.65, [[0.3, 0.5], [-1.0, 0.66], [-1.93, 0.485], [-1.95, 0.45]]]].map(([z, h]) => [z, plan(h)]);
  const floor = tub(M, R[0][1], R[1][1], 0.68, 0.97, 0.03, hull, K.inner);
  for (let i = 1; i < 3; i++) tub(M, R[i][1], R[i + 1][1], R[i][0], R[i + 1][0], 0.03, hull, K.inner);
  deck(M, floor, 0.7, K.inner);
  const rearX = z => -2.28 + (z - 0.64) * 0.327;                                                                // the rear plate
  M.hex8([[rearX(0.75), -0.28, 0.75], [rearX(0.75) - 0.025, -0.28, 0.75], [rearX(0.75) - 0.025, 0.28, 0.75], [rearX(0.75), 0.28, 0.75],
    [rearX(1.5), -0.28, 1.5], [rearX(1.5) - 0.025, -0.28, 1.5], [rearX(1.5) - 0.025, 0.28, 1.5], [rearX(1.5), 0.28, 1.5]], hull);   // rear door
  // details: driver's visors, side vision ports, engine louvres and hatch, head lamps, tools and a locker on the guards
  for (const y of [0.27, -0.27]) M.box(0.3, 0.345, y - 0.14, y + 0.14, 1.5, 1.56, dark);
  slot(M, -0.07, 0.21, 1.44, 1.55, 0.64, dark, 0.03);
  for (const f of [1, -1]) M.box(0.45, 0.58, f > 0 ? 0.05 : -0.33, f > 0 ? 0.33 : -0.05, 1.35, 1.4, K.grille);
  const rz = x => 1.355 - (x - 0.78) * 0.104;
  M.hex8([[0.79, -0.36, rz(0.79) - 0.01], [1.57, -0.36, rz(1.57) - 0.01], [1.57, 0.36, rz(1.57) - 0.01], [0.79, 0.36, rz(0.79) - 0.01],
    [0.79, -0.36, rz(0.79) + 0.025], [1.57, -0.36, rz(1.57) + 0.025], [1.57, 0.36, rz(1.57) + 0.025], [0.79, 0.36, rz(0.79) + 0.025]], hull);
  for (const f of [1, -1]) {
    lamp(M, K, 2.03, f * 0.6, 1.1, 0.11); M.box(2.0, 2.1, f * 0.6 - 0.03, f * 0.6 + 0.03, 0.93, 1.0, dark);
    v5Rod(M, [-1.5, f * 0.93, 1.0], [-0.45, f * 0.93, 1.0], 0.02, dark);
    M.box(0.16, 0.77, f > 0 ? 0.8 : -0.9725, f > 0 ? 0.9725 : -0.8, 0.97, 1.07, hull);
  }
  M.box(-0.05, 0.25, -0.45, 0.45, 0.7, 1.0, K.seat);                                                            // driver's and commander's seats
  if (kind !== 'mortar') for (const f of [1, -1]) M.box(-1.7, -0.6, f > 0 ? 0.3 : -0.55, f > 0 ? 0.55 : -0.3, 0.7, 1.0, K.seat);   // benches
  if (kind === '20mm') {
    deck(M, R[3][1], 1.66, hull);                                                                              // roofed compartment
    M.grp = 1;
    const H6 = Array.from({ length: 6 }, (_, k) => [-0.85 + 0.6 * Math.cos((k * Math.PI) / 3), 0.6 * Math.sin((k * Math.PI) / 3)]);
    tub(M, H6, H6.map(([x, y]) => [(x + 0.85) * 0.85 - 0.85, y * 0.85]), 1.65, 2.05, 0.025, hull, K.inner);
    barrel(M, [-0.55, 0, 1.91], [[0.25, 0.07], [0.75, 0.022], [0.12, 0.03]], K.gun, 16);                   // 2 cm KwK 38
    M.box(-0.75, -0.45, -0.1, 0.1, 1.79, 1.99, dark); M.box(-0.6, -0.5, 0.13, 0.2, 1.85, 1.95, K.gun);     // cradle, coaxial MG 34
    for (let k = 0; k < 6; k++) {                                                                       // folding wire-mesh screens: hinged ridge frame
      const [a, b] = [H6[k], H6[(k + 1) % 6]];
      v5Rod(M, [a[0], a[1], 2.06], [b[0], b[1], 2.06], 0.012, dark, 8);
      v5Rod(M, [a[0], a[1], 2.06], [(a[0] + 0.85) * 0.35 - 0.85, a[1] * 0.35, 2.19], 0.01, dark, 8);
    }
    v5Rod(M, [-1.06, 0, 2.19], [-0.64, 0, 2.19], 0.015, dark, 8);
    M.box(-0.68, -0.5, 0.1, 0.2, 1.91, 2.01, dark); lathe(M, 'x', [-0.7, -0.14, 1.98], [[0, 0], [0, 0.025], [0.2, 0.025], [0.2, 0]], 10, dark);   // magazine, sight
    M.grp = 0;
  } else if (kind === 'mortar') {                                                                              // 8 cm GrW 34 firing over the rear
    lathe(M, 'z', [-1.16, 0, 0.7], [[0, 0], [0, 0.2], [0.04, 0.2], [0.04, 0]], 12, dark);                      // base plate
    v5Rod(M, [-1.16, 0, 0.74], [-0.6, 0, 1.55], 0.045, K.gun, 10);                                             // tube
    for (const f of [1, -1]) v5Rod(M, [-0.5, f * 0.2, 0.7], [-0.72, 0, 1.25], 0.014, dark);                    // bipod
    for (const y of [0.4, 0.25]) M.box(-1.85, -1.55, y - 0.06, y + 0.06, 0.7, 0.95, K.wood);                    // ammunition boxes
  } else {
    const t = 0.02;                                                                                           // MG 34 behind its angled shield
    if (kind === 'mg') for (const f of [1, -1]) M.hex8([[0.08, 0, 1.65], [-0.18, f * 0.37, 1.65], [-0.18 - t, f * 0.37, 1.65], [0.08 - t, 0, 1.65],
      [0.08, 0, 1.96], [-0.18, f * 0.37, 1.96], [-0.18 - t, f * 0.37, 1.96], [0.08 - t, 0, 1.96]], hull);
    barrel(M, [0.05, 0, 1.76], [[0.12, 0.03], [0.5, 0.012]], K.gun, 8); M.box(-0.4, 0.05, -0.04, 0.04, 1.72, 1.8, K.gun);
    v5Rod(M, [-0.12, 0, 1.0], [-0.12, 0, 1.72], 0.025, dark);                                                   // pintle
    if (kind === 'radio') {                                                                                  // frame aerial over the compartment
      for (const [x, y] of [[0.2, 0.52], [0.2, -0.52], [-1.85, 0.48], [-1.85, -0.48]]) v5Rod(M, [x, y, 1.65], [x, y * 0.9, 1.95], 0.012, dark, 5);
      for (const [a, b] of [[[0.2, 0.47], [0.2, -0.47]], [[-1.85, 0.43], [-1.85, -0.43]], [[0.2, 0.47], [-1.85, 0.43]], [[0.2, -0.47], [-1.85, -0.43]]]) v5Rod(M, [a[0], a[1], 1.95], [b[0], b[1], 1.95], 0.014, dark, 5);
    }
  }
  return M;
}

/** Sd.Kfz. 7 (8 t Zugkraftwagen, KM m 11): 6.85 × 2.40 × 2.62 m, wheelbase 3.47 m (Jentz and Doyle, Panzer Tracts 22-4;
 *  de.wikipedia); no free scale drawing, so the side, top and front views of the reference renders (SDKFZ_7) stand in for
 *  the blueprint: lengths and heights measured on them at the published length, widths fitted to the published 2.40 m.
 *  kind: tractor (three crew benches, the rear ammunition locker, the canvas top up to the windscreen), flak (7/1, after the
 *  user's reference render: open cab with the windscreen, the gun platform with its mesh sides up and the 2 cm Flakvierling
 *  38). */
function build7(P, kind) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark, yc = 0.95, bed = 1.0, aft = -3.42;
  const glass = M.mat([44, 56, 62], { spec: 0.9, shadow: false, noise: 0 }), wheelIn = M.mat(P.wheel.map(c => Math.min(255, Math.round(c * 1.3))), { spec: 0.12 });
  // running gear: raised sprocket ahead, six interleaved road wheels (dished, the outer row's rims proud, the inner row lighter
  // so it reads in the shade) and the rear idler wheel; the steered front axle
  const road = [0.522, -0.004, -0.497, -0.963, -1.43, -1.855], sprocket = { x: 1.243, z: 0.66, r: 0.3 }, idler = { x: -2.406, z: 0.62, r: 0.26 };
  tracks(M, K, { yc, w: 0.34, thick: 0.08, pitch: 0.15, sprocket, run: [sprocket, ...road.map(x => ({ x, z: 0.5, r: 0.42 })), idler] });
  const wheel = (x, y, z, R, f, wm) => {
    lathe(M, 'y', [x, y, z], [[-0.06 * f, 0], [-0.06 * f, R * 0.84, wm], [-0.06 * f, R * 0.86, K.tyre], [-0.045 * f, R, K.tyre], [0.045 * f, R, K.tyre], [0.06 * f, R * 0.86, K.tyre],
      [0.06 * f, R * 0.84, wm], [0.075 * f, R * 0.8, wm], [0.07 * f, R * 0.74, wm], [0.02 * f, R * 0.66, wm], [0.02 * f, R * 0.34, wm], [0.07 * f, R * 0.28, wm], [0.07 * f, 0, wm]], 26, wm);
    lathe(M, 'y', [x, y + 0.07 * f, z], [[0, 0], [0, R * 0.2], [0.03 * f, R * 0.16], [0.03 * f, 0]], 12, dark);              // hub cap
  };
  road.forEach((x, i) => { for (const f of [1, -1]) wheel(x, f * (yc + (i % 2 ? -0.07 : 0.07)), 0.5, 0.4, f, i % 2 ? wheelIn : K.wheel); });
  for (const f of [1, -1]) wheel(idler.x, f * yc, idler.z, 0.3, f, K.wheel);
  axle(M, K, 2.873, 0.99, 0.475, 0.24, { guard: false });
  v5Rod(M, [2.873, -0.86, 0.475], [2.873, 0.86, 0.475], 0.05, dark);
  M.box(-3.3, 2.95, -0.45, 0.45, 0.62, 0.95, dark);                                                          // frame
  // front wings: an arc over each wheel from the bonnet side out to ±1.20 m, the inner wall closing the arch behind the wheel,
  // the running board back to the track front with its step up to the body
  for (const f of [1, -1]) {
    const ya = f * 0.5, yb = f * 1.2, at = (k, r) => { const t = (Math.PI * (15 + 10 * k)) / 180; return [2.8 + Math.cos(t) * r, 0.52 + Math.sin(t) * r]; };
    for (let k = 0; k < 15; k++) { const [p, q, u, v] = [at(k, 0.6), at(k + 1, 0.6), at(k + 1, 0.64), at(k, 0.64)];
      M.hex8([[p[0], ya, p[1]], [q[0], ya, q[1]], [u[0], ya, u[1]], [v[0], ya, v[1]], [p[0], yb, p[1]], [q[0], yb, q[1]], [u[0], yb, u[1]], [v[0], yb, v[1]]], hull); }
    extrudeXZ(M, Array.from({ length: 16 }, (_, k) => at(k, 0.6)), f > 0 ? 0.72 : -0.76, f > 0 ? 0.76 : -0.72, hull);
  }
  for (const f of [1, -1]) {
    M.box(1.55, 2.24, f > 0 ? 0.5 : -1.2, f > 0 ? 1.2 : -0.5, 0.68, 0.72, hull);                               // running board
    M.box(1.55, 1.6, f > 0 ? 0.5 : -1.2, f > 0 ? 1.2 : -0.5, 0.72, bed, hull);                                  // step riser to the body
  }
  // rear wings: a curved lip over each track end under the locker
  for (const f of [1, -1]) {
    const ya = f * 0.74, yb = f * 1.18, at = (k, r) => { const t = (Math.PI * (90 + 11 * k)) / 180; return [-3.0 + Math.cos(t) * r, 0.72 + Math.sin(t) * r]; };
    M.box(-3.0, -2.74, Math.min(ya, yb), Math.max(ya, yb), 0.96, bed, hull);
    for (let k = 0; k < 8; k++) { const [p, q, u, v] = [at(k, 0.24), at(k + 1, 0.24), at(k + 1, 0.28), at(k, 0.28)];
      M.hex8([[p[0], ya, p[1]], [q[0], ya, q[1]], [u[0], ya, u[1]], [v[0], ya, v[1]], [p[0], yb, p[1]], [q[0], yb, q[1]], [u[0], yb, u[1]], [v[0], yb, v[1]]], hull); }
  }
  // the bonnet with its side louvres, radiator, head lamps on the wings, bumper
  loft(M, [[1.44, [[0.56, 0.95], [0.58, 1.72], [0.44, 1.88]]], [2.98, [[0.5, 0.95], [0.52, 1.66], [0.38, 1.79]]]], hull);
  for (let k = 0; k < 10; k++) slot(M, 1.72 + k * 0.11, 1.75 + k * 0.11, 1.3, 1.58, 0.57 - k * 0.006, dark, 0.008);
  M.box(2.98, 3.02, -0.22, 0.22, 1.02, 1.7, K.grille); M.box(2.98, 3.05, -0.25, 0.25, 1.7, 1.77, hull);
  for (let k = 0; k < 7; k++) M.box(3.0, 3.03, -0.2 + k * 0.066 - 0.01, -0.2 + k * 0.066 + 0.01, 1.02, 1.7, hull);
  for (const f of [1, -1]) { lamp(M, K, 3.17, f * 0.82, 1.27, 0.12); M.box(3.1, 3.2, f * 0.82 - 0.03, f * 0.82 + 0.03, 1.12, 1.2, dark); }
  M.box(3.33, 3.42, -1.0, 1.0, 0.7, 0.84, dark);
  // the open crew body: floor, the scuttle, the windscreen leaning back 10°, driver's bench and steering wheel
  deck(M, plan([[1.44, 1.12], [aft, 1.12]]), bed, K.wood);
  M.box(1.4, 1.5, -1.08, 1.08, bed, 1.86, hull);                                                               // scuttle
  const ws = (y, z) => [1.47 - (z - 1.86) * 0.18, y, z];
  M.hex8([ws(-1.0, 1.88), [ws(0, 1.88)[0] - 0.02, -1.0, 1.88], [ws(0, 1.88)[0] - 0.02, 1.0, 1.88], ws(1.0, 1.88), ws(-1.0, 2.58), [ws(0, 2.58)[0] - 0.02, -1.0, 2.58], [ws(0, 2.58)[0] - 0.02, 1.0, 2.58], ws(1.0, 2.58)], glass);
  for (const y of [1.04, -1.04]) v5Rod(M, ws(y, 1.86), ws(y, 2.61), 0.03, dark, 6);
  v5Rod(M, ws(-1.06, 2.6), ws(1.06, 2.6), 0.03, dark, 6); v5Rod(M, ws(-1.06, 1.88), ws(1.06, 1.88), 0.03, dark, 6);
  lathe(M, 'x', [1.18, -0.5, 1.75], [[0, 0], [0, 0.2], [0.04, 0.2], [0.04, 0.16], [0.01, 0.16], [0.01, 0]], 14, dark);
  v5Rod(M, [1.18, -0.5, 1.75], [1.42, -0.5, 1.3], 0.025, dark, 6);
  if (kind === 'flak') {
    M.box(0.75, 1.3, -1.06, 1.06, bed, 1.35, K.seat); M.box(0.62, 0.75, -1.06, 1.06, bed, 1.8, hull);           // driver's bench, its back the bulkhead
    for (const f of [1, -1]) M.box(0.62, 1.4, f > 0 ? 1.08 : -1.12, f > 0 ? 1.12 : -1.08, bed, 1.4, hull);       // cab sides
    const z = 1.25;                                                                                            // gun platform, mesh sides up
    M.box(aft, 0.62, -1.12, 1.12, bed, z, hull);
    for (const f of [1, -1]) {
      for (let k = 0; k <= 10; k++) { const x = aft + 0.04 + k * ((0.58 - aft) / 10); v5Rod(M, [x, f * 1.1, z], [x, f * 1.1, z + 0.5], 0.025, dark, 6); }
      for (const dz of [0.17, 0.34, 0.5]) v5Rod(M, [aft + 0.04, f * 1.1, z + dz], [0.62, f * 1.1, z + dz], dz === 0.5 ? 0.032 : 0.018, dark, 6);
    }
    for (let k = 0; k <= 5; k++) { const y = -1.1 + k * 0.44; v5Rod(M, [aft + 0.04, y, z], [aft + 0.04, y, z + 0.5], 0.025, dark, 6); }
    for (const dz of [0.17, 0.34, 0.5]) v5Rod(M, [aft + 0.04, -1.1, z + dz], [aft + 0.04, 1.1, z + dz], dz === 0.5 ? 0.032 : 0.018, dark, 6);
    flakvierling(M, K, -1.2, z);
  } else {
    for (const [x0, x1] of [[0.88, 1.32], [0.0, 0.52], [-0.95, -0.4]]) {                                        // benches, backs
      M.box(x0, x1, -1.06, 1.06, bed, 1.36, K.seat); M.box(x0 - 0.12, x0, -1.06, 1.06, bed, 1.82, K.seat);
    }
    for (const f of [1, -1]) M.box(-1.39, 1.4, f > 0 ? 1.08 : -1.12, f > 0 ? 1.12 : -1.08, bed, 1.31, hull);    // body sides
    M.box(aft, -1.39, -1.12, 1.12, bed, 1.81, hull);                                                            // ammunition locker
    for (const y of [0.56, 0, -0.56]) M.box(-1.405, -1.39, y - 0.005, y + 0.005, 1.05, 1.76, dark);             // its doors
    for (const f of [1, -1]) {                                                                                 // the low rack on its rear
      for (const x of [-3.36, -3.0]) v5Rod(M, [x, f * 1.04, 1.81], [x, f * 1.04, 2.06], 0.03, dark, 6);
      for (const zz of [1.94, 2.06]) v5Rod(M, [-3.36, f * 1.04, zz], [-3.0, f * 1.04, zz], 0.025, dark, 6);
    }
    // the canvas top: sagging between the bows, side valances hanging from its edge, the rear curtain down to the locker
    const bows = [1.36, 0.55, -0.3, -1.15, -2.0, -2.66], st = [];
    for (let i = 0; i + 1 < bows.length; i++) for (let k = 0; k < 4; k++) { const t = k / 4, x = bows[i] + (bows[i + 1] - bows[i]) * t; st.push([x, 2.65 - 0.09 * Math.sin(Math.PI * t)]); }
    st.push([-2.66, 2.65]);
    const roof = (x, zt) => [x, [[1.15, zt - 0.1], [1.15, zt - 0.06], [1.05, zt], [0, zt + 0.01]]];
    loft(M, st.map(([x, zt]) => roof(x, zt)), K.canvas);
    for (const f of [1, -1]) v5Loft(M, st.map(([x, zt]) => [x, [[f * 1.12, 2.3], [f * 1.155, 2.3], [f * 1.155, zt - 0.06], [f * 1.12, zt - 0.06]]]), K.canvas);
    loft(M, [[-2.62, [[1.155, 1.81], [1.155, 2.59], [1.05, 2.65], [0, 2.66]]], [-2.7, [[1.155, 1.81], [1.155, 2.59], [1.05, 2.65], [0, 2.66]]]], K.canvas);
    for (const f of [1, -1]) for (const x of bows.slice(1, 5)) v5Rod(M, [x, f * 1.1, 1.31], [x, f * 1.1, 2.32], 0.025, dark, 6);   // bows
  }
  return M;
}

/** Sd.Kfz. 9/1 (18 t Zugkraftwagen with the 6 t Bilstein crane): the Sd.Kfz. 9 is 8.32 × 2.60 × 2.85 m, wheelbase 4.06 m,
 *  wheel track 2.1 / 2.0 m, tracks 0.44 m wide (Wikipedia; de.wikipedia). Measured on the user's Sd.Kfz. 9/1 drawings
 *  (Trumpeter 09576 painting guide: side, top, front and rear views; a published 9/1 and 9 side drawing), scaled so the
 *  vehicle is 8.32 m over its couplings and 2.60 m over the body (0.0148 m/px). Open cab behind the wedge bonnet, the flat
 *  deck with the crane turntable, the crane pillar and the twin-member boom overhanging the rear with its hook, the
 *  outrigger legs stowed upright, stowage boxes on the tail. */
function build9(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark, yc = 1.0, bed = 1.42, aft = -3.61, cowl = 1.86;
  const glass = M.mat([44, 56, 62], { spec: 0.9, shadow: false, noise: 0 }), wheelIn = M.mat(P.wheel.map(c => Math.min(255, Math.round(c * 1.3))), { spec: 0.12 });
  const pair = (x0, x1, y0, y1, z0, z1, m) => { M.box(x0, x1, y0, y1, z0, z1, m); M.box(x0, x1, -y1, -y0, z0, z1, m); };
  // running gear: sprocket ahead, eight interleaved road wheels (the rearmost turning the track), the steered front axle
  const road = [0.68, 0.16, -0.4, -0.95, -1.47, -1.98, -2.47, -2.95], sprocket = { x: 1.67, z: 0.62, r: 0.4 };
  tracks(M, K, { yc, w: 0.44, thick: 0.1, pitch: 0.17, sprocket, run: [sprocket, ...road.map(x => ({ x, z: 0.58, r: 0.46 }))] });
  const wheel = (x, y, z, R, f, wm) => {
    lathe(M, 'y', [x, y, z], [[-0.07 * f, 0], [-0.07 * f, R * 0.84, wm], [-0.07 * f, R * 0.86, K.tyre], [-0.055 * f, R, K.tyre], [0.055 * f, R, K.tyre], [0.07 * f, R * 0.86, K.tyre],
      [0.07 * f, R * 0.84, wm], [0.085 * f, R * 0.8, wm], [0.08 * f, R * 0.74, wm], [0.025 * f, R * 0.66, wm], [0.025 * f, R * 0.34, wm], [0.08 * f, R * 0.28, wm], [0.08 * f, 0, wm]], 26, wm);
    lathe(M, 'y', [x, y + 0.08 * f, z], [[0, 0], [0, R * 0.2], [0.03 * f, R * 0.16], [0.03 * f, 0]], 12, dark);
  };
  road.forEach((x, i) => { for (const f of [1, -1]) wheel(x, f * (yc + (i % 2 ? 0.1 : -0.1)), 0.58, 0.44, f, i % 2 ? K.wheel : wheelIn); });
  axle(M, K, 3.38, 1.02, 0.56, 0.3, { guard: false });
  v5Rod(M, [3.38, -0.86, 0.56], [3.38, 0.86, 0.56], 0.06, dark);
  M.box(-3.6, 3.7, -0.45, 0.45, 0.6, 1.2, dark);                                                             // frame, engine
  // front wings: deep arcs over the wheels, rounded in plan at the front, running back level into the step boxes; inner
  // arch walls under the bonnet's edge so no gap shows; headlamps on stalks on the wings
  const arc = (k, r) => { const t = (Math.PI * (14 + 10 * k)) / 180; return [3.38 + Math.cos(t) * r, 0.56 + Math.sin(t) * r]; };
  const wout = k => 1.3 - 0.2 * Math.max(0, (46 - 10 * k) / 46) ** 2;
  for (const f of [1, -1]) {
    const ya = f * 0.46;
    for (let k = 0; k < 11; k++) { const [p, q, u, v] = [arc(k, 0.78), arc(k + 1, 0.78), arc(k + 1, 0.83), arc(k, 0.83)], b0 = f * wout(k), b1 = f * wout(k + 1);
      M.hex8([[p[0], ya, p[1]], [q[0], ya, q[1]], [u[0], ya, u[1]], [v[0], ya, v[1]], [p[0], b0, p[1]], [q[0], b1, q[1]], [u[0], b1, u[1]], [v[0], b0, v[1]]], hull); }
    const end = arc(11, 0.83);
    M.box(2.16, end[0] + 0.02, f > 0 ? 0.46 : -1.3, f > 0 ? 1.3 : -0.46, end[1] - 0.05, end[1], hull);             // footboard
    extrudeXZ(M, Array.from({ length: 12 }, (_, k) => arc(k, 0.78)), f > 0 ? 0.46 : -0.5, f > 0 ? 0.5 : -0.46, hull);
    M.box(2.16, 2.72, f > 0 ? 0.7 : -1.3, f > 0 ? 1.3 : -0.7, 0.56, end[1] - 0.05, hull);                         // step box
    for (const z of [0.72, 0.9]) M.box(2.2, 2.68, f > 0 ? 1.3 : -1.31, f > 0 ? 1.31 : -1.3, z, z + 0.025, dark);  // its grooves
    lathe(M, 'x', [3.66, f * 1.0, 1.5], [[0, 0], [0, 0.17], [0.12, 0.17], [0.18, 0.13], [0.18, 0]], 16, hull);    // headlamp
    lathe(M, 'x', [3.84, f * 1.0, 1.5], [[0, 0], [0, 0.13], [0.01, 0]], 16, K.glass);
    v5Rod(M, [3.75, f * 1.0, 1.35], [3.75, f * 1.0, 1.2], 0.03, dark, 6);
  }
  // the bonnet: a wedge in plan from the radiator (±0.50 m) to the full-width scuttle (±1.26 m), the crown rounded and
  // rising gently to the cowl, which climbs on to the windscreen; the louvre panel, the side seam, the engine bay walls
  const bw = x => 1.26 - ((x - cowl) / 1.9) * 0.76, bx = 2.0;
  const crown = (w, zb, zs, zt) => [[w, zb], [w, zs], [w - 0.04, zs + 0.06], [w - 0.13, zt - 0.03], [w * 0.5, zt]];
  loft(M, [[bx, crown(bw(bx), 1.3, 1.96, 2.08)], [3.76, crown(0.5, 1.22, 1.84, 1.97)]], hull);
  loft(M, [[cowl, [[1.26, bed], [1.26, 2.04], [1.21, 2.12], [1.1, 2.16], [0.63, 2.17]]], [bx, crown(bw(bx), 1.3, 1.96, 2.08)]], hull);
  loft(M, [[bx, [[bw(bx) - 0.05, 0.95], [bw(bx) - 0.05, 1.3]]], [3.72, [[0.46, 0.95], [0.46, 1.22]]]], dark);
  M.box(1.74, cowl, -1.22, 1.22, bed, 2.1, hull);                                                             // dashboard
  const side = (x0, x1, z0, z1, d0, d1, m) => { for (const f of [1, -1]) M.hex8([[x0, f * (bw(x0) + d0), z0], [x1, f * (bw(x1) + d0), z0], [x1, f * (bw(x1) + d0), z1], [x0, f * (bw(x0) + d0), z1],
    [x0, f * (bw(x0) + d1), z0], [x1, f * (bw(x1) + d1), z0], [x1, f * (bw(x1) + d1), z1], [x0, f * (bw(x0) + d1), z1]], m); };
  side(2.36, 3.56, 1.46, 1.82, -0.01, 0.018, hull);                                                           // louvre panel
  for (let k = 0; k < 9; k++) { const x = 2.46 + k * 0.125; side(x, x + 0.05, 1.53, 1.76, 0.01, 0.026, dark); side(x + 0.05, x + 0.075, 1.53, 1.76, 0.01, 0.04, hull); }
  side(bx, 3.74, 1.37, 1.39, -0.01, 0.008, dark);                                                             // panel seam
  // radiator: shroud with its rounded top and filler cap, the grille bars; bumper and the frame horns with tow shackles
  M.box(3.72, 3.8, -0.42, 0.42, 1.2, 1.86, hull);
  lathe(M, 'y', [3.76, 0, 1.86], [[-0.42, 0], [-0.42, 0.06], [0.42, 0.06], [0.42, 0]], 12, hull);
  lathe(M, 'z', [3.64, 0, 1.95], [[0, 0], [0, 0.04], [0.05, 0.04], [0.07, 0.055], [0.09, 0.055], [0.09, 0]], 12, dark);
  M.box(3.8, 3.82, -0.34, 0.34, 1.26, 1.8, K.grille);
  for (let k = 0; k < 9; k++) M.box(3.8, 3.84, -0.31 + k * 0.0775 - 0.012, -0.31 + k * 0.0775 + 0.012, 1.26, 1.8, hull);
  M.box(4.02, 4.14, -1.0, 1.0, 0.68, 0.86, dark);
  for (const f of [1, -1]) { M.box(3.7, 4.02, f * 0.4 - 0.06, f * 0.4 + 0.06, 0.7, 0.84, dark);
    lathe(M, 'x', [4.14, f * 0.4, 0.77], [[0, 0], [0, 0.05], [0.05, 0.05], [0.05, 0]], 10, dark); }
  // body: the flat deck on side beams over the tracks; open cab with its low sides, the bench and the box behind it
  M.box(aft, cowl, -1.3, 1.3, bed - 0.05, bed, hull);
  pair(aft, cowl, 1.24, 1.3, 1.12, bed, hull);
  pair(1.3, cowl, 1.24, 1.3, bed, 1.66, hull);                                                               // cab sides
  M.box(1.32, 1.62, -1.18, 1.18, bed, 1.72, K.seat); M.box(0.86, 1.32, -1.24, 1.24, bed, 2.07, hull);         // bench, its box
  const ws = (y, z) => [cowl - 0.02 - (z - 2.17) * 0.1, y, z];
  M.hex8([ws(-1.1, 2.19), [ws(0, 2.19)[0] - 0.02, -1.1, 2.19], [ws(0, 2.19)[0] - 0.02, 1.1, 2.19], ws(1.1, 2.19), ws(-1.1, 2.66), [ws(0, 2.66)[0] - 0.02, -1.1, 2.66], [ws(0, 2.66)[0] - 0.02, 1.1, 2.66], ws(1.1, 2.66)], glass);
  for (const y of [1.14, -1.14]) v5Rod(M, ws(y, 2.16), ws(y, 2.69), 0.03, dark, 6);
  v5Rod(M, ws(-1.16, 2.68), ws(1.16, 2.68), 0.03, dark, 6); v5Rod(M, ws(-1.16, 2.18), ws(1.16, 2.18), 0.03, dark, 6);
  lathe(M, 'x', [1.6, 0.6, 2.12], [[0, 0], [0, 0.22], [0.04, 0.22], [0.04, 0.18], [0.01, 0.18], [0.01, 0]], 14, dark);
  v5Rod(M, [1.6, 0.6, 2.12], [1.74, 0.6, 1.86], 0.03, dark, 6);
  // tail: the rear guards over the last wheels, stowage boxes on the deck, the rear coupling
  const rarc = (k, r) => { const t = (Math.PI * (90 + 8 * k)) / 180; return [-2.95 + Math.cos(t) * r, 0.62 + Math.sin(t) * r]; };
  for (const f of [1, -1]) for (let k = 0; k < 10; k++) { const [p, q, u, v] = [rarc(k, 0.7), rarc(k + 1, 0.7), rarc(k + 1, 0.74), rarc(k, 0.74)], ya = f * 0.76, yb = f * 1.26;
    M.hex8([[p[0], ya, p[1]], [q[0], ya, q[1]], [u[0], ya, u[1]], [v[0], ya, v[1]], [p[0], yb, p[1]], [q[0], yb, q[1]], [u[0], yb, u[1]], [v[0], yb, v[1]]], hull); }
  pair(-3.58, -2.8, 0.45, 1.26, bed, 1.8, hull);
  v5Rod(M, [aft, 0, 0.66], [-4.06, 0, 0.66], 0.05, dark, 8); lathe(M, 'x', [-4.16, 0, 0.66], [[0, 0], [0, 0.09], [0.1, 0.09], [0.1, 0]], 12, dark);
  // outriggers, stowed: cross beams under the deck, the jack legs upright at the deck edges with their pads raised
  for (const x of [0.65, -2.5]) {
    M.box(x - 0.1, x + 0.1, -1.24, 1.24, 1.12, bed - 0.05, dark);
    for (const f of [1, -1]) {
      v5Rod(M, [x, f * 1.36, 0.36], [x, f * 1.36, 1.76], 0.055, dark, 8);
      M.box(x - 0.08, x + 0.08, f > 0 ? 1.3 : -1.42, f > 0 ? 1.42 : -1.3, 1.2, 1.34, dark);
      M.box(x - 0.12, x + 0.12, f * 1.36 - 0.1, f * 1.36 + 0.1, 0.3, 0.36, dark);
    }
  }
  // the 6 t Bilstein crane: turntable, pillar with winch drum and gears, the main boom tube from the pillar foot to the
  // tip sheave, the upper tie back to the pillar head, the boom prop, rope and hook
  const cx = -0.95, tip = [-5.6, 3.4], foot = [-1.24, 1.72], head = [-1.5, 2.95];
  lathe(M, 'z', [cx, 0, bed], [[0, 0], [0, 0.89], [0.08, 0.89], [0.08, 0]], 32, dark);
  M.box(-1.42, -0.12, -0.42, 0.42, bed + 0.08, 1.66, hull);
  extrudeXZ(M, [[-1.32, 1.66], [-0.18, 1.66], [-0.18, 2.6], [-0.3, 2.84], [-0.87, 2.84], [-1.32, 1.95]], -0.3, 0.3, hull);
  for (const f of [1, -1]) {
    lathe(M, 'y', [-0.62, f * 0.3, 2.2], [[0, 0], [0, 0.22], [0.12 * f, 0.22], [0.12 * f, 0]], 16, dark);         // winch drum
    lathe(M, 'y', [-0.42, f * 0.3, 1.9], [[0, 0], [0, 0.13], [0.05 * f, 0.13], [0.05 * f, 0]], 12, dark);        // gears
    lathe(M, 'y', [-0.62, f * 0.3, 2.6], [[0, 0], [0, 0.09], [0.05 * f, 0.09], [0.05 * f, 0]], 12, dark);
  }
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  v5Rod(M, [foot[0], 0, foot[1]], [tip[0], 0, tip[1]], 0.09, hull, 10);                                        // boom tube
  for (const y of [0.1, -0.1]) v5Rod(M, [head[0], y, head[1]], [tip[0], y * 0.5, tip[1] + 0.05], 0.035, hull, 8);  // tie
  lathe(M, 'y', [head[0], 0, head[1]], [[-0.07, 0], [-0.07, 0.12], [0.07, 0.12], [0.07, 0]], 14, dark);          // head sheave
  lathe(M, 'y', [-4.13, 0, 3.22], [[-0.05, 0], [-0.05, 0.08], [0.05, 0.08], [0.05, 0]], 12, dark);              // mid sheave
  lathe(M, 'y', [tip[0], 0, tip[1]], [[-0.08, 0], [-0.08, 0.12], [0.08, 0.12], [0.08, 0]], 14, dark);            // tip sheave
  v5Rod(M, [-0.3, 0, 2.86], [head[0], 0, head[1] + 0.1], 0.04, hull, 8);                                       // pillar head to sheave
  const prop = lerp([foot[0], 0, foot[1]], [tip[0], 0, tip[1]], 0.28);
  v5Rod(M, prop, [-2.66, 0, bed], 0.035, dark, 6);                                                             // boom prop
  v5Rod(M, [head[0], 0, head[1] + 0.12], [tip[0], 0, tip[1] + 0.12], 0.012, dark, 5);                           // rope
  v5Rod(M, [-0.62, 0, 2.42], [head[0], 0, head[1] - 0.12], 0.012, dark, 5);
  v5Rod(M, [tip[0], 0, tip[1]], [tip[0], 0, 2.12], 0.014, dark, 5);                                             // falls
  M.box(tip[0] - 0.08, tip[0] + 0.08, -0.08, 0.08, 1.92, 2.12, dark);                                           // hook block
  lathe(M, 'y', [tip[0], 0, 1.8], [[-0.02, 0.06], [-0.02, 0.11], [0.02, 0.11], [0.02, 0.06]], 12, K.steel);      // hook
  return M;
}

/** Sd.Kfz. 254 (Saurer RK-7 wheel-and-track tractor): 4.56 × 2.02 m (2.20 m over the wheels) × 1.88 m on the tracks,
 *  2.20 m on the wheels (Chamberlain and Doyle; de.wikipedia). Measured on the user's 1:35 drawing (both sides, front,
 *  rear and top views) scaled to the 4.56 m length (0.00485 m/px), drawn in wheel mode as its front, rear and upper side
 *  views: the four road wheels down on their swing arms, the body and tracks 0.14 m higher than in track mode. Faceted
 *  armoured body over the tracks (vertical lower sides, upper sides leaning in to the roof, the long glacis and the
 *  driver's visor plate, the sloped rear plate with its double door), the belly tapering between the tracks. */
function build254(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark, yc = 0.63, lift = 0.14, yt = 0.95;
  const coil = (a, b, y, r = 0.065) => { for (let k = 0; k < 7; k++) { const p = t => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t]; v5Rod(M, p(k / 7), p((k + 0.55) / 7), r, hull, 8); }
    v5Rod(M, [a[0], y, a[1]], [b[0], y, b[1]], r * 0.85, hull, 8); };                                              // the core the turns sit on
  // everything sprung is built as in track mode (tracks on the ground), then raised by `lift` on to the wheels. Running
  // gear after the user's colour profile: a thin steel link track with grousers, every wheel and spring painted
  const road = [-1.38, -0.9, -0.42, 0.06, 0.54, 1.02], sprocket = { x: 1.82, z: 0.64, r: 0.23 }, idler = { x: -1.96, z: 0.5, r: 0.26 };
  const links = M.mat([104, 106, 102], { spec: 0.25, noise: 0.6 });
  for (const f of [1, -1]) {
    linkTrack(M, [sprocket, idler, { x: -0.12, z: 0.8, r: 0.06 }, { x: 0.81, z: 0.8, r: 0.06 }, ...road.map(x => ({ x, z: 0.15, r: 0.1 }))], f * yc, 0.22, 0.035, 0.09, links);
    disc(M, K, idler.x, f * yc, idler.z, idler.r, 0.12, f, 10, 0.09);                                                   // rear idler, a deep dish
    disc(M, K, sprocket.x, f * yc, sprocket.z, sprocket.r - 0.03, 0.12, f, 8, 0.07);                                    // drive sprocket and its teeth
    for (let k = 0; k < 14; k++) { const t = (k * 2 * Math.PI) / 14, P = (r, w, y) => [sprocket.x + Math.cos(t) * r - Math.sin(t) * w, y, sprocket.z + Math.sin(t) * r + Math.cos(t) * w];
      M.hex8([P(0.19, -0.025, f * yc - 0.04), P(0.235, -0.01, f * yc - 0.04), P(0.235, 0.01, f * yc - 0.04), P(0.19, 0.025, f * yc - 0.04), P(0.19, -0.025, f * yc + 0.04), P(0.235, -0.01, f * yc + 0.04), P(0.235, 0.01, f * yc + 0.04), P(0.19, 0.025, f * yc + 0.04)], hull); }
    for (const x of [-0.12, 0.81]) disc(M, K, x, f * yc, 0.8, 0.11, 0.1, f, 5);                                       // return rollers
    for (const x of road) disc(M, K, x, f * yc, 0.15, 0.1, 0.12, f, 5, 0.03);                                         // road wheels
    M.box(idler.x, sprocket.x, ...onSide(f, yc - 0.11, yc - 0.09), 0.12, 0.86, hull);                              // track frame plate
    for (const [x, z, a] of [[idler.x, idler.z, 0.06], [sprocket.x, sprocket.z, 0.06], [-0.12, 0.8, 0.05], [0.81, 0.8, 0.05], ...road.map(x => [x, 0.15, 0.06])])
      v5Rod(M, [x, f * (yc - 0.09), z], [x, f * (yc - a), z], 0.04, dark, 8);                                      // stub axles from the frame to the wheels
    // outside the track: the bogie beam the wheel arms work on, its brackets and springs, the arm springs
    M.box(-0.52, 0.81, f * 0.79 - 0.03, f * 0.79 + 0.03, 0.21, 0.31, hull);
    for (const x of [-0.52, 0.81]) M.box(x - 0.03, x + 0.03, f * 0.79 - 0.03, f * 0.79 + 0.03, 0.31, 0.98, hull);   // the beam's hangers up into the hull side
    for (const x of [-0.52, 0.15, 0.81]) lathe(M, 'y', [x, f * 0.82, 0.26], [[0, 0], [0, 0.045], [0.02 * f, 0.045], [0.02 * f, 0]], 6, hull);
    for (const x of [-0.25, 0.55]) M.hex8([[x - 0.14, f * 0.77, 0.31], [x + 0.14, f * 0.77, 0.31], [x + 0.03, f * 0.77, 0.47], [x - 0.03, f * 0.77, 0.47], [x - 0.14, f * 0.81, 0.31], [x + 0.14, f * 0.81, 0.31], [x + 0.03, f * 0.81, 0.47], [x - 0.03, f * 0.81, 0.47]], hull);
    coil([-0.6, 0.44], [-0.3, 0.44], f * 0.79, 0.045); coil([0.22, 0.44], [0.5, 0.44], f * 0.79, 0.045);
    coil([-1.56, 0.64], [-1.72, 0.82], f * 0.79); coil([0.87, 0.86], [0.67, 1.04], f * 0.79);
  }
  // the armoured body: rings from the rear plate to the nose, each from the lower side up the leaning upper side to the roof
  const ring = h => [...h, ...[...h].reverse().map(([x, y, z]) => [x, -y, z])];
  rings(M, [
    ring([[-1.74, 0.72, 0.94], [-1.54, 0.81, 1.55], [-1.46, 0.62, 1.8]]),
    ring([[0.28, 0.81, 0.94], [0.28, 0.81, 1.58], [0.28, 0.64, 1.8]]),
    ring([[0.82, 0.73, 0.94], [0.82, 0.73, 1.48], [0.82, 0.6, 1.8]]),
    ring([[0.99, 0.705, 0.94], [0.99, 0.705, 1.45], [0.99, 0.58, 1.61]]),
    ring([[2.05, 0.53, 1.0], [1.99, 0.55, 1.27], [1.96, 0.42, 1.38]])], hull);
  rings(M, [ring([[-1.7, 0.36, 0.66], [-1.7, 0.49, 0.95]]), ring([[-1.4, 0.34, 0.48], [-1.4, 0.49, 0.95]]), ring([[1.6, 0.34, 0.48], [1.6, 0.49, 0.95]]),
    ring([[2.04, 0.4, 0.84], [2.04, 0.5, 1.0]])], hull);                                                         // belly, tapered
  for (const x of [-1.04, 1.34]) { lathe(M, 'y', [x, 0, 0.3], [[-0.74, 0], [-0.74, 0.06], [0.74, 0.06], [0.74, 0]], 10, dark);   // axle (to the stub axles) and its differential
    lathe(M, 'y', [x, 0, 0.3], [[-0.12, 0], [-0.12, 0.08], [-0.06, 0.13], [0.06, 0.13], [0.12, 0.08], [0.12, 0]], 12, dark); }
  // roof: the raised commander's hatch with its two flaps, hinges and handles; the rear hatch; visors
  const hc = [-0.33, 0];
  lathe(M, 'z', [hc[0], 0, 1.79], [[0, 0], [0, 0.38], [0.06, 0.38], [0.1, 0.35], [0.1, 0]], 24, hull);
  for (const f of [1, -1]) {
    M.prismXY(Array.from({ length: 13 }, (_, k) => { const a = (k * Math.PI) / 12; return [hc[0] + 0.32 * Math.cos(a), f * (0.01 + 0.31 * Math.sin(a))]; }), 1.89, 1.92, hull);
    M.box(hc[0] - 0.05, hc[0] + 0.05, f * 0.3 - 0.03, f * 0.3 + 0.03, 1.89, 1.95, dark);                          // hinge
    v5Rod(M, [hc[0] + 0.1 * f, f * 0.12, 1.94], [hc[0] + 0.1 * f, f * 0.02, 1.94], 0.012, dark, 5);               // handle
  }
  v5Rod(M, [hc[0] - 0.3, 0, 1.925], [hc[0] + 0.3, 0, 1.925], 0.008, dark, 4);                                   // the flaps' joint
  M.box(-1.3, -0.85, -0.3, 0.3, 1.79, 1.83, hull);
  for (const y of [0.2, -0.2]) M.box(-1.28, -1.22, y - 0.04, y + 0.04, 1.83, 1.86, dark);
  v5Rod(M, [-0.95, -0.1, 1.85], [-0.95, 0.1, 1.85], 0.012, dark, 5);
  M.box(0.85, 0.97, -0.48, -0.06, 1.63, 1.75, hull); M.box(0.95, 0.98, -0.42, -0.12, 1.66, 1.71, dark);          // driver's visor
  for (const [x0, x1, f] of [[-0.97, -0.58, 1], [-0.43, -0.15, -1]]) { M.box(x0, x1, f > 0 ? 0.68 : -0.78, f > 0 ? 0.78 : -0.68, 1.6, 1.7, hull);
    M.box(x0 + 0.04, x1 - 0.04, f > 0 ? 0.78 : -0.79, f > 0 ? 0.79 : -0.78, 1.63, 1.67, dark); }               // side visors
  // frame aerial on four posts leaning out, its front end dropping gently
  for (const x of [-1.22, 0.29]) for (const f of [1, -1]) v5Rod(M, [x, f * 0.62, 1.79], [x, f * 0.7, 2.05], 0.02, dark, 6);
  for (const f of [1, -1]) { v5Rod(M, [-1.38, f * 0.7, 2.05], [1.22, f * 0.7, 2.05], 0.015, dark, 5); v5Rod(M, [1.22, f * 0.7, 2.05], [1.52, f * 0.7, 2.01], 0.015, dark, 5); }
  v5Rod(M, [-1.38, -0.7, 2.05], [-1.38, 0.7, 2.05], 0.015, dark, 5); v5Rod(M, [1.52, -0.7, 2.01], [1.52, 0.7, 2.01], 0.015, dark, 5);
  // left side: the silencer on its straps, the pipes and the tailpipe turned down; tools along the glacis
  lathe(M, 'x', [-1.02, 0.9, 1.12], [[0, 0], [0, 0.1], [0.87, 0.1], [0.87, 0]], 12, dark);
  for (const x of [-0.85, -0.32]) { lathe(M, 'x', [x, 0.9, 1.12], [[0, 0], [0, 0.112], [0.04, 0.112], [0.04, 0]], 12, dark); M.box(x, x + 0.04, 0.8, 0.84, 1.0, 1.24, dark); }
  v5Rod(M, [-0.15, 0.86, 1.12], [0.45, 0.83, 1.12], 0.03, dark, 6); v5Rod(M, [-1.02, 0.86, 1.12], [-1.7, 0.86, 1.12], 0.03, dark, 6);
  v5Rod(M, [-1.7, 0.86, 1.12], [-1.8, 0.86, 0.97], 0.03, dark, 6); lathe(M, 'z', [-1.8, 0.86, 0.9], [[0, 0.02], [0, 0.036], [0.07, 0.036], [0.07, 0.02]], 8, dark);
  v5Rod(M, [0.55, 0.74, 1.56], [1.8, 0.58, 1.32], 0.025, K.wood, 6); M.box(1.55, 1.85, 0.54, 0.64, 1.3, 1.4, dark);
  for (const x of [0.75, 1.35]) M.box(x - 0.03, x + 0.03, 0.62, 0.76, 1.42, 1.54, dark);
  // right side: the crew door, proud of the side with its seams, hinges and handle
  const hw = x => 0.81 - Math.max(0, (x - 0.28) / 1.77) * 0.28, sp = (x0, x1, z0, z1, d0, d1, m) => M.hex8([[x0, -hw(x0) - d0, z0], [x1, -hw(x1) - d0, z0], [x1, -hw(x1) - d0, z1], [x0, -hw(x0) - d0, z1],
    [x0, -hw(x0) - d1, z0], [x1, -hw(x1) - d1, z0], [x1, -hw(x1) - d1, z1], [x0, -hw(x0) - d1, z1]], m);
  sp(0.38, 1.0, 1.02, 1.47, -0.005, 0.008, dark); sp(0.4, 0.98, 1.04, 1.45, 0, 0.025, hull);
  for (const z of [1.1, 1.38]) sp(0.95, 1.01, z - 0.03, z + 0.03, 0, 0.04, dark);
  sp(0.46, 0.56, 1.24, 1.27, 0, 0.05, dark);
  // rear: the double door on the sloped plate with its hinges, latch bars and pistol port; the tow pintle
  const rp = (y, z, d) => [-1.74 + 0.3256 * (z - 0.94) - d, y, z];
  const plate = (y0, y1, z0, z1, d0, d1, m) => M.hex8([rp(y0, z0, d0), rp(y1, z0, d0), rp(y1, z1, d0), rp(y0, z1, d0), rp(y0, z0, d1), rp(y1, z0, d1), rp(y1, z1, d1), rp(y0, z1, d1)], m);
  plate(-0.47, 0.47, 0.98, 1.67, -0.005, 0.01, dark);
  for (const [y0, y1] of [[-0.45, -0.015], [0.015, 0.45]]) plate(y0, y1, 1.0, 1.65, 0, 0.035, hull);
  for (const z of [1.1, 1.55]) for (const f of [1, -1]) plate(f > 0 ? 0.43 : -0.5, f > 0 ? 0.5 : -0.43, z - 0.035, z + 0.035, 0, 0.06, dark);
  for (const z of [1.2, 1.45]) plate(-0.12, 0.12, z - 0.015, z + 0.015, 0.035, 0.06, dark);
  lathe(M, 'x', rp(0.24, 1.36, 0.035), [[0, 0], [0, 0.05], [-0.03, 0.05], [-0.03, 0]], 10, dark);
  M.box(-1.86, -1.7, -0.12, 0.12, 0.56, 0.72, dark); v5Rod(M, [-1.86, 0, 0.64], [-1.98, 0, 0.64], 0.035, dark, 6); v5Rod(M, [-1.98, 0, 0.64], [-1.98, 0, 0.76], 0.03, dark, 6);
  // nose: headlamps on stalk brackets with blackout hoods, the Notek on the left, the tow jaw and shackles
  for (const f of [1, -1]) {
    lathe(M, 'x', [1.84, f * 0.72, 1.24], [[0, 0], [0, 0.12], [0.08, 0.12], [0.12, 0.09], [0.12, 0]], 14, hull);
    lathe(M, 'x', [1.95, f * 0.72, 1.24], [[0, 0], [0, 0.09], [0.01, 0]], 14, K.glass);
    M.hex8([[1.9, f * 0.62, 1.33], [1.99, f * 0.62, 1.31], [1.99, f * 0.82, 1.31], [1.9, f * 0.82, 1.33], [1.9, f * 0.62, 1.36], [1.99, f * 0.62, 1.33], [1.99, f * 0.82, 1.33], [1.9, f * 0.82, 1.36]], hull);
    v5Rod(M, [1.86, f * 0.72, 1.12], [1.86, f * 0.72, 0.98], 0.025, dark, 6); v5Rod(M, [1.86, f * 0.72, 0.98], [1.86, f * 0.56, 0.98], 0.025, dark, 6);
    for (const y of [f * 0.31, f * 0.39]) v5Rod(M, [2.0, y, 0.84], [2.12, y, 0.84], 0.02, dark, 5);
    lathe(M, 'y', [2.12, f * 0.35, 0.84], [[-0.05, 0], [-0.05, 0.03], [0.05, 0.03], [0.05, 0]], 8, dark);
  }
  lathe(M, 'x', [1.96, 0.38, 1.16], [[0, 0], [0, 0.05], [0.06, 0.05], [0.06, 0]], 10, dark); M.box(1.96, 2.03, 0.33, 0.43, 1.2, 1.23, dark);   // Notek
  M.box(2.0, 2.28, -0.06, 0.06, 1.06, 1.16, dark);
  for (let i = 2; i < M.P.length; i += 3) M.P[i] += lift;
  // on the ground: the four road wheels (tyres 0.88 m, fine tread) on painted dished wheels with domed caps and hub nuts,
  // the stub axles and the swing arms to the beam
  for (const x of [-1.04, 1.34]) for (const f of [1, -1]) {
    v5Tyre(M, x, f * yt, 0.44, 0.44, 0.25, f, K.tyre, hull, dark, 44);
    lathe(M, 'y', [x, f * (yt + 0.09), 0.44], [[0, 0.255], [0, 0.275], [0.015 * f, 0.275], [0.015 * f, 0.255]], 24, hull);       // rim ring
    lathe(M, 'y', [x, f * (yt + 0.07), 0.44], [[0, 0], [0, 0.17], [0.025 * f, 0.15], [0.04 * f, 0.1], [0.045 * f, 0]], 18, hull);  // domed cap
    lathe(M, 'y', [x, f * (yt + 0.11), 0.44], [[0, 0], [0, 0.05], [0.025 * f, 0.05], [0.025 * f, 0]], 6, hull);                   // hex nut
    v5Rod(M, [x, f * 0.83, 0.44], [x, f * 0.74, 0.44], 0.05, dark, 8);
    const pv = x < 0 ? -0.52 : 0.81;
    M.hex8([[x, f * 0.77, 0.39], [pv, f * 0.77, 0.21 + lift], [pv, f * 0.77, 0.31 + lift], [x, f * 0.77, 0.49], [x, f * 0.81, 0.39], [pv, f * 0.81, 0.21 + lift], [pv, f * 0.81, 0.31 + lift], [x, f * 0.81, 0.49]], hull);
  }
  return M;
}

/** BMW R75 with the BW 286/1 sidecar: 2.40 × 1.73 × 1.00 m, 4.50-16 tyres, sidecar wheel track 1.18 m (BMW data,
 *  de.wikipedia "BMW R 75 Gespann"). Positions measured on the user's 1:10 drawing (side and top views) scaled ×1.095 to
 *  the published width and height (its wheelbase comes out 1.52 m, 5 % over BMW's 1.444); the stowage and the gun mount
 *  after the user's model photos. Bike centreline at y = +0.39 so the combination is centred; the sidecar on the right
 *  (−y): its wheel outboard under a mudguard on a swing arm, two spare wheels lying flat on the tail deck, the MG 34 on the
 *  raised Krad-Lafette ahead of the cockpit, ammunition cans hung on the nose, a box on the outer wall. The driver and the
 *  gunner are figures (models.json `riders`, baked in by sprites): the seats, grips, foot rests and gun fit them. */
function buildR75(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark, alu = M.mat([128, 128, 120], { spec: 0.3, noise: 0.5 });
  const R = 0.335, yb = 0.39, yc = -0.35, XF = 0.813, XR = -0.704, XS = -0.522, YS = -0.78;
  const poly = (pts, r, m, n = 6) => { for (let i = 0; i + 1 < pts.length; i++) v5Rod(M, pts[i], pts[i + 1], r, m, n); };
  const turn = (f, prof) => (f > 0 ? prof : prof.map(([a, r]) => [-a, r]).reverse());          // a lathe profile mirrored to −y, faces kept outward
  const tyre = (R, w) => [[-0.3 * w, R - 0.1], [-0.48 * w, R - 0.075], [-0.5 * w, R - 0.045], [-0.4 * w, R - 0.012], [-0.18 * w, R], [0.18 * w, R],
    [0.4 * w, R - 0.012], [0.5 * w, R - 0.045], [0.48 * w, R - 0.075], [0.3 * w, R - 0.1], [-0.3 * w, R - 0.1]];
  /** A box turned by yaw about z round its centre [x, y, z]. */
  const obox = ([x, y, z], lx, ly, lz, yaw, m) => { const c = Math.cos(yaw), s = Math.sin(yaw), Q = (u, v, w) => [x + c * u - s * v, y + s * u + c * v, z + w];
    M.hex8([Q(-lx / 2, -ly / 2, -lz / 2), Q(lx / 2, -ly / 2, -lz / 2), Q(lx / 2, ly / 2, -lz / 2), Q(-lx / 2, ly / 2, -lz / 2),
      Q(-lx / 2, -ly / 2, lz / 2), Q(lx / 2, -ly / 2, lz / 2), Q(lx / 2, ly / 2, lz / 2), Q(-lx / 2, ly / 2, lz / 2)], m); };
  /** An upright spoked wheel: tyre with low, chunky tread blocks, rim, 16 spokes, the 250 mm brake drum on side f. */
  const wheel = (x, y, z, f) => {
    lathe(M, 'y', [x, y, z], tyre(R, 0.115), 28, K.tyre);
    for (let k = 0; k < 44; k++) { const a = (k * 2 * Math.PI) / 44, c = Math.cos(a), s = Math.sin(a), y0 = y + (k % 2 ? -0.005 : -0.05), y1 = y0 + 0.055;
      const Q = (r, w, yy) => [x + c * r - s * w, yy, z + s * r + c * w];
      M.hex8([Q(R - 0.006, -0.024, y0), Q(R + 0.008, -0.022, y0), Q(R + 0.008, 0.022, y0), Q(R - 0.006, 0.024, y0), Q(R - 0.006, -0.024, y1), Q(R + 0.008, -0.022, y1), Q(R + 0.008, 0.022, y1), Q(R - 0.006, 0.024, y1)], K.tyre); }
    lathe(M, 'y', [x, y, z], [[-0.03, 0.2], [-0.03, 0.237], [0.03, 0.237], [0.03, 0.2], [-0.03, 0.2]], 24, K.wheel);
    lathe(M, 'y', [x, y, z], turn(f, [[-0.045, 0], [-0.045, 0.06], [0, 0.07], [0, 0.12], [0.05, 0.12], [0.06, 0.08], [0.07, 0.03], [0.07, 0]]), 16, dark);
    for (let k = 0; k < 16; k++) { const a = (k * 2 * Math.PI) / 16, d = k % 2 ? 1 : -1;
      v5Rod(M, [x + 0.06 * Math.cos(a), y + d * 0.035, z + 0.06 * Math.sin(a)], [x + 0.205 * Math.cos(a + 0.3), y + d * 0.008, z + 0.205 * Math.sin(a + 0.3)], 0.009, K.steel, 4); }
  };
  /** A mudguard over a wheel: a band r out from [x, z] between angles a0 … a1 (from +x toward +z), w wide, with valances. */
  const fender = (x, y, z, r, w, a0, a1, n = 18) => { const at = (t, rr) => [x + Math.cos(t) * rr, z + Math.sin(t) * rr];
    for (let k = 0; k < n; k++) { const t0 = a0 + ((a1 - a0) * k) / n, t1 = a0 + ((a1 - a0) * (k + 1)) / n;
      const band = (r0, r1, ya, yz) => { const [a, b, c, d] = [at(t0, r0), at(t1, r0), at(t1, r1), at(t0, r1)];
        M.hex8([[a[0], ya, a[1]], [b[0], ya, b[1]], [c[0], ya, c[1]], [d[0], ya, d[1]], [a[0], yz, a[1]], [b[0], yz, b[1]], [c[0], yz, c[1]], [d[0], yz, d[1]]], hull); };
      band(r, r + 0.012, y - w / 2, y + w / 2); band(r - 0.05, r, y - w / 2, y - w / 2 + 0.01); band(r - 0.05, r, y + w / 2 - 0.01, y + w / 2); } };
  /** A ring of a rounded section at x round [y, z0 … z1], hw half wide, from its +y half `half` ([share of hw, share of the height]). */
  const ring = (x, y, hw, z0, z1, half) => { const h = z1 - z0, side = s => half.map(([a, b]) => [x, y + s * a * hw, z0 + b * h]); return [...side(1), ...side(-1).reverse()]; };
  const round = [[0.45, 0], [0.8, 0.1], [0.97, 0.3], [1, 0.52], [0.96, 0.75], [0.8, 0.93], [0.45, 1]];
  /** A sprung leather saddle (Pagusa): narrow nose to a broad seat, rolled edges, dished on top; sections [x, hw, z0, z1]. */
  const saddle = st => rings(M, st.map(([x, hw, z0, z1]) => ring(x, yb, hw, z0, z1, [[0.7, 0], [1, 0.35], [0.95, 0.85], [0.7, 1], [0.3, 0.88]])), K.seat, true);

  // ---- the motorcycle ----
  wheel(XF, yb, R, -1); wheel(XR, yb, R, -1);
  fender(XF, yb, R, 0.385, 0.15, 0.45, 2.75); fender(XR, yb, R, 0.385, 0.15, 0.7, 3.45);
  M.hex8([[1.1, yb - 0.004, 0.69], [0.81, yb - 0.004, 0.75], [0.81, yb - 0.004, 0.82], [1.1, yb - 0.004, 0.74],
    [1.1, yb + 0.004, 0.69], [0.81, yb + 0.004, 0.75], [0.81, yb + 0.004, 0.82], [1.1, yb + 0.004, 0.74]], M.mat([150, 148, 138], { spec: 0.05 }));   // number plate
  v5Rod(M, [1.0, yb, 0.7], [1.0, yb, 0.68], 0.012, dark, 4);
  // telescopic fork (sliders, gaiters, shrouds), crowns, headlamp, short swept-back bars to the grips the driver holds
  const ax = t => [XF + (0.565 - XF) * t, R + (0.93 - R) * t];
  for (const f of [1, -1]) { const y = yb + f * 0.08, p = t => [ax(t)[0], y, ax(t)[1]];
    v5Rod(M, p(0), p(0.45), 0.036, hull, 8); v5Rod(M, p(0.45), p(0.78), 0.028, dark, 8); v5Rod(M, p(0.78), p(1), 0.038, hull, 8);
    poly([[0.565, yb, 0.945], [0.5, yb + f * 0.13, 0.95], [0.34, yb + f * 0.28, 0.968], [0.235, yb + f * 0.345, 0.974]], 0.016, dark, 8);
    v5Rod(M, [0.235, yb + f * 0.345, 0.974], [0.165, yb + f * 0.445, 0.974], 0.021, K.tyre, 8);                  // grip
    v5Rod(M, [0.27, yb + f * 0.31, 0.985], [0.2, yb + f * 0.39, 0.965], 0.007, dark, 4);                            // lever
    v5Rod(M, [0.66, yb + f * 0.09, 0.875], [ax(0.9)[0], yb + f * 0.08, 0.875], 0.012, dark, 4); }                  // lamp bracket
  for (const t of [0.78, 0.97]) { const [x, z] = ax(t); M.box(x - 0.04, x + 0.04, yb - 0.11, yb + 0.11, z - 0.015, z + 0.015, dark); }
  lathe(M, 'x', [0.63, yb, 0.875], [[0, 0], [0, 0.06], [0.06, 0.095], [0.15, 0.098], [0.16, 0.09], [0.16, 0]], 14, hull);
  lathe(M, 'x', [0.79, yb, 0.875], [[0, 0], [0, 0.085], [0.012, 0]], 14, K.glass);
  // twin-loop frame
  for (const f of [1, -1]) { const y = yb + f * 0.085;
    poly([[0.555, y, 0.86], [0, y, 0.64], [-0.3, y, 0.6], [XR, y, 0.4]], 0.018, dark);
    poly([[0.545, y, 0.82], [0.42, y, 0.2], [0.05, y, 0.11], [-0.3, y, 0.13], [XR, y, 0.33]], 0.018, dark);
    v5Rod(M, [-0.22, y, 0.62], [-0.24, y, 0.13], 0.016, dark); }
  // boxer engine: the round crankcase, the two cylinders standing out on each side with bold fins and their heads (to
  // |y| 0.38), carburettors, the gearbox behind, shaft drive on the right; header pipes curving down from the front of
  // each head and back along the bottom into the silencer on the left
  lathe(M, 'x', [0.04, yb, 0.32], [[0, 0], [0, 0.15], [0.04, 0.17], [0.28, 0.17], [0.32, 0.13], [0.32, 0]], 16, alu);
  M.box(-0.22, 0.04, yb - 0.1, yb + 0.1, 0.2, 0.46, dark);
  v5Rod(M, [-0.2, yb - 0.1, 0.36], [XR, yb - 0.1, R], 0.034, dark, 8);
  const fins = [[0.12, 0], [0.12, 0.068]];
  for (let a = 0.13; a < 0.25; a += 0.024) fins.push([a, 0.068], [a, 0.108], [a + 0.012, 0.108], [a + 0.012, 0.068]);
  fins.push([0.26, 0.068], [0.26, 0]);
  for (const f of [1, -1]) {
    lathe(M, 'y', [0.18, yb, 0.36], turn(f, fins), 16, K.steel);
    lathe(M, 'y', [0.18, yb, 0.36], turn(f, [[0.26, 0], [0.26, 0.112], [0.32, 0.112], [0.335, 0.09], [0.34, 0.075], [0.37, 0.062], [0.38, 0]]), 16, alu);
    lathe(M, 'y', [0.04, yb, 0.43], turn(f, [[0.17, 0], [0.17, 0.035], [0.25, 0.035], [0.25, 0]]), 8, alu);      // carburettor
    v5Rod(M, [0.04, yb + f * 0.18, 0.46], [0.1, yb + f * 0.05, 0.8], 0.016, dark, 5);                              // intake to the tank-top filter
    poly([[0.27, yb + f * 0.3, 0.31], [0.32, yb + f * 0.29, 0.27], [0.335, yb + f * 0.26, 0.21], [0.3, yb + f * 0.23, 0.165], [0.2, yb + f * 0.21, 0.145],
      [-0.25, yb + f * 0.19, 0.15]], 0.024, K.steel, 8);
    v5Rod(M, [-0.05, yb + f * 0.12, 0.21], [-0.05, yb + f * 0.3, 0.21], 0.017, K.tyre, 6);                           // foot rest under the boot
    poly([[0.0, yb + f * 0.25, 0.21], [0.07, yb + f * 0.26, 0.24], [0.1, yb + f * 0.26, 0.26]], 0.01, dark, 4);   // brake pedal (right), gear lever (left)
  }
  poly([[-0.25, yb - 0.19, 0.15], [-0.34, yb - 0.1, 0.15], [-0.4, yb + 0.1, 0.17], [-0.43, yb + 0.2, 0.21]], 0.024, K.steel, 8);
  v5Rod(M, [-0.25, yb + 0.19, 0.15], [-0.43, yb + 0.21, 0.21], 0.024, K.steel, 8);
  lathe(M, 'x', [-1.0, yb + 0.21, 0.24], [[0, 0], [0, 0.03], [0.04, 0.055], [0.53, 0.055], [0.58, 0.035], [0.58, 0]], 14, K.steel);   // silencer, left
  v5Rod(M, [-1.0, yb + 0.21, 0.24], [-1.05, yb + 0.21, 0.23], 0.015, dark, 5);
  v5Rod(M, [-0.12, yb + 0.12, 0.36], [-0.3, yb + 0.15, 0.31], 0.014, dark, 5);                                     // kick-start lever
  // a full teardrop tank, the rubber knee pads in its flanks, the tool box lid flush on top, the air filter under its
  // helmet, the filler cap
  rings(M, [[0.47, 0.05, 0.8, 0.85], [0.42, 0.11, 0.72, 0.885], [0.3, 0.145, 0.65, 0.905], [0.12, 0.155, 0.61, 0.9], [-0.05, 0.135, 0.62, 0.88],
    [-0.15, 0.09, 0.66, 0.85], [-0.2, 0.04, 0.72, 0.8]].map(([x, hw, z0, z1]) => ring(x, yb, hw, z0, z1, round)), hull, true);
  for (const f of [1, -1]) M.box(0.0, 0.14, yb + f * 0.153 - 0.006, yb + f * 0.153 + 0.006, 0.69, 0.79, K.tyre);
  M.box(0.2, 0.38, yb - 0.065, yb + 0.065, 0.895, 0.91, hull); M.box(0.35, 0.37, yb - 0.02, yb + 0.02, 0.905, 0.915, dark);
  lathe(M, 'z', [0.08, yb, 0.865], [[0, 0], [0, 0.08], [0.03, 0.076], [0.055, 0.048], [0.065, 0]], 16, hull);
  lathe(M, 'z', [-0.07, yb, 0.85], [[0, 0], [0, 0.028], [0.025, 0.028], [0.025, 0]], 8, dark);
  // the driver's sprung saddle; the pillion tight over the rear mudguard on the low carrier; panniers; tail lamp; the
  // Einheitsprotzhaken at the rear
  saddle([[-0.04, 0.03, 0.775, 0.8], [-0.14, 0.07, 0.765, 0.795], [-0.25, 0.12, 0.76, 0.8], [-0.36, 0.135, 0.765, 0.815], [-0.41, 0.1, 0.775, 0.815]]);
  v5Rod(M, [-0.04, yb, 0.77], [0.0, yb, 0.66], 0.016, dark, 5);
  saddle([[-0.6, 0.03, 0.79, 0.81], [-0.68, 0.08, 0.785, 0.81], [-0.78, 0.115, 0.785, 0.825], [-0.87, 0.115, 0.79, 0.83], [-0.91, 0.085, 0.795, 0.83]]);
  for (const f of [1, -1]) {
    for (let k = 0; k < 5; k++) v5Rod(M, [-0.36, yb + f * 0.085, 0.765 - k * 0.03], [-0.36, yb + f * 0.085, 0.75 - k * 0.03], 0.024, dark, 8);   // saddle springs
    v5Rod(M, [-0.36, yb + f * 0.085, 0.765], [-0.37, yb + f * 0.085, 0.6], 0.008, dark, 4);
    v5Rod(M, [-0.45, yb + f * 0.1, 0.7], [-1.02, yb + f * 0.1, 0.76], 0.014, dark, 5);                              // carrier
    for (const x of [-0.66, -0.86]) v5Rod(M, [x, yb + f * 0.09, 0.745], [x, yb + f * 0.09, 0.795], 0.016, dark, 6);
    const y0 = yb + f * 0.14, y1 = yb + f * 0.27, lo = Math.min(y0, y1), hi = Math.max(y0, y1);
    M.box(-0.81, -0.47, lo, hi, 0.3, 0.57, hull); M.box(-0.82, -0.46, lo - 0.005, hi + 0.005, 0.57, 0.61, hull);    // pannier and lid
    for (const x of [-0.56, -0.72]) M.box(x - 0.015, x + 0.015, f > 0 ? hi : lo - 0.006, f > 0 ? hi + 0.006 : lo, 0.42, 0.6, dark);   // straps
    v5Rod(M, [-0.64, yb + f * 0.14, 0.55], [-0.64, yb + f * 0.1, 0.72], 0.012, dark, 4);
  }
  M.box(-1.08, -1.02, yb - 0.04, yb + 0.04, 0.55, 0.62, dark);
  M.box(-1.16, -1.06, yb - 0.03, yb + 0.03, 0.4, 0.5, dark); v5Rod(M, [-1.16, yb, 0.43], [-1.21, yb, 0.43], 0.025, dark, 6);
  v5Rod(M, [-1.06, yb, 0.5], [-0.98, yb, 0.755], 0.015, dark, 5);

  // ---- the BW 286/1 sidecar ----
  // the boat: a bullet nose tapering in width and height, straight sides, a full tail under the spare-wheel deck; the
  // deck edge drawn as one continuous bead
  const boat = [[0.86, 0.04, 0.55, 0.6], [0.83, 0.12, 0.5, 0.64], [0.77, 0.2, 0.46, 0.67], [0.68, 0.26, 0.43, 0.695], [0.56, 0.31, 0.41, 0.71], [0.42, 0.34, 0.39, 0.72],
    [0.25, 0.347, 0.38, 0.72], [-0.95, 0.347, 0.38, 0.72], [-1.08, 0.33, 0.4, 0.72], [-1.16, 0.29, 0.44, 0.718], [-1.2, 0.22, 0.5, 0.712]];
  const hullHalf = [[0.5, 0], [0.78, 0.12], [0.93, 0.3], [1, 0.52], [0.99, 0.72], [0.95, 0.9], [0.9, 1]];
  rings(M, boat.map(([x, hw, z0, z1]) => ring(x, yc, hw, z0, z1, hullHalf)), hull, true);
  const edge = boat.map(([x, hw, , z1]) => [x, 0.9 * hw, z1 + 0.004]);
  poly([...edge.map(([x, h, z]) => [x, yc + h, z]), ...[...edge].reverse().map(([x, h, z]) => [x, yc - h, z])], 0.014, hull, 6);
  // cockpit: the dark opening the gunner sits in (his legs hidden in the hull), its padded rim, a thin reclined back rest
  const pit = []; for (const [cx, cy, a0] of [[0.08, yc + 0.19, 0], [-0.34, yc + 0.19, 0.5], [-0.34, yc - 0.19, 1], [0.08, yc - 0.19, 1.5]])
    for (let k = 0; k <= 3; k++) { const t = (a0 + k / 6) * Math.PI; pit.push([cx + 0.08 * Math.cos(t), cy + 0.08 * Math.sin(t)]); }
  M.prismXY(pit, 0.7, 0.724, dark);
  poly([...pit, pit[0]].map(([x, y]) => [x, y, 0.735]), 0.022, K.seat);
  M.hex8([[-0.4, yc - 0.2, 0.72], [-0.37, yc - 0.2, 0.72], [-0.44, yc - 0.2, 0.85], [-0.47, yc - 0.2, 0.85],
    [-0.4, yc + 0.2, 0.72], [-0.37, yc + 0.2, 0.72], [-0.44, yc + 0.2, 0.85], [-0.47, yc + 0.2, 0.85]], K.seat);
  // wheel outboard under its mudguard (a position lamp on top), on a swing arm from the chassis with a leaf spring; the
  // chassis rails under the boat, the nose hoop, and the three struts to the bike
  wheel(XS, YS, R, 1); fender(XS, YS, R, 0.395, 0.17, 0.05, 3.1);
  lathe(M, 'x', [-0.4, YS, 0.72], [[0, 0], [0, 0.035], [0.06, 0.035], [0.06, 0]], 10, dark); lathe(M, 'x', [-0.34, YS, 0.72], [[0, 0], [0, 0.026], [0.008, 0]], 10, K.lamp);
  for (const d of [0.24, -0.24]) v5Rod(M, [0.62, yc + d, 0.34], [-0.98, yc + d, 0.34], 0.03, dark, 8);
  poly([[0.62, yc + 0.24, 0.34], [0.74, yc + 0.12, 0.37], [0.77, yc, 0.38], [0.74, yc - 0.12, 0.37], [0.62, yc - 0.24, 0.34]], 0.03, dark, 8);
  for (const x of [0.3, -0.42, -0.95]) v5Rod(M, [x, yc + 0.24, 0.34], [x, yc - 0.24, 0.34], 0.026, dark, 8);
  M.hex8([[-0.2, yc - 0.27, 0.31], [XS, YS + 0.07, R - 0.03], [XS, YS + 0.07, R + 0.03], [-0.2, yc - 0.27, 0.37],
    [-0.2, yc - 0.21, 0.31], [XS, YS + 0.13, R - 0.03], [XS, YS + 0.13, R + 0.03], [-0.2, yc - 0.21, 0.37]], dark);   // swing arm
  for (let k = 0; k < 3; k++) M.box(-0.95 + k * 0.08, -0.5 - k * 0.08, YS + 0.13, YS + 0.19, 0.3 - k * 0.02, 0.315 - k * 0.02, dark);   // leaf spring
  v5Rod(M, [-0.5, YS + 0.16, 0.3], [XS, YS + 0.1, R], 0.016, dark, 5);
  v5Rod(M, [0.3, yc + 0.24, 0.34], [0.3, yb - 0.085, 0.17], 0.028, dark, 8); v5Rod(M, [-0.42, yc + 0.24, 0.34], [-0.42, yb - 0.085, 0.14], 0.028, dark, 8);
  v5Rod(M, [-0.15, yc + 0.32, 0.66], [-0.22, yb - 0.085, 0.6], 0.024, dark, 8);
  // two MG 34 ammunition cans on each side of the nose, flush with its taper on hanger plates; a box with hinges and a
  // latch upright on the flat outer wall ahead of the mudguard, beside the gunner's knee
  const hwAt = x => { for (let i = 0; i + 1 < boat.length; i++) { const [xa, ha] = boat[i], [xb, hb] = boat[i + 1]; if (x <= xa && x >= xb) return ha + ((hb - ha) * (xa - x)) / (xa - xb); } return 0.347; };
  for (const f of [-1, 1]) for (const x of [0.62, 0.47]) {
    const yaw = -f * Math.atan((hwAt(x - 0.05) - hwAt(x + 0.05)) / 0.1), o = yc + f * (hwAt(x) + 0.05);
    obox([x, o, 0.56], 0.14, 0.09, 0.24, yaw, dark); obox([x, o, 0.685], 0.15, 0.1, 0.012, yaw, dark);          // can and its lid lip
    obox([x, yc + f * (hwAt(x) + 0.006), 0.66], 0.06, 0.012, 0.09, yaw, dark);                                   // hanger
  }
  M.box(0.04, 0.34, yc - 0.347 - 0.1, yc - 0.347, 0.46, 0.7, hull);
  M.box(0.03, 0.35, yc - 0.347 - 0.108, yc - 0.347 + 0.005, 0.7, 0.72, hull);                                    // lid
  for (const x of [0.1, 0.28]) M.box(x - 0.02, x + 0.02, yc - 0.347 - 0.112, yc - 0.347 - 0.1, 0.68, 0.73, dark); // hinges
  M.box(0.17, 0.21, yc - 0.347 - 0.112, yc - 0.347 - 0.1, 0.62, 0.69, dark);                                     // latch
  // MG 34 on the Krad-Lafette: base plate on the nose deck, post and swivel head, cradle; the gun raised over the rim with
  // its butt clear of the gunner's chest: butt, pistol grip (his right hand), receiver and feed cover (his left), the
  // 50-round drum on the left, the perforated jacket ahead of it, muzzle, folded bipod
  M.box(0.44, 0.56, yc - 0.06, yc + 0.06, 0.712, 0.728, dark); v5Rod(M, [0.5, yc, 0.72], [0.5, yc, 0.885], 0.026, dark, 8);
  lathe(M, 'z', [0.5, yc, 0.885], [[0, 0], [0, 0.042], [0.03, 0.042], [0.03, 0]], 10, dark);
  M.box(0.43, 0.57, yc - 0.03, yc + 0.03, 0.915, 0.932, dark);
  const gz = 0.955;
  M.hex8([[0.06, yc - 0.022, 0.89], [0.26, yc - 0.022, 0.935], [0.26, yc - 0.022, 0.972], [0.06, yc - 0.022, 0.97],
    [0.06, yc + 0.022, 0.89], [0.26, yc + 0.022, 0.935], [0.26, yc + 0.022, 0.972], [0.06, yc + 0.022, 0.97]], K.gun);   // butt
  M.hex8([[0.255, yc - 0.013, 0.935], [0.3, yc - 0.013, 0.935], [0.285, yc - 0.013, 0.86], [0.25, yc - 0.013, 0.86],
    [0.255, yc + 0.013, 0.935], [0.3, yc + 0.013, 0.935], [0.285, yc + 0.013, 0.86], [0.25, yc + 0.013, 0.86]], K.gun);  // pistol grip
  M.box(0.26, 0.5, yc - 0.024, yc + 0.024, gz - 0.022, gz + 0.022, K.gun);                                       // receiver
  M.box(0.33, 0.46, yc - 0.03, yc + 0.03, gz + 0.022, gz + 0.034, K.gun);                                       // feed cover
  lathe(M, 'y', [0.4, yc + 0.028, 0.92], [[0, 0], [0, 0.05], [0.065, 0.05], [0.065, 0]], 14, K.gun);              // drum
  barrel(M, [0.5, yc, gz], [[0.45, 0.024], [0.02, 0.016], [0.06, 0.011], [0.05, 0.02]], K.gun, 10);
  for (let k = 0; k < 6; k++) lathe(M, 'x', [0.56 + k * 0.065, yc, gz], [[0, 0], [0, 0.0255], [0.014, 0.0255], [0.014, 0]], 10, dark);   // jacket holes
  for (const d of [0.015, -0.015]) v5Rod(M, [0.9, yc + d, 0.93], [0.62, yc + d, 0.93], 0.006, K.gun, 4);
  // two spare wheels stacked flat on the tail deck, the top one showing rim and spokes, held by the hub bolt and wing nut
  const [sx, sy] = [-0.84, yc];
  for (const z of [0.7725, 0.8675]) lathe(M, 'z', [sx, sy, z], tyre(R, 0.095), 28, K.tyre);
  lathe(M, 'z', [sx, sy, 0.86], [[-0.025, 0.2], [-0.025, 0.237], [0.025, 0.237], [0.025, 0.2], [-0.025, 0.2]], 24, K.wheel);
  lathe(M, 'z', [sx, sy, 0.86], [[-0.05, 0], [-0.05, 0.08], [0.06, 0.08], [0.06, 0]], 14, dark);
  for (let k = 0; k < 16; k++) { const a = (k * 2 * Math.PI) / 16;
    v5Rod(M, [sx + 0.07 * Math.cos(a), sy + 0.07 * Math.sin(a), 0.9], [sx + 0.205 * Math.cos(a + 0.3), sy + 0.205 * Math.sin(a + 0.3), 0.875], 0.009, K.steel, 4); }
  v5Rod(M, [sx, sy, 0.92], [sx, sy, 0.955], 0.014, dark, 6); M.box(sx - 0.045, sx + 0.045, sy - 0.012, sy + 0.012, 0.94, 0.965, dark);
  return M;
}

/** The builders by `builder` id (data/art/models.json). */
// ---- German ----

/** Sturmtiger (38 cm RW 61 auf Sturmmörser Tiger): 6.28 × 3.57 × 2.85 m, 68 t, crew of five, the 380 mm RW 61 rocket
 *  mortar (L/5.4) and an MG 34 (en.wikipedia "Sturmtiger"); built on rebuilt Tiger I chassis. Measured on the user's
 *  4-view blueprint at that length (58.4 px/m: its width comes out 3.56 m, the cupola 2.86 m), checked on the user's second
 *  drawing and two model renders: the drive sprocket high ahead, the idler behind, eight interleaved road-wheel stations a
 *  side under the 0.725 m combat track, its top run resting on the wheels; the Tiger hull with its sponsons over the tracks,
 *  their underside falling to the rear, the side guards, the front and rear mudguards; the casemate from a low front ledge,
 *  its front plate sloped back and sides leaning in, the mortar in its ball mount and collar right of centre, the hull MG
 *  ball, the driver's visor, the cupola, the loading hatches and the rear hatch; the loading crane on the right rear corner;
 *  the engine deck with its four grilles and the Feifel air-cleaner ducts, the two silencers and four air cleaners on the
 *  tail. The aerial is left off. */
function buildSturmtiger(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  const links = M.mat([104, 106, 102], { spec: 0.25, noise: 0.6 });
  // ---- running gear: 0.72 m track round the sprocket, the idler and the road wheels (no return rollers); the top run
  // falls from the sprocket onto the wheels and rests on them. The stations alternate outer and inner wheels, interleaved
  const yc = 1.35, tw = 0.72, rz = 0.52, R = 0.42, st = [1.96, 1.4, 0.88, 0.36, -0.14, -0.65, -1.16, -1.7];
  const sprocket = { x: 2.71, z: 0.77, r: 0.36 }, idler = { x: -2.37, z: 0.57, r: 0.32 }, wheels = st.map(x => ({ x, z: rz, r: R }));
  const pts = cs => cs.flatMap(c => Array.from({ length: 32 }, (_, k) => [c.x + c.r * Math.cos((k * Math.PI) / 16), c.z + c.r * Math.sin((k * Math.PI) / 16)]));
  const topAt = (H, x) => H.reduce((t, p, i) => { const q = H[(i + 1) % H.length];
    return (p[0] - x) * (q[0] - x) > 0 || p[0] === q[0] ? t : Math.max(t, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])); }, -Infinity);
  const run = v5Hull2(pts([sprocket, idler, ...wheels])).flatMap((p, i, H) => { const q = H[(i + 1) % H.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.04);
    return Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); });
  const front = v5Hull2(pts([sprocket, wheels[0]])), rest = v5Hull2(pts([...wheels, idler]));
  const path = run.map(([x, z]) => (z < topAt(run, x) - 1e-6 ? [x, z] : [x, Math.max(topAt(front, x), topAt(rest, x))]));
  for (const f of [1, -1]) {
    const y = f * yc;
    linkTrack(M, null, y, tw, 0.07, 0.15, links, path);
    for (const [k, x] of st.entries()) for (const o of k % 2 ? [0.25, 0.01, -0.23] : [0.13, -0.11]) disc(M, K, x, y + f * o, rz, R, 0.1, f, 8, 0.05);
    disc(M, K, sprocket.x, y, sprocket.z, 0.33, 0.3, f, 10, 0.05);                                                       // sprocket and its 18 teeth a side
    for (let k = 0; k < 18; k++) { const t = (k * 2 * Math.PI) / 18, Q = (r, w, yy) => [sprocket.x + Math.cos(t) * r - Math.sin(t) * w, yy, sprocket.z + Math.sin(t) * r + Math.cos(t) * w];
      for (const yy of [y - 0.17, y + 0.13]) M.hex8([Q(0.31, -0.035, yy), Q(0.39, -0.015, yy), Q(0.39, 0.015, yy), Q(0.31, 0.035, yy), Q(0.31, -0.035, yy + 0.04), Q(0.39, -0.015, yy + 0.04), Q(0.39, 0.015, yy + 0.04), Q(0.31, 0.035, yy + 0.04)], hull); }
    disc(M, K, idler.x, y, idler.z, 0.32, 0.3, f, 0, 0.04);
    for (const [x, z] of [[sprocket.x, sprocket.z], [idler.x, idler.z], ...st.map(x => [x, rz])]) v5Rod(M, [x, f * 0.95, z], [x, y, z], 0.06, dark, 10);   // axles from the hull side
    for (let k = 0; k < 8; k++) { const t = (k * Math.PI) / 4, cx = idler.x + Math.cos(t) * 0.2, cz = idler.z + Math.sin(t) * 0.2;   // its spokes' openings
      M.box(cx - 0.035, cx + 0.035, f > 0 ? y + 0.15 : y - 0.155, f > 0 ? y + 0.155 : y - 0.15, cz - 0.035, cz + 0.035, dark); }
  }
  // ---- hull: between the tracks (±0.95 m, belly 0.45 m) the nose box and the tail plate (x −2.64); the sponsons (±1.6 m)
  // over the tracks, their underside falling from 1.31 m at the front to 1.15 m at the tail, the deck level at 1.80 m and
  // a low ledge ahead of the casemate (1.40 m at the nose up to 1.52 m)
  const gz = x => 1.15 + (x + 2.62) * 0.03;
  loft(M, [[3.06, [[0.95, 0.92], [0.95, 1.42]]], [2.86, [[0.95, 0.55], [0.95, 1.46]]], [2.62, [[0.95, 0.45], [0.95, 1.5]]], [2.5, [[0.95, 0.45], [0.95, 1.8]]],
    [-2.5, [[0.95, 0.45], [0.95, 1.8]]], [-2.64, [[0.95, 0.62], [0.95, 1.8]]]], hull);
  loft(M, [[2.95, [[1.6, gz(2.95)], [1.6, 1.4]]], [2.52, [[1.6, gz(2.52)], [1.6, 1.52]]], [2.5, [[1.6, gz(2.5)], [1.6, 1.8]]], [-2.64, [[1.6, gz(-2.64)], [1.6, 1.8]]]], hull);
  for (const f of [1, -1]) {
    const [a, b] = f > 0 ? [1.6, 1.78] : [-1.6, -1.78], [c, d] = f > 0 ? [1.0, 1.78] : [-1.0, -1.78];
    M.hex8([[2.95, a, gz(2.95) - 0.025], [-2.64, a, gz(-2.64) - 0.025], [-2.64, a, gz(-2.64)], [2.95, a, gz(2.95)],                 // side guard, its outer edge down 4 cm
      [2.95, b, gz(2.95) - 0.065], [-2.64, b, gz(-2.64) - 0.065], [-2.64, b, gz(-2.64) - 0.04], [2.95, b, gz(2.95) - 0.04]], hull);
    for (const x of [1.5, 0.0, -1.4]) M.box(x - 0.02, x + 0.02, f > 0 ? 1.6 : -1.79, f > 0 ? 1.79 : -1.6, gz(x) - 0.07, gz(x) + 0.005, dark);   // its panel joints
    M.hex8([[2.95, c, gz(2.95) - 0.03], [3.2, c, 1.1], [3.2, c, 1.13], [2.95, c, gz(2.95)], [2.95, d, gz(2.95) - 0.07], [3.2, d, 1.06], [3.2, d, 1.09], [2.95, d, gz(2.95) - 0.04]], hull);   // front mudguard
    M.hex8([[-2.62, c, 1.12], [-2.86, c, 0.9], [-2.86, c, 0.93], [-2.62, c, 1.15], [-2.62, d, 1.08], [-2.86, d, 0.88], [-2.86, d, 0.91], [-2.62, d, 1.11]], hull);   // rear mudguard, hanging
    lathe(M, 'x', [3.04, f * 0.62, 1.1], [[0, 0], [0, 0.07], [0.1, 0.07], [0.12, 0.04], [0.12, 0]], 8, dark);          // tow shackles
    lathe(M, 'x', [-2.64, f * 0.62, 0.8], [[0, 0], [0, 0.07], [-0.1, 0.07], [-0.12, 0.04], [-0.12, 0]], 8, dark);
  }
  v5Rod(M, [2.62, 1.22, 1.5], [2.62, 1.22, 1.6], 0.025, dark, 6); lamp(M, K, 2.6, 1.22, 1.66, 0.09);                 // head lamp over the left track
  // ---- casemate: from the ledge (1.52 m, ±1.62 m, the front plate's foot at x 2.52) up the deck (1.80 m) to the roof at
  // 2.72 m (±1.35 m, the front edge at x 1.36), the rear wall at x −1.05
  const xf = z => 2.52 - ((z - 1.52) * 1.16) / 1.2, nx = 0.719, nz = 0.695, fp = (y, z, d) => [xf(z) + nx * d, y, z + nz * d];
  v5Stack(M, [[1.52, plan([[2.52, 1.62], [-1.05, 1.62]])], [1.8, plan([[xf(1.8), 1.62], [-1.05, 1.62]])], [2.72, plan([[1.36, 1.35], [-1.05, 1.35]])]], hull);
  const onFront = (y0, y1, z0, z1, d, m) => M.hex8([fp(y0, z0, 0), fp(y1, z0, 0), fp(y1, z1, 0), fp(y0, z1, 0), fp(y0, z0, d), fp(y1, z0, d), fp(y1, z1, d), fp(y0, z1, d)], m);
  // the RW 61: its armoured collar round a recess in the plate, the ball in it, the sleeve and the barrel to 2.95 m, the
  // muzzle ring with its ring of gas vents round the 0.38 m bore
  const my = -0.34, mz = 2.12, x0 = xf(mz);
  const ring = (d, r) => Array.from({ length: 24 }, (_, k) => { const t = (k * 2 * Math.PI) / 24, u = r * Math.cos(t);
    return [x0 - 0.695 * u + nx * d, my + r * Math.sin(t), mz + 0.719 * u + nz * d]; });                         // a circle in the plate, d proud of it
  rings(M, [[-0.1, 0.62], [0.12, 0.62], [0.2, 0.55], [0.2, 0.5]].map(([d, r]) => ring(d, r)), hull);                    // collar
  rings(M, [ring(0.18, 0.5), ring(0.205, 0.5)], dark);                                                                  // the recess round the ball
  lathe(M, 'x', [1.82, my, mz], Array.from({ length: 9 }, (_, k) => { const t = Math.PI - (k * Math.PI) / 8; return [0.43 * Math.cos(t), 0.43 * Math.sin(t)]; }), 24, K.gun);   // ball
  lathe(M, 'x', [2.15, my, mz], [[0, 0], [0, 0.38], [0.27, 0.3], [0.68, 0.29], [0.68, 0.34], [0.8, 0.34], [0.8, 0.19], [0.45, 0.19], [0.45, 0]], 24, K.gun);   // sleeve, barrel, muzzle ring
  lathe(M, 'x', [2.6, my, mz], [[0, 0], [0, 0.19], [0.005, 0.19], [0.005, 0]], 16, dark);                              // bore
  for (let k = 0; k < 24; k++) { const t = (k * 2 * Math.PI) / 24, vy = my + Math.cos(t) * 0.265, vz = mz + Math.sin(t) * 0.265; M.box(2.945, 2.952, vy - 0.018, vy + 0.018, vz - 0.018, vz + 0.018, dark); }
  // hull MG 34 in its ball, low on the right; the driver's visor block and its guard on the left, a vision port above
  const mg = fp(-1.25, 1.87, 0);
  lathe(M, 'x', [mg[0] - 0.12, -1.25, 1.87], [[0, 0], [0, 0.22], [0.14, 0.21], [0.18, 0.16], [0.18, 0]], 14, hull);
  lathe(M, 'x', [mg[0] - 0.02, -1.25, 1.87], [[0, 0], [0, 0.13], [0.1, 0.11], [0.15, 0.05], [0.16, 0]], 12, dark);
  barrel(M, [mg[0] + 0.12, -1.25, 1.87], [[0.22, 0.02]], K.gun, 8);
  onFront(0.42, 0.72, 1.9, 2.27, 0.07, hull); onFront(0.47, 0.67, 2.06, 2.11, 0.08, dark);                              // driver's visor
  onFront(0.29, 0.72, 1.63, 1.83, 0.05, hull); onFront(0.3, 0.38, 2.38, 2.45, 0.03, dark);
  // ---- roof: the commander's cupola (low, flat), the loading hatches, the vent, the round hatch with its notched ring, the
  // driver's periscope; the round hatch in the rear wall with its hinge and handle
  lathe(M, 'z', [0.8, -0.88, 2.72], [[0, 0], [0, 0.27], [0.08, 0.27], [0.12, 0.23], [0.12, 0]], 18, hull);
  M.box(0.0, 0.76, -0.55, 0.05, 2.72, 2.75, hull); M.box(0.36, 0.4, -0.56, 0.06, 2.72, 2.755, dark);
  lathe(M, 'z', [-0.47, -0.25, 2.72], [[0, 0], [0, 0.13], [0.06, 0.13], [0.09, 0.09], [0.09, 0]], 12, hull);
  lathe(M, 'z', [-0.51, 0.57, 2.72], [[0, 0], [0, 0.27], [0.04, 0.27], [0.04, 0]], 20, hull);
  for (let k = 0; k < 12; k++) { const t = (k * 2 * Math.PI) / 12, cx = -0.51 + Math.cos(t) * 0.25, cy = 0.57 + Math.sin(t) * 0.25; M.box(cx - 0.025, cx + 0.025, cy - 0.025, cy + 0.025, 2.76, 2.78, dark); }
  M.box(1.12, 1.28, 0.46, 0.64, 2.72, 2.8, hull);
  lathe(M, 'x', [-1.05, 0, 2.21], [[0, 0], [0, 0.39], [-0.04, 0.39], [-0.055, 0.35], [-0.055, 0]], 20, hull);
  M.box(-1.12, -1.1, 0.3, 0.44, 2.05, 2.37, dark); M.box(-1.12, -1.1, -0.1, 0.1, 2.0, 2.06, dark);
  // loading crane on the right rear corner: the post on its brackets, the jib forward over the roof with its brace, the
  // hook, the winch and its crank
  const cy = -1.2, cx = -1.12;
  v5Rod(M, [cx, cy, 1.8], [cx, cy, 3.66], 0.06, hull, 8);
  for (const z of [2.0, 2.6]) M.box(cx, -1.04, cy - 0.04, cy + 0.04, z - 0.04, z + 0.04, dark);
  v5Rod(M, [cx, cy, 3.62], [0.05, cy, 3.45], 0.04, hull, 6); v5Rod(M, [cx, cy, 3.2], [-0.4, cy, 3.56], 0.03, hull, 6);
  v5Rod(M, [0.05, cy, 3.45], [0.05, cy, 3.2], 0.012, dark, 5); M.box(0.0, 0.1, cy - 0.04, cy + 0.04, 3.14, 3.2, dark);
  M.box(cx - 0.1, cx + 0.06, cy - 0.16, cy - 0.04, 2.45, 2.65, dark); v5Rod(M, [cx - 0.02, cy - 0.16, 2.55], [cx - 0.02, cy - 0.3, 2.55], 0.015, dark, 5);
  v5Rod(M, [cx - 0.02, cy - 0.3, 2.55], [cx - 0.02, cy - 0.3, 2.4], 0.015, dark, 5);
  // ---- engine deck: four louvred grilles over the radiators, the engine plate and its round cap between them, the
  // Feifel ducts in a V from the air cleaners at the tail to the engine intake
  for (const f of [1, -1]) for (const [g0, g1] of [[-1.83, -1.22], [-2.6, -2.3]]) {
    M.box(g0, g1, f > 0 ? 0.75 : -1.55, f > 0 ? 1.55 : -0.75, 1.8, 1.815, dark);
    const n = Math.round((g1 - g0) / 0.1);
    for (let k = 0; k <= n; k++) { const x = g0 + 0.03 + (k * (g1 - g0 - 0.06)) / n; M.box(x - 0.015, x + 0.015, f > 0 ? 0.76 : -1.54, f > 0 ? 1.54 : -0.76, 1.815, 1.83, hull); }
  }
  M.box(-2.4, -1.3, -0.45, 0.45, 1.8, 1.84, hull); lathe(M, 'z', [-1.9, 0, 1.84], [[0, 0], [0, 0.26], [0.04, 0.26], [0.06, 0.2], [0.06, 0]], 16, hull);
  for (const f of [1, -1]) { v5Rod(M, [-2.78, f * 1.1, 1.92], [-1.62, f * 0.34, 1.89], 0.07, hull, 8); M.box(-1.7, -1.5, f * 0.34 - 0.1, f * 0.34 + 0.1, 1.8, 1.92, hull); }
  // ---- tail: the two silencers on their shelf, bolted lids; two Feifel air cleaners at each upper corner
  M.box(-2.9, -2.64, -0.75, 0.75, 0.7, 0.75, hull);
  for (const f of [1, -1]) {
    lathe(M, 'z', [-2.88, f * 0.42, 0.75], [[0, 0], [0, 0.22], [1.04, 0.22], [1.06, 0.19], [1.06, 0]], 16, hull);
    for (let k = 0; k < 6; k++) { const t = (k * Math.PI) / 3, bx = -2.88 + Math.cos(t) * 0.16, by = f * 0.42 + Math.sin(t) * 0.16; M.box(bx - 0.015, bx + 0.015, by - 0.015, by + 0.015, 1.81, 1.83, dark); }
    for (const z of [1.0, 1.55]) lathe(M, 'z', [-2.88, f * 0.42, z], [[0, 0], [0, 0.23], [0.04, 0.23], [0.04, 0]], 16, dark);
    for (const y of [1.08, 1.42]) lathe(M, 'z', [-2.82, f * y, 1.32], [[0, 0], [0, 0.17], [0.22, 0.17], [0.3, 0.12], [0.38, 0.17], [0.6, 0.17], [0.63, 0.12], [0.63, 0]], 14, dark);
  }
  return M;
}

/** Flakpanzer IV (2 cm Flakvierling 38) Wirbelwind: 5.92 × 2.90 × 2.76 m on the Panzer IV chassis. Eight road wheels a
 *  side on four bogies (trapezoid housings, arched leaf springs, arms), four return rollers on tapered brackets, the
 *  sprocket ahead and the spoked double idler behind; the track wraps the sprocket's pitch circle and its top run stays
 *  under the guards. The hull between the tracks: the lower nose plate, the nose, the glacis with its spare track links,
 *  the bow with the two brake hatches and the ventilator, the tow lugs; the rear plates with the silencer, its outlet,
 *  the auxiliary silencer and the tow coupling. The superstructure over the tracks, its front plate leaning back and
 *  angled in at the corners: the driver's visor block, the Kugelblende ball MG, the crew hatches and the roof vent;
 *  the guards with their rolled edges and sloped mudguards, the stowage bins with sloped lids along the engine bay, the
 *  spare road wheels and a box on the left, tools on the right, the head and convoy lamps; the engine deck hatches with
 *  louvres. The open nine-sided turret: walls leaning out to a waist and in to the rim, a slot in each front facet for
 *  the guns; inside, the pedestal, the cradle and the four guns in two stacked pairs (receivers, side magazines,
 *  barrels, flash hiders), the gunner's seat and sight, the loaders' seats and the ammunition racks. Measured on the
 *  user's reference render (side, top, front views and part metrics) at the published length, then scaled to the
 *  published width and height; the shapes checked on the user's Wirbelwind drawing and model photo. */
function buildWirbelwind(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark, G = 1.21;   // G: guard top
  // ---- running gear: 0.48 m road wheels in bogie pairs, the 0.83 m sprocket ahead (track on its 0.72 m pitch circle),
  // the 0.65 m idler behind
  const road = [1.878, 1.37, 0.866, 0.358, -0.147, -0.655, -1.159, -1.667], rz = 0.301, R = 0.242, yc = 1.2;
  const sprocket = { x: 2.419, z: 0.748, r: 0.416 }, idler = { x: -2.359, z: 0.576, r: 0.326 };
  const rollers = [[1.466, 0.969], [0.567, 0.969], [-0.461, 0.969], [-1.477, 0.918]].map(([x, z]) => ({ x, z, r: 0.1325 }));
  tracks(M, K, { yc, w: 0.38, thick: 0.06, pitch: 0.13, road, R, rz, rw: 0.22, sprocket,
    run: [{ ...sprocket, r: 0.36 }, idler, ...rollers, ...road.map(x => ({ x, z: rz, r: R }))] });
  for (const f of [1, -1]) {
    // idler: two spoked rims on a hub
    lathe(M, 'y', [idler.x, f * yc, idler.z], [[-0.14, 0], [-0.14, 0.09], [0.14, 0.09], [0.14, 0]], 12, K.wheel);
    for (const s of [-1, 1]) {
      const a = f * yc + s * 0.045, b = f * yc + s * 0.12, [y0, y1] = [a, b].sort((p, q) => p - q);
      lathe(M, 'y', [idler.x, 0, idler.z], [[y0, 0.27], [y0, idler.r], [y1, idler.r], [y1, 0.27], [y0, 0.27]], 22, K.wheel);
      for (let k = 0; k < 8; k++) { const t = (k * Math.PI) / 4, c = Math.cos(t), sn = Math.sin(t), y = (y0 + y1) / 2;
        v5Rod(M, [idler.x + c * 0.08, y, idler.z + sn * 0.08], [idler.x + c * 0.28, y, idler.z + sn * 0.28], 0.022, K.wheel, 5); }
    }
    for (const { x, z, r } of rollers) {
      lathe(M, 'y', [x, f * yc, z], [[-0.09 * f, 0], [-0.09 * f, r * 0.9], [-0.07 * f, r], [0.07 * f, r], [0.09 * f, r * 0.9], [0.09 * f, 0]], 14, K.wheel);
      const [y0, y1] = [f * 0.93, f * 1.1];                                                                     // its bracket, tapering out
      M.hex8([[x - 0.09, y0, z - 0.08], [x + 0.09, y0, z - 0.08], [x + 0.09, y0, z + 0.07], [x - 0.09, y0, z + 0.07],
        [x - 0.04, y1, z - 0.03], [x + 0.04, y1, z - 0.03], [x + 0.04, y1, z + 0.03], [x - 0.04, y1, z + 0.03]], dark);
    }
    for (let b = 0; b < 4; b++) {                                                                               // bogies
      const xa = road[2 * b], xb = road[2 * b + 1], c = (xa + xb) / 2, [ya, yb] = onSide(f, 0.93, 1.08), [sa, sb] = onSide(f, 1.1, 1.24);
      M.hex8([[c - 0.12, ya, 0.38], [c + 0.12, ya, 0.38], [c + 0.21, ya, 0.72], [c - 0.21, ya, 0.72],             // housing, a trapezoid casting
        [c - 0.09, yb, 0.4], [c + 0.09, yb, 0.4], [c + 0.16, yb, 0.68], [c - 0.16, yb, 0.68]], hull);
      const arc = [-0.3, -0.15, 0, 0.15, 0.3].map(d => [c + d, 0.6 + 0.1 * (1 - (d / 0.3) ** 2)]);              // the leaf spring, arched
      for (let i = 0; i < 4; i++) slab(M, arc[i], arc[i + 1], sa, sb, [0, 1], 0.05, dark);
      for (const x of [xa, xb]) {
        v5Rod(M, [c, f * 1.02, 0.5], [x, f * 1.05, rz], 0.04, hull, 6);                                          // the wheel arm
        frustum(M, (c + x) / 2 - 0.05, (c + x) / 2 + 0.05, sa, sb, 0.72, 0.78, 0.015, 0.02, dark);             // bump stop
      }
    }
  }
  // ---- hull between the tracks: belly, the lower nose plate, the nose, the glacis, the bow, the rear plates
  extrudeXZ(M, [[2.78, 0.86], [2.78, 1.06], [2.35, 1.31], [-2.48, 1.31], [-2.48, 0.75], [-2.2, 0.5], [2.45, 0.5]], -0.93, 0.93, hull);
  const gd = [0.43 / 0.497, -0.25 / 0.497], go = [0.25 / 0.497, 0.43 / 0.497];                                  // the glacis' slope and normal
  for (const f of [1, -1]) {
    const [y0, y1] = onSide(f, 0.05, 0.43);
    for (let k = 0; k < 3; k++) {                                                                                // spare links on the glacis
      const s = 0.05 + 0.14 * k, a = [2.35 + gd[0] * s, 1.31 + gd[1] * s], b = [a[0] + gd[0] * 0.11, a[1] + gd[1] * 0.11];
      slab(M, a, b, y0, y1, go, 0.035, K.trk);
      const m0 = [(a[0] + b[0]) / 2 - gd[0] * 0.015 + go[0] * 0.035, (a[1] + b[1]) / 2 - gd[1] * 0.015 + go[1] * 0.035];
      slab(M, m0, [m0[0] + gd[0] * 0.03, m0[1] + gd[1] * 0.03], y0 + 0.06, y1 - 0.06, go, 0.025, K.trk);
    }
    for (const z of [0.87, 0.97]) { slab(M, [2.78, z], [2.78, z + 0.09], y0, y1, [1, 0], 0.035, K.trk); }           // and on the nose
    const [la, lb] = onSide(f, 0.68, 0.77);                                                                           // tow lug with its pin
    M.prismXZ([[2.7, 0.86], [2.9, 0.9], [2.92, 0.97], [2.9, 1.03], [2.7, 1.06]], la, lb, hull);
    lathe(M, 'y', [2.86, f * 0.725, 0.965], [[-0.07, 0], [-0.07, 0.025], [0.07, 0.025], [0.07, 0]], 8, dark);
    const [ha, hb] = onSide(f, 0.12, 0.68);                                                                           // brake hatch on the bow
    frustum(M, 1.92, 2.3, ha, hb, 1.31, 1.345, 0.03, 0.03, hull);
    for (const y of [ha + 0.08, hb - 0.08]) v5Rod(M, [1.9, y, 1.32], [1.97, y, 1.35], 0.015, dark, 5);
  }
  v5Rod(M, [2.83, -0.45, 1.06], [2.83, 0.45, 1.06], 0.015, dark, 6);                                            // the links' rack bar
  lathe(M, 'z', [2.11, 0.4, 1.345], [[0, 0], [0, 0.09], [0.03, 0.09], [0.07, 0.06], [0.08, 0]], 12, hull);      // brake ventilator
  // tail: the silencer with its outlet, the auxiliary silencer, the tow coupling
  lathe(M, 'y', [-2.61, -0.2, 1.05], [[-0.52, 0], [-0.52, 0.1], [-0.5, 0.13], [0.5, 0.13], [0.52, 0.1], [0.52, 0]], 16, dark);
  v5Rod(M, [-2.61, 0.22, 1.1], [-2.66, 0.22, 1.29], 0.04, dark, 8);
  lathe(M, 'y', [-2.58, 0.55, 0.92], [[-0.15, 0], [-0.15, 0.08], [0.15, 0.08], [0.15, 0]], 12, dark);
  v5Rod(M, [-2.48, 0.55, 1.0], [-2.58, 0.55, 0.96], 0.03, dark, 6);
  lathe(M, 'x', [-2.48, 0, 0.72], [[0, 0], [0, 0.09], [-0.05, 0.07], [-0.14, 0.05], [-0.14, 0]], 10, dark);
  // ---- superstructure over the tracks: the front plate leaning back 10°, angled in at the corners
  v5Stack(M, [[G, plan([[1.81, 0.93], [1.0, 1.15], [-2.42, 1.15]])], [1.71, plan([[1.73, 0.93], [0.98, 1.15], [-2.42, 1.15]])]], hull);
  for (const f of [1, -1]) {
    const [y0, y1] = onSide(f, 0.93, 1.43), [ya, yb] = onSide(f, 1.15, 1.4), t = 0.025;
    for (const [a, b] of [[[-2.97, 1.0], [-2.6, G]], [[-2.6, G], [2.6, G]], [[2.6, G], [2.95, 0.96]]]) {
      M.hex8([[a[0], y0, a[1] - t], [b[0], y0, b[1] - t], [b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1] - t], [b[0], y1, b[1] - t], [b[0], y1, b[1]], [a[0], y1, a[1]]], hull);
      v5Rod(M, [a[0] + 0.02, f * 1.415, a[1] - 0.012], [b[0] - 0.02, f * 1.415, b[1] - 0.012], 0.016, hull, 6);                // rolled edge
    }
    // stowage bin along the engine bay, its lid sloping out (the render's dark band is its face)
    const zi = 1.62, zo = 1.5, yi = f * 1.15, yo = f * 1.4;
    M.hex8([[-2.4, yi, G], [-0.95, yi, G], [-0.95, yo, G], [-2.4, yo, G], [-2.4, yi, zi], [-0.95, yi, zi], [-0.95, yo, zo], [-2.4, yo, zo]], hull);
    slab(M, [-2.38, zo - 0.04], [-0.97, zo - 0.04], f > 0 ? yo : yo - 0.012, f > 0 ? yo + 0.012 : yo, [0, 1], 0.03, dark);   // lid seam
    for (const x of [-2.1, -1.7, -1.3]) frustum(M, x - 0.05, x + 0.05, ...onSide(f, 1.4, 1.415), 1.42, 1.46, 0, 0, dark);  // latches
  }
  // left side: the two spare road wheels on their bracket, a box ahead of them
  for (const x of [0.52, 0.02]) v5RoadWheel(M, x, 1.27, 1.46, 0.235, 0.22, 1, K.tyre, K.wheel, dark);
  frustum(M, 0.255, 0.285, 1.15, 1.37, G, 1.7, 0, 0.03, dark);
  frustum(M, 0.76, 0.97, 1.15, 1.37, G, 1.5, 0.01, 0.02, hull); slab(M, [0.76, 1.44], [0.97, 1.44], 1.37, 1.38, [0, 1], 0.012, dark);
  // right guard: the jack, the crowbar and the shovel
  lathe(M, 'x', [1.65, -1.3, G + 0.07], [[0, 0], [0, 0.07], [0.35, 0.07], [0.35, 0.05], [0.42, 0.05], [0.42, 0]], 10, dark);
  v5Rod(M, [0.4, -1.36, G + 0.03], [1.5, -1.36, G + 0.03], 0.02, dark, 6);
  v5Rod(M, [-0.7, -1.27, G + 0.03], [0.3, -1.27, G + 0.03], 0.018, K.wood, 6); frustum(M, 0.3, 0.55, -1.38, -1.16, G, G + 0.03, 0.02, 0.02, dark);
  // front plate: the driver's visor block (left), the Kugelblende ball MG (right); lamps on the left guard
  M.hex8([[1.765, 0.16, 1.33], [1.765, 0.56, 1.33], [1.765, 0.56, 1.61], [1.765, 0.16, 1.61],
    [1.86, 0.2, 1.37], [1.86, 0.52, 1.37], [1.86, 0.52, 1.57], [1.86, 0.2, 1.57]], hull);
  M.box(1.86, 1.865, 0.24, 0.48, 1.46, 1.49, K.black);
  for (const y of [0.28, 0.44]) lathe(M, 'x', [1.756, y, 1.655], [[0, 0], [0, 0.022], [0.01, 0.022], [0.01, 0]], 8, K.black);
  lathe(M, 'x', [1.76, -0.58, 1.45], [[0, 0], [0, 0.15], [0.04, 0.15], [0.05, 0.12], [0.09, 0.11], [0.13, 0.08], [0.15, 0.04], [0.155, 0]], 16, hull);
  barrel(M, [1.9, -0.58, 1.45], [[0.08, 0.024], [0.12, 0.013]], K.gun, 8);
  lamp(M, K, 2.13, 1.2, 1.56, 0.08); v5Rod(M, [2.12, 1.2, G], [2.12, 1.2, 1.49], 0.018, dark, 6);                // head lamp
  frustum(M, 2.38, 2.5, 1.0, 1.12, G, G + 0.1, 0.01, 0.015, dark);                                             // convoy lamp
  // roof: the crew hatches (hinged at the outer edge), the vent between them
  for (const f of [1, -1]) {
    const [y0, y1] = onSide(f, 0.32, 0.82);
    frustum(M, 1.1, 1.55, y0, y1, 1.71, 1.765, 0.04, 0.04, hull);
    v5Rod(M, [1.12, f * 0.83, 1.73], [1.53, f * 0.83, 1.73], 0.02, dark, 6);
    v5Rod(M, [1.25, f * 0.45, 1.77], [1.4, f * 0.45, 1.77], 0.01, dark, 4);
  }
  lathe(M, 'z', [1.35, 0, 1.71], [[0, 0], [0, 0.11], [0.03, 0.11], [0.07, 0.07], [0.08, 0]], 12, hull);
  // engine deck: the access hatches with their louvres, hinges and handles; the aerial on its base
  for (const [x0, x1, y0, y1, n] of [[-2.32, -1.25, 0.06, 0.93, 4], [-2.32, -1.25, -0.25, 0.03, 0], [-2.32, -1.07, -0.92, -0.28, 4]]) {
    frustum(M, x0, x1, y0, y1, 1.71, 1.75, 0.03, 0.03, hull);
    for (let k = 0; k < n; k++) { const x = x0 + 0.15 + ((x1 - x0 - 0.3) * k) / (n - 1);
      frustum(M, x - 0.05, x + 0.05, y0 + 0.12, y1 - 0.12, 1.75, 1.77, 0.03, 0, dark); }
    v5Rod(M, [x1 - 0.02, y0 + 0.1, 1.76], [x1 - 0.02, y1 - 0.1, 1.76], 0.015, dark, 5);
  }
  lathe(M, 'z', [-2.3, 1.0, 1.71], [[0, 0], [0, 0.05], [0.06, 0.04], [0.06, 0]], 8, dark);
  v5Rod(M, [-2.3, 1.0, 1.77], [-2.3, 1.0, 1.97], 0.01, dark, 5);
  lathe(M, 'z', [-0.3, 0, 1.71], [[0, 0], [0, 1.0], [0.09, 0.98], [0.09, 0]], 32, dark);                        // turret ring
  // ---- turret (grp 1): nine-sided, open; the waist ring, the base and rim rings, 3 cm walls
  M.grp = 1;
  const ring = h => plan(h).slice(0, -1);
  const base = ring([[0.85, 0], [0.68, 0.66], [0.15, 1.045], [-0.3, 1.045], [-1.37, 0.42]]);
  const waist = ring([[1.05, 0], [0.84, 0.8], [0.17, 1.245], [-0.33, 1.245], [-1.59, 0.51]]);
  const rim = ring([[0.8, 0], [0.62, 0.62], [0.12, 1.0], [-0.3, 1.0], [-1.5, 0.45]]);
  tub(M, base, waist, 1.8, 2.27, 0.03, hull); tub(M, waist, rim, 2.27, 2.84, 0.03, hull);
  M.prismXY(base, 1.78, 1.82, dark);                                                                             // floor
  for (const f of [1, -1]) {                                                                                     // the gun slots, front facets
    const y = f * 0.345, s = (y0, y1) => [y0, y1].sort((a, b) => a - b), [ya, yb] = s(y - 0.035, y + 0.035);
    const strip = (xa, za, xb, zb) => M.hex8([[xa - 0.025, ya, za], [xa + 0.025, ya, za], [xb + 0.025, ya, zb], [xb - 0.025, ya, zb],
      [xa - 0.025, yb, za], [xa + 0.025, yb, za], [xb + 0.025, yb, zb], [xb - 0.025, yb, zb]], K.black);
    strip(0.832, 1.98, 0.96, 2.27); strip(0.96, 2.27, 0.7, 2.84);
  }
  // the mount: pedestal, cradle drum and cheeks, four guns in two stacked pairs
  lathe(M, 'z', [-0.05, 0, 1.82], [[0, 0], [0, 0.32], [0.06, 0.3], [0.06, 0.2], [0.18, 0.18], [0.18, 0]], 18, K.gun);
  lathe(M, 'y', [-0.05, 0, 2.2], [[-0.27, 0], [-0.27, 0.28], [0.27, 0.28], [0.27, 0]], 20, hull);
  for (const f of [1, -1]) {
    M.prismXZ([[-0.5, 2.05], [-0.3, 1.98], [0.3, 1.98], [0.42, 2.12], [0.4, 2.44], [-0.45, 2.44]], f > 0 ? 0.27 : -0.295, f > 0 ? 0.295 : -0.27, hull);   // cradle cheek
    for (const z of [2.06, 2.36]) {
      const y = f * 0.345;
      M.box(-0.75, 0.45, y - 0.05, y + 0.05, z - 0.06, z + 0.06, K.gun);                                         // receiver
      M.box(-0.3, 0.05, f > 0 ? y + 0.05 : y - 0.13, f > 0 ? y + 0.13 : y - 0.05, z - 0.05, z + 0.07, dark);      // magazine
      barrel(M, [0.45, y, z], [[0.12, 0.045], [1.05, 0.03], [0.17, 0.042]], K.gun, 10);                          // barrel, flash hider
    }
    frustum(M, -0.6, -0.2, f > 0 ? 0.62 : -0.8, f > 0 ? 0.8 : -0.62, 1.82, 2.08, 0.02, 0.03, dark);              // ammunition rack
    lathe(M, 'z', [-0.05, f * 0.95, 1.95], [[0, 0], [0, 0.15], [0.04, 0.15], [0.04, 0]], 10, K.seat);           // loader's seat
    M.box(-0.08, -0.02, f * 0.95 - 0.03, f * 0.95 + 0.03, 1.82, 1.95, dark);
  }
  M.box(-1.15, -0.85, -0.18, 0.18, 1.98, 2.04, K.seat); M.box(-1.18, -1.13, -0.18, 0.18, 2.04, 2.3, K.seat);       // gunner's seat
  M.box(-1.0, -0.9, -0.05, 0.05, 1.82, 1.98, dark);
  M.box(-0.85, -0.75, 0.2, 0.3, 1.82, 2.45, dark); M.box(-0.9, -0.66, 0.17, 0.33, 2.45, 2.56, dark);              // sight column and head
  v5Rod(M, [-0.78, 0.25, 2.56], [-0.75, 0.25, 2.85], 0.012, dark, 5); v5Rod(M, [-0.75, 0.25, 2.85], [-0.42, 0.25, 2.82], 0.012, dark, 5);   // reflex sight frame
  M.grp = 0;
  return stretch(M, 1, 1.0123, 0.9627);
}

/** VVSS running gear (US light tanks: M3 / M5 family): two vertical-volute bogies a side (a bracket tapering up from the hull
 *  side at ±hw, the volute spring, its seat, two tapered arms) each with two road wheels `half` m either side of its centre
 *  c in bog, the sprocket ahead (track on its pitch circle `run`), return rollers [x, z] on tapered brackets, the spoked
 *  trailing idler on the ground behind on its arm from a bracket at x = arm. */
function vvss(M, K, { yc, w, hw, R, rz, bog, half, sprocket, run, idler, arm, rollers, thick = 0.05 }) {
  const hull = K.hull, dark = K.dark, road = bog.flatMap(c => [c + half, c - half]);
  tracks(M, K, { yc, w, thick, pitch: 0.12, road, R, rz, rw: 0.13, sprocket,
    run: [{ ...sprocket, r: run }, idler, ...rollers.map(([x, z]) => ({ x, z, r: 0.065 })), ...road.map(x => ({ x, z: rz, r: R }))] });
  for (const f of [1, -1]) {
    const [i0, i1] = [f * yc - 0.068, f * yc + 0.068].sort((p, q) => p - q);                                   // idler: rim, hub, eight spokes
    const ri = idler.r - 0.064;
    lathe(M, 'y', [idler.x, 0, idler.z], [[i0, ri], [i0, idler.r], [i1, idler.r], [i1, ri], [i0, ri]], 24, K.wheel);
    lathe(M, 'y', [idler.x, f * yc, idler.z], [[-0.09, 0], [-0.09, 0.08], [0.09, 0.08], [0.09, 0]], 10, K.wheel);
    for (let k = 0; k < 8; k++) { const t = (k * Math.PI) / 4, c = Math.cos(t), sn = Math.sin(t);
      v5Rod(M, [idler.x + c * 0.08, f * yc, idler.z + sn * 0.08], [idler.x + c * ri, f * yc, idler.z + sn * ri], 0.025, K.wheel, 5); }
    const [h0, h1] = onSide(f, hw, hw + 0.09);                                                                      // its bracket and arm
    M.hex8([[arm - 0.16, h0, 0.34], [arm + 0.16, h0, 0.34], [arm + 0.12, h0, 0.76], [arm - 0.12, h0, 0.76], [arm - 0.14, h1, 0.38], [arm + 0.14, h1, 0.38], [arm + 0.1, h1, 0.72], [arm - 0.1, h1, 0.72]], hull);
    v5Rod(M, [arm, f * (hw + 0.07), 0.5], [idler.x, f * (hw + 0.07), idler.z], 0.05, hull, 8);
    for (const [x, z] of rollers) {                                                                             // return rollers on tapered brackets
      lathe(M, 'y', [x, f * yc, z], [[-0.05 * f, 0], [-0.05 * f, 0.1], [-0.035 * f, 0.11], [0.035 * f, 0.11], [0.05 * f, 0.1], [0.05 * f, 0]], 14, K.wheel);
      const [y0, y1] = [f * hw, f * (yc - 0.05)];
      M.hex8([[x - 0.1, y0, z - 0.1], [x + 0.1, y0, z - 0.1], [x + 0.1, y0, z + 0.06], [x - 0.1, y0, z + 0.06],
        [x - 0.04, y1, z - 0.03], [x + 0.04, y1, z - 0.03], [x + 0.04, y1, z + 0.03], [x - 0.04, y1, z + 0.03]], hull);
    }
    for (const c of bog) {                                                                                      // VVSS bogies
      const [b0, b1] = onSide(f, hw, hw + 0.11);
      M.hex8([[c - 0.13, b0, 0.34], [c + 0.13, b0, 0.34], [c + 0.08, b0, 0.86], [c - 0.08, b0, 0.86],             // bracket, tapering up
        [c - 0.11, b1, 0.36], [c + 0.11, b1, 0.36], [c + 0.06, b1, 0.8], [c - 0.06, b1, 0.8]], hull);
      lathe(M, 'z', [c, f * (yc - 0.02), 0.44], [[0, 0], [0, 0.08], [0.03, 0.08], [0.04, 0.065], [0.07, 0.075], [0.08, 0.06], [0.11, 0.07], [0.12, 0.055], [0.15, 0.065], [0.17, 0.08], [0.2, 0.08], [0.2, 0]], 12, dark);   // volute spring
      frustum(M, c - 0.09, c + 0.09, ...onSide(f, yc - 0.1, yc + 0.06), 0.64, 0.7, 0.02, 0.01, hull);             // spring seat
      for (const s of [1, -1]) {                                                                               // the wheel arms, tapered
        const px = c + s * 0.07, hx = c + s * half, [a0, a1] = onSide(f, yc - 0.12, yc - 0.06);
        M.hex8([[px - 0.06, a0, 0.38], [px + 0.06, a0, 0.38], [px + 0.06, a0, 0.5], [px - 0.06, a0, 0.5],
          [hx - 0.04, a1, rz - 0.035], [hx + 0.04, a1, rz - 0.035], [hx + 0.04, a1, rz + 0.035], [hx - 0.04, a1, rz + 0.035]], hull);
      }
    }
  }
}

// ---- American ----

/** M3 light tank (Stuart I in British service), early production: 4.53 × 2.24 m, 2.64 m over the AA MG mount (AFV
 *  Database, M3 Stuart; dday-overlord.com, M3 Stuart light tank: 4.53 m long). VVSS running gear (two bogies a side, three
 *  return rollers, the sprocket ahead, the trailing idler on the ground behind). The riveted hull: the lower hull with the
 *  final-drive nose, the near-flat glacis with the bow MG housing, the superstructure over the tracks (its corners cut at
 *  the front, the driver's sloped front plate with two visors, the roof ventilators), the engine deck behind it with the
 *  sloped rear plate; the desert sand shields one plate a side from the nose to the idler, the fender tops, the head
 *  lamps on their guards, the stowage boxes and air cleaners at the rear, the aerial. The riveted
 *  turret, eight-sided with the roof sloping to its front plate; the hexagonal cupola, the rounded mantlet, the 37 mm gun
 *  and the coaxial .30; the AA .30 on its pintle at the rear left, lowered. Measured on the user's reference render
 *  (side, top, front, rear views and part metrics, 4.54 × 2.26 m); the render's AA MG is raised to 3.12 m, so it is
 *  lowered here to the published height. */
function buildM3Stuart(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  const rivet = (ax, x, y, z, d) => lathe(M, ax, [x, y, z], [[0, 0], [0, 0.013], [0.009 * d, 0.01], [0.009 * d, 0]], 5, dark);
  // ---- running gear: 0.51 m road wheels in two VVSS bogies, the 0.70 m sprocket ahead, the 0.78 m trailing idler behind
  vvss(M, K, { yc: 0.92, w: 0.34, hw: 0.72, R: 0.257, rz: 0.32, thick: 0.06, bog: [1.043, -0.246], half: 0.353, sprocket: { x: 1.83, z: 0.66, r: 0.35 }, run: 0.31,
    idler: { x: -1.53, z: 0.45, r: 0.39 }, arm: -1.0, rollers: [[0.83, 0.96], [-0.045, 0.96], [-0.744, 0.89]] });
  // ---- lower hull between the tracks: the final-drive nose, the near-flat glacis, the rear plate behind the idler; tow eyes
  M.prismXZ([[1.95, 0.3], [2.07, 0.42], [2.11, 0.6], [2.11, 1.0], [2.0, 1.12], [0.86, 1.25], [-2.22, 1.14], [-2.1, 0.5], [-1.95, 0.3]], -0.72, 0.72, hull);
  lathe(M, 'y', [2.0, 0, 0.62], [[-0.7, 0], [-0.7, 0.2], [-0.68, 0.22], [0.68, 0.22], [0.7, 0.2], [0.7, 0]], 18, hull);   // final-drive housing
  frustum(M, 2.11, 2.13, -0.62, 0.62, 0.78, 0.82, 0, 0, dark);
  for (const f of [1, -1]) {
    for (const x of [2.11, -2.12]) { const d = x > 0 ? 1 : -1; lathe(M, 'x', [x, f * 0.45, 0.55], [[0, 0], [0, 0.05], [0.04 * d, 0.04], [0.04 * d, 0]], 8, dark);
      v5Rod(M, [x + 0.04 * d, f * 0.45 - 0.035, 0.56], [x + 0.09 * d, f * 0.45 - 0.035, 0.47], 0.012, dark, 5); v5Rod(M, [x + 0.04 * d, f * 0.45 + 0.035, 0.56], [x + 0.09 * d, f * 0.45 + 0.035, 0.47], 0.012, dark, 5); }
    for (let x = 2.0; x > 0.9; x -= 0.14) rivet('z', x, f * 0.66, 1.12 + (2.0 - x) * 0.114, 1);   // glacis bolt rows
  }
  // the bow MG in its housing on the glacis, the siren
  lathe(M, 'x', [0.86, -0.43, 1.33], [[0, 0], [0, 0.11], [0.1, 0.1], [0.24, 0.06], [0.26, 0.05], [0.26, 0]], 14, hull);
  barrel(M, [1.12, -0.43, 1.33], [[0.1, 0.03], [0.32, 0.016]], K.gun, 8);
  lathe(M, 'x', [1.44, -0.61, 1.16], [[0, 0], [0, 0.06], [0.06, 0.06], [0.08, 0.04], [0.08, 0]], 10, dark);
  // ---- superstructure over the tracks: front corners cut back, the driver's front plate sloping; visors, roof ventilators
  const SF = [[0.88, 0.72], [0.66, 1.1], [-1.05, 1.1]], ST = [[0.68, 0.72], [0.53, 1.1], [-1.05, 1.1]];
  v5Stack(M, [[1.14, plan(SF)], [1.67, plan(ST)]], hull);
  const fz = x => 1.14 + ((0.88 - x) / 0.2) * 0.53;                                                                   // the front plate's height at x
  for (const y of [-0.35, 0.35]) { slab(M, [0.81, fz(0.81)], [0.75, fz(0.75)], y - 0.15, y + 0.15, [0.94, 0.35], 0.03, hull);
    slab(M, [0.8, fz(0.8) + 0.04], [0.77, fz(0.77) - 0.04], y - 0.1, y + 0.1, [0.94, 0.35], 0.04, K.black); }
  for (const f of [1, -1]) {
    lathe(M, 'z', [-0.82, f * 0.75, 1.67], [[0, 0], [0, 0.13], [0.04, 0.12], [0.08, 0.08], [0.1, 0], ], 12, hull);    // ventilator domes
    for (let x = 0.5; x > -1.05; x -= 0.12) for (const z of [1.21, 1.61]) rivet('y', x, f * 1.1, z, f);             // side rivet rows
    for (const x of [0.15, -0.5]) for (let z = 1.25; z < 1.6; z += 0.1) rivet('y', x, f * 1.1, z, f);
    for (let x = 0.5; x > -1.0; x -= 0.15) rivet('z', x, f * 1.04, 1.67, 1);
    frustum(M, -0.2, 0.05, ...onSide(f, 1.1, 1.115), 1.36, 1.44, 0, 0, dark);                                        // pistol ports in the sponsons
  }
  frustum(M, -1.0, -0.62, -0.5, 0.55, 1.67, 1.75, 0.02, 0.02, hull);                                                  // roof plate over the bulkhead
  lathe(M, 'z', [0.1, 0, 1.67], [[0, 0], [0, 0.74], [0.06, 0.74], [0.06, 0.66], [0.07, 0], [0, 0]], 32, dark);     // turret ring guard
  // ---- engine deck: the raised deck, the sloped rear plate (tools, tail lamps), the air cleaners, the stowage, the aerial
  M.prismXZ([[-1.05, 1.14], [-1.05, 1.6], [-2.0, 1.6], [-2.22, 1.14]], -0.85, 0.85, hull);
  for (const y of [-0.45, 0.45]) frustum(M, -1.95, -1.15, y - 0.32, y + 0.32, 1.6, 1.62, 0.02, 0.02, hull);          // deck doors
  frustum(M, -1.69, -1.3, -0.71, 0.71, 1.6, 1.81, 0.01, 0.01, hull);                                                // stowage box across the deck
  for (const y of [-0.24, 0.24]) frustum(M, -1.7, -1.29, y - 0.006, y + 0.006, 1.61, 1.8, 0, 0, dark);
  const rp = t => [-2.0 - 0.22 * t, 1.6 - 0.46 * t];                                                                   // a point on the rear plate
  for (const y of [-0.55, 0.0, 0.55]) { const [a, b] = [rp(0.1), rp(0.8)]; slab(M, a, b, y - 0.006, y + 0.006, [-0.9, 0.43], 0.02, dark); }
  v5Rod(M, [...[rp(0.25)[0] - 0.02, -0.3, rp(0.25)[1]]], [rp(0.25)[0] - 0.02, 0.3, rp(0.25)[1]], 0.02, K.wood, 5);     // pick helve
  v5Rod(M, [rp(0.6)[0] - 0.02, -0.45, rp(0.6)[1]], [rp(0.6)[0] - 0.02, 0.15, rp(0.6)[1]], 0.018, K.wood, 5);           // shovel
  frustum(M, rp(0.6)[0] - 0.04, rp(0.6)[0], 0.15, 0.35, rp(0.6)[1] - 0.06, rp(0.6)[1] + 0.06, 0, 0, K.steel);
  for (const f of [1, -1]) {
    frustum(M, -2.2, -2.14, ...onSide(f, 0.68, 0.8), 1.2, 1.3, 0, 0, dark); frustum(M, -2.205, -2.2, ...onSide(f, 0.7, 0.78), 1.23, 1.27, 0, 0, K.lamp);   // tail lamps
    lathe(M, 'z', [-1.4, f * 0.97, 1.2], [[0, 0], [0, 0.09], [0.55, 0.09], [0.58, 0.06], [0.58, 0]], 12, hull);        // air cleaners
    v5Rod(M, [-1.4, f * 0.9, 1.72], [-1.22, f * 0.8, 1.6], 0.03, dark, 6);
  }
  frustum(M, -1.89, -1.4, 0.72, 1.09, 1.2, 1.75, 0.01, 0.01, hull);                                                   // stowage boxes on the rear fenders
  frustum(M, -1.92, -1.48, -1.09, -0.76, 1.2, 1.53, 0.01, 0.01, hull);
  for (const [x, z1] of [[-1.645, 1.75]]) frustum(M, x - 0.005, x + 0.005, 0.72, 1.095, 1.22, z1 - 0.02, 0, 0, dark);
  lathe(M, 'z', [-1.36, -0.37, 1.6], [[0, 0], [0, 0.06], [0.2, 0.05], [0.3, 0.03], [0.35, 0.02], [0.35, 0]], 8, dark);   // aerial base
  v5Rod(M, [-1.36, -0.37, 1.95], [-1.8, -0.37, 2.56], 0.007, dark, 4);
  // ---- sand shields: one plate a side from the nose to over the idler; the fender tops; head lamps on their guards
  const sx = [2.27, 2.22, 2.1, 1.8, 1.0, 0.0, -0.3, -1.0, -1.5, -1.85, -2.0, -2.1];
  const top = [0.93, 1.0, 1.05, 1.09, 1.16, 1.2, 1.2, 1.2, 1.2, 1.2, 1.12, 1.0], bot = [0.88, 0.9, 0.91, 0.93, 0.99, 1.04, 1.04, 0.95, 0.87, 0.81, 0.78, 0.76];
  for (const f of [1, -1]) {
    const [o0, o1] = onSide(f, 1.1, 1.128), [g0, g1] = onSide(f, 0.72, 1.128);
    for (let i = 0; i + 1 < sx.length; i++) M.prismXZ([[sx[i], bot[i]], [sx[i], top[i]], [sx[i + 1], top[i + 1]], [sx[i + 1], bot[i + 1]]], o0, o1, hull);
    for (const [a, b] of [[0, 4], [8, 11]]) for (let i = a; i < b; i++) {                                         // fender tops ahead of and behind the superstructure
      const p = [sx[i], top[i]], q = [sx[i + 1], top[i + 1]], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
      slab(M, p, q, g0, g1, [dz / l, -dx / l], 0.02, hull); }
    slab(M, [1.0, 1.16], [0.6, 1.18], g0, g1, [0, 1], 0.02, hull); slab(M, [-1.05, 1.2], [-1.5, 1.2], g0, g1, [0, 1], 0.02, hull);
    for (let i = 0; i + 1 < sx.length; i++) for (let k = 0; k < 3; k++) { const t = k / 3, x = sx[i] + (sx[i + 1] - sx[i]) * t, z = top[i] + (top[i + 1] - top[i]) * t - 0.03;
      rivet('y', x, f * 1.128, z, f); }
    for (const x of [1.0, -0.3, -1.5]) frustum(M, x - 0.012, x + 0.012, ...onSide(f, 1.128, 1.138), bot[sx.indexOf(x)] + 0.01, top[sx.indexOf(x)] - 0.01, 0, 0, hull);   // joint straps
    // head lamp on its brush guard
    v5Rod(M, [1.78, f * 0.81, 1.08], [1.78, f * 0.81, 1.26], 0.02, dark, 5); lamp(M, K, 1.73, f * 0.81, 1.33, 0.085);
    v5Rod(M, [1.66, f * 0.71, 1.09], [1.9, f * 0.75, 1.48], 0.012, dark, 5); v5Rod(M, [1.66, f * 0.91, 1.09], [1.9, f * 0.87, 1.48], 0.012, dark, 5);
    v5Rod(M, [1.9, f * 0.75, 1.48], [1.9, f * 0.87, 1.48], 0.012, dark, 5);
  }
  // ---- turret (grp 1): eight riveted faces, the roof sloping down to the front plate; cupola, mantlet, 37 mm, AA .30
  M.grp = 1;
  const T0 = plan([[0.79, 0.36], [0.6, 0.64], [-0.22, 0.66], [-0.5, 0.36]]), T1 = plan([[0.4, 0.36], [0.32, 0.64], [-0.22, 0.66], [-0.5, 0.36]]);
  v5Stack(M, [[1.72, T0], [2.27, T0], [2.47, T1]], hull);
  for (let i = 0; i < T0.length; i++) { const a = T0[i], b = T0[(i + 1) % T0.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = [dy / l, -dx / l];
    const out = n[0] * (a[0] + b[0] - 0.2) + n[1] * (a[1] + b[1]) > 0 ? 1 : -1;
    for (let k = 1; k < Math.max(2, Math.round(l / 0.13)); k++) { const t = k / Math.max(2, Math.round(l / 0.13)), x = a[0] + dx * t + n[0] * out * 0.008, y = a[1] + dy * t + n[1] * out * 0.008;
      for (const z of [1.78, 2.21]) lathe(M, 'z', [x, y, z - 0.012], [[0, 0], [0, 0.013], [0.024, 0.013], [0.024, 0]], 5, dark); } }
  for (const f of [1, -1]) { frustum(M, 0.05, 0.25, ...onSide(f, 0.66, 0.68), 1.97, 2.08, 0, 0.005, hull); frustum(M, 0.1, 0.2, ...onSide(f, 0.68, 0.685), 2.0, 2.05, 0, 0, K.black); }   // pistol ports
  const C = [[-0.1, 0.63], [0.2, 0.44], [0.2, 0.0], [-0.11, -0.23], [-0.48, 0.0], [-0.48, 0.34]];
  M.prismXY(C, 2.47, 2.56, hull); M.prismXY(C.map(([x, y]) => [x * 0.9 - 0.014, y * 0.9 + 0.02]), 2.56, 2.58, hull);   // cupola and its hatch
  for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) { const p = C[a], q = C[b], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    frustum(M, m[0] - 0.04, m[0] + 0.04, m[1] - 0.04, m[1] + 0.04, 2.5, 2.53, 0, 0, K.black); }                   // vision blocks
  // the rounded mantlet, the 37 mm gun with its recoil sleeve, the coaxial .30, the sight
  lathe(M, 'x', [0.76, 0, 1.97], [[0, 0], [0, 0.29], [0.08, 0.28], [0.15, 0.22], [0.2, 0.14], [0.22, 0.1], [0.22, 0]], 18, hull);
  barrel(M, [0.98, 0, 1.97], [[0.17, 0.055], [0.93, 0.032]], K.gun, 12);
  lathe(M, 'x', [2.08, 0, 1.97], [[0, 0], [0, 0.038], [-0.03, 0.038], [-0.03, 0]], 10, K.gun);
  barrel(M, [0.94, -0.12, 1.94], [[0.06, 0.03], [0.27, 0.016]], K.gun, 8);
  lathe(M, 'x', [0.9, 0.15, 2.06], [[0, 0], [0, 0.035], [0.08, 0.035], [0.08, 0]], 8, dark);
  // AA .30 M1919 on its pintle at the rear left, lowered: the post on its bracket, the cradle, receiver, barrel jacket, ammo box
  frustum(M, -0.62, -0.5, 0.33, 0.45, 2.16, 2.22, 0, 0, dark);
  v5Rod(M, [-0.56, 0.39, 2.0], [-0.56, 0.39, 2.55], 0.025, dark, 6);
  frustum(M, -0.62, -0.5, 0.36, 0.56, 2.55, 2.58, 0, 0, dark);
  frustum(M, -0.85, -0.55, 0.5, 0.58, 2.58, 2.66, 0, 0, K.gun);
  barrel(M, [-0.55, 0.54, 2.62], [[0.4, 0.024], [0.1, 0.012]], K.gun, 8);
  frustum(M, -0.74, -0.6, 0.39, 0.5, 2.5, 2.6, 0.005, 0.005, dark);
  M.grp = 0;
  return M;
}

/** 75 mm Howitzer Motor Carriage M8 (Scott), late production: 4.98 × 2.32 × 2.72 m with the sand shields, over the AA
 *  MG, on the M5 light tank chassis. Two VVSS bogies a side (tapered brackets, volute springs, arms), three return
 *  rollers, the sprocket ahead and the spoked trailing idler behind. The lower hull with the rounded final-drive nose, tow
 *  eyes and shackles; the upper hull over the tracks, its nose deck rising to the steep glacis with the two driver's
 *  hatches, the side cheeks angled in at the front; the periscopes with their guards, the head lamps; the engine
 *  housing raised behind the turret (ventilators, grille, fillers, hand rails), its sloped rear plate under the rear box;
 *  the sand shields one cover a side, nose to idler. The open turret, a horseshoe in plan rounding forward to a nose, its
 *  bustle's foot stepped up clear of the engine housing, grousers on the sides; the howitzer's curved shield, flared sleeve
 *  and barrel; inside, the cradle and breech, the crew seats and the ready rack; the .50 cal M2 on its ring over the bustle. Measured on the user's
 *  reference render (side, top, front, rear views and part metrics: the M5 hull without shields) and the user's 1:35
 *  late-production drawing (sand shields, the M2 and its mount, the rear box, the bogie wheel spacing). */
function buildM8Scott(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  // ---- running gear: 0.49 m road wheels in two VVSS bogies, the 0.66 m sprocket ahead (track on its pitch circle),
  // the 0.73 m trailing idler on the ground behind
  vvss(M, K, { yc: 0.865, w: 0.3, hw: 0.71, R: 0.246, rz: 0.295, bog: [1.169, -0.172], half: 0.334, sprocket: { x: 1.97, z: 0.651, r: 0.332 }, run: 0.3,
    idler: { x: -1.503, z: 0.422, r: 0.364 }, arm: -1.14, rollers: [[0.937, 0.931], [0.104, 0.927], [-0.69, 0.894]] });
  // ---- lower hull between the tracks, the rounded final-drive nose, tow eyes and shackles, the tow pintle
  M.prismXZ([[2.1, 0.55], [2.2, 0.7], [2.23, 0.9], [2.22, 1.09], [-1.9, 1.09], [-1.9, 0.6], [-1.78, 0.48], [1.95, 0.48]], -0.71, 0.71, hull);
  lathe(M, 'y', [1.98, 0, 0.76], [[-0.68, 0], [-0.68, 0.24], [-0.66, 0.26], [0.66, 0.26], [0.68, 0.24], [0.68, 0]], 20, hull);
  for (const f of [1, -1]) for (const [x, z] of [[2.15, 0.5], [-1.9, 0.68]]) {
    lathe(M, 'x', [x, f * 0.37, z + 0.07], [[0, 0], [0, 0.04], [x > 0 ? 0.03 : -0.03, 0.035], [x > 0 ? 0.03 : -0.03, 0]], 8, dark);
    const d = x > 0 ? 1 : -1, xa = x + d * 0.02, xb = x + d * 0.08;
    v5Rod(M, [xa, f * 0.37 - 0.04, z + 0.07], [xb, f * 0.37 - 0.04, z], 0.012, dark, 5); v5Rod(M, [xa, f * 0.37 + 0.04, z + 0.07], [xb, f * 0.37 + 0.04, z], 0.012, dark, 5);
    v5Rod(M, [xb, f * 0.37 - 0.04, z], [xb, f * 0.37 + 0.04, z], 0.012, dark, 5);
  }
  lathe(M, 'x', [-1.9, 0, 0.55], [[0, 0], [0, 0.07], [-0.08, 0.06], [-0.14, 0.04], [-0.14, 0]], 10, dark);
  // ---- upper hull over the tracks: the nose deck rising to the steep glacis, the cheeks angled in at the front
  const lvl = (z, h) => [z, plan(h)];
  // the cheeks angled in at the front to x 0.85 m; the top cut back at the rear for the raised engine housing's slope
  v5Stack(M, [lvl(1.09, [[2.22, 0.95], [2.2, 1.07], [0.95, 1.07], [-1.94, 1.07]]), lvl(1.17, [[2.2, 0.95], [2.16, 1.07], [0.95, 1.07], [-1.94, 1.07]]),
    lvl(1.3, [[1.68, 0.85], [1.2, 1.07], [0.8, 1.07], [-1.94, 1.07]]), lvl(1.48, [[1.551, 0.8], [1.0, 1.059], [0.69, 1.059], [-1.94, 1.059]]),
    lvl(1.62, [[1.45, 0.76], [0.85, 1.05], [0.6, 1.05], [-1.77, 1.05]])], hull);
  // the raised engine housing behind the turret: a ramp under the turret's rear, the deck at 1.79 m, the sloped rear plate
  M.prismXZ([[-0.28, 1.61], [-0.5, 1.79], [-1.54, 1.79], [-1.94, 1.49], [-1.94, 1.4]], -1.05, 1.05, hull);
  // driver's and assistant's hatches on the glacis, their hinges; the roof periscopes with guards; the head lamps
  const gd = [0.23 / 0.394, -0.32 / 0.394], go = [0.32 / 0.394, 0.23 / 0.394], on = s => [1.45 + gd[0] * s, 1.62 + gd[1] * s];
  for (const f of [1, -1]) {
    const [y0, y1] = onSide(f, 0.18, 0.66);
    slab(M, on(0.06), on(0.3), y0, y1, go, 0.035, hull);
    v5Rod(M, [on(0.05)[0] + go[0] * 0.03, y0 + 0.05, on(0.05)[1] + go[1] * 0.03], [on(0.05)[0] + go[0] * 0.03, y1 - 0.05, on(0.05)[1] + go[1] * 0.03], 0.018, dark, 6);
    lathe(M, 'z', [1.12, f * 0.82, 1.62], [[0, 0], [0, 0.1], [0.04, 0.1], [0.05, 0.08], [0.05, 0]], 12, hull);     // periscope housing, the head
    frustum(M, 1.08, 1.17, ...onSide(f, 0.77, 0.87), 1.67, 1.75, 0.01, 0.01, dark);
    for (const y of [0.72, 0.92]) { v5Rod(M, [1.0, f * y, 1.62], [1.08, f * y, 1.79], 0.012, dark, 4); v5Rod(M, [1.08, f * y, 1.79], [1.2, f * y, 1.62], 0.012, dark, 4); }
    lamp(M, K, 1.98, f * 0.6, 1.3, 0.07);
    for (const y of [0.53, 0.67]) v5Rod(M, [1.95, f * y, 1.2], [2.08, f * y, 1.38], 0.01, dark, 4);              // brush guard
  }
  // engine deck: two ventilator caps, the grille strip, the fuel fillers, hand rails; grilles on the lower rear plate
  frustum(M, -1.51, -1.34, -0.69, 0.69, 1.79, 1.8, 0.005, 0.005, dark);
  for (let k = 0; k < 4; k++) { const x = -1.5 + k * 0.042; frustum(M, x, x + 0.02, -0.67, 0.67, 1.8, 1.815, 0, 0.01, hull); }
  for (const f of [1, -1]) {
    lathe(M, 'z', [-1.17, f * 0.37, 1.79], [[0, 0], [0, 0.085], [0.025, 0.08], [0.035, 0.05], [0.035, 0]], 12, dark);
    lathe(M, 'z', [-1.29, f * 0.88, 1.79], [[0, 0], [0, 0.1], [0.03, 0.095], [0.03, 0]], 12, hull);
    v5Rod(M, [-0.95, f * 0.7, 1.79], [-0.98, f * 0.7, 1.88], 0.012, dark, 4); v5Rod(M, [-0.98, f * 0.7, 1.88], [-1.2, f * 0.7, 1.88], 0.012, dark, 4);
    v5Rod(M, [-1.2, f * 0.7, 1.88], [-1.23, f * 0.7, 1.79], 0.012, dark, 4);
  }
  for (const z of [0.82, 0.5]) frustum(M, -1.92, -1.9, -0.62, 0.62, z, z + 0.13, 0, 0, dark);
  // the rear box over the engine housing's slope (late production): its lid, handles, the two grilles on its back
  extrudeXZ(M, [[-1.7, 1.8], [-2.39, 1.8], [-2.45, 1.74], [-2.45, 1.33], [-2.38, 1.25], [-1.94, 1.25], [-1.94, 1.49], [-1.7, 1.67]], -0.56, 0.56, hull);
  slab(M, [-1.72, 1.8], [-2.43, 1.8], -0.57, 0.57, [0, 1], 0.012, hull);
  slab(M, [-2.18, 1.25], [-2.18, 1.8], -0.565, 0.565, [-1, 0], 0.006, dark);
  for (const f of [1, -1]) {
    frustum(M, -2.47, -2.45, ...onSide(f, 0.06, 0.5), 1.36, 1.68, 0, 0, dark);
    for (let k = 0; k < 6; k++) { const z = 1.39 + k * 0.05; frustum(M, -2.48, -2.47, ...onSide(f, 0.08, 0.48), z, z + 0.02, 0, 0, hull); }
    for (const x of [-1.98, -2.32]) { v5Rod(M, [x, f * 0.57, 1.66], [x, f * 0.6, 1.62], 0.012, dark, 4); v5Rod(M, [x, f * 0.6, 1.62], [x + 0.1, f * 0.6, 1.62], 0.012, dark, 4); v5Rod(M, [x + 0.1, f * 0.6, 1.62], [x + 0.1, f * 0.57, 1.66], 0.012, dark, 4); }
  }
  // ---- sand shields (late production): one cover a side from the nose over the sprocket, along the side and down over
  // the idler, its top plates curving over the sprocket and closing over the idler; stamped ribs, bolts
  for (const f of [1, -1]) {
    const [s0, s1] = onSide(f, 1.08, 1.1), [c0, c1] = onSide(f, 0.72, 1.1);
    M.prismXZ([[1.42, 1.23], [2.3, 1.23], [2.45, 1.16], [2.5, 1.04], [2.47, 0.9], [2.38, 0.78], [2.25, 0.7], [1.74, 0.66], [1.42, 0.94]], s0, s1, hull);
    M.prismXZ([[-1.13, 0.94], [1.42, 0.94], [1.42, 1.23], [-1.13, 1.23]], s0, s1, hull);
    M.prismXZ([[-1.6, 1.23], [-1.13, 1.23], [-1.13, 0.94], [-1.64, 0.69], [-2.04, 0.68], [-1.94, 1.12]], s0, s1, hull);
    const cv = [[1.42, 1.23], [2.3, 1.23], [2.45, 1.16], [2.5, 1.04], [2.47, 0.9]], cr = [[-1.6, 1.23], [-1.94, 1.12], [-2.04, 0.68]];
    for (const P of [cv, cr]) for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      slab(M, a, b, c0, c1, P === cv ? [dz / l, -dx / l] : [-dz / l, dx / l], 0.02, hull); }
    const r1 = f > 0 ? s1 + 0.012 : s0 - 0.012;
    for (const z of [0.85, 0.97, 1.09]) M.hex8([[1.62, s0, z], [2.3, s0, z], [2.3, s0, z + 0.02], [1.62, s0, z + 0.02], [1.62, r1, z], [2.3, r1, z], [2.3, r1, z + 0.02], [1.62, r1, z + 0.02]], hull);   // stamped ribs
    for (const x of [-1.13, -1.4]) M.hex8([[x - 0.01, s0, 0.94], [x + 0.01, s0, 0.94], [x + 0.01, s0, 1.23], [x - 0.01, s0, 1.23], [x - 0.01, r1, 0.95], [x + 0.01, r1, 0.95], [x + 0.01, r1, 1.22], [x - 0.01, r1, 1.22]], dark);   // panel joints
    for (let x = 1.35; x > -1.5; x -= 0.4) lathe(M, 'y', [x, f * 1.1, 1.2], [[0, 0], [0, 0.018], [0.012 * f, 0.014], [0.012 * f, 0]], 6, dark);
  }
  lathe(M, 'z', [0.1, 0, 1.62], [[0, 0], [0, 0.74], [0.04, 0.74], [0.04, 0]], 32, dark);                       // turret ring
  // ---- turret (grp 1): open; the sides round forward to a nose at the howitzer's axis (three rings: foot, axis, rim);
  // behind x −0.26 m the bustle's foot steps up to 1.88 m, clear of the raised engine housing
  M.grp = 1;
  const Z0 = 1.66, Zb = 1.88, Zm = 1.97, Z1 = 2.31, zb = x => (x > -0.26 ? Z0 : Zb);
  const tb = [[1.0, 0], [1.0, 0.47], [1.02, 0.6], [0.95, 0.75], [0.8, 0.86], [0.6, 0.88], [-0.22, 0.88], [-0.3, 0.78], [-0.82, 0.65]];
  const tm = [[1.15, 0], [1.15, 0.47], [1.2, 0.58], [1.08, 0.72], [0.85, 0.81], [0.6, 0.82], [-0.22, 0.82], [-0.3, 0.74], [-0.82, 0.62]];
  const tr = [[0.93, 0], [0.93, 0.47], [0.93, 0.58], [0.85, 0.66], [0.7, 0.73], [0.6, 0.74], [-0.22, 0.74], [-0.3, 0.7], [-0.82, 0.6]];
  const ring = h => plan(h).slice(0, -1);
  tub(M, ring(tb), ring(tm), zb, Zm, 0.025, hull); tub(M, ring(tm), ring(tr), Zm, Z1, 0.025, hull);
  M.prismXY(ring(tb.slice(0, 7)), 1.62, 1.65, dark);                                                              // floor
  M.prismXY([[-0.22, 0.86], [-0.3, 0.76], [-0.8, 0.63], [-0.8, -0.63], [-0.3, -0.76], [-0.22, -0.86]], Zb - 0.03, Zb, dark);   // the bustle's floor
  slab(M, [-0.2, 1.65], [-0.27, Zb], -0.8, 0.8, [-0.96, 0.29], 0.02, dark);
  // the wall's outer y at x, height z
  const yAt = (h, x) => { for (let i = 0; i + 1 < h.length; i++) { const [a, b] = [h[i], h[i + 1]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return h[h.length - 1][1]; };
  const wy = (x, z) => (z < Zm ? yAt(tb, x) + ((yAt(tm, x) - yAt(tb, x)) * (z - zb(x))) / (Zm - zb(x)) : yAt(tm, x) + ((yAt(tr, x) - yAt(tm, x)) * (z - Zm)) / (Z1 - Zm));
  for (const f of [1, -1]) for (const x of [0.62, 0.34, 0.09, -0.2, -0.43, -0.66]) {                           // six grousers stowed upright a side
    const za = Math.max(1.82, zb(x) + 0.04), zc = 2.13, at = (u, z) => wy(u, z) + 0.01;
    M.hex8([[x - 0.03, f * at(x - 0.03, za), za], [x + 0.03, f * at(x + 0.03, za), za], [x + 0.03, f * at(x + 0.03, zc), zc], [x - 0.03, f * at(x - 0.03, zc), zc],
      [x - 0.025, f * (at(x - 0.03, za) + 0.04), za + 0.01], [x + 0.025, f * (at(x + 0.03, za) + 0.04), za + 0.01], [x + 0.025, f * (at(x + 0.03, zc) + 0.04), zc - 0.01], [x - 0.025, f * (at(x - 0.03, zc) + 0.04), zc - 0.01]], K.steel);
    for (const z of [za + 0.03, zc - 0.03]) frustum(M, x - 0.05, x + 0.05, ...onSide(f, at(x, z) - 0.01, at(x, z) + 0.05), z - 0.012, z + 0.012, 0, 0, dark);   // clamps
  }
  // the howitzer: the curved shield across the turret's front (its axis on the trunnions), the flared sleeve, the barrel
  const gy = 0.05, gz = 1.97, arc = [];
  for (let k = 0; k <= 8; k++) { const t = ((-70 + k * 17.5) * Math.PI) / 180; arc.push([0.98 + 0.3 * Math.cos(t), gz + 0.3 * Math.sin(t)]); }
  for (let k = 0; k < 8; k++) { const [a, b] = [arc[k], arc[k + 1]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    slab(M, a, b, gy - 0.46, gy + 0.46, [-dz / l, dx / l], 0.06, hull); }
  lathe(M, 'x', [1.25, gy, gz], [[0, 0], [0, 0.22], [0.05, 0.17], [0.1, 0.135], [0.17, 0.115], [0.17, 0]], 16, hull);
  barrel(M, [1.42, gy, gz], [[0.28, 0.115], [0.02, 0.1], [0.12, 0.095]], K.gun, 14); lathe(M, 'x', [1.84, gy, gz], [[0, 0], [0, 0.05], [0.003, 0.05], [0.003, 0]], 10, K.black);
  v5Rod(M, [1.05, gy - 0.04, 2.24], [1.1, gy - 0.04, 2.32], 0.012, dark, 4); v5Rod(M, [1.1, gy - 0.04, 2.32], [1.16, gy - 0.04, 2.2], 0.012, dark, 4);
  // inside: cradle and breech, recoil cylinders, crew seats, the ready rack on the bustle's floor
  frustum(M, 0.2, 0.93, gy - 0.16, gy + 0.16, 1.87, 2.07, 0.03, 0.02, K.gun);
  frustum(M, -0.05, 0.2, gy - 0.12, gy + 0.12, 1.9, 2.04, 0.02, 0.01, K.gun);
  for (const y of [gy - 0.1, gy + 0.1]) v5Rod(M, [0.25, y, 2.1], [0.9, y, 2.1], 0.035, K.gun, 8);
  for (const [x, y] of [[0.0, 0.58], [0.35, -0.5]]) { lathe(M, 'z', [x, y, 1.9], [[0, 0], [0, 0.14], [0.05, 0.14], [0.05, 0]], 8, K.seat); v5Rod(M, [x, y, 1.65], [x, y, 1.9], 0.025, dark, 5); }
  frustum(M, -0.78, -0.6, -0.42, 0.42, Zb, 2.12, 0, 0.02, dark);
  // the .50 cal M2 on its ring mount over the bustle (late production): the pintle on the ring's rear, pointing aft
  const rc = [-0.4, -0.21], mx = -0.69, my = -0.21, mz = 2.62;
  lathe(M, 'z', [rc[0], rc[1], Z1], [[0, 0.27], [0, 0.3], [0.03, 0.3], [0.03, 0.27], [0, 0.27]], 24, dark);
  for (const [x, y] of [[-0.12, -0.33], [-0.52, 0.06], [-0.52, -0.48]]) v5Rod(M, [x, y, Z1], [x, y, Zb], 0.018, dark, 5);
  v5Rod(M, [mx, my, Z1], [mx, my, mz - 0.07], 0.03, dark, 8);
  frustum(M, mx - 0.08, mx + 0.08, my - 0.05, my + 0.05, mz - 0.09, mz - 0.05, 0, 0, dark);                      // cradle
  frustum(M, mx - 0.25, mx + 0.38, my - 0.06, my + 0.06, mz - 0.05, mz + 0.06, 0.02, 0.01, K.gun);               // receiver
  frustum(M, mx + 0.0, mx + 0.2, my + 0.06, my + 0.2, mz - 0.12, mz + 0.04, 0.01, 0.01, dark);                   // ammunition box
  for (const y of [my - 0.04, my + 0.04]) v5Rod(M, [mx + 0.38, y, mz], [mx + 0.48, y, mz - 0.05], 0.012, dark, 4);   // spade grips
  lathe(M, 'x', [mx - 0.25, my, mz], [[0, 0], [0, 0.03], [-0.15, 0.03], [-0.15, 0.022], [-0.92, 0.022], [-0.92, 0.03], [-0.97, 0.03], [-0.97, 0]], 8, K.gun);
  M.grp = 0;
  return stretch(M, 1, 1.0556, 1);
}

// ---- Italian ----

/** The M13/40 chassis, shared by the tank and the Semovente 75/18 (built on it): the running gear, the hull between the
 *  tracks, the track guards, the front deck with its hatches and tow cable, the engine deck with its grilles and tools,
 *  the silencers and boxes on the rear guards, the tow pintle. Returns the guards' height along x. */
function m13Chassis(M, K) {
  const hull = K.hull, dark = K.dark;
  const links = M.mat([104, 106, 102], { spec: 0.25, noise: 0.6 });
  // ---- running gear: link track (0.28 m, 0.13 m pitch) round the sprocket, idler, rollers and road wheels
  const yc = 0.99, tw = 0.28, rz = 0.238, R = 0.15;
  const road = [1.5, 1.106, 0.699, 0.296, -0.097, -0.5, -0.907, -1.305];
  const sprocket = { x: 2.088, z: 0.708, r: 0.29 }, idler = { x: -2.084, z: 0.558, r: 0.27 };
  const rollers = [{ x: 1.394, z: 0.885, r: 0.13 }, { x: 0.066, z: 0.827, r: 0.13 }, { x: -1.33, z: 0.765, r: 0.13 }];
  const tyreRing = (x, y, z, r0, r1, wd, f) => lathe(M, 'y', [x, y, z], [[-wd / 2 * f, r0], [-wd / 2 * f, r1], [wd / 2 * f, r1], [wd / 2 * f, r0]], 20, K.tyre);
  for (const f of [1, -1]) {
    const y = f * yc;
    linkTrack(M, [sprocket, idler, ...rollers, ...road.map(x => ({ x, z: rz, r: R }))], y, tw, 0.06, 0.13, links);
    for (const x of road) for (const o of [0.065, -0.065]) { tyreRing(x, y + o, rz, 0.11, R, 0.09, f); disc(M, K, x, y + o, rz, 0.11, 0.085, f, 6, 0.02); }   // twin road wheels
    for (const r of rollers) { tyreRing(r.x, y, r.z, 0.095, r.r, 0.11, f); disc(M, K, r.x, y, r.z, 0.095, 0.1, f, 5, 0.025); }                            // return rollers
    disc(M, K, sprocket.x, y, sprocket.z, 0.26, 0.14, f, 10, 0.06);                                                    // drive sprocket and its 16 teeth
    for (let k = 0; k < 16; k++) { const t = (k * 2 * Math.PI) / 16, Q = (r, w, yy) => [sprocket.x + Math.cos(t) * r - Math.sin(t) * w, yy, sprocket.z + Math.sin(t) * r + Math.cos(t) * w];
      M.hex8([Q(0.24, -0.03, y - 0.05), Q(0.31, -0.012, y - 0.05), Q(0.31, 0.012, y - 0.05), Q(0.24, 0.03, y - 0.05), Q(0.24, -0.03, y + 0.05), Q(0.31, -0.012, y + 0.05), Q(0.31, 0.012, y + 0.05), Q(0.24, 0.03, y + 0.05)], hull); }
    disc(M, K, idler.x, y, idler.z, 0.25, 0.14, f, 0, 0.05);                                                             // idler with its six spoke openings
    for (let k = 0; k < 6; k++) { const t = (k * Math.PI) / 3 + 0.5, cx = idler.x + Math.cos(t) * 0.155, cz = idler.z + Math.sin(t) * 0.155;
      M.box(cx - 0.04, cx + 0.04, f > 0 ? y + 0.095 : y - 0.1, f > 0 ? y + 0.1 : y - 0.095, cz - 0.04, cz + 0.04, dark); }
    M.box(-2.1, -1.7, f * 0.8, f * 0.9, 0.48, 0.64, hull);                                                              // idler bracket
    // bogies: the bracket off the hull side, the leaf spring over the wheels, the two rockers and their shackles
    for (const i of [0, 4]) {
      const c = (road[i] + road[i + 3]) / 2;
      M.hex8([[c - 0.3, f * 0.8, 0.36], [c + 0.3, f * 0.8, 0.36], [c + 0.16, f * 0.8, 0.6], [c - 0.16, f * 0.8, 0.6], [c - 0.3, f * (yc + 0.03), 0.36], [c + 0.3, f * (yc + 0.03), 0.36], [c + 0.16, f * (yc + 0.03), 0.6], [c - 0.16, f * (yc + 0.03), 0.6]], hull);
      for (let k = 0; k < 5; k++) { const h = 0.4 - k * 0.06; M.box(c - h, c + h, y - 0.06, y + 0.06, 0.54 + k * 0.024, 0.562 + k * 0.024, dark); }   // leaf spring
      for (const [w0, w1, s] of [[road[i], road[i + 1], 1], [road[i + 2], road[i + 3], -1]]) {
        const mid = (w0 + w1) / 2, yo = y + f * 0.125;
        M.hex8([[w0, yo - 0.012, rz - 0.04], [w1, yo - 0.012, rz - 0.04], [w1, yo - 0.012, rz + 0.04], [w0, yo - 0.012, rz + 0.04], [w0, yo + 0.012, rz - 0.04], [w1, yo + 0.012, rz - 0.04], [w1, yo + 0.012, rz + 0.04], [w0, yo + 0.012, rz + 0.04]], hull);   // rocker
        lathe(M, 'y', [mid, yo, rz + 0.06], [[-0.015 * f, 0], [-0.015 * f, 0.05], [0.015 * f, 0.05], [0.015 * f, 0]], 10, hull);                              // its pivot
        v5Rod(M, [mid, yo, rz + 0.06], [c + s * 0.38, y + f * 0.05, 0.55], 0.025, dark, 6);                                                             // shackle up to the spring end
      }
    }
  }
  // ---- hull between the tracks (±0.80, belly 0.415 m): rounded nose, the deck at 1.15, the engine deck raised to 1.31, sloped tail
  loft(M, [[2.37, [[0.74, 0.8], [0.74, 1.08]]], [2.31, [[0.8, 0.64], [0.8, 1.15]]], [2.05, [[0.8, 0.415], [0.8, 1.15]]], [-0.5, [[0.8, 0.415], [0.8, 1.15]]],
    [-0.52, [[0.8, 0.415], [0.8, 1.31]]], [-1.94, [[0.8, 0.415], [0.8, 1.31]]], [-2.03, [[0.8, 0.52], [0.8, 1.08]]]], hull);
  // track guards: a plate over each track from the nose to the tail, following the track down to the rear, its outer lip
  // their underside clears the track top (its grousers over the return rollers) by 1.4 cm or more along the whole run
  const gz = x => (x > 1.96 ? 1.17 - (x - 1.96) * 0.18 : 1.17 - (1.96 - x) * 0.045);
  const gx = [2.3, 2.22, 2.1, 1.96, 0.5, -1.0, -2.2, -2.34];
  const top = gx.map(x => [x, gz(x)]);
  sides(M, [...top, ...[...top].reverse().map(([x, z]) => [x, z - 0.025])], 0.8, 1.14, hull);
  sides(M, [...top, ...[...top].reverse().map(([x, z]) => [x, z - 0.09])], 1.115, 1.14, hull);
  // front deck: the two transmission hatches, tow hooks and the tow cable looped across the nose plate
  for (const f of [1, -1]) {
    M.box(1.62, 2.2, f > 0 ? 0.18 : -0.76, f > 0 ? 0.66 : -0.27, 1.15, 1.165, hull); M.box(1.7, 1.76, f > 0 ? 0.36 : -0.58, f > 0 ? 0.48 : -0.46, 1.165, 1.18, dark);
    lathe(M, 'x', [2.3, f * 0.6, 0.68], [[0, 0], [0, 0.045], [0.12, 0.045], [0.12, 0]], 8, dark);
  }
  const cab = Array.from({ length: 17 }, (_, k) => { const t = (k * 2 * Math.PI) / 16; return [2.36, 0.6 * Math.cos(t), 0.86 + 0.07 * Math.sin(t) * (Math.cos(t) > 0 ? 1 : 0.7)]; });
  for (let k = 0; k < 16; k++) v5Rod(M, cab[k], cab[k + 1], 0.016, dark, 5);
  // engine deck: the two hatches either side of the raised centre housing, the radiator grilles behind, the filler cap
  M.prismXY(plan([[-0.57, 0.31], [-1.53, 0.18]]), 1.31, 1.5, hull);
  for (const f of [1, -1]) {
    M.box(-1.45, -0.6, f > 0 ? 0.34 : -0.76, f > 0 ? 0.76 : -0.34, 1.31, 1.33, hull); M.box(-1.47, -0.58, f > 0 ? 0.32 : -0.78, f > 0 ? 0.78 : -0.32, 1.305, 1.32, dark);
    for (const x of [-0.75, -1.3]) M.box(x - 0.04, x + 0.04, f * 0.55 - 0.02, f * 0.55 + 0.02, 1.33, 1.36, dark);
    M.box(-1.93, -1.55, f > 0 ? 0.22 : -0.75, f > 0 ? 0.75 : -0.22, 1.31, 1.32, dark);
    for (let k = 0; k < 9; k++) { const x = -1.58 - k * 0.04; M.box(x - 0.008, x + 0.008, f > 0 ? 0.23 : -0.74, f > 0 ? 0.74 : -0.23, 1.32, 1.34, hull); }
  }
  lathe(M, 'z', [-1.72, 0, 1.31], [[0, 0], [0, 0.08], [0.04, 0.08], [0.05, 0.05], [0.05, 0]], 12, dark);
  v5Rod(M, [-0.62, 0.08, 1.52], [-1.4, 0.08, 1.52], 0.018, K.wood, 5); M.box(-0.68, -0.6, 0.0, 0.2, 1.5, 1.54, dark);       // pick
  v5Rod(M, [-0.7, -0.08, 1.52], [-1.25, -0.08, 1.52], 0.016, K.wood, 5); M.box(-1.42, -1.25, -0.15, -0.01, 1.505, 1.52, dark);   // shovel
  // on the rear guards: the silencer cylinders on their brackets, a stowage box ahead of each
  for (const f of [1, -1]) {
    lathe(M, 'x', [-1.68, f * 0.97, 1.2], [[0, 0], [0, 0.12], [0.8, 0.12], [0.8, 0]], 14, dark);
    for (const x of [-1.6, -1.0]) { lathe(M, 'x', [x, f * 0.97, 1.2], [[0, 0], [0, 0.13], [0.05, 0.13], [0.05, 0]], 14, hull); M.box(x, x + 0.05, f * 0.93, f * 1.01, gz(x), 1.1, hull); }
    M.box(-0.9, -0.56, f > 0 ? 0.84 : -1.1, f > 0 ? 1.1 : -0.84, gz(-0.56), 1.22, hull);
  }
  M.box(-2.12, -2.02, -0.1, 0.1, 0.55, 0.68, dark); v5Rod(M, [-2.12, 0, 0.61], [-2.2, 0, 0.61], 0.03, dark, 6);
  return gz;
}

/** Carro Armato M13/40: 4.915 × 2.28 × 2.37 m (en.wikipedia "M13/40 tank"; height over the turret periscopes). Positions
 *  measured on the user's 4-view blueprint at that length (226 px/m) and checked on the vector-templates 1:50 drawing:
 *  drive sprocket ahead, idler behind, eight twin road wheels in two leaf-sprung bogies a side, three return rollers; the
 *  riveted box hull with its track guards sloping down to the rear, the superstructure with the sloped front plate (driver's
 *  visor on the left, the twin Breda 38 ball mount on the right) and side doors; the engine deck with its two hatches, raised
 *  centre housing, radiator grilles and the two spare road wheels on the tail; the riveted turret with the 47/32 in its
 *  round mantlet, two periscopes and the roof hatches. The whip aerial is left off (it is not in the published height). */
function buildM13(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  const gz = m13Chassis(M, K);
  // superstructure: sloped front plate, vertical sides, roof at 1.62 m; its rounded top front edge
  const fx = z => 1.4 - ((z - 1.15) * 0.3) / 0.47;
  v5Stack(M, [[1.15, plan([[1.4, 0.5], [1.4, 0.8], [-0.52, 0.8]])], [1.57, plan([[fx(1.57), 0.5], [fx(1.57) - 0.05, 0.8], [-0.52, 0.8]])],
    [1.62, plan([[1.07, 0.47], [1.02, 0.77], [-0.52, 0.8]])]], hull);
  const fp = (y, z, d) => [fx(z) + d * 0.83, y, z + d * 0.55];                                                     // a point d m proud of the front plate
  const onFront = (y0, y1, z0, z1, d0, d1, m) => M.hex8([fp(y0, z0, d0), fp(y1, z0, d0), fp(y1, z1, d0), fp(y0, z1, d0), fp(y0, z0, d1), fp(y1, z0, d1), fp(y1, z1, d1), fp(y0, z1, d1)], m);
  onFront(0.14, 0.68, 1.31, 1.53, 0, 0.05, hull); onFront(0.24, 0.58, 1.4, 1.44, 0.05, 0.06, dark);                 // driver's visor and its slit
  const bm = fp(-0.52, 1.36, 0.04);
  lathe(M, 'x', [bm[0] - 0.12, -0.52, 1.36], [[0, 0], [0, 0.14], [0.1, 0.14], [0.16, 0.1], [0.19, 0]], 14, hull);   // twin Breda 38 ball mount
  for (const y of [-0.47, -0.57]) { v5Rod(M, [bm[0], y, 1.37], [bm[0] + 0.22, y, 1.37], 0.03, dark, 8); v5Rod(M, [bm[0] + 0.22, y, 1.37], [1.79, y, 1.37], 0.014, K.gun, 6); }
  // head lamps on stalks off the guards
  for (const f of [1, -1]) { v5Rod(M, [1.1, f * 1.0, gz(1.1)], [1.1, f * 1.0, 1.37], 0.02, dark, 6); lamp(M, K, 1.04, f * 1.0, 1.43, 0.075); }
  // side doors with their hinges and handle, the stirrup step under each
  for (const f of [1, -1]) {
    const yo = f * 0.8;
    M.box(-0.17, 0.58, f > 0 ? yo : yo - 0.025, f > 0 ? yo + 0.025 : yo, 1.19, 1.59, hull);
    M.box(-0.19, 0.6, f > 0 ? yo - 0.002 : yo - 0.008, f > 0 ? yo + 0.008 : yo + 0.002, 1.17, 1.61, dark);
    for (const z of [1.26, 1.52]) M.box(0.5, 0.62, f > 0 ? yo : yo - 0.04, f > 0 ? yo + 0.04 : yo, z - 0.03, z + 0.03, dark);
    v5Rod(M, [-0.1, yo + f * 0.035, 1.32], [-0.1, yo + f * 0.035, 1.46], 0.012, dark, 5);
    for (const x of [0.12, 0.32]) v5Rod(M, [x, yo + f * 0.25, gz(x)], [x, yo + f * 0.25, 0.9], 0.015, dark, 5);
    v5Rod(M, [0.12, yo + f * 0.25, 0.9], [0.32, yo + f * 0.25, 0.9], 0.015, dark, 5);
  }
  // tail: the two spare road wheels on the sloped plate, the tow pintle
  for (const f of [1, -1]) {
    lathe(M, 'x', [-2.12, f * 0.5, 1.05], [[0, 0.11], [0, 0.15], [0.09, 0.15], [0.09, 0.11]], 20, K.tyre);
    lathe(M, 'x', [-2.12, f * 0.5, 1.05], [[0, 0], [0, 0.11], [-0.03, 0.08], [-0.04, 0.03], [-0.04, 0]], 16, hull);
    M.box(-2.04, -1.98, f * 0.5 - 0.03, f * 0.5 + 0.03, 0.96, 1.14, dark);
  }
  // ---- turret (ring centre x 0.2): riveted, its sides and rear leaning in, the round mantlet ahead with the 47/32 and coaxial MG
  lathe(M, 'z', [0.2, 0, 1.6], [[0, 0], [0, 0.72], [0.07, 0.72], [0.07, 0]], 28, hull);                            // turret ring collar
  M.grp = 1;
  const lo = [[1.02, 0.34], [0.3, 0.83], [0.08, 0.86], [-0.18, 0.82], [-0.4, 0.66], [-0.56, 0.42], [-0.63, 0.15]];
  const hi = [[0.89, 0.3], [0.34, 0.67], [0.1, 0.7], [-0.12, 0.66], [-0.28, 0.53], [-0.39, 0.34], [-0.43, 0.12]];
  const mix = k => plan(lo.map(([x, y], i) => [x + (hi[i][0] - x) * k, y + (hi[i][1] - y) * k]));
  v5Stack(M, [[1.67, mix(0)], [2.13, mix(0.92)], [2.17, mix(1.0)]], hull);
  lathe(M, 'y', [0.87, 0, 1.92], [[-0.31, 0], [-0.31, 0.2], [0.31, 0.2], [0.31, 0]], 18, hull);                     // mantlet
  barrel(M, [1.07, 0, 1.955], [[0.24, 0.055], [0.69, 0.037], [0.08, 0.045]], K.gun);                                 // 47/32
  barrel(M, [1.02, -0.21, 1.93], [[0.16, 0.022]], K.gun, 8);                                                         // coaxial Breda 38
  M.box(1.04, 1.06, 0.18, 0.26, 1.97, 2.07, dark);                                                                   // sight
  for (const [x, y] of [[0.27, 0.41], [-0.05, -0.44]])                                                               // periscopes
    lathe(M, 'z', [x, y, 2.17], [[0, 0], [0, 0.075], [0.05, 0.075], [0.05, 0.05], [0.14, 0.05], [0.17, 0.035], [0.2, 0]], 10, hull);
  M.box(0.3, 0.55, -0.15, 0.16, 2.17, 2.2, hull); M.box(-0.17, 0.14, -0.28, 0.41, 2.17, 2.195, hull);               // roof hatches
  M.box(-0.2, -0.15, -0.24, 0.37, 2.195, 2.22, dark); v5Rod(M, [0.05, -0.1, 2.21], [0.05, 0.2, 2.21], 0.012, dark, 5);
  M.grp = 0;
  return M;
}

/** Semovente da 75/18 (M.41, on the M14/41 chassis): 4.915 × 2.28 × 1.85 m, 13.1 t, crew of three, the 75 mm obice da
 *  75/18 mod. 34 (en.wikipedia "Semovente da 75/18"). The chassis as the M13/40's; the casemate measured on the user's
 *  4-view blueprint scaled to the chassis' tracks (66.5 px/m) and checked on the user's side profile and model renders:
 *  the riveted casemate out over the tracks (±0.96 m) from the front deck to the engine deck, its front plate leaning
 *  back, the upper side edges cut in to the roof; the 75/18 in its round ball mount right of centre, the driver's visor on
 *  the left, a periscope at the front right, the roof doors; head lamps on the front corners, a jerrycan on each side, the
 *  spare road wheel on the tail. The aerial and the roof machine gun are left off (not in the published height). */
function buildSemovente(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  m13Chassis(M, K);
  // ---- casemate: rings front to rear of its half section [y, z] (deck, top of the side, roof edge), the front leaning back
  const xf = z => 1.18 - ((z - 1.15) * 0.08) / 0.65, half = (hw, hs, zr, zs = 1.64) => [[hw, 1.15], [hw, zs], [hs, zr]];
  const ring = (x, h) => [...h, ...[...h].reverse().map(([y, z]) => [-y, z])].map(([y, z]) => [x ?? xf(z), y, z]);
  rings(M, [ring(null, half(0.9, 0.5, 1.8)), ring(1.04, half(0.96, 0.55, 1.795)), ring(-0.52, half(0.96, 0.68, 1.74))], hull);
  const gy = -0.09, gz = 1.53;
  lathe(M, 'x', [xf(gz) - 0.02, gy, gz], [[0, 0], [0, 0.32], [0.04, 0.32], [0.05, 0.22], [0.1, 0.2], [0.12, 0.12], [0.17, 0.1], [0.17, 0]], 20, hull);   // ball mount
  barrel(M, [xf(gz) + 0.15, gy, gz], [[0.5, 0.06], [0.24, 0.075]], K.gun);                                                 // 75/18 and its muzzle
  lathe(M, 'x', [2.035, gy, gz], [[0, 0], [0, 0.05], [0.01, 0.05], [0.01, 0]], 10, dark);
  const fp = (y, z, d) => [xf(z) + d, y, z];
  M.hex8([fp(0.14, 1.4, 0), fp(0.5, 1.4, 0), fp(0.5, 1.58, -0.01), fp(0.14, 1.58, -0.01), fp(0.14, 1.4, 0.04), fp(0.5, 1.4, 0.04), fp(0.5, 1.58, 0.03), fp(0.14, 1.58, 0.03)], hull);   // driver's visor
  M.box(xf(1.49) + 0.035, xf(1.49) + 0.045, 0.2, 0.44, 1.47, 1.51, dark);
  lathe(M, 'z', [0.98, -0.42, 1.79], [[0, 0], [0, 0.06], [0.04, 0.06], [0.06, 0.045], [0.07, 0]], 10, hull);              // periscope
  for (const f of [1, -1]) {
    M.box(-0.4, 0.85, f > 0 ? 0.03 : -0.62, f > 0 ? 0.62 : -0.03, 1.765, 1.8, hull);                                    // roof doors, raised a little
    for (const x of [-0.2, 0.6]) M.box(x - 0.05, x + 0.05, f * 0.04 - 0.02, f * 0.04 + 0.02, 1.8, 1.825, dark);          // their hinges
    M.box(1.02, 1.1, f * 0.96 - 0.03, f * 0.96 + 0.06, 1.44, 1.5, dark); lamp(M, K, 1.1, f * 1.01, 1.47, 0.06);          // head lamps on brackets
    M.box(-0.32, -0.08, f > 0 ? 0.96 : -1.1, f > 0 ? 1.1 : -0.96, 1.22, 1.58, hull);                                     // jerrycan
    M.box(-0.24, -0.16, f > 0 ? 1.1 : -1.115, f > 0 ? 1.115 : -1.1, 1.52, 1.56, dark);
  }
  // tail: the spare road wheel on the sloped plate
  lathe(M, 'x', [-2.12, 0.5, 1.05], [[0, 0.11], [0, 0.15], [0.09, 0.15], [0.09, 0.11]], 20, K.tyre);
  lathe(M, 'x', [-2.12, 0.5, 1.05], [[0, 0], [0, 0.11], [-0.03, 0.08], [-0.04, 0.03], [-0.04, 0]], 16, hull);
  M.box(-2.04, -1.98, 0.47, 0.53, 0.96, 1.14, dark);
  return M;
}

/** Carro Armato P26/40: 5.80 (over the gun) × 2.80 × 2.50 m (en.wikipedia "P26/40 tank"; the War'tist drawing's scale bar
 *  gives 5.77 m over the gun, 5.47 m over the tracks). Positions measured on the user's 4-view blueprint at that length
 *  (76.2 px/m; its width comes out 2.72 m, so the tracks and guards are set 4 cm further out to the published 2.80 m),
 *  checked on the War'tist side view and the user's model render: drive sprocket ahead, idler behind, eight twin road
 *  wheels a side in two leaf-sprung bogies, the return run hidden behind the long side skirts with their stowage rails;
 *  the superstructure with the sloped front plate, the driver's visor and the spare-track frames on its sides, running
 *  back into the sloped engine deck with its grilles; the silencers on the rear guards, the spare road wheel on the tail;
 *  the turret with the 75/34 in its rounded mantlet, the roof hatch with its loop and two periscopes. No hull MG (the
 *  P40 had none); the aerial and the anti-aircraft MG are left off (not in the published height). */
function buildP26(P) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  const links = M.mat([104, 106, 102], { spec: 0.25, noise: 0.6 });
  // ---- running gear: a 0.40 m link track round the sprocket, idler, rollers and road wheels
  const yc = 1.18, tw = 0.4, R = 0.17, rz = 0.268;
  const road = [1.66, 1.11, 0.78, 0.22, -0.27, -0.8, -1.15, -1.7];
  const sprocket = { x: 2.3, z: 0.8, r: 0.33 }, idler = { x: -2.37, z: 0.63, r: 0.27 };
  const topRun = x => idler.z + idler.r + ((x - idler.x) * (sprocket.z + sprocket.r - idler.z - idler.r)) / (sprocket.x - idler.x);
  const rollers = [1.4, 0.0, -1.3].map(x => ({ x, z: topRun(x) - 0.12, r: 0.12 }));
  const tyreRing = (x, y, z, r0, r1, wd, f) => lathe(M, 'y', [x, y, z], [[-wd / 2 * f, r0], [-wd / 2 * f, r1], [wd / 2 * f, r1], [wd / 2 * f, r0]], 20, K.tyre);
  for (const f of [1, -1]) {
    const y = f * yc;
    linkTrack(M, [sprocket, idler, ...rollers, ...road.map(x => ({ x, z: rz, r: R }))], y, tw, 0.07, 0.14, links);
    for (const x of road) for (const o of [0.1, -0.1]) { tyreRing(x, y + o, rz, 0.125, R, 0.13, f); disc(M, K, x, y + o, rz, 0.125, 0.125, f, 6, 0.02); }   // twin road wheels
    for (const r of rollers) { tyreRing(r.x, y, r.z, 0.09, r.r, 0.16, f); disc(M, K, r.x, y, r.z, 0.09, 0.15, f, 5, 0.02); }                              // return rollers
    disc(M, K, sprocket.x, y, sprocket.z, 0.3, 0.2, f, 10, 0.06);                                                       // drive sprocket and its 18 teeth
    for (let k = 0; k < 18; k++) { const t = (k * 2 * Math.PI) / 18, Q = (r, w, yy) => [sprocket.x + Math.cos(t) * r - Math.sin(t) * w, yy, sprocket.z + Math.sin(t) * r + Math.cos(t) * w];
      M.hex8([Q(0.28, -0.035, y - 0.07), Q(0.35, -0.014, y - 0.07), Q(0.35, 0.014, y - 0.07), Q(0.28, 0.035, y - 0.07), Q(0.28, -0.035, y + 0.07), Q(0.35, -0.014, y + 0.07), Q(0.35, 0.014, y + 0.07), Q(0.28, 0.035, y + 0.07)], hull); }
    disc(M, K, idler.x, y, idler.z, 0.25, 0.2, f, 0, 0.05);                                                              // idler with its five spoke openings
    for (let k = 0; k < 5; k++) { const t = (k * 2 * Math.PI) / 5 + 0.3, cx = idler.x + Math.cos(t) * 0.15, cz = idler.z + Math.sin(t) * 0.15;
      M.box(cx - 0.045, cx + 0.045, f > 0 ? y + 0.125 : y - 0.13, f > 0 ? y + 0.13 : y - 0.125, cz - 0.045, cz + 0.045, dark); }
    for (const i of [0, 4]) {                                                                                           // bogies
      const c = (road[i + 1] + road[i + 2]) / 2;
      M.hex8([[c - 0.34, f * 0.9, 0.4], [c + 0.34, f * 0.9, 0.4], [c + 0.18, f * 0.9, 0.66], [c - 0.18, f * 0.9, 0.66], [c - 0.34, f * (yc + 0.02), 0.4], [c + 0.34, f * (yc + 0.02), 0.4], [c + 0.18, f * (yc + 0.02), 0.66], [c - 0.18, f * (yc + 0.02), 0.66]], hull);
      for (let k = 0; k < 6; k++) { const h = 0.5 - k * 0.065; M.box(c - h, c + h, y - 0.08, y + 0.08, 0.6 + k * 0.026, 0.624 + k * 0.026, dark); }   // leaf spring
      for (const [w0, w1, s] of [[road[i], road[i + 1], 1], [road[i + 2], road[i + 3], -1]]) {
        const mid = (w0 + w1) / 2, yo = y + f * 0.19;
        M.hex8([[w0, yo - 0.012, rz - 0.045], [w1, yo - 0.012, rz - 0.045], [w1, yo - 0.012, rz + 0.045], [w0, yo - 0.012, rz + 0.045], [w0, yo + 0.012, rz - 0.045], [w1, yo + 0.012, rz - 0.045], [w1, yo + 0.012, rz + 0.045], [w0, yo + 0.012, rz + 0.045]], hull);   // rocker
        lathe(M, 'y', [mid, yo, rz + 0.07], [[-0.015 * f, 0], [-0.015 * f, 0.06], [0.015 * f, 0.06], [0.015 * f, 0]], 10, hull);                              // its pivot
        v5Rod(M, [mid, yo, rz + 0.07], [c + s * 0.47, y + f * 0.06, 0.6], 0.03, dark, 6);                                                               // shackle up to the spring end
      }
    }
  }
  // ---- hull between the tracks (±0.90, belly 0.38 m): the nose plates, the deck at 1.30, the tail plate
  loft(M, [[2.74, [[0.86, 0.95], [0.86, 1.2]]], [2.6, [[0.9, 0.58], [0.9, 1.25]]], [2.25, [[0.9, 0.38], [0.9, 1.3]]], [-2.45, [[0.9, 0.38], [0.9, 1.3]]],
    [-2.72, [[0.9, 0.55], [0.9, 1.3]]]], hull);
  // track guards: the plate over each track and the long side skirt hanging off its outer edge over the return run
  const gt = x => (x > 2.41 ? 1.29 - (x - 2.41) * 0.33 : 1.29 - ((2.41 - x) * 0.2) / 5.12), gb = x => (x > 2.34 ? 0.89 + (x - 2.34) * 0.81 : 0.89 - ((2.34 - x) * 0.19) / 4.89);
  const gx = [2.71, 2.41, 1.0, -0.6, -2.0, -2.71];
  const top = gx.map(x => [x, gt(x)]);
  sides(M, [...top, ...[...top].reverse().map(([x, z]) => [x, z - 0.025])], 0.9, 1.39, hull);
  sides(M, [...top, ...[-2.71, -1.0, 0.5, 2.0].map(x => [x, gb(x)]), [2.34, 0.89]], 1.36, 1.39, hull);
  for (const x of [1.95, 0.6, -0.45, -1.55]) for (const f of [1, -1]) M.box(x - 0.02, x + 0.02, f > 0 ? 1.39 : -1.4, f > 0 ? 1.4 : -1.39, gb(x) + 0.03, gt(x) - 0.02, dark);   // skirt panel joints
  for (const z of [0.03, 0.17]) for (const f of [1, -1]) v5Rod(M, [2.2, f * 1.398, gt(2.2) - z - 0.08], [-2.55, f * 1.398, gt(-2.55) - z - 0.08], 0.01, dark, 5);   // stowage rails
  // superstructure and engine deck: sides leaning in, the front plate sloped back, the deck falling to the tail
  loft(M, [[1.71, [[1.0, 1.3], [1.0, 1.32]]], [1.34, [[1.0, 1.3], [0.92, 1.72]]], [-0.57, [[1.0, 1.3], [0.92, 1.72]]], [-2.6, [[1.0, 1.3], [0.92, 1.45]]],
    [-2.72, [[1.0, 1.3], [0.92, 1.31]]]], hull);
  const fx = z => 1.71 - ((z - 1.3) * 0.37) / 0.42, fp = (y, z, d) => [fx(z) + d * 0.75, y, z + d * 0.66];
  const onFront = (y0, y1, z0, z1, d0, d1, m) => M.hex8([fp(y0, z0, d0), fp(y1, z0, d0), fp(y1, z1, d0), fp(y0, z1, d0), fp(y0, z0, d1), fp(y1, z0, d1), fp(y1, z1, d1), fp(y0, z1, d1)], m);
  onFront(0.2, 0.66, 1.36, 1.6, 0, 0.05, hull); onFront(0.28, 0.58, 1.46, 1.5, 0.05, 0.06, dark);                    // driver's visor and slit
  onFront(-0.66, -0.2, 1.36, 1.56, 0, 0.02, hull);                                                                    // the radio operator's plate
  // spare-track frames on the superstructure sides: four a side, each with its cross bars
  const sy = z => 1.0 - ((z - 1.3) * 0.08) / 0.42;
  for (const f of [1, -1]) for (const [a, b] of [[0.9, 1.23], [0.24, 0.57], [-0.11, 0.18], [-0.48, -0.22]]) {
    const P3 = (x, z) => [x, f * (sy(z) + 0.01), z];   // the rods lie against the plate
    for (const [p, q] of [[[a, 1.36], [b, 1.36]], [[a, 1.66], [b, 1.66]], [[a, 1.36], [a, 1.66]], [[b, 1.36], [b, 1.66]], [[a, 1.38], [b, 1.64]], [[b, 1.38], [a, 1.64]]]) v5Rod(M, P3(...p), P3(...q), 0.012, dark, 5);
  }
  // front: tow hooks, the transmission hatch, head lamps on the guards
  for (const f of [1, -1]) { lathe(M, 'x', [2.66, f * 0.67, 0.9], [[0, 0], [0, 0.05], [0.12, 0.05], [0.12, 0]], 8, dark); lamp(M, K, 2.2, f * 1.25, gt(2.2) + 0.1, 0.08); v5Rod(M, [2.2, f * 1.25, gt(2.2) - 0.01], [2.2, f * 1.25, gt(2.2) + 0.05], 0.02, dark, 8); }   // lamp on its stalk
  M.box(1.92, 2.3, 0.22, 0.6, 1.3, 1.315, hull); M.box(2.0, 2.06, 0.36, 0.46, 1.315, 1.33, dark);
  // engine deck: the radiator grille between the angled plates, the rear grille, filler cap; silencers on the rear guards
  const dz = x => 1.72 - ((-0.57 - x) * 0.27) / 2.03, onDeck = (x0, x1, y0, y1, h, m) => M.hex8([[x0, y0, dz(x0)], [x1, y0, dz(x1)], [x1, y1, dz(x1)], [x0, y1, dz(x0)], [x0, y0, dz(x0) + h], [x1, y0, dz(x1) + h], [x1, y1, dz(x1) + h], [x0, y1, dz(x0) + h]], m);
  onDeck(-1.85, -0.8, -0.5, 0.5, 0.012, dark); onDeck(-2.38, -1.9, -0.86, 0.86, 0.012, dark);
  for (let k = 0; k < 12; k++) { const y = -0.46 + k * 0.084; onDeck(-1.83, -0.82, y - 0.012, y + 0.012, 0.035, hull); }
  for (let k = 0; k < 9; k++) { const x = -1.93 - k * 0.05; onDeck(x - 0.012, x + 0.012, -0.84, 0.84, 0.035, hull); }
  for (const f of [1, -1]) {
    lathe(M, 'x', [-1.8, f * 1.12, gt(-1.45) + 0.12], [[0, 0], [0, 0.1], [0.7, 0.1], [0.7, 0]], 14, dark);
    for (const x of [-1.7, -1.25]) M.box(x, x + 0.04, f * 1.08, f * 1.16, gt(x), gt(x) + 0.12, hull);
  }
  // tail: the spare road wheel, tow pintle, the louvred plate under the deck edge
  lathe(M, 'x', [-2.8, -0.28, 1.12], [[0, 0.13], [0, R], [0.1, R], [0.1, 0.13]], 20, K.tyre);
  lathe(M, 'x', [-2.8, -0.28, 1.12], [[0, 0], [0, 0.13], [-0.01, 0.1], [-0.02, 0.03], [-0.02, 0]], 16, hull);
  M.box(-2.76, -2.66, -0.88, 0.88, 1.3, 1.33, dark);
  M.box(-2.78, -2.72, -0.1, 0.1, 0.6, 0.72, dark); v5Rod(M, [-2.78, 0, 0.66], [-2.82, 0, 0.66], 0.03, dark, 6);
  // ---- turret (ring centre x 0.3): faceted, its sides and rear leaning in; the rounded mantlet with the 75/34
  lathe(M, 'z', [0.3, 0, 1.7], [[0, 0], [0, 0.85], [0.04, 0.85], [0.04, 0]], 28, hull);
  M.grp = 1;
  const lo = [[1.3, 0.55], [0.95, 0.92], [0.2, 0.95], [-0.45, 0.8], [-0.72, 0.45]];
  const hi = [[1.14, 0.45], [0.85, 0.63], [0.2, 0.65], [-0.25, 0.55], [-0.36, 0.3]];
  const mix = k => plan(lo.map(([x, y], i) => [x + (hi[i][0] - x) * k, y + (hi[i][1] - y) * k]));
  v5Stack(M, [[1.72, mix(0)], [2.28, mix(0.93)], [2.32, mix(1)]], hull);
  lathe(M, 'y', [1.18, 0, 2.0], [[-0.42, 0], [-0.42, 0.22], [0.42, 0.22], [0.42, 0]], 18, hull);                     // mantlet
  barrel(M, [1.4, 0, 2.01], [[0.45, 0.085], [1.1, 0.058], [0.07, 0.068]], K.gun);                                   // 75/34
  barrel(M, [1.36, 0.27, 1.97], [[0.12, 0.022]], K.gun, 8);                                                           // coaxial Breda 38
  for (const y of [0.21, -0.21]) lathe(M, 'z', [1.3, y, 1.82], [[0, 0], [0, 0.075], [0.36, 0.075], [0.36, 0]], 12, hull);   // the mantlet's two lobes
  for (const f of [1, -1]) lathe(M, 'y', [0.15, f * 0.83, 1.95], [[0, 0], [0, 0.05], [0.035 * f, 0.045], [0.035 * f, 0]], 10, dark);   // pistol ports
  for (const [x, y] of [[0.9, -0.46], [0.9, 0.39]]) M.box(x - 0.08, x + 0.08, y - 0.07, y + 0.07, 2.3, 2.4, hull);  // periscope hoods
  M.box(0.32, 0.8, -0.28, 0.28, 2.32, 2.35, hull); M.box(0.3, 0.82, -0.3, 0.3, 2.315, 2.33, dark);                   // roof hatch
  for (const f of [1, -1]) v5Rod(M, [0.57, f * 0.08, 2.35], [0.57, f * 0.08, 2.46], 0.015, dark, 5);
  v5Rod(M, [0.57, -0.08, 2.46], [0.57, 0.08, 2.46], 0.015, dark, 5);                                                   // its loop
  M.grp = 0;
  return M;
}

/** Carro Armato L6/40: 3.78 × 1.92 × 2.03 m (en.wikipedia "L6/40 tank"). Positions measured on the user's 4-view blueprint
 *  at 124.5 px/m (its tracks 3.75 m, width 1.90 m, periscope top 2.05 m; the 20 mm gun adds 0.09 m ahead) and checked on
 *  the user's second 4-view: drive sprocket ahead, the idler low behind, four road wheels a side in two swing-arm bogies,
 *  two small rollers ahead of the idler and one behind the sprocket, three return rollers; the box hull with the sponsons
 *  over the tracks, the glacis falling to the nose, the low engine deck with its grilles and hatches and the round access
 *  hatch on the tail; the one-man octagonal turret offset to the left with the Breda 35 (or, `flame`, the flame projector
 *  in its place) and the coaxial Breda 38. The aerial is left off (it is not in the published height). */
function buildL6(P, flame = false) {
  const M = new Mesh(), K = v112Mats(M, P), hull = K.hull, dark = K.dark;
  const links = M.mat([104, 106, 102], { spec: 0.25, noise: 0.6 });
  // a curved casting through points [x, z] (the suspension arms), y0 … y1 wide, 2t thick
  const arch = (pts, y0, y1, t) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    const Q = (p, s, y) => [p[0] + n[0] * s, y, p[1] + n[1] * s]; M.hex8([Q(a, -t, y0), Q(b, -t, y0), Q(b, t, y0), Q(a, t, y0), Q(a, -t, y1), Q(b, -t, y1), Q(b, t, y1), Q(a, t, y1)], hull); } };
  const bez = (p, c, q, n = 6) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [0, 1].map(i => (1 - t) ** 2 * p[i] + 2 * t * (1 - t) * c[i] + t * t * q[i]); });
  const tyre = (x, y, z, r0, r1, wd) => lathe(M, 'y', [x, y, z], [[-wd / 2, r0], [-wd / 2, r1], [wd / 2, r1], [wd / 2, r0]], 20, K.tyre);
  // ---- running gear: a 0.26 m plate track; four twin road wheels on two bogies, each bogie on an arched arm from a hub
  // on the hull side; the toothed sprocket ahead, the large idler at the tail down on the ground run, three return rollers
  const yc = 0.756, tw = 0.26, rz = 0.24, road = [0.859, 0.33, -0.237, -0.763], bogies = [0.595, -0.5];
  const sprocket = { x: 1.543, z: 0.617, r: 0.207 }, idler = { x: -1.7, z: 0.315, r: 0.265 };
  const rollers = [{ x: 1.069, z: 0.718, r: 0.0975 }, { x: 0.057, z: 0.681, r: 0.0975 }, { x: -0.939, z: 0.64, r: 0.0975 }];
  const hubs = [[1.22, 0.45, 0.085], [-1.09, 0.4, 0.08], [-1.33, 0.39, 0.065]];
  for (const f of [1, -1]) {
    const y = f * yc, yo = y + f * 0.125;
    linkTrack(M, [sprocket, idler, ...rollers, ...road.map(x => ({ x, z: rz, r: 0.19 }))], y, tw, 0.022, 0.09, links);
    for (const x of road) { for (const d of [-0.06, 0.06]) tyre(x, f * 0.767 + d, rz, 0.15, 0.204, 0.085); disc(M, K, x, f * 0.767, rz, 0.15, 0.2, f, 6, 0.025); }
    for (const r of rollers) { tyre(r.x, y, r.z, 0.06, r.r, 0.1); disc(M, K, r.x, y, r.z, 0.06, 0.12, f, 0, 0.015); lathe(M, 'y', [r.x, f * 0.585, r.z], [[0, 0], [0, 0.03], [y - f * 0.585, 0.03], [y - f * 0.585, 0]], 8, dark); }
    // bogies: the plate from hub to hub over the bogie pivot, the arched arm up from the pivot and over to its hub
    for (const [k, bx] of bogies.entries()) {
      const a = road[k * 2], b = road[k * 2 + 1];
      for (const [p, q] of [[a, bx], [bx, b]]) { const za = p === bx ? 0.33 : rz, zb = q === bx ? 0.33 : rz;
        M.hex8([[p, yo - 0.02, za - 0.055], [q, yo - 0.02, zb - 0.055], [q, yo - 0.02, zb + 0.055], [p, yo - 0.02, za + 0.055], [p, yo + 0.02, za - 0.055], [q, yo + 0.02, zb - 0.055], [q, yo + 0.02, zb + 0.055], [p, yo + 0.02, za + 0.055]], hull); }
      lathe(M, 'y', [bx, f * 0.585, 0.33], [[0, 0], [0, 0.055], [yo - f * 0.585, 0.055], [yo - f * 0.585, 0]], 12, hull);
      arch(k === 0 ? bez([bx, 0.33], [0.8, 0.78], [1.22, 0.45]) : bez([bx, 0.33], [-0.72, 0.8], [-1.09, 0.4]), y - 0.1, y + 0.1, 0.035);
    }
    for (const [x, z, r] of hubs) lathe(M, 'y', [x, f * 0.585, z], [[0, 0], [0, r], [yo - f * 0.585, r], [yo - f * 0.585, 0]], 14, hull);
    M.hex8([[-1.33, yo - 0.02, 0.34], [idler.x, yo - 0.02, idler.z - 0.05], [idler.x, yo - 0.02, idler.z + 0.05], [-1.33, yo - 0.02, 0.44], [-1.33, yo + 0.02, 0.34], [idler.x, yo + 0.02, idler.z - 0.05], [idler.x, yo + 0.02, idler.z + 0.05], [-1.33, yo + 0.02, 0.44]], hull);   // idler crank
    // sprocket with 13 teeth through the track, the final drive behind it; the idler with its oval openings
    disc(M, K, sprocket.x, f * 0.74, sprocket.z, 0.2, 0.15, f, 8, 0.05);
    lathe(M, 'y', [sprocket.x, f * 0.585, sprocket.z], [[0, 0], [0, 0.13], [f * 0.08, 0.13], [f * 0.08, 0]], 14, dark);
    for (let k = 0; k < 13; k++) { const t = (k * 2 * Math.PI) / 13, Q = (r, w, yy) => [sprocket.x + Math.cos(t) * r - Math.sin(t) * w, yy, sprocket.z + Math.sin(t) * r + Math.cos(t) * w];
      M.hex8([Q(0.19, -0.03, y - 0.04), Q(0.262, -0.012, y - 0.04), Q(0.262, 0.012, y - 0.04), Q(0.19, 0.03, y - 0.04), Q(0.19, -0.03, y + 0.04), Q(0.262, -0.012, y + 0.04), Q(0.262, 0.012, y + 0.04), Q(0.19, 0.03, y + 0.04)], hull); }
    disc(M, K, idler.x, y, idler.z, 0.265, 0.17, f, 0, 0.04);
    for (let k = 0; k < 8; k++) { const t = (k * Math.PI) / 4, cx = idler.x + Math.cos(t) * 0.18, cz = idler.z + Math.sin(t) * 0.18;
      M.box(cx - 0.025, cx + 0.025, f > 0 ? y + 0.085 : y - 0.09, f > 0 ? y + 0.09 : y - 0.085, cz - 0.04, cz + 0.04, dark); }
  }
  // ---- hull, ±0.585 between the tracks: the nose and the glacis rising to the fighting compartment, the belly at 0.30 m;
  // the engine bay behind at 1.36 m; the radiator grille over the tail an arch falling to the sides and to the rear plate
  const gl = x => 1.0 - ((x - 0.74) * 0.165) / 0.905;   // the glacis: 1.00 m at the compartment, 0.835 m at the nose
  loft(M, [[1.645, [[0.585, 0.44], [0.585, gl(1.645)]]], [1.45, [[0.585, 0.3], [0.585, gl(1.45)]]], [0.74, [[0.585, 0.3], [0.585, 1.0]]], [-0.53, [[0.585, 0.3], [0.585, 1.0]]]], hull);
  loft(M, [[-0.53, [[0.585, 0.3], [0.585, 1.36]]], [-1.3, [[0.585, 0.3], [0.585, 1.36]]]], hull);
  // the arch: per ring [x, belly, edge height, rise to the crown], across each half at y 0.585, 0.42, 0.2, 0 (6 facets wide)
  const AR = [[-1.3, 0.3, 1.22, 0.14], [-1.45, 0.33, 1.21, 0.12], [-1.6, 0.36, 1.18, 0.1], [-1.7, 0.4, 1.14, 0.07], [-1.76, 0.44, 1.1, 0.05]];
  const AY = [0.585, 0.42, 0.2, 0], AF = [0, 0.6, 0.93, 1];
  loft(M, AR.map(([x, b, e, h]) => [x, [[0.585, b], ...AY.map((y, i) => [y, e + h * AF[i]])]]), hull);
  const archZ = (x, y) => { const i = Math.min(AR.length - 2, AR.findIndex(r => r[0] < x) - 1), [xa, , ea, ha] = AR[Math.max(0, i)], [xb, , eb, hb] = AR[Math.max(0, i) + 1];
    const t = (x - xa) / (xb - xa), e = ea + (eb - ea) * t, h = ha + (hb - ha) * t, a = Math.abs(y), j = AY.findIndex((v, k) => a >= AY[k + 1]);
    return e + h * (AF[j] + ((AF[j + 1] - AF[j]) * (AY[j] - a)) / (AY[j] - AY[j + 1])); };
  // fighting compartment over the tracks (±0.80), its front corners cut back, the roof at 1.50 m
  v5Stack(M, [[0.98, plan([[0.74, 0.62], [0.6, 0.8], [-0.53, 0.8]])], [1.5, plan([[0.74, 0.62], [0.6, 0.8], [-0.53, 0.8]])]], hull);
  M.box(0.74, 0.79, -0.45, -0.07, 1.1, 1.31, hull); M.box(0.79, 0.795, -0.4, -0.12, 1.2, 1.24, dark);                 // driver's visor
  for (const f of [1, -1]) lamp(M, K, 0.645, f * 0.74, 1.229, 0.075);                                                  // lamps on the cut corners
  M.box(-0.25, 0.44, -0.82, -0.8, 0.95, 1.39, hull); v5Rod(M, [0.3, -0.83, 1.1], [0.3, -0.83, 1.25], 0.01, dark, 5);   // side door, right
  M.hex8([[1.15, -0.386, gl(1.15)], [1.49, -0.386, gl(1.49)], [1.49, 0.386, gl(1.49)], [1.15, 0.386, gl(1.15)], [1.15, -0.386, gl(1.15) + 0.025], [1.49, -0.386, gl(1.49) + 0.025], [1.49, 0.386, gl(1.49) + 0.025], [1.15, 0.386, gl(1.15) + 0.025]], hull);   // glacis hatch
  for (const f of [1, -1]) lathe(M, 'x', [1.64, f * 0.4, 0.6], [[0, 0], [0, 0.04], [0.1, 0.04], [0.1, 0]], 8, dark);      // tow hooks
  lathe(M, 'z', [1.67, 0, 0.82], [[0, 0.03], [0, 0.06], [0.02, 0.06], [0.02, 0.03]], 10, dark);                         // tow eye
  // track guards ±0.585 … 0.918: flat at 0.98 m to behind the compartment, then down over the idler; a lip on the outer edge
  for (const f of [1, -1]) {
    const [a, b] = f > 0 ? [0.585, 0.918] : [-0.918, -0.585], e = f * 0.918;
    M.box(-0.5, 1.69, a, b, 0.96, 0.98, hull); M.box(-0.5, 1.69, e - 0.01, e + 0.01, 0.9, 0.98, hull);
    M.hex8([[-1.6, a, 0.8], [-0.5, a, 0.96], [-0.5, a, 0.98], [-1.6, a, 0.82], [-1.6, b, 0.8], [-0.5, b, 0.96], [-0.5, b, 0.98], [-1.6, b, 0.82]], hull);
    M.hex8([[-1.75, a, 0.68], [-1.6, a, 0.8], [-1.6, a, 0.82], [-1.75, a, 0.7], [-1.75, b, 0.68], [-1.6, b, 0.8], [-1.6, b, 0.82], [-1.75, b, 0.7]], hull);   // ends at the rear plate
    // the hand rail hanging from the guard, the stowage box behind the compartment
    for (const x of [0.23, -0.2]) v5Rod(M, [x, f * 0.935, 0.97], [x, f * 0.935, 0.52], 0.012, dark, 5);
    v5Rod(M, [0.23, f * 0.935, 0.52], [-0.2, f * 0.935, 0.52], 0.012, dark, 5);
    M.box(-0.958, -0.497, f > 0 ? 0.594 : -0.87, f > 0 ? 0.87 : -0.594, 0.97, 1.21, hull);
  }
  // left guard: the spare road wheel, the pick and shovel ahead; right guard: the silencer, the fire extinguisher ahead
  for (const d of [-0.06, 0.06]) tyre(-1.49, 0.751 + d, 1.03, 0.15, 0.204, 0.085);
  disc(M, K, -1.49, 0.751, 1.03, 0.15, 0.2, 1, 6, 0.025);
  for (const [y, r] of [[0.687, 0.014], [0.811, 0.02]]) v5Rod(M, [0.72, y, 1.0], [1.58, y, 1.0], r, K.wood, 6);
  lathe(M, 'x', [-1.65, -0.758, 1.03], [[0, 0], [0, 0.06], [0.06, 0.09], [0.6, 0.09], [0.66, 0.06], [0.66, 0]], 12, dark);   // silencer behind the box
  lathe(M, 'x', [-1.83, -0.758, 1.03], [[0, 0.025], [0, 0.04], [0.18, 0.035], [0.18, 0]], 10, dark);
  for (const x of [-1.1, -1.5]) M.box(x - 0.02, x + 0.02, -0.8, -0.72, 0.8 + ((x + 1.6) * 0.16) / 1.1, 0.96, dark);   // its straps
  lathe(M, 'z', [0.943, -0.749, 0.98], [[0, 0], [0, 0.06], [0.2, 0.06], [0.22, 0.03], [0.22, 0]], 10, hull);
  // engine deck: the two louvred hatches, the louvred grilles falling to the tail, the folded aerial along the right
  for (const [y0, y1, x0, x1] of [[-0.065, 0.585, -1.1, -0.49], [-0.6, -0.11, -1.1, -0.58]]) {
    M.box(x0, x1, y0, y1, 1.36, 1.4, hull);
    for (let k = 0; k < 7; k++) { const y = y0 + 0.08 + k * ((y1 - y0 - 0.16) / 6); M.box(x0 + 0.12, x1 - 0.12, y - 0.012, y + 0.012, 1.4, 1.42, dark); }
  }
  for (const f of [1, -1]) for (let k = 0; k < 9; k++) for (let i = 0; i < 3; i++) {   // grille slats following the arch
    const x = -1.34 - k * 0.04, ya = f * [0.04, 0.2, 0.42][i], yb = f * [0.2, 0.42, 0.55][i], za = archZ(x, ya), zb = archZ(x, yb);
    M.hex8([[x - 0.012, ya, za], [x + 0.012, ya, za], [x + 0.012, ya, za + 0.02], [x - 0.012, ya, za + 0.02], [x - 0.012, yb, zb], [x + 0.012, yb, zb], [x + 0.012, yb, zb + 0.02], [x - 0.012, yb, zb + 0.02]], dark); }
  v5Rod(M, [0.36, -0.6, 1.53], [-1.14, -0.6, 1.53], 0.012, dark, 5); M.box(-1.16, -1.1, -0.62, -0.58, 1.36, 1.53, dark);
  // tail: the round fan cover under the arch, bevelled to a low cone, its handle; the tail lamp, the tow hitch
  lathe(M, 'x', [-1.76, 0, 0.78], [[0, 0], [0, 0.32], [-0.025, 0.32], [-0.045, 0.28], [-0.1, 0.12], [-0.11, 0.09], [-0.11, 0]], 16, hull);
  v5Rod(M, [-1.885, -0.07, 0.75], [-1.885, 0.07, 0.75], 0.014, dark, 5);
  lathe(M, 'x', [-1.76, 0.474, 0.993], [[0, 0], [0, 0.035], [-0.06, 0.035], [-0.06, 0]], 8, K.glass);
  M.box(-1.82, -1.74, -0.05, 0.05, 0.38, 0.46, dark);
  // ---- turret: octagonal, offset 0.18 m to the left (ring centre [0.13, 0.18]), sides leaning in, the round mantlet ahead
  const tc = [0.13, 0.18];
  lathe(M, 'z', [tc[0], tc[1], 1.5], [[0, 0], [0, 0.5], [0.02, 0.5], [0.02, 0]], 24, hull);
  M.grp = 1;
  const oct = (x0, x1, hy, c) => plan([[x1, hy - c], [x1 - c, hy], [x0 + c, hy], [x0, hy - c]]).map(([x, y]) => [x, y + tc[1]]);
  v5Stack(M, [[1.5, oct(-0.48, 0.66, 0.56, 0.2)], [1.91, oct(-0.36, 0.72, 0.43, 0.15)], [1.97, oct(-0.3, 0.3, 0.4, 0.12)]], hull);
  const gy = 0.182, gz = 1.734;
  lathe(M, 'y', [0.68, tc[1], gz], [[-0.24, 0], [-0.24, 0.14], [0.24, 0.14], [0.24, 0]], 16, hull);                 // mantlet
  if (flame) {
    barrel(M, [0.8, gy, gz], [[0.3, 0.06], [0.35, 0.035], [0.06, 0.045]], K.gun);                                     // flame projector
    lathe(M, 'x', [1.51, gy, gz], [[0, 0.02], [0, 0.03], [0.02, 0.03], [0.02, 0.02]], 10, dark);
  } else barrel(M, [0.8, gy, gz], [[0.47, 0.045], [0.725, 0.026]], K.gun);                                          // Breda 35, its jacket
  barrel(M, [0.78, 0.322, 1.698], [[0.08, 0.018]], K.gun, 8);                                                          // coaxial Breda 38
  M.box(-0.26, 0.18, tc[1] - 0.3, tc[1] + 0.25, 1.97, 1.996, hull); M.box(-0.27, 0.19, tc[1] - 0.31, tc[1] + 0.26, 1.965, 1.98, dark);   // roof hatch
  lathe(M, 'z', [-0.04, 0.5, 1.94], [[0, 0], [0, 0.06], [0.04, 0.06], [0.06, 0.045], [0.2, 0.035], [0.2, 0]], 10, hull);   // periscope
  M.hex8([[-0.49, tc[1] - 0.23, 1.55], [-0.49, tc[1] + 0.23, 1.55], [-0.38, tc[1] + 0.23, 1.92], [-0.38, tc[1] - 0.23, 1.92],
    [-0.465, tc[1] - 0.23, 1.55], [-0.465, tc[1] + 0.23, 1.55], [-0.355, tc[1] + 0.23, 1.92], [-0.355, tc[1] - 0.23, 1.92]], hull);   // rear hatch
  for (const f of [1, -1]) { M.box(0.0, 0.25, tc[1] + f * 0.51 - 0.008, tc[1] + f * 0.51 + 0.008, 1.66, 1.7, dark);     // vision slits
    lathe(M, 'y', [-0.2, tc[1] + f * 0.49, 1.7], [[0, 0], [0, 0.05], [f * 0.025, 0.045], [f * 0.025, 0]], 10, hull); }   // pistol ports
  M.grp = 0;
  return M;
}

export const BLUEPRINT_VEHICLES = {
  matilda: buildMatilda, humber: buildHumber, dingo: buildDingo, bishop: buildBishop, archer: buildArcher, churchill: buildChurchill, churchill_avre: P => buildChurchill(P, 'avre'), churchill_bp: P => buildChurchill(P, 'bp'), churchill_croc: P => buildChurchill(P, 'croc'), churchill_75: P => buildChurchill(P, '75'), churchill_na75: P => buildChurchill(P, 'na75'), churchill_cmd: P => buildChurchill(P, 'cmd'), churchill_arv: P => buildChurchill(P, 'arv'), centaur: buildCentaur, crusader: buildCrusader, crusader3: P => buildCrusader(P, 3), crusader_aa: P => buildCrusader(P, 'aa'),
  cmp15: P => buildCMP(P, 'gs'), lrdg: P => buildLRDG(P, 'mg'), lrdg_2pdr: P => buildLRDG(P, '2pdr'), cmp15_medical: P => buildCMP(P, 'medical'), cmp15_aa: P => buildCMP(P, 'aa'),
  sdkfz250: P => build250(P, 'mg'), sdkfz250_3: P => build250(P, 'radio'), sdkfz250_7: P => build250(P, 'mortar'), sdkfz250_9: P => build250(P, '20mm'),
  sdkfz7: P => build7(P, 'tractor'), sdkfz7_1: P => build7(P, 'flak'), sdkfz9: build9, sdkfz254: build254, r75: buildR75, sturmtiger: buildSturmtiger, wirbelwind: buildWirbelwind, m8_scott: buildM8Scott, m3_stuart: buildM3Stuart, m13_40: buildM13, semovente_75_18: buildSemovente, p26_40: buildP26, l6_40: P => buildL6(P), l6_40_flame: P => buildL6(P, true),
};
