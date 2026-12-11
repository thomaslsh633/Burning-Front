// Vehicles (D7-3, docs/vehicle-model-plan.md Phase 1): v214's vehicle meshes, ported unchanged from
// legacy/js/0340…0410_17e_models-* (each drawn there over the line drawings and photos named above its builder; the
// vertices equal v214's), without the riders v214 baked in (jeep, M29, M7): crews are not drawn on vehicles.
// Model space as in bake.js (x forward, y left, z up, metres, origin on the ground; mesh.js `vehicle` moves it under the
// model's centre). A builder takes the side's palette (team-weapons.js paletteOf) and returns one Mesh; the triangles
// built while `M.grp = 1` are the turret (split off by mesh.js around the model's pivot).
import { Mesh } from './bake.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const neg = a => [-a[0], -a[1], -a[2]];

const v112Mats = (M, P) => ({
  hull: M.mat(P.hull, { spec: .08 }), dark: M.mat(P.dark, { spec: .05 }), gun: M.mat(P.gun, { spec: .22, noise: .5 }), wheel: M.mat(P.wheel, { spec: .12 }),
  trk: M.mat([50, 48, 44], { spec: .06, noise: 1.3 }), trkR: M.mat([64, 60, 54], { shadow: false, noise: 1.3 }), tyre: M.mat([30, 31, 33], { noise: .6 }),
  steel: M.mat([60, 62, 58], { spec: .3, noise: .5 }), black: M.mat([22, 24, 26], { shadow: false, noise: 0 }), glass: M.mat([168, 182, 178], { spec: .9, shadow: false, noise: 0 }),
  canvas: M.mat([104, 106, 80], { spec: .03, noise: 1.3 }), wood: M.mat([108, 82, 56], { spec: .03, noise: 1.3 }), seat: M.mat([72, 66, 50], { spec: .03, noise: 1.0 }),
  inner: M.mat([88, 92, 66], { spec: .03, noise: .8 }), grille: M.mat([34, 36, 38], { shadow: false, noise: .5 }), lamp: M.mat([120, 40, 34], { shadow: false })
});
function extrudeXZ(M, poly, y0, y1, m) {
  const n = poly.length, c = [0, (y0 + y1) / 2, 0]; poly.forEach(p => { c[0] += p[0] / n; c[2] += p[1] / n; });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = poly[i], b = poly[j]; M.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], m, c); }
  for (const [y, ny] of [[y0, -1], [y1, 1]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.tri([c[0], y, c[2]], [poly[i][0], y, poly[i][1]], [poly[j][0], y, poly[j][1]], [0, ny, 0], [0, ny, 0], [0, ny, 0], m); }
}
function v5Loft(M, st, m, capF = true, capR = true) {
  for (let s = 0; s + 1 < st.length; s++) {
    const [xa, A] = st[s], [xb, B] = st[s + 1], n = A.length;
    const cA = A.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]), cB = B.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]);
    const inside = [(xa + xb) / 2, (cA[0] + cB[0]) / 2, (cA[1] + cB[1]) / 2];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.quad([xa, A[i][0], A[i][1]], [xa, A[j][0], A[j][1]], [xb, B[j][0], B[j][1]], [xb, B[i][0], B[i][1]], m, inside); }
  }
  const cap = (x, P, sx) => { const n = P.length, c = P.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]), nn = [sx, 0, 0];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.tri([x, c[0], c[1]], [x, P[i][0], P[i][1]], [x, P[j][0], P[j][1]], nn, nn, nn, m); } };
  if (capF) cap(st[0][0], st[0][1], st[0][0] > st[st.length - 1][0] ? 1 : -1);
  if (capR) cap(st[st.length - 1][0], st[st.length - 1][1], st[0][0] > st[st.length - 1][0] ? -1 : 1);
}
function v5Rod(M, p, q, r, m, n = 6) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, a = d.map(t => t / l);
  let u = Math.abs(a[2]) < .9 ? [0, 0, 1] : [1, 0, 0]; u = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]]; const lu = Math.hypot(...u); u = u.map(t => t / lu);
  const v = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]];
  const ring = (c) => Array.from({ length: n }, (_, k) => { const t = k * 2 * Math.PI / n, cs = Math.cos(t) * r, sn = Math.sin(t) * r; return [c[0] + u[0] * cs + v[0] * sn, c[1] + u[1] * cs + v[1] * sn, c[2] + u[2] * cs + v[2] * sn]; });
  const A = ring(p), B = ring(q), mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; M.quad(A[k], A[j], B[j], B[k], m, mid); }
}
function v5Track(M, pts, ya, yb, thick, pitch, trk, trkR, horns = true) {
  const n = pts.length, cen = pts.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]);
  const inner = pts.map((p, i) => { const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let nx = -tz, nz = tx; if (nx * (cen[0] - p[0]) + nz * (cen[1] - p[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * thick, p[1] + nz * thick]; });
  M.belt(pts, inner, ya, yb, trk);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (seg < 1e-6) continue;
    let nx = (b[1] - a[1]) / seg, nz = -(b[0] - a[0]) / seg; if (nx * ((a[0] + b[0]) / 2 - cen[0]) + nz * ((a[1] + b[1]) / 2 - cen[1]) < 0) { nx = -nx; nz = -nz; }
    const cnt = Math.max(1, Math.round(seg / pitch)), h = .025, tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
    for (let q = 0; q < cnt; q++) {
      const t0 = (q + .15) / cnt, t1 = (q + .70) / cnt, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
      M.hex8([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]], [p0[0] + nx * h, ya, p0[1] + nz * h], [p1[0] + nx * h, ya, p1[1] + nz * h], [p1[0] + nx * h, yb, p1[1] + nz * h], [p0[0] + nx * h, yb, p0[1] + nz * h]], trkR);
      if (!horns) continue;
      const tm = (t0 + t1) / 2, pm = [a[0] + (b[0] - a[0]) * tm, a[1] + (b[1] - a[1]) * tm], yc = (ya + yb) / 2, hh = -(thick + .045), w = .014;
      M.hex8([[pm[0] - tx * w, yc - .02, pm[1] - tz * w], [pm[0] + tx * w, yc - .02, pm[1] + tz * w], [pm[0] + tx * w, yc + .02, pm[1] + tz * w], [pm[0] - tx * w, yc + .02, pm[1] - tz * w],
              [pm[0] - tx * w + nx * hh, yc - .02, pm[1] - tz * w + nz * hh], [pm[0] + tx * w + nx * hh, yc - .02, pm[1] + tz * w + nz * hh], [pm[0] + tx * w + nx * hh, yc + .02, pm[1] + tz * w + nz * hh], [pm[0] - tx * w + nx * hh, yc + .02, pm[1] - tz * w + nz * hh]], trk);
    }
  }
}
function v5Arc(out, c, r, a0, a1, k) { for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } return out; }
function v112Belt(S, I, x0, x1, topZ) {
  const out = []; v5Arc(out, S.c, S.r, Math.PI / 2, -Math.PI / 2 + .35, 12); out.push([x0, .0], [x1, .0]); v5Arc(out, I.c, I.r, -Math.PI / 2 - .35, -Math.PI * 1.5, 12);
  if (topZ) { out.push([I.c[0] + .3, topZ], [S.c[0] - .3, topZ]); }
  return out;
}
function v5RoadWheel(M, x, y, z, R, w, f, tyre, wheel, dark) {
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m), h = w / 2;
  L('y', [x, y, z], [[-h * f, 0], [-h * f, R * .86, wheel], [-h * f, R * .88, tyre], [-(h - .015) * f, R, tyre], [(h - .015) * f, R, tyre], [h * f, R * .88, tyre], [h * f, R * .86, wheel],
    [(h - .02) * f, R * .80, wheel], [(h - .04) * f, R * .42, wheel], [(h - .01) * f, R * .36, wheel], [(h - .01) * f, 0, wheel]], 26, tyre);
  L('y', [x, y + (h - .01) * f, z], [[0, 0], [0, R * .26], [.03 * f, R * .22], [.05 * f, R * .12], [.05 * f, 0]], 14, dark);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2; L('y', [x + R * .31 * Math.cos(a), y + (h - .01) * f, z + R * .31 * Math.sin(a)], [[0, 0], [0, .012], [.012 * f, .012], [.012 * f, 0]], 5, dark); }
}


function pnRadial(M, cx, cz, a, r0, r1, w0, w1, y0, y1, m) {   // tapered tooth / spoke in the XZ plane, extruded along Y
  const dx = Math.cos(a), dz = Math.sin(a), tx = -dz, tz = dx, P = (r, w, y) => [cx + dx * r + tx * w, y, cz + dz * r + tz * w];
  M.hex8([P(r0, -w0 / 2, y0), P(r1, -w1 / 2, y0), P(r1, w1 / 2, y0), P(r0, w0 / 2, y0), P(r0, -w0 / 2, y1), P(r1, -w1 / 2, y1), P(r1, w1 / 2, y1), P(r0, w0 / 2, y1)], m);
}
function v112Sprocket(M, x, yc, z, R, f, K) {
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  L('y', [x, yc, z], [[-.12 * f, 0], [-.12 * f, R * .86, K.wheel], [.12 * f, R * .86, K.wheel], [.12 * f, R * .35, K.dark], [.16 * f, R * .30, K.dark], [.16 * f, 0, K.dark]], 22, K.wheel);
  for (let k = 0; k < 13; k++) pnRadial(M, x, z, k * 2 * Math.PI / 13, R * .82, R * 1.04, .06, .03, yc - .10, yc + .10, K.wheel);
}

function v5Ray(poly, a) {
  const dx = Math.cos(a), dy = Math.sin(a); let best = 1e9;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) continue;
    const t = (p[0] * ey - p[1] * ex) / den, s = (p[0] * dy - p[1] * dx) / den; if (t > 0 && s >= -1e-9 && s <= 1 + 1e-9) best = Math.min(best, t); }
  return best;
}
function v5LoftZ(M, A, B, z0, z1, m, cap = true) {
  const n = A.length, c = A.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]), inside = [c[0], c[1], (z0 + z1) / 2];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.quad([A[i][0], A[i][1], z0], [A[j][0], A[j][1], z0], [B[j][0], B[j][1], z1], [B[i][0], B[i][1], z1], m, inside); }
  if (cap) { const cb = B.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.tri([cb[0], cb[1], z1], [B[i][0], B[i][1], z1], [B[j][0], B[j][1], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], m); } }
}
function v5Stack(M, levels, m) {
  for (let i = 0; i + 1 < levels.length; i++) v5LoftZ(M, levels[i][1], levels[i + 1][1], levels[i][0], levels[i + 1][0], m, i + 2 === levels.length);
  const [z0, A] = levels[0], n = A.length, c = A.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.tri([c[0], c[1], z0], [A[j][0], A[j][1], z0], [A[i][0], A[i][1], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1], m); }
}
function buildM24(paint) {
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  // lower hull between the tracks
  extrudeXZ(M, [[2.48, .96], [2.30, .50], [-2.05, .46], [-2.25, .62], [-2.25, 1.16], [2.25, 1.16]], -.98, .98, K.hull);
  // upper hull: sloped sponson sides, glacis, deck falling slightly to the rear
  const sec = (x, zr) => [x, [[-1.04, 1.15], [-.89, zr], [.89, zr], [1.04, 1.15]]];
  v5Loft(M, [sec(1.42, 1.47), sec(-.95, 1.47), sec(-2.25, 1.33)], K.hull);
  M.hex8([[2.24, -1.04, 1.15], [2.24, 1.04, 1.15], [1.42, 1.04, 1.15], [1.42, -1.04, 1.15], [2.24, -.98, 1.18], [2.24, .98, 1.18], [1.42, .89, 1.47], [1.42, -.89, 1.47]], K.hull);
  M.box(2.24, 2.50, -.98, .98, .95, 1.18, K.hull);                                                                        // nose cap
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? 1.0 : -1.44, yb = sy > 0 ? 1.44 : -1.0;
    M.box(-2.28, 2.20, ya, yb, 1.13, 1.155, K.hull);                                                                     // fender
    const g = [[2.20, 1.155], [2.42, 1.10], [2.55, .98], [2.60, .86]];
    for (let i = 0; i + 1 < g.length; i++) M.hex8([[g[i][0], ya, g[i][1]], [g[i + 1][0], ya, g[i + 1][1]], [g[i + 1][0], yb, g[i + 1][1]], [g[i][0], yb, g[i][1]], [g[i][0], ya, g[i][1] - .025], [g[i + 1][0], ya, g[i + 1][1] - .025], [g[i + 1][0], yb, g[i + 1][1] - .025], [g[i][0], yb, g[i][1] - .025]], K.hull);
    M.box(-1.9, 1.7, sy > 0 ? 1.20 : -1.40, sy > 0 ? 1.40 : -1.20, 1.155, 1.27, K.dark);                                  // fender stowage boxes
    for (const xx of [-1.10, -.15, .80]) M.box(xx - .02, xx + .02, sy > 0 ? 1.19 : -1.41, sy > 0 ? 1.41 : -1.19, 1.155, 1.275, K.hull);
    v5Rod(M, [1.55, sy * 1.06, 1.22], [-1.80, sy * 1.06, 1.22], .022, K.wood, 6);                                     // tools on the sponson
    L('x', [2.06, sy * .72, 1.30], [[0, 0], [0, .07], [.05, .08], [.11, .08], [.13, .06], [.13, 0]], 12, K.dark); L('x', [2.19, sy * .72, 1.30], [[0, 0], [0, .06], [.006, .055], [.006, 0]], 12, K.glass);
    M.box(2.44, 2.56, sy * .55 - .05, sy * .55 + .05, .62, .76, K.dark);                                                  // tow eyes
    // running gear
    const yc = sy * 1.22, f = sy;
    v5Track(M, v112Belt({ c: [2.14, .68], r: .30 }, { c: [-2.02, .68], r: .31 }, 1.47, -1.40, 1.07), yc - .21, yc + .21, .045, .14, K.trk, K.trkR);
    for (const x of [1.47, .76, .04, -.68, -1.40]) {
      v5RoadWheel(M, x, yc + .08 * f, .345, .325, .13, f, K.tyre, K.wheel, K.dark); v5RoadWheel(M, x, yc - .09 * f, .345, .325, .13, -f, K.tyre, K.wheel, K.dark);
      v5Rod(M, [x, yc - .22 * f, .345], [x + .30, sy * .99, .62], .05, K.dark, 6); M.box(x + .22, x + .40, sy > 0 ? .98 : -1.03, sy > 0 ? 1.03 : -.98, .54, .72, K.dark);   // torsion arm + housing
    }
    for (const x of [1.12, .36, -1.01]) L('y', [x, yc, .88], [[-.07 * f, 0], [-.07 * f, .135, K.tyre], [.07 * f, .135, K.tyre], [.07 * f, .06, K.wheel], [.09 * f, .05, K.dark], [.09 * f, 0, K.dark]], 16, K.tyre);
    v112Sprocket(M, 2.14, yc, .68, .29, f, K);
    L('y', [-2.02, yc, .68], [[-.15 * f, 0], [-.15 * f, .29, K.tyre], [.15 * f, .29, K.tyre], [.15 * f, .25, K.wheel], [.10 * f, .22, K.wheel], [.10 * f, .08, K.dark], [.17 * f, .07, K.dark], [.17 * f, 0, K.dark]], 22, K.tyre);
    M.box(-2.30, -1.85, sy > 0 ? .98 : -1.07, sy > 0 ? 1.07 : -.98, .55, .80, K.dark);                                  // idler arm
  }
  // deck: driver / co-driver hatches with periscopes, ventilator, engine louvres, rear plate, exhaust and stowage boxes
  for (const yc of [-.54, .54]) { L('z', [1.18, yc, 1.47], [[0, 0], [0, .26], [.03, .26], [.04, .23], [.04, 0]], 22, K.hull); M.box(1.32, 1.42, yc - .07, yc + .07, 1.47, 1.56, K.dark); M.box(1.415, 1.422, yc - .06, yc + .06, 1.49, 1.55, K.glass); }
  L('z', [1.05, 0, 1.49], [[0, 0], [0, .10], [.05, .10], [.07, .07], [.07, 0]], 14, K.dark);
  const dz = x => 1.47 - Math.max(0, (-.95 - x)) / 1.30 * .14;
  for (let k = 0; k < 9; k++) { const x = -1.25 - k * .11; M.box(x - .035, x + .035, -.70, .70, dz(x), dz(x) + .025, K.grille); }
  M.box(-2.20, -1.55, -.86, -.74, dz(-1.9), dz(-1.9) + .04, K.dark); M.box(-2.20, -1.55, .74, .86, dz(-1.9), dz(-1.9) + .04, K.dark);
  M.box(-2.50, -2.25, -.82, .82, .92, 1.30, K.dark); M.box(-2.52, -2.50, -.78, .78, .96, 1.26, K.hull);                // rear stowage / exhaust box
  for (const sy of [-1, 1]) { L('x', [-2.50, sy * .95, 1.10], [[0, 0], [0, .05], [-.04, .05], [-.04, 0]], 10, K.lamp); L('x', [-2.25, sy * .45, .70], [[0, 0], [0, .08], [-.20, .08], [-.20, 0]], 12, K.dark); }
  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- turret — overlaid on the side drawing (139 px/m, aligned on the road wheels): side bottom Z 1.60 from the cheek (X .86) to X −.65, bustle underside rising
  //      to the vertical rear face X −1.36 (Z 1.74…1.96), rear roof sloping up to the flat roof Z 2.22 (X .50 … −.65); plan ±.92 (top view) tapering to ±.44 ----
  { const cx = -.25, N = 44;
    const pl = (F, Rr, W, rw) => { const xs = Math.min(F - .46, Math.max(Rr + .45, -.35)), h = [[F, W * .46], [F - .17, W * .82], [F - .45, W], [xs, W], [Rr, rw]];
      return h.concat(h.slice().reverse().map(([x, y]) => [x, -y])).map(([x, y]) => [x - cx, y]); };
    const ring = ol => Array.from({ length: N }, (_, k) => { const a = k * 2 * Math.PI / N, r = v5Ray(ol, a); return [cx + r * Math.cos(a), r * Math.sin(a)]; });
    L('z', [cx, 0, 1.46], [[0, 0], [0, .86], [.16, .86], [.16, 0]], 36, K.dark);                                        // turret ring / basket collar
    v5Stack(M, [[1.60, ring(pl(.86, -.65, .90, .62))], [1.74, ring(pl(.90, -1.36, .92, .46))], [1.96, ring(pl(.90, -1.36, .92, .44))],
                [2.10, ring(pl(.87, -.98, .89, .52))], [2.22, ring(pl(.50, -.65, .80, .60))]], K.hull); }
  // cast mantlet housing (cheek X .80 → 1.28, rounded), gun sleeve to 1.55, 75 mm M6 to the muzzle X 3.03, axis Z 1.77; coax MG, sight
  M.box(.80, 1.20, -.46, .46, 1.60, 2.04, K.hull); for (const sy of [-1, 1]) L('z', [1.00, sy * .46, 1.60], [[0, 0], [0, .14], [.44, .14], [.44, 0]], 12, K.hull);
  L('x', [1.20, 0, 1.77], [[0, 0], [0, .22], [.05, .21], [.10, .12], [.10, 0]], 18, K.hull);
  L('x', [1.28, 0, 1.77], [[0, 0], [0, .09], [.24, .085], [.27, .06], [1.70, .048], [1.72, .053], [1.75, .053], [1.75, 0]], 16, K.gun);
  L('x', [1.22, -.24, 1.80], [[0, 0], [0, .025], [.12, .025], [.12, 0]], 8, K.gun); M.box(1.0, 1.16, .28, .36, 1.96, 2.04, K.dark);
  // cupola (left), loader's hatch (right), periscopes, .50 AA on the rear-right pintle, rear stowage bin
  L('z', [-.06, .36, 2.20], [[0, 0], [0, .33], [.10, .33], [.12, .30], [.17, .27], [.20, .16], [.21, 0]], 26, K.hull);   // cupola (top Z 2.41)
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + .3; M.box(-.06 + .28 * Math.cos(a) - .04, -.06 + .28 * Math.cos(a) + .04, .36 + .28 * Math.sin(a) - .04, .36 + .28 * Math.sin(a) + .04, 2.26, 2.34, K.glass); }
  L('z', [.15, -.40, 2.20], [[0, 0], [0, .26], [.04, .26], [.05, .23], [.05, 0]], 20, K.hull); M.box(.36, .46, -.47, -.35, 2.20, 2.30, K.dark);
  { const px = -.47, py = -.52; L('z', [px, py, 2.20], [[0, 0], [0, .045], [.34, .04], [.34, 0]], 8, K.dark); M.box(px - .55, px - .08, py - .06, py + .06, 2.54, 2.66, K.gun);   // .50 on the pintle, receiver behind the post
    L('x', [px - .08, py, 2.60], [[0, 0], [0, .03], [.20, .03], [.20, .022], [.82, .02], [.84, .03], [.88, .03], [.88, 0]], 10, K.gun); M.box(px - .30, px - .15, py + .06, py + .22, 2.46, 2.56, K.gun); }
  M.grp = 0;
  return M;
}

function v5Poly(M, pts, r, m, n = 6) { for (let i = 0; i + 1 < pts.length; i++) v5Rod(M, pts[i], pts[i + 1], r, m, n); }

function v5Slab(M, pts, d, m) {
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
function v113CutCyl(M, cx, cy, prof, cut, N, m) {
  const z0 = prof[0][0], zT = prof[prof.length - 1][0];
  const R = z => { if (z <= prof[0][0]) return prof[0][1]; for (let i = 0; i + 1 < prof.length; i++) if (z <= prof[i + 1][0]) { const t = (z - prof[i][0]) / (prof[i + 1][0] - prof[i][0]); return prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t; } return prof[prof.length - 1][1]; };
  const Zp = x => cut.z + (cut.x - x) * cut.s;
  const ang = []; for (let k = 0; k < N; k++) ang.push(k * 2 * Math.PI / N);
  const rT = R(zT), xj = cut.x - (zT - cut.z) / cut.s, cj = (xj - cx) / rT;
  let tj = null; if (Math.abs(cj) < 1) { tj = Math.acos(cj); ang.push(tj, 2 * Math.PI - tj); }
  ang.sort((a, b) => a - b);
  const col = ang.map(a => { let z = zT; for (let it = 0; it < 12; it++) z = Math.max(z0 + .01, Math.min(zT, Zp(cx + R(z) * Math.cos(a)))); return { a, zt: z }; });
  const T = [0, .45, .7, .84, .92, .96, .985, 1];
  const P = col.map(({ a, zt }) => T.map(t => { const z = z0 + (zt - z0) * t, r = R(z); return [cx + r * Math.cos(a), cy + r * Math.sin(a), z]; }));
  const Nr = col.map(({ a, zt }) => T.map(t => { const z = z0 + (zt - z0) * t, dz = .02, dr = (R(z + dz) - R(z - dz)) / (2 * dz); return nrm([Math.cos(a), Math.sin(a), -dr]); }));
  for (let i = 0; i < col.length; i++) { const j = (i + 1) % col.length; for (let k = 0; k + 1 < T.length; k++) { M.tri(P[i][k], P[j][k], P[j][k + 1], Nr[i][k], Nr[j][k], Nr[j][k + 1], m); M.tri(P[i][k], P[j][k + 1], P[i][k + 1], Nr[i][k], Nr[j][k + 1], Nr[i][k + 1], m); } }
  const top = i => P[i][T.length - 1], flat = [], slope = [];
  col.forEach((c, i) => { if (c.zt >= zT - 1e-4) flat.push(i); if (c.zt <= Zp(top(i)[0]) + 1e-4) slope.push(i); });
  const fan = (idx, n) => { if (idx.length < 3) return; const pts = idx.map(top), c = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length, q[2] + p[2] / pts.length], [0, 0, 0]);
    const ord = pts.map(p => [Math.atan2(p[1] - c[1], p[0] - c[0]), p]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    for (let i = 0; i < ord.length; i++) M.tri(c, ord[i], ord[(i + 1) % ord.length], n, n, n, m); };
  fan(flat, [0, 0, 1]); fan(slope, nrm([cut.s, 0, 1]));
}

function buildM3Lee(paint, variant) {
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m), trv = variant === 'm31';
  const HW = 1.26, RZ = 2.10, BZ = 1.12;
  // ---- lower hull between the tracks; three-piece bolted transmission housing ----
  extrudeXZ(M, [[2.05, 1.16], [2.05, .60], [1.80, .46], [-2.45, .46], [-2.70, .62], [-2.70, 1.14]], -.88, .88, K.hull);
  const nose = [[2.05, 1.17], [2.50, 1.20], [2.68, 1.12], [2.79, .94], [2.80, .74], [2.70, .58], [2.45, .48], [2.05, .48]];
  for (const [y0, y1] of [[-.90, -.34], [-.32, .28], [.30, .90]]) extrudeXZ(M, nose, y0, y1, K.hull);
  for (const yy of [-.33, .29]) for (let k = 0; k < nose.length - 2; k++) v5Rod(M, [nose[k][0] + .02, yy, nose[k][1] + .02], [nose[k + 1][0] + .02, yy, nose[k + 1][1] + .02], .03, K.hull, 5);   // bolted flanges
  for (const sy of [-1, 1]) { M.box(2.70, 2.86, sy * .62 - .05, sy * .62 + .05, .66, .80, K.dark); L('y', [2.80, sy * .62 - .07, .73], [[0, 0], [0, .05], [.14, .05], [.14, 0]], 10, K.dark); }   // tow eyes
  // ---- superstructure: bottom outline (Z 1.12) lofted to the roof outline — sloping front plate, angled corner plates, vertical sides ----
  v5LoftZ(M, [[2.05, -.85], [2.05, .85], [1.26, HW], [-1.04, HW], [-1.04, -HW], [1.26, -HW]], [[1.33, -.80], [1.33, .80], [.53, HW], [-1.04, HW], [-1.04, -HW], [.53, -HW]], BZ, RZ, K.hull, true);
  M.box(-2.70, 1.26, -HW, HW, BZ - .03, BZ, K.hull);                                                                    // sponson floors over the tracks
  // ---- engine compartment: deck sloping from the roof step to the rear face; tail boxes on the rear corners ----
  const dz = x => x > -1.30 ? 1.80 - (-1.04 - x) * .15 : 1.76 - (-1.30 - x) * .272;
  extrudeXZ(M, [[-1.04, 1.80], [-1.04, BZ], [-2.70, BZ], [-2.70, dz(-2.70)], [-1.30, 1.76]], -HW, HW, K.hull);
  M.box(-2.72, -2.70, -1.10, 1.10, .62, 1.34, K.dark);
  for (const sy of [-1, 1]) { M.box(-2.70, -2.37, sy > 0 ? .84 : -HW + .02, sy > 0 ? HW - .02 : -.84, 1.36, 1.62, K.hull); for (let q = 0; q < 4; q++) M.box(-2.705, -2.70, sy > 0 ? .88 : -HW + .06, sy > 0 ? HW - .06 : -.88, 1.40 + q * .05, 1.42 + q * .05, K.dark); }
  // rivets along the seams (sides, corner-plate seams, roof edge) and the side doors
  for (const sy of [-1, 1]) {
    for (let k = 0; k < 19; k++) { const x = 1.10 - k * .20, zt = x > -1.04 ? RZ - .05 : dz(x) - .05; for (const z of [BZ + .05, zt, 1.62]) if (z <= zt && x <= 1.26 + (.53 - 1.26) * (z - BZ) / (RZ - BZ) - .02) M.box(x - .012, x + .012, sy * HW - .01, sy * HW + .01, z - .012, z + .012, K.dark); }
    for (let k = 0; k < 7; k++) { const t = (k + .5) / 7, x = 1.26 + (.53 - 1.26) * t, z = BZ + (RZ - BZ) * t; M.box(x - .02, x + .005, sy * HW - .01, sy * HW + .01, z - .012, z + .012, K.dark); }
    M.box(-.24, .38, sy > 0 ? HW : -HW - .02, sy > 0 ? HW + .02 : -HW, 1.26, 1.90, K.dark); M.box(-.18, .32, sy > 0 ? HW + .02 : -HW - .03, sy > 0 ? HW + .03 : -HW - .02, 1.32, 1.84, K.hull);   // side door
    M.box(-.06, .23, sy > 0 ? HW + .03 : -HW - .06, sy > 0 ? HW + .06 : -HW - .03, 1.70, 1.86, K.hull); M.box(-.02, .19, sy > 0 ? HW + .06 : -HW - .065, sy > 0 ? HW + .065 : -HW - .06, 1.76, 1.80, K.black);   // door vision block
  }
  // corner-plate vision port (left), driver's visor on the front plate, twin bow MGs, headlights with guards
  { const cp = t => [1.26 + (.53 - 1.26) * t, HW, BZ + (RZ - BZ) * t], sy = 1;
    const a = [1.15, .80 + (1.26 - .80) * .55, 1.75], fx = z => 2.05 - (z - BZ) / (RZ - BZ) * .72;
    M.box(1.04, 1.30, .90, 1.10, 1.70, 2.02, K.hull); M.box(1.10, 1.24, 1.10, 1.12, 1.82, 1.86, K.black);
    M.box(fx(2.06) - .10, fx(1.78), -.12, .30, 1.78, 2.06, K.hull); M.box(fx(1.92) + .01, fx(1.92) + .02, -.06, .24, 1.90, 1.94, K.black);
    for (const yy of [.50, .64]) L('x', [fx(1.40) - .02, yy, 1.40], [[0, 0], [0, .03], [.26, .025], [.26, 0]], 8, K.gun);
    for (const sy2 of [-1, 1]) { L('x', [2.20, sy2 * .68, 1.30], [[0, 0], [0, .06], [.04, .07], [.10, .07], [.12, .05], [.12, 0]], 12, K.dark); L('x', [2.32, sy2 * .68, 1.30], [[0, 0], [0, .055], [.005, .05], [.005, 0]], 12, K.glass);
      v5Poly(M, [[2.18, sy2 * .58, 1.22], [2.36, sy2 * .58, 1.24], [2.36, sy2 * .78, 1.24], [2.18, sy2 * .78, 1.22]], .01, K.dark); } }
  // ---- 75 mm cast cylinder sponson on the right front (R .49) with the rotor shield and the M2 gun ----
  L('z', [1.05, -.81, 1.26], [[0, 0], [0, .49], [RZ - 1.26 - .04, .49], [RZ - 1.26 + .02, .45], [RZ - 1.26 + .04, .38], [RZ - 1.26 + .04, 0]], 30, K.hull);
  L('x', [1.50, -.81, 1.73], [[0, 0], [0, .22], [.08, .21], [.16, .12], [.16, 0]], 18, K.hull);
  if (!trv) L('x', [1.64, -.81, 1.73], [[0, 0], [0, .075], [.25, .07], [.27, .055], [1.66, .05], [1.68, .057], [1.70, .057], [1.70, 0]], 14, K.gun);
  else { L('x', [1.64, -.81, 1.73], [[0, 0], [0, .075], [.18, .07], [.18, 0]], 14, K.gun); v5Rod(M, [1.80, -.81, 1.74], [2.75, -.81, 1.90], .048, K.gun, 10); }   // M31: dummy 75 mm, raised
  L('z', [.92, -.81, RZ + .04], [[0, 0], [0, .17], [.10, .17], [.12, .13], [.12, 0]], 16, K.hull); M.box(.98, 1.04, -.86, -.76, RZ + .10, RZ + .16, K.glass);   // sight hood on the sponson roof
  // ---- engine deck: grille, round access plate, stowage boxes along both edges, tools, rear lights, exhausts ----
  for (let q = 0; q < 6; q++) { const x = -1.06 - q * .05; M.box(x - .03, x, -.40, .44, dz(x), dz(x) + .03, K.grille); }
  v5Slab(M, Array.from({ length: 24 }, (_, k) => { const a = k * Math.PI / 12, x = -2.02 + .55 * Math.cos(a); return [x, .04 + .55 * Math.sin(a), dz(x) + .004]; }), [0, 0, .022], K.hull);   // engine access plate
  if (!trv) for (const sy of [-1, 1]) { M.box(-2.37, -1.33, sy > 0 ? .84 : -HW + .02, sy > 0 ? HW - .02 : -.80, 1.48, 1.89, K.dark); M.box(-2.35, -1.35, sy > 0 ? .86 : -HW + .04, sy > 0 ? HW - .04 : -.82, 1.89, 1.91, K.hull); }
  if (!trv) v5Rod(M, [-1.40, -.65, dz(-1.40) + .03], [-2.25, -.65, dz(-2.25) + .03], .025, K.wood, 6);
  for (const sy of [-1, 1]) { L('x', [-2.72, sy * 1.05, 1.40], [[0, 0], [0, .045], [-.04, .045], [-.04, 0]], 10, K.lamp); L('x', [-2.70, sy * .45, .72], [[0, 0], [0, .08], [-.18, .08], [-.18, 0]], 12, K.dark); }
  // ---- VVSS running gear ----
  for (const sy of [-1, 1]) {
    const yc = sy * 1.05, f = sy;
    v5Track(M, v112Belt({ c: [2.48, .68], r: .33 }, { c: [-2.39, .70], r: .32 }, 1.99, -1.79, 1.06), yc - .21, yc + .21, .045, .15, K.trk, K.trkR);
    for (const bx of [1.55, .10, -1.35]) {
      for (const dx of [-.44, .44]) { L('y', [bx + dx, yc, .27], [[-.11 * f, 0], [-.11 * f, .254, K.tyre], [-.04 * f, .254, K.tyre], [-.04 * f, .20, K.dark], [.04 * f, .20, K.dark], [.04 * f, .254, K.tyre], [.11 * f, .254, K.tyre], [.11 * f, .18, K.wheel], [.13 * f, .16, K.wheel], [.13 * f, 0, K.wheel]], 18, K.tyre);
        for (let k = 0; k < 6; k++) pnRadial(M, bx + dx, .27, k * Math.PI / 3 + .4, .04, .17, .04, .025, yc + .10 * f, yc + .13 * f, K.wheel); }
      M.box(bx - .20, bx + .20, sy > 0 ? .86 : -1.24, sy > 0 ? 1.24 : -.86, .30, .90, K.dark);                           // bracket + volute springs
      for (const dx of [-.10, .10]) L('z', [bx + dx, yc + .21 * f, .32], [[0, 0], [0, .07], [.34, .06], [.34, 0]], 10, K.steel);
      for (const dx of [-.44, .44]) v5Rod(M, [bx, yc + .14 * f, .44], [bx + dx, yc + .14 * f, .27], .05, K.dark, 6);
      L('y', [bx - .08, yc, .96], [[-.06 * f, 0], [-.06 * f, .085, K.tyre], [.06 * f, .085, K.tyre], [.06 * f, 0]], 12, K.tyre);   // return roller on the bracket
    }
    v112Sprocket(M, 2.48, yc, .68, .31, f, K);
    L('y', [-2.39, yc, .70], [[-.13 * f, 0], [-.13 * f, .30, K.wheel], [.13 * f, .30, K.wheel], [.13 * f, .12, K.dark], [.16 * f, .10, K.dark], [.16 * f, 0, K.dark]], 22, K.wheel);
    for (let k = 0; k < 6; k++) pnRadial(M, -2.39, .70, k * Math.PI / 3, .10, .27, .05, .04, yc + .12 * f, yc + .15 * f, K.dark);
  }
  if (!trv) {
    // ---- 37 mm turret: cylinder with its front cut away by an inclined plane; rotor shield + M6 on the cut face; cupola with the .30 ----
    M.grp = 1;   // v191: the 37 mm turret (cylinder, mantlet, M6, cupola, roof hatch) is the turret part; the sponson 75 mm stays on the hull
    const TX = -.14, TY = .37;
    v113CutCyl(M, TX, TY, [[RZ, .80], [2.50, .78], [2.64, .74], [2.71, .69], [2.75, .62], [2.76, .56]], { x: .60, z: RZ, s: 1.20 }, 48, K.hull);
    const fz = 2.46, fx = .60 - (fz - RZ) / 1.20;                                                                      // gun axis on the cut face
    M.hex8([[fx - .02, TY - .30, fz - .17], [fx - .02, TY + .12, fz - .17], [fx + .16, TY + .12, fz - .14], [fx + .16, TY - .30, fz - .14], [fx - .14, TY - .30, fz + .17], [fx - .14, TY + .12, fz + .17], [fx + .06, TY + .12, fz + .17], [fx + .06, TY - .30, fz + .17]], K.hull);   // rotor shield
    L('x', [fx + .14, TY - .10, fz], [[0, 0], [0, .09], [.06, .08], [.09, .05], [.09, 0]], 14, K.hull);
    L('x', [fx + .20, TY - .10, fz], [[0, 0], [0, .045], [.12, .04], [.86, .032], [.88, .04], [.90, .04], [.90, 0]], 14, K.gun);   // M6 to X 1.70
    L('x', [fx + .14, TY + .05, fz], [[0, 0], [0, .02], [.16, .02], [.16, 0]], 8, K.gun);
    const CX = -.40, CY = .66;
    L('z', [CX, CY, 2.70], [[0, 0], [0, .37], [.06, .37], [.06, .34], [.26, .33], [.30, .29], [.30, 0]], 24, K.hull);    // cupola, top Z 3.0
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4; M.box(CX + .33 * Math.cos(a) - .04, CX + .33 * Math.cos(a) + .04, CY + .33 * Math.sin(a) - .04, CY + .33 * Math.sin(a) + .04, 2.84, 2.90, K.black); }
    L('x', [CX + .30, CY - .08, 2.88], [[0, 0], [0, .022], [.40, .018], [.40, 0]], 8, K.gun);                         // cupola .30
    L('z', [-.62, .10, 2.76], [[0, 0], [0, .20], [.03, .20], [.04, .17], [.04, 0]], 16, K.hull);                       // turret roof hatch / vent
    M.grp = 0;
  } else {
    // ---- M31 (overlaid on the 3-view, 46 px/m): round cast turret R .80 at (−.21, +.28), top Z 2.83 with a rounded front edge, the rear cut by the sloping face
    //      (from the top at X −.43 down to Z 2.33 at the rear) that carries the boom foot; dummy 37 mm at Z 2.62 ----
    const TX = -.21, TY = .28;
    v113CutCyl(M, TX, TY, [[RZ, .80], [2.58, .80], [2.70, .77], [2.77, .72], [2.81, .64], [2.83, .56]], { x: -.43, z: 2.83, s: -.84 }, 48, K.hull);
    L('x', [TX + .74, TY + .22, 2.62], [[0, 0], [0, .10], [.10, .08], [.10, .04], [1.0, .035], [1.0, 0]], 12, K.gun);   // dummy 37 mm (to X 1.73)
    L('z', [TX + .10, TY + .25, 2.83], [[0, 0], [0, .17], [.07, .16], [.09, 0]], 14, K.hull);                           // hatch
    M.box(.46, 1.07, -1.00, -.60, RZ, 2.39, K.hull); M.box(1.06, 1.072, -.90, -.70, 2.24, 2.30, K.black);              // box on the sponson roof
    // rear superstructure box: X −2.52 … −.49, top Z 2.34, full width, vertical rear face
    M.box(-2.52, -.49, -HW + .01, HW - .01, 1.40, 2.34, K.hull);
    for (const sy of [-1, 1]) { for (let k = 0; k < 11; k++) { const x = -.60 - k * .18; M.box(x - .012, x + .012, sy * (HW - .01) - .01, sy * (HW - .01) + .01, 2.29, 2.31, K.dark); }
      for (const x of [-1.15, -1.85]) M.box(x - .006, x + .006, sy * (HW - .01) - .008, sy * (HW - .01) + .008, 1.42, 2.34, K.dark); }
    M.box(-2.54, -2.52, -1.0, 1.0, 1.50, 2.20, K.dark);
    // boom: two channels from the pivot on the cut face (−.95, 2.60) to the head (−4.40, 4.18), lacing, sheave head, cables, hook
    const B0 = [-.95, 0, 2.80], B1 = [-4.40, 0, 4.18];
    M.hex8([[-.55, -.30, 2.34], [-.55, .30, 2.34], [-1.13, .30, 2.34], [-1.13, -.30, 2.34], [-.55, -.30, 3.02], [-.55, .30, 3.02], [-1.13, .30, 2.86], [-1.13, -.30, 2.86]], K.hull);   // boom foot bracket (top Z 3.0)
    for (const yy of [-.17, .17]) v5Rod(M, [B0[0], yy, B0[2]], [B1[0], yy * .55, B1[2]], .07, K.hull, 4);
    for (let k = 1; k < 9; k++) { const t = k / 9, a = [B0[0] + (B1[0] - B0[0]) * t, B0[2] + (B1[2] - B0[2]) * t], t2 = (k + .5) / 9, b = [B0[0] + (B1[0] - B0[0]) * t2, B0[2] + (B1[2] - B0[2]) * t2];
      v5Rod(M, [a[0], -.17 + t * .08, a[1]], [b[0], .17 - t2 * .08, b[1]], .02, K.dark, 4); }
    M.hex8([[-4.14, -.16, 4.00], [-4.14, .16, 4.00], [-4.59, .16, 4.20], [-4.59, -.16, 4.20], [-4.09, -.16, 4.20], [-4.09, .16, 4.20], [-4.54, .16, 4.40], [-4.54, -.16, 4.40]], K.hull);   // head
    L('y', [-4.45, -.10, 4.14], [[0, 0], [0, .16], [.20, .16], [.20, 0]], 14, K.dark);
    for (const yy of [-.06, .06]) v5Rod(M, [-4.39, yy, 4.34], [-1.05, yy, 2.86], .012, K.black, 4);                    // hoist cables
    v5Rod(M, [-4.51, 0, 4.02], [-4.51, 0, 3.27], .012, K.black, 4); M.box(-4.59, -4.43, -.08, .08, 3.07, 3.27, K.dark);
    for (const sy of [-1, 1]) v5Rod(M, [-2.58, sy * .62, 1.62], [-3.85, sy * .12, 3.72], .055, K.hull, 6);              // boom jacks (A-frame)
    v5Rod(M, [-2.58, -.62, 1.62], [-2.58, .62, 1.62], .04, K.dark, 6);
    for (const [x, y, z] of [[1.90, .74, 1.62], [2.50, .22, 1.40], [2.42, -.33, 1.42]]) {                                // three spare bogie wheels on the nose (top view)
      M.lathe('x', [x - .12, y, z], [[0, 0], [0, .254], [.12, .254], [.12, 0]], 18, K.tyre); M.lathe('x', [x, y, z], [[0, 0], [0, .17], [.015, .15], [.015, 0]], 14, K.wheel); }
  }
  return M;
}
function buildM31(paint) { return buildM3Lee(paint, 'm31'); }

function v5Tyre(M, x, y, z, R, w, f, tyre, wheel, dark, lugs = 22) {
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m), h = w / 2;
  L('y', [x, y, z], [[-h * f, 0], [-h * f, R * .60, wheel], [-h * f, R * .66, tyre], [-(h - .02) * f, R * .93, tyre], [-(h - .05) * f, R, tyre], [(h - .05) * f, R, tyre], [(h - .02) * f, R * .93, tyre], [h * f, R * .66, tyre],
    [h * f, R * .60, wheel], [(h - .03) * f, R * .56, wheel], [(h - .05) * f, R * .30, wheel], [(h - .02) * f, R * .22, wheel], [(h - .02) * f, 0, wheel]], 28, tyre);
  for (let k = 0; k < lugs; k++) { const a = k * 2 * Math.PI / lugs; pnRadial(M, x, z, a, R - .012, R + .018, .055, .05, y - (h - .04), y + (h - .04), tyre); }
  L('y', [x, y + (h - .02) * f, z], [[0, 0], [0, R * .20], [.025 * f, R * .17], [.045 * f, R * .10], [.045 * f, 0]], 14, dark);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + .3; L('y', [x + R * .26 * Math.cos(a), y + (h - .02) * f, z + R * .26 * Math.sin(a)], [[0, 0], [0, .013], [.014 * f, .013], [.014 * f, 0]], 5, dark); }
}

function buildJeep(paint) {
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const FA = 1.015, RA = -1.015, WR = .37, TY = .62, FL = .45;
  // frame, axles, wheels
  for (const sy of [-1, 1]) M.box(-1.62, 1.52, sy * .40 - .04, sy * .40 + .04, .36, .46, K.dark);
  for (const ax of [FA, RA]) { L('y', [ax, -.60, WR], [[0, 0], [0, .045], [1.20, .045], [1.20, 0]], 8, K.dark); M.box(ax - .09, ax + .09, -.12, .12, .28, .44, K.dark);
    for (const sy of [-1, 1]) v5Tyre(M, ax, sy * TY, WR, WR, .17, sy, K.tyre, K.wheel, K.dark, 22); }
  // body tub: floor, sides with the door cut-outs, rear panel, rear fenders / wheel housings
  M.box(-1.58, .48, -.66, .66, FL, FL + .03, K.hull);
  for (const sy of [-1, 1]) {
    const y0 = sy > 0 ? .63 : -.66, y1 = sy > 0 ? .66 : -.63;
    extrudeXZ(M, [[-.56, 1.01], [-1.58, 1.01], [-1.58, .47], [-.56, .47]], y0, y1, K.hull);                      // rear block of the side
    extrudeXZ(M, [[.48, .98], [.20, .98], [.20, .47], [.48, .47]], y0, y1, K.hull); extrudeXZ(M, [[.20, .78], [-.56, .78], [-.56, .47], [.20, .47]], y0, y1, K.hull);   // cowl side + sill under the door cut-out
    v5Poly(M, [[.22, sy * .665, .98], [.12, sy * .665, .80], [-.40, sy * .665, .80], [-.56, sy * .665, 1.0]], .012, K.hull, 5);
    M.box(-1.40, -.62, sy > 0 ? .30 : -.66, sy > 0 ? .66 : -.30, .45, .80, K.hull);                                   // rear wheel housings
  }
  M.box(-1.62, -1.58, -.66, .66, .47, 1.01, K.hull); M.box(-1.58, -.56, -.66, .66, .98, 1.01, K.hull);
  // hood, grille with the vertical slots, headlights, flat front fenders, bumper with the wire-cutter post
  M.box(.48, 1.30, -.38, .38, .86, 1.06, K.hull); M.box(1.28, 1.34, -.40, .40, .50, 1.05, K.hull);
  for (let k = 0; k < 9; k++) { const yy = -.30 + k * .075; M.box(1.335, 1.345, yy - .018, yy + .018, .62, .98, K.black); }
  for (const sy of [-1, 1]) { L('x', [1.30, sy * .28, .88], [[0, 0], [0, .07], [.04, .07], [.04, 0]], 12, K.dark); L('x', [1.34, sy * .28, .88], [[0, 0], [0, .055], [.004, .05], [.004, 0]], 12, K.glass);
    M.box(.48, 1.40, sy > 0 ? .38 : -.80, sy > 0 ? .80 : -.38, .84, .87, K.hull); v5Slab(M, [[1.40, sy * .38, .87], [1.40, sy * .80, .87], [1.52, sy * .80, .62], [1.52, sy * .38, .62]], [0, 0, -.025], K.hull);
    M.box(.20, .48, sy > 0 ? .66 : -.80, sy > 0 ? .80 : -.66, .55, .58, K.hull); }                                  // running step
  M.box(1.46, 1.56, -.78, .78, .40, .52, K.hull); v5Rod(M, [1.50, .55, .52], [1.42, .55, 1.95], .025, K.dark, 5);
  M.box(.50, 1.28, -.36, .36, .46, .86, K.dark);                                                                       // engine bay (block, radiator shroud)
  for (const sy of [-1, 1]) { M.box(.48, 1.30, sy > 0 ? .36 : -.40, sy > 0 ? .40 : -.36, .50, .86, K.hull);               // hood side / inner fender panels
    v5Slab(M, [[.48, sy * .40, .84], [1.40, sy * .40, .84], [1.40, sy * .80, .84], [.48, sy * .80, .84]], [0, 0, -.02], K.hull);
    M.box(.40, .50, sy > 0 ? .40 : -.80, sy > 0 ? .80 : -.40, .55, .86, K.hull); }                                    // splash panel behind the front wheel
  // windshield (up), dash, steering wheel (left = +Y), seats, spare wheel and jerrycan on the rear panel
  for (const sy of [-1, 1]) v5Rod(M, [.48, sy * .64, .98], [.40, sy * .64, 1.72], .025, K.dark, 5);
  v5Rod(M, [.40, -.64, 1.72], [.40, .64, 1.72], .025, K.dark, 5); v5Rod(M, [.45, -.64, 1.30], [.45, .64, 1.30], .02, K.dark, 5); v5Rod(M, [.44, 0, .98], [.42, 0, 1.72], .02, K.dark, 5);
  for (const yy of [-.32, .32]) v5Slab(M, [[.46, yy - .29, 1.32], [.46, yy + .29, 1.32], [.41, yy + .29, 1.68], [.41, yy - .29, 1.68]], [-.008, 0, 0], K.glass);
  M.box(.36, .48, -.64, .64, .80, 1.0, K.hull);
  v5Rod(M, [.40, .33, .95], [.12, .33, 1.08], .02, K.black, 5); L('z', [.10, .33, 1.08], [[0, .17], [0, .19], [.02, .19], [.02, .17]], 18, K.black);
  for (const yy of [-.32, .32]) { M.box(-.38, .02, yy - .22, yy + .22, FL, .74, K.seat); M.box(-.44, -.36, yy - .22, yy + .22, .74, 1.06, K.seat); }
  M.box(-1.45, -.95, -.55, .55, FL, .72, K.seat);
  L('x', [-1.62, -.30, .98], [[0, 0], [0, .37, K.tyre], [-.17, .37, K.tyre], [-.17, 0]], 22, K.tyre); L('x', [-1.80, -.30, .98], [[0, 0], [0, .20], [-.01, .18], [-.01, 0]], 14, K.wheel);
  M.box(-1.80, -1.62, .18, .52, .70, 1.12, K.dark);
  // .50 cal M2HB on the M31 pedestal between the front seats, ammunition box
  const GX = -.62, GZ = 1.70; L('z', [GX, 0, FL], [[0, 0], [0, .12], [.08, .07], [1.10, .055], [1.18, .07], [1.22, .07], [1.22, 0]], 12, K.dark);
  M.box(GX - .28, GX + .30, -.07, .07, GZ - .08, GZ + .08, K.gun); M.box(GX - .40, GX - .28, -.08, .08, GZ - .10, GZ + .04, K.dark);
  L('x', [GX + .30, 0, GZ], [[0, 0], [0, .045], [.40, .04], [.40, .028], [1.30, .026], [1.32, .036], [1.40, .036], [1.40, 0]], 10, K.gun);
  M.box(GX - .12, GX + .16, -.26, -.07, GZ - .18, GZ + .02, K.gun);
  return M;
}

function buildM29(paint) {
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const BW = .84, BT = 1.31, BB = .78, FL = .82;
  // body: open steel tub, sloped rear-lower plate, lower hull between the tracks
  extrudeXZ(M, [[1.56, BT], [1.56, BB], [-1.40, BB], [-1.56, .95], [-1.56, BT]], -BW, -BW + .03, K.hull); extrudeXZ(M, [[1.56, BT], [1.56, BB], [-1.40, BB], [-1.56, .95], [-1.56, BT]], BW - .03, BW, K.hull);
  M.box(1.53, 1.56, -BW, BW, BB, BT, K.hull); M.box(-1.56, -1.53, -BW, BW, .95, BT, K.hull); v5Slab(M, [[-1.40, -BW, BB], [-1.40, BW, BB], [-1.56, BW, .95], [-1.56, -BW, .95]], [0, 0, .03], K.hull);
  M.box(-1.40, 1.53, -BW, BW, FL - .03, FL, K.inner);
  M.box(-1.30, 1.40, -.34, .34, .30, BB, K.hull);
  for (const sy of [-1, 1]) { M.box(-1.50, 1.50, sy > 0 ? BW : -BW - .025, sy > 0 ? BW + .025 : -BW, BT - .03, BT, K.hull); for (let k = 0; k < 12; k++) { const x = 1.40 - k * .25; M.box(x - .012, x + .012, sy * BW - .01, sy * BW + .01, BT - .06, BT - .04, K.dark); } }
  // engine cover (front right), dash, windscreen frame with two panes, seats, steering wheel (driver front left)
  M.box(.50, 1.50, -.80, -.06, FL, 1.42, K.hull); for (let k = 0; k < 5; k++) M.box(.70 + k * .14, .76 + k * .14, -.75, -.11, 1.42, 1.43, K.grille);
  for (const sy of [-1, 1]) v5Rod(M, [1.18, sy * .80, BT], [1.12, sy * .80, 1.80], .022, K.dark, 5);
  v5Rod(M, [1.12, -.80, 1.80], [1.12, .80, 1.80], .022, K.dark, 5); v5Rod(M, [1.16, -.80, 1.55], [1.16, .80, 1.55], .018, K.dark, 5);
  for (const yy of [-.40, .40]) v5Slab(M, [[1.17, yy - .37, 1.33], [1.17, yy + .37, 1.33], [1.13, yy + .37, 1.78], [1.13, yy - .37, 1.78]], [-.008, 0, 0], K.glass);
  v5Rod(M, [1.10, .40, 1.25], [.88, .40, 1.32], .02, K.black, 5); L('z', [.86, .40, 1.32], [[0, .15], [0, .17], [.02, .17], [.02, .15]], 16, K.black);
  M.box(.20, .58, .18, .68, FL, 1.05, K.seat); M.box(.12, .22, .18, .68, 1.05, 1.40, K.seat);
  for (const yy of [-.40, .40]) { M.box(-.75, -.30, yy - .24, yy + .24, FL, 1.05, K.seat); M.box(-.82, -.72, yy - .24, yy + .24, 1.05, 1.40, K.seat); }
  // canvas bow posts, rear rack and cable reel, headlight box, tow pintle, antenna mount
  for (const sy of [-1, 1]) v5Rod(M, [-.05, sy * (BW - .02), BT], [-.05, sy * (BW - .02), 1.84], .018, K.dark, 5);
  for (const sy of [-1, 1]) { v5Rod(M, [-1.52, sy * .60, BT], [-1.52, sy * .60, 1.82], .02, K.dark, 5); v5Rod(M, [-1.52, sy * .60, 1.80], [-1.20, sy * .60, BT + .02], .02, K.dark, 5); }
  L('y', [-1.45, .20, 1.50], [[0, 0], [0, .12], [.40, .12], [.40, 0]], 16, K.dark);
  M.box(1.38, 1.56, -.78, -.56, BT, 1.52, K.dark); L('x', [1.56, -.67, 1.42], [[0, 0], [0, .06], [.01, .055], [.01, 0]], 12, K.glass);
  L('x', [1.56, 0, .95], [[0, 0], [0, .05], [.12, .05], [.12, .08], [.20, .08], [.20, 0]], 12, K.dark);
  // tracks: front sprocket (X 1.37 Z .53), rear idler (X −1.39 Z .37), 8 small road wheels in 4 bogies, wide band track
  for (const sy of [-1, 1]) {
    const yc = sy * .585, f = sy;
    v5Track(M, v112Belt({ c: [1.37, .53], r: .23 }, { c: [-1.39, .37], r: .24 }, 1.02, -1.04, .74), yc - .25, yc + .25, .04, .11, K.trk, K.trkR);
    const RW = [-1.04, -.72, -.43, -.14, .14, .45, .72, 1.02];
    for (const x of RW) L('y', [x, yc, .19], [[-.09 * f, 0], [-.09 * f, .14, K.tyre], [.09 * f, .14, K.tyre], [.09 * f, .10, K.wheel], [.11 * f, .08, K.wheel], [.11 * f, 0, K.wheel]], 14, K.tyre);
    for (let b = 0; b < 4; b++) { const xc = (RW[b * 2] + RW[b * 2 + 1]) / 2; M.box(xc - .08, xc + .08, sy > 0 ? .30 : -.36, sy > 0 ? .36 : -.30, .19, .62, K.dark); v5Rod(M, [RW[b * 2], yc - .10 * f, .19], [RW[b * 2 + 1], yc - .10 * f, .19], .03, K.dark, 5); }
    v112Sprocket(M, 1.37, yc, .53, .22, f, K);
    L('y', [-1.39, yc, .37], [[-.12 * f, 0], [-.12 * f, .24, K.wheel], [.12 * f, .24, K.wheel], [.12 * f, .08, K.dark], [.14 * f, .06, K.dark], [.14 * f, 0]], 18, K.wheel);
    for (let k = 0; k < 6; k++) pnRadial(M, -1.39, .37, k * Math.PI / 3, .07, .21, .04, .03, yc + .10 * f, yc + .13 * f, K.dark);
  }
  return M;
}


function buildM3HT(paint, variant) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([44, 44, 42], { spec: .05, noise: 1.0 }), trkR = M.mat([56, 55, 52], { shadow: false, noise: 1.2 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), black = M.mat([22, 24, 26], { shadow: false, noise: 0 });
  const inner = M.mat([88, 94, 62], { spec: .03, noise: .8 }), seat = M.mat([72, 66, 50], { spec: .03, noise: 1.0 }), canvas = M.mat([112, 108, 80], { spec: .03, noise: 1.2 }), steel = M.mat([60, 62, 58], { spec: .3, noise: .5 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const BW = .98, BT = 1.87, BB = 1.07, BXF = .06, BXR = -2.75, T = .02;          // body half-width, top, bottom edge, front, rear, plate thickness
  const ZT = variant === 'm16' ? 1.98 : BT;

  // ---- chassis frame, front axle, front roller ----
  for (const sy of [-1, 1]) M.box(-2.80, 2.78, sy * .42 - .05, sy * .42 + .05, .52, .70, dark);
  M.box(2.70, 2.80, -.55, .55, .55, .80, dark);                                                                     // front bumper
  if (variant !== 'm16') L('y', [2.94, -.40, .73], [[0, 0], [0, .14], [.80, .14], [.80, 0]], 18, steel);           // front roller drum
  if (variant !== 'm16') for (const sy of [-1, 1]) { M.box(2.76, 3.02, sy * .44 - .03, sy * .44 + .03, .62, .84, dark); L('y', [2.94, sy * .44, .73], [[0, 0], [0, .05], [.03 * sy, .05], [.03 * sy, 0]], 10, dark); }
  L('y', [2.08, -.80, .47], [[0, 0], [0, .05], [1.60, .05], [1.60, 0]], 10, dark); M.box(1.95, 2.21, -.62, .62, .50, .58, dark);   // front axle + leaf springs
  for (const sy of [-1, 1]) { v5Tyre(M, 2.08, sy * .82, .47, .47, .24, sy, tyre, wheel, dark, 26); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; L('y', [2.08 + .30 * Math.cos(a), sy * .935, .47 + .30 * Math.sin(a)], [[0, 0], [0, .012], [.01 * sy, .012], [.01 * sy, 0]], 5, dark); } }
  // ---- hood (armoured), radiator louvres, headlights with brush guards ----
  v5Loft(M, [[2.42, [[-.42, .62], [-.44, 1.30], [-.38, 1.39], [.38, 1.39], [.44, 1.30], [.42, .62]]], [1.14, [[-.50, .62], [-.52, 1.44], [-.45, 1.53], [.45, 1.53], [.52, 1.44], [.50, .62]]]], hull);
  M.box(2.42, 2.46, -.42, .42, .64, 1.36, dark); for (let k = 0; k < 9; k++) { const zz = .70 + k * .072; M.box(2.45, 2.48, -.39, .39, zz, zz + .03, hull); }
  for (const sy of [-1, 1]) {
    M.box(1.15, 1.45, sy > 0 ? .50 : -.535, sy > 0 ? .535 : -.50, 1.08, 1.47, hull);                                 // hood side armour door with X brace
    v5Rod(M, [1.17, sy * .54, 1.10], [1.43, sy * .54, 1.45], .012, dark, 5); v5Rod(M, [1.17, sy * .54, 1.45], [1.43, sy * .54, 1.10], .012, dark, 5);
    L('x', [2.42, sy * .62, 1.02], [[0, 0], [0, .075], [.04, .09], [.12, .09], [.14, .075], [.14, 0]], 14, dark); L('x', [2.56, sy * .62, 1.02], [[0, 0], [0, .078], [.006, .075], [.006, 0]], 14, glass);
    v5Poly(M, [[2.40, sy * .52, .92], [2.62, sy * .52, .95], [2.62, sy * .52, 1.10], [2.48, sy * .52, 1.16]], .01, dark); v5Poly(M, [[2.40, sy * .72, .92], [2.62, sy * .72, .95], [2.62, sy * .72, 1.10], [2.48, sy * .72, 1.16]], .01, dark);
    M.box(2.38, 2.44, sy * .62 - .02, sy * .62 + .02, .80, .95, dark);
  }
  // ---- front fenders (arched over the wheel, sweeping down to the running boards), running boards ----
  for (const sy of [-1, 1]) {
    const prof = [[2.58, .90], [2.50, 1.04], [2.36, 1.12], [2.12, 1.16], [1.88, 1.14], [1.68, 1.04], [1.52, .86], [1.42, .66], [1.36, .60]];
    for (let i = 0; i + 1 < prof.length; i++) { const [xa, za] = prof[i], [xb, zb] = prof[i + 1], ya = sy > 0 ? .50 : -.98, yb = sy > 0 ? .98 : -.50;
      M.hex8([[xa, ya, za], [xb, ya, zb], [xb, yb, zb], [xa, yb, za], [xa, ya, za - .025], [xb, ya, zb - .025], [xb, yb, zb - .025], [xa, yb, za - .025]], hull); }
    for (let i = 0; i + 1 < prof.length; i++) { const [xa, za] = prof[i], [xb, zb] = prof[i + 1];                    // rolled outer lip
      v5Rod(M, [xa, sy * .97, za - .012], [xb, sy * .97, zb - .012], .016, hull, 6); }
    M.box(BXF - .02, 1.40, sy > 0 ? .62 : -1.0, sy > 0 ? 1.0 : -.62, .57, .60, hull);                               // running board
    M.box(1.36, 1.42, sy > 0 ? .55 : -1.0, sy > 0 ? 1.0 : -.55, .57, .66, hull);
    M.box(.95, 1.25, sy > 0 ? .80 : -.97, sy > 0 ? .97 : -.80, .60, .72, dark);                                       // tool box on the running board
  }
  // ---- cab: sides with doors, windshield armour with two vision slits, folded canvas top, rear-view mirrors ----
  const CX0 = 1.14, CXW = .92, CZ = 1.53;
  for (const sy of [-1, 1]) {
    M.box(BXF, CX0, sy > 0 ? BW - T : -BW, sy > 0 ? BW : -BW + T, .60, CZ, hull);                                      // cab side
    M.hex8([[CX0, sy * .52, .62], [CX0, sy * BW, .62], [CX0, sy * BW, CZ], [CX0, sy * .52, CZ], [CX0 - T, sy * .52, .62], [CX0 - T, sy * BW, .62], [CX0 - T, sy * BW, CZ], [CX0 - T, sy * .52, CZ]], hull);
    M.box(.14, .80, sy > 0 ? BW : -BW - .006, sy > 0 ? BW + .006 : -BW, .66, 1.48, dark);                             // door outline
    M.box(.20, .74, sy > 0 ? BW + .006 : -BW - .012, sy > 0 ? BW + .012 : -BW - .006, .70, 1.44, hull);
    L('y', [.65, sy * (BW + .01), 1.12], [[0, 0], [0, .02], [.03 * sy, .02], [.03 * sy, 0]], 6, dark);
    for (const zz of [.80, 1.30]) M.box(.12, .20, sy > 0 ? BW : -BW - .02, sy > 0 ? BW + .02 : -BW, zz - .05, zz + .05, dark);   // hinges
    L('z', [1.10, sy * .97, CZ], [[0, 0], [0, .012], [.30, .012], [.30, 0]], 6, dark); M.box(1.08, 1.12, sy * .97 - .05, sy * .97 + .05, CZ + .26, CZ + .38, glass);   // mirror
  }
  // windshield armour (leaning back slightly), raised for vision, frame
  v5Slab(M, [[CXW, -BW + .02, CZ], [CXW, BW - .02, CZ], [CXW - .06, BW - .02, ZT - .02], [CXW - .06, -BW + .02, ZT - .02]], [-.02, 0, 0], hull);
  for (const yc of [-.42, .42]) M.box(CXW - .01, CXW + .015, yc - .20, yc + .20, CZ + .14, CZ + .17, black);
  M.box(CXW - .08, CXW, -BW + .02, BW - .02, CZ - .02, CZ + .01, dark);
  // cab side frame (both sides): windshield side post, top rail back to the body pillar, door-top capping rail, intermediate post, diagonal brace, corner gusset
  for (const sy of [-1, 1]) {
    const y = sy * (BW - .018), fb = [CXW - .01, y, CZ], ft = [CXW - .07, y, ZT - .02], rt = [BXF + .05, y, ZT - .01], rb = [BXF + .05, y, CZ + .01], r = .026;
    v5Rod(M, fb, ft, r, dark, 4); v5Rod(M, ft, rt, r, dark, 4); v5Rod(M, [CXW, y, CZ + .012], rb, r, dark, 4);
    v5Rod(M, [.50, y, CZ + .01], [.50, y, ZT - .015], r * .85, dark, 4); v5Rod(M, [CXW - .05, y, ZT - .05], [.53, y, CZ + .03], r * .85, dark, 4); v5Rod(M, [.47, y, ZT - .04], [BXF + .08, y, CZ + .03], r * .85, dark, 4);
    v5Slab(M, [[CXW, sy * (BW - .004), CZ], [CXW - .30, sy * (BW - .004), CZ], [CXW - .04, sy * (BW - .004), CZ + .30]], [0, -sy * .016, 0], hull);
    v5Slab(M, [[BXF + .02, sy * (BW - .004), CZ], [BXF + .28, sy * (BW - .004), CZ], [BXF + .02, sy * (BW - .004), CZ + .26]], [0, -sy * .016, 0], hull);
  }
  v5Rod(M, [CXW - .07, -BW + .02, ZT - .02], [CXW - .07, BW - .02, ZT - .02], .026, dark, 4);                       // windshield top bar
  M.box(CXW - .10, CX0, -.52, .52, 1.42, CZ, hull);                                                                  // cowl / dash
  for (const yc of [-.40, .40]) { M.box(.30, .60, yc - .22, yc + .22, .62, 1.05, seat); M.box(.22, .30, yc - .22, yc + .22, 1.05, 1.42, seat); }   // front seats
  v5Rod(M, [CXW - .06, .40, 1.47], [.70, .40, 1.29], .022, dark, 6); L('z', [.70, .40, 1.28], [[0, .16], [0, .19], [.02, .19], [.02, .16]], 18, black);   // steering column (from the dash) + wheel
  for (let k = 0; k < 3; k++) { const a = k * 2 * Math.PI / 3; v5Rod(M, [.70, .40, 1.29], [.70 + .17 * Math.cos(a), .40 + .17 * Math.sin(a), 1.29], .008, black, 4); }
  // ---- armoured rear body: sides, rear plate with door, floor, bulkhead posts, stowage ----
  for (const sy of [-1, 1]) {
    M.box(BXR, BXF, sy > 0 ? BW - T : -BW, sy > 0 ? BW : -BW + T, BB, ZT, hull);
    M.box(BXR + .02, BXF - .02, sy > 0 ? BW - T - .004 : -BW + T, sy > 0 ? BW - T : -BW + T + .004, BB + .1, ZT - .01, inner);
    M.box(BXF, BXF + .08, sy > 0 ? BW - .04 : -BW, sy > 0 ? BW : -BW + .04, .60, ZT, hull);                          // pillar at the cab / body joint
    for (let k = 0; k < 14; k++) { const xx = BXF - .12 - k * .20; for (const zz of [BB + .04, ZT - .04]) M.box(xx - .01, xx + .01, sy * BW - .012, sy * BW + .012, zz - .01, zz + .01, dark); }   // rivets
    for (const xx of [-.95, -2.05]) M.box(xx - .006, xx + .006, sy * BW - .008, sy * BW + .008, BB, ZT, dark);      // plate seams
    M.box(BXR + .05, BXF - .05, sy > 0 ? BW - .01 : -BW - .03, sy > 0 ? BW + .03 : -BW + .01, BB - .03, BB, dark);  // lower lip
    L('x', [-2.55, sy * (BW + .03), ZT - .12], [[0, 0], [0, .012], [2.30, .012], [2.30, 0]], 6, dark);               // grab rail
    for (const xx of [-.30, -1.30, -2.40]) M.box(xx - .02, xx + .02, sy > 0 ? BW : -BW - .04, sy > 0 ? BW + .04 : -BW, ZT - .14, ZT - .10, dark);
  }
  M.box(BXR - T, BXR, -BW, BW, BB - .45, ZT, hull);                                                                  // rear plate
  M.box(BXR - T - .01, BXR - T, -.36, .36, BB - .40, ZT - .12, dark); M.box(BXR - T - .02, BXR - T - .01, -.32, .32, BB - .36, ZT - .16, hull);   // rear door
  L('x', [BXR - .03, -.20, 1.50], [[0, 0], [0, .02], [-.05, .02], [-.05, 0]], 6, dark);
  for (const sy of [-1, 1]) { L('x', [BXR - .02, sy * .80, 1.05], [[0, 0], [0, .045], [-.05, .045], [-.05, 0]], 10, M.mat([120, 40, 34], { shadow: false })); M.box(BXR - .10, BXR, sy * .80 - .05, sy * .80 + .05, .60, .72, dark); }
  L('x', [BXR - .02, 0, .66], [[0, 0], [0, .06], [-.10, .06], [-.10, .03], [-.18, .03], [-.18, 0]], 12, dark);       // pintle
  M.box(BXR + .02, BXF - .02, -BW + .02, BW - .02, .95, .98, inner);                                                  // floor
  M.box(BXR + .02, BXF - .02, -.55, .55, .55, .95, dark);                                                             // lower hull between the tracks
  // ---- tracks: sprocket (front), 2 volute-spring bogies × 2 road wheels, return roller, idler (rear) ----
  const S1 = [-.33, .655], S2 = [-2.35, .655], RWX = [-.75, -1.12, -1.55, -1.92], RWZ = .22, YT = .80;
  const out = [];
  v5Arc(out, S1, .31, Math.PI / 2, -2.05, 14);
  out.push([-.68, .0], [-2.00, .0]);
  v5Arc(out, S2, .31, -1.15, -Math.PI * 1.5, 12);
  for (const sy of [-1, 1]) {
    const ya = sy * YT - .15, yb = sy * YT + .15, f = sy, yc = sy * YT;
    v5Track(M, out, ya, yb, .035, .11, trk, trkR, false);
    for (const x of RWX) { L('y', [x, yc, RWZ], [[-.12 * f, 0], [-.12 * f, .17, wheel], [-.04 * f, .17, wheel], [-.04 * f, .12, dark], [.04 * f, .12, dark], [.04 * f, .17, wheel], [.12 * f, .17, wheel], [.12 * f, 0, wheel]], 18, wheel);
      L('y', [x, yc + .12 * f, RWZ], [[0, 0], [0, .05], [.02 * f, .04], [.02 * f, 0]], 10, dark); }
    for (const [a, b] of [[0, 1], [2, 3]]) { const xc = (RWX[a] + RWX[b]) / 2;                                         // bogie: arms, volute spring, bracket to the frame
      M.hex8([[RWX[a], yc + .13 * f, RWZ - .02], [xc, yc + .13 * f, RWZ + .14], [xc, yc + .13 * f, RWZ + .20], [RWX[a], yc + .13 * f, RWZ + .04], [RWX[a], yc + .17 * f, RWZ - .02], [xc, yc + .17 * f, RWZ + .14], [xc, yc + .17 * f, RWZ + .20], [RWX[a], yc + .17 * f, RWZ + .04]], dark);
      M.hex8([[RWX[b], yc + .13 * f, RWZ - .02], [xc, yc + .13 * f, RWZ + .14], [xc, yc + .13 * f, RWZ + .20], [RWX[b], yc + .13 * f, RWZ + .04], [RWX[b], yc + .17 * f, RWZ - .02], [xc, yc + .17 * f, RWZ + .14], [xc, yc + .17 * f, RWZ + .20], [RWX[b], yc + .17 * f, RWZ + .04]], dark); }
    { const xc = -1.335; M.box(xc - .14, xc + .14, sy > 0 ? .62 : -.98, sy > 0 ? .98 : -.62, .36, .62, dark); L('z', [xc, yc, .36], [[0, .07], [0, .11], [.16, .11], [.16, .07]], 14, steel);
      L('y', [xc, yc, .80], [[-.06 * f, 0], [-.06 * f, .09, tyre], [.06 * f, .09, tyre], [.06 * f, .06, wheel], [.08 * f, .06, wheel], [.08 * f, 0, wheel]], 14, tyre);
      L('x', [-1.62, yc, .62], [[0, 0], [0, .06], [.28, .06], [.28, 0]], 12, steel); }                                  // return roller + volute / track-tension spring
    L('y', [S1[0], yc, S1[1]], [[-.13 * f, 0], [-.13 * f, .26, wheel], [-.06 * f, .26, wheel], [-.06 * f, .20, dark], [.06 * f, .20, dark], [.06 * f, .26, wheel], [.13 * f, .26, wheel], [.13 * f, .10, wheel], [.15 * f, .09, wheel], [.15 * f, 0, wheel]], 22, wheel);
    for (let k = 0; k < 18; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 9, .25, .31, .05, .03, yc - .04, yc + .04, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 4 + .2, .08, .20, .06, .04, yc + .12 * f - .012, yc + .12 * f + .012, dark);
    L('y', [S2[0], yc, S2[1]], [[-.12 * f, 0], [-.12 * f, .27, wheel], [.12 * f, .27, wheel], [.12 * f, .21, wheel], [.06 * f, .19, dark], [.06 * f, .07, dark], [.12 * f, .07, wheel], [.12 * f, 0, wheel]], 22, wheel);
    for (let k = 0; k < 10; k++) pnRadial(M, S2[0], S2[1], k * Math.PI / 5 + .1, .07, .20, .045, .03, yc + .06 * f - .01, yc + .06 * f + .01, dark);
  }

  // ---- variants ----
  if (variant !== 'm3') { M.box(BXR - .30, BXR - .02, -.55, .55, 1.05, 1.08, dark); for (const sy of [-1, 1]) M.box(BXR - .30, BXR - .02, sy * .55 - .02, sy * .55 + .02, 1.05, 1.62, dark);   // rear stowage rack
    M.box(BXR - .28, BXR - .04, -.53, .53, 1.08, 1.50, canvas); }
  if (variant === 'm16') { M.box(2.78, 3.30, -.45, .45, .62, 1.02, dark); L('y', [3.08, -.38, .82], [[0, 0], [0, .16], [.76, .16], [.76, 0]], 16, steel); }   // front winch
  if (variant === 'gmc') {
    // 75 mm M1897A4 on the M2A3 mount: gabled box shield over the front of the body, gun over the cab, ammo racks
    const SX = -.24, SZ0 = 1.88, gz = 2.12;
    const top = y => 2.38 - Math.abs(y) / BW * .08;
    for (let i = 0; i < 6; i++) { const y0 = -BW + i * BW / 3, y1 = y0 + BW / 3;
      v5Slab(M, [[SX, y0, SZ0], [SX, y1, SZ0], [SX - .05, y1, top(y1)], [SX - .05, y0, top(y0)]], [-.012, 0, 0], hull); }
    for (const sy of [-1, 1]) v5Slab(M, [[SX, sy * BW, SZ0], [-.82, sy * BW, SZ0], [-.82, sy * BW, 2.30], [SX - .05, sy * BW, top(BW)]], [0, -sy * .012, 0], hull);   // side wings
    M.box(SX - .015, SX + .005, -.13, .13, gz - .14, gz + .14, black);                                                // gun port
    for (const sy of [-1, 1]) { M.box(SX - .02, SX + .004, sy * .55 - .10, sy * .55 + .10, 2.22, 2.27, black); v5Rod(M, [SX + .01, sy * .30, 2.33], [SX + .35, sy * .70, 2.05], .01, dark, 5); }
    M.box(-.90, -.30, -.30, .30, .98, 1.80, dark);                                                                    // pedestal / carriage
    M.box(-.70, -.20, -.18, .18, 1.80, gz - .06, gun);                                                                // cradle
    L('x', [-.62, 0, gz], [[0, 0], [0, .12], [.40, .12], [.40, 0]], 16, gun);                                          // breech
    L('x', [-.22, 0, gz], [[0, 0], [0, .07], [.42, .065], [.42, .055], [2.10, .05], [2.12, .06], [2.18, .06], [2.18, 0]], 16, gun);   // barrel
    L('x', [-.22, 0, gz - .14], [[0, 0], [0, .055], [1.45, .055], [1.45, 0]], 14, gun);                               // recuperator below
    M.box(.10, 1.20, -.05, .05, gz - .14, gz - .05, dark);
    for (const sy of [-1, 1]) for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) L('x', [-2.55 + k * .26, sy * (BW - .14 - r * .10), 1.30], [[0, 0], [0, .04], [.22, .04], [.22, 0]], 8, gun);   // ammo racks
    M.box(-2.70, -1.0, -BW + .04, -BW + .34, .98, 1.26, dark); M.box(-2.70, -1.0, BW - .34, BW - .04, .98, 1.26, dark);
  } else if (variant === 'm16') {
    // M45 quadmount: armoured box turret with two pairs of .50 cal M2HB and four ammunition chests, gunner's shield; guns in the forward travel position
    const TX = -1.68, TZ = ZT + .02;
    M.grp = 1;   // v195: the whole M45 quadmount (base ring, carriage, shields, guns, seat) is the rotating turret part
    L('z', [TX, 0, .98], [[0, 0], [0, .52], [.04, .52], [.04, .40], [ZT - 1.04, .36], [ZT - 1.02, .58], [ZT - .96, .62], [ZT - .96, 0]], 28, dark);   // M45 base: floor plate, conical pedestal, turret ring
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + .3; v5Rod(M, [TX + .48 * Math.cos(a), .48 * Math.sin(a), 1.0], [TX + .38 * Math.cos(a), .38 * Math.sin(a), ZT - .08], .03, dark, 4); }   // pedestal ribs
    M.box(TX - .45, TX + .40, -.42, .42, TZ, TZ + .32, hull);                                                         // carriage body
    v5Slab(M, [[TX + .40, -.42, TZ], [TX + .40, .42, TZ], [TX + .30, .30, TZ + .62], [TX + .30, -.30, TZ + .62]], [-.012, 0, 0], hull);   // front shield
    for (const sy of [-1, 1]) {
      v5Slab(M, [[TX + .40, sy * .42, TZ], [TX + .55, sy * .80, TZ + .05], [TX + .45, sy * .80, TZ + .55], [TX + .30, sy * .30, TZ + .62]], [-.012, 0, 0], hull);   // angled wing shields
      M.box(TX - .40, TX + .12, sy > 0 ? .42 : -.70, sy > 0 ? .70 : -.42, TZ + .10, TZ + .62, gun);                  // ammunition chests (outboard)
      M.box(TX - .42, TX + .14, sy > 0 ? .30 : -.72, sy > 0 ? .72 : -.30, TZ + .04, TZ + .10, dark);                // chest cradle on the carriage
      M.box(TX - .38, TX + .10, sy > 0 ? .695 : -.705, sy > 0 ? .705 : -.695, TZ + .14, TZ + .58, dark);
      for (const dz of [TZ + .22, TZ + .48]) {                                                                       // a vertical pair of M2HB per side
        const y = sy * .36;
        L('x', [TX - .34, y, dz], [[0, 0], [0, .055], [.62, .055], [.62, .028], [1.42, .026], [1.44, .034], [1.50, .034], [1.50, 0]], 10, gun);
        M.box(TX - .36, TX + .20, y - .065, y + .065, dz - .065, dz + .065, gun); L('y', [TX - .05, y, dz], [[0, .075], [0, .09], [.02 * sy, .09], [.02 * sy, .075]], 12, dark);
      }
      M.box(TX - .30, TX + .05, sy * .36 - .03, sy * .36 + .03, TZ + .28, TZ + .42, dark);
      L('y', [TX - .12, sy * .24, TZ + .35], [[0, 0], [0, .13], [-sy * .03, .13], [-sy * .03, 0]], 16, dark);       // elevation drum
    }
    M.box(TX - .55, TX - .25, -.20, .20, TZ, TZ + .55, seat);                                                          // gunner's seat + back
    M.box(TX + .05, TX + .15, -.08, .08, TZ + .32, TZ + .62, dark); M.box(TX + .08, TX + .12, -.06, .06, TZ + .62, TZ + .72, glass);   // reflector sight
    M.grp = 0;   // v195: hull-mounted pieces again
    for (const sy of [-1, 1]) for (const xx of [-2.60, -2.45, -.30, -.15]) M.box(xx - .06, xx + .06, sy > 0 ? BW - .30 : -BW + .04, sy > 0 ? BW - .04 : -BW + .30, .98, 1.40, gun);   // spare chests
    for (const sy of [-1, 1]) { M.box(BXR + .02, BXF - .02, sy > 0 ? BW : -BW - .015, sy > 0 ? BW + .015 : -BW, ZT - .40, ZT - .37, dark); }   // fold-down upper-armour hinges
  } else {
    // M3 personnel carrier: .50 cal M2HB on the pedestal behind the cab, bench seats, rifle racks, canvas bows
    const PX = -.58;
    if (variant !== 'amb') L('z', [PX, 0, .98], [[0, 0], [0, .09], [.10, .07], [1.10, .055], [1.25, .07], [1.30, .07], [1.30, 0]], 12, dark);
    if (variant !== 'amb') { const gz = 2.32; M.box(PX - .20, PX + .20, -.06, .06, gz - .07, gz + .07, gun); M.box(PX - .32, PX - .20, -.04, .04, gz - .10, gz + .03, dark);
      L('x', [PX + .20, 0, gz], [[0, 0], [0, .03], [.30, .03], [.30, .022], [1.02, .02], [1.04, .03], [1.10, .03], [1.10, 0]], 10, gun); M.box(PX - .05, PX + .10, .06, .22, gz - .16, gz - .02, gun); }
    for (const sy of [-1, 1]) {
      M.box(-2.60, -.30, sy > 0 ? BW - .42 : -BW + .02, sy > 0 ? BW - .02 : -BW + .42, .98, 1.40, seat);              // benches
      M.box(-2.60, -.30, sy > 0 ? BW - .10 : -BW + .02, sy > 0 ? BW - .02 : -BW + .10, 1.40, 1.80, seat);
      for (let k = 0; k < 5; k++) L('z', [-2.45 + k * .52, sy * (BW - .06), 1.42], [[0, 0], [0, .012], [.40, .012], [.40, 0]], 5, gun);
    }
    for (const xx of [-.40, -1.40, -2.50]) { L('y', [xx, -BW + .02, ZT], [[0, 0], [0, .012], [1.92, .012], [1.92, 0]], 6, dark); }
    M.box(-2.55, -1.85, -.30, .30, .98, 1.25, canvas);                                                                 // rolled tarpaulin / packs
    M.box(-1.50, -1.10, -.45, -.15, .98, 1.22, dark);
  }
  return M;
}
function v112Ray(M, o, d, nTri) {
  let best = 1e9, bi = -1; const P = M.P;
  for (let t = 0; t < nTri; t++) {
    const i = t * 9, ax = P[i], ay = P[i + 1], az = P[i + 2], e1 = [P[i + 3] - ax, P[i + 4] - ay, P[i + 5] - az], e2 = [P[i + 6] - ax, P[i + 7] - ay, P[i + 8] - az];
    const p = cross(d, e2), det = dot(e1, p); if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det, tv = [o[0] - ax, o[1] - ay, o[2] - az], u = dot(tv, p) * inv; if (u < 0 || u > 1) continue;
    const q = cross(tv, e1), v = dot(d, q) * inv; if (v < 0 || u + v > 1) continue;
    const dist = dot(e2, q) * inv; if (dist > 1e-4 && dist < best) { best = dist; bi = t; }
  }
  if (bi < 0) return null;
  const i = bi * 9; let n = nrm(cross([P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]]));
  if (dot(n, d) > 0) n = neg(n);
  return { p: [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best], n };
}
function v112Decal(M, nTri, o, d, R, shape, mat, up = [0, 0, 1], lift = .012) {
  const h = v112Ray(M, o, nrm(d), nTri); if (!h) return false;
  const n = h.n; let u = sub(up, [n[0] * dot(up, n), n[1] * dot(up, n), n[2] * dot(up, n)]); if (Math.hypot(...u) < 1e-3) u = Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 1, 0]; u = nrm(u);
  const r = nrm(cross(u, n)), c = [h.p[0] + n[0] * lift, h.p[1] + n[1] * lift, h.p[2] + n[2] * lift];
  v5Slab(M, shape.map(([a, b]) => [c[0] + (r[0] * a + u[0] * b) * R, c[1] + (r[1] * a + u[1] * b) * R, c[2] + (r[2] * a + u[2] * b) * R]), [n[0] * .006, n[1] * .006, n[2] * .006], mat);
  return true;
}
const V112_SQ = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
const V112_CROSS = [[.2, 1], [.2, .2], [1, .2], [1, -.2], [.2, -.2], [.2, -1], [-.2, -1], [-.2, -.2], [-1, -.2], [-1, .2], [-.2, .2], [-.2, 1]];
function v112RedCross(M, nT, o, d, R, up) {
  const white = M.mat([226, 226, 218], { spec: .05, noise: .3, dirt: .5 }), red = M.mat([176, 34, 30], { spec: .05, noise: .3, dirt: .5 });
  v112Decal(M, nT, o, d, R, V112_SQ, white, up, .012); v112Decal(M, nT, o, d, R * .82, V112_CROSS, red, up, .02);
}
function v112AmbMarks(M) {
  const nT = M.M.length;
  for (const sy of [-1, 1]) v112RedCross(M, nT, [-2.05, sy * 6, 2.08], [0, -sy, 0], .20, [0, 0, 1]);
  v112RedCross(M, nT, [-8, 0, 2.05], [1, 0, 0], .20, [0, 0, 1]);
  v112RedCross(M, nT, [1.85, 0, 6], [0, 0, -1], .26, [1, 0, 0]);
}

function buildM3Amb(paint) {
  const M = buildM3HT(paint, 'amb'), K = v112Mats(M, paint), BW = .98, ZT = 1.87, X0 = .86, X1 = -2.75;
  const sec = (x, s) => [x, [[-BW - .02, ZT - .02], [-BW - .02, 2.20 - s], [-.80, 2.33 - s], [.80, 2.33 - s], [BW + .02, 2.20 - s], [BW + .02, ZT - .02]]];
  const st = [sec(X0, 0)]; for (let k = 1; k < 8; k++) st.push(sec(X0 + (X1 - X0) * k / 8, k % 2 ? .03 : 0)); st.push(sec(X1 - .02, 0));
  v5Loft(M, st, K.canvas);
  for (let k = 0; k < 6; k++) { const x = X0 - .25 - k * .62; for (const sy of [-1, 1]) v5Rod(M, [x, sy * (BW + .035), ZT - .05], [x, sy * (BW + .035), 2.12], .01, K.dark, 4); }
  v112AmbMarks(M);
  return M;
}
function v5Hull2(pts) {   // convex hull (monotone chain), counter-clockwise
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of P.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function buildM18(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), inner = M.mat([88, 94, 62], { spec: .03, noise: .8 });
  const canvas = M.mat([112, 108, 80], { spec: .03, noise: 1.2 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 }), black = M.mat([22, 24, 26], { shadow: false, noise: 0 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = .92, FZ = 1.20, FW = 1.44, DZ = 1.53, DW = 1.28;

  // ---- lower hull between the tracks, nose, glacis ----
  extrudeXZ(M, [[2.62, .48], [2.67, .95], [2.48, FZ], [-2.66, FZ], [-2.66, .55], [-2.40, .42], [2.20, .42]], -HW, HW, hull);
  // upper hull: sponson section (fender level ±1.44 → deck ±1.28), glacis front, raised engine deck at the rear
  const up = (x, zr) => [x, [[-FW, FZ], [-DW, zr], [DW, zr], [FW, FZ]]];
  v5Loft(M, [up(1.78, DZ), up(-.95, DZ), up(-1.43, 1.68), up(-2.15, 1.63), up(-2.66, DZ)], hull);
  M.hex8([[2.48, -FW, FZ], [2.48, FW, FZ], [1.78, FW, FZ], [1.78, -FW, FZ], [2.48, -HW, FZ + .01], [2.48, HW, FZ + .01], [1.78, DW, DZ], [1.78, -DW, DZ]], hull);   // glacis
  // ---- fenders: flat at Z 1.20 with front & rear skirt boxes, curved front guards ----
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? HW : -FW, yb = sy > 0 ? FW : -HW;
    M.box(-2.66, 2.48, ya, yb, FZ - .02, FZ, hull);
    for (const [xa, xb] of [[1.06, 2.13], [-2.62, -1.80]]) {                                          // skirt boxes (with the lightening cut-outs drawn in)
      M.box(xa, xb, sy > 0 ? FW - .03 : -FW, sy > 0 ? FW : -FW + .03, .81, FZ, hull);
      M.box(xa, xb, sy > 0 ? HW + .02 : -FW, sy > 0 ? FW : -HW - .02, .81, .84, hull);
      for (let k = 0; k < 2; k++) { const w = (xb - xa) / 2, x0 = xa + k * w + .06, x1 = xa + (k + 1) * w - .06; M.box(x0, x1, sy > 0 ? FW : -FW - .006, sy > 0 ? FW + .006 : -FW, .88, FZ - .06, dark); }
    }
    // front guard: curved plate from the skirt box down over the sprocket nose
    const g = [[2.13, FZ], [2.40, FZ - .02], [2.58, 1.10], [2.68, .96], [2.70, .86]];
    for (let i = 0; i + 1 < g.length; i++) M.hex8([[g[i][0], ya, g[i][1]], [g[i + 1][0], ya, g[i + 1][1]], [g[i + 1][0], yb, g[i + 1][1]], [g[i][0], yb, g[i][1]], [g[i][0], ya, g[i][1] - .025], [g[i + 1][0], ya, g[i + 1][1] - .025], [g[i + 1][0], yb, g[i + 1][1] - .025], [g[i][0], yb, g[i][1] - .025]], hull);
    M.hex8([[2.13, sy * FW, FZ], [2.70, sy * FW, .86], [2.70, sy * FW, .84], [2.13, sy * FW, .81], [2.13, sy * (FW - .03), FZ], [2.70, sy * (FW - .03), .86], [2.70, sy * (FW - .03), .84], [2.13, sy * (FW - .03), .81]], hull);
    // head lights with guards on the glacis corners, siren / tools
    const hx = 2.18, hz = FZ + (2.48 - hx) / .70 * (DZ - FZ);
    L('z', [hx, sy * .77, hz], [[0, 0], [0, .02], [.06, .02], [.06, 0]], 6, dark);
    L('x', [hx - .06, sy * .77, hz + .13], [[0, 0], [0, .06], [.04, .075], [.10, .075], [.12, .06], [.12, 0]], 14, dark); L('x', [hx + .06, sy * .77, hz + .13], [[0, 0], [0, .062], [.006, .06], [.006, 0]], 14, glass);
    v5Poly(M, [[hx - .10, sy * .66, hz], [hx + .12, sy * .66, hz + .02], [hx + .12, sy * .66, hz + .22], [hx - .05, sy * .66, hz + .25]], .01, dark); v5Poly(M, [[hx - .10, sy * .88, hz], [hx + .12, sy * .88, hz + .02], [hx + .12, sy * .88, hz + .22], [hx - .05, sy * .88, hz + .25]], .01, dark);
    M.box(2.60, 2.70, sy * .70 - .05, sy * .70 + .05, .80, .92, dark); L('y', [2.69, sy * .70 - .05, .86], [[0, 0], [0, .035], [.10, .035], [.10, 0]], 10, dark);   // tow eyes
    // tools & rails on the sponson side
    const sp = (x, z, o) => [x, sy * (FW - (z - FZ) / (DZ - FZ) * (FW - DW) + o), z];
    for (const [x0, x1, z] of [[1.55, -.10, 1.40], [-.80, -2.40, 1.45]]) v5Rod(M, sp(x0, z, .03), sp(x1, z, .03), .025, wood, 6);
    for (const x of [1.40, .20, -.95, -2.25]) { const a = sp(x, 1.30, 0), b = sp(x, 1.50, 0); v5Rod(M, a, [b[0], b[1], b[2]], .02, dark, 5); }
    v5Rod(M, sp(1.30, 1.36, .02), sp(-2.50, 1.36, .02), .012, dark, 5);
    // stowage bags at the rear corners of the deck
  }
  // ---- deck: driver's & assistant driver's hatches with periscopes, bow ventilator, engine-deck intakes and the rear grille ----
  for (const yc of [-.67, .67]) { M.box(1.15, 1.75, yc - .25, yc + .25, DZ, DZ + .02, dark); M.box(1.18, 1.72, yc - .22, yc + .22, DZ + .02, DZ + .035, hull);
    L('z', [1.47, yc, DZ + .035], [[0, 0], [0, .17], [.03, .17], [.03, .13], [.045, .13], [.045, 0]], 18, hull); M.box(1.62, 1.72, yc - .06, yc + .06, DZ + .035, DZ + .10, dark); M.box(1.715, 1.722, yc - .05, yc + .05, DZ + .05, DZ + .09, glass); }
  L('z', [1.00, 0, DZ], [[0, 0], [0, .09], [.05, .09], [.07, .06], [.07, 0]], 14, dark);
  const ez = x => x > -1.43 ? DZ + (-.95 - x) / .48 * .15 : x > -2.15 ? 1.68 - (-1.43 - x) / .72 * .05 : 1.63;
  for (const sy of [-1, 1]) for (const [x0, x1] of [[-1.48, -1.75], [-1.80, -2.08]]) { const ya = sy > 0 ? .25 : -1.12, yb = sy > 0 ? 1.12 : -.25;
    M.box(x1, x0, ya, yb, ez(x0) - .01, ez(x0) + .02, dark); M.box(x1 + .02, x0 - .02, ya + .02, yb - .02, ez(x0) + .02, ez(x0) + .03, grille);
    for (let k = 0; k < 4; k++) { const xx = x1 + .05 + k * .055; M.box(xx, xx + .015, ya + .02, yb - .02, ez(x0) + .025, ez(x0) + .04, hull); } }
  for (const [xx, yy] of [[-1.62, 0], [-1.95, 0]]) L('z', [xx, yy, ez(xx)], [[0, 0], [0, .10], [.02, .10], [.02, .05], [.04, .05], [.04, 0]], 14, hull);
  M.box(-2.66, -2.17, -1.25, 1.25, 1.62, 1.64, dark); M.box(-2.64, -2.19, -1.22, 1.22, 1.64, 1.65, grille);
  for (let k = 0; k < 8; k++) { const xx = -2.62 + k * .057; M.box(xx, xx + .015, -1.22, 1.22, 1.645, 1.66, dark); }
  // rear plate: tow pintle, lights, jerrycans
  M.box(-2.70, -2.66, -.90, .90, .55, 1.50, dark);
  L('x', [-2.70, 0, .66], [[0, 0], [0, .07], [-.10, .07], [-.10, .035], [-.20, .035], [-.20, 0]], 12, dark);
  for (const sy of [-1, 1]) { L('x', [-2.66, sy * 1.05, 1.32], [[0, 0], [0, .05], [-.05, .05], [-.05, 0]], 10, M.mat([120, 40, 34], { shadow: false })); M.box(-2.80, -2.70, sy * .55 - .17, sy * .55 + .17, .90, 1.35, dark); }
  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- open-topped turret (wedge plan, walls leaning in), cast pill mantlet, 76 mm M1A1, .50 cal on the rear ring mount ----
  const TZ0 = DZ + .01, TZ1 = 2.22;
  const half = [[1.15, 0], [1.10, .58], [.85, .88], [.30, 1.09], [-.20, 1.12], [-1.70, .47], [-1.70, 0]], halfT = [[.98, 0], [.94, .52], [.72, .78], [.25, .98], [-.20, 1.00], [-1.66, .42], [-1.66, 0]];
  const full = h => h.slice(0, -1).map(([x, y]) => [x, -y]).concat(h.slice(1, -1).reverse()).filter((p, i, a) => i === 0 || Math.abs(p[0] - a[i - 1][0]) + Math.abs(p[1] - a[i - 1][1]) > 1e-6);
  const OB = v5Hull2(full(half).concat([[-1.70, -.47], [-1.70, .47]])), OT = v5Hull2(full(halfT).concat([[-1.66, -.42], [-1.66, .42]]));
  const n = 48, ringAt = (ol, s, d) => Array.from({ length: n }, (_, k) => { const a = k * 2 * Math.PI / n, r = v5Ray(ol, a) * s - d; return [r * Math.cos(a), r * Math.sin(a)]; });
  const cx = -.15, cent = ol => ol.map(([x, y]) => [x - cx, y]);
  const OBc = cent(OB), OTc = cent(OT), sh = A => A.map(([x, y]) => [x + cx, y]);
  v5LoftZ(M, sh(ringAt(OBc, 1, 0)), sh(ringAt(OTc, 1, 0)), TZ0, TZ1, hull, false);
  v5LoftZ(M, sh(ringAt(OTc, 1, .03)), sh(ringAt(OBc, 1, .04)), TZ1, TZ0 + .14, inner, false);
  { const A = sh(ringAt(OTc, 1, 0)), B = sh(ringAt(OTc, 1, .03)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.quad([A[i][0], A[i][1], TZ1], [A[j][0], A[j][1], TZ1], [B[j][0], B[j][1], TZ1], [B[i][0], B[i][1], TZ1], hull, [cx, 0, 0]); } }
  M.prismXY(sh(ringAt(OBc, 1, .05)), TZ0 + .12, TZ0 + .14, inner);                                                         // turret floor
  for (let k = 0; k < 10; k++) { const a = (k / 10 - .5) * 2.4, r = v5Ray(OTc, a); M.box(cx + r * Math.cos(a) - .012, cx + r * Math.cos(a) + .012, r * Math.sin(a) - .012, r * Math.sin(a) + .012, TZ1 - .06, TZ1 - .04, dark); }   // rivets
  // stowage on the turret flanks (front boxes, rear lattice racks), vision box
  for (const sy of [-1, 1]) {
    M.box(.55, .95, sy > 0 ? .78 : -1.08, sy > 0 ? 1.08 : -.78, 1.75, 1.96, hull);                                      // ammo boxes on the front flanks
    M.box(.57, .93, sy > 0 ? 1.075 : -1.085, sy > 0 ? 1.085 : -1.075, 1.80, 1.92, dark);
    v5Rod(M, [.20, sy * 1.14, 2.02], [-1.60, sy * .52, 2.02], .018, dark, 5); v5Rod(M, [.20, sy * 1.14, 1.84], [-1.60, sy * .52, 1.84], .018, dark, 5);   // bustle rails
    for (const x of [-.10, -.60, -1.10]) { const t = (.20 - x) / 1.80; v5Rod(M, [x, sy * (1.14 - .62 * t), 1.84], [x, sy * (1.14 - .62 * t), 2.02], .015, dark, 5); }
    M.box(-1.40, -.20, sy > 0 ? .62 : -1.0, sy > 0 ? 1.0 : -.62, 1.86, 2.00, canvas);
  }
  // mantlet (pill-shaped cast shield) and gun
  const GX = 1.02, GZ = 1.95, GY = -.03;
  { const a = .22, b = .24, hw = .50, pts = []; for (let k = 0; k <= 16; k++) { const t = -Math.PI / 2 + Math.PI * k / 16; pts.push([GX + a * Math.cos(t), GZ + b * Math.sin(t)]); } pts.push([GX - .10, GZ + b], [GX - .10, GZ - b]);
    extrudeXZ(M, pts, GY - hw, GY + hw, hull);
    L('y', [GX - .02, GY - hw, GZ], [[0, 0], [0, b], [.02, b], [.02, 0]], 18, hull); L('y', [GX - .02, GY + hw - .02, GZ], [[0, 0], [0, b], [.02, b], [.02, 0]], 18, hull); }
  L('x', [GX + .20, GY, GZ], [[0, 0], [0, .13], [.06, .12], [.12, .10], [.12, 0]], 18, hull);                           // gun boss
  L('x', [GX + .30, GY, GZ], [[0, 0], [0, .075], [1.20, .065], [2.79, .055], [2.79, 0]], 18, gun);                     // 76 mm M1A1
  L('x', [GX + 2.93, GY, GZ], [[0, 0], [0, .062], [.16, .062], [.16, 0]], 14, gun);                                     // muzzle thread protector
  M.box(GX + .18, GX + .22, GY + .27, GY + .35, GZ + .04, GZ + .10, glass);
  L('x', [GX + .16, GY + .25, GZ - .02], [[0, 0], [0, .03], [.06, .03], [.06, 0]], 8, dark);
  M.box(-.10, .70, GY - .16, GY + .16, TZ0 + .14, GZ - .05, gun); L('x', [-.30, GY, GZ], [[0, 0], [0, .14], [.40, .14], [.40, 0]], 16, gun);   // cradle + breech
  for (let k = 0; k < 6; k++) L('y', [-1.30 + k * .13, -.70, TZ0 + .40], [[0, 0], [0, .045], [.40, .045], [.40, 0]], 10, gun);                // ready rounds
  // .50 cal M2HB on the ring mount (rear right), pointing aft in travel
  { const rx = -.46, ry = .65, rz = 2.32, rr = .42;
    L('z', [rx, ry, rz], [[0, rr - .03], [0, rr], [.04, rr], [.04, rr - .03]], 32, dark);
    for (const a of [Math.PI * .25, Math.PI * .85, Math.PI * 1.45]) M.box(rx + rr * Math.cos(a) - .02, rx + rr * Math.cos(a) + .02, ry + rr * Math.sin(a) - .02, ry + rr * Math.sin(a) + .02, TZ1 - .05, rz, dark);
    const mx = rx - .40, my = ry - .05, mz = 2.53;
    M.box(mx - .04, mx + .04, my - .04, my + .04, rz, mz - .05, dark);
    M.box(mx - .05, mx + .45, my - .06, my + .06, mz - .07, mz + .06, gun); M.box(mx + .30, mx + .45, my - .06, my + .06, mz - .02, mz + .08, dark);
    L('x', [mx - .05, my, mz], [[0, 0], [0, .03], [-.40, .03], [-.40, .02], [-1.10, .018], [-1.14, .026], [-1.20, .026], [-1.20, 0]], 10, gun);
    M.box(mx + .05, mx + .20, my + .06, my + .20, mz - .14, mz + .0, dark); }
  M.box(-1.06, -.94, -.72, -.62, TZ1 - .10, TZ1 - .02, dark); L('z', [-1.00, -.67, TZ1 - .02], [[0, 0], [0, .04], [.06, .04], [.06, .025], [.12, .025], [.12, 0]], 10, dark);   // antenna base on the turret rim (right rear)
  M.grp = 0;
  // ---- running gear: front sprocket, 5 road wheels (torsion bars), 4 return rollers, rear idler; track ±1.22, .40 wide ----
  const S1 = [2.24, .62], S2 = [-2.13, .72], WX = [1.60, .85, .09, -.68, -1.43], WZ = .40, WR = .33, YT = 1.22;
  const out = [];
  v5Arc(out, S1, .33, Math.PI / 2, -2.0, 14);
  out.push([1.65, .02], [-1.50, .02]);
  v5Arc(out, S2, .33, -1.1, -Math.PI * 1.5, 12);
  out.push([-1.07, 1.08], [1.20, 1.08]);
  for (const sy of [-1, 1]) {
    const ya = sy * YT - .20, yb = sy * YT + .20, f = sy, yc = sy * YT;
    v5Track(M, out, ya, yb, .07, .12, trk, trkR);
    for (const x of WX) {
      L('y', [x, yc, WZ], [[-.19 * f, 0], [-.19 * f, WR * .80, wheel], [-.19 * f, WR * .85, tyre], [-.15 * f, WR, tyre], [-.04 * f, WR, tyre], [-.03 * f, WR * .85, wheel], [.03 * f, WR * .85, wheel], [.04 * f, WR, tyre], [.15 * f, WR, tyre], [.19 * f, WR * .85, tyre], [.19 * f, WR * .80, wheel], [.15 * f, WR * .45, wheel], [.15 * f, 0, wheel]], 24, tyre);
      L('y', [x, yc + .15 * f, WZ], [[0, 0], [0, .09], [.03 * f, .07], [.05 * f, .04], [.05 * f, 0]], 14, dark);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; L('y', [x + .16 * Math.cos(a), yc + .15 * f, WZ + .16 * Math.sin(a)], [[0, 0], [0, .014], [.012 * f, .014], [.012 * f, 0]], 5, dark); }
      extrudeXZ(M, [[x - .03, WZ + .05], [x + .05, WZ - .03], [x + .40, .62], [x + .33, .70]], sy > 0 ? HW - .01 : -HW - .08, sy > 0 ? HW + .08 : -HW + .01, dark);   // torsion-bar arm
      M.box(x + .30, x + .42, sy > 0 ? HW - .01 : -HW - .06, sy > 0 ? HW + .06 : -HW + .01, .58, .76, dark);
    }
    for (const x of [1.20, .45, -.30, -1.07]) { L('y', [x, sy * HW, .93], [[0, 0], [0, .04], [sy * .14, .04], [sy * .14, 0]], 8, dark); L('y', [x, yc, .93], [[-.13 * f, 0], [-.13 * f, .12, tyre], [.13 * f, .12, tyre], [.13 * f, .09, wheel], [.15 * f, .09, wheel], [.15 * f, 0, wheel]], 16, tyre); }
    L('y', [S1[0], yc, S1[1]], [[-.14 * f, 0], [-.14 * f, .26, wheel], [-.07 * f, .26, wheel], [-.07 * f, .20, dark], [.07 * f, .20, dark], [.07 * f, .26, wheel], [.14 * f, .26, wheel], [.14 * f, .11, wheel], [.16 * f, .10, wheel], [.16 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 13; k++) pnRadial(M, S1[0], S1[1], k * 2 * Math.PI / 13, .25, .34, .08, .04, yc - .12, yc + .12, wheel);
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; L('y', [S1[0] + .15 * Math.cos(a), yc + .15 * f, S1[1] + .15 * Math.sin(a)], [[0, 0], [0, .018], [.012 * f, .018], [.012 * f, 0]], 6, dark); }
    L('y', [S2[0], yc, S2[1]], [[-.17 * f, 0], [-.17 * f, .27, wheel], [-.04 * f, .27, tyre], [-.04 * f, .29, tyre], [.04 * f, .29, tyre], [.04 * f, .27, wheel], [.17 * f, .27, wheel], [.17 * f, .10, wheel], [.18 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; L('y', [S2[0] + .17 * Math.cos(a), yc + .17 * f, S2[1] + .17 * Math.sin(a)], [[0, 0], [0, .04], [.01 * f, .04], [.01 * f, 0]], 8, dark); }
    extrudeXZ(M, [[2.55, 1.05], [2.62, .80], [2.30, .52], [2.05, .90]], sy > 0 ? HW - .01 : -HW - .08, sy > 0 ? HW + .08 : -HW + .01, dark);   // final drive
    extrudeXZ(M, [[-1.85, .95], [-2.25, .85], [-2.20, .60], [-1.80, .75]], sy > 0 ? HW - .01 : -HW - .08, sy > 0 ? HW + .08 : -HW + .01, dark);   // idler arm
  }
  return M;
}

function v5FacePlate(M, Q, th, inside, m) {
  const u = [Q[1][0] - Q[0][0], Q[1][1] - Q[0][1], Q[1][2] - Q[0][2]], v = [Q[3][0] - Q[0][0], Q[3][1] - Q[0][1], Q[3][2] - Q[0][2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(t => t / l);
  if (n[0] * (Q[0][0] - inside[0]) + n[1] * (Q[0][1] - inside[1]) + n[2] * (Q[0][2] - inside[2]) < 0) n = n.map(t => -t);
  const W = (p, k) => [p[0] + n[0] * th * k, p[1] + n[1] * th * k, p[2] + n[2] * th * k];
  M.hex8([...Q.map(p => W(p, -.3)), ...Q.map(p => W(p, 1))], m);
}
function v5M5Chassis(M, P, G) {
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), steel = M.mat([60, 62, 58], { spec: .3, noise: .5 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = .72, SW = 1.10, FZ = G.FZ, DZ = G.DZ, EZ = G.EZ, XF = G.XF, XB = G.XB, ZB = G.ZB, XG = G.XG, ZG = G.ZG, XT = G.XT, XE0 = G.XE0;

  // ---- lower hull between the tracks ----
  extrudeXZ(M, [[XF, .42], [XF, G.ZN], [XB, ZB], [XG, ZG], [XT, DZ], [-1.86, DZ], [-1.86, .50], [-1.55, .38], [1.90, .38]], -HW, HW, hull);
  // ---- upper hull / sponsons (±1.10), chamfered front corners, engine deck rising to 1.83 ----
  const sec = (x, zt, w) => [x, [[-w, FZ], [-w, zt], [w, zt], [w, FZ]]];
  v5Loft(M, [sec(XG - .20, ZG + .08, .78), sec(XT, DZ, .92), sec(XT - .29, DZ, SW), sec(XE0, DZ, SW), sec(-.98, EZ, SW), sec(-1.84, EZ - .03, SW)], hull);
  for (const sy of [-1, 1]) M.hex8([[XB, sy * HW, ZB], [XB, sy * .78, ZB], [XG - .20, sy * .78, ZG - .01], [XG, sy * HW, ZG], [XB, sy * HW, ZB + .02], [XB, sy * .78, ZB + .02], [XG - .20, sy * .78, ZG + .08], [XG, sy * HW, ZG + .02]], hull);
  // ---- fenders: front fenders (rising to the sponson), side edges, rear fenders to the rear stowage ----
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? HW : -1.13, yb = sy > 0 ? 1.13 : -HW;
    M.hex8([[XB + .02, ya, ZB - .03], [G.XFF, ya, FZ], [G.XFF, yb, FZ], [XB + .02, yb, ZB - .03], [XB + .02, ya, ZB], [G.XFF, ya, FZ + .025], [G.XFF, yb, FZ + .025], [XB + .02, yb, ZB]], hull);
    M.box(XB, XF, ya, yb, ZB - .16, ZB, hull);                                                              // fender front lip
    M.box(-2.28, G.XFF, sy > 0 ? SW : -1.13, sy > 0 ? 1.13 : -SW, FZ - .06, FZ + .02, hull);                  // side edge strip
    M.box(-2.28, -1.84, ya, yb, FZ - .02, FZ, hull);
    M.hex8([[-2.28, ya, FZ], [-2.30, ya, 1.10], [-2.30, yb, 1.10], [-2.28, yb, FZ], [-2.25, ya, FZ], [-2.27, ya, 1.10], [-2.27, yb, 1.10], [-2.25, yb, FZ]], hull);
    for (const xx of [1.80, 1.10, .30, -.50, -1.30]) M.box(xx - .015, xx + .015, sy > 0 ? 1.13 : -1.145, sy > 0 ? 1.145 : -1.13, FZ - .06, FZ + .02, dark);
  }
  // ---- front: bolt rows, hood periscopes, headlights / siren with guards, tow shackles, hull hatches ----
  const gz = x => ZB + (XB - x) / (XB - XG) * (ZG - ZB);
  for (let k = 0; k < 9; k++) L('z', [XB - .05, -.80 + k * .20, gz(XB - .05)], [[0, 0], [0, .015], [.012, .015], [.012, 0]], 6, dark);
  const sg = x => ZG + (XG - x) / (XG - XT) * (DZ - ZG);                                                  // steep glacis height
  if (!G.glacisHatches) for (const yc of [-.43, .43]) { L('x', [1.58, yc, sg(1.58) - .02], [[0, 0], [0, .07], [.06, .07], [.06, 0]], 12, dark); M.box(1.55, 1.66, yc - .06, yc + .06, sg(1.60), sg(1.60) + .10, dark); M.box(1.655, 1.665, yc - .05, yc + .05, sg(1.60) + .03, sg(1.60) + .08, glass); }
  if (G.glacisHatches) for (const [y0, y1] of [[-.64, -.10], [.32, .70]]) {                                 // M8 HMC: driver's hatches moved onto the glacis, periscope domes on the hull roof
    const pa = [XG - .02, y0, sg(XG - .02)], pb = [XG - .26, y0, sg(XG - .26)]; v5FacePlate(M, [pa, [pa[0], y1, pa[2]], [pb[0], y1, pb[2]], pb], .03, [0, 0, 0], dark);
    v5FacePlate(M, [[XG - .05, y0 + .03, sg(XG - .05)], [XG - .05, y1 - .03, sg(XG - .05)], [XG - .23, y1 - .03, sg(XG - .23)], [XG - .23, y0 + .03, sg(XG - .23)]], .045, [0, 0, 0], hull);
    M.box(XG - .20, XG - .10, (y0 + y1) / 2 - .05, (y0 + y1) / 2 + .05, sg(XG - .10), sg(XG - .20) + .08, dark); }
  for (const [yc, big] of [[-.59, 0], [-.40, 1], [.51, 0], [.69, 0]]) {
    const r = big ? .085 : .055, hx = G.HX || XB - .19; L('z', [hx, yc, gz(hx)], [[0, 0], [0, .015], [.08, .015], [.08, 0]], 6, dark);
    L('x', [hx - .05, yc, gz(hx) + .14], [[0, 0], [0, r], [.04, r + .015], [.10, r + .015], [.12, r], [.12, 0]], 14, dark); L('x', [hx + .07, yc, gz(hx) + .14], [[0, 0], [0, r], [.006, r - .003], [.006, 0]], 14, big ? dark : glass);
    for (const dy of [-r - .03, r + .03]) v5Poly(M, [[hx - .07, yc + dy, gz(hx - .07)], [hx + .13, yc + dy, gz(hx + .13) + .03], [hx + .13, yc + dy, gz(hx) + .26], [hx - .05, yc + dy, gz(hx) + .28]], .008, dark); }
  for (const yc of [-.40, .47]) { M.box(XF, XF + .07, yc - .05, yc + .05, .50, .64, dark); L('y', [XF + .05, yc - .05, .57], [[0, 0], [0, .035], [.10, .035], [.10, 0]], 10, dark); }
  M.box(XF, XF + .02, -.62, .70, .80, .84, dark); M.box(XF, XF + .02, -.70, .78, .58, .62, dark);
  if (!G.glacisHatches) for (const yc of [-.45, .45]) { L('z', [1.15, yc, DZ], [[0, 0], [0, .20], [.03, .20], [.03, .17], [.045, .17], [.045, 0]], 22, hull); M.box(1.08, 1.22, yc - .06, yc + .06, DZ + .045, DZ + .10, dark); }   // driver / assistant hatches
  else for (const yc of [-.75, .75]) { L('z', [XT, yc, DZ], [[0, 0], [0, .15], [.05, .14], [.09, .10], [.10, .05], [.10, 0]], 18, hull); M.box(XT - .10, XT + .10, yc - .025, yc + .025, DZ + .09, DZ + .105, dark); }
  if (!G.glacisHatches) for (const sy of [-1, 1]) M.hex8([[1.02, sy * .85, DZ], [.92, sy * 1.00, DZ], [.85, sy * .95, DZ], [.95, sy * .80, DZ], [1.02, sy * .85, DZ + .05], [.92, sy * 1.00, DZ + .05], [.85, sy * .95, DZ + .05], [.95, sy * .80, DZ + .05]], dark);   // lifting eyes
  // ---- engine deck: grilles, hatches with handles, filler caps, side intake boxes; rear plate, stowage rack, lights, tools ----
  const ez = x => x > XE0 ? DZ : x > -.98 ? DZ + (XE0 - x) / (XE0 + .98) * (EZ - DZ) : EZ - (-.98 - x) / .86 * .03;
  M.box(-.91, -.74, -.71, .71, ez(-.82) - .02, ez(-.82) + .03, dark); M.box(-.89, -.76, -.69, .69, ez(-.82) + .03, ez(-.82) + .04, grille);
  M.box(-1.75, -1.58, -.71, .71, ez(-1.66), ez(-1.66) + .025, dark); M.box(-1.73, -1.60, -.69, .69, ez(-1.66) + .025, ez(-1.66) + .035, grille);
  for (const [x0, x1, m] of [[-.94, -1.56, hull]]) { M.box(x1, x0, -.65, .65, EZ - .01, EZ + .015, dark); M.box(x1 + .02, x0 - .02, -.63, .63, EZ + .015, EZ + .025, m); }
  for (const yy of [-.50, 0, .50]) M.box(-1.32, -1.26, yy - .05, yy + .05, EZ + .025, EZ + .05, dark);
  for (const yy of [-.40, .40]) L('z', [-1.50, yy, EZ + .02], [[0, 0], [0, .09], [.03, .09], [.03, .05], [.05, .05], [.05, 0]], 14, hull);
  for (const sy of [-1, 1]) { M.box(-1.78, -.57, sy > 0 ? .74 : -1.13, sy > 0 ? 1.13 : -.74, ez(-1.0), ez(-1.0) + .03, hull); for (const [xx] of [[-.70], [-1.65]]) M.box(xx - .03, xx + .03, sy * .93 - .03, sy * .93 + .03, ez(-1.0) + .03, ez(-1.0) + .06, dark); }
  M.box(-1.89, -1.84, -.95, .95, 1.10, 1.80, dark);
  for (const sy of [-1, 1]) { M.box(-2.26, -1.88, sy > 0 ? .80 : -1.08, sy > 0 ? 1.08 : -.80, FZ, 1.52, hull); L('z', [-2.08, sy * .94, 1.52], [[0, 0], [0, .09], [.04, .10], [.08, .08], [.08, 0]], 12, dark);   // rear lights / jerrycan holders
    L('x', [-2.26, sy * .94, 1.42], [[0, 0], [0, .035], [-.04, .035], [-.04, 0]], 10, M.mat([120, 40, 34], { shadow: false })); }
  M.box(-2.28, -1.88, -.70, .70, FZ, FZ + .03, dark); for (const xx of [-1.92, -2.24]) M.box(xx - .02, xx + .02, -.70, .70, FZ, 1.62, dark);   // rear stowage rack
  L('y', [-2.05, -.55, FZ + .12], [[0, 0], [0, .11], [.04, .12], [.42, .12], [.46, .11], [.46, 0]], 14, M.mat([112, 108, 80], { spec: .03 }));
  L('y', [-2.10, .20, FZ + .052], [[0, 0], [0, .025], [.55, .025], [.55, 0]], 6, M.mat([112, 84, 56], { spec: .03 }));
  L('x', [-1.86, 0, .55], [[0, 0], [0, .06], [-.10, .06], [-.10, .03], [-.18, .03], [-.18, 0]], 12, dark);
  // ---- running gear: front sprocket, 2 vertical-volute bogies × 2 road wheels, 3 return rollers, trailing idler ----
  const S1 = G.S1, S2 = G.S2, WX = G.WX, WZ = G.WZ, WR = .27, YT = .94, RX = G.RX, RZ = G.RZ;
  const out = [];
  v5Arc(out, S1, .36, Math.PI / 2, -2.0, 14);
  out.push([WX[0] + .02, .02], [WX[3] - .63, .02]);
  v5Arc(out, S2, .42, -1.2, -Math.PI * 1.5, 14);
  out.push([RX[2], RZ + .09], [RX[0], RZ + .12]);
  for (const sy of [-1, 1]) {
    const ya = sy * YT - .175, yb = sy * YT + .175, f = sy, yc = sy * YT;
    v5Track(M, out, ya, yb, .06, .10, trk, trkR);
    for (const x of WX) {
      L('y', [x, yc, WZ], [[-.15 * f, 0], [-.15 * f, WR * .82, wheel], [-.15 * f, WR * .86, tyre], [-.12 * f, WR, tyre], [-.03 * f, WR, tyre], [-.02 * f, WR * .86, wheel], [.02 * f, WR * .86, wheel], [.03 * f, WR, tyre], [.12 * f, WR, tyre], [.15 * f, WR * .86, tyre], [.15 * f, WR * .82, wheel], [.12 * f, WR * .45, wheel], [.12 * f, 0, wheel]], 22, tyre);
      for (let k = 0; k < 5; k++) { const a = k * 2 * Math.PI / 5 + .3; L('y', [x + .14 * Math.cos(a), yc + .12 * f, WZ + .14 * Math.sin(a)], [[0, 0], [0, .03], [.006 * f, .03], [.006 * f, 0]], 8, dark); }
      L('y', [x, yc + .12 * f, WZ], [[0, 0], [0, .05], [.025 * f, .04], [.025 * f, 0]], 10, dark);
    }
    for (const [a, b] of [[0, 1], [2, 3]]) { const xc = (WX[a] + WX[b]) / 2, yo = sy > 0 ? HW : -HW - .16;              // vertical-volute bogie: housing, spring, arms, track skid
      M.box(xc - .11, xc + .11, Math.min(yo, yo + .16), Math.max(yo, yo + .16), .48, 1.0, dark);
      L('z', [xc, sy * (HW + .17), .56], [[0, .03], [0, .08], [.30, .08], [.30, .03]], 14, steel);
      for (const x of [WX[a], WX[b]]) M.hex8([[xc, yc - .10 * f, .52], [x, yc - .10 * f, WZ + .03], [x, yc - .10 * f, WZ - .03], [xc, yc - .10 * f, .46], [xc, yc - .06 * f, .52], [x, yc - .06 * f, WZ + .03], [x, yc - .06 * f, WZ - .03], [xc, yc - .06 * f, .46]], dark);
      L('y', [xc, yc - .08 * f, .50], [[0, 0], [0, .06], [.04 * f, .06], [.04 * f, 0]], 10, dark); }
    for (const x of RX) { L('y', [x, sy * HW, RZ], [[0, 0], [0, .03], [sy * .16, .03], [sy * .16, 0]], 8, dark); L('y', [x, yc, RZ], [[-.09 * f, 0], [-.09 * f, .11, tyre], [.09 * f, .11, tyre], [.09 * f, .08, wheel], [.11 * f, .08, wheel], [.11 * f, 0, wheel]], 16, tyre); }
    // sprocket (8 spokes)
    L('y', [S1[0], yc, S1[1]], [[-.12 * f, 0], [-.12 * f, .25, wheel], [-.06 * f, .25, wheel], [-.06 * f, .20, dark], [.06 * f, .20, dark], [.06 * f, .25, wheel], [.12 * f, .25, wheel], [.12 * f, .21, wheel], [.03 * f, .19, dark], [.03 * f, .06, dark], [.10 * f, .06, wheel], [.10 * f, 0, wheel]], 22, wheel);
    for (let k = 0; k < 13; k++) pnRadial(M, S1[0], S1[1], k * 2 * Math.PI / 13, .245, .36, .08, .04, yc - .10, yc + .10, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 4 + .2, .06, .20, .035, .03, yc + .06 * f - .01, yc + .06 * f + .01, wheel);
    // trailing idler: rim + 8 spokes
    L('y', [S2[0], yc, S2[1]], [[-.11 * f, .31], [-.11 * f, .37, wheel], [.11 * f, .37, wheel], [.11 * f, .31, wheel], [-.11 * f, .31, wheel]], 30, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, S2[0], S2[1], k * Math.PI / 4 + .2, .07, .32, .05, .035, yc - .025, yc + .025, wheel);
    L('y', [S2[0], yc - .06 * f, S2[1]], [[0, 0], [0, .08], [.16 * f, .08], [.16 * f, 0]], 14, dark);
    extrudeXZ(M, [[S2[0] + .57, S2[1] + .20], [S2[0] - .04, S2[1] + .04], [S2[0] + .02, S2[1] - .06], [S2[0] + .62, S2[1] + .10]], sy > 0 ? HW - .01 : -HW - .07, sy > 0 ? HW + .07 : -HW + .01, dark);   // idler arm
    extrudeXZ(M, [[S1[0] + .29, S1[1] + .28], [S1[0] + .32, S1[1] - .02], [S1[0] - .06, S1[1] - .20], [S1[0] - .24, S1[1] + .14]], sy > 0 ? HW - .01 : -HW - .07, sy > 0 ? HW + .07 : -HW + .01, dark);   // final drive
  }
  return { hull, dark, gun, glass, steel, grille, L, HW, DZ };
}
function buildM8HMC(paint) {
  const P = paint, M = new Mesh();
  const K = v5M5Chassis(M, P, { FZ: 1.20, DZ: 1.61, EZ: 1.76, XF: 2.27, ZN: .98, XB: 2.21, ZB: 1.10, XG: 1.65, ZG: 1.21, XT: 1.06, XE0: -.65, XFF: .83, glacisHatches: true, HX: 1.85,
    S1: [1.90, .59], S2: [-1.64, .44], WX: [1.43, .71, .07, -.63], WZ: .29, RX: [.89, -.03, -.81], RZ: .87 });
  const { hull, dark, gun, glass, steel, L, DZ } = K, inner = M.mat([88, 94, 62], { spec: .03, noise: .8 }), canvas = M.mat([112, 108, 80], { spec: .03, noise: 1.2 });
  // ---- open-topped turret: rounded rectangle in plan (X .89 → -.85, ±.87), walls leaning in slightly ----
  const TZ0 = DZ + .02, TZ1 = 2.21, n = 48;
  const rr = (x0, x1, w, rf, rb, d) => { const pts = []; const arc = (cx, cy, r, a0, a1) => { for (let k = 0; k <= 6; k++) { const a = a0 + (a1 - a0) * k / 6; pts.push([cx + (r - d) * Math.cos(a), cy + (r - d) * Math.sin(a)]); } };
    arc(x0 - rf, -w + rf, rf, 0, -Math.PI / 2); arc(x1 + rb, -w + rb, rb, -Math.PI / 2, -Math.PI); arc(x1 + rb, w - rb, rb, Math.PI, Math.PI / 2); arc(x0 - rf, w - rf, rf, Math.PI / 2, 0); return v5Hull2(pts); };
  const cx = .02, ring = (ol, d) => Array.from({ length: n }, (_, k) => { const a = k * 2 * Math.PI / n, r = v5Ray(ol.map(([x, y]) => [x - cx, y]), a) - d; return [cx + r * Math.cos(a), r * Math.sin(a)]; });
  const OB = rr(.89, -.85, .87, .36, .46, 0), OT = rr(.85, -.82, .83, .34, .44, 0);
  v5LoftZ(M, ring(OB, 0), ring(OT, 0), TZ0, TZ1, hull, false);
  v5LoftZ(M, ring(OT, .025), ring(OB, .03), TZ1, TZ0 + .12, inner, false);
  { const A = ring(OT, 0), B = ring(OT, .025); for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.quad([A[i][0], A[i][1], TZ1], [A[j][0], A[j][1], TZ1], [B[j][0], B[j][1], TZ1], [B[i][0], B[i][1], TZ1], hull, [cx, 0, 0]); } }
  { const A = ring(OT, -.012), B = ring(OT, .01); for (let i = 0; i < n; i++) { const j = (i + 1) % n;                 // rolled top lip
    M.hex8([[A[i][0], A[i][1], TZ1 - .07], [A[j][0], A[j][1], TZ1 - .07], [B[j][0], B[j][1], TZ1 - .07], [B[i][0], B[i][1], TZ1 - .07], [A[i][0], A[i][1], TZ1 + .005], [A[j][0], A[j][1], TZ1 + .005], [B[j][0], B[j][1], TZ1 + .005], [B[i][0], B[i][1], TZ1 + .005]], hull); } }
  M.prismXY(ring(OB, .04), TZ0 + .10, TZ0 + .12, inner);
  L('z', [.02, 0, DZ - .01], [[0, 0], [0, .80], [.04, .80], [.04, 0]], 32, dark);
  for (const sy of [-1, 1]) { for (let k = 0; k < 5; k++) L('x', [-.65 + k * .22, sy * .66, TZ0 + .465], [[0, 0], [0, .045], [.18, .045], [.18, 0]], 10, gun); M.box(-.70, .40, sy > 0 ? .55 : -.78, sy > 0 ? .78 : -.55, TZ0 + .12, TZ0 + .42, dark); }   // ammunition racks
  M.box(-.62, -.30, -.25, .10, TZ0 + .12, TZ0 + .55, canvas);
  // ---- 75 mm howitzer: horseshoe mantlet, cradle, barrel with muzzle ring; breech inside ----
  extrudeXZ(M, [[.69, 1.65], [1.06, 1.62], [1.22, 1.82], [1.27, 2.00], [1.21, 2.20], [1.06, 2.31], [.69, 2.30]], -.30, .30, hull);
  for (const sy of [-1, 1]) extrudeXZ(M, [[.80, 1.70], [1.10, 1.70], [1.20, 1.90], [1.12, 2.18], [.80, 2.22]], sy > 0 ? .30 : -.34, sy > 0 ? .34 : -.30, hull);   // side cheeks of the shield
  const GZ = 1.95;
  L('x', [1.20, 0, GZ], [[0, 0], [0, .11], [.06, .10], [.06, .09], [.46, .085], [.46, .10], [.59, .10], [.59, 0]], 18, gun);
  L('x', [1.10, 0, GZ - .16], [[0, 0], [0, .05], [.22, .05], [.22, 0]], 12, gun);
  M.box(-.05, .70, -.14, .14, GZ - .14, GZ + .12, gun); L('x', [-.25, 0, GZ], [[0, 0], [0, .13], [.25, .13], [.25, 0]], 14, gun);   // cradle + breech
  M.box(.40, .60, .32, .40, GZ + .10, GZ + .22, dark); M.box(.44, .56, .13, .33, GZ + .10, GZ + .14, dark); M.box(.59, .61, .33, .39, GZ + .13, GZ + .19, glass);                      // sight
  // ---- .50 cal M2HB on the rear ring mount, trained forward ----
  { const rx = -.38, ry = -.09, rz = TZ1 + .03, r = .37;
    L('z', [rx, ry, rz - .03], [[0, r - .03], [0, r], [.04, r], [.04, r - .03]], 32, dark);
    v5Rod(M, [rx - r + .02, ry, rz], [rx + r - .02, ry, rz], .03, dark, 4); v5Rod(M, [rx, ry - r + .02, rz], [rx, ry + r - .02, rz], .025, dark, 4);   // carriage beams across the ring
    v5Rod(M, [rx, ry - r, rz - .01], [rx, -.80, TZ1 - .01], .03, dark, 4); v5Rod(M, [rx - r, ry, rz - .01], [-.81, ry, TZ1 - .01], .03, dark, 4);   // brackets to the right and rear walls
    v5Rod(M, [rx - r * .7, ry - r * .7, rz - .01], [-.74, -.62, TZ1 - .01], .03, dark, 4);
    v5Rod(M, [rx + r * .7, ry + r * .7, rz - .02], [rx + r * .7, ry + r * .7, TZ0 + .12], .035, dark, 6);           // support post down to the turret floor
    const px = -.10, pz = 2.46;
    M.box(px - .03, px + .03, ry - .03, ry + .03, rz, pz - .05, dark);
    M.box(px - .48, px + .20, ry - .06, ry + .06, pz - .07, pz + .06, gun); M.box(px - .52, px - .44, ry - .05, ry + .05, pz - .04, pz + .04, dark);
    L('x', [px + .20, ry, pz], [[0, 0], [0, .03], [.30, .03], [.30, .02], [.92, .018], [.94, .026], [.98, .026], [.98, 0]], 10, gun);
    M.box(px - .20, px - .05, ry + .06, ry + .20, pz - .14, pz + .0, dark); }
  L('z', [-.80, -.52, TZ1 - .10], [[0, 0], [0, .04], [.05, .04], [.05, .025], [.10, .025], [.10, 0]], 10, dark);              // antenna base
  return M;
}

function v5Hex(zb, bb, zw, w, zr, r) { return [[-bb, zb], [-w, zw], [-r, zr], [r, zr], [w, zw], [bb, zb]]; }
function buildM8Grey(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 }), grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 });
  const black = M.mat([22, 24, 26], { shadow: false, noise: 0 }), inner = M.mat([84, 90, 70], { spec: .03, noise: .8 }), canvas = M.mat([118, 112, 92], { spec: .03, noise: 1.2 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const DZ = 1.48;

  // ---- hull core: hexagonal stations [zb, bb, zw, w, zr, r] ----
  const T = [
    [2.50, [.965, .84, .98, .86, .995, .84]],
    [2.05, [.64, .82, 1.12, 1.0, 1.22, .84]],
    [1.54, [.60, .85, 1.25, 1.03, 1.62, .76]],
    [1.02, [.60, .85, 1.25, 1.03, 1.62, .76]],
    [1.015, [.60, .85, 1.25, 1.03, DZ, .80]],
    [-2.13, [.66, .85, 1.25, 1.03, DZ, .80]],
    [-2.23, [.70, .80, 1.22, .95, 1.42, .74]]];
  v5Loft(M, T.map(([x, p]) => [x, v5Hex(...p)]), hull);
  for (const sy of [-1, 1]) for (let s = 1; s + 1 < T.length; s++) {           // waist seam
    const a = T[s], b = T[s + 1]; if (a[0] - b[0] < .01) continue;
    M.hex8([[a[0], sy * (a[1][3] - .004), a[1][2] - .012], [b[0], sy * (b[1][3] - .004), b[1][2] - .012], [b[0], sy * (b[1][3] + .014), b[1][2] - .012], [a[0], sy * (a[1][3] + .014), a[1][2] - .012],
            [a[0], sy * (a[1][3] - .004), a[1][2] + .012], [b[0], sy * (b[1][3] - .004), b[1][2] + .012], [b[0], sy * (b[1][3] + .014), b[1][2] + .012], [a[0], sy * (a[1][3] + .014), a[1][2] + .012]], dark);
  }
  // ---- front fenders (flared, sloping top), splash plates behind them ; rear fenders with outer skirt and front splash plate ----
  for (const sy of [-1, 1]) {
    const S = (y0, z0, y1, z1, zb) => [[sy * y0, z0], [sy * y1, z1], [sy * y1, zb], [sy * y0, zb]];
    v5Loft(M, [[2.36, S(.84, 1.06, .98, .99, .93)], [2.17, S(.96, 1.21, 1.24, 1.00, .94)], [1.30, S(1.0, 1.25, 1.24, 1.00, .94)], [1.18, S(1.02, 1.25, 1.20, 1.04, .98)]], hull);
    M.box(1.30, 2.17, sy > 0 ? 1.22 : -1.245, sy > 0 ? 1.245 : -1.22, .94, 1.00, hull);
    v5Slab(M, [[1.21, sy * .92, 1.24], [1.21, sy * 1.18, 1.04], [1.01, sy * 1.18, .62], [1.01, sy * .92, .62]], [-.02, 0, 0], hull);
    M.box(-2.15, .10, sy > 0 ? 1.0 : -1.20, sy > 0 ? 1.20 : -1.0, 1.205, 1.235, hull);                                    // rear fender top
    M.box(-2.15, .10, sy > 0 ? 1.18 : -1.20, sy > 0 ? 1.20 : -1.18, 1.06, 1.235, hull);                                  // outer skirt
    v5Slab(M, [[.10, sy * .92, 1.24], [.10, sy * 1.19, 1.24], [.13, sy * 1.19, .62], [.13, sy * .92, .62]], [.02, 0, 0], hull);
    L('x', [-2.12, sy * 1.205, 1.10], [[0, 0], [0, .012], [2.18, .012], [2.18, 0]], 6, dark);                            // stowage rail
    for (const xx of [-.20, -.80, -1.40, -2.00]) M.box(xx - .05, xx + .05, sy > 0 ? 1.20 : -1.215, sy > 0 ? 1.215 : -1.20, 1.15, 1.21, dark);
    M.hex8([[-2.15, sy * 1.0, 1.205], [-2.15, sy * 1.20, 1.205], [-2.26, sy * .62, 1.205], [-2.26, sy * .62, 1.205],
            [-2.15, sy * 1.0, 1.235], [-2.15, sy * 1.20, 1.235], [-2.26, sy * .62, 1.235], [-2.26, sy * .62, 1.235]], hull);
    // anti-tank mine rack on the middle hull side (three M1 mines)
    const ym = .95; M.box(.32, .98, sy > 0 ? ym : -ym - .03, sy > 0 ? ym + .03 : -ym, .75, .97, dark);
    for (const xx of [.43, .65, .87]) L('y', [xx, sy * (ym + .03), .86], [[0, 0], [0, .10], [.07 * sy, .10], [.07 * sy, 0]], 14, dark);
    // headlights with brush guards on the glacis, tow shackles on the nose
    const hx = 2.24, hy = sy * .52, hz = 1.08 + (2.50 - hx) / .45 * .24;
    L('x', [hx - .06, hy, hz + .07], [[0, 0], [0, .06], [.04, .075], [.10, .075], [.12, .06], [.12, 0]], 14, dark);
    L('x', [hx + .06, hy, hz + .07], [[0, 0], [0, .062], [.006, .06], [.006, 0]], 14, glass);
    v5Poly(M, [[hx - .10, hy - .10, hz - .02], [hx + .12, hy - .10, hz + .05], [hx + .12, hy - .10, hz + .20], [hx - .06, hy - .10, hz + .22]], .01, dark);
    v5Poly(M, [[hx - .10, hy + .10, hz - .02], [hx + .12, hy + .10, hz + .05], [hx + .12, hy + .10, hz + .20], [hx - .06, hy + .10, hz + .22]], .01, dark);
    L('x', [2.42, sy * .55, .80], [[0, 0], [0, .05], [.12, .05], [.12, 0]], 10, dark); L('y', [2.52, sy * .55 - .04, .80], [[0, 0], [0, .035], [.08, .035], [.08, 0]], 10, dark);
  }
  // ---- driver's compartment: two hatches with periscopes, visor flaps on the front plate ----
  for (const yc of [-.45, .45]) {
    M.box(1.20, 1.60, yc - .17, yc + .17, 1.62, 1.645, dark); M.box(1.23, 1.57, yc - .14, yc + .14, 1.645, 1.66, hull);
    M.box(1.47, 1.55, yc - .06, yc + .06, 1.66, 1.71, dark); M.box(1.545, 1.552, yc - .05, yc + .05, 1.67, 1.70, glass);
  }
  { const gx = z => 2.05 - (z - 1.22) / .40 * .51;                                                                       // glacis X at height z
    for (const yc of [-.38, .38]) M.hex8([[gx(1.36) + .005, yc - .26, 1.36], [gx(1.36) + .005, yc + .26, 1.36], [gx(1.55) + .005, yc + .22, 1.55], [gx(1.55) + .005, yc - .22, 1.55],
                                           [gx(1.36) + .04, yc - .26, 1.36], [gx(1.36) + .04, yc + .26, 1.36], [gx(1.55) + .04, yc + .22, 1.55], [gx(1.55) + .04, yc - .22, 1.55]], dark);
    for (const yc of [-.38, .38]) M.hex8([[gx(1.44) + .035, yc - .14, 1.44], [gx(1.44) + .035, yc + .14, 1.44], [gx(1.47) + .035, yc + .14, 1.47], [gx(1.47) + .035, yc - .14, 1.47],
                                           [gx(1.44) + .05, yc - .14, 1.44], [gx(1.44) + .05, yc + .14, 1.44], [gx(1.47) + .05, yc + .14, 1.47], [gx(1.47) + .05, yc - .14, 1.47]], black); }
  // ---- engine deck: two access hatches, cross bar, louvres ; rear plate grille, lights, tow pintle ----
  for (const sy of [-1, 1]) { M.box(-1.85, -1.05, sy > 0 ? .10 : -.56, sy > 0 ? .56 : -.10, DZ, DZ + .02, dark); M.box(-1.80, -1.10, sy > 0 ? .14 : -.52, sy > 0 ? .52 : -.14, DZ + .02, DZ + .035, hull);
    for (const xx of [-1.20, -1.70]) M.box(xx - .03, xx + .03, sy * .50 - .03, sy * .50 + .03, DZ + .035, DZ + .06, dark); }
  M.box(-.88, -.68, -.62, .62, DZ, DZ + .05, hull); M.box(-.86, -.70, -.58, .58, DZ + .05, DZ + .06, dark);
  M.box(-2.05, -1.92, -.70, .70, DZ, DZ + .02, grille);
  { const rx = z => -2.23 - (1.42 - z) * 0, onR = (y0, y1, z0, z1, th, m) => M.box(-2.23 - th, -2.225, y0, y1, z0, z1, m);
    onR(-.56, .56, .84, 1.30, .02, dark); onR(-.53, .53, .87, 1.27, .03, grille); for (let k = 0; k < 9; k++) onR(-.53, .53, .89 + k * .042, .90 + k * .042, .035, dark); }
  for (const sy of [-1, 1]) { L('x', [-2.23, sy * .78, 1.30], [[0, 0], [0, .04], [-.05, .04], [-.05, 0]], 10, M.mat([120, 40, 34], { shadow: false })); M.box(-2.30, -2.22, sy * .62 - .04, sy * .62 + .04, .72, .80, dark); }
  L('x', [-2.23, 0, .74], [[0, 0], [0, .05], [-.12, .05], [-.12, .03], [-.22, .03], [-.22, 0]], 12, dark);
  M.box(-1.55, -.95, .62, .80, DZ, DZ + .14, canvas);                                                                      // bedroll on the left rear deck
  L('z', [-.86, -.92, DZ], [[0, 0], [0, .05], [.08, .05], [.08, .03], [.16, .03], [.16, 0]], 10, dark);                     // antenna base
  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- open-topped turret (conical), 37 mm M6 + coax, gun shield, .50 cal on the ring mount ----
  const TX = .11;
  L('z', [TX, 0, DZ - .02], [[0, 0], [0, .76], [.02, .76], [.02, .74], [.55, .66], [.55, .62], [.12, .69], [.12, 0]], 36, hull);
  M.prismXY(Array.from({ length: 24 }, (_, k) => [TX + .69 * Math.cos(k * Math.PI / 12), .69 * Math.sin(k * Math.PI / 12)]), DZ + .10, DZ + .11, inner);
  for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10, r = .705; M.box(TX + r * Math.cos(a) - .012, TX + r * Math.cos(a) + .012, r * Math.sin(a) - .012, r * Math.sin(a) + .012, DZ + .16, DZ + .18, dark); }
  for (const a of [Math.PI * .5, Math.PI * 1.5]) { const r = .70; M.rectZ(TX + r * Math.cos(a), r * Math.sin(a), a + Math.PI / 2, .16, .03, 1.86, 1.88, dark); }   // grab handles
  M.box(.30, .58, .05, .45, DZ + .11, DZ + .40, dark);                                                                     // ammunition rack inside
  M.box(-.40, -.10, -.45, -.05, DZ + .11, DZ + .38, dark);
  // gun shield / mantlet, 37 mm M6 and coaxial .30 cal
  M.box(.80, .98, -.22, .22, 1.58, 1.98, hull); L('x', [.98, 0, 1.79], [[0, 0], [0, .13], [.05, .11], [.05, 0]], 18, hull);
  L('x', [1.03, 0, 1.79], [[0, 0], [0, .055], [.38, .055], [.40, .04], [.40, 0]], 14, gun);
  L('x', [1.43, 0, 1.79], [[0, 0], [0, .036], [.87, .032], [.87, 0]], 12, gun);
  L('x', [1.03, -.13, 1.79], [[0, 0], [0, .016], [.30, .012], [.30, 0]], 8, gun);
  // ring mount on three posts with the .50 cal M2
  L('z', [TX - .05, 0, 2.20], [[0, .60], [0, .63], [.04, .63], [.04, .60]], 36, dark);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; M.box(TX - .05 + .615 * Math.cos(a) - .02, TX - .05 + .615 * Math.cos(a) + .02, .615 * Math.sin(a) - .02, .615 * Math.sin(a) + .02, 2.0, 2.21, dark); }
  { const mx = .52, my = -.10, mz = 2.50; M.box(mx - .02, mx + .02, my - .02, my + .02, 2.22, mz - .05, dark);
    M.box(mx - .30, mx + .10, my - .05, my + .05, mz - .06, mz + .05, gun); L('x', [mx + .10, my, mz], [[0, 0], [0, .03], [.40, .03], [.40, .02], [1.10, .018], [1.10, 0]], 10, gun);
    M.box(mx - .12, mx - .02, my + .05, my + .17, mz - .10, mz + .02, dark); }
  M.grp = 0;
  // ---- wheels: 6 × 9.00-20 combat tyres, axles, differentials ----
  for (const x of [1.69, -.38, -1.61]) {
    for (const sy of [-1, 1]) v5Tyre(M, x, sy * 1.015, .53, .53, .30, sy, tyre, wheel, dark, 26);
    L('y', [x, -.86, .53], [[0, 0], [0, .055], [1.72, .055], [1.72, 0]], 10, dark);
    L('y', [x, -.18, .53], [[0, 0], [0, .12], [.36, .12], [.36, 0]], 14, dark);
  }
  for (const sy of [-1, 1]) M.box(-1.80, -.18, sy * .75 - .05, sy * .75 + .05, .60, .70, dark);                         // rear bogie leaf springs
  return M;
}

function buildM7(paint, o = {}) {
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m), trv = false;
  const HW = 1.26, RZ = 2.10, BZ = 1.12;
  // ---- lower hull between the tracks; three-piece bolted transmission housing ----
  extrudeXZ(M, [[2.05, 1.16], [2.05, .60], [1.80, .46], [-2.45, .46], [-2.70, .62], [-2.70, 1.14]], -.88, .88, K.hull);
  const nose = [[2.05, 1.17], [2.50, 1.20], [2.68, 1.12], [2.79, .94], [2.80, .74], [2.70, .58], [2.45, .48], [2.05, .48]];
  for (const [y0, y1] of [[-.90, -.34], [-.32, .28], [.30, .90]]) extrudeXZ(M, nose, y0, y1, K.hull);
  for (const yy of [-.33, .29]) for (let k = 0; k < nose.length - 2; k++) v5Rod(M, [nose[k][0] + .02, yy, nose[k][1] + .02], [nose[k + 1][0] + .02, yy, nose[k + 1][1] + .02], .03, K.hull, 5);   // bolted flanges
  for (const sy of [-1, 1]) { M.box(2.70, 2.86, sy * .62 - .05, sy * .62 + .05, .66, .80, K.dark); L('y', [2.80, sy * .62 - .07, .73], [[0, 0], [0, .05], [.14, .05], [.14, 0]], 10, K.dark); }   // tow eyes
  // ---- fighting compartment: front plate, walls, floor; engine compartment; angled rear plate ----
  const fx = z => 2.21 - (z - 1.20) / .80 * .83;
  v5LoftZ(M, [[2.21, -.88], [2.21, .88], [1.80, HW], [-.92, HW], [-.92, -HW], [1.80, -HW]], [[1.45, -.95], [1.45, .95], [1.45, HW], [-.92, HW], [-.92, -HW], [1.45, -HW]], BZ, 1.20, K.hull, false);
  v5Slab(M, [[2.21, -HW + .02, 1.20], [2.21, HW - .02, 1.20], [1.38, HW - .02, 2.00], [1.38, -HW + .02, 2.00]], [-.03, 0, 0], K.hull);
  for (const sy of [-1, 1]) {
    v5Slab(M, [[2.21, sy * HW, 1.20], [1.38, sy * HW, 2.00], [1.38, sy * HW, BZ], [1.80, sy * HW, BZ]], [0, -sy * .03, 0], K.hull);
    M.box(-.92, 1.40, sy > 0 ? HW - .03 : -HW, sy > 0 ? HW : -HW + .03, BZ, 1.81, K.hull);
    for (let k = 0; k < 12; k++) { const x = 1.30 - k * .20; for (const z of [BZ + .05, 1.76]) M.box(x - .012, x + .012, sy * HW - .01, sy * HW + .01, z - .012, z + .012, K.dark); }
    M.box(-.30, .80, sy > 0 ? HW : -HW - .02, sy > 0 ? HW + .02 : -HW, 1.50, 1.53, K.dark);                             // grab rails
  }
  M.box(-.92, 1.45, -HW, HW, BZ - .03, BZ, K.inner);
  M.box(-.95, -.89, -HW, HW, BZ, 1.81, K.hull);                                                                       // bulkhead
  extrudeXZ(M, [[-.92, 1.60], [-.92, BZ], [-2.62, BZ], [-2.62, 1.05], [-2.35, 1.60]], -HW, HW, K.hull);               // engine compartment
  v5Slab(M, [[-2.35, -HW + .02, 1.62], [-2.35, HW - .02, 1.62], [-2.62, HW - .02, 1.05], [-2.62, -HW + .02, 1.05]], [.03, 0, 0], K.hull);
  for (let q = 0; q < 6; q++) { const x = -1.05 - q * .05; M.box(x - .03, x, -.42, .42, 1.60, 1.63, K.grille); }
  v5Slab(M, Array.from({ length: 24 }, (_, k) => { const a = k * Math.PI / 12; return [-1.95 + .55 * Math.cos(a), .02 + .42 * Math.sin(a), 1.605]; }), [0, 0, .02], K.hull);   // engine access plate
  for (const sy of [-1, 1]) { M.box(-2.72, -1.00, sy > 0 ? .96 : -HW + .02, sy > 0 ? HW - .02 : -.96, 1.60, 1.88, K.dark); M.box(-2.70, -1.02, sy > 0 ? .98 : -HW + .04, sy > 0 ? HW - .04 : -.98, 1.88, 1.90, K.hull); }
  for (const sy of [-1, 1]) { L('x', [-2.62, sy * 1.05, 1.30], [[0, 0], [0, .045], [-.04, .045], [-.04, 0]], 10, K.lamp); L('x', [-2.60, sy * .45, .72], [[0, 0], [0, .08], [-.18, .08], [-.18, 0]], 12, K.dark); }
  // ---- ammunition bins along both walls (tops above the walls), round ends on top ----
  for (const sy of [-1, 1]) { M.box(-.95, .40, sy > 0 ? .98 : -HW + .03, sy > 0 ? HW - .03 : -.98, BZ, 2.03, K.hull);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) L('z', [-.88 + i * .15, sy * (1.06 + j * .12), 2.03], [[0, 0], [0, .055], [.01, .055], [.01, 0]], 8, K.black); }
  // ---- pulpit ring mount (right front) with the .50 M2HB ----
  L('z', [.78, -.83, BZ], [[0, 0], [0, .53], [1.25, .53], [1.25, .50], [.30, .50], [.30, 0]], 30, K.hull);
  L('z', [.78, -.83, 2.37], [[0, .48], [0, .56], [.04, .56], [.04, .48], [0, .48]], 30, K.dark);
  { const gx = .30, gy = -.83, gz = 2.62; M.box(gx - .05, gx + .05, gy - .05, gy + .05, 2.37, gz - .07, K.dark);
    M.box(gx - .30, gx + .32, gy - .06, gy + .06, gz - .07, gz + .08, K.gun); L('x', [gx + .32, gy, gz], [[0, 0], [0, .045], [.24, .045], [.26, .022], [.95, .02], [.98, .03], [1.02, .03], [1.02, 0]], 10, K.gun);
    for (const s of [-1, 1]) v5Rod(M, [gx - .30, gy + s * .06, gz - .02], [gx - .36, gy + s * .06, gz + .05], .014, K.dark, 5); M.box(gx - .10, gx + .10, gy + .06, gy + .18, gz - .12, gz + .02, K.gun); }
  // ---- 105 mm howitzer: mantlet on the front plate, tube, recoil cylinders above, travel lock, breech in the compartment ----
  { const gy = -.21, gz = 1.83;
    M.hex8([[2.24, gy - .30, 1.22], [2.24, gy + .30, 1.22], [1.62, gy + .30, 1.70], [1.62, gy - .30, 1.70], [2.36, gy - .30, 1.40], [2.36, gy + .30, 1.40], [1.70, gy + .30, 1.86], [1.70, gy - .30, 1.86]], K.hull);   // lower mantlet / travel lock
    M.box(1.57, 2.21, gy - .22, gy + .22, 1.62, 2.04, K.hull);
    L('x', [2.21, gy, gz], [[0, 0], [0, .085], [.20, .082], [.21, .090], [.29, .090], [.30, .076], [.60, .070], [.62, .078], [.65, .078], [.65, 0]], 16, K.gun);   // v117: tube + bearing ring
    L('x', [1.57, gy, gz + .175], [[0, 0], [0, .082], [.80, .082], [.81, .096], [.93, .096], [.95, .062], [.99, .062], [.99, 0]], 16, K.gun);   // ONE recuperator above (to X 2.56)
    M.box(2.28, 2.38, gy - .10, gy + .10, gz - .09, gz + .27, K.hull);                                                // clamp: tube + recuperator
    M.box(1.57, 2.48, gy - .12, gy + .12, gz - .25, gz - .07, K.hull); M.box(2.42, 2.50, gy - .125, gy + .125, gz - .26, gz - .06, K.dark);   // sleigh under the tube
    M.box(.55, 1.57, gy - .17, gy + .17, 1.55, 2.0, K.gun); M.box(.40, .70, gy - .14, gy + .14, 1.62, 1.92, K.dark);
    L('y', [.95, gy + .30, 1.55], [[0, 0], [0, .12], [.02, .12], [.02, 0]], 14, K.dark); }
  // ---- driver's hood (left front), headlights ----
  M.box(1.55, 1.95, .35, .85, 1.85, 2.02, K.hull); M.box(1.94, 1.952, .45, .75, 1.92, 1.96, K.black);
  for (const sy of [-1, 1]) { L('x', [2.30, sy * .70, 1.30], [[0, 0], [0, .06], [.04, .07], [.10, .07], [.12, .05], [.12, 0]], 12, K.dark); L('x', [2.42, sy * .70, 1.30], [[0, 0], [0, .055], [.005, .05], [.005, 0]], 12, K.glass); }
  // ---- VVSS running gear ----
  for (const sy of [-1, 1]) {
    const yc = sy * 1.05, f = sy;
    v5Track(M, v112Belt({ c: [2.48, .68], r: .33 }, { c: [-2.39, .70], r: .32 }, 1.99, -1.79, 1.06), yc - .21, yc + .21, .045, .15, K.trk, K.trkR);
    for (const bx of [1.55, .10, -1.35]) {
      for (const dx of [-.44, .44]) { L('y', [bx + dx, yc, .27], [[-.11 * f, 0], [-.11 * f, .254, K.tyre], [-.04 * f, .254, K.tyre], [-.04 * f, .20, K.dark], [.04 * f, .20, K.dark], [.04 * f, .254, K.tyre], [.11 * f, .254, K.tyre], [.11 * f, .18, K.wheel], [.13 * f, .16, K.wheel], [.13 * f, 0, K.wheel]], 18, K.tyre);
        for (let k = 0; k < 6; k++) pnRadial(M, bx + dx, .27, k * Math.PI / 3 + .4, .04, .17, .04, .025, yc + .10 * f, yc + .13 * f, K.wheel); }
      M.box(bx - .20, bx + .20, sy > 0 ? .86 : -1.24, sy > 0 ? 1.24 : -.86, .30, .90, K.dark);                           // bracket + volute springs
      for (const dx of [-.10, .10]) L('z', [bx + dx, yc + .21 * f, .32], [[0, 0], [0, .07], [.34, .06], [.34, 0]], 10, K.steel);
      for (const dx of [-.44, .44]) v5Rod(M, [bx, yc + .14 * f, .44], [bx + dx, yc + .14 * f, .27], .05, K.dark, 6);
      L('y', [bx - .08, yc, .96], [[-.06 * f, 0], [-.06 * f, .085, K.tyre], [.06 * f, .085, K.tyre], [.06 * f, 0]], 12, K.tyre);   // return roller on the bracket
    }
    v112Sprocket(M, 2.48, yc, .68, .31, f, K);
    L('y', [-2.39, yc, .70], [[-.13 * f, 0], [-.13 * f, .30, K.wheel], [.13 * f, .30, K.wheel], [.13 * f, .12, K.dark], [.16 * f, .10, K.dark], [.16 * f, 0, K.dark]], 22, K.wheel);
    for (let k = 0; k < 6; k++) pnRadial(M, -2.39, .70, k * Math.PI / 3, .10, .27, .05, .04, yc + .12 * f, yc + .15 * f, K.dark);
  }
  return M;
}

/** The ported builders by `builder` id (data/art/models.json), as v214 keyed them. */
export const VEHICLES = {
  m24: buildM24, m31: buildM31, jeep: buildJeep, m29: buildM29, m3ht: P => buildM3HT(P, 'm3'), m16: P => buildM3HT(P, 'm16'), m3gmc: P => buildM3HT(P, 'gmc'),
  m3amb: buildM3Amb, m18: buildM18, m8hmc: buildM8HMC, m8grey: buildM8Grey, m7: buildM7,
};
