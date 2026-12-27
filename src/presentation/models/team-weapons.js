// Team weapons (D7-2h, docs/art-direction.md §5.2): the crew-served weapon meshes of v214, ported from
// legacy/js/0400_17e_models-7-… and 0410_17e_models-8-… (each drawn there from the side, front and top drawings and
// photos named above its builder), without the crews: the squad's own soldiers stand at the slots in data/art/models.json.
// Model space as in bake.js (x forward, y left, z up, metres); the origin on the ground under the axle (towed guns), the
// tripod head (machine guns) or the base plate (mortars). A builder takes the gun's palette (paletteOf) and
// { crew (living men: the ammunition boxes and belt they set out), spread (0: trails closed, travelling), de (German
// mortar: GrW 34 tube) }.
import { Mesh } from './bake.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const neg = a => [-a[0], -a[1], -a[2]];
const v7 = {   // 3 × 3 rotations, row-major
  ry: t => [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)],
  mv: (R, p) => [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]],
};

/** A gun's palette from its side's paint (data/art/models.json paints): hull, dark, gun and wheel shades (v214's ratios). */
export const paletteOf = rgb => ({ hull: rgb, dark: rgb.map(v => Math.round(v * 0.7)), gun: rgb.map(v => Math.round(v * 0.68)), wheel: rgb.map(v => Math.round(v * 0.92)) });

/** The shared materials of a model (v214's set). */
const materials = (M, P) => ({
  hull: M.mat(P.hull, { spec: .08 }), dark: M.mat(P.dark, { spec: .05 }), gun: M.mat(P.gun, { spec: .22, noise: .5 }), wheel: M.mat(P.wheel, { spec: .12 }),
  trk: M.mat([50, 48, 44], { spec: .06, noise: 1.3 }), trkR: M.mat([64, 60, 54], { shadow: false, noise: 1.3 }), tyre: M.mat([30, 31, 33], { noise: .6 }),
  steel: M.mat([60, 62, 58], { spec: .3, noise: .5 }), black: M.mat([22, 24, 26], { shadow: false, noise: 0 }), glass: M.mat([168, 182, 178], { spec: .9, shadow: false, noise: 0 }),
  canvas: M.mat([104, 106, 80], { spec: .03, noise: 1.3 }), wood: M.mat([108, 82, 56], { spec: .03, noise: 1.3 }), seat: M.mat([72, 66, 50], { spec: .03, noise: 1.0 }),
  inner: M.mat([88, 92, 66], { spec: .03, noise: .8 }), grille: M.mat([34, 36, 38], { shadow: false, noise: .5 }), lamp: M.mat([120, 40, 34], { shadow: false }),
});

function pnRadial(M, cx, cz, a, r0, r1, w0, w1, y0, y1, m) {   // tapered tooth / spoke in the XZ plane, extruded along Y
  const dx = Math.cos(a), dz = Math.sin(a), tx = -dz, tz = dx, P = (r, w, y) => [cx + dx * r + tx * w, y, cz + dz * r + tz * w];
  M.hex8([P(r0, -w0 / 2, y0), P(r1, -w1 / 2, y0), P(r1, w1 / 2, y0), P(r0, w0 / 2, y0), P(r0, -w0 / 2, y1), P(r1, -w1 / 2, y1), P(r1, w1 / 2, y1), P(r0, w0 / 2, y1)], m);
}
// round rod (n-sided prism) between two arbitrary points
/** A tripod leg from its hinge h to its foot f with its foot pad box [x0, x1, y0, y1, z0, z1]; folded (spread 0, carried):
 *  swung in along the gun and lifted to just under the hinge, the pad moved with the foot. */
function leg(M, h, f, r, m, pad, fold) {
  const q = fold ? [f[0], f[1] * .15, h[2] - .08] : f, d = sub(q, f);
  rod(M, h, q, r, m, 6); M.box(pad[0] + d[0], pad[1] + d[0], pad[2] + d[1], pad[3] + d[1], pad[4] + d[2], pad[5] + d[2], m);
}
function rod(M, p, q, r, m, n = 6) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, a = d.map(t => t / l);
  let u = Math.abs(a[2]) < .9 ? [0, 0, 1] : [1, 0, 0]; u = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]]; const lu = Math.hypot(...u); u = u.map(t => t / lu);
  const v = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]];
  const ring = (c) => Array.from({ length: n }, (_, k) => { const t = k * 2 * Math.PI / n, cs = Math.cos(t) * r, sn = Math.sin(t) * r; return [c[0] + u[0] * cs + v[0] * sn, c[1] + u[1] * cs + v[1] * sn, c[2] + u[2] * cs + v[2] * sn]; });
  const A = ring(p), B = ring(q), mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; M.quad(A[k], A[j], B[j], B[k], m, mid); }
}
function polyline(M, pts, r, m, n = 6) { for (let i = 0; i + 1 < pts.length; i++) rod(M, pts[i], pts[i + 1], r, m, n); }
// ---------- shared helpers for the v93 tracked vehicles ----------
// convex planar polygon extruded by vector d (a plate of any orientation)
function slab(M, pts, d, m) {
  const n = pts.length, c = pts.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n, q[2] + p[2] / n], [0, 0, 0]), inside = [c[0] + d[0] / 2, c[1] + d[1] / 2, c[2] + d[2] / 2];
  const Q = pts.map(p => [p[0] + d[0], p[1] + d[1], p[2] + d[2]]), cq = [c[0] + d[0], c[1] + d[1], c[2] + d[2]];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; M.quad(pts[i], pts[j], Q[j], Q[i], m, inside);
    const fan = (A, cc) => { const u = [A[i][0] - cc[0], A[i][1] - cc[1], A[i][2] - cc[2]], v = [A[j][0] - cc[0], A[j][1] - cc[1], A[j][2] - cc[2]];
      let nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...nn) || 1; nn = nn.map(t => t / l);
      if (nn[0] * (cc[0] - inside[0]) + nn[1] * (cc[1] - inside[1]) + nn[2] * (cc[2] - inside[2]) < 0) nn = nn.map(t => -t); M.tri(cc, A[i], A[j], nn, nn, nn, m); };
    fan(pts, c); fan(Q, cq);
  }
}
// pneumatic road tyre with lugs, steel disc wheel with hub and nuts (axis along Y; f = +1 outer face toward +Y)
function tyre(M, x, y, z, R, w, f, tyre, wheel, dark, lugs = 22) {
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m), h = w / 2;
  L('y', [x, y, z], [[-h * f, 0], [-h * f, R * .60, wheel], [-h * f, R * .66, tyre], [-(h - .02) * f, R * .93, tyre], [-(h - .05) * f, R, tyre], [(h - .05) * f, R, tyre], [(h - .02) * f, R * .93, tyre], [h * f, R * .66, tyre],
    [h * f, R * .60, wheel], [(h - .03) * f, R * .56, wheel], [(h - .05) * f, R * .30, wheel], [(h - .02) * f, R * .22, wheel], [(h - .02) * f, 0, wheel]], 28, tyre);
  for (let k = 0; k < lugs; k++) { const a = k * 2 * Math.PI / lugs; pnRadial(M, x, z, a, R - .012, R + .018, .055, .05, y - (h - .04), y + (h - .04), tyre); }
  L('y', [x, y + (h - .02) * f, z], [[0, 0], [0, R * .20], [.025 * f, R * .17], [.045 * f, R * .10], [.045 * f, 0]], 14, dark);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + .3; L('y', [x + R * .26 * Math.cos(a), y + (h - .02) * f, z + R * .26 * Math.sin(a)], [[0, 0], [0, .013], [.014 * f, .013], [.014 * f, 0]], 5, dark); }
}
// convex polygon in XZ (side profile) extruded along Y
function extrudeXZ(M, poly, y0, y1, m) {
  const n = poly.length, c = [0, (y0 + y1) / 2, 0]; poly.forEach(p => { c[0] += p[0] / n; c[2] += p[1] / n; });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = poly[i], b = poly[j]; M.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], m, c); }
  for (const [y, ny] of [[y0, -1], [y1, 1]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.tri([c[0], y, c[2]], [poly[i][0], y, poly[i][1]], [poly[j][0], y, poly[j][1]], [0, ny, 0], [0, ny, 0], [0, ny, 0], m); }
}
// rotate + translate every triangle added since triangle index t0
function transform(M, t0, R, t) {
  for (let i = t0 * 9; i < M.P.length; i += 3) {
    const p = v7.mv(R, [M.P[i], M.P[i + 1], M.P[i + 2]]), n = v7.mv(R, [M.N[i], M.N[i + 1], M.N[i + 2]]);
    M.P[i] = p[0] + t[0]; M.P[i + 1] = p[1] + t[1]; M.P[i + 2] = p[2] + t[2]; M.N[i] = n[0]; M.N[i + 1] = n[1]; M.N[i + 2] = n[2];
  }
}
// tapered box beam from a to b (width w0 → w1 horizontally, height h0 → h1 vertically)
function beam(M, a, b, h0, h1, w0, w1, m) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, s = [-dy / l, dx / l];
  const C = (p, w, h, i, j) => [p[0] + s[0] * w / 2 * i, p[1] + s[1] * w / 2 * i, p[2] + h / 2 * j];
  M.hex8([C(a, w0, h0, -1, -1), C(b, w1, h1, -1, -1), C(b, w1, h1, 1, -1), C(a, w0, h0, 1, -1), C(a, w0, h0, -1, 1), C(b, w1, h1, -1, 1), C(b, w1, h1, 1, 1), C(a, w0, h0, 1, 1)], m);
}
// split trail: hinge (y = ±hy), length, end height, section, spade at sd along the trail; rate = half-spread (0 = closed, travel)
function trails(M, K, hx, hy, hz, len, ez, h0, h1, w, sd, spH, spW, sp, lunette) {
  for (const sy of [-1, 1]) {
    const d = [-Math.cos(sp), sy * Math.sin(sp)], s = [-d[1], d[0]], H = [hx, sy * hy, hz], E = [hx + d[0] * len, sy * hy + d[1] * len, ez];
    beam(M, H, E, h0, h1, w, w * .85, K.hull);
    const zA = hz + (ez - hz) * sd / len, x = hx + d[0] * sd, y = sy * hy + d[1] * sd, b = .14;
    slab(M, [[x + s[0] * spW, y + s[1] * spW, zA], [x - s[0] * spW, y - s[1] * spW, zA], [x - s[0] * spW + d[0] * b, y - s[1] * spW + d[1] * b, zA - spH], [x + s[0] * spW + d[0] * b, y + s[1] * spW + d[1] * b, zA - spH]], [-d[0] * .03, -d[1] * .03, 0], K.hull);
    rod(M, [E[0] - d[0] * .15, E[1] - d[1] * .15, ez + .06], [E[0] + d[0] * .20, E[1] + d[1] * .20, ez + .16], .022, K.dark, 5);   // handspike
    if (lunette && sy > 0) { rod(M, [E[0], E[1], ez], [E[0] + d[0] * lunette[0], E[1] + d[1] * lunette[0], lunette[1]], .035, K.dark, 6);
      M.lathe('y', [E[0] + d[0] * (lunette[0] + .06), E[1] + d[1] * (lunette[0] + .06), lunette[1]], [[-.02, .03], [-.02, .07], [.02, .07], [.02, .03], [-.02, .03]], 12, K.dark); }
  }
}
function spring(M, K, x, y, z0, z1, r) {
  M.lathe('z', [x, y, z0], [[0, 0], [0, r * .55], [z1 - z0, r * .55], [z1 - z0, 0]], 10, K.dark);
  for (let z = z0 + .03; z < z1 - .02; z += .045) M.lathe('z', [x, y, z], [[0, 0], [0, r], [.02, r], [.02, 0]], 10, K.dark);
}
function jack(M, K, x, y, zAxle) {
  M.hex8([[x - .15, y - .13, 0], [x + .15, y - .13, 0], [x + .15, y + .13, 0], [x - .15, y + .13, 0], [x - .05, y - .05, .24], [x + .05, y - .05, .24], [x + .05, y + .05, .24], [x - .05, y + .05, .24]], K.hull);
  rod(M, [x, y, .22], [x, y, zAxle - .04], .03, K.dark, 6);
}
// spoked wheel: tyre, rim, n spokes, hub (Y outward = sy)
function spokedWheel(M, K, x, y, z, R, w, sy, n, tyreT) {
  const L = (ax, o, p, s, m) => M.lathe(ax, o, p, s, m), tt = tyreT || .06;
  L('y', [x, y - w / 2, z], [[0, R - tt], [0, R - tt * .3], [w * .15, R], [w * .85, R], [w, R - tt * .3], [w, R - tt], [0, R - tt]], 28, K.tyre);
  L('y', [x, y - w * .45, z], [[0, R - tt - .03], [0, R - tt], [w * .9, R - tt], [w * .9, R - tt - .03], [0, R - tt - .03]], 24, K.wheel);
  for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a), r0 = R * .16, r1 = R - tt - .02;
    rod(M, [x + c * r0, y, z + s * r0], [x + c * r1, y, z + s * r1], Math.max(.012, R * .045), K.wheel, 5); }
  L('y', [x, y - sy * .02, z], [[0, 0], [0, R * .2], [sy * w * .9, R * .18], [sy * w * 1.05, R * .1], [sy * w * 1.05, 0]], 16, K.dark);
}
// bore: a black disc of the calibre on the muzzle face (axis X), so the calibres read at a glance
function bore(M, K, x, y, z, cal) { M.lathe('x', [x - .001, y, z], [[0, 0], [0, cal / 2], [.006, cal / 2], [.006, 0]], 16, K.black); }
// perforated disc wheel with a solid tyre (axis Y, outward = sy)
function discWheel(M, K, x, y, z, R, w, sy, holes, hr) {
  tyre(M, x, y, z, R, w, sy, K.tyre, K.wheel, K.dark, 0);
  for (let k = 0; k < holes; k++) { const a = k * 2 * Math.PI / holes + .2; M.lathe('y', [x + R * .58 * Math.cos(a), y + sy * (w / 2 + .005), z + R * .58 * Math.sin(a)], [[0, 0], [0, hr], [sy * .006, hr], [sy * .006, 0]], 12, K.black); }
}
// arched mudguard over a wheel (axis Y): strip of radius r from angle a0 to a1 (0 = forward), width w centred on y
function fender(M, x, y, z, r, w, a0, a1, m) {
  const N = 10; for (let i = 0; i < N; i++) { const b0 = a0 + (a1 - a0) * i / N, b1 = a0 + (a1 - a0) * (i + 1) / N, P = (b, rr, yy) => [x + rr * Math.cos(b), yy, z + rr * Math.sin(b)];
    M.hex8([P(b0, r, y - w / 2), P(b1, r, y - w / 2), P(b1, r, y + w / 2), P(b0, r, y + w / 2), P(b0, r + .02, y - w / 2), P(b1, r + .02, y - w / 2), P(b1, r + .02, y + w / 2), P(b0, r + .02, y + w / 2)], m); }
}
// ---------- 57 mm Gun M1 on Carriage M1A1 — kit painting guide side / front (side 260 px/m, front 318 px/m, from the 6.00-16 combat tyres R .37) ----------
// axle Z .37, track ±.78; shield: front plate X −.12 (centre ±.56, Z .39 → 1.30) with wings swept back to X −.52 (±.87, Z .89 → 1.30), apron ±.30 below;
// gun on its trunnion (−.30, .94) at 11.3° as drawn: tube 3.0 m to 2.60 m ahead of the trunnion, breech block .43 m behind; split trails 3.0 m from Z .40, spades at 2.55 m
function g57(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const sp = o.spread == null ? .36 : o.spread, th = o.elev == null ? .197 : o.elev;
  for (const sy of [-1, 1]) { tyre(M, 0, sy * .78, .37, .37, .20, sy, K.tyre, K.wheel, K.dark, 20); M.box(-.08, .08, sy > 0 ? .30 : -.68, sy > 0 ? .68 : -.30, .33, .41, K.dark); }
  L('y', [0, -.68, .37], [[0, 0], [0, .045], [1.36, .045], [1.36, 0]], 10, K.dark);
  M.box(-.42, .12, -.30, .30, .34, .62, K.hull); M.box(-.36, .04, -.22, .22, .62, .80, K.hull);
  for (const sy of [-1, 1]) { M.box(-.36, -.02, sy * .17 - .03, sy * .17 + .03, .80, 1.02, K.hull); M.box(-.16, .10, sy * .30 - .04, sy * .30 + .04, .10, .36, K.dark); }   // trunnion cheeks · folded firing jacks
  const SX = -.12, T = .014;
  slab(M, [[SX, -.56, .39], [SX, .56, .39], [SX, .56, 1.30], [SX, -.56, 1.30]], [-T, 0, 0], K.hull);
  for (const sy of [-1, 1]) slab(M, [[SX, sy * .56, .89], [-.52, sy * .87, .89], [-.52, sy * .87, 1.30], [SX, sy * .56, 1.30]], [-T * .7, -sy * T * .7, 0], K.hull);
  slab(M, [[-.05, -.30, .08], [-.05, .30, .08], [-.05, .30, .39], [-.05, -.30, .39]], [-T, 0, 0], K.hull);
  for (const sy of [-1, 1]) M.box(SX - .02, SX, sy * .30 - .08, sy * .30 + .08, 1.12, 1.20, K.dark);
  trails(M, K, -.35, .20, .40, 3.0, .29, .18, .13, .13, 2.55, .32, .17, sp, [.18, .32]);
  const t0 = M.M.length;
  M.box(-.83, -.40, -.13, .13, -.13, .13, K.gun);                                                                   // breech ring + block
  L('x', [-.40, 0, 0], [[0, 0], [0, .075], [.40, .07], [.42, .062], [2.69, .045], [2.71, .052], [2.82, .052], [2.82, 0]], 16, K.gun); bore(M, K, 2.42, 0, 0, .057);   // L/50 tube 2.82 m
  L('x', [-.45, 0, -.13], [[0, 0], [0, .06], [1.55, .055], [1.55, 0]], 14, K.dark);                              // recoil cylinder
  M.box(-.50, .62, -.10, .10, -.20, -.07, K.hull);                                                                 // cradle
  M.box(-.62, -.30, .14, .22, -.08, .12, K.dark); L('y', [-.48, .22, -.12], [[0, 0], [0, .09], [.02, .09], [.02, 0]], 14, K.dark);   // elevating gear, handwheel (left)
  M.box(-.40, -.20, .12, .18, .10, .22, K.dark); M.box(-.205, -.195, .13, .17, .16, .20, K.glass);                 // telescope
  elevate(M, t0, th, [-.30, 0, .94]);
  return M;
}
// ---------- Ordnance QF 2-pounder on Carriage Mk II — built from published dimensions, no drawing traced: 40 mm L/52 barrel 2.1 m
//   (breech X −.70 … muzzle 1.40) on a top carriage traversing 360° on a three-legged platform; set up (spread ≠ 0): wheels
//   off, the rear leg to X −1.85 and two front legs splayed ±50° to 1.2 m, pads on the ground, trunnion (−.10, .95); packed:
//   wheels R .38 on ±.72 under the hub, everything .12 m higher, the rear leg is the trail (lunette at X −2.2), the front
//   legs folded up behind the shield. Sloped shield (±.62, Z .50 … 1.30 over the platform), top corners cut ----------
function g2pdr(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const set = o.spread !== 0, zb = set ? 0 : .12, th = o.elev == null ? (set ? .04 : 0) : o.elev;
  L('z', [0, 0, zb + .20], [[0, 0], [0, .26], [.18, .24], [.18, 0]], 20, K.hull);                                     // platform hub
  if (set) {
    beam(M, [-.20, 0, .28], [-1.85, 0, .06], .16, .10, .16, .12, K.hull); L('z', [-1.85, 0, 0], [[0, 0], [0, .12], [.04, .10], [.04, 0]], 12, K.dark);
    for (const sy of [-1, 1]) { const a = sy * 50 * Math.PI / 180, F = [1.2 * Math.cos(a), 1.2 * Math.sin(a)];
      beam(M, [.15, sy * .12, .28], [F[0], F[1], .06], .14, .09, .14, .10, K.hull); L('z', [F[0], F[1], 0], [[0, 0], [0, .11], [.04, .09], [.04, 0]], 12, K.dark); }
  } else {
    for (const sy of [-1, 1]) { tyre(M, 0, sy * .72, .38, .38, .16, sy, K.tyre, K.wheel, K.dark, 20); rod(M, [0, sy * .20, .38], [0, sy * .64, .38], .045, K.dark, 8);   // wheels on their stub axles
      beam(M, [.12, sy * .14, zb + .30], [-.02, sy * .34, zb + 1.10], .12, .09, .12, .09, K.hull); }                    // front legs folded up
    beam(M, [-.20, 0, zb + .28], [-2.10, 0, .30], .16, .10, .16, .12, K.hull);                                           // rear leg = trail
    rod(M, [-2.10, 0, .30], [-2.20, 0, .34], .03, K.dark, 6); L('y', [-2.26, -.02, .34], [[0, .03], [0, .06], [.04, .06], [.04, .03], [0, .03]], 12, K.dark);   // lunette
    for (const sy of [-1, 1]) rod(M, [-1.95, sy * .06, .36], [-1.95, sy * .06, .48], .015, K.dark, 5);
    rod(M, [-1.95, -.24, .48], [-1.95, .24, .48], .018, K.dark, 5);                                                     // handspike on its brackets
  }
  M.box(-.50, .25, -.24, .24, zb + .38, zb + .52, K.hull); for (const sy of [-1, 1]) M.box(-.45, .05, sy * .16 - .025, sy * .16 + .025, zb + .50, zb + 1.00, K.hull);   // top carriage, cheeks
  const SZ0 = zb + .50, SZ1 = zb + 1.30, sx = z => .34 - (z - SZ0) * .36, T = .010;
  for (const sy of [-1, 1]) {
    slab(M, [[sx(SZ0), sy * .06, SZ0], [sx(SZ0), sy * .62, SZ0], [sx(SZ1 - .14), sy * .62, SZ1 - .14], [sx(SZ1), sy * .48, SZ1], [sx(SZ1), sy * .06, SZ1]], [-T, 0, 0], K.hull);
    for (const [y, z] of [[.25, SZ0 + .06], [.55, SZ0 + .06], [.25, SZ1 - .06], [.55, SZ1 - .25]]) M.box(sx(z) - .002, sx(z) + .010, sy * y - .012, sy * y + .012, z - .012, z + .012, K.dark);   // rivets
    M.box(.05, sx(zb + .70) - .01, sy * .30 - .02, sy * .30 + .02, zb + .66, zb + .72, K.dark);                         // shield bracket
  }
  slab(M, [[sx(SZ0), -.06, SZ0], [sx(SZ0), .06, SZ0], [sx(zb + .82), .06, zb + .82], [sx(zb + .82), -.06, zb + .82]], [-T, 0, 0], K.hull);   // under the barrel slot
  slab(M, [[sx(zb + 1.06) + .004, .20, zb + 1.06], [sx(zb + 1.06) + .004, .32, zb + 1.06], [sx(zb + 1.12) + .004, .32, zb + 1.12], [sx(zb + 1.12) + .004, .20, zb + 1.12]], [.004, 0, 0], K.black);   // sight window (left)
  const t0 = M.M.length;
  // gun group about the trunnion (local X = drawing X + .10): breech ring, slim tube with its muzzle collar, recoil cylinders, cradle, sight, shoulder pad
  M.box(-.60, -.32, -.09, .09, -.09, .10, K.gun);                                                                     // breech ring (X −.70 … −.42)
  L('x', [-.32, 0, 0], [[0, 0], [0, .052], [.40, .048], [.42, .040], [1.78, .034], [1.80, .040], [1.82, .040], [1.82, 0]], 14, K.gun); bore(M, K, 1.50, 0, 0, .04);   // tube to X 1.40
  for (const sy of [-1, 1]) L('x', [-.30, sy * .04, -.10], [[0, 0], [0, .035], [.95, .035], [.95, 0]], 10, K.dark);   // recoil cylinders
  M.box(-.30, .70, -.08, .08, -.15, -.05, K.hull);                                                                    // cradle
  M.box(-.45, -.15, .10, .16, .00, .16, K.dark); M.box(-.155, -.145, .11, .15, .08, .14, K.glass);                     // sight (left)
  M.box(-.80, -.62, .10, .20, -.10, .02, K.canvas); rod(M, [-.58, .08, -.02], [-.66, .15, -.04], .015, K.dark, 5);    // layer's shoulder pad (left) on its arm
  elevate(M, t0, th, [-.10, 0, zb + .95]);
  return M;
}
// ---------- 3-inch Gun M5 on Carriage M6 — line 4-view (48.5 px/m: 7.0 m long, track 1.90, shield top 1.61) + War'tist side + ACE box art for the structure ----------
// wheels 9.00-20 (R .515) on ±.95; sloped shield (bottom X .45 Z .74 → top X .12 Z 1.61), one wide plate each side of a ±.22 U notch for the cradle, over the wheels (±1.03) from Z 1.0;
// trunnion (−.45, .95), gun laid 2.6° down; one heavy recoil cylinder above the tube to 1.59 m with its front collar, recuperator + front bearing block below;
// tube to X 2.68, breech housing back to X −1.30; equilibrator springs in front of the axle; panoramic sight above the left shield half; trails 3.4 m, spades at 2.68 m
function g3in(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const sp = o.spread == null ? .38 : o.spread, th = o.elev == null ? -.045 : o.elev;   // laid 2.6° down, as in the War'tist profile
  for (const sy of [-1, 1]) { tyre(M, 0, sy * .95, .515, .515, .24, sy, K.tyre, K.wheel, K.dark, 26); M.box(-.10, .10, sy > 0 ? .30 : -.84, sy > 0 ? .84 : -.30, .47, .56, K.dark); }
  L('y', [0, -.84, .515], [[0, 0], [0, .05], [1.68, .05], [1.68, 0]], 10, K.dark);
  M.box(-.60, .12, -.32, .32, .44, .66, K.hull); M.box(-.62, -.10, -.22, .22, .66, .76, K.hull);
  for (const sy of [-1, 1]) M.box(-.62, -.22, sy * .19 - .03, sy * .19 + .03, .74, 1.06, K.hull);                    // trunnion cheeks
  const sx = z => .45 - (z - .74) / .87 * .33, T = .014;
  for (const sy of [-1, 1]) {                                                                                        // shield (front 4-view): one wide plate per side of the U notch
    slab(M, [[sx(.74), sy * .22, .74], [sx(.74), sy * .62, .74], [sx(1.61), sy * .62, 1.61], [sx(1.61), sy * .22, 1.61]], [-T, 0, 0], K.hull);
    slab(M, [[sx(.74), sy * .62, .74], [sx(1.0), sy * .76, 1.0], [sx(1.0), sy * .62, 1.0]], [-T, 0, 0], K.hull);                  // step down to the wheel
    slab(M, [[sx(1.0), sy * .62, 1.0], [sx(1.0), sy * 1.03, 1.0], [sx(1.50), sy * 1.03, 1.50], [sx(1.61), sy * .92, 1.61], [sx(1.61), sy * .62, 1.61]], [-T, 0, 0], K.hull);   // over the wheel
    for (const z of [.95, 1.30]) M.box(sx(z) - .03, sx(z) - .01, sy * .40 - .05, sy * .40 + .05, z, z + .05, K.dark);   // shield brackets
    spring(M, K, .16, sy * .24, .52, .80, .045);                                                                // equilibrator springs
  }
  slab(M, [[.30, -.42, .20], [.30, .42, .20], [.30, .42, .74], [.30, -.42, .74]], [-T, 0, 0], K.hull);              // lower shield
  trails(M, K, -.45, .25, .45, 3.35, .25, .26, .20, .15, 2.68, .34, .22, sp, [.30, .50]);
  const t0 = M.M.length;
  M.box(-.85, -.42, -.16, .16, -.18, .20, K.gun);                                                                   // breech housing
  M.box(-.45, .22, -.16, .16, -.24, .30, K.hull);                                                                  // cradle / sleigh
  L('x', [-.42, 0, 0], [[0, 0], [0, .10], [.60, .095], [.62, .078], [3.33, .060], [3.35, .066], [3.40, .066], [3.40, 0]], 16, K.gun); bore(M, K, 2.98, 0, 0, .0762);   // L/45 tube 3.40 m
  L('x', [-.45, 0, .20], [[0, 0], [0, .092], [1.80, .092], [1.81, .108], [1.98, .108], [2.00, .075], [2.04, .075], [2.04, 0]], 16, K.gun);   // recoil cylinder above, front collar
  L('x', [.20, 0, -.21], [[0, 0], [0, .065], [1.14, .065], [1.14, 0]], 14, K.dark);                                 // recuperator below the tube
  M.box(1.30, 1.56, -.10, .10, -.30, -.06, K.hull); M.box(1.31, 1.55, -.105, -.10, -.22, -.12, K.dark);             // front bearing block
  M.box(1.36, 1.50, -.09, .09, .07, .12, K.hull);                                                                  // collar strap over the tube
  M.box(-.70, -.30, .17, .25, -.14, .10, K.dark); L('y', [-.55, .25, -.16], [[0, 0], [0, .12], [.02, .12], [.02, 0]], 16, K.dark);   // elevating gear + handwheel
  L('y', [-.62, -.26, -.18], [[0, 0], [0, .11], [-.02, .11], [-.02, 0]], 16, K.dark);                                 // traversing handwheel (right)
  elevate(M, t0, th, [-.45, 0, .95]);
  rod(M, [-.40, .30, 1.02], [-.40, .30, 1.56], .022, K.dark, 6); M.box(-.50, -.28, .25, .35, 1.56, 1.68, K.dark); M.box(-.285, -.275, .27, .33, 1.60, 1.65, K.glass);   // panoramic sight
  return M;
}
// ---------- Ordnance QF 17-pounder Mk I on Carriage Mk I — built from published dimensions, no drawing traced: 7.4 m long,
//   2.25 m wide, shield top 1.55 m; wheels R .45 on ±.90, axle Z .45; double (spaced) shield leaning back, over the wheels
//   from Z .95, outer top corners cut, a slot for the barrel sleeve; lower apron slung forward; trunnion (−.40, 1.05);
//   L/55 barrel 4.2 m from the square breech ring (X −1.35) with its double-baffle muzzle brake to X 3.00; cradle and
//   recoil cylinders below, armoured sleeve through the shield; split box trails 3.9 m, spades at 3.1 m, lunette ----------
function g17pdr(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const sp = o.spread == null ? .40 : o.spread, th = o.elev == null ? 0 : o.elev;
  for (const sy of [-1, 1]) { tyre(M, 0, sy * .90, .45, .45, .24, sy, K.tyre, K.wheel, K.dark, 24); M.box(-.10, .10, sy > 0 ? .30 : -.78, sy > 0 ? .78 : -.30, .40, .50, K.dark); }
  L('y', [0, -.78, .45], [[0, 0], [0, .05], [1.56, .05], [1.56, 0]], 10, K.dark);                                  // axle
  M.box(-.65, .15, -.32, .32, .40, .66, K.hull); M.box(-.62, -.12, -.22, .22, .66, .78, K.hull);                     // lower carriage, saddle
  for (const sy of [-1, 1]) { M.box(-.62, -.20, sy * .20 - .03, sy * .20 + .03, .76, 1.14, K.hull); spring(M, K, .18, sy * .27, .55, .88, .045); }   // trunnion cheeks, equilibrators
  const sx = z => .42 - (z - .60) * .20, T = .012;                                                                // shield face leans back 11°
  const plate = (pts, back) => slab(M, pts.map(([y, z]) => [sx(z) - back, y, z]), [-T, 0, 0], K.hull);
  for (const sy of [-1, 1]) {
    for (const back of [0, .045]) {                                                                                  // outer + inner plate, 45 mm apart
      plate([[sy * .15, .60], [sy * .70, .60], [sy * .70, .96], [sy * .15, .96]], back);                             // between the wheels
      plate([[sy * .15, .95], [sy * 1.10, .95], [sy * 1.10, 1.35], [sy * .90, 1.55], [sy * .15, 1.55]], back);       // over the wheel, corner cut
    }
    for (const [y, z] of [[.30, .66], [.62, .66], [.30, 1.49], [.70, 1.49], [1.04, 1.00], [1.04, 1.30]]) M.box(sx(z) - .01, sx(z) + .012, sy * y - .012, sy * y + .012, z - .012, z + .012, K.dark);   // bolts
    M.box(.14, .30, sy * .58 - .03, sy * .58 + .03, .45, .62, K.dark);                                                // shield bracket to the axle
  }
  slab(M, [[sx(1.32) + .004, .36, 1.32], [sx(1.32) + .004, .52, 1.32], [sx(1.40) + .004, .52, 1.40], [sx(1.40) + .004, .36, 1.40]], [.004, 0, 0], K.black);   // sight window (left)
  slab(M, [[.42, -.70, .60], [.42, .70, .60], [.56, .70, .22], [.56, -.70, .22]], [-.012, 0, -.006], K.hull);       // lower apron, slung forward
  trails(M, K, -.40, .24, .45, 3.90, .28, .25, .16, .16, 3.10, .40, .23, sp, [.30, .48]);
  const t0 = M.M.length;
  // gun group about the trunnion (local X = drawing X + .40): breech ring, tube, muzzle brake, cradle, recoil cylinders, sleeve, sight
  M.box(-.95, -.55, -.17, .17, -.17, .17, K.gun);                                                                    // square breech ring (X −1.35 … −.95)
  M.box(-1.30, -.95, -.11, .11, -.14, -.02, K.dark);                                                                 // recoil guard behind it
  L('x', [-.55, 0, 0], [[0, 0], [0, .095], [.50, .09], [.52, .075], [3.58, .060], [3.60, .068], [3.62, .068], [3.62, 0]], 16, K.gun);   // L/55 tube
  L('x', [3.05, 0, 0], [[0, 0], [0, .07], [.03, .10], [.12, .10], [.13, .065], [.20, .065], [.21, .10], [.32, .10], [.35, .07], [.35, 0]], 16, K.gun); bore(M, K, 3.40, 0, 0, .0762);   // double-baffle brake
  M.box(-.45, 1.20, -.12, .12, -.25, -.08, K.hull);                                                                  // cradle
  for (const sy of [-1, 1]) L('x', [-.40, sy * .07, -.17], [[0, 0], [0, .05], [1.50, .05], [1.50, 0]], 12, K.dark);  // recoil cylinders
  L('x', [.55, 0, 0], [[0, 0], [0, .13], [.36, .13], [.36, .11], [.40, .11], [.40, 0]], 14, K.hull);                 // armoured sleeve through the shield
  M.box(-.75, -.30, .18, .26, .04, .30, K.dark); M.box(-.305, -.295, .19, .25, .20, .27, K.glass);                    // sight (left)
  M.box(-.70, -.30, .17, .25, -.20, .02, K.dark); L('y', [-.55, .25, -.18], [[0, 0], [0, .12], [.02, .12], [.02, 0]], 16, K.dark);   // elevating gear + handwheel
  L('y', [-.62, -.26, -.18], [[0, 0], [0, .11], [-.02, .11], [-.02, 0]], 16, K.dark);                                 // traversing handwheel (right)
  elevate(M, t0, th, [-.40, 0, 1.05]);
  return M;
}
// ---------- Cannone da 105/28 (Schneider 105 mm Mle 1913 built under licence) — built from published dimensions, no drawing
//   traced: wooden spoked wheels R .62 on ±.85, axle Z .62; flat shield in front of the axle (±.74, Z .45 … 1.55, a slot for
//   the barrel); trunnion (−.35, 1.10); L/28 barrel 3.0 m from the breech (X −.85) to the muzzle (X 2.15), no muzzle brake,
//   the long recoil sleigh under it; single box trail to the spade and lunette at X −3.25 ----------
function c105(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const th = o.elev == null ? .10 : o.elev, wood = M.mat([112, 78, 48], { spec: .08, noise: 1.1 });
  for (const sy of [-1, 1]) {                                                                                         // wooden spoked wheels: steel tyre, felloe, 12 spokes, hub
    L('y', [0, sy * .80, .62], [[0, .56], [0, .62], [sy * .10, .62], [sy * .10, .56], [0, .56]], 30, K.dark);
    L('y', [0, sy * .81, .62], [[0, .48], [0, .56], [sy * .08, .56], [sy * .08, .48], [0, .48]], 26, wood);
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; rod(M, [.10 * Math.cos(a), sy * .85, .62 + .10 * Math.sin(a)], [.49 * Math.cos(a), sy * .85, .62 + .49 * Math.sin(a)], .022, wood, 5); }
    L('y', [0, sy * .76, .62], [[0, 0], [0, .11], [sy * .18, .11], [sy * .18, .07], [sy * .24, .05], [sy * .24, 0]], 14, K.dark);
  }
  L('y', [0, -.78, .62], [[0, 0], [0, .05], [1.56, .05], [1.56, 0]], 10, K.dark);                                  // axle
  M.box(-.50, .30, -.24, .24, .52, .80, K.hull); for (const sy of [-1, 1]) M.box(-.55, -.10, sy * .19 - .03, sy * .19 + .03, .78, 1.16, K.hull);   // saddle, trunnion cheeks
  const sx = z => .30 - (z - .45) * .08, T = .012;                                                                // shield, leaning back a little
  for (const sy of [-1, 1]) {
    slab(M, [[sx(.45), sy * .10, .45], [sx(.45), sy * .74, .45], [sx(1.45), sy * .74, 1.45], [sx(1.55), sy * .64, 1.55], [sx(1.55), sy * .10, 1.55]], [-T, 0, 0], K.hull);
    for (const [y, z] of [[.30, .52], [.62, .52], [.30, 1.48], [.62, 1.40]]) M.box(sx(z) - .002, sx(z) + .012, sy * y - .014, sy * y + .014, z - .014, z + .014, K.dark);   // rivets
    M.box(sx(.80) - .16, sx(.80) - .01, sy * .40 - .02, sy * .40 + .02, .62, .80, K.dark);                           // shield stay to the axle
  }
  slab(M, [[sx(.45), -.10, .45], [sx(.45), .10, .45], [sx(.90), .10, .90], [sx(.90), -.10, .90]], [-T, 0, 0], K.hull);      // under the barrel slot
  slab(M, [[sx(1.20) + .004, .30, 1.20], [sx(1.20) + .004, .44, 1.20], [sx(1.27) + .004, .44, 1.27], [sx(1.27) + .004, .30, 1.27]], [.004, 0, 0], K.black);   // sight window (left)
  // single box trail from the saddle down to the spade, lunette and handspike at the end
  beam(M, [-.45, 0, .66], [-3.25, 0, .24], .26, .16, .36, .24, K.hull);
  slab(M, [[-3.02, -.20, .30], [-3.02, .20, .30], [-2.90, .20, -.04], [-2.90, -.20, -.04]], [-.03, 0, 0], K.hull);          // spade
  rod(M, [-3.25, 0, .24], [-3.40, 0, .30], .035, K.dark, 6); L('y', [-3.46, -.02, .30], [[0, .03], [0, .07], [.04, .07], [.04, .03], [0, .03]], 12, K.dark);   // lunette
  rod(M, [-3.00, -.18, .34], [-3.00, .18, .34], .02, K.dark, 5);                                                      // handspike
  const t0 = M.M.length;
  // gun group about the trunnion (local X = drawing X + .35): breech, tube, muzzle ring, recoil sleigh and cradle, sight
  M.box(-.50, -.18, -.14, .14, -.13, .14, K.gun);                                                                    // breech (X −.85 … −.53)
  L('x', [-.18, 0, 0], [[0, 0], [0, .095], [.60, .090], [.64, .078], [2.55, .066], [2.58, .076], [2.68, .076], [2.68, 0]], 16, K.gun); bore(M, K, 2.50, 0, 0, .105);   // L/28 tube, muzzle ring
  L('x', [-.30, 0, -.19], [[0, 0], [0, .10], [2.10, .10], [2.14, .075], [2.14, 0]], 14, K.gun);                      // recoil sleigh under the tube
  M.box(-.20, 1.20, -.12, .12, -.30, -.10, K.hull);                                                                  // cradle
  M.box(-.10, .10, .14, .22, .02, .22, K.dark); M.box(.095, .105, .15, .21, .12, .19, K.glass);                       // sight (left)
  L('y', [-.40, .22, -.10], [[0, 0], [0, .10], [.02, .10], [.02, 0]], 14, K.dark); L('y', [-.40, -.22, -.10], [[0, 0], [0, .10], [-.02, .10], [-.02, 0]], 14, K.dark);   // handwheels
  elevate(M, t0, th, [-.35, 0, 1.10]);
  return M;
}
// ---------- 75 mm Pack Howitzer M1A1 on Carriage M8 — Elysium 3-view with the feet scale (193.6 px/m: 3.66 m, 1.19 m wide, 0.86 m high) ----------
// wheels R .335 (.155 wide) on ±.545, axle Z .335; tube level at Z .69 from the breech X −.31 to the muzzle 1.09, recoil cylinder below (Z .50), sloped top housing;
// box trail: front section (side plates ±.19, 4 lightening holes) to X −1.26, rear section sloping to the spade at −2.48, lunette at −2.86
function g75p(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  for (const sy of [-1, 1]) { tyre(M, 0, sy * .545, .335, .335, .155, sy, K.tyre, K.wheel, K.dark, 18); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + .5; L('y', [.20 * Math.cos(a), sy * (.545 + .06), .335 + .20 * Math.sin(a)], [[0, 0], [0, .035], [sy * .005, .035], [sy * .005, 0]], 8, K.black); } }
  L('y', [0, -.48, .335], [[0, 0], [0, .035], [.96, .035], [.96, 0]], 10, K.dark);
  L('y', [0, -.40, .335], [[0, 0], [0, .07], [.16, .07], [.16, 0]], 12, K.dark); for (let k = 0; k < 6; k++) L('y', [0, -.39 + k * .025, .335], [[0, 0], [0, .078], [.012, .078], [.012, 0]], 12, K.dark);   // traversing spring housing (right)
  for (const sy of [-1, 1]) {                                                                                       // carriage cheeks with the trunnions
    M.box(-.36, .16, sy * .13 - .02, sy * .13 + .02, .38, .70, K.hull);
    extrudeXZ(M, [[-.33, .45], [-.33, .22], [-1.26, .27], [-1.26, .45]], sy > 0 ? .17 : -.19, sy > 0 ? .19 : -.17, K.hull);
    for (const x of [-.56, -.74, -.92, -1.07]) L('y', [x, sy * .19, .35], [[0, 0], [0, .045], [sy * .006, .045], [sy * .006, 0]], 12, K.black);
    beam(M, [-1.26, sy * .17, .38], [-2.40, sy * .14, .17], .13, .10, .03, .03, K.hull);
  }
  M.box(-1.26, -.33, -.19, .19, .22, .25, K.hull); M.box(-.36, .16, -.13, .13, .36, .40, K.hull);
  beam(M, [-1.26, 0, .44], [-2.40, 0, .23], .02, .02, .34, .28, K.hull);
  slab(M, [[-2.42, -.18, .26], [-2.42, .18, .26], [-2.56, .18, 0], [-2.56, -.18, 0]], [.03, 0, 0], K.hull);         // spade
  rod(M, [-2.40, 0, .19], [-2.80, 0, .19], .035, K.dark, 6); L('y', [-2.86, -.02, .19], [[0, .03], [0, .06], [.04, .06], [.04, .03], [0, .03]], 12, K.dark);   // lunette
  for (const sy of [-1, 1]) rod(M, [-1.70, sy * .10, .36], [-2.25, sy * .10, .28], .02, K.dark, 5);                  // handspikes
  // howitzer (level): tube, breech, recoil cylinder, cradle, sloped top housing, sight
  L('x', [-.31, 0, .69], [[0, 0], [0, .075], [.60, .07], [.62, .058], [1.34, .055], [1.36, .065], [1.38, .065], [1.38, 0]], 16, K.gun); bore(M, K, 1.07, 0, .69, .075);   // 1.38 m
  M.box(-.42, -.24, -.09, .09, .58, .80, K.gun);
  L('x', [-.22, 0, .50], [[0, 0], [0, .055], [1.14, .055], [1.14, 0]], 14, K.dark);
  M.box(-.30, .62, -.08, .08, .52, .64, K.hull);
  M.hex8([[-.25, -.07, .74], [.92, -.06, .74], [.92, .06, .74], [-.25, .07, .74], [-.25, -.07, .87], [.33, -.06, .86], [.33, .06, .86], [-.25, .07, .87]], K.hull);
  M.box(-.20, -.02, .10, .16, .74, .86, K.dark); M.box(-.025, -.015, .11, .15, .79, .83, K.glass);
  return M;
}
// ---------- 81 mm Mortar M1 (base plate M3, bipod M4) — photo + manual diagram; tube 1.26 m raised 65°, rectangular plate .52 × .40 ----------
function m81(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const el = 65 * Math.PI / 180, c = Math.cos(el), s = Math.sin(el), at = t => [c * t, 0, .07 + s * t];
  // base plate: dished rectangle with a raised rim, ribs, socket, carrying handle
  M.box(-.26, .26, -.20, .20, 0, .03, K.gun); for (const sy of [-1, 1]) M.box(-.26, .26, sy * .20 - .015, sy * .20 + .015, 0, .07, K.gun);
  M.box(-.26, -.24, -.20, .20, 0, .07, K.gun); M.box(.24, .26, -.20, .20, 0, .07, K.gun); L('z', [0, 0, .03], [[0, 0], [0, .09], [.05, .07], [.05, 0]], 14, K.dark);
  for (let k = 0; k < 3; k++) M.box(-.20, .20, -.16 + k * .16 - .01, -.16 + k * .16 + .01, .03, .045, K.gun);
  polyline(M, [[-.26, -.10, .05], [-.31, -.10, .09], [-.31, .10, .09], [-.26, .10, .05]], .012, K.dark, 4);
  // tube with the breech cap and the bipod collar, built along +X then raised about the socket
  const t0 = M.M.length;
  const TL = o.de ? 1.14 : 1.26; L('x', [-.04, 0, 0], [[0, 0], [0, .062], [.10, .056], [TL, .048], [TL, 0]], 16, K.gun); bore(M, K, TL - .04, 0, 0, .081);   // M1 1.26 m · GrW 34 1.14 m L('x', [.86, 0, 0], [[0, 0], [0, .058], [.10, .058], [.10, 0]], 14, K.dark);
  transform(M, t0, v7.ry(-el), [0, 0, .07]);
  // bipod: yoke under the collar, two legs to the feet, central elevating guide tube, traverse handwheel, sight on the left
  const C = at(.91), Y = [C[0] + .10, 0, C[2] - .10];
  M.box(Y[0] - .06, Y[0] + .06, -.12, .12, Y[2] - .05, Y[2] + .05, K.dark);
  for (const sy of [-1, 1]) { rod(M, [Y[0], sy * .10, Y[2]], [.92, sy * .34, .02], .02, K.gun, 6); L('z', [.92, sy * .34, 0], [[0, 0], [0, .06], [.02, .06], [.02, 0]], 10, K.dark); }
  rod(M, Y, [.70, 0, .22], .028, K.gun, 6); rod(M, [.78, -.20, .22], [.78, .20, .22], .01, K.black, 4);
  L('y', [Y[0], -.13, Y[2]], [[0, 0], [0, .06], [-.015, .06], [-.015, 0]], 12, K.dark);
  M.box(Y[0] - .08, Y[0] + .04, .12, .20, Y[2] + .02, Y[2] + .14, K.dark); M.box(Y[0] + .035, Y[0] + .045, .13, .19, Y[2] + .07, Y[2] + .12, K.glass);
  // the bomb the assistant hangs over the muzzle
  if ((o.crew == null ? 4 : o.crew) >= 2) { const m = at((o.de ? 1.14 : 1.26) - .04); rod(M, [m[0], m[1], m[2] + .06], [m[0], m[1], m[2] + .32], .04, M.mat([176, 138, 64], { spec: .5 }), 8); }   // bomb over the muzzle
  return M;
}
// ---------- ML 3-inch Mortar Mk II — built from published dimensions, no drawing traced: tube 1.2 m (thick breech piece, muzzle
//   band) raised 60° from the socket of a rectangular base plate (.56 × .42, cross ribs, side handles); bipod with a chain
//   between its legs, elevating screw, cross-levelling gear on the left leg, sight on the left ----------
function ml3in(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const el = 60 * Math.PI / 180, c = Math.cos(el), s = Math.sin(el), Z0 = .06, at = t => [c * t, 0, Z0 + s * t], TL = 1.20;
  M.box(-.28, .28, -.21, .21, 0, .025, K.gun); for (const sy of [-1, 1]) M.box(-.28, .28, sy * .21 - .012, sy * .21 + .012, 0, .06, K.gun);
  for (const sy of [-1, 1]) { rod(M, [-.25, sy * .18, .035], [.25, -sy * .18, .035], .014, K.gun, 5); polyline(M, [[-.12, sy * .21, .05], [-.12, sy * .27, .08], [.12, sy * .27, .08], [.12, sy * .21, .05]], .011, K.dark, 4); }
  L('z', [0, 0, .025], [[0, 0], [0, .08], [.04, .065], [.04, 0]], 14, K.dark);                                         // socket
  const t0 = M.M.length;
  L('x', [-.03, 0, 0], [[0, 0], [0, .062], [.16, .062], [.17, .052], [TL - .04, .050], [TL - .04, .056], [TL, .056], [TL, 0]], 16, K.gun); bore(M, K, TL - .03, 0, 0, .081);   // tube
  L('x', [.78, 0, 0], [[0, 0], [0, .060], [.09, .060], [.09, 0]], 14, K.dark);                                         // bipod clamp collar
  transform(M, t0, v7.ry(-el), [0, 0, Z0]);
  const C = at(.82), Y = [C[0] + .09, 0, C[2] - .09];
  M.box(Y[0] - .05, Y[0] + .05, -.11, .11, Y[2] - .05, Y[2] + .04, K.dark);                                           // yoke
  for (const sy of [-1, 1]) { rod(M, [Y[0], sy * .09, Y[2]], [.80, sy * .32, .02], .019, K.gun, 6); L('z', [.80, sy * .32, 0], [[0, 0], [0, .05], [.02, .05], [.02, 0]], 10, K.dark); }
  polyline(M, [[.70, -.27, .16], [.66, -.10, .12], [.66, .10, .12], [.70, .27, .16]], .007, K.black, 4);                  // chain between the legs
  rod(M, Y, [.66, 0, .14], .022, K.gun, 6);                                                                           // elevating screw
  M.box(.74, .80, .25, .31, .18, .26, K.dark);                                                                        // cross-levelling gear (left leg)
  M.box(Y[0] - .07, Y[0] + .03, .11, .18, Y[2] + .02, Y[2] + .12, K.dark); M.box(Y[0] + .025, Y[0] + .035, .12, .17, Y[2] + .06, Y[2] + .10, K.glass);   // sight
  if ((o.crew == null ? 4 : o.crew) >= 2) { const m = at(TL - .03); rod(M, [m[0], 0, m[2] + .06], [m[0], 0, m[2] + .32], .04, K.dark, 8); }   // bomb over the muzzle
  return M;
}
// ---------- ML 4.2-inch Mortar Mk 1 — built from published dimensions, no drawing traced: tube 1.7 m (107 mm) raised 50° from a
//   round dished base plate (Ø .92, eight ribs, two handles); bipod with its shock absorbers, elevating screw and sight.
//   Packed (spread 0): carried on its two-wheeled cart (wheels R .32 on ±.55): base plate flat on the rails, tube and bipod
//   strapped along them, T handle at the rear (X −1.35) for the men pushing it ----------
function ml42(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const TL = 1.70, tube = (x, z) => { L('x', [x, 0, z], [[0, 0], [0, .078], [.22, .078], [.23, .066], [TL - .05, .064], [TL - .05, .072], [TL, .072], [TL, 0]], 18, K.gun); bore(M, K, x + TL - .03, 0, z, .107); };
  const plate = z => { L('z', [0, 0, z], [[0, 0], [0, .46], [.03, .46], [.09, .32], [.11, .12], [.11, 0]], 28, K.gun);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; rod(M, [.12 * Math.cos(a), .12 * Math.sin(a), z + .10], [.44 * Math.cos(a), .44 * Math.sin(a), z + .03], .016, K.gun, 4); }
    for (const sy of [-1, 1]) polyline(M, [[-.12, sy * .45, z + .02], [-.12, sy * .52, z + .06], [.12, sy * .52, z + .06], [.12, sy * .45, z + .02]], .012, K.dark, 4); };
  if (o.spread === 0) {
    for (const sy of [-1, 1]) { tyre(M, 0, sy * .55, .32, .32, .12, sy, K.tyre, K.wheel, K.dark, 18); M.box(-1.10, .45, sy * .30 - .03, sy * .30 + .03, .34, .42, K.hull); }
    L('y', [0, -.50, .32], [[0, 0], [0, .035], [1.00, .035], [1.00, 0]], 10, K.dark);                                 // axle
    plate(.42);
    tube(-.62, .66); for (const sy of [-1, 1]) rod(M, [-.40, sy * .10, .56], [.70, sy * .10, .56], .018, K.gun, 5);    // tube and folded bipod legs
    for (const x of [-.45, .55]) M.box(x - .03, x + .03, -.32, .32, .42, .76, K.canvas);                             // straps
    for (const sy of [-1, 1]) rod(M, [-1.10, sy * .30, .40], [-1.35, sy * .06, .72], .022, K.dark, 6);                  // handle arms
    rod(M, [-1.35, -.26, .74], [-1.35, .26, .74], .022, K.dark, 6);                                                    // T handle
    return M;
  }
  const el = 50 * Math.PI / 180, c = Math.cos(el), s = Math.sin(el), Z0 = .12, at = t => [c * t, 0, Z0 + s * t];
  plate(0);
  const t0 = M.M.length; tube(-.03, 0); L('x', [1.10, 0, 0], [[0, 0], [0, .082], [.10, .082], [.10, 0]], 14, K.dark);   // tube, bipod collar
  transform(M, t0, v7.ry(-el), [0, 0, Z0]);
  const C = at(1.15), Y = [C[0] + .10, 0, C[2] - .12];
  M.box(Y[0] - .06, Y[0] + .06, -.14, .14, Y[2] - .06, Y[2] + .05, K.dark);                                           // yoke
  for (const sy of [-1, 1]) { rod(M, [Y[0], sy * .12, Y[2]], [1.30, sy * .44, .02], .024, K.gun, 6); L('z', [1.30, sy * .44, 0], [[0, 0], [0, .06], [.02, .06], [.02, 0]], 10, K.dark);
    L('x', [C[0] - .05, sy * .12, C[2] + .02], [[0, 0], [0, .035], [.20, .035], [.20, 0]], 10, K.dark); }               // legs, shock absorbers
  rod(M, Y, [1.05, 0, .26], .03, K.gun, 6); rod(M, [1.18, -.32, .22], [1.18, .32, .22], .012, K.black, 4);              // elevating screw, leg stay
  M.box(Y[0] - .08, Y[0] + .04, .14, .23, Y[2] + .02, Y[2] + .15, K.dark); M.box(Y[0] + .035, Y[0] + .045, .15, .22, Y[2] + .07, Y[2] + .12, K.glass);   // sight
  if ((o.crew == null ? 4 : o.crew) >= 2) { const m = at(TL - .03); rod(M, [m[0], 0, m[2] + .06], [m[0], 0, m[2] + .34], .053, K.dark, 8); }   // bomb over the muzzle
  return M;
}
// ---------- Browning M1919A4 on Tripod Mount M2 — side drawing (426 px/m from the 1.044 m gun): bore Z .32, tripod head X 0 Z .22 ----------
function m1919(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m), gun = M.mat([58, 60, 58], { spec: .3, noise: .4 });
  // tripod: two splayed front legs, one long rear leg with the T&E sleeve, pintle head
  L('z', [0, 0, .17], [[0, 0], [0, .05], [.08, .05], [.08, 0]], 10, K.dark);
  const F = o.spread === 0;
  for (const sy of [-1, 1]) leg(M, [.02, sy * .03, .20], [.22, sy * .30, .02], .018, K.hull, [.18, .28, sy * .30 - .05, sy * .30 + .05, 0, .015], F);
  leg(M, [-.02, 0, .20], [-.53, 0, .03], .02, K.hull, [-.60, -.48, -.06, .06, 0, .02], F);
  M.box(-.30, -.24, -.02, .02, .10, .26, K.dark); L('z', [-.27, 0, .17], [[0, 0], [0, .05], [.012, .05], [.012, 0]], 12, K.dark);   // T&E screw + handwheel
  // gun: receiver, buffer, pistol grip, perforated jacket, front sight, rear sight
  M.box(-.35, .03, -.045, .045, .26, .38, gun); M.box(-.43, -.35, -.03, .03, .29, .35, gun);
  M.hex8([[-.47, -.018, .21], [-.40, -.018, .21], [-.37, -.018, .29], [-.42, -.018, .29], [-.47, .018, .21], [-.40, .018, .21], [-.37, .018, .29], [-.42, .018, .29]], gun);
  L('x', [.03, 0, .32], [[0, 0], [0, .031], [.55, .031], [.55, 0]], 12, gun);
  for (let k = 0; k < 9; k++) for (const a of [0, 2.1, 4.2]) { const x = .07 + k * .055; L('x', [x, .032 * Math.cos(a), .32 + .032 * Math.sin(a)], [[0, 0], [0, .008], [.012, .008], [.012, 0]], 6, K.black); }
  L('x', [.58, 0, .32], [[0, 0], [0, .018], [.05, .018], [.05, 0]], 8, gun); M.box(.02, .03, -.006, .006, .35, .40, gun); M.box(-.33, -.30, -.012, .012, .38, .42, gun);
  return M;
}
// ---------- Vickers Mk I on Tripod Mk IV — built from published dimensions, no drawing traced: gun 1.16 m, barrel .72 m in the
//   water jacket (Ø .12, fluted), conical muzzle booster, receiver with the spade grips behind it and the crank handle on the
//   right; tripod of one front leg and two rear legs splayed for the seated gunner, crosshead Z .30, bore Z .44. Set up:
//   the ammunition box on the right, the condenser hose from the jacket to its can on the ground (left) ----------
function vickers(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m), gun = M.mat([58, 60, 58], { spec: .3, noise: .4 });
  const F = o.spread === 0, BZ = .44;
  L('z', [0, 0, .28], [[0, 0], [0, .065], [.05, .065], [.05, 0]], 12, K.dark); M.box(-.05, .05, -.045, .045, .33, .38, K.dark);   // crosshead, pintle socket
  leg(M, [.03, 0, .30], [.62, 0, .02], .02, K.hull, [.56, .68, -.05, .05, 0, .015], F);                              // front leg
  for (const sy of [-1, 1]) leg(M, [-.03, sy * .04, .30], [-.50, sy * .42, .02], .02, K.hull, [-.56, -.44, sy * .42 - .05, sy * .42 + .05, 0, .015], F);   // rear legs
  rod(M, [-.04, 0, .32], [-.22, 0, BZ - .07], .014, K.dark, 6);                                                      // elevating gear
  // gun: receiver, spade grips, crank handle (right), feed block (right), sights, fluted water jacket, muzzle booster
  M.box(-.36, .02, -.05, .05, BZ - .07, BZ + .07, gun); M.box(-.38, -.36, -.055, .055, BZ - .06, BZ + .05, gun);
  for (const sy of [-1, 1]) { rod(M, [-.38, sy * .05, BZ - .01], [-.42, sy * .06, BZ - .01], .010, gun, 6); rod(M, [-.42, sy * .06, BZ - .08], [-.42, sy * .06, BZ + .02], .016, K.wood, 6); }
  M.box(-.18, -.12, -.09, -.05, BZ, BZ + .03, gun); rod(M, [-.12, -.09, BZ + .015], [-.24, -.10, BZ - .03], .010, gun, 5);   // crank handle
  M.box(-.13, -.03, -.10, -.05, BZ - .03, BZ + .04, gun);                                                            // feed block
  M.box(-.21, -.17, -.015, .015, BZ + .07, BZ + .12, gun);                                                           // rear leaf sight
  L('x', [.02, 0, BZ], [[0, 0], [0, .058], [.70, .058], [.70, .04], [.72, .04], [.72, 0]], 16, gun);
  for (let k = 0; k < 10; k++) L('x', [.06 + k * .062, 0, BZ], [[0, 0], [0, .062], [.032, .062], [.032, 0]], 16, gun);   // flutes
  M.box(.64, .66, -.006, .006, BZ + .058, BZ + .09, gun);                                                           // front sight
  L('x', [.72, 0, BZ], [[0, 0], [0, .026], [.10, .045], [.13, .045], [.13, 0]], 12, gun); bore(M, K, .85, 0, BZ, .012);
  L('z', [.60, 0, BZ - .085], [[0, 0], [0, .014], [.03, .014], [.03, 0]], 6, gun);                                    // steam outlet
  if (!F) {
    M.box(-.22, .10, -.46, -.32, 0, .20, K.dark); M.box(-.08, -.02, -.40, -.38, .20, .23, K.dark);                    // belt box, handle
    L('z', [.30, .34, 0], [[0, 0], [0, .08], [.26, .08], [.28, .03], [.32, .03], [.32, 0]], 14, K.dark);              // condenser can
    polyline(M, [[.60, 0, BZ - .11], [.58, .10, .22], [.46, .28, .06], [.34, .36, .10], [.30, .34, .32]], .012, K.tyre, 6);   // condenser hose
  }
  return M;
}
// ---------- Browning M2HB on Tripod Mount M3 — side drawing (248 px/m from the 1.654 m gun): bore Z .36, tripod head X 0 Z .29 ----------
function m2hb(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m), gun = M.mat([58, 60, 58], { spec: .3, noise: .4 });
  // tripod: front leg forward, two rear legs splayed back, traversing bar, T&E mechanism, head
  M.box(-.06, .06, -.07, .07, .24, .31, K.hull);
  const F = o.spread === 0;
  leg(M, [.03, 0, .27], [.38, 0, .02], .022, K.hull, [.34, .44, -.06, .06, 0, .02], F);
  for (const sy of [-1, 1]) leg(M, [-.03, sy * .04, .27], [-.93, sy * .55, .02], .022, K.hull, [-.98, -.88, sy * .55 - .05, sy * .55 + .05, 0, .02], F);
  if (!F) rod(M, [-.40, -.24, .14], [-.40, .24, .14], .015, K.dark, 5);                                             // traversing bar
  M.box(-.38, -.32, -.03, .03, .14, .28, K.dark); L('z', [-.35, 0, .19], [[0, 0], [0, .05], [.012, .05], [.012, 0]], 12, K.dark);
  // gun: receiver with backplate and spade grips, barrel support with the vent holes, carrying handle, heavy barrel, flash hider
  M.box(-.60, .02, -.06, .06, .28, .43, gun); M.box(-.66, -.60, -.08, .08, .30, .42, gun);
  for (const sy of [-1, 1]) rod(M, [-.66, sy * .07, .32], [-.70, sy * .07, .40], .016, K.dark, 6);
  M.box(-.48, -.20, -.065, .065, .43, .46, gun);                                                                     // feed cover
  L('x', [.02, 0, .36], [[0, 0], [0, .05], [.26, .05], [.26, 0]], 12, gun);
  for (let k = 0; k < 4; k++) for (const a of [.3, 2.4, 4.5]) { const x = .05 + k * .055; L('x', [x, .051 * Math.cos(a), .36 + .051 * Math.sin(a)], [[0, 0], [0, .012], [.018, .012], [.018, 0]], 6, K.black); }
  L('x', [.28, 0, .36], [[0, 0], [0, .024], [.70, .022], [.70, .03], [.74, .03], [.74, 0]], 10, gun);
  polyline(M, [[.30, -.02, .38], [.32, -.02, .45], [.46, -.02, .45], [.48, -.02, .38]], .01, gun, 4);
  return M;
}
// The Lafette 34 (the MG 34's and MG 42's tripod) with its periscope sight and ammunition boxes, carrying the gun `body` drawn by
// body(M, L, { gun, wood, grip, K }, BZ) with its bore at Z BZ, receiver at X −.38 … .09.
function lafette34(paint, o, body) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const gun = M.mat([46, 48, 50], { spec: .35, noise: .4 }), wood = M.mat([104, 62, 36], { spec: .15, noise: .9 }), grip = M.mat([58, 40, 30], { spec: .25, noise: .5 });
  const pad = M.mat([60, 50, 40], { spec: .08, noise: 1 }), BZ = .95;
  // --- Lafette 34: cradle rail, buffer, front head + leg with carrying pad, rear hub + two splayed legs, brace, diagonal with cushion, elevating post + handwheel
  M.box(-.42, .14, -.035, .035, .855, .885, K.hull); M.box(-.10, .12, -.03, .03, .80, .855, K.dark);
  rod(M, [.14, 0, .86], [.17, 0, .73], .02, K.hull, 6);
  const F = o.spread === 0;
  leg(M, [.17, 0, .73], [.39, 0, .02], .017, K.hull, [.33, .46, -.05, .05, 0, .02], F);
  M.box(.22, .31, -.05, .05, .36, .48, pad); M.box(.24, .32, -.048, .048, .30, .36, pad);
  L('y', [-.31, -.05, .56], [[0, 0], [0, .045], [.10, .045], [.10, 0]], 12, K.dark);
  for (const sy of [-1, 1]) leg(M, [-.31, sy * .04, .56], [-.68, sy * .42, .02], .017, K.hull, [-.74, -.62, sy * .42 - .05, sy * .42 + .05, 0, .02], F);
  rod(M, [.23, 0, .52], [-.29, 0, .52], .012, K.hull, 5);
  rod(M, [.17, 0, .73], [-.29, 0, .58], .015, K.hull, 5); M.box(-.22, -.05, -.045, .045, .62, .71, pad);
  M.box(-.40, -.31, -.04, .04, .56, .86, K.dark); M.box(-.42, -.30, -.045, .045, .62, .72, K.hull);
  L('y', [-.36, -.05, .66], [[0, 0], [0, .06], [-.015, .06], [-.015, 0]], 14, K.dark);
  M.box(-.46, -.40, -.02, .02, .70, .84, grip);                                                                       // Lafette trigger grip
  // MGZ 34 periscope sight on its bracket (left rear), eyepiece facing the gunner
  M.box(-.33, -.27, .05, .09, .86, 1.01, K.dark); M.box(-.42, -.24, .06, .13, 1.01, 1.09, K.dark);
  L('x', [-.42, .095, 1.05], [[0, 0], [0, .024], [-.05, .024], [-.05, 0]], 10, K.dark); M.box(-.24, -.23, .07, .12, 1.03, 1.07, K.glass);
  body(M, L, { gun, wood, grip, K }, BZ);
  // --- the ammunition boxes (left front), by the assistant
  if ((o.crew == null ? 4 : o.crew) >= 2) {
    for (const [x, y] of [[.05, .50], [.24, .62]]) M.box(x - .13, x + .13, y - .055, y + .055, 0, .19, K.gun);
  }
  return M;
}
// MG 42: stamped square jacket with its cooling slots, muzzle booster, fishtail stock, bipod folded under the jacket (also on
// a Tobruk's ring rail: emplacements.js); along +x, its bore at height BZ
export function mg42Body(M, L, { gun, wood, grip, K }, BZ) {
  L('x', [.562, 0, BZ], [[0, 0], [0, .016], [.008, .016], [.010, .022], [.053, .022], [.055, .012], [.098, .011], [.098, 0]], 14, gun);   // muzzle booster + cap
  for (let k = 0; k < 5; k++) L('x', [.578 + k * .008, 0, BZ], [[0, .0215], [0, .0235], [.003, .0235], [.003, .0215]], 14, K.black);   // booster ribs
  M.hex8([[.54, -.023, BZ - .030], [.562, -.016, BZ - .016], [.562, .016, BZ - .016], [.54, .023, BZ - .030], [.54, -.023, BZ + .016], [.562, -.016, BZ + .012], [.562, .016, BZ + .012], [.54, .023, BZ + .016]], gun);   // jacket nose
  M.box(.093, .54, -.023, .023, BZ - .030, BZ + .016, gun);                                                         // barrel jacket
  const slot = (x0, x1, h) => { for (const sy of [-1, 1]) M.box(x0, x1, sy * .0235 - .0015, sy * .0235 + .0015, BZ - .004 - h, BZ - .004 + h, K.black); };
  slot(.481, .497, .007);
  for (const [x0, x1] of [[.430, .473], [.377, .420], [.325, .369], [.270, .314], [.217, .260], [.162, .205]]) { slot(x0, x1, .008); M.box(x0 + .006, x1 - .006, -.009, .009, BZ + .0155, BZ + .0175, K.black); }
  M.box(.498, .514, -.006, .006, BZ + .016, BZ + .024, gun); M.box(.503, .509, -.003, .003, BZ + .024, BZ + .062, gun);   // front sight
  M.box(.067, .164, -.018, .018, BZ + .016, BZ + .032, gun); M.box(.070, .078, -.006, .006, BZ + .032, BZ + .056, gun);    // rear sight base + leaf
  M.box(-.379, .093, -.030, .030, BZ - .037, BZ + .022, gun);                                                      // receiver
  M.box(-.094, .034, -.034, .034, BZ + .022, BZ + .035, gun); M.box(-.060, .030, .030, .060, BZ - .018, BZ + .020, gun);   // feed cover · feed tray (left)
  M.box(-.06, -.01, -.048, -.030, BZ - .010, BZ + .010, gun);                                                       // cocking handle (right)
  M.box(-.242, -.094, -.020, .020, BZ - .052, BZ - .037, gun);                                                      // trigger housing
  M.hex8([[-.114, -.016, BZ - .045], [-.183, -.016, BZ - .045], [-.238, -.016, BZ - .157], [-.202, -.016, BZ - .157],
    [-.114, .016, BZ - .045], [-.183, .016, BZ - .045], [-.238, .016, BZ - .157], [-.202, .016, BZ - .157]], grip);   // pistol grip
  polyline(M, Array.from({ length: 9 }, (_, k) => { const a = Math.PI * (.15 + k * .19); return [-.124 + .026 * Math.cos(a), 0, BZ - .066 - .026 * Math.sin(a)]; }), .004, gun, 4);   // trigger guard
  extrudeXZ(M, [[-.379, BZ + .016], [-.44, BZ + .016], [-.53, BZ + .037], [-.555, BZ + .037], [-.56, BZ + .02], [-.56, BZ - .106], [-.529, BZ - .106], [-.454, BZ - .081], [-.454, BZ - .051], [-.379, BZ - .051]], -.022, .022, wood);   // fishtail stock
  for (const sy of [-1, 1]) rod(M, [.53, sy * .016, BZ - .040], [.25, sy * .016, BZ - .046], .006, gun, 4);       // bipod folded back under the jacket
  M.box(.50, .545, -.02, .02, BZ - .046, BZ - .030, gun);                                                           // bipod hinge
}
// MG 34 — built from published dimensions, no drawing traced (1.22 m long, barrel .63 m): round receiver with the raised
// feed cover, round barrel jacket with rows of holes, conical muzzle booster, pistol grip with its double trigger, solid
// butt stock, bipod folded under the jacket
function mg34Body(M, L, { gun, wood, grip, K }, BZ) {
  L('x', [.56, 0, BZ], [[0, 0], [0, .028], [.04, .020], [.045, .020], [.05, .026], [.09, .022], [.11, .016], [.11, 0]], 14, gun);   // jacket nose, muzzle booster
  L('x', [.10, 0, BZ], [[0, 0], [0, .028], [.46, .028], [.46, 0]], 14, gun);                                         // barrel jacket
  for (let k = 0; k < 8; k++) for (const a of [.55, 1.57, 2.59, -.55, -1.57, -2.59]) L('x', [.13 + k * .053, .028 * Math.cos(a), BZ + .028 * Math.sin(a)], [[0, 0], [0, .007], [.014, .007], [.014, 0]], 6, K.black);   // holes
  M.box(.52, .535, -.004, .004, BZ + .026, BZ + .060, gun);                                                         // front sight
  L('x', [-.30, 0, BZ], [[0, 0], [0, .031], [.40, .031], [.40, 0]], 14, gun);                                        // round receiver
  M.box(-.13, .07, -.034, .034, BZ + .018, BZ + .046, gun); M.box(.04, .09, -.012, .012, BZ + .030, BZ + .060, gun);   // feed cover · rear sight leaf
  M.box(-.06, .03, .030, .060, BZ - .018, BZ + .020, gun);                                                          // feed tray (left)
  M.box(-.05, -.01, -.048, -.030, BZ - .008, BZ + .008, gun);                                                       // cocking handle (right)
  M.box(-.26, -.10, -.020, .020, BZ - .050, BZ - .028, gun);                                                        // trigger housing
  M.hex8([[-.130, -.016, BZ - .045], [-.195, -.016, BZ - .045], [-.245, -.016, BZ - .160], [-.208, -.016, BZ - .160],
    [-.130, .016, BZ - .045], [-.195, .016, BZ - .045], [-.245, .016, BZ - .160], [-.208, .016, BZ - .160]], grip);   // pistol grip
  polyline(M, Array.from({ length: 9 }, (_, k) => { const a = Math.PI * (.15 + k * .19); return [-.138 + .026 * Math.cos(a), 0, BZ - .066 - .026 * Math.sin(a)]; }), .004, gun, 4);   // trigger guard
  extrudeXZ(M, [[-.30, BZ + .018], [-.58, BZ - .010], [-.585, BZ - .105], [-.30, BZ - .040]], -.020, .020, grip);     // butt stock
  for (const sy of [-1, 1]) rod(M, [.54, sy * .016, BZ - .036], [.26, sy * .016, BZ - .044], .006, gun, 4);       // bipod folded back under the jacket
}
function mg42(paint, o = {}) { return lafette34(paint, o, mg42Body); }
function mg34(paint, o = {}) { return lafette34(paint, o, mg34Body); }
// ---------- 7.5 cm Leichtgeschütz 40 — TTT drawing + photos (45 in overall, 29.5 in barrel): spoked wheels on the axletree in front, tripod of a front leg
//   and two rear legs on the base ring, pedestal, cradle on the trunnion (.0, .66): barrel to X .87, breech ring, Venturi tube back to X −.40 ----------
function lg40(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m), th = o.elev == null ? .17 : o.elev;
  for (const sy of [-1, 1]) spokedWheel(M, K, .18, sy * .44, .25, .25, .055, sy, 10, .035);
  L('y', [.18, -.42, .25], [[0, 0], [0, .03], [.84, .03], [.84, 0]], 10, K.dark);
  L('z', [0, 0, .24], [[0, 0], [0, .22], [.05, .22], [.07, .18], [.07, 0]], 24, K.hull);                            // base ring
  rod(M, [.18, 0, .25], [.78, 0, .03], .024, K.hull, 6); M.box(.74, .86, -.05, .05, 0, .025, K.dark); M.box(.84, .87, -.06, .06, -.04, .06, K.dark);   // front leg + spade
  for (const sy of [-1, 1]) { rod(M, [-.12, sy * .14, .28], [-.80, sy * .72, .03], .024, K.hull, 6); M.box(-.86, -.74, sy * .72 - .05, sy * .72 + .05, 0, .025, K.dark); }
  L('z', [0, 0, .31], [[0, 0], [0, .17], [.20, .14], [.26, .14], [.26, 0]], 22, K.hull);                            // pedestal
  for (const sy of [-1, 1]) extrudeXZ(M, [[.14, .54], [.10, .70], [-.10, .70], [-.14, .54]], sy > 0 ? .12 : -.15, sy > 0 ? .15 : -.12, K.hull);   // trunnion brackets
  L('y', [-.06, -.20, .44], [[0, 0], [0, .07], [-.015, .07], [-.015, 0]], 14, K.dark); L('y', [.06, -.21, .58], [[0, 0], [0, .075], [-.015, .075], [-.015, 0]], 14, K.dark);   // handwheels
  const t0 = M.M.length;
  M.box(-.12, .12, -.11, .11, -.11, .11, K.gun);                                                                     // breech ring
  L('x', [.12, 0, 0], [[0, 0], [0, .075], [.06, .068], [.70, .062], [.72, .072], [.75, .072], [.75, 0]], 18, K.gun); bore(M, K, .87, 0, 0, .075);   // barrel .75 m (TTT)
  L('x', [-.12, 0, 0], [[0, 0], [0, .085], [-.18, .082], [-.24, .09], [-.28, .095], [-.28, 0]], 18, K.gun);           // Venturi tube
  M.box(-.20, -.12, -.10, .10, -.10, .10, K.dark);
  for (let k = 0; k < 9; k++) { const a = -Math.PI * (.62 + k * .06); M.box(.20 * Math.cos(a) - .012, .20 * Math.cos(a) + .012, -.16, -.13, .20 * Math.sin(a) - .012, .20 * Math.sin(a) + .012, K.dark); }   // elevating arc teeth
  M.box(-.06, .16, .11, .19, .08, .16, K.dark); L('x', [.16, .15, .12], [[0, 0], [0, .025], [.04, .025], [.04, 0]], 8, K.glass);   // sight
  elevate(M, t0, th, [0, 0, .66]);
  return M;
}
// ---------- 5 cm Pak 38 — built from published dimensions, no drawing traced: 4.75 m long, 1.85 m wide, shield top 1.05 m;
//   pressed disc wheels R .37 on ±.78, axle Z .37; spaced double shield curved round the front (top view), leaning back,
//   over the wheels from Z .80, outer top corners cut, a slot for the barrel; lower apron slung forward; trunnion (−.25, .82); L/60 barrel 3.0 m from
//   the breech ring (X −.70) with its double-baffle muzzle brake to X 2.25; light split trails 2.15 m ----------
function pak38(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const sp = o.spread == null ? .40 : o.spread, th = o.elev == null ? 0 : o.elev;
  for (const sy of [-1, 1]) discWheel(M, K, 0, sy * .78, .37, .37, .12, sy, 6, .05);
  L('y', [0, -.72, .37], [[0, 0], [0, .04], [1.44, .04], [1.44, 0]], 10, K.dark);                                  // axle
  M.box(-.40, .20, -.25, .25, .32, .52, K.hull); for (const sy of [-1, 1]) M.box(-.42, -.08, sy * .14 - .03, sy * .14 + .03, .50, .86, K.hull);   // carriage, trunnion cheeks
  // shield: strips along an arc (radius 1.5, front at X .32), leaning back .25 per metre of height, top Z 1.05 cut to .93 at the edge;
  // between the wheels from Z .42, over them (|y| > .68) from Z .80, clear of the tyres (top Z .74)
  const sx = (y, z, back) => .32 - (1.5 - Math.sqrt(1.5 * 1.5 - y * y)) - (z - .42) * .25 - back, top = y => (Math.abs(y) < .68 ? 1.05 : 1.05 - (Math.abs(y) - .68) * .7);
  const Y = [.05, .20, .35, .50, .68, .85];
  for (const sy of [-1, 1]) for (const back of [0, .03]) for (let i = 0; i + 1 < Y.length; i++) {
    const [a, b] = [Y[i] * sy, Y[i + 1] * sy], z0 = Y[i] >= .68 ? .80 : .42;
    slab(M, [[sx(a, z0, back), a, z0], [sx(b, z0, back), b, z0], [sx(b, top(b), back), b, top(b)], [sx(a, top(a), back), a, top(a)]], [-.008, 0, 0], K.hull);
  }
  for (const sy of [-1, 1]) M.box(.04, .18, sy * .50 - .025, sy * .50 + .025, .34, .46, K.dark);                    // shield brackets
  slab(M, [[sx(.30, .92, -.004), .30, .92], [sx(.44, .92, -.004), .44, .92], [sx(.44, .98, -.004), .44, .98], [sx(.30, .98, -.004), .30, .98]], [.004, 0, 0], K.black);   // sight window (left)
  slab(M, [[.30, -.60, .42], [.30, .60, .42], [.40, .60, .14], [.40, -.60, .14]], [-.010, 0, -.005], K.hull);       // lower apron, slung forward
  trails(M, K, -.30, .18, .40, 2.15, .22, .15, .11, .11, 1.85, .30, .17, sp, null);
  const t0 = M.M.length;
  // gun group about the trunnion (local X = drawing X + .25)
  M.box(-.45, -.20, -.10, .10, -.10, .10, K.gun);                                                                    // breech ring (X −.70 … −.45)
  L('x', [-.20, 0, 0], [[0, 0], [0, .065], [.40, .060], [.42, .048], [2.48, .040], [2.50, .040], [2.50, 0]], 16, K.gun);   // L/60 tube
  L('x', [2.30, 0, 0], [[0, 0], [0, .045], [.02, .058], [.07, .058], [.08, .038], [.11, .038], [.12, .058], [.18, .058], [.20, .045], [.20, 0]], 14, K.gun); bore(M, K, 2.50, 0, 0, .05);   // double-baffle brake
  M.box(-.15, 1.00, -.08, .08, -.14, -.05, K.hull); for (const sy of [-1, 1]) L('x', [-.10, sy * .045, -.10], [[0, 0], [0, .035], [1.05, .035], [1.05, 0]], 10, K.dark);   // cradle, recoil cylinders
  M.box(-.40, -.12, .13, .20, .00, .20, K.dark); M.box(-.125, -.115, .14, .19, .12, .18, K.glass);                    // sight (left)
  L('y', [-.30, .16, -.12], [[0, 0], [0, .09], [.02, .09], [.02, 0]], 14, K.dark); L('y', [-.32, -.16, -.12], [[0, 0], [0, .08], [-.02, .08], [-.02, 0]], 14, K.dark);   // handwheels
  elevate(M, t0, th, [-.25, 0, .82]);
  return M;
}
// ---------- 7.5 cm Pak 40 — J. L. Rue side (119.4 px/m from its foot scale: 6.27 m, shield 1.26) + 4-view / 5-view + photos ----------
// spoked wheels R .40 on ±.81, axle Z .40; shield: two spaced plates (outer + inner, 30 mm apart) meeting in a V that points FORWARD (top view),
//   crease X .30 at the bottom, outer edges swept back .40, leaning back .22 to the top Z 1.25, outer top corners chamfered, ±.05 slot for the gun,
//   sight window in the left half; lower apron hinged under it and slung forward to Z .14; L/46 barrel 3.50 m from the breech ring (X −.62) to the
//   double-baffle muzzle brake (X 2.88), bore Z .96, cradle + recoil cylinders, breech ring X −1.08 … −.62, sight on the left; split trails 3.45 m
function pak40(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const sp = o.spread == null ? .40 : o.spread, th = o.elev == null ? 0 : o.elev;
  for (const sy of [-1, 1]) spokedWheel(M, K, 0, sy * .81, .40, .40, .13, sy, 10, .06);
  L('y', [0, -.74, .40], [[0, 0], [0, .05], [1.48, .05], [1.48, 0]], 10, K.dark);
  M.box(-.45, .25, -.30, .30, .38, .62, K.hull); for (const sy of [-1, 1]) M.box(-.50, .20, sy * .17 - .03, sy * .17 + .03, .60, .98, K.hull);   // lower / upper carriage cheeks
  // shield half: point at lateral fraction s (0 crease … 1 outer edge) and height z, pushed back by `back` for the inner plate
  const SP = (sy, s, z, back) => [.30 - s * .40 - (z - .52) * .30 - back, sy * (.05 + s * .65), z];
  const OUT = [[0, .52], [1, .52], [1, 1.12], [.84, 1.25], [0, 1.25]];
  for (const sy of [-1, 1]) {
    const a = SP(sy, 0, .52, 0), b = SP(sy, 1, .52, 0), c = SP(sy, 0, 1.25, 0), u = sub(b, a), v = sub(c, a);
    let n = nrm(cross(u, v)); if (n[0] < 0) n = neg(n);                                                              // outward (forward) normal
    const T = [-n[0] * .008, -n[1] * .008, -n[2] * .008];
    slab(M, OUT.map(([s, z]) => SP(sy, s, z, 0)), T, K.hull);                                                       // outer plate
    slab(M, OUT.map(([s, z]) => SP(sy, s, z, .035)), T, K.hull);                                                    // inner plate
    for (const [s, z] of [[1, .52], [1, 1.12], [0, .52]]) { const p = SP(sy, s, z, 0), q = SP(sy, s, z, .035); M.box(Math.min(p[0], q[0]) - .005, Math.max(p[0], q[0]) + .005, p[1] - .012, p[1] + .012, z, z + .03, K.hull); }   // spacer edges
    for (const [s, z] of [[.15, .60], [.5, .60], [.85, .60], [.15, 1.17], [.5, 1.19], [.9, .95], [.9, .75]]) { const p = SP(sy, s, z, -.004); M.box(p[0] - .012, p[0] + .012, p[1] - .012, p[1] + .012, z - .012, z + .012, K.dark); }   // bolts
    if (sy > 0) slab(M, [[.45, 1.00], [.62, 1.00], [.62, 1.08], [.45, 1.08]].map(([s, z]) => SP(sy, s, z, -.004)), [n[0] * .004, n[1] * .004, n[2] * .004], K.black);   // sight window (left)
    M.box(.12, .26, sy * .52 - .03, sy * .52 + .03, .40, .60, K.dark);                                                // shield bracket to the axle
  }
  slab(M, [[.30, -.62, .50], [.30, .62, .50], [.46, .62, .14], [.46, -.62, .14]], [-.012, 0, -.006], K.hull);       // lower apron, slung forward
  for (const sy of [-1, 1]) L('y', [.30, sy * .32, .50], [[0, 0], [0, .018], [sy * .18, .018], [sy * .18, 0]], 8, K.dark);   // apron hinges
  trails(M, K, -.45, .22, .42, 3.08, .26, .22, .15, .15, 2.50, .40, .22, sp, null);   // trail end X −3.53 as drawn (overall 6.36 m)
  const t0 = M.M.length;
  // (gun frame: u = X + .30 from the trunnion; parts placed at the drawing's X)
  M.box(-.78, -.32, -.13, .13, -.12, .14, K.gun);                                                                    // breech ring + block (X −1.08 … −.62)
  L('x', [-.32, 0, 0], [[0, 0], [0, .08], [.45, .075], [.47, .062], [3.20, .05], [3.22, .05], [3.22, 0]], 16, K.gun);   // L/46 tube (X −.62 … 2.60)
  L('x', [2.90, 0, 0], [[0, 0], [0, .062], [.03, .075], [.09, .075], [.10, .05], [.13, .05], [.14, .075], [.22, .075], [.23, .062], [.23, 0]], 16, K.gun); bore(M, K, 3.13, 0, 0, .075);   // muzzle brake to X 2.83 → 3.45 m
  M.box(-.30, .75, -.10, .10, -.17, -.06, K.hull); for (const sy of [-1, 1]) L('x', [-.25, sy * .06, -.11], [[0, 0], [0, .045], [1.25, .045], [1.25, 0]], 12, K.dark);   // cradle + recoil cylinders
  M.box(.70, 1.04, -.09, .09, -.22, .02, K.hull);                                                                     // spring housing (front, X .40 … .74)
  M.box(-.70, -.28, .16, .26, .02, .30, K.dark); M.box(-.285, -.275, .18, .24, .18, .26, K.glass);                    // sight (left, X −1.0 … −.58)
  M.box(-1.14, -.78, -.08, .08, -.08, .06, K.dark);                                                                   // firing box / guard (X −1.44 … −1.08)
  elevate(M, t0, th, [-.30, 0, .96]);
  return M;
}
// ---------- 8.8 cm Flak 36 with shield on the Sd.Anh. 202 — lower part traced on the Trumpeter side (44 px/m from the 4.938 m barrel, ground y 255):
//   bogies X +2.11 / −2.39, wheels R .49; cruciform main beam LOW between the bogies (Z .52 … .75) with the rear arm to X −3.1; cone pedestal from the platform
//   (R .50 at Z .75) to the top carriage (R .27 at Z 1.82); upper part from the Flak 18 drawing + model photo: stepped barrel (thin L/56 tube, cone step, thick
//   jacket, ring, cradle), recuperator above, two cylinders under the barrel; V shield on the top carriage, its lower edge (Z 1.12) clear of the bogies.
//   Packed (spread 0): on its bogies, drawbar ahead, arm jacks raised, side outriggers folded up. Set up (S7 batch 4): the bogies and drawbar taken away,
//   the side outriggers swung down level (their folded length, to ±1.66) and four jacks down on their pads, carrying the cross as high as the bogies did ----------
function flak36(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const set = o.spread !== 0, th = o.elev == null ? .10 : o.elev, wood = M.mat([118, 76, 44], { spec: .15, noise: .8 }), B0 = .52, B1 = .75, JZ = set ? 0 : .26;
  const drum = (x, y, z) => { const s = Math.sign(y); L('y', [x, y - s * .11, z], [[0, 0], [0, .25], [s * .22, .25], [s * .22, 0]], 22, K.dark); L('y', [x, y + s * .11, z], [[0, .20], [0, .24], [s * .03, .24], [s * .03, .20], [0, .20]], 20, wood);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; rod(M, [x, y + s * .125, z], [x + .21 * Math.cos(a), y + s * .125, z + .21 * Math.sin(a)], .01, K.dark, 4); } };
  // --- bogies: wheels, mudguards with side skirts, frame, two winch drums each, axle (packed only)
  for (const [bx, front] of set ? [] : [[2.11, 1], [-2.39, 0]]) {
    for (const sy of [-1, 1]) { discWheel(M, K, bx, sy * .86, .49, .49, .24, sy, 5, .045); fender(M, bx, sy * .86, .49, .57, .30, -Math.PI * .02, Math.PI * 1.02, K.hull);
      M.box(bx - .58, bx + .58, sy > 0 ? 1.01 : -1.03, sy > 0 ? 1.03 : -1.01, .52, .74, K.hull); }
    L('y', [bx, -.76, .49], [[0, 0], [0, .06], [1.52, .06], [1.52, 0]], 10, K.dark);
    M.box(bx - .62, bx + .62, -.62, .62, .62, 1.02, K.hull);
    for (const sy of [-1, 1]) drum(bx, sy * .36, 1.35);                                                                  // winch drums above the wheels, both sides
  }
  if (!set) { rod(M, [2.73, 0, .70], [5.45, 0, .70], .045, K.dark, 6); L('y', [5.53, -.03, .70], [[0, .05], [0, .09], [.06, .09], [.06, .05], [0, .05]], 14, K.dark); }   // drawbar + eye
  // --- cruciform: low main beam between the bogies, rear arm end, centre plate, arm jacks (raised packed, on the ground set up), side outriggers
  M.box(-3.10, 2.75, -.18, .18, B0, B1, K.hull);
  for (const x of [-3.0, 2.68]) { M.box(x - .06, x + .06, -.05, .05, JZ + .04, B0, K.dark); L('z', [x, 0, JZ], [[0, 0], [0, .12], [.04, .12], [.04, 0]], 14, K.dark); }
  L('z', [0, 0, B1], [[0, 0], [0, .58], [.06, .58], [.06, 0]], 30, K.hull);
  for (const sy of [-1, 1]) {
    if (set) { beam(M, [.02, sy * .48, .635], [.02, sy * 1.66, .635], .18, .13, .24, .18, K.hull);   // swung down level from its hinge, its jack under the end
      M.box(-.04, .08, sy * 1.60 - .05, sy * 1.60 + .05, .04, .58, K.dark); L('z', [.02, sy * 1.60, 0], [[0, 0], [0, .15], [.04, .15], [.04, 0]], 16, K.dark); }
    else { beam(M, [.02, sy * .48, B1 + .02], [.12, sy * .54, 1.95], .18, .13, .24, .18, K.hull); L('z', [.12, sy * .54, 1.95], [[0, 0], [0, .15], [.04, .15], [.04, 0]], 16, K.dark); }
  }
  // --- cone pedestal + traverse ring + top carriage with its cheeks, handwheels, fuze setter
  L('z', [0, 0, B1 + .06], [[0, 0], [0, .50], [.10, .48], [1.01, .27], [1.01, 0]], 28, K.hull);
  L('z', [0, 0, 1.82], [[0, 0], [0, .44], [.07, .44], [.07, 0]], 28, K.dark);
  M.box(-.85, .45, -.36, .36, 1.89, 2.02, K.hull);
  for (const sy of [-1, 1]) extrudeXZ(M, [[.45, 1.95], [.30, 2.26], [-.20, 2.36], [-.66, 2.24], [-.85, 1.95]], sy > 0 ? .30 : -.36, sy > 0 ? .36 : -.30, K.hull);
  L('y', [-.10, .37, 1.98], [[0, 0], [0, .16], [.02, .16], [.02, 0]], 18, K.dark); L('y', [-.55, .37, 1.98], [[0, 0], [0, .14], [.02, .14], [.02, 0]], 18, K.dark);   // layers' handwheels (left)
  M.box(-1.20, -.86, -.70, -.40, 1.95, 2.42, K.dark); M.box(-1.17, -.89, -.68, -.42, 2.42, 2.46, K.hull);                    // fuze setter (rear right)
  // --- V shield carried on the top carriage (two panels creased forward, leaning back), centre piece under the gun slot, two support arms
  const SZ0 = 1.12, SZ1 = 2.88, cx = z => 1.00 - (z - SZ0) / (SZ1 - SZ0) * .40, hw = z => 1.22 - (z - SZ0) / (SZ1 - SZ0) * .12, T = .012;
  const sp = (sy, f, z) => [cx(z) - f * .20, sy * (.14 + f * (hw(z) - .14)), z];
  for (const sy of [-1, 1]) {
    slab(M, [sp(sy, 0, SZ0), sp(sy, 1, SZ0), sp(sy, 1, SZ1 - .14), sp(sy, .82, SZ1), sp(sy, 0, SZ1)], [-T, -sy * T * .4, -T * .25], K.hull);
    for (const [f, z] of [[.3, 1.2], [.7, 1.2], [.3, 2.8], [.7, 2.8], [.95, 2.0], [.5, 2.0]]) { const q = sp(sy, f, z); M.box(q[0] + .002, q[0] + .016, q[1] - .015, q[1] + .015, z - .015, z + .015, K.dark); }
    rod(M, [.30, sy * .33, 2.10], [cx(2.10) - .04, sy * .50, 2.10], .035, K.dark, 6);                                       // support arm to the cheek
  }
  slab(M, [sp(-1, 0, SZ0), sp(1, 0, SZ0), sp(1, 0, 1.86), sp(-1, 0, 1.86)], [-T, 0, -T * .25], K.hull);                      // under the gun slot
  // --- gun group about the trunnion (−.28, 2.12), bore .04 above (muzzle X 3.87 as drawn): breech, cradle, stepped barrel, recuperator above, two cylinders below, loading tray, sight
  const t0 = M.M.length, BO = .04;
  M.box(-.80, -.40, -.17, .17, BO - .17, BO + .19, K.gun);                                                                   // breech ring
  M.box(-.40, 1.31, -.19, .19, BO - .21, BO + .21, K.hull);                                                                  // cradle
  L('x', [-.40, 0, BO], [[0, 0], [0, .14], [1.71, .14], [1.71, .158], [1.79, .158], [1.79, .125], [2.51, .125], [2.60, .088], [4.45, .085], [4.46, .093], [4.55, .093], [4.55, 0]], 20, K.gun);   // stepped barrel to X 3.70
  bore(M, K, 4.15, 0, BO, .088);
  L('x', [-.62, 0, BO + .36], [[0, 0], [0, .12], [1.93, .12], [1.95, .09], [2.02, .09], [2.02, 0]], 16, K.gun);              // recuperator above
  L('x', [.10, 0, BO - .24], [[0, 0], [0, .085], [1.85, .085], [1.87, .065], [1.87, 0]], 14, K.gun);                         // two cylinders under the barrel
  L('x', [.10, 0, BO - .40], [[0, 0], [0, .10], [1.82, .10], [1.84, .075], [1.84, 0]], 14, K.gun);
  M.box(1.20, 1.30, -.12, .12, BO - .52, BO - .14, K.dark);                                                                 // front yoke round them
  M.box(-1.65, -.80, -.10, .10, BO - .29, BO - .21, K.dark); for (let k = 0; k < 8; k++) M.box(-1.60 + k * .10, -1.57 + k * .10, -.11, .11, BO - .21, BO - .18, K.dark);   // loading tray
  M.box(-.20, .12, .30, .44, BO + .08, BO + .26, K.dark); M.box(.115, .125, .32, .42, BO + .12, BO + .22, K.glass);           // sight (left)
  elevate(M, t0, th, [-.28, 0, 2.12]);
  return M;
}
// ---------- 2 cm Flak 38, emplaced — side outline traced on the DAK guide (91 px/m from the 1.30 m barrel; X = (x − 115)/91, Z = (152 − y)/91):
//   platform (two front arms to X .85, one rear to −.80, after the photo / CAD), top Z .11; cradle ring centre (0, .54) R .27 = bore; barrel with collar,
//   slotted flash hider and cone to X 1.30; angular shield (flat plates creased at (.56, .50), wings swept back); seat behind on the left: backrest X −.77 … −.63
//   (Z .19 … .65), pan to −.20 at Z .30; reflector sight on its arm (−.38 … −.22, Z .79 … .90); handwheel (−.24, .52) ----------
function flak38(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const th = o.elev == null ? .18 : o.elev, seat = M.mat([60, 50, 42], { spec: .1, noise: .8 });
  // platform (AWM photo + CAD): three flat box arms — two forward (front pads X .85, ±.72) and one rear (X −.80) — with lightening slots, tall screw jacks
  //   with a handwheel on top and big round pads; frame box under the seat, big traverse ring
  for (const [ex, ey] of [[.85, .72], [.85, -.72], [-.80, 0]]) { const l = Math.hypot(ex, ey), ux = ex / l, uy = ey / l;
    beam(M, [0, 0, .07], [ex - ux * .06, ey - uy * .06, .07], .12, .08, .22, .14, K.hull);
    for (const t of [.35, .60]) M.box(ux * t * l - .03, ux * t * l + .03, uy * t * l - .03, uy * t * l + .03, .105, .118, K.black);
    M.box(ex - .07, ex + .07, ey - .07, ey + .07, .05, .12, K.hull);                                                          // arm end block
    L('z', [ex, ey, 0], [[0, 0], [0, .13], [.025, .13], [.035, .06], [.035, 0]], 18, K.dark); rod(M, [ex, ey, .03], [ex, ey, .26], .028, K.dark, 8);   // pad + screw
    L('z', [ex, ey, .26], [[0, 0], [0, .055], [.025, .055], [.025, 0]], 12, K.dark); }                                          // handwheel cap
  M.box(-.62, -.18, -.30, .30, .02, .14, K.hull); M.box(-.58, -.22, -.26, .26, .14, .145, K.black);                          // frame box under the seat
  L('z', [0, 0, .11], [[0, 0], [0, .46], [.04, .46], [.04, .42], [.10, .42], [.10, 0]], 32, K.hull);                        // traverse ring
  M.box(-.60, .33, -.20, .20, .16, .24, K.hull);                                                                             // upper-carriage base
  // seat on the left behind the cradle: backrest, pan, foot rest
  for (const yy of [.16, .40]) rod(M, [-.62, yy, .26], [-.70, yy, .62], .012, K.dark, 5); M.box(-.74, -.66, .12, .44, .56, .66, seat);   // backrest pad on a thin frame (photo)
  M.box(-.60, -.24, .14, .42, .26, .30, seat); M.box(-.62, -.22, .16, .40, .22, .26, K.dark); M.box(-.10, .05, .14, .42, .14, .17, K.dark);
  // cradle ring housings (both sides), handwheels
  for (const sy of [-1, 1]) L('y', [0, sy * (sy > 0 ? .15 : .21), .54], [[0, 0], [0, .27], [.06, .27], [.06, 0]], 28, K.hull);
  L('y', [-.24, .25, .52], [[0, 0], [0, .08], [.02, .08], [.02, 0]], 14, K.dark); L('y', [-.30, -.25, .44], [[0, 0], [0, .08], [-.02, .08], [-.02, 0]], 14, K.dark);
  // angular shield (photo + CAD): flat plates — per half a lower plate (bottom (.46, .14) → crease (.56, .48)) and an upper plate leaning back to the top
  //   (.36, .90); each half has an inner panel (±.07 … ±.44) and an outer wing swept back .26 to ±.70; a gap round the barrel above Z .40; bolts
  const T = .010, PR = [[.46, .14], [.56, .48], [.36, .90]];
  for (const sy of [-1, 1]) for (let i = 0; i < 2; i++) { const [x0, z0] = PR[i], [x1, z1] = PR[i + 1], z1c = z1, x1c = (sy > 0 && i === 1) ? x0 + (x1 - x0) * (z1c - z0) / (z1 - z0) : x1;
    slab(M, [[x0, sy * .07, z0], [x0 - .04, sy * .44, z0], [x1c - .04, sy * .44, z1c], [x1c, sy * .07, z1c]], [-T, -sy * T * .1, 0], K.hull);              // inner panel
    slab(M, [[x0 - .04, sy * .44, z0], [x0 - .30, sy * .70, z0], [x1 - .30, sy * .70, z1 - .04], [x1 - .04, sy * .44, z1]], [-T * .7, -sy * T * .7, 0], K.hull); }   // wing
  slab(M, [[.46, -.07, .14], [.46, .07, .14], [.54, .07, .40], [.54, -.07, .40]], [-T, 0, 0], K.hull);                     // centre plate under the barrel gap
  for (const sy of [-1, 1]) for (const [f, z] of [[.3, .22], [.3, .44], [.3, .62], [.9, .30], [.9, .66]]) { const x = z < .48 ? .46 + (z - .14) / .34 * .10 : .56 - (z - .48) / .42 * .20;
    M.box(x + .002, x + .014, sy * (.07 + f * .37) - .012, sy * (.07 + f * .37) + .012, z - .012, z + .012, K.dark); }
  for (const sy of [-1, 1]) rod(M, [.10, sy * .20, .54], [.50, sy * .30, .50], .02, K.dark, 5);                          // shield brackets on the cradle
  // gun group about the cradle centre (0, .54) = bore: receiver, barrel + flash hider to X 1.30, magazine (left), reflector sight on its arm
  const t0 = M.M.length;
  M.box(-.48, .10, -.065, .065, -.07, .08, K.gun);
  // barrel (photo): collar where it leaves the shield, slim barrel, slotted flash-hider sleeve, cone opening to the muzzle at X 1.30
  L('x', [.05, 0, 0], [[0, 0], [0, .052], [.13, .052], [.14, .036], [.20, .030], [.97, .026], [.98, .031], [1.06, .031], [1.25, .046], [1.25, 0]], 16, K.gun);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; M.box(1.0, 1.04, .0315 * Math.cos(a) - .006, .0315 * Math.cos(a) + .006, .0315 * Math.sin(a) - .006, .0315 * Math.sin(a) + .006, K.black); }   // flash-hider slots
  bore(M, K, 1.30, 0, 0, .020);
  M.box(-.08, .22, .07, .19, -.13, .08, K.dark);
  polyline(M, [[-.05, .20, .10], [-.25, .27, .30], [-.30, .27, .36]], .015, K.dark, 4);
  M.box(-.38, -.22, .21, .33, .25, .36, K.dark); M.box(-.385, -.375, .23, .31, .28, .33, K.glass);
  elevate(M, t0, th, [0, 0, .54]);
  return M;
}
// ---------- Bofors 40 mm L/60 on the British four-wheeled carriage (Mk III) — built from published dimensions, no drawing traced:
//   barrel 2.25 m from the receiver plus the conical flash hider, wheels R .45 on a 1.56 m track, axles ±1.25, towbar to X −2.6;
//   set up: side outriggers swung out to ±1.75 and four levelling jacks down (cruciform), barrel raised; packed (spread 0): outriggers
//   folded up, jacks raised, barrel level in its travel lock. Two layers sit left and right of the gun (seat pans Z .81 … .85, footrests Z .55),
//   handwheels and ring sights in front of them; 4-round clips stand in the auto-loader above the receiver; no shield ----------
function bofors(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const set = o.spread !== 0, th = o.elev ?? (set ? .30 : 0), brass = M.mat([156, 124, 64], { spec: .5 }), seat = M.mat([60, 50, 42], { spec: .1, noise: .8 });
  const pad = (x, y, z) => { L('z', [x, y, 0], [[0, 0], [0, .12], [.03, .12], [.04, .05], [.04, 0]], 16, K.dark); rod(M, [x, y, .03], [x, y, z], .03, K.dark, 8); };
  // chassis: two side members, cross members, axles with mudguarded wheels, towbar A-frame with its eye at the rear
  for (const sy of [-1, 1]) M.box(-1.60, 1.60, sy * .32 - .06, sy * .32 + .06, .42, .62, K.hull);
  for (const x of [-1.55, -.45, .45, 1.55]) M.box(x - .06, x + .06, -.32, .32, .44, .60, K.hull);
  for (const ax of [-1.25, 1.25]) {
    L('y', [ax, -.72, .45], [[0, 0], [0, .05], [1.44, .05], [1.44, 0]], 10, K.dark);
    for (const sy of [-1, 1]) { discWheel(M, K, ax, sy * .78, .45, .45, .20, sy, 6, .04); fender(M, ax, sy * .78, .45, .52, .26, -Math.PI * .02, Math.PI * 1.02, K.hull); }
  }
  for (const sy of [-1, 1]) rod(M, [-1.60, sy * .30, .52], [-2.50, sy * .04, .52], .04, K.hull, 6);
  L('y', [-2.62, -.02, .52], [[0, .05], [0, .09], [.04, .09], [.04, .05], [0, .05]], 14, K.dark);                          // towing eye
  // levelling jacks at both chassis ends; side outriggers out to ±1.75 with their jacks, or folded up beside the mount
  for (const x of [-1.75, 1.75]) { M.box(x - .15, x + .15, -.10, .10, .44, .58, K.hull); set ? pad(x, 0, .46) : rod(M, [x, 0, .30], [x, 0, .80], .03, K.dark, 8); }
  for (const sy of [-1, 1]) {
    const tip = set ? [0, sy * 1.75, .50] : [0, sy * .46, 1.45];
    beam(M, [0, sy * .38, .52], tip, .14, .09, .20, .14, K.hull);
    if (set) pad(0, sy * 1.75, .46);
  }
  // pedestal, traverse ring, top carriage with trunnion cheeks, layers' platforms: seat pans with backrests, footrests, handwheels, ring sights
  L('z', [0, 0, .62], [[0, 0], [0, .46], [.08, .46], [.08, .40], [.18, .40], [.18, 0]], 32, K.hull);
  M.box(-.75, .45, -.42, .42, .80, .98, K.hull);
  for (const sy of [-1, 1]) {
    extrudeXZ(M, [[.35, .98], [.30, 1.42], [-.10, 1.50], [-.40, 1.40], [-.45, .98]], sy > 0 ? .17 : -.23, sy > 0 ? .23 : -.17, K.hull);
    const y = sy * .72;
    M.box(-.70, -.20, y - .18, y + .18, .80, .86, K.hull);                                                                  // platform arm
    M.box(-.62, -.30, y - .15, y + .15, .81, .85, seat); for (const yy of [y - .10, y + .10]) rod(M, [-.62, yy, .85], [-.70, yy, 1.20], .012, K.dark, 5); M.box(-.74, -.68, y - .14, y + .14, 1.08, 1.20, seat);
    M.box(-.30, .05, y - .17, y + .17, .53, .56, K.dark); rod(M, [-.25, y, .56], [-.45, y, .80], .02, K.dark, 5);        // footrest on its strut
    rod(M, [-.18, sy * .25, 1.17], [-.18, y, 1.17], .02, K.dark, 5); L('x', [-.18, y, 1.17], [[0, 0], [0, .16], [.02, .16], [.02, .14], [0, .14]], 18, K.dark);   // handwheel
    rod(M, [.05, sy * .25, 1.30], [.05, y, 1.30], .015, K.dark, 5); rod(M, [.05, y, 1.30], [.05, y, 1.40], .015, K.dark, 5);
    polyline(M, Array.from({ length: 13 }, (_, k) => { const a = k * Math.PI / 6; return [.05, y + .12 * Math.cos(a), 1.52 + .12 * Math.sin(a)]; }), .006, K.dark, 4);   // ring sight
  }
  // gun group about the trunnion (0, 1.35) = bore: receiver, auto-loader guides with a clip, recoil spring sleeve, barrel, flash hider
  const t0 = M.M.length;
  M.box(-.85, .25, -.14, .14, -.15, .18, K.gun);
  for (const sy of [-1, 1]) M.box(-.55, .05, sy * .09 - .015, sy * .09 + .015, .18, .44, K.gun);
  for (let k = 0; k < 4; k++) L('z', [-.36 + k * .065, 0, .18], [[0, 0], [0, .025], [.26, .022], [.30, .012], [.30, 0]], 10, brass);   // a clip of four rounds
  M.box(-.85, -.55, -.10, .10, -.38, -.15, K.dark);                                                                         // ejection chute
  L('x', [.25, 0, 0], [[0, 0], [0, .085], [.70, .085], [.72, .05], [2.25, .042], [2.25, 0]], 16, K.gun);                     // spring sleeve + barrel
  L('x', [2.50, 0, 0], [[0, 0], [0, .048], [.32, .085], [.34, .085], [.34, 0]], 16, K.gun); bore(M, K, 2.85, 0, 0, .04);  // conical flash hider
  elevate(M, t0, th, [0, 0, 1.35]);
  return M;
}
// ---------- 7.5 cm le.IG 18 — built from published dimensions, no drawing traced: barrel .885 m (L/11.8) running in the big square breech
//   casing (its sliding "shotgun" breech), recoil cylinder below; spoked steel wheels R .41 on ±.58, axle Z .41; small flat shield ±.62
//   leaning back, chamfered top, slot for the barrel; single box trail to the spade at X −2.05, lunette and handspikes at the end;
//   howitzer at .15 rad, the trunnion (−.05, .72) ----------
function leig18(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const th = o.elev == null ? .15 : o.elev;
  for (const sy of [-1, 1]) spokedWheel(M, K, 0, sy * .58, .41, .41, .09, sy, 12, .035);
  L('y', [0, -.53, .41], [[0, 0], [0, .045], [1.06, .045], [1.06, 0]], 10, K.dark);
  // shield: one flat plate in front of the axle, leaning back, top corners chamfered, a slot for the barrel; lower edge clear of the ground
  const SX = z => .16 - (z - .22) * .12;
  for (const sy of [-1, 1]) slab(M, [[SX(.22), sy * .07, .22], [SX(.22), sy * .62, .22], [SX(.92), sy * .62, .92], [SX(1.02), sy * .52, 1.02], [SX(1.02), sy * .07, 1.02]], [-.008, 0, -.001], K.hull);
  slab(M, [[SX(.22), -.07, .22], [SX(.22), .07, .22], [SX(.56), .07, .56], [SX(.56), -.07, .56]], [-.008, 0, -.001], K.hull);
  for (const sy of [-1, 1]) for (const [y, z] of [[.2, .3], [.5, .3], [.5, .85], [.2, .95]]) M.box(SX(z) + .001, SX(z) + .012, sy * y - .012, sy * y + .012, z - .012, z + .012, K.dark);   // bolts
  for (const sy of [-1, 1]) M.box(.02, .14, sy * .40 - .025, sy * .40 + .025, .40, .62, K.dark);                     // shield brackets
  // top carriage cheeks with the trunnions, box trail to the spade, lunette, handspikes
  for (const sy of [-1, 1]) extrudeXZ(M, [[.18, .44], [.12, .76], [-.18, .80], [-.40, .62], [-.40, .44]], sy > 0 ? .12 : -.15, sy > 0 ? .15 : -.12, K.hull);
  M.box(-.40, .18, -.15, .15, .40, .48, K.hull);
  beam(M, [-.30, 0, .44], [-2.00, 0, .18], .22, .13, .30, .18, K.hull);
  for (const sy of [-1, 1]) for (const x of [-.75, -1.15, -1.50]) L('y', [x, sy * (.15 + .035 * (x + .30)), .42 + .15 * (x + .30)], [[0, 0], [0, .035], [sy * .004, .035], [sy * .004, 0]], 10, K.black);   // lightening holes
  slab(M, [[-2.00, -.20, .22], [-2.00, .20, .22], [-2.12, .20, 0], [-2.12, -.20, 0]], [.03, 0, 0], K.hull);         // spade
  rod(M, [-2.00, 0, .17], [-2.30, 0, .17], .03, K.dark, 6); L('y', [-2.36, -.02, .17], [[0, .03], [0, .06], [.04, .06], [.04, .03], [0, .03]], 12, K.dark);   // lunette
  for (const sy of [-1, 1]) rod(M, [-1.55, sy * .09, .30], [-1.95, sy * .20, .30], .018, K.dark, 5);                 // handspikes
  M.box(-.30, -.10, .16, .20, .60, .80, K.dark); L('y', [-.22, .21, .64], [[0, 0], [0, .09], [.015, .09], [.015, 0]], 14, K.dark);   // elevating box + handwheel (left)
  L('y', [-.22, -.21, .58], [[0, 0], [0, .08], [-.015, .08], [-.015, 0]], 14, K.dark);                              // traversing handwheel (right)
  // gun group about the trunnion: square breech casing, short barrel with its muzzle ring, recoil cylinder + cradle below, sight post (left)
  const t0 = M.M.length;
  M.box(-.55, .08, -.13, .13, -.12, .16, K.gun); M.box(-.58, -.55, -.10, .10, -.09, .13, K.dark);                     // breech casing + rear plate
  L('x', [.08, 0, 0], [[0, 0], [0, .068], [.46, .058], [.47, .066], [.52, .066], [.52, 0]], 16, K.gun); bore(M, K, .60, 0, 0, .075);
  L('x', [-.40, 0, -.20], [[0, 0], [0, .05], [.80, .05], [.80, 0]], 14, K.dark); M.box(-.40, .42, -.09, .09, -.27, -.13, K.hull);
  for (let k = 0; k < 8; k++) { const a = -Math.PI * (.55 + k * .05); M.box(.22 * Math.cos(a) - .012, .22 * Math.cos(a) + .012, .155, .17, .22 * Math.sin(a) - .012, .22 * Math.sin(a) + .012, K.dark); }   // elevating arc
  rod(M, [-.20, .17, .05], [-.24, .17, .36], .018, K.dark, 6); M.box(-.32, -.14, .13, .23, .36, .46, K.dark); M.box(-.145, -.135, .15, .21, .39, .44, K.glass);   // panoramic sight
  elevate(M, t0, th, [-.05, 0, .72]);
  return M;
}
// ---------- 21 cm Obice da 210/22 (Italian, in German service) — v214 buildObice210, traced on an illustration (v122/v123) ----------
// two tandem wheel pairs R .50 on walking beams (±.80, axles X −.55 and .56) with mudguards; firing base and plate under the
// top carriage, riveted rear beam, cheeks with the elevating sector; box trails from (−1.40, ±.36) spread .40 rad to end boxes
// with two rows of tall spades; gun group about the trunnion (−1.72, 1.40) at .35 rad: breech, cradle, L/22 tube, recuperators
function obice210(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const sp = o.spread == null ? .40 : o.spread, th = o.elev == null ? .35 : o.elev;
  for (const sy of [-1, 1]) {
    for (const x of [-.55, .56]) { discWheel(M, K, x, sy * .80, .50, .50, .28, sy, 8, .06); L('y', [x, sy * .64, .53], [[0, 0], [0, .08], [sy * .05, .08], [sy * .05, 0]], 14, K.dark); }
    extrudeXZ(M, [[-.62, .45], [.63, .45], [.63, .60], [.12, .86], [-.12, .86], [-.62, .60]], sy > 0 ? .56 : -.64, sy > 0 ? .64 : -.56, K.hull);   // walking beam plate
    L('y', [0, sy * .64, .72], [[0, 0], [0, .13], [sy * .05, .13], [sy * .05, 0]], 16, K.dark);                               // pivot boss
    fender(M, .56, sy * .80, .53, .58, .34, -.75, Math.PI * .52, K.hull);                                                    // front mudguard
    M.box(-.62, .45, sy > 0 ? .66 : -.95, sy > 0 ? .95 : -.66, 1.04, 1.08, K.hull); fender(M, -.55, sy * .80, .53, .55, .29, Math.PI * .5, Math.PI * .78, K.hull);   // guard over the pair, rear lip
  }
  M.box(-.15, .15, -.60, .60, .62, .82, K.hull);                                                                             // cross beam at the pivot
  M.box(-1.05, -.10, -.30, .30, .62, .88, K.hull);                                                                           // beam to the base
  M.box(-1.86, -1.01, -.45, .45, .03, .94, K.hull); M.box(-2.10, -.90, -.60, .60, 0, .10, K.dark);                          // base block, firing plate
  M.box(-2.61, -1.22, -.42, .42, .94, 1.31, K.hull);                                                                         // riveted rear beam
  for (const sy of [-1, 1]) for (let k = 0; k < 12; k++) { const x = -2.55 + k * .11; for (const z of [1.00, 1.25]) M.box(x - .012, x + .012, sy * .425 - .01, sy * .425 + .01, z - .012, z + .012, K.dark); }
  for (const sy of [-1, 1]) extrudeXZ(M, [[-2.18, .94], [-2.18, 1.31], [-1.91, 1.47], [-1.49, 1.66], [-1.01, 1.70], [-.69, 1.57], [-.48, 1.31], [-.59, .99], [-1.01, .88]], sy > 0 ? .34 : -.42, sy > 0 ? .42 : -.34, K.hull);   // top-carriage cheeks
  L('y', [-1.65, .43, 1.20], [[0, .38], [0, .43], [.05, .43], [.05, .38], [0, .38]], 40, K.dark);                            // elevating sector rim, teeth, spokes, hubs
  for (let k = 0; k < 14; k++) { const a = Math.PI * (1.08 + k * .055); M.box(-1.65 + .45 * Math.cos(a) - .02, -1.65 + .45 * Math.cos(a) + .02, .43, .48, 1.20 + .45 * Math.sin(a) - .02, 1.20 + .45 * Math.sin(a) + .02, K.dark); }
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; rod(M, [-1.65, .45, 1.20], [-1.65 + .38 * Math.cos(a), .45, 1.20 + .38 * Math.sin(a)], .02, K.dark, 4); }
  L('y', [-1.65, .43, 1.20], [[0, 0], [0, .10], [.07, .10], [.07, 0]], 14, K.dark); L('y', [-1.05, .45, 1.10], [[0, 0], [0, .12], [.04, .12], [.04, 0]], 16, K.dark);
  // box trails, end boxes across them, two tall pointed spades either side of each trail, their blades in the ground
  for (const sy of [-1, 1]) {
    const d = [-Math.cos(sp), sy * Math.sin(sp)], n = [-d[1], d[0]], H = [-1.40, sy * .36, .45], Q = (t, a, z) => [H[0] + d[0] * t + n[0] * a, H[1] + d[1] * t + n[1] * a, z];
    beam(M, H, Q(3.30, 0, .14), .55, .23, .28, .25, K.hull);
    M.hex8([Q(3.28, -.55, .02), Q(4.18, -.55, .02), Q(4.18, .55, .02), Q(3.28, .55, .02), Q(3.28, -.55, .26), Q(4.18, -.55, .26), Q(4.18, .55, .26), Q(3.28, .55, .26)], K.hull);
    M.hex8([Q(3.24, -.58, -.02), Q(4.22, -.58, -.02), Q(4.22, .58, -.02), Q(3.24, .58, -.02), Q(3.24, -.58, .03), Q(4.22, -.58, .03), Q(4.22, .58, .03), Q(3.24, .58, .03)], K.dark);
    for (const a of [-.42, -.28, .28, .42]) { const b = Q(3.8, a, 0); M.box(b[0] - .03, b[0] + .03, b[1] - .03, b[1] + .03, .26, .275, K.black); }   // bolt heads
    for (const t of [3.50, 3.95]) for (const a of [-.40, -.20, .20, .40]) {
      const c = Q(t, a, 0), w = .07, tk = .035, S = (da, dt, z) => [c[0] + n[0] * da + d[0] * dt, c[1] + n[1] * da + d[1] * dt, z];
      M.hex8([S(-w, -tk, .26), S(-w, tk, .26), S(w, tk, .26), S(w, -tk, .26), S(-w * .6, -tk, .76), S(-w * .6, tk, .76), S(w * .6, tk, .76), S(w * .6, -tk, .76)], K.hull);
      M.hex8([S(-w * .6, -tk, .76), S(-w * .6, tk, .76), S(w * .6, tk, .76), S(w * .6, -tk, .76), S(0, -tk * .5, .86), S(0, tk * .5, .86), S(0, tk * .5, .86), S(0, -tk * .5, .86)], K.hull);   // pointed tip
      M.hex8([S(-w, -tk, -.16), S(-w, tk, -.16), S(w, tk, -.16), S(w, -tk, -.16), S(-w, -tk, .02), S(-w, tk, .02), S(w, tk, .02), S(w, -tk, .02)], K.dark);   // blade below the box
    }
  }
  // gun group about the trunnion (−1.72, 1.40): breech block, cradle, two cylinders under the barrel, front yoke, tube, recuperators
  const t0 = M.M.length;
  M.box(-.59, -.30, -.27, .27, -.14, .39, K.gun);
  M.box(-.30, 1.72, -.26, .26, -.09, .37, K.hull); L('x', [-.30, 0, .26], [[0, 0], [0, .25], [2.02, .25], [2.02, 0]], 22, K.hull);
  for (const sy of [-1, 1]) L('x', [.40, sy * .14, -.18], [[0, 0], [0, .11], [1.70, .11], [1.72, .085], [1.80, .085], [1.80, 0]], 16, K.gun);
  M.box(.30, .62, -.26, .26, -.30, -.06, K.hull);                                                                             // their rear bracket under the cradle
  M.box(1.72, 1.99, -.28, .28, -.32, .76, K.dark);                                                                           // front yoke
  L('x', [-.30, 0, .26], [[0, 0], [0, .15], [4.50, .15], [4.51, .172], [4.70, .172], [4.70, 0]], 20, K.gun); bore(M, K, 4.40, 0, .26, .21);   // tube, muzzle ring
  L('x', [-.46, 0, .66], [[0, 0], [0, .11], [2.21, .11], [2.22, .07], [2.45, .07], [2.45, 0]], 16, K.gun);
  L('x', [-.46, 0, .47], [[0, 0], [0, .10], [2.18, .10], [2.18, 0]], 16, K.gun);
  elevate(M, t0, th, [-1.72, 0, 1.40]);
  return M;
}
// ---------- Ordnance QF 25-pounder Mk II on Carriage Mk I, on its No. 1 firing platform (structure batch 4) — from published
// data, no drawing traced (docs/structure-references.md): 4.60 m from muzzle to towing eye, 2.13 m over the hubs, trunnion
// 1.16 m high, barrel 2.47 m with its double-baffle muzzle brake; the 9.00-16 tyres (R .44 on ±.87), the box trail, shield
// and platform (a steel disc 2.2 m across that the wheels stand on, so the gun turns all the way round) sized by eye.
// Origin on the ground under the axle; an emplacement's gun only (no packed form: spread is ignored) ----------
function g25pdr(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const th = o.elev == null ? .22 : o.elev, PT = .05, AZ = PT + .44;
  L('z', [0, 0, 0], [[0, 0], [0, 1.10], [PT, 1.10], [PT, 0]], 32, K.dark);                                          // the platform: a steel disc,
  L('z', [0, 0, PT], [[0, 1.02], [0, 1.10], [.03, 1.10], [.03, 1.02], [0, 1.02]], 32, K.dark);                      // its raised rim
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; beam(M, [.18 * Math.cos(a), .18 * Math.sin(a), PT + .01], [1.0 * Math.cos(a), 1.0 * Math.sin(a), PT + .01], .02, .02, .05, .05, K.dark); }   // ribs
  for (const sy of [-1, 1]) tyre(M, 0, sy * .87, AZ, .44, .23, sy, K.tyre, K.wheel, K.dark);
  L('y', [0, -.80, AZ], [[0, 0], [0, .05], [1.60, .05], [1.60, 0]], 10, K.dark);                                    // axle
  // box trail: two side plates from the axle to the end on the ground, closed above and below, open in the middle where the breech recoils
  for (const sy of [-1, 1]) extrudeXZ(M, [[.25, .32], [.25, .78], [-.55, .74], [-2.05, .30], [-2.32, .20], [-2.32, 0], [-1.80, 0]], sy > 0 ? .24 : -.30, sy > 0 ? .30 : -.24, K.hull);
  beam(M, [.10, 0, .74], [-.55, 0, .72], .06, .06, .60, .60, K.hull);                                               // top plate over the axle
  beam(M, [-1.35, 0, .52], [-2.30, 0, .21], .06, .06, .58, .52, K.hull);                                            // top plate behind the opening
  beam(M, [.10, 0, .34], [-1.80, 0, .08], .05, .05, .58, .54, K.hull);                                              // bottom plate
  slab(M, [[-1.90, -.30, .10], [-1.90, .30, .10], [-1.80, .30, -.18], [-1.80, -.30, -.18]], [-.04, 0, 0], K.hull);   // spade, its blade in the ground
  rod(M, [-2.32, 0, .14], [-2.46, 0, .18], .04, K.dark, 6); L('y', [-2.52, -.025, .18], [[0, .035], [0, .08], [.05, .08], [.05, .035], [0, .035]], 12, K.dark);   // towing eye
  for (const sy of [-1, 1]) rod(M, [-2.05, sy * .30, .36], [-2.20, sy * .44, .40], .02, K.dark, 5);                 // handspike brackets
  // saddle on the trail (4° traverse each side), trunnion cheeks up to 1.16 m
  M.box(-.55, .30, -.28, .28, .74, .86, K.hull);
  for (const sy of [-1, 1]) extrudeXZ(M, [[-.45, .86], [.22, .86], [.12, 1.24], [-.30, 1.24]], sy > 0 ? .17 : -.23, sy > 0 ? .23 : -.17, K.hull);
  // shield: a flat front plate either side of the barrel slot, between the wheels below and over them above, its wings swept back
  const sx = z => .32 - (z - .50) * .10;
  for (const sy of [-1, 1]) {
    slab(M, [[sx(.55), sy * .15, .55], [sx(.55), sy * .62, .55], [sx(.96), sy * .62, .96], [sx(.96), sy * .15, .96]], [-.012, 0, 0], K.hull);
    slab(M, [[sx(.96), sy * .15, .96], [sx(.96), sy * .95, .96], [sx(1.50), sy * .95, 1.50], [sx(1.62), sy * .85, 1.62], [sx(1.62), sy * .15, 1.62]], [-.012, 0, 0], K.hull);
    slab(M, [[sx(.96), sy * .95, .96], [sx(.96) - .25, sy * 1.0, .96], [sx(1.45) - .25, sy * 1.0, 1.45], [sx(1.50), sy * .95, 1.50]], [0, -sy * .012, 0], K.hull);
    M.box(sx(.75) - .30, sx(.75) - .01, sy * .45 - .025, sy * .45 + .025, .74, .80, K.dark);                         // shield stay to the saddle
  }
  slab(M, [[sx(.55), -.15, .55], [sx(.55), .15, .55], [sx(.85), .15, .85], [sx(.85), -.15, .85]], [-.012, 0, 0], K.hull);   // under the barrel slot
  slab(M, [[sx(1.30) + .004, .30, 1.30], [sx(1.30) + .004, .44, 1.30], [sx(1.38) + .004, .44, 1.38], [sx(1.38) + .004, .30, 1.38]], [.004, 0, 0], K.black);   // sight port (left)
  const t0 = M.M.length;
  // gun about the trunnion (−.12, 1.16): breech ring, tube 2.47 m, muzzle brake, cradle with the buffer-recuperator under the tube, dial sight, handwheels
  M.box(-.78, -.46, -.15, .15, -.16, .16, K.gun);
  L('x', [-.46, 0, 0], [[0, 0], [0, .105], [.55, .10], [.60, .085], [2.47, .068], [2.47, 0]], 18, K.gun);
  L('x', [2.01, 0, 0], [[0, 0], [0, .085], [.03, .10], [.10, .10], [.11, .07], [.15, .07], [.16, .10], [.24, .10], [.25, .08], [.25, 0]], 18, K.gun); bore(M, K, 2.261, 0, 0, .088);
  L('x', [-.40, 0, -.20], [[0, 0], [0, .10], [1.55, .10], [1.60, .07], [1.60, 0]], 14, K.gun);                       // buffer-recuperator
  M.box(-.42, .95, -.13, .13, -.33, -.08, K.hull);                                                                   // cradle
  M.box(-.30, -.10, .17, .27, .02, .24, K.dark); M.box(-.10, -.09, .19, .25, .12, .20, K.glass);                    // dial sight (left)
  L('y', [-.38, .25, -.12], [[0, 0], [0, .11], [.02, .11], [.02, 0]], 14, K.dark); L('y', [-.38, -.25, -.12], [[0, 0], [0, .11], [-.02, .11], [-.02, 0]], 14, K.dark);   // handwheels
  elevate(M, t0, th, [-.12, 0, 1.16]);
  return M;
}
// ---------- BL 5.5-inch Medium Gun Mk 3 on Carriage Mk 1/2 (structure batch 4) — from published data, no drawing traced
// (docs/structure-references.md): 7.49 m from muzzle to towing eye, 2.54 m over the hubs, trunnion 1.34 m high, barrel
// 4.19 m (L/30); the 13.50-20 tyres (R .57 on ±1.07), split trail (3.8 m, spades near the ends), shield and the two
// balancing presses either side of the cradle sized by eye. Fired off its wheels, trails spread; travelling (spread 0) the
// trails close on the towing eye. Origin on the ground under the axle ----------
function bl55(paint, o = {}) {
  const P = paint, M = new Mesh(), K = materials(M, P), L = (ax, oo, prof, seg, m) => M.lathe(ax, oo, prof, seg, m);
  const sp = o.spread == null ? .42 : o.spread, th = o.elev == null ? .30 : o.elev, AZ = .57;
  for (const sy of [-1, 1]) tyre(M, 0, sy * 1.07, AZ, .57, .34, sy, K.tyre, K.wheel, K.dark, 26);
  L('y', [0, -1.00, AZ], [[0, 0], [0, .07], [2.00, .07], [2.00, 0]], 12, K.dark);                                   // axle
  M.box(-.60, .40, -.48, .48, .48, .78, K.hull);                                                                     // axle tree and trail hinges
  trails(M, K, -.55, .40, .62, 3.80, .30, .30, .20, .20, 3.40, .55, .30, sp, null);   // ends at the towing eye 7.49 m from the muzzle
  M.box(-.70, .35, -.42, .42, .78, .92, K.hull);                                                                     // saddle (30° traverse each side)
  for (const sy of [-1, 1]) extrudeXZ(M, [[-.70, .92], [.35, .92], [.10, 1.40], [-.45, 1.40]], sy > 0 ? .30 : -.38, sy > 0 ? .38 : -.30, K.hull);   // trunnion cheeks
  // shield: two plates either side of the cradle, sloping back above
  const sx = z => .45 - (z - .70) * .12;
  for (const sy of [-1, 1]) {
    slab(M, [[sx(.70), sy * .30, .70], [sx(.70), sy * .85, .70], [sx(1.18), sy * .85, 1.18], [sx(1.18), sy * .30, 1.18]], [-.014, 0, 0], K.hull);   // between the wheels,
    slab(M, [[sx(1.18), sy * .30, 1.18], [sx(1.18), sy * 1.20, 1.18], [sx(1.85), sy * 1.20, 1.85], [sx(2.00), sy * 1.05, 2.00], [sx(2.00), sy * .30, 2.00]], [-.014, 0, 0], K.hull);   // over them
    M.box(sx(1.0) - .45, sx(1.0) - .01, sy * .70 - .03, sy * .70 + .03, .78, .92, K.dark);                         // shield stay
    for (const [y, z] of [[.40, .78], [.95, .78], [.40, 1.92], [.95, 1.80]]) M.box(sx(z) - .002, sx(z) + .012, sy * y - .015, sy * y + .015, z - .015, z + .015, K.dark);   // bolts
  }
  slab(M, [[sx(.70), -.30, .70], [sx(.70), .30, .70], [sx(1.05), .30, 1.05], [sx(1.05), -.30, 1.05]], [-.014, 0, 0], K.hull);   // under the cradle slot
  slab(M, [[sx(1.55) + .004, .45, 1.55], [sx(1.55) + .004, .62, 1.55], [sx(1.64) + .004, .62, 1.64], [sx(1.64) + .004, .45, 1.64]], [.004, 0, 0], K.black);   // sight port (left)
  const t0 = M.M.length;
  // gun about the trunnion (−.25, 1.34): breech ring, tube, cradle and recuperators under it, the balancing presses' cylinders beside it, sights, handwheels
  M.box(-1.20, -.80, -.24, .24, -.24, .26, K.gun);
  L('x', [-.80, 0, 0], [[0, 0], [0, .17], [1.10, .16], [1.20, .13], [4.00, .10], [4.02, .12], [4.20, .12], [4.20, 0]], 20, K.gun); bore(M, K, 3.401, 0, 0, .14);
  M.box(-.70, 1.70, -.22, .22, -.46, -.14, K.hull);                                                                  // cradle
  for (const sy of [-1, 1]) L('x', [-.55, sy * .12, -.30], [[0, 0], [0, .10], [2.10, .10], [2.14, .07], [2.14, 0]], 14, K.gun);   // recuperators
  for (const sy of [-1, 1]) { L('z', [.55, sy * .40, -.62], [[0, 0], [0, .11], [1.00, .11], [1.04, .08], [1.04, 0]], 14, K.hull);   // balancing presses (their foot on the saddle once elevated)
    M.box(.45, .65, Math.min(sy * .22, sy * .36), Math.max(sy * .22, sy * .36), -.30, -.18, K.dark); }   // their brackets on the cradle
  M.box(-.70, -.40, .24, .36, .02, .28, K.dark); M.box(-.40, -.39, .26, .34, .14, .24, K.glass);                    // dial sight (left)
  L('y', [-.60, .38, -.20], [[0, 0], [0, .14], [.02, .14], [.02, 0]], 14, K.dark); L('y', [-.60, -.38, -.20], [[0, 0], [0, .14], [-.02, .14], [-.02, 0]], 14, K.dark);   // handwheels
  elevate(M, t0, th, [-.25, 0, 1.34]);
  return M;
}
/** Elevate the part built since triangle t0 by th (radians) about the trunnion T. */
const elevate = (M, t0, th, T) => transform(M, t0, v7.ry(-th), T);

/** Builder by model id (data/art/models.json `builder`). */
export const TEAM_WEAPONS = { g57, g2pdr, g3in, g17pdr, c105, g75p, m81, ml3in, ml42, m1919, vickers, m2hb, mg42, mg34, lg40, pak38, pak40, flak36, flak38, bofors, leig18, obice210, g25pdr, bl55 };
