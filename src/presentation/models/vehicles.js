// Vehicles (D7-3, docs/vehicle-model-plan.md Phase 1): v214's vehicle meshes, ported unchanged from
// legacy/js/0340…0410_17e_models-* (each drawn there over the line drawings and photos named above its builder; the
// vertices equal v214's), without the riders v214 baked in (jeep, M29, M7, Wanze, Kettenkrad): crews are models.json `riders`,
// baked in by sprites.js.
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
  const col = ang.map(a => {                                                                                           // the wall's top: where it meets the cut plane (bisection; the rounded top edge defeats a fixed-point solve)
    const g = z => z - Zp(cx + R(z) * Math.cos(a)); let lo = z0 + .01, hi = zT;
    if (g(lo) >= 0) return { a, zt: lo }; if (g(hi) <= 0) return { a, zt: hi };
    for (let it = 0; it < 40; it++) { const mid = (lo + hi) / 2; if (g(mid) < 0) lo = mid; else hi = mid; } return { a, zt: (lo + hi) / 2 }; });
  const T = [0, .45, .7, .84, .92, .96, .985, 1];
  const P = col.map(({ a, zt }) => T.map(t => { const z = z0 + (zt - z0) * t, r = R(z); return [cx + r * Math.cos(a), cy + r * Math.sin(a), z]; }));
  const Nr = col.map(({ a, zt }) => T.map(t => { const z = z0 + (zt - z0) * t, dz = .02, dr = (R(z + dz) - R(z - dz)) / (2 * dz); return nrm([Math.cos(a), Math.sin(a), -dr]); }));
  for (let i = 0; i < col.length; i++) { const j = (i + 1) % col.length; for (let k = 0; k + 1 < T.length; k++) { M.tri(P[i][k], P[j][k], P[j][k + 1], Nr[i][k], Nr[j][k], Nr[j][k + 1], m); M.tri(P[i][k], P[j][k + 1], P[i][k + 1], Nr[i][k], Nr[j][k + 1], Nr[i][k + 1], m); } }
  const top = i => P[i][T.length - 1], flat = [], slope = [];
  col.forEach((c, i) => { if (c.zt >= zT - 1e-4) flat.push(i); if (c.zt < zT - 1e-4 || Math.abs(c.zt - Zp(top(i)[0])) <= 1e-4) slope.push(i); });   // slope: the columns the plane cuts, the junctions included
  const fan = (idx, n) => { if (idx.length < 3) return; const pts = idx.map(top), c = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length, q[2] + p[2] / pts.length], [0, 0, 0]);
    const ord = pts.map(p => [Math.atan2(p[1] - c[1], p[0] - c[0]), p]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    for (let i = 0; i < ord.length; i++) M.tri(c, ord[i], ord[(i + 1) % ord.length], n, n, n, m); };
  fan(flat, [0, 0, 1]); fan(slope, nrm([cut.s, 0, 1]));
}

// Medium Tank M3: the hull, sponson 75 mm and VVSS running gear; the Grant's British turret (wider cast cylinder, the No. 19
// radio's rear bustle, a flat split hatch and a periscope instead of the Lee's cupola), or with variant 'm31' the recovery vehicle.
function buildM3Medium(paint, variant) {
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
      v5Poly(M, [[2.18, sy2 * .58, 1.22], [2.36, sy2 * .58, 1.24], [2.36, sy2 * .78, 1.24], [2.18, sy2 * .78, 1.22]], .01, K.dark); M.box(2.24, 2.37, sy2 * .68 - .02, sy2 * .68 + .02, 1.18, 1.23, K.dark); } }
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
  for (const sy of [-1, 1]) { L('x', [-2.70, sy * 1.05, 1.40], [[0, 0], [0, .045], [-.04, .045], [-.04, 0]], 10, K.lamp); L('x', [-2.70, sy * .45, .72], [[0, 0], [0, .08], [-.18, .08], [-.18, 0]], 12, K.dark); }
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
    // ---- Grant turret: a wider cast cylinder with its front cut away by an inclined plane, the rear bustle for the No. 19 set;
    //      rotor shield + M6 37 mm and coaxial .30 on the cut face; flat split hatch, periscope, pistol port ----
    M.grp = 1;
    const TX = -.14, TY = .37;
    v113CutCyl(M, TX, TY, [[RZ, .86], [2.50, .845], [2.63, .80], [2.71, .74], [2.75, .66], [2.76, .58]], { x: .62, z: RZ, s: 1.20 }, 48, K.hull);
    const fz = 2.46;                                                                                                   // gun axis height
    const cx = z => .62 - (z - RZ) / 1.20, sf = cx(fz) + .13;                                                         // the cut face's x at z; the shield's front at the axis
    M.hex8([[cx(fz - .17), TY - .30, fz - .17], [cx(fz - .17), TY + .12, fz - .17], [cx(fz - .17) + .15, TY + .12, fz - .17], [cx(fz - .17) + .15, TY - .30, fz - .17],
      [cx(fz + .17), TY - .30, fz + .17], [cx(fz + .17), TY + .12, fz + .17], [cx(fz + .17) + .11, TY + .12, fz + .17], [cx(fz + .17) + .11, TY - .30, fz + .17]], K.hull);   // rotor shield on the cut face
    L('x', [sf, TY - .10, fz], [[0, 0], [0, .09], [.06, .08], [.09, .05], [.09, 0]], 14, K.hull);
    L('x', [sf + .06, TY - .10, fz], [[0, 0], [0, .045], [.12, .04], [.86, .032], [.88, .04], [.90, .04], [.90, 0]], 14, K.gun);   // M6
    L('x', [sf - .005, TY + .05, fz], [[0, 0], [0, .02], [.16, .02], [.16, 0]], 8, K.gun);
    { const lv = (z, r, w) => [z, Array.from({ length: 11 }, (_, k) => { const a = Math.PI / 2 + k * Math.PI / 10; return [TX - .55 + r * Math.cos(a), TY + w * Math.sin(a)]; }).concat([[TX - .30, TY - w], [TX - .30, TY + w]])];
      v5Stack(M, [lv(2.26, .58, .56), lv(2.40, .62, .58), lv(2.64, .58, .52)], K.hull); }                              // radio bustle overhanging the deck
    for (const sy of [-1, 1]) M.box(TX - .60, TX - .20, TY + sy * .02 + (sy > 0 ? 0 : -.30), TY + sy * .02 + (sy > 0 ? .30 : 0), 2.76, 2.79, K.hull);   // split hatch
    M.box(TX - .62, TX - .18, TY - .005, TY + .005, 2.76, 2.785, K.dark);
    M.box(TX - .02, TX + .10, TY + .28, TY + .38, 2.76, 2.92, K.hull); M.box(TX + .10, TX + .105, TY + .29, TY + .37, 2.82, 2.88, K.black);   // periscope
    L('z', [TX + .05, TY - .40, 2.72], [[0, 0], [0, .07], [.05, .06], [.06, 0]], 10, K.hull);                          // signal port / vent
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
function buildM31(paint) { return buildM3Medium(paint, 'm31'); }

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
  if (variant !== 'm3' && variant !== 'assault') { M.box(BXR - .30, BXR - .02, -.55, .55, 1.05, 1.08, dark); for (const sy of [-1, 1]) M.box(BXR - .30, BXR - .02, sy * .55 - .02, sy * .55 + .02, 1.05, 1.62, dark);   // rear stowage rack
    M.box(BXR - .28, BXR - .04, -.53, .53, 1.08, 1.50, canvas); }
  if (variant === 'assault') {                                                                                   // field-added sandbags laid on the armoured hood
    const sand = M.mat([150, 132, 96], { spec: .02, noise: 1.4 }), hz = x => 1.39 + (2.42 - x) / 1.28 * .14;
    for (const [x0, x1] of [[2.30, 1.96], [1.93, 1.59], [1.56, 1.22]]) for (let c = 0; c < 4; c++) { const y0 = -.38 + c * .19 + .005, y1 = y0 + .18;
      M.hex8([[x0, y0, hz(x0) - .005], [x1, y0, hz(x1) - .005], [x1, y1, hz(x1) - .005], [x0, y1, hz(x0) - .005],
        [x0 - .02, y0 + .02, hz(x0) + .11], [x1 + .02, y0 + .02, hz(x1) + .11], [x1 + .02, y1 - .02, hz(x1) + .11], [x0 - .02, y1 - .02, hz(x0) + .11]], sand); }
  }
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
  // (the Kangaroo: howitzer removed, its opening plated over on the front plate)
  if (o.kangaroo) v5Slab(M, [[fx(1.33), -.53, 1.33], [fx(1.33), .11, 1.33], [fx(1.73), .11, 1.73], [fx(1.73), -.53, 1.73]], [.03, 0, 0], K.hull);
  else { const gy = -.21, gz = 1.83;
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

function loftZ(M, A, B, z0, zf, m) {          // convex-ish polygon loft: A at z0, B at per-vertex height zf(x, y)
  const n = A.length, c = [0, 0, 0];
  A.forEach(p => { c[0] += p[0] / n; c[1] += p[1] / n; }); c[2] = z0 + .2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    M.quad([A[i][0], A[i][1], z0], [A[j][0], A[j][1], z0], [B[j][0], B[j][1], zf(B[j][0], B[j][1])], [B[i][0], B[i][1], zf(B[i][0], B[i][1])], m, c);
  }
  let cx = 0, cy = 0; B.forEach(p => { cx += p[0] / n; cy += p[1] / n; });
  const cz = B.reduce((s, p) => s + zf(p[0], p[1]), 0) / n;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = [cx, cy, cz], b = [B[i][0], B[i][1], zf(B[i][0], B[i][1])], d = [B[j][0], B[j][1], zf(B[j][0], B[j][1])];
    let nn = nrm(cross(sub(b, a), sub(d, a))); if (nn[2] < 0) nn = neg(nn);
    M.tri(a, b, d, nn, nn, nn, m);
  }
}
function crossPatch(M, surf, cx, cz, R, ny, m, hw) {   // v133: hw = arm half-width → straight Balkenkreuz arms
  const a = hw || .17, e = hw || .245, base = [[a, -a], [1, -e], [1, e], [a, a]], o = [];
  for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2); for (const [x, z] of base) o.push([R * (x * c - z * s), R * (x * s + z * c)]); }
  const N = [0, ny, 0], NR = 4, NT = 2;
  for (let k = 0; k < o.length; k++) { const A = o[k], B = o[(k + 1) % o.length];
    for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) {
      const pt = (s, t) => { const ex = A[0] + (B[0] - A[0]) * t, ez = A[1] + (B[1] - A[1]) * t; return surf(cx + ex * s, cz + ez * s); };
      const s0 = i / NR, s1 = (i + 1) / NR, t0 = j / NT, t1 = (j + 1) / NT, p00 = pt(s0, t0), p10 = pt(s1, t0), p11 = pt(s1, t1), p01 = pt(s0, t1);
      M.tri(p00, p10, p11, N, N, N, m); M.tri(p00, p11, p01, N, N, N, m);
    } }
}
function buildTiger2(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([20, 26, 30], { spec: .8, shadow: false, noise: 0 });
  const steel = M.mat([84, 82, 76], { spec: .22, noise: 1.2 }), cable = M.mat([62, 58, 50], { noise: 1.6 }), crate2 = M.mat([P.dark[0] + 18, P.dark[1] + 16, P.dark[2] + 10], { spec: .04 });
  const white = M.mat([240, 240, 232], { spec: .03, shadow: false, noise: 0 }), black = M.mat([16, 16, 18], { spec: .03, shadow: false, noise: 0 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const DZ = 1.75, HW = 1.53, WY = 1.78, XFr = 2.38, XRr = -3.05;

  // ---- hull ----
  extrudeXZ(M, [[3.12, 1.22], [3.12, .90], [2.95, .66], [2.50, .45], [-2.85, .45], [-3.03, .62], [-3.05, 1.22]], -.98, .98, dark);           // lower tub + nose
  M.box(XRr, XFr, -HW, HW, 1.17, DZ, hull);                                                                                                    // superstructure (full deck width)
  extrudeXZ(M, [[XFr, 1.30], [3.14, 1.21], [3.14, 1.15], [XFr, 1.15]], -WY, WY, hull);                                                        // front shelf over the sprockets
  M.box(2.55, 3.14, -.98, .98, 1.00, 1.17, dark);                                                                                              // nose plate under the shelf
  for (const sy of [-1, 1]) {
    const y0 = sy > 0 ? HW : -WY, y1 = sy > 0 ? WY : -HW;
    M.box(XRr, XFr, y0, y1, 1.42, 1.47, hull);                                                                                                 // wing deck
    extrudeXZ(M, [[XFr, 1.47], [-3.15, 1.47], [-3.15, 1.05], [-2.75, 1.05], [XFr, 1.17]], sy > 0 ? WY - .035 : -WY, sy > 0 ? WY : -WY + .035, hull);        // side apron
    for (let k = 0; k < 4; k++) { const x = 2.0 - k * 1.28; M.box(x - .02, x + .02, sy > 0 ? WY - .036 : -WY - .004, sy > 0 ? WY + .004 : -WY + .036, 1.10, 1.47, dark); }   // apron joints
    M.box(-3.15, -2.75, y0, y1, 1.42, 1.47, hull);                                                                                              // rear wing extensions
    M.box(2.48, 2.52, sy > 0 ? .98 : -HW, sy > 0 ? HW : -.98, 1.17, 1.30, dark);                                                                // shelf stiffener
  }
  // front: driver's visor (left), bow MG ball (right), tow shackles, headlight, horn
  M.box(XFr - .07, XFr + .18, .23, .84, 1.40, 1.66, hull); M.box(XFr + .175, XFr + .19, .33, .74, 1.50, 1.56, glass); M.box(XFr + .02, XFr + .20, .23, .84, 1.64, 1.68, dark);
  for (const yy of [.42, .65]) M.box(XFr + .17, XFr + .20, yy - .01, yy + .01, 1.42, 1.64, dark);                                          // visor frame ribs
  L('x', [XFr, -.51, 1.52], [[0, 0], [0, .15], [.07, .15], [.07, .11], [.12, .11], [.12, 0]], 20, dark); L('x', [XFr + .12, -.51, 1.52], [[0, 0], [0, .026], [.36, .026], [.36, 0]], 8, gun);
  L('x', [XFr + .08, -.51, 1.52], [[0, 0], [0, .10], [.04, .10], [.04, 0]], 14, steel);
  for (const sy of [-1, 1]) { M.box(3.00, 3.14, sy * .86 - .035, sy * .86 + .035, .72, 1.20, dark); M.box(3.04, 3.18, sy * .86 - .06, sy * .86 + .06, .70, .78, steel); }
  for (const sy of [-1, 1]) { L('z', [2.30, sy * 1.39, 1.74], [[0, 0], [0, .06], [.07, .06], [.07, 0]], 12, steel); M.box(2.30, 2.40, sy * 1.74 - .02, sy * 1.74 + .02, 1.47, 1.53, dark); }   // wing lifting bolts / shelf brackets
  { const nx = z => 2.50 + (z - .45) / .21 * .45, n = [.423, -.906], t = .07, q = (z, y, o) => [nx(z) + n[0] * o, y, z + n[1] * o];   // jack block on the lower nose plate
    M.hex8([q(.50, .18, 0), q(.62, .18, 0), q(.62, .45, 0), q(.50, .45, 0), q(.50, .18, t), q(.62, .18, t), q(.62, .45, t), q(.50, .45, t)], dark); }
  // wing tools: shovel + crowbar on the right wing, jack + pioneer tools on the left wing
  M.box(.55, 1.65, -1.70, -1.64, 1.47, 1.495, steel); M.box(1.65, 1.82, -1.72, -1.62, 1.47, 1.50, dark); M.box(.20, .50, -1.66, -1.58, 1.47, 1.52, crate2);
  M.box(-1.90, -1.30, 1.58, 1.74, 1.47, 1.60, dark); M.box(-1.86, -1.34, 1.60, 1.72, 1.60, 1.64, steel); M.box(-.6, .9, 1.68, 1.72, 1.47, 1.49, steel);
  for (const x of [.6, 1.1, 1.6, -1.6, -1.2]) for (const sy of [-1, 1]) M.box(x - .015, x + .015, sy * 1.665 - .035, sy * 1.665 + .035, 1.47, 1.53, dark);   // tool clamps
  // deck hatches: driver (left) and radio operator (right); tow cables along the superstructure sides; antenna base
  for (const [y, x] of [[.85, 1.77], [-.93, 1.75]]) {
    L('z', [x, y, DZ], [[0, 0], [0, .285], [.035, .285], [.035, .25], [.05, .25], [.05, 0]], 28, hull);
    L('z', [x, y, DZ + .05], [[0, 0], [0, .25], [.02, .25], [.02, 0]], 24, dark);
    M.rectZ(x + .02, y, .45, .17, .09, DZ + .07, DZ + .09, steel);
  }
  for (const sy of [-1, 1]) { M.box(-2.20, 1.90, sy * (HW + .010) - .010, sy * (HW + .010) + .010, 1.55, 1.575, cable); M.box(-2.20, 1.90, sy * (HW + .010) - .010, sy * (HW + .010) + .010, 1.63, 1.655, cable); }
  L('z', [-.92, -1.35, DZ], [[0, 0], [0, .05], [.04, .05], [.07, .035], [.20, .03], [.20, 0]], 12, dark);                                     // antenna base on the deck
  // engine deck: louvred grille panels with fan covers, rear mesh panels (raised), centre filler, exhaust piping, four rear mufflers
  for (const sy of [-1, 1]) {
    const y0 = sy > 0 ? .64 : -1.45, y1 = sy > 0 ? 1.45 : -.64;
    M.box(-1.84, -1.00, y0, y1, DZ, DZ + .06, dark);
    for (let k = 0; k < 9; k++) { const x = -1.06 - k * .088; M.box(x - .028, x + .028, y0 + .05, y1 - .05, DZ + .06, DZ + .095, grille); }
    L('z', [-1.16, sy * 1.03, DZ + .06], [[0, 0], [0, .105], [.03, .105], [.03, 0]], 16, steel); M.box(-1.20, -1.12, sy * 1.03 - .095, sy * 1.03 + .095, DZ + .09, DZ + .105, dark); M.box(-1.20 + .035, -1.12 - .035, sy * 1.03 - .095, sy * 1.03 + .095, DZ + .09, DZ + .105, dark);   // fan cover cross
    M.box(-2.00, -1.78, sy * 1.045 - .10, sy * 1.045 + .10, DZ + .06, DZ + .095, steel); M.box(-1.94, -1.84, sy * 1.045 - .045, sy * 1.045 + .045, DZ + .095, DZ + .11, dark);
    M.box(-2.74, -2.24, y0, y1, DZ, DZ + .11, hull); M.box(-2.70, -2.28, y0 + .035, y1 - .035, DZ + .11, DZ + .125, grille);               // rear mesh air-outlet panels (raised frame)
    for (let k = 0; k < 5; k++) { const x = -2.33 - k * .085; M.box(x - .02, x + .02, y0 + .06, y1 - .06, DZ + .125, DZ + .135, dark); }
  }
  M.box(-2.24, -1.78, -.64, .64, DZ, DZ + .03, dark);                                                                                           // centre deck plate
  L('z', [-1.89, 0, DZ + .03], [[0, 0], [0, .17], [.05, .17], [.07, .13], [.07, 0]], 20, hull); M.box(-1.94, -1.84, -.03, .03, DZ + .08, DZ + .10, dark);   // filler dome
  L('z', [-2.50, 0, DZ - .15], [[0, 0], [0, .15], [.22, .15], [.22, 0]], 18, steel); L('z', [-2.02, .43, DZ + .03], [[0, 0], [0, .11], [.03, .11], [.03, 0]], 14, dark);
  for (const sy of [-1, 1]) {
    const xs = -2.88; for (const yy of [1.13, 1.40]) { L('z', [xs, sy * yy, 1.43], [[0, 0], [0, .05], [.15, .135], [.41, .135], [.43, .10], [.45, .10], [.45, 0]], 18, dark); L('z', [xs, sy * yy, 1.43 + .43], [[0, 0], [0, .15], [.02, .15], [.02, 0]], 18, steel); }
    const a = [-2.72, sy * 1.28], b = [-1.88, sy * .26], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);   // flexible exhaust pipes crossing towards the centre
    M.rectZ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ang, len, .13, 1.78, 1.88, hull);
    L('z', [-2.78, sy * 1.27, 1.80], [[0, 0], [0, .09], [.13, .09], [.13, 0]], 14, dark);
    L('z', [-2.88, sy * .32, DZ], [[0, 0], [0, .14], [.03, .14], [.03, 0]], 20, hull);                                                            // round access plates with bolt rings (rear deck)
    for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; L('z', [-2.88 + .10 * Math.cos(a), sy * .32 + .10 * Math.sin(a), DZ + .03], [[0, 0], [0, .014], [.012, .014], [.012, 0]], 6, steel); }
  }
  M.box(-3.10, -3.04, -.16, .16, .85, 1.30, dark);                                                                                              // tow pintle plate

  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- turret ----
  // plan (right half, front -> rear; Y mirrored): flat front plate, flanks widening to the max width at X -0.12, rounded rear; roof rises 0.12 m towards the rear
  const half = [[1.27, .85], [.755, 1.05], [.144, 1.09], [-.115, 1.11], [-.34, 1.03], [-.60, .91], [-.82, .71], [-.95, .52], [-1.04, .32], [-1.105, .12], [-1.126, 0]];
  const tp = half.map(([x, y]) => [x, -y]).concat(half.slice(0, -1).reverse());
  const roofZ = x => 2.445 + (1.27 - x) * .050;
  L('z', [-.12, 0, DZ - .02], [[0, 0], [0, 1.05], [.12, 1.05], [.12, 0]], 36, dark);                                                          // turret ring
  loftZ(M, tp, tp, 1.80, (x, y) => roofZ(x), hull);
  M.prismXY([[-1.05, -.64], [-1.25, -.56], [-1.42, -.36], [-1.52, -.16], [-1.55, 0], [-1.52, .16], [-1.42, .36], [-1.25, .56], [-1.05, .64]], 1.92, roofZ(-1.5) - .004, hull);   // rear stowage bin
  M.box(-1.57, -1.52, -.40, .40, 2.00, 2.50, dark);                                                                                             // bin door seam
  const hwAt = x => { for (let i = 0; i < half.length - 1; i++) { const a = half[i], b = half[i + 1]; if (x <= a[0] && x >= b[0]) return a[1] + (b[1] - a[1]) * (a[0] - x) / (a[0] - b[0]); } return half[half.length - 1][1]; };
  // cast mantlet (trapezoid: 1.1 m wide on the front plate → 0.68 m wide at the front), gun collar, sleeve, stepped barrel
  M.hex8([[1.27, -.55, 1.86], [1.27, .55, 1.86], [1.27, .55, 2.445], [1.27, -.55, 2.445], [1.54, -.34, 1.93], [1.54, .34, 1.93], [1.54, .34, 2.375], [1.54, -.34, 2.375]], hull);
  for (const sy of [-1, 1]) { L('y', [1.38, sy * .47, 2.14], [[0, 0], [0, .075], [sy * .02, .075], [sy * .02, 0]], 14, steel); }                  // trunnion bolt caps
  const GZ = 2.135;
  L('x', [1.53, 0, GZ], [[0, 0], [0, .215], [.05, .22], [.14, .22], [.15, .165], [.84, .165], [.86, .15], [.90, .15], [.90, .125], [1.66, .125], [1.70, .0785], [3.31, .0785], [3.31, 0]], 22, gun);   // collar, sleeve (X 1.67–2.37), Ø .25 barrel, thin barrel
  L('x', [1.665, 0, GZ], [[0, .164], [0, .185], [.03, .185], [.03, .164]], 22, dark);                                                          // sleeve clamp ring
  L('x', [2.44, 0, GZ], [[0, .1245], [0, .145], [.05, .145], [.05, .1245]], 20, steel);                                                         // band where the barrel leaves the sleeve
  L('x', [4.84, 0, GZ], [[0, .0785], [0, .12], [.07, .145], [.40, .145], [.46, .10], [.46, 0]], 18, gun);                                      // double-baffle muzzle brake
  for (const sy of [-1, 1]) for (const x of [5.00, 5.15]) M.box(x, x + .065, sy * .136, sy * .152, GZ - .055, GZ + .055, dark);              // brake ports
  L('x', [5.30, 0, GZ], [[-.004, 0], [-.004, .06], [.006, .06], [.006, 0]], 12, dark);
  // round bolt plugs on the front flanks, pistol port, escape hatch (left flank), smoke dischargers (3 per side on a bracket)
  for (const sy of [-1, 1]) {
    L('y', [1.15, sy * (hwAt(1.15) + .005), 2.12], [[0, 0], [0, .078], [sy * .02, .078], [sy * .02, .05], [sy * .028, .05], [sy * .028, 0]], 16, steel);
    M.box(.74, .84, sy * 1.00 - .02, sy * 1.00 + .02, 2.11, 2.50, dark);
    for (let k = 0; k < 3; k++) { const z = 2.46 - k * .14; L('y', [.79, sy * 1.02, z], [[0, 0], [0, .05], [sy * .13, .05], [sy * .13, .037], [sy * .15, .037], [sy * .15, 0]], 12, dark); }
  }
  L('y', [.59, hwAt(.59) + .004, 2.24], [[0, 0], [0, .10], [.025, .10], [.025, 0]], 20, steel); M.box(.555, .625, hwAt(.59) + .02, hwAt(.59) + .035, 2.232, 2.248, dark);   // pistol port plug
  L('y', [-.77, hwAt(-.77) + .004, 2.16], [[0, 0], [0, .14], [.03, .14], [.03, .12], [.045, .12], [.045, 0]], 22, hull); M.box(-.80, -.74, hwAt(-.77) + .04, hwAt(-.77) + .06, 2.12, 2.20, dark);   // escape hatch
  // roof: commander's cupola (left rear), loader's hatch (right), ventilator dome, sights
  const zr = roofZ(-.40), cx = -.40, cy = .45;
  L('z', [cx, cy, zr - .04], [[0, 0], [0, .50], [.05, .50], [.05, .455], [.20, .455], [.20, .45], [.24, .45], [.24, 0]], 36, hull);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2; M.rectZ(cx + .455 * Math.cos(a), cy + .455 * Math.sin(a), a, .035, .10, zr + .09, zr + .16, glass); }
  L('z', [cx, cy, zr + .20], [[0, 0], [0, .38], [.02, .38], [.04, .34], [.04, 0]], 28, hull); L('z', [cx, cy, zr + .24], [[0, 0], [0, .30], [.02, .30], [.02, 0]], 24, dark);
  M.box(cx - .08, cx + .10, cy - .24, cy - .20, zr + .26, zr + .34, steel); M.box(cx + .02, cx + .06, cy - .26, cy - .12, zr + .26, zr + .30, steel);   // hatch handle / AA mount
  L('z', [cx + .36, cy - .02, zr - .04], [[0, 0], [0, .035], [.30, .035], [.30, 0]], 8, dark);                                                  // periscope
  const lhx = -.095, lhy = -.63;
  M.box(lhx - .24, lhx + .24, lhy - .31, lhy + .31, zr - .02, zr + .03, hull); M.box(lhx - .20, lhx + .20, lhy - .27, lhy + .27, zr + .03, zr + .05, dark);   // loader's hatch
  for (const sy of [-1, 1]) M.box(lhx - .02, lhx + .05, lhy + sy * .20 - .02, lhy + sy * .20 + .02, zr + .05, zr + .12, steel);
  L('z', [-.72, -.54, zr - .02], [[0, 0], [0, .17], [.04, .17], [.075, .11], [.10, .09], [.10, 0]], 20, hull);                                  // ventilator dome
  for (let k = 0; k < 2; k++) L('z', [-.55 - k * .16, 0, zr - .02], [[0, 0], [0, .05], [.05, .05], [.05, 0]], 10, dark);                        // lifting eyes / vents

  // ---- Balkenkreuz on both turret flanks (white edge under a black cross), centred between the pistol port and the escape hatch ----
  for (const sy of [-1, 1]) {
    const surf = off => (x, z) => [x, sy * (hwAt(x) + off), z];
    crossPatch(M, surf(.012), -.20, 2.15, .235, sy, white, .402);
    crossPatch(M, surf(.020), -.20, 2.15, .235, sy, black, .212);
  }

  M.grp = 0;
  // ---- tracks & running gear ----
  const C1 = [2.61, .69], R1 = .46, C2 = [-2.30, .567], R2 = .47, pts = [];
  const arc = (c, r, a0, a1, n) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
  pts.push([1.90, .955], [2.30, 1.02]);
  arc(C1, R1, Math.PI * .40, -Math.PI * .22, 14);              // sprocket, clockwise over the nose
  pts.push([1.98, .02], [-1.78, .02]);                           // down the diagonal, flat ground run
  arc(C2, R2, -Math.PI * .56, -Math.PI * 1.5, 14);             // idler, up around the rear
  pts.push([-1.7, .97]);
  const n = pts.length, cen = [.15, .55], thick = .075, outer = pts, inner = pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let nx = -tz, nz = tx; if (nx * (cen[0] - p[0]) + nz * (cen[1] - p[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * thick, p[1] + nz * thick];
  });
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? .99 : -1.715, yb = sy > 0 ? 1.715 : -.99, f = sy;
    M.belt(outer, inner, ya, yb, trk);
    for (let i = 0; i < n; i++) {                                // track links with end connectors
      const a = outer[i], b = outer[(i + 1) % n], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (seg < 1e-6) continue;
      let nx = (b[1] - a[1]) / seg, nz = -(b[0] - a[0]) / seg; if (nx * ((a[0] + b[0]) / 2 - cen[0]) + nz * ((a[1] + b[1]) / 2 - cen[1]) < 0) { nx = -nx; nz = -nz; }
      const cnt = Math.max(1, Math.round(seg / .13)), h = .032;
      for (let q = 0; q < cnt; q++) {
        const t0 = (q + .12) / cnt, t1 = (q + .66) / cnt, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        M.hex8([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]], [p0[0] + nx * h, ya, p0[1] + nz * h], [p1[0] + nx * h, ya, p1[1] + nz * h], [p1[0] + nx * h, yb, p1[1] + nz * h], [p0[0] + nx * h, yb, p0[1] + nz * h]], trkR);
      }
    }
    // 8 axles, 0.5135 m pitch: outer row on even axles, inner row on odd axles (Ø .77, rubber rim, steel disc, hub cap with cross)
    const RW = .385, WZ = .48;
    for (let k = 0; k < 8; k++) {
      const x = 1.941 - .5135 * k, yc = sy * (k % 2 === 0 ? 1.575 : 1.375), outerRow = k % 2 === 0;
      L('y', [x, yc, WZ], [[-.065 * f, 0], [-.065 * f, RW, tyre], [.065 * f, RW, tyre], [.065 * f, RW - .075, tyre], [.05 * f, RW - .08, wheel], [.05 * f, .30, wheel], [.03 * f, .27, dark], [.03 * f, .12, dark], [.075 * f, .12, wheel], [.075 * f, 0, wheel]], 26, wheel);
      if (outerRow) { M.box(x - .06, x + .06, yc + sy * .07, yc + sy * .085, WZ - .008, WZ + .008, dark); M.box(x - .008, x + .008, yc + sy * .07, yc + sy * .085, WZ - .06, WZ + .06, dark);
        for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3; L('y', [x + .20 * Math.cos(a), yc, WZ + .20 * Math.sin(a)], [[.03 * f, 0], [.03 * f, .018, steel], [.05 * f, .018, steel], [.05 * f, 0]], 6, steel); } }   // bolts on the dish (y .03)
    }
    // drive sprocket (front): disc with ten radial spokes + toothed rim; hub with bolts
    L('y', [C1[0], sy * 1.36, C1[1]], [[-.07 * f, 0], [-.07 * f, .30, wheel], [.05 * f, .30, wheel], [.05 * f, .36, dark], [.09 * f, .36, wheel], [.09 * f, .13, wheel], [.12 * f, .13, wheel], [.12 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; L('y', [C1[0] + .21 * Math.cos(a), sy * 1.36, C1[1] + .21 * Math.sin(a)], [[.088 * f, 0], [.088 * f, .045, dark], [.096 * f, .045, dark], [.096 * f, 0]], 8, dark); }   // spoke windows, on the disc face (y .09)
    for (let k = 0; k < 18; k++) { const a = k * Math.PI / 9; extrudeXZ(M, [[C1[0] + .30 * Math.cos(a - .09), C1[1] + .30 * Math.sin(a - .09)], [C1[0] + .395 * Math.cos(a - .05), C1[1] + .395 * Math.sin(a - .05)], [C1[0] + .395 * Math.cos(a + .05), C1[1] + .395 * Math.sin(a + .05)], [C1[0] + .30 * Math.cos(a + .09), C1[1] + .30 * Math.sin(a + .09)]], sy * 1.36 - .05, sy * 1.36 + .05, wheel); }
    // idler (rear): rimmed disc, eight holes, hub
    L('y', [C2[0], sy * 1.36, C2[1]], [[-.065 * f, 0], [-.065 * f, .36, wheel], [.05 * f, .36, wheel], [.05 * f, .31, dark], [.07 * f, .31, wheel], [.07 * f, .11, wheel], [.10 * f, .11, wheel], [.10 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2; L('y', [C2[0] + .21 * Math.cos(a), sy * 1.36, C2[1] + .21 * Math.sin(a)], [[.06 * f, 0], [.06 * f, .05, dark], [.075 * f, .05, dark], [.075 * f, 0]], 8, dark); }
    M.box(C2[0] - .07, C2[0] + .07, sy * 1.36 + sy * .095, sy * 1.36 + sy * .11, C2[1] - .008, C2[1] + .008, dark); M.box(C2[0] - .008, C2[0] + .008, sy * 1.36 + sy * .095, sy * 1.36 + sy * .11, C2[1] - .07, C2[1] + .07, dark);
  }
  return M;
}

function loftXY(M, A, B, z0, z1, m) {
  const n = A.length, c = [0, 0, (z0 + z1) / 2]; A.forEach(p => { c[0] += p[0] / n; c[1] += p[1] / n; });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.quad([A[i][0], A[i][1], z0], [A[j][0], A[j][1], z0], [B[j][0], B[j][1], z1], [B[i][0], B[i][1], z1], m, c); }
  let cx = 0, cy = 0; B.forEach(p => { cx += p[0] / n; cy += p[1] / n; });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.tri([cx, cy, z1], [B[i][0], B[i][1], z1], [B[j][0], B[j][1], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], m); }
}
function pnSlopeRow(M, sy, x0, x1, z0, z1, th, m) {   // block lying on the sloped hull side (deck edge ±1.26 @ Z1.90 -> ±1.47 @ Z1.46); th = thickness outward
  const yi = z => 1.26 + Math.max(0, 1.90 - z) * .477, f = (x, z, o) => [x, sy * (yi(z) + o), z];
  M.hex8([f(x0, z0, 0), f(x1, z0, 0), f(x1, z0, th), f(x0, z0, th), f(x0, z1, 0), f(x1, z1, 0), f(x1, z1, th), f(x0, z1, th)], m);
}
function pnOct(M, cx, cy, hx, hy, c, z0, z1, m) {    // chamfered rectangle prism (hatch lids)
  M.prismXY([[hx - c, -hy], [hx, -hy + c], [hx, hy - c], [hx - c, hy], [-hx + c, hy], [-hx, hy - c], [-hx, -hy + c], [-hx + c, -hy]].map(([a, b]) => [cx + a, cy + b]), z0, z1, m);
}

function buildPanther2(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const rack = M.mat([62, 58, 52], { shadow: false, noise: 1.2 }), grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([20, 26, 30], { spec: .8, shadow: false, noise: 0 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const DZ = 1.90, SKY = 1.69, SKT = 1.46, SKB = .945;      // deck height, outer face of the skirts, skirt top / bottom
  const glZ = x => 1.0 + (3.20 - x) * .719;                   // glacis plane (≈36°): nose X 3.20 / Z 1.00 → deck edge X 1.94 / Z 1.91

  // ---- hull ----
  M.hex8([[-2.85, -.90, .52], [2.88, -.90, .52], [2.88, .90, .52], [-2.85, .90, .52],                       // lower tub between the tracks + sloped lower nose
          [-2.95, -.90, 1.05], [3.20, -.90, 1.00], [3.20, .90, 1.00], [-2.95, .90, 1.05]], hull);
  M.box(-2.92, 2.56, -1.50, 1.50, .96, SKT, dark);                                                         // sponson core (hidden behind the skirts)
  loftXY(M, [[-2.95, -1.47], [2.56, -1.47], [2.56, 1.47], [-2.95, 1.47]], [[-2.95, -1.26], [1.94, -1.26], [1.94, 1.26], [-2.95, 1.26]], SKT, DZ, hull);   // superstructure: sloped sides, 36° upper front plate
  { const q = [[3.20, -.88], [3.20, .88], [2.56, 1.47], [2.56, -1.47]];                                      // glacis (lower nose → upper front plate)
    M.hex8(q.map(([x, y]) => [x, y, glZ(x) - .07]).concat(q.map(([x, y]) => [x, y, glZ(x) + .012])), hull); }
  // rear: vertical lower plate, overhanging sloped rear plate, exhaust armour boxes with tail pipes
  M.box(-3.00, -2.90, -1.50, 1.50, .55, SKT, hull);
  M.box(-3.02, -3.00, -1.30, 1.30, .60, 1.40, dark);                                                    // rear-plate frame
  extrudeXZ(M, [[-2.95, SKT], [-3.27, 1.77], [-3.29, DZ], [-2.90, DZ], [-2.90, SKT]], -1.34, 1.34, hull);
  for (const sy of [-1, 1]) {
    extrudeXZ(M, [[-3.04, 1.30], [-3.29, 1.23], [-3.55, 1.71], [-3.18, 1.71]], sy * .40 - .15, sy * .40 + .15, dark);
    L('x', [-3.69, sy * .40, 1.77], [[0, 0], [0, .06], [.30, .06], [.30, 0]], 10, dark);
    L('x', [-3.69, sy * .40, 1.77], [[0, 0], [0, .035], [.04, .035], [.04, 0]], 8, grille);
    L('x', [-3.14, sy * 1.12, .98], [[0, 0], [0, .055], [.14, .055], [.14, 0]], 10, dark);                      // tow hooks
    L('x', [-3.06, sy * 1.30, .74], [[0, 0], [0, .115], [.05, .115], [.05, .07], [.08, .07], [.08, 0]], 14, dark);   // idler adjuster covers
  }
  // front mudguards (curved nose, flat top at Z 1.49) with ribbed cover strips
  const fend = [[3.44, .90], [3.40, 1.12], [3.29, 1.31], [3.14, 1.42], [2.99, 1.48], [2.56, 1.49], [2.56, .90]];
  extrudeXZ(M, fend, .86, 1.60, hull); extrudeXZ(M, fend, -1.60, -.86, hull);
  for (const sy of [-1, 1]) {
    for (const yy of [1.03, 1.22, 1.41]) M.box(2.62, 3.02, sy > 0 ? yy - .015 : -yy - .015, sy > 0 ? yy + .015 : -yy + .015, 1.49, 1.515, dark);
    L('z', [2.40, sy * 1.17, 1.56], [[0, 0], [0, .075], [.07, .075], [.07, .04], [.09, .04], [.09, 0]], 10, dark);   // lifting / towing eyes on the hull-front corners
  }

  // ---- side skirts (Schürzen): 6 plates per side on a hanging rail ----
  const SX = [2.94, 1.89, .95, -.06, -1.04, -1.98, -2.96];
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? SKY - .04 : -SKY, yb = sy > 0 ? SKY : -SKY + .04, ye = sy > 0 ? SKY : -SKY - .025, yf = sy > 0 ? SKY + .025 : -SKY;
    M.box(-2.96, 2.94, sy > 0 ? 1.46 : -SKY, sy > 0 ? SKY : -1.46, SKT, SKT + .045, dark);                    // rail / shelf the skirts hang from
    for (let k = 0; k < 6; k++) {
      const a = SX[k + 1] + .008, b = SX[k] - .008;
      M.box(a, b, ya, yb, SKB, SKT, hull);
      for (const ox of [.14, .80]) M.box(b - ox - .06, b - ox + .06, sy > 0 ? SKY : -SKY - .028, sy > 0 ? SKY + .028 : -SKY, SKT - .07, SKT, dark);   // hanger lugs
    }
    for (let k = 0; k < 7; k++) for (const zz of [1.37, 1.17]) {                                              // hanger bolts at the plate joints
      if (k === 0 || k === 6) continue;
      L('y', [SX[k] - .04, sy * SKY, zz], [[0, 0], [0, .024], [.03 * sy, .024], [.03 * sy, 0]], 6, dark);
    }
    for (const px of [.47, -.75]) M.box(px - .02, px + .02, sy > 0 ? 1.40 : -1.62, sy > 0 ? 1.62 : -1.40, SKT, 1.71, dark);   // rail brackets
    pnSlopeRow(M, sy, -2.80, 2.30, 1.69, 1.73, .04, dark);                                                   // long rail on the sloped hull side
    // gun-cleaning rod tube + clamps on the hull side
    L('x', [-1.25, sy * 1.41, 1.80], [[0, 0], [0, .035], [2.80, .035], [2.80, 0]], 8, dark);
    for (const px of [-1.0, -.2, .6, 1.3]) pnSlopeRow(M, sy, px - .03, px + .03, 1.76, 1.84, .06, dark);
    // tool rack at the front of the hull side: panel + jack + clamps
    pnSlopeRow(M, sy, 1.00, 1.78, 1.60, 1.72, .03, dark);
    pnSlopeRow(M, sy, 1.12, 1.52, 1.64, 1.70, .08, hull);
    for (const px of [1.20, 1.60]) pnSlopeRow(M, sy, px - .04, px + .04, 1.60, 1.72, .07, dark);
    // spare track links on the rear hull sides: 3 racks × 2 rows
    for (let g = 0; g < 3; g++) {
      const x1 = -1.40 - g * .62, x0 = x1 - .52;
      pnSlopeRow(M, sy, x0, x1, 1.62, 1.96, .03, dark);
      for (const [z0, z1] of [[1.80, 1.94], [1.64, 1.78]]) {
        pnSlopeRow(M, sy, x0 + .01, x1 - .01, z0, z1, .085, rack);
        for (let r = 0; r < 6; r++) { const xs = x0 + .035 + r * .088; pnSlopeRow(M, sy, xs, xs + .026, z0 + .012, z1 - .012, .105, trk); }
      }
    }
  }

  // ---- front deck: hatches, driver's vision port, bow MG ----
  for (const sy of [-1, 1]) {
    pnOct(M, 1.36, sy * .58, .25, .36, .10, DZ, DZ + .035, dark);
    pnOct(M, 1.36, sy * .58, .21, .31, .09, DZ + .035, DZ + .06, hull);
    M.box(1.28, 1.44, sy * .58 - .03, sy * .58 + .03, DZ + .06, DZ + .075, dark);
  }
  { const xa = 2.18, xb = 2.42, ya = .26, yb = .66, zt = 1.78;                                                // driver's vision port housing on the glacis
    M.hex8([[xb, ya, glZ(xb) - .03], [xb, yb, glZ(xb) - .03], [xa, yb, glZ(xa) - .03], [xa, ya, glZ(xa) - .03], [xb - .02, ya, zt], [xb - .02, yb, zt], [xa + .02, yb, zt], [xa + .02, ya, zt]], hull);
    M.box(xb - .03, xb - .005, .30, .62, 1.66, 1.71, glass); }
  L('x', [2.48, -.42, glZ(2.48) + .06], [[-.10, 0], [-.10, .09], [-.03, .125], [.05, .125], [.09, .09], [.10, .035], [.34, .025], [.34, 0]], 16, hull);   // bow MG ball + barrel

  // ---- engine deck: 4 louvred intakes, 2 fan covers, filler plate, exhaust pots ----
  for (const sy of [-1, 1]) {
    for (const [x0, x1] of [[-3.26, -2.85], [-1.79, -1.38]]) {
      const ya = sy > 0 ? .57 : -1.27, yb = sy > 0 ? 1.27 : -.57;
      M.box(x0, x1, ya, yb, DZ, DZ + .02, hull);
      M.box(x0 + .02, x1 - .02, ya + .02, yb - .02, DZ + .02, DZ + .045, grille);
      for (let k = 0; k < 4; k++) { const xx = x0 + .05 + k * .1; M.box(xx, xx + .025, ya + .02, yb - .02, DZ + .045, DZ + .062, dark); }
    }
    L('z', [-2.32, sy * .87, DZ], [[0, 0], [0, .35], [.07, .35], [.07, .31], [.03, .31], [.03, 0]], 28, hull);   // fan cover ring
    L('z', [-2.32, sy * .87, DZ + .02], [[0, 0], [0, .31], [.012, .31], [.012, 0]], 28, grille);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2; M.rectZ(-2.32 + .21 * Math.cos(a), sy * .87 + .21 * Math.sin(a), a, .22, .028, DZ + .03, DZ + .06, hull); }
    L('z', [-2.32, sy * .87, DZ + .03], [[0, 0], [0, .12], [.04, .12], [.05, .08], [.05, 0]], 14, hull);        // fan hub
    // exhaust pots on the rear deck
    L('z', [-2.88, sy * .29, DZ], [[0, 0], [0, .14], [.03, .14], [.03, .075], [.26, .075], [.28, .06], [.28, 0]], 14, dark);
  }
  pnOct(M, -2.10, 0, .52, .39, .10, DZ, DZ + .022, dark);                                                      // raised filler plate between the fans
  for (const sy of [-1, 1]) L('z', [-2.21, sy * .185, DZ + .022], [[0, 0], [0, .165], [.035, .165], [.035, .125], [.06, .125], [.06, 0]], 18, hull);   // coolant / oil filler caps
  L('z', [-2.79, 0, DZ], [[0, 0], [0, .13], [.02, .13], [.02, .06], [.04, .06], [.04, 0]], 14, dark);        // starter-crank cover

  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- turret (Panther G): sloped sides, inclined front plate, rear plate sloped ----
  const zf = x => 2.64 + Math.max(0, Math.min(1, (.62 - x) / 1.8)) * .06;
  L('z', [-.10, 0, DZ - .02], [[0, 0], [0, 1.00], [.06, 1.00], [.06, 0]], 28, dark);                          // turret ring / shot trap
  loftZ(M, [[.77, -1.06], [-.89, -1.17], [-1.58, -.75], [-1.58, .75], [-.89, 1.17], [.77, 1.06]],
           [[.62, -.80], [-.85, -.86], [-1.18, -.56], [-1.18, .56], [-.85, .86], [.62, .80]], DZ, (x, y) => zf(x), hull);
  // half-cylinder gun mantlet (axis along Y, flat back on the turret front plate, D-shaped ends with a recessed ring) + conical barrel boss,
  // KwK 42 L/70 and double-baffle muzzle brake
  { const cx = .74, cz = 2.31, a = .43, b = .28, hw = .76, half = (a_, b_, x0) => { const p = []; for (let k = 0; k <= 18; k++) { const t = -Math.PI / 2 + Math.PI * k / 18; p.push([cx + a_ * Math.cos(t), cz + b_ * Math.sin(t)]); } p.push([x0, cz + b_], [x0, cz - b_]); return p; };
    extrudeXZ(M, half(a, b, .60), -hw, hw, hull);
    for (const sy of [-1, 1]) {
      extrudeXZ(M, half(a * .80, b * .78, .62), sy > 0 ? hw : -hw - .014, sy > 0 ? hw + .014 : -hw, dark);          // recessed ring on the D-shaped end faces
      extrudeXZ(M, half(a * .58, b * .55, .64), sy > 0 ? hw + .014 : -hw - .026, sy > 0 ? hw + .026 : -hw - .014, hull);
    }
    for (let k = 0; k < 18; k++) { const t0 = -Math.PI / 2 + Math.PI * k / 18, t1 = -Math.PI / 2 + Math.PI * (k + 1) / 18;      // two seam beads along the curved front
      for (const yy of [-.52, .52]) M.hex8([[cx + a * Math.cos(t0), yy - .012, cz + b * Math.sin(t0)], [cx + a * Math.cos(t1), yy - .012, cz + b * Math.sin(t1)], [cx + a * Math.cos(t1), yy + .012, cz + b * Math.sin(t1)], [cx + a * Math.cos(t0), yy + .012, cz + b * Math.sin(t0)],
        [cx + (a + .008) * Math.cos(t0), yy - .012, cz + (b + .008) * Math.sin(t0)], [cx + (a + .008) * Math.cos(t1), yy - .012, cz + (b + .008) * Math.sin(t1)], [cx + (a + .008) * Math.cos(t1), yy + .012, cz + (b + .008) * Math.sin(t1)], [cx + (a + .008) * Math.cos(t0), yy + .012, cz + (b + .008) * Math.sin(t0)]], dark); }
  }
  L('x', [1.10, 0, 2.33], [[0, 0], [0, .19], [.07, .19], [.17, .15], [.25, .125], [.25, 0]], 24, hull);          // conical barrel boss on the mantlet front
  L('x', [1.34, 0, 2.33], [[0, 0], [0, .128], [.03, .128], [.03, .10], [.10, .10], [.10, 0]], 20, gun);          // barrel seal ring
  L('x', [1.10, 0, 2.33], [[0, 0], [0, .10], [3.63, .078], [3.63, 0]], 20, gun);
  L('x', [4.73, 0, 2.33], [[0, 0], [0, .075], [.03, .112], [.15, .112], [.17, .088], [.23, .088], [.25, .113], [.50, .113], [.53, .085], [.53, 0]], 16, gun);
  for (const zz of [-1, 1]) M.box(4.80, 5.20, -.12, .12, 2.33 + zz * .095 - .006, 2.33 + zz * .095 + .006, dark);   // baffle slots
  M.box(1.12, 1.19, .24, .36, 2.29, 2.36, glass);                                                              // gunner's sight aperture
  L('x', [1.14, -.47, 2.33], [[0, 0], [0, .04], [.045, .04], [.045, .025], [.06, .025], [.06, 0]], 12, dark);                          // coaxial MG port
  // commander's cupola (left rear) with 8 vision slits, flange and hatch ring; loader's hatch (right front)
  L('z', [-.71, .35, 2.665], [[0, 0], [0, .46], [.04, .46], [.04, .415], [.22, .405], [.22, .435], [.275, .435], [.275, .36], [.29, .36], [.29, 0]], 28, hull);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2; M.rectZ(-.71 + .405 * Math.cos(a), .35 + .405 * Math.sin(a), a, .035, .10, 2.745, 2.845, glass); }
  L('z', [-.71, .35, 2.955], [[0, 0], [0, .30], [.025, .30], [.025, .10], [.05, .10], [.05, 0]], 20, dark);
  M.rectZ(-.71, .35, .0, .50, .028, 2.955, 2.97, dark); M.rectZ(-.71, .35, 1.57, .50, .028, 2.955, 2.97, dark);   // MG ring cross
  L('z', [.10, -.37, 2.64], [[0, 0], [0, .26], [.035, .26], [.035, .22], [.05, .22], [.05, 0]], 24, hull);
  M.box(-.03, .06, -.37 - .02, -.37 + .02, 2.69, 2.71, dark);
  for (const sy of [-1, 1]) {
    L('y', [-.69, sy * 1.015, 2.23], [[0, 0], [0, .15], [.035 * sy, .15], [.035 * sy, 0]], 16, dark);          // crew escape hatches in the turret sides
    L('y', [-.21, sy * .985, 2.29], [[0, 0], [0, .03], [.05 * sy, .03], [.05 * sy, 0]], 8, dark);               // pistol ports, from the leaning turret side
  }
  L('z', [-1.20, 0, 2.70], [[0, 0], [0, .07], [.02, .07], [.02, 0]], 10, dark);                              // rear roof port
  M.grp = 0;
  // antenna base on the right rear deck edge
  L('z', [-1.96, -1.20, 1.90], [[0, 0], [0, .055], [.03, .055], [.03, .03], [.10, .03], [.10, 0]], 10, dark);

  // ---- tracks & running gear ----
  const C1 = [2.82, .86], R1 = .50, C2 = [-2.51, .74], R2 = .42, pts = [];
  const arc = (c, r, a0, a1, n) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
  arc(C1, R1, Math.PI / 2, -1.12, 14);                    // sprocket: over the top and the front
  pts.push([2.24, .03], [-2.10, .03]);                     // inclined run to the ground, flat ground run
  arc(C2, R2, -Math.PI * .44, -Math.PI * 1.5, 12);        // idler: up around the rear
  pts.push([-.20, 1.18], [2.00, 1.30]);                    // top run (hidden behind the skirts)
  const n = pts.length, cen = [(C1[0] + C2[0]) / 2, .62], thick = .10, outer = pts, inner = pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let nx = -tz, nz = tx; if (nx * (cen[0] - p[0]) + nz * (cen[1] - p[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * thick, p[1] + nz * thick];
  });
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? .96 : -1.63, yb = sy > 0 ? 1.63 : -.96, f = sy > 0 ? 1 : -1;
    M.belt(outer, inner, ya, yb, trk);
    for (let i = 0; i < n; i++) {                       // link ridges along the outer surface
      const a = outer[i], b = outer[(i + 1) % n], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (seg < 1e-6) continue;
      let nx = (b[1] - a[1]) / seg, nz = -(b[0] - a[0]) / seg; if (nx * ((a[0] + b[0]) / 2 - cen[0]) + nz * ((a[1] + b[1]) / 2 - cen[1]) < 0) { nx = -nx; nz = -nz; }
      const cnt = Math.max(1, Math.round(seg / .15)), h = .035;
      for (let q = 0; q < cnt; q++) {
        const t0 = (q + .15) / cnt, t1 = (q + .62) / cnt, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        M.hex8([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]], [p0[0] + nx * h, ya, p0[1] + nz * h], [p1[0] + nx * h, ya, p1[1] + nz * h], [p1[0] + nx * h, yb, p1[1] + nz * h], [p0[0] + nx * h, yb, p0[1] + nz * h]], trkR);
      }
    }
    M.box(-2.25, 2.20, ya, yb, .02, .24, trk);          // lower track run seen between the wheels
    // 8 interleaved road-wheel stations, 0.565 m pitch: odd stations carry the outer wheel row, even stations the inner row
    const RW = .40, WZ = .535;
    for (let k = 0; k < 8; k++) {
      const x = 2.05 - .565 * k, yc = sy * (k % 2 === 1 ? 1.40 : 1.20);
      L('y', [x, yc, WZ], [[-.07 * f, 0], [-.07 * f, RW, wheel], [.04 * f, RW, tyre], [.04 * f, RW - .08, tyre], [.06 * f, RW - .09, wheel], [.035 * f, .22, wheel], [.035 * f, .10, wheel], [.075 * f, .10, wheel], [.075 * f, 0, wheel]], 24, wheel);
      for (let b = 0; b < 8; b++) { const a = b * Math.PI / 4 + .2; L('y', [x + .155 * Math.cos(a), yc + .035 * f, WZ + .155 * Math.sin(a)], [[0, 0], [0, .017], [.03 * f, .017], [.03 * f, 0]], 6, dark); }   // hub bolt ring, on the flat dish (y .035)
      L('y', [x, yc + .075 * f, WZ], [[0, 0], [0, .06], [.02 * f, .06], [.02 * f, 0]], 10, dark);   // hub cap
    }
    // drive sprocket (front): disc, 10 lightening holes, 16 teeth, hub cap
    L('y', [C1[0], sy * 1.30, C1[1]], [[-.08 * f, 0], [-.08 * f, .43, wheel], [.05 * f, .43, wheel], [.05 * f, .37, dark], [.07 * f, .37, wheel], [.07 * f, .15, wheel], [.10 * f, .15, wheel], [.10 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; L('y', [C1[0] + .27 * Math.cos(a), sy * 1.30 + .06 * f, C1[1] + .27 * Math.sin(a)], [[0, 0], [0, .055], [.015 * f, .055], [.015 * f, 0]], 8, dark); }
    for (let k = 0; k < 16; k++) pnRadial(M, C1[0], C1[1], k * Math.PI / 8 + .1, .40, .50, .10, .06, sy * 1.30 - .08, sy * 1.30 + .08, wheel);
    L('y', [C1[0], sy * 1.30 + .10 * f, C1[1]], [[0, 0], [0, .10], [.03 * f, .10], [.03 * f, .05], [.05 * f, .05], [.05 * f, 0]], 14, dark);
    // idler (rear) with hub cap
    L('y', [C2[0], sy * 1.30, C2[1]], [[-.08 * f, 0], [-.08 * f, .34, wheel], [.04 * f, .34, wheel], [.04 * f, .28, dark], [.06 * f, .28, wheel], [.06 * f, .10, wheel], [.09 * f, .10, wheel], [.09 * f, 0, wheel]], 22, wheel);
    L('y', [C2[0], sy * 1.30 + .09 * f, C2[1]], [[0, 0], [0, .12], [.025 * f, .12], [.025 * f, .06], [.05 * f, .06], [.05 * f, 0]], 14, dark);
  }
  return M;
}

function p4NZ(x) { return 1.01 + (2.75 - x) * .3093; }                      // upper nose plate (~17 deg): Z 1.01 @ X 2.75 -> 1.31 @ X 1.78
function p4OnNose(M, x0, x1, y0, y1, th, m) {                               // slab lying on the sloped upper nose plate
  const a = p4NZ(x0), b = p4NZ(x1);
  M.hex8([[x0, y0, a], [x1, y0, b], [x1, y1, b], [x0, y1, a], [x0, y0, a + th], [x1, y0, b + th], [x1, y1, b + th], [x0, y1, a + th]], m);
}
function bar(M, a, b, w, m) {          // square-section bar from a to b
  const d = nrm(sub(b, a)), ref = Math.abs(d[0]) < .9 ? [1, 0, 0] : [0, 1, 0], u = nrm(cross(d, ref)), v = nrm(cross(d, u)), h = w / 2, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const mk = p => c.map(([s, t]) => [p[0] + (u[0] * s + v[0] * t) * h, p[1] + (u[1] * s + v[1] * t) * h, p[2] + (u[2] * s + v[2] * t) * h]);
  M.hex8(mk(a).concat(mk(b)), m);
}
function v120Bore(M, K, x, y, z, cal) { M.lathe('x', [x - .001, y, z], [[0, 0], [0, cal / 2], [.006, cal / 2], [.006, 0]], 16, K.black); }

function p4Wheel(M, x, yc, z, f, wheel, tyre, dark, L) {                     // double steel-tyred road wheel (two rubber bands, grooved centre, dished outer disc, 8 slots, hub cap)
  L('y', [x, yc, z], [[-.12 * f, 0], [-.12 * f, .20, wheel], [-.12 * f, .235, tyre], [-.045 * f, .235, tyre], [-.045 * f, .215, wheel], [.045 * f, .215, wheel], [.045 * f, .235, tyre],
    [.12 * f, .235, tyre], [.12 * f, .195, tyre], [.10 * f, .185, wheel], [.075 * f, .16, wheel], [.075 * f, .065, wheel], [.10 * f, .065, wheel], [.10 * f, 0, wheel]], 26, wheel);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + .2, y0 = yc + .097 * f, y1 = yc + .11 * f;
    pnRadial(M, x, z, a, .105, .17, .034, .05, Math.min(y0, y1), Math.max(y0, y1), dark);
    L('y', [x + .085 * Math.cos(a + Math.PI / 8), yc + .108 * f, z + .085 * Math.sin(a + Math.PI / 8)], [[0, 0], [0, .012], [.012 * f, .012], [.012 * f, 0]], 5, dark);
  }
  L('y', [x, yc + .10 * f, z], [[0, 0], [0, .05], [.025 * f, .05], [.025 * f, .025], [.04 * f, .025], [.04 * f, 0]], 10, dark);
}
function buildPanzer4b(paint, opt = {}) {   // v124: opt.cmd → Pz.Bef.Wg. IV (Ausf. F1 drawing: short 7.5 cm L/24, antennas)
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([20, 26, 30], { spec: .8, shadow: false, noise: 0 }), rust = M.mat([92, 70, 52], { shadow: false, noise: 1.0 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = .92, RZ = 1.67, FZ = 1.26, TY = .067, FW = 1.42;                    // hull half-width, roof height, fender height, turret axis offset, fender outer edge

  // ---- hull: tub + superstructure (one block), sloped upper nose plate, vertical lower nose ----
  extrudeXZ(M, [[-2.46, .44], [-2.46, 1.55], [-2.36, 1.605], [-2.20, 1.622], [-1.20, 1.668], [1.70, RZ], [1.78, 1.62], [1.78, .44]], -HW, HW, hull);
  extrudeXZ(M, [[1.78, .44], [1.78, 1.31], [2.75, 1.01], [2.75, .44]], -HW, HW, hull);
  M.box(1.70, 1.88, -HW - .02, HW + .02, 1.60, RZ, dark);                            // roof-front ledge
  for (const yy of [.62, -.62]) {                                                    // lower nose: tow shackle brackets
    M.box(2.74, 2.79, yy - .16, yy + .16, .58, .90, dark);
    L('x', [2.79, yy, .74], [[0, 0], [0, .045], [.05, .045], [.05, 0]], 10, dark);
    M.box(2.75, 2.80, yy + .09 - .02, yy + .09 + .02, .53, .74, dark);
  }
  for (const yy of [-.69, .69]) {                                                    // brake inspection hatches (frame + domed cover)
    p4OnNose(M, 2.05, 2.65, yy - .20, yy + .20, .020, dark);
    p4OnNose(M, 2.09, 2.60, yy - .16, yy + .16, .045, hull);
    p4OnNose(M, 2.20, 2.48, yy - .08, yy + .08, .075, hull);
  }
  p4OnNose(M, 1.92, 2.64, -.40, .24, .018, dark);                                  // transmission access hatch
  p4OnNose(M, 1.97, 2.59, -.35, .19, .036, hull);
  p4OnNose(M, 2.28, 2.58, -.30, .13, .048, dark);                                  // handle recess
  // superstructure front plate: driver's visor (left), bow MG ball mount (right)
  M.box(1.78, 1.90, .17, .65, 1.23, 1.45, hull);
  M.box(1.89, 1.905, .21, .61, 1.28, 1.345, glass);
  M.box(1.78, 1.91, .17, .19, 1.23, 1.45, dark); M.box(1.78, 1.91, .63, .65, 1.23, 1.45, dark);
  L('x', [1.78, -.50, 1.41], [[0, 0], [0, .155], [.03, .155], [.03, .12], [.075, .12], [.12, .085], [.12, 0]], 20, dark);
  L('x', [1.88, -.50, 1.41], [[0, 0], [0, .075], [.05, .075], [.07, .055], [.30, .028], [.30, 0]], 14, hull);
  for (const [yy, zz] of [[-.50 - .13, 1.51], [-.50 + .13, 1.51], [-.50 - .13, 1.31], [-.50 + .13, 1.31]]) L('x', [1.78, yy, zz], [[0, 0], [0, .014], [.012, .014], [.012, 0]], 6, dark);
  L('x', [1.78, -.10, 1.47], [[0, 0], [0, .03], [.02, .03], [.02, 0]], 8, dark);   // small port in the plate
  // roof hatches: driver (left) / radio operator (right): rounded cover, hinged hatch with periscope hood
  for (const yy of [-.62, .62]) {
    pnOct(M, 1.33, yy, .25, .29, .08, RZ, RZ + .02, dark);
    pnOct(M, 1.33, yy, .22, .26, .07, RZ + .02, RZ + .035, hull);
    L('z', [1.35, yy, RZ + .035], [[0, 0], [0, .115], [.027, .115], [.027, .085], [.039, .085], [.039, 0]], 16, hull);
    M.box(1.17, 1.25, yy - .04, yy + .04, RZ + .035, RZ + .062, dark);
  }
  // ---- fenders (diamond plate): flat top at Z 1.30, curved/sloped front mudguard, sloped rear ramp ----
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? HW : -FW, yb = sy > 0 ? FW : -HW;
    M.box(-2.46, 2.58, ya, yb, FZ - .035, FZ, hull);
    M.hex8([[2.58, ya, FZ], [2.74, ya, FZ - .035], [2.74, ya, FZ - .075], [2.58, ya, FZ - .035], [2.58, yb, FZ], [2.74, yb, FZ - .035], [2.74, yb, FZ - .075], [2.58, yb, FZ - .035]], hull);
    M.hex8([[2.74, ya, FZ - .035], [2.93, ya, .975], [2.90, ya, .945], [2.72, ya, FZ - .075], [2.74, yb, FZ - .035], [2.93, yb, .975], [2.90, yb, .945], [2.72, yb, FZ - .075]], hull);
    { const ra = sy > 0 ? .86 : -FW, rb = sy > 0 ? FW : -.86;
      M.hex8([[-2.46, ra, FZ], [-3.00, ra, .995], [-3.00, ra, .955], [-2.46, ra, FZ - .035], [-2.46, rb, FZ], [-3.00, rb, .995], [-3.00, rb, .955], [-2.46, rb, FZ - .035]], hull); }   // rear ramp plate
    for (const yy of [sy > 0 ? HW + .005 : -HW - .025, sy > 0 ? FW - .025 : -FW])                                                            // triangular end gussets
      extrudeXZ(M, [[-2.46, FZ], [-3.00, .99], [-2.96, .94], [-2.46, .94]], yy, yy + .025, dark);
    extrudeXZ(M, [[2.60, FZ + .03], [2.76, FZ - .01], [2.93, .975], [2.60, .94]], sy > 0 ? FW - .025 : -FW, sy > 0 ? FW : -FW + .025, dark);          // front gusset
  }
  // ---- front fenders: left Notek lamp (ball head on a stalk), right head-lamp box + conduit (both at |Y| ~1.07) ----
  L('z', [2.10, 1.07, FZ], [[0, 0], [0, .05], [.03, .05], [.03, .022], [.13, .022], [.13, 0]], 10, dark);
  L('y', [2.10, 1.07, FZ + .19], [[-.075, 0], [-.075, .06], [-.04, .088], [.04, .088], [.075, .06], [.075, 0]], 16, dark);
  L('x', [2.10 + .09, 1.07, FZ + .19], [[0, 0], [0, .07], [-.012, .075], [-.012, 0]], 14, glass);
  M.box(2.02, 2.20, 1.07 - .09, 1.07 + .09, FZ + .188, FZ + .193, dark);
  M.box(2.04, 2.20, -1.14, -1.00, FZ, FZ + .17, dark);
  M.box(2.195, 2.21, -1.12, -1.02, FZ + .04, FZ + .14, glass);
  M.box(2.06, 2.18, -1.09, -1.05, FZ + .17, FZ + .20, dark);
  L('x', [1.80, -1.20, FZ + .035], [[0, 0], [0, .022], [.60, .022], [.60, 0]], 8, dark);
  for (const px of [1.95, 2.25]) M.box(px - .015, px + .015, -1.225, -1.175, FZ, FZ + .06, dark);
  // ---- hull side details (both sides): X-braced vision cover, inspection plate, rivet rows, rear air louvres ----
  const bar = (y, y1, p, q, w, m) => {                                                // thin diagonal bar in the XZ plane, Y y..y1
    let dx = q[0] - p[0], dz = q[1] - p[1]; const l = Math.hypot(dx, dz); dx = dx / l * w / 2; dz = dz / l * w / 2;
    const A = [p[0] - dz, p[1] + dx], B = [p[0] + dz, p[1] - dx], C = [q[0] + dz, q[1] - dx], D = [q[0] - dz, q[1] + dx];
    M.hex8([[A[0], y, A[1]], [B[0], y, B[1]], [C[0], y, C[1]], [D[0], y, D[1]], [A[0], y1, A[1]], [B[0], y1, B[1]], [C[0], y1, C[1]], [D[0], y1, D[1]]], m);
  };
  for (const sy of [-1, 1]) {
    const SW = 1.17, e = sy * HW, o = (t) => sy * (HW + t), lo = (t) => Math.min(e, o(t)), hi = (t) => Math.max(e, o(t)), eS = sy * SW, oS = (t) => sy * (SW + t), loS = (t) => Math.min(eS, oS(t)), hiS = (t) => Math.max(eS, oS(t));   // front part: hull wall at HW, sponson wall (behind X=.87) at SW
    M.box(1.23, 1.55, lo(.03), hi(.03), 1.29, 1.47, hull);                               // raised frame of the front vision cover
    M.box(1.255, 1.525, lo(.036), hi(.036), 1.31, 1.45, dark);
    bar(Math.min(o(.036), o(.046)), Math.max(o(.036), o(.046)), [1.255, 1.31], [1.525, 1.45], .022, hull);
    bar(Math.min(o(.036), o(.046)), Math.max(o(.036), o(.046)), [1.255, 1.45], [1.525, 1.31], .022, hull);
    for (const [xx, zz] of [[1.30, 1.34], [1.48, 1.34], [1.30, 1.42], [1.48, 1.42]]) M.box(xx - .008, xx + .008, lo(.05), hi(.05), zz - .008, zz + .008, dark);
    M.box(.30, .83, loS(.014), hiS(.014), 1.44, 1.62, hull);                              // square inspection plate behind the front cover
    M.box(.315, .815, loS(.02), hiS(.02), 1.455, 1.605, dark);
    for (const zz of [1.29, 1.54]) { M.box(1.04 - .011, 1.04 + .011, lo(.012), hi(.012), zz - .011, zz + .011, dark); for (const xx of [.55, .12, -.39, -.74, -.92, -1.45, -1.95]) M.box(xx - .011, xx + .011, loS(.012), hiS(.012), zz - .011, zz + .011, dark); }   // rivets
    // rear engine-compartment air louvres: four framed cells with two slots each
    for (const [xa, xb] of [[-1.27, -1.07], [-1.64, -1.31], [-1.99, -1.67], [-2.37, -2.03]]) {
      M.box(xa, xb, loS(.012), hiS(.012), 1.265, 1.415, dark);
      M.box(xa + .012, xb - .012, loS(.02), hiS(.02), 1.335, 1.402, grille);
      M.box(xa + .012, xb - .012, loS(.02), hiS(.02), 1.277, 1.317, grille);
      for (let k = 1; k < 5; k++) { const zz = 1.335 + k * .0155; M.box(xa + .012, xb - .012, loS(.024), hiS(.024), zz - .003, zz + .003, hull); }
    }
    M.box(-1.03, -.98, loS(.016), hiS(.016), 1.265, 1.415, dark);
  }
  // ---- engine deck (ref. views): two louvre fields beside the turret-bin, access plates, round roof plates ----
  for (const [x0, x1, ya, yb] of [[-1.95, -1.35, -.92, -.41], [-2.02, -1.35, .55, .88]]) {
    M.box(x0, x1, ya, yb, 1.62, 1.68, dark);
    M.box(x0 + .02, x1 - .02, ya + .02, yb - .02, 1.68, 1.70, grille);
    const n = 4, bw = (x1 - x0 - .08) / n;
    for (let k = 0; k < n; k++) { const xx = x0 + .04 + k * bw; M.box(xx + bw * .22, xx + bw * .22 + .03, ya + .02, yb - .02, 1.70, 1.725, hull); M.box(xx + bw * .62, xx + bw * .62 + .03, ya + .02, yb - .02, 1.70, 1.725, hull); }
  }
  M.box(-2.33, -1.99, -.92, -.41, 1.60, 1.645, dark); M.box(-2.31, -2.01, -.90, -.43, 1.645, 1.66, hull);       // right access plate
  M.box(-2.34, -1.77, -.32, -.02, 1.60, 1.640, dark); M.box(-2.32, -1.79, -.30, -.04, 1.640, 1.655, hull);      // centre access plate + handle
  M.box(-2.12, -2.00, -.20, -.14, 1.655, 1.668, dark);
  pnOct(M, -1.87, .16, .10, .12, .03, 1.62, 1.665, dark); pnOct(M, -1.87, .16, .08, .10, .025, 1.665, 1.68, hull);   // small raised hatch
  for (const yy of [-.82, .81]) { L('z', [-1.20, yy, RZ + .002], [[0, 0], [0, .075], [.012, .075], [.012, 0]], 14, dark); }   // round bolted plates (antenna socket on the right)
  M.box(-2.40, -2.30, -.88, .88, 1.575, 1.62, dark);
  // ---- rear: plate, muffler, tail pipe, tow hooks, idler cranks ----
  M.box(-2.50, -2.46, -.90, .90, .62, 1.28, dark);
  for (const yy of [-.55, .55]) { M.box(-2.50, -2.46, yy - .2, yy + .2, .70, 1.05, hull); }
  for (const yy of [-.30, .30]) L('x', [-2.50, yy, .66], [[0, 0], [0, .04], [-.08, .04], [-.08, 0]], 8, dark);
  for (const yy of [-.70, .70]) { M.box(-2.60, -2.46, yy - .04, yy + .04, .66, .74, dark); L('x', [-2.60, yy, .70], [[0, 0], [0, .05], [-.06, .05], [-.06, 0]], 10, dark); }
  L('y', [-2.57, -.90, 1.04], [[0, 0], [0, .12], [.03, .14], [.10, .14], [1.10, .14], [1.17, .14], [1.20, .12], [1.20, 0]], 22, dark);   // muffler
  for (const yy of [-.60, -.10, .22]) M.box(-2.60, -2.56, yy - .02, yy + .02, .90, 1.20, dark);
  L('x', [-2.57, -.14, 1.20], [[0, 0], [0, .05], [-.08, .05], [-.16, .08], [-.20, .08], [-.20, 0]], 14, dark);        // tail pipe
  for (const sy of [-1, 1]) {
    M.box(-2.52, -2.40, sy * 1.0 - .06, sy * 1.0 + .06, .50, .85, dark);              // idler crank arm blocks
  }
  M.grp = 1;   // v182: turret group (hull-mounted antennas switch back below)
  // ---- turret (axis offset .067 to the left): ONE sloped hexagonal frustum (front, flanks and sides all lean inwards), bolted front plate + mantlet, gun, cupola, rear stowage bin ----
  const TB = [[.80, .80], [-.15, 1.025], [-.93, .90], [-1.15, .58]], TR = [[.66, .66], [-.15, .72], [-.93, .603], [-1.15, .57]];     // half plan (front corner -> rear), base at RZ / roof edge
  const zpts = [[.66, 2.24], [-.15, 2.36], [-.45, 2.372], [-.90, 2.335], [-1.76, 2.25], [-2.0, 2.235]];
  const zf = x => { if (x >= zpts[0][0]) return zpts[0][1]; for (let i = 0; i + 1 < zpts.length; i++) if (x >= zpts[i + 1][0]) { const t = (x - zpts[i][0]) / (zpts[i + 1][0] - zpts[i][0]); return zpts[i][1] + (zpts[i + 1][1] - zpts[i][1]) * t; } return zpts[zpts.length - 1][1]; };
  const tp = a => a.map(([x, y]) => [x, y + TY]);
  const full = h => h.map(([x, y]) => [x, -y]).concat(h.slice().reverse());
  L('z', [-.10, TY, RZ - .01], [[0, 0], [0, .86], [.04, .86], [.04, .80], [.10, .80], [.10, 0]], 30, dark);                  // turret ring / shot trap
  loftZ(M, tp(full(TB)), tp(full(TR)), RZ, (x, y) => zf(x), hull);
  // face helpers: point on half-plan face i at (s along, f up) ; plates / bars lying on it
  const fpt = (i, s, f) => {
    const b0 = TB[i], b1 = TB[i + 1], r0 = TR[i], r1 = TR[i + 1];
    const bx = b0[0] + (b1[0] - b0[0]) * s, by = b0[1] + (b1[1] - b0[1]) * s, rx = r0[0] + (r1[0] - r0[0]) * s, ry = r0[1] + (r1[1] - r0[1]) * s, zr = zf(r0[0]) + (zf(r1[0]) - zf(r0[0])) * s;
    return [bx + (rx - bx) * f, by + (ry - by) * f, RZ + (zr - RZ) * f];
  };
  const plateQ = (i, q, th, sy, m) => {                                               // q: four (s,f) corners in order
    const P = q.map(([s, f]) => fpt(i, s, f)), u = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], v = [P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(t => t / l); if (n[1] < 0) n = n.map(t => -t);
    const W = (p, k) => [p[0] + n[0] * th * k, sy * (p[1] + n[1] * th * k) + TY, p[2] + n[2] * th * k];
    M.hex8([...P.map(p => W(p, -.4)), ...P.map(p => W(p, 1))], m);
  };
  const plate = (i, s0, s1, f0, f1, th, sy, m) => plateQ(i, [[s0, f0], [s1, f0], [s1, f1], [s0, f1]], th, sy, m);
  const fbar = (i, sa, fa, sb, fb, w, Ls, Hf, th, sy, m) => {                          // thin diagonal bar in face space (Ls, Hf = face width / height in metres)
    let dx = (sb - sa) * Ls, dz = (fb - fa) * Hf; const l = Math.hypot(dx, dz); const px = -dz / l * w / 2 / Ls, pz = dx / l * w / 2 / Hf;
    plateQ(i, [[sa - px, fa - pz], [sa + px, fa + pz], [sb + px, fb + pz], [sb - px, fb - pz]], th, sy, m);
  };
  for (const sy of [-1, 1]) {
    // --- front flank (face 0): X-braced vision-flap cover, oval ventilator visor on the roof edge
    plate(0, .50, .90, .36, .66, .020, sy, hull); plate(0, .53, .87, .39, .63, .026, sy, dark); plate(0, .62, .78, .495, .525, .034, sy, dark);
    fbar(0, .53, .39, .87, .63, .016, .98, .65, .034, sy, hull); fbar(0, .53, .63, .87, .39, .016, .98, .65, .034, sy, hull);
    // --- side wall (face 1): door with two vision flaps, hinge rows, roof-edge cover strip
    plate(1, .115, .87, .13, .76, .016, sy, hull);
    plate(1, .455, .465, .13, .76, .022, sy, dark);
    plate(1, .17, .41, .36, .59, .024, sy, dark); plate(1, .18, .40, .375, .575, .030, sy, hull); plate(1, .22, .36, .445, .475, .036, sy, dark);
    plate(1, .58, .71, .40, .57, .024, sy, dark); plate(1, .595, .695, .415, .555, .030, sy, hull);
    plate(1, .04, .10, .15, .70, .022, sy, dark); plate(1, .88, .95, .15, .70, .022, sy, dark);
    plate(1, .06, .88, .865, .965, .030, sy, hull); plate(1, .06, .88, .865, .885, .036, sy, dark);
    for (const [ss, ff] of [[.13, .21], [.80, .21], [.13, .68], [.80, .68]]) plate(1, ss - .012, ss + .012, ff - .02, ff + .02, .030, sy, dark);
    // --- rear flank (face 2): small oval cover
    plate(2, .25, .55, .42, .60, .020, sy, dark);
    pnOct(M, .17, TY + sy * .70, .15, .04, .025, 2.295, 2.355, hull);                // oval vision visor on the roof edge
  }
  // front face (leans back): bolted front plate, mantlet surround, vision-flap octagons on the facets
  const fX = z => .80 - .14 * (z - RZ) / (2.24 - RZ);
  const fplate = (y0, y1, z0, z1, th, m) => M.hex8([[fX(z0) - .004, y0 + TY, z0], [fX(z0) - .004, y1 + TY, z0], [fX(z1) - .004, y1 + TY, z1], [fX(z1) - .004, y0 + TY, z1],
                                                   [fX(z0) + th, y0 + TY, z0], [fX(z0) + th, y1 + TY, z0], [fX(z1) + th, y1 + TY, z1], [fX(z1) + th, y0 + TY, z1]], m);
  fplate(-.38, .38, 1.78, 2.22, .030, dark); fplate(-.365, .365, 1.795, 2.205, .042, hull);
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? .47 : -.63, yb = sy > 0 ? .63 : -.47;
    fplate(ya, yb, 1.94, 2.17, .020, dark); fplate(ya + .015, yb - .015, 1.955, 2.155, .028, hull); fplate(ya + .04, yb - .04, 2.00, 2.11, .034, dark);
    fplate(sy * .405 - .012, sy * .405 + .012, 1.80, 2.22, .036, dark);               // chamfer posts beside the front plate
  }
  // roof plate edge lip over the front
  fplate(-.66, .66, 2.215, 2.255, .030, dark);
  if (!opt.cmd) {
  // mantlet block, cylindrical recoil guard, barrel
  M.box(.74, 1.34, TY - .20, TY + .20, 1.865, 2.15, hull);
  M.box(.76, 1.30, TY - .18, TY + .18, 2.15, 2.18, dark);
  L('x', [.83, TY, 2.06], [[0, 0], [0, .135], [.45, .135], [.47, .115], [.47, 0]], 22, hull);
  L('x', [1.28, TY, 2.06], [[0, 0], [0, .105], [.54, .105], [.56, .08], [.56, 0]], 20, gun);
  L('x', [1.84, TY, 2.06], [[0, 0], [0, .065], [1.28, .065], [1.28, 0]], 16, gun);
  L('x', [1.70, TY, 2.06], [[0, 0], [0, .108], [.04, .108], [.04, 0]], 18, dark);
  L('x', [3.02, TY, 2.06], [[0, 0], [0, .065], [.10, .075], [.19, .075], [.19, 0]], 14, gun);                // brake neck
  {                                                                                                  // muzzle brake: two octagonal baffle chambers joined by a bridge
    M.prismXY([[3.38, -.11], [3.34, -.135], [3.25, -.135], [3.20, -.09], [3.20, .09], [3.25, .135], [3.34, .135], [3.38, .11]].map(([x, y]) => [x, y + TY]), 1.95, 2.17, gun);
    M.prismXY([[3.44, -.11], [3.48, -.135], [3.57, -.135], [3.62, -.09], [3.62, .09], [3.57, .135], [3.48, .135], [3.44, .11]].map(([x, y]) => [x, y + TY]), 1.95, 2.17, gun);
    M.box(3.36, 3.46, TY - .10, TY + .10, 1.975, 2.145, gun);
    for (const sy of [-1, 1]) for (const [xa, xb] of [[3.23, 3.34], [3.48, 3.59]]) M.box(xa, xb, sy > 0 ? TY + .1355 : TY - .1385, sy > 0 ? TY + .1385 : TY - .1355, 1.99, 2.13, dark);
    M.box(3.605, 3.625, TY - .07, TY + .07, 1.99, 2.13, dark);
    M.box(3.20, 3.215, TY - .07, TY + .07, 1.99, 2.13, dark); }
  // mantlet front: bolted frame, coax MG (right), gunner's sight (left)
  for (const [dy, dz] of [[-.19, .08], [.19, .08], [-.19, -.08], [.19, -.08]]) L('x', [1.34, TY + dy, 2.06 + dz], [[0, 0], [0, .014], [.012, .014], [.012, 0]], 6, dark);
  L('x', [1.34, TY - .30 + .10, 2.06 + .005], [[0, 0], [0, .03], [.04, .03], [.04, 0]], 10, dark);
  L('x', [1.34, TY - .205, 2.06], [[0, 0], [0, .042], [.02, .042], [.02, .018], [.18, .018], [.18, 0]], 10, gun);
  } else {
    // F1 drawing: external box mantlet X .74 … 1.02, recoil sleeve to 1.60, L/24 barrel to the muzzle at X 2.03 (axis Z 2.06)
    M.box(.74, 1.02, TY - .24, TY + .24, 1.86, 2.20, hull); M.box(.76, 1.00, TY - .22, TY + .22, 2.20, 2.22, dark);
    L('x', [1.02, TY, 2.06], [[0, 0], [0, .105], [.58, .100], [.58, .072], [.60, .072], [.60, 0]], 20, gun);
    L('x', [1.60, TY, 2.06], [[0, 0], [0, .065], [.38, .062], [.38, .075], [.43, .075], [.43, 0]], 18, gun); v120Bore(M, { black: dark }, 2.03, TY, 2.06, .075);
    for (const [dy, dz] of [[-.19, .10], [.19, .10], [-.19, -.10], [.19, -.10]]) L('x', [1.02, TY + dy, 2.06 + dz], [[0, 0], [0, .014], [.012, .014], [.012, 0]], 6, dark);
    L('x', [1.02, TY - .17, 2.02], [[0, 0], [0, .04], [.03, .04], [.03, .018], [.16, .018], [.16, 0]], 10, gun);        // coax MG
    L('x', [1.02, TY + .15, 2.10], [[0, 0], [0, .03], [.02, .03], [.02, 0]], 10, dark);                                  // sight aperture
    // command antennas: star antenna on the rear deck (left), rod mast base front right (the rod itself is drawn live)
    M.grp = 0; v5Rod(M, [-2.10, .62, 1.67], [-2.10, .62, 2.55], .016, dark, 5);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; v5Rod(M, [-2.10, .62, 2.55], [-2.10 + .16 * Math.cos(a), .62 + .16 * Math.sin(a), 2.70], .006, dark, 3); }
    L('z', [-2.10, .62, 1.67], [[0, 0], [0, .06], [.08, .06], [.08, 0]], 10, dark); L('z', [.62, -.70, 1.67], [[0, 0], [0, .05], [.10, .05], [.10, 0]], 10, dark); M.grp = 1;
  }
  // roof: loader's hatch (right front), commander's cupola, round roof plate, rear stowage bin
  { const hz = zf(.17);
    L('z', [.17, TY - .265, hz - .01], [[0, 0], [0, .15], [.03, .15], [.03, .125], [.05, .125], [.05, 0]], 18, hull);
    M.box(.04, .09, TY - .265 - .018, TY - .265 + .018, hz + .04, hz + .06, dark);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + .3; L('z', [.17 + .135 * Math.cos(a), TY - .265 + .135 * Math.sin(a), hz - .01], [[0, 0], [0, .014], [.012, .014], [.012, 0]], 5, dark); } }
  L('z', [-.33, TY + .415, zf(-.33) - .01], [[0, 0], [0, .125], [.015, .125], [.035, .105], [.055, .085], [.055, 0]], 18, hull);
  { const cx = -.68, cz = zf(-.68);                                                                      // cupola: base ring, body, hood, hatch
    L('z', [cx, TY, cz - .01], [[0, 0], [0, .41], [.04, .41], [.04, .38], [.13, .38], [.13, .365], [.22, .365], [.22, .345], [.245, .345], [.245, .335], [.26, .335], [.26, 0]], 30, hull);
    for (let k = 0; k < 5; k++) { const a = Math.PI * (.62 + k * .19); M.rectZ(cx + .372 * Math.cos(a), TY + .372 * Math.sin(a), a, .035, .08, cz + .10, cz + .19, glass); }
    L('z', [cx, TY, cz + .25], [[0, 0], [0, .285], [.015, .285], [.015, .255], [.03, .255], [.03, 0]], 26, dark);
    M.rectZ(cx, TY, 0, .56, .022, cz + .28, cz + .29, dark);
    for (const yy of [-.30, .30]) M.box(cx - .05, cx + .05, TY + yy - .03, TY + yy + .03, cz + .28, cz + .31, dark);
    L('z', [cx + .12, TY, cz + .28], [[0, 0], [0, .06], [.016, .06], [.016, 0]], 10, hull); }
  { const bin = [[-1.15, -.57], [-1.50, -.545], [-1.67, -.41], [-1.76, -.21], [-1.78, 0], [-1.76, .21], [-1.67, .41], [-1.50, .545], [-1.15, .57]];
    loftZ(M, tp(bin), tp(bin), 1.76, (x, y) => zf(x), hull);
    M.box(-1.62, -1.20, TY - .40, TY + .40, 1.64, 1.765, dark);                                        // bin ledge
    for (const yy of [-.30, 0, .30]) M.box(-1.795, -1.765, TY + yy - .04, TY + yy + .04, 1.90, 2.10, dark);
    for (const sy of [-1, 1]) { M.box(-1.46, -1.17, TY + sy * .572 - .006 - (sy > 0 ? 0 : .0), TY + sy * .572 + .006, 2.10, 2.17, dark); M.box(-1.20, -1.00, TY + sy * .58 - .006, TY + sy * .58 + .006, 2.10, 2.17, dark); }
    for (const yy of [-.42, .42]) L('x', [-1.70, TY + yy, 2.12], [[0, 0], [0, .05], [-.03, .05], [-.03, 0]], 8, dark); }
  M.grp = 0;
  // ---- widened superstructure (sponson): behind X=.87 the upper hull flares out over the tracks to |Y| 1.17 (front corners cut diagonally), flat roof, vertical outer walls ----
  { const SW = 1.17, A = [[1.70, -HW], [.87, -SW], [-1.2, -SW], [-2.2, -SW], [-2.44, -SW], [-2.44, SW], [-2.2, SW], [-1.2, SW], [.87, SW], [1.70, HW]];
    const rz = x => x > -1.2 ? 1.668 : x > -2.2 ? 1.668 - (-1.2 - x) * .046 : 1.622 - (-2.2 - x) * .07;
    loftZ(M, A, A, FZ - .02, (x, y) => rz(x), hull);
    M.box(-2.44, -2.40, -SW, SW, 1.30, 1.58, dark);                                                    // rear edge strip
    // lower hull side filler: closes the gap between the hull tub and the track
    for (const sy of [-1, 1]) M.box(-2.30, 2.20, sy > 0 ? HW - .01 : -1.045, sy > 0 ? 1.045 : -HW + .01, .50, FZ, hull);
  }
  // antenna base on the right rear corner of the shelf
  L('z', [-1.20, -.82, RZ + .002], [[0, 0], [0, .04], [.025, .04], [.025, .026], [.055, .026], [.055, 0]], 10, dark);

  // ---- tracks & running gear ----
  const C1 = [2.39, .777], R1 = .41, C2 = [-2.40, .573], R2 = .40, pts = [];
  const arc = (c, r, a0, a1, n) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
  arc(C1, R1, Math.PI / 2, -1.85, 16);                      // sprocket: over the top and the nose
  pts.push([2.02, .02], [-2.05, .02]);                      // down to the ground, flat run
  arc(C2, R2, -Math.PI * .44, -Math.PI * 1.5, 12);          // idler: up around the rear
  pts.push([-2.00, 1.04], [-1.55, 1.10], [1.80, 1.12]);    // top run (well below the fender plate)
  const n = pts.length, cen = [0, .62], thick = .085, outer = pts, inner = pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let nx = -tz, nz = tx; if (nx * (cen[0] - p[0]) + nz * (cen[1] - p[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * thick, p[1] + nz * thick];
  });
  const WX = [1.85, 1.355, .859, .352, -.164, -.670, -1.177, -1.677], WZ = .31, RZs = [.95, .95, .95, .90], RX = [1.43, .52, -.50, -1.53];
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? 1.04 : -1.44, yb = sy > 0 ? 1.44 : -1.04, f = sy > 0 ? 1 : -1;
    M.belt(outer, inner, ya, yb, trk);
    for (let i = 0; i < n; i++) {                           // link plates + guide horns along the outer surface (pitch 0.12)
      const a = outer[i], b = outer[(i + 1) % n], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (seg < 1e-6) continue;
      let nx = (b[1] - a[1]) / seg, nz = -(b[0] - a[0]) / seg; if (nx * ((a[0] + b[0]) / 2 - cen[0]) + nz * ((a[1] + b[1]) / 2 - cen[1]) < 0) { nx = -nx; nz = -nz; }
      const cnt = Math.max(1, Math.round(seg / .12)), h = .03;
      for (let q = 0; q < cnt; q++) {
        const t0 = (q + .12) / cnt, t1 = (q + .62) / cnt, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        M.hex8([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]], [p0[0] + nx * h, ya, p0[1] + nz * h], [p1[0] + nx * h, ya, p1[1] + nz * h], [p1[0] + nx * h, yb, p1[1] + nz * h], [p0[0] + nx * h, yb, p0[1] + nz * h]], trkR);
        const tm = (t0 + t1) / 2 - .08 / cnt, pm = [a[0] + (b[0] - a[0]) * tm, a[1] + (b[1] - a[1]) * tm], yc2 = (ya + yb) / 2, hh = .055;       // central guide horn
        M.hex8([[pm[0] - .014 * (b[0] - a[0]) / seg, yc2 - .022, pm[1] - .014 * (b[1] - a[1]) / seg], [pm[0] + .014 * (b[0] - a[0]) / seg, yc2 - .022, pm[1] + .014 * (b[1] - a[1]) / seg],
                [pm[0] + .014 * (b[0] - a[0]) / seg, yc2 + .022, pm[1] + .014 * (b[1] - a[1]) / seg], [pm[0] - .014 * (b[0] - a[0]) / seg, yc2 + .022, pm[1] - .014 * (b[1] - a[1]) / seg],
                [pm[0] - .014 * (b[0] - a[0]) / seg + nx * hh, yc2 - .022, pm[1] - .014 * (b[1] - a[1]) / seg + nz * hh], [pm[0] + .014 * (b[0] - a[0]) / seg + nx * hh, yc2 - .022, pm[1] + .014 * (b[1] - a[1]) / seg + nz * hh],
                [pm[0] + .014 * (b[0] - a[0]) / seg + nx * hh, yc2 + .022, pm[1] + .014 * (b[1] - a[1]) / seg + nz * hh], [pm[0] - .014 * (b[0] - a[0]) / seg + nx * hh, yc2 + .022, pm[1] - .014 * (b[1] - a[1]) / seg + nz * hh]], trk);
      }
    }
    // eight double road wheels
    for (let k = 0; k < 8; k++) p4Wheel(M, WX[k], sy * 1.24, WZ, f, wheel, tyre, dark, L);
    // bogie brackets (leaf-spring frames above each pair) + spring housings between the wheels
    for (let k = 0; k < 8; k += 2) {
      const xc = (WX[k] + WX[k + 1]) / 2;
      M.box(xc - .16, xc + .16, sy > 0 ? 1.04 : -1.14, sy > 0 ? 1.14 : -1.04, .56, .74, dark);
      M.box(xc - .13, xc + .13, sy * 1.15 - .015, sy * 1.15 + .015, .58, .72, wheel);
      for (const sx of [-.11, .11]) L('y', [xc + sx, sy * 1.14, .66], [[0, 0], [0, .03], [.012 * sy, .03], [.012 * sy, 0]], 6, dark);
      L('x', [xc - .25, sy * 1.13, .44], [[0, 0], [0, .06], [.50, .06], [.50, 0]], 10, dark);
      M.box(xc - .25, xc + .25, sy > 0 ? 1.05 : -1.17, sy > 0 ? 1.17 : -1.05, .40, .47, dark);
    }
    // four return rollers + two support stubs
    for (let k = 0; k < 4; k++) {
      const z = RZs[k], x = RX[k];
      L('y', [x, sy * 1.04, z], [[0, 0], [0, .06], [.20 * sy, .06], [.20 * sy, .045]], 10, dark);
      L('y', [x, sy * 1.14, z], [[-.05 * f, 0], [-.05 * f, .105, tyre], [.05 * f, .105, tyre], [.05 * f, .08, wheel], [.07 * f, .075, wheel], [.07 * f, 0, wheel]], 18, tyre);
      L('y', [x, sy * 1.14 + .06 * f, z], [[0, 0], [0, .04], [.02 * f, .04], [.02 * f, 0]], 8, dark);
    }
    for (const x of [.22, -.75]) L('y', [x, sy * 1.0, .92], [[0, 0], [0, .09], [.07 * sy, .09], [.07 * sy, 0]], 14, dark);
    // drive sprocket (front): two discs, 8 spokes, rim, 20 teeth, hub
    const ys = sy * 1.24;
    L('y', [C1[0], ys, C1[1]], [[-.12 * f, 0], [-.12 * f, .31, wheel], [-.10 * f, .335, wheel], [-.06 * f, .335, wheel], [-.06 * f, .30, dark], [.06 * f, .30, dark], [.06 * f, .335, wheel], [.10 * f, .335, wheel], [.12 * f, .31, wheel], [.12 * f, .17, wheel], [.15 * f, .156, wheel], [.15 * f, 0, wheel]], 28, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, C1[0], C1[1], k * Math.PI / 4 + .2, .16, .31, .07, .04, ys + .105 * f - .012, ys + .105 * f + .012, dark);
    for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10 + .05; pnRadial(M, C1[0], C1[1], a, .335, .43, .075, .05, ys - .11, ys + .11, wheel); }
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 + .1; L('y', [C1[0] + .125 * Math.cos(a), ys + .152 * f, C1[1] + .125 * Math.sin(a)], [[0, 0], [0, .014], [.012 * f, .014], [.012 * f, 0]], 5, dark); }
    L('y', [C1[0], ys + .15 * f, C1[1]], [[0, 0], [0, .085], [.03 * f, .085], [.03 * f, .04], [.05 * f, .04], [.05 * f, 0]], 14, dark);
    // idler (rear): rim + 10 spokes + hub cap + tension-arm bracket
    L('y', [C2[0], ys, C2[1]], [[-.11 * f, 0], [-.11 * f, .295, wheel], [-.06 * f, .31, wheel], [.06 * f, .31, wheel], [.11 * f, .295, wheel], [.11 * f, .20, wheel], [.07 * f, .17, dark], [.07 * f, .09, dark], [.13 * f, .09, wheel], [.13 * f, 0, wheel]], 26, wheel);
    for (let k = 0; k < 10; k++) pnRadial(M, C2[0], C2[1], k * Math.PI / 5 + .1, .09, .295, .05, .03, ys + .09 * f - .01, ys + .09 * f + .01, dark);
    L('y', [C2[0], ys + .13 * f, C2[1]], [[0, 0], [0, .09], [.03 * f, .09], [.03 * f, .05], [.05 * f, .05], [.05 * f, 0]], 14, dark);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; L('y', [C2[0] + .13 * Math.cos(a), ys + .125 * f, C2[1] + .13 * Math.sin(a)], [[0, 0], [0, .012], [.012 * f, .012], [.012 * f, 0]], 5, dark); }
    extrudeXZ(M, [[-2.05, .95], [-2.38, .66], [-2.44, .52], [-2.12, .56]], sy > 0 ? 1.00 : -1.07, sy > 0 ? 1.07 : -1.00, dark);                // idler crank arm
    extrudeXZ(M, [[2.34, .95], [2.60, .70], [2.50, .60], [2.24, .86]], sy > 0 ? 1.00 : -1.07, sy > 0 ? 1.07 : -1.00, dark);                    // final-drive housing
  }
  return M;
}

function slopeDisc(M, c, R, th, m) {
  const s = Math.SQRT1_2, nn = [s, 0, s], u2 = [-s, 0, s], n = 28, back = [], front = [];
  for (let k = 0; k < n; k++) {
    const a = k * Math.PI * 2 / n, py = Math.cos(a) * R, pu = Math.sin(a) * R;
    const p = [c[0] + u2[0] * pu, c[1] + py, c[2] + u2[2] * pu]; back.push(p); front.push([p[0] + nn[0] * th, p[1], p[2] + nn[2] * th]);
  }
  const ctr = [c[0] + nn[0] * th * .5, c[1], c[2] + nn[2] * th * .5], fc = [c[0] + nn[0] * th, c[1], c[2] + nn[2] * th];
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    M.quad(back[k], back[j], front[j], front[k], m, ctr);
    M.tri(fc, front[k], front[j], nn, nn, nn, m);
  }
}
function plateBlock(M, P0, P1, t, y, wy, hd, dep, m) {
  const dx = P1[0] - P0[0], dz = P1[1] - P0[1], l = Math.hypot(dx, dz), d = [dx / l, dz / l], n = [dz / l, -dx / l];
  const c = [P0[0] + dx * t, P0[1] + dz * t], a = [c[0] - d[0] * hd / 2, c[1] - d[1] * hd / 2], b = [c[0] + d[0] * hd / 2, c[1] + d[1] * hd / 2], ya = y - wy / 2, yb = y + wy / 2;
  M.hex8([[a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]],
          [a[0] + n[0] * dep, ya, a[1] + n[1] * dep], [b[0] + n[0] * dep, ya, b[1] + n[1] * dep], [b[0] + n[0] * dep, yb, b[1] + n[1] * dep], [a[0] + n[0] * dep, yb, a[1] + n[1] * dep]], m);
}
function mgBall(M, P0, P1, t, y, mBall, mGun) {
  const c = [P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t];
  M.lathe('x', [c[0] + .02, y, c[1]], [[-.08, 0], [-.08, .07, mBall], [-.03, .10, mBall], [.04, .10, mBall], [.08, .07, mBall], [.09, .03, mGun], [.34, .022, mGun], [.34, 0, mGun]], 18, mBall);
}
function buildBrummbar(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([20, 26, 30], { spec: .8, shadow: false, noise: 0 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = 1.00, FW = 1.52, DZ = 1.30;                         // hull half-width, fender half-width, deck height
  const CY = -.20, CZ = 1.86;                                    // gun axis (right of centre), height

  // ---- chassis hull (Pz.IV): lower hull + nose, flat rear deck, sloped tail ----
  extrudeXZ(M, [[3.00, 1.02], [2.78, .45], [-2.28, .43], [-2.28, 1.28], [2.10, DZ]], -HW, HW, hull);
  extrudeXZ(M, [[-2.28, 1.28], [-2.72, 1.12], [-2.66, .55], [-2.28, .50]], -.92, .92, hull);
  for (const sy of [-1, 1]) {                                     // bare track guards with sloped mud flaps (no skirts)
    const y0 = sy > 0 ? HW : -FW, y1 = sy > 0 ? FW : -HW;
    M.box(-2.35, 2.75, y0, y1, 1.26, DZ, hull);
    extrudeXZ(M, [[2.75, DZ], [3.00, 1.02], [3.00, .98], [2.75, 1.26]], y0, y1, hull);
    extrudeXZ(M, [[-2.35, DZ], [-2.98, 1.02], [-2.98, .98], [-2.35, 1.26]], y0, y1, hull);
    M.box(-2.05, -1.45, sy > 0 ? 1.08 : -1.44, sy > 0 ? 1.44 : -1.08, DZ, 1.52, dark);        // stowage box on each rear track guard
    M.box(1.72, 2.02, sy > 0 ? 1.10 : -1.42, sy > 0 ? 1.42 : -1.10, DZ, 1.38, dark);          // front fender stowage
  }
  // driver / radio-operator hatches and vision blocks on the front deck
  for (const sy of [-1, 1]) {
    M.box(2.14, 2.64, sy * .55 - (sy > 0 ? 0 : .37), sy * .55 + (sy > 0 ? .37 : 0), DZ, 1.36, hull);
    M.box(2.58, 2.70, sy * .64 - .09, sy * .64 + .09, 1.30, 1.42, dark);
  }
  // rear deck: engine louvres + hatches
  // raised rear engine compartment behind the casemate (X -0.94 … -2.32, top Z 1.88) with louvres + hatches on top
  extrudeXZ(M, [[-.92, DZ], [-.92, 1.88], [-2.20, 1.88], [-2.32, 1.80], [-2.32, DZ]], -.95, .95, hull);
  M.box(-2.05, -1.35, -.87, -.47, 1.88, 1.92, grille); M.box(-2.20, -1.50, .33, .75, 1.88, 1.92, grille);
  M.box(-1.40, -1.10, -.20, .20, 1.88, 1.93, dark);

  // ---- casemate: 45° front plate, sloped (trapezoidal) sides, flat roof, rear wall ----
  const A = [[1.97, -.97], [1.55, -1.48], [-.90, -1.48], [-.90, 1.48], [1.55, 1.48], [1.97, .97]];
  const B = [[.87, -.97], [.62, -1.17], [-.72, -1.17], [-.72, 1.17], [.62, 1.17], [.87, .97]];
  loftZ(M, A, B, DZ, (x, y) => Math.min(2.55, 2.40 + (.87 - x) * .10), hull);
  // round mantlet cover (Ø0.9) lying on the front plate + the gun mount and the short 15 cm StuH 43
  slopeDisc(M, [1.41, CY, CZ], .46, .11, hull);
  L('x', [1.45, CY, CZ], [[0, 0], [0, .16], [.52, .16], [.52, .10], [.86, .10], [.86, .125], [.89, .125], [.89, 0]], 22, gun);
  // front plate: driver's vision-port housing (left), bow MG34 in a ball mount (right)
  { const Q0 = [1.97, DZ], Q1 = [.87, 2.40];
    plateBlock(M, Q0, Q1, .22, .55, .30, .24, .10, hull); plateBlock(M, Q0, Q1, .22, .55, .22, .04, .105, glass);
    plateBlock(M, Q0, Q1, .20, -.80, .26, .26, .03, hull); mgBall(M, Q0, Q1, .20, -.80, dark, gun); }
  // roof: loader hatch (Ø0.30), commander hatch (Ø0.55, hinged), vents, antenna base, periscope blocks
  L('z', [.40, -.23, 2.44], [[0, 0], [0, .15], [.04, .15], [.04, 0]], 18, dark);
  L('z', [-.38, .62, 2.55], [[0, 0], [0, .27], [.03, .27], [.03, 0]], 24, dark);
  M.box(-.50, -.18, .40, .84, 2.55, 2.58, hull);
  M.box(.30, .55, .38, .70, 2.46, 2.52, dark);
  M.box(-.72, -.58, -1.06, -.94, 2.50, 2.60, dark);               // antenna mount (right rear roof corner)
  for (const sy of [-1, 1]) M.box(.52, .66, sy * .80 - .08, sy * .80 + .08, 2.40, 2.50, glass);   // front periscopes

  // ---- 4 spare road wheels (axis along X) in a rear rack ----
  M.box(-2.64, -2.30, -1.40, 1.40, 1.46, 1.52, dark);
  for (const yy of [-1.13, -.54, .57, 1.13]) {
    L('x', [-2.575, yy, 1.74], [[-.11, 0], [-.11, .235, tyre], [.11, .235, tyre], [.11, .17, tyre], [.13, .17, wheel], [.13, 0, wheel]], 20, wheel);
    M.box(-2.62, -2.48, yy - .05, yy + .05, DZ, 1.50, dark);
  }

  // ---- tracks & running gear (identical to the Pz.IV) ----
  const C1 = [2.455, .76], R1 = .43, C2 = [-2.30, .56], R2 = .37, pts = [];
  const arc = (c, r, a0, a1, n) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
  arc(C1, R1, Math.PI / 2, -Math.PI * .30, 12);
  pts.push([2.10, .03], [-1.95, .03]);
  arc(C2, R2, -Math.PI * .42, -Math.PI * 1.5, 10);
  pts.push([-1.0, 1.06], [1.0, 1.14]);
  const n = pts.length, cen = [(C1[0] + C2[0]) / 2, .6], thick = .06, outer = pts, inner = pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let nx = -tz, nz = tx; if (nx * (cen[0] - p[0]) + nz * (cen[1] - p[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * thick, p[1] + nz * thick];
  });
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? 1.05 : -1.45, yb = sy > 0 ? 1.45 : -1.05, f = sy > 0 ? 1 : -1;
    M.belt(outer, inner, ya, yb, trk);
    for (let i = 0; i < n; i++) {
      const a = outer[i], b = outer[(i + 1) % n], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (seg < 1e-6) continue;
      let nx = (b[1] - a[1]) / seg, nz = -(b[0] - a[0]) / seg; if (nx * ((a[0] + b[0]) / 2 - cen[0]) + nz * ((a[1] + b[1]) / 2 - cen[1]) < 0) { nx = -nx; nz = -nz; }
      const cnt = Math.max(1, Math.round(seg / .12)), h = .03;
      for (let q = 0; q < cnt; q++) {
        const t0 = (q + .15) / cnt, t1 = (q + .62) / cnt, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        M.hex8([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]], [p0[0] + nx * h, ya, p0[1] + nz * h], [p1[0] + nx * h, ya, p1[1] + nz * h], [p1[0] + nx * h, yb, p1[1] + nz * h], [p0[0] + nx * h, yb, p0[1] + nz * h]], trkR);
      }
    }
    M.box(-2.05, 2.10, sy > 0 ? 1.00 : -1.06, sy > 0 ? 1.06 : -1.00, .38, 1.12, dark);
    for (let k = 0; k < 8; k++) {
      const x = 1.94 - .507 * k, RW = .235, yw = sy * 1.28;
      L('y', [x, yw, .29], [[-.07 * f, 0], [-.07 * f, RW, tyre], [.07 * f, RW, tyre], [.07 * f, RW - .06, tyre], [.05 * f, RW - .06, wheel], [.05 * f, .09, wheel], [.10 * f, .09, wheel], [.10 * f, 0, wheel]], 22, wheel);
    }
    for (const x of [1.55, .59, -.43, -1.45]) L('y', [x, sy * 1.28, .95], [[-.06 * f, 0], [-.06 * f, .13, tyre], [.06 * f, .13, tyre], [.06 * f, .06, wheel], [.09 * f, .06, wheel], [.09 * f, 0, wheel]], 16, wheel);
    for (const [C, Rr, ns] of [[C1, .38, 8], [C2, .32, 6]]) {
      L('y', [C[0], sy * 1.26, C[1]], [[-.07 * f, Rr - .05], [-.07 * f, Rr], [.07 * f, Rr], [.07 * f, Rr - .05]], 24, wheel);
      L('y', [C[0], sy * 1.26, C[1]], [[-.08 * f, 0], [-.08 * f, .10, wheel], [.10 * f, .10, wheel], [.10 * f, 0, dark]], 16, wheel);
      for (let q = 0; q < ns; q++) { const a = q * Math.PI * 2 / ns + .2, ca = Math.cos(a), sa = Math.sin(a), w = .022, r0 = .08, r1 = Rr - .03;
        extrudeXZ(M, [[C[0] + ca * r0 - sa * w, C[1] + sa * r0 + ca * w], [C[0] + ca * r1 - sa * w, C[1] + sa * r1 + ca * w], [C[0] + ca * r1 + sa * w, C[1] + sa * r1 - ca * w], [C[0] + ca * r0 + sa * w, C[1] + sa * r0 - ca * w]], sy * 1.26 - .03, sy * 1.26 + .03, wheel); }
    }
  }
  return M;
}

const v5Mir = h => h.map(([x, y]) => [x, -y]).concat(h.slice().reverse());   // half plan (front→rear, +Y side) to a full symmetric polygon

function buildStuG3G(paint, opt = {}) {
  const P = paint, M = new Mesh(), D = !!opt.ausfD;
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), black = M.mat([22, 24, 26], { shadow: false, noise: 0 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = .98, FZ = 1.29, DZ = 1.60, GY = D ? -.14 : -.13, GZ = D ? 1.58 : 1.60, CW = D ? 1.0 : 1.19, RZ = 1.90;   // CW: casemate half-width on the fenders; RZ: Ausf. D roof   // CW: casemate half-width on the fenders

  // ---- hull: vertical nose plate, glacis, flat deck, sloped rear ----
  extrudeXZ(M, [[2.62, .98], [2.62, 1.20], [1.63, 1.33], [-.57, 1.33], [-.60, DZ], [-2.55, DZ], [-2.60, 1.30], [-2.60, .78], [-2.30, .45], [2.25, .45]], -HW, HW, hull);
  M.box(2.55, 2.66, -HW, HW, .98, 1.21, hull);                                           // bolted additional nose plate
  for (let k = 0; k < 7; k++) for (const zz of [1.02, 1.17]) L('x', [2.66, -.82 + k * .27, zz], [[0, 0], [0, .016], [.012, .016], [.012, 0]], 6, dark);
  const gz = x => 1.20 + (2.62 - x) / .99 * .13;
  const onG = (x0, x1, y0, y1, th, m) => M.hex8([[x0, y0, gz(x0) - .004], [x1, y0, gz(x1) - .004], [x1, y1, gz(x1) - .004], [x0, y1, gz(x0) - .004], [x0, y0, gz(x0) + th], [x1, y0, gz(x1) + th], [x1, y1, gz(x1) + th], [x0, y1, gz(x0) + th]], m);
  for (const [ya, yb] of [[-.85, -.51], [.14, .79]]) { onG(2.24, 1.85, ya, yb, .03, hull); onG(2.20, 1.89, ya + .03, yb - .03, .04, dark); onG(2.08, 2.00, (ya + yb) / 2 - .05, (ya + yb) / 2 + .05, .055, hull); }
  for (const yy of [-.70, .70]) { M.box(2.62, 2.72, yy - .06, yy + .06, .80, .96, dark); L('y', [2.70, yy - .07, .88], [[0, 0], [0, .045], [.14, .045], [.14, 0]], 10, dark); }
  // fenders (front ends turned down), stowage
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? HW : -1.46, yb = sy > 0 ? 1.46 : -HW;
    M.box(-2.62, 2.50, ya, yb, FZ - .025, FZ, hull);
    M.hex8([[2.50, ya, FZ], [2.66, ya, 1.18], [2.66, ya, 1.15], [2.50, ya, FZ - .03], [2.50, yb, FZ], [2.66, yb, 1.18], [2.66, yb, 1.15], [2.50, yb, FZ - .03]], hull);
    M.hex8([[-2.62, ya, FZ], [-2.72, ya, 1.20], [-2.72, ya, 1.17], [-2.62, ya, FZ - .03], [-2.62, yb, FZ], [-2.72, yb, 1.20], [-2.72, yb, 1.17], [-2.62, yb, FZ - .03]], hull);
    M.box(1.70, 2.45, sy > 0 ? 1.20 : -1.44, sy > 0 ? 1.44 : -1.20, FZ, FZ + .12, hull);                               // front fender bins
    L('x', [D ? .87 : .60, sy * 1.33, FZ + .068], [[0, 0], [0, .07], [D ? .73 : 1.0, .07], [D ? .73 : 1.0, 0]], 12, wood);                              // jack block / tool rolls
    M.box(-2.50, -1.70, sy > 0 ? 1.19 : -1.45, sy > 0 ? 1.45 : -1.19, FZ, FZ + .16, hull);                              // rear fender boxes
  }
  // ---- casemate: stacked plan levels (bottom on the fenders, cheeks angled in plan & elevation, chamfered roof edge) ----
  if (D) {
    // ---- Ausf. D superstructure (user's render + StuG blueprint): fighting compartment, driver's block (left front),
    // lower block (right front), the open gun recess between them, armoured boxes on both fenders, flat roof ----
    const XF = 1.63, XS = .85, XR = -.60, W = 1.0, YL = .22, YR = -.50;
    v5Stack(M, [[FZ, v5Mir([[XS, W], [XR, W]])], [RZ - .05, v5Mir([[XS, W], [XR, W]])], [RZ, v5Mir([[XS - .03, W - .05], [XR + .03, W - .05]])]], hull);
    const wedge = (x0, x1, ya, yb, z0, zf, zb, m, ta = ya, tb = yb) => M.hex8([[x0, ya, z0], [x1, ya, z0], [x1, yb, z0], [x0, yb, z0], [x0, ta, zb], [x1, ta, zf], [x1, tb, zf], [x0, tb, zb]], m);
    wedge(XS - .01, XF, YL, W, FZ, 1.60, RZ - .05, hull, YL, W - .12);                                   // driver's block: upright front, sloped top, outer side leaning in
    wedge(XS - .01, XF, -W, YR, FZ, 1.52, RZ - .05, hull, -W + .12, YR);                                 // lower right block
    M.box(XS - .01, XF, YR - .005, YL + .005, FZ, 1.42, hull);                                            // recess floor and lower front plate
    wedge(XS - .01, 1.16, YR - .005, YL + .005, 1.42, 1.74, RZ - .05, hull);                               // recess filled behind the gun housing (user, 2026-12-17)
    M.box(XF, XF + .05, .40, .86, 1.35, 1.52, hull); M.box(XF + .045, XF + .055, .48, .78, 1.42, 1.46, black);   // driver's visor
    for (let k = 0; k < 6; k++) L('x', [XF, -.85 + k * .34, 1.36], [[0, 0], [0, .016], [.012, .016], [.012, 0]], 6, dark);
    // gun housing (user, 2026-12-17): a rectangular box standing in the recess, its front leaning forward, with the cylindrical
    // recoil sleeve coming out of its front face; the short 7.5 cm StuK 37 L/24 beyond (muzzle 2.16 m, as the render)
    M.hex8([[1.15, GY - .21, 1.42], [1.52, GY - .21, 1.42], [1.52, GY + .21, 1.42], [1.15, GY + .21, 1.42],
      [1.15, GY - .21, 1.80], [1.60, GY - .21, 1.80], [1.60, GY + .21, 1.80], [1.15, GY + .21, 1.80]], hull);
    L('x', [1.545, GY, GZ], [[0, 0], [0, .12], [.055, .12], [.055, 0]], 18, hull);                      // collar on the box front
    L('x', [1.60, GY, GZ], [[0, 0], [0, .09], [.32, .085], [.32, 0]], 18, gun);
    L('x', [1.92, GY, GZ], [[0, 0], [0, .052], [.21, .048], [.21, .058], [.24, .058], [.24, 0]], 16, gun);
    M.box(2.159, 2.161, GY - .03, GY + .03, GZ - .03, GZ + .03, black);
    // armoured boxes on the fenders: sloped front, upright rear part
    for (const sy of [-1, 1]) {
      const ya = sy > 0 ? W - .02 : -1.40, yb = sy > 0 ? 1.40 : -W + .02;
      wedge(.25, .84, ya, yb, FZ, FZ + .04, 1.75, hull);
      M.box(XR, .25, ya, yb, FZ, 1.75, hull);
      M.box(XR + .04, .21, sy > 0 ? 1.40 : -1.405, sy > 0 ? 1.405 : -1.40, FZ + .06, 1.71, dark);       // lid seam
    }
    // roof: split crew hatches (rear), gunner's sight hood (right front), periscope cover, aerial base
    for (const [ya, yb] of [[.04, .72], [-.72, -.04]]) { M.box(-.52, -.08, ya, yb, RZ, RZ + .025, hull); M.box(-.50, -.10, ya + .02, yb - .02, RZ + .025, RZ + .035, dark); }
    for (const yy of [-.60, -.20, .20, .60]) L('x', [-.06, yy, RZ + .02], [[0, 0], [0, .02], [.06, .02], [.06, 0]], 6, dark);
    L('z', [.85, -.55, RZ], [[0, 0], [0, .13], [.04, .12], [.065, .06], [.065, 0]], 18, hull);
    M.box(.55, .67, .40, .54, RZ, RZ + .07, dark);
    L('z', [-.45, .88, RZ], [[0, 0], [0, .03], [.05, .03], [.05, 0]], 8, dark);
    L('z', [-.16, 0, RZ], [[0, 0], [0, .08], [.03, .07], [.03, 0]], 14, dark);
  } else {
    v5Stack(M, [
      [FZ, v5Mir([[1.63, .98], [1.60, 1.19], [-.57, 1.19]])],
      [1.58, v5Mir([[1.63, .98], [1.40, 1.17], [-.57, 1.17]])],
      [1.85, v5Mir([[1.63, .64], [.95, 1.13], [-.57, 1.13]])],
      [1.92, v5Mir([[1.63, .60], [.80, .93], [-.52, .93]])]], hull);
    // raised gun housing on the roof front
    v5Stack(M, [[1.91, v5Mir([[1.63, .60], [.85, .62], [.80, .60]])], [1.99, v5Mir([[1.60, .58], [.88, .58], [.84, .56]])]], hull);
    // driver's visor (left) on the front plate, gun port plate
    M.box(1.63, 1.70, .40, .86, 1.35, 1.49, hull); M.box(1.69, 1.705, .48, .78, 1.40, 1.44, black);
    M.box(1.63, 1.67, -.37, .20, 1.36, 1.88, hull);
    for (let k = 0; k < 6; k++) for (const zz of [1.36, 1.55]) L('x', [1.63, -.85 + k * .34, zz], [[0, 0], [0, .016], [.012, .016], [.012, 0]], 6, dark);
    // box mantlet (cast cradle armour), recoil sleeve, StuK 40 L/48 with double-baffle muzzle brake
    M.box(1.66, 2.22, GY - .14, GY + .14, 1.44, 1.72, hull);
    M.box(1.64, 1.90, GY - .17, GY + .17, 1.42, 1.75, hull);
    L('x', [2.22, GY, GZ], [[0, 0], [0, .075], [.04, .062], [.04, 0]], 16, gun);
    L('x', [2.26, GY, GZ], [[0, 0], [0, .058], [1.50, .050], [1.50, 0]], 16, gun);
    L('x', [3.76, GY, GZ], [[0, 0], [0, .05], [.03, .07], [.26, .07], [.26, 0]], 16, gun);
    M.box(3.80, 3.92, GY - .11, GY + .11, GZ - .085, GZ + .085, gun); M.box(3.94, 4.04, GY - .11, GY + .11, GZ - .085, GZ + .085, gun);
    M.box(3.82, 3.90, GY - .115, GY + .115, GZ - .05, GZ + .05, dark); M.box(3.96, 4.02, GY - .115, GY + .115, GZ - .05, GZ + .05, dark);
    // ---- roof: gunner's sight slot, cupola (rear left) with periscopes, loader's hatch + MG shield (rear right), fan vent ----
    M.prismXY([[.66, .32], [.38, .58], [.42, .64], [.70, .38]], 1.915, 1.94, dark); M.box(.48, .60, .44, .54, 1.94, 2.05, dark);
    { const cx = -.14, cy = .53;
      L('z', [cx, cy, 1.91], [[0, 0], [0, .34], [.02, .34], [.02, .30], [.10, .30], [.10, .27], [.12, .27], [.12, 0]], 30, hull);
      for (let k = 0; k < 7; k++) { const a = Math.PI * (-.15 + k * .27); M.rectZ(cx + .29 * Math.cos(a), cy + .29 * Math.sin(a), a, .04, .09, 1.96, 2.00, glass); }
      L('z', [cx, cy, 2.03], [[0, 0], [0, .24], [.03, .23], [.04, .17], [.04, 0]], 22, dark); }
    { const hx = -.22, hy = -.62;                                                                          // loader's hatch + folding MG shield
      M.box(hx - .20, hx + .20, hy - .32, hy + .32, 1.92, 1.95, dark); M.box(hx - .18, hx + .18, hy - .30, hy + .30, 1.95, 1.965, hull);
      M.box(hx + .20, hx + .23, hy - .34, hy + .34, 1.92, 2.10, hull);
      for (const sy of [-1, 1]) M.box(hx + .08, hx + .21, hy + sy * .34 - .012, hy + sy * .34 + .012, 1.92, 2.07, hull);
      L('x', [hx + .23, hy + .05, 2.03], [[0, 0], [0, .015], [.45, .012], [.45, 0]], 8, gun); M.box(hx - .05, hx + .21, hy + .01, hy + .09, 1.99, 2.06, gun); }
    L('z', [-.16, 0, 1.92], [[0, 0], [0, .08], [.03, .07], [.03, 0]], 14, dark);
    for (const [xx, yy] of [[.70, -.80], [.70, .80], [-.45, -.85], [-.45, .85]]) M.box(xx - .03, xx + .03, yy - .02, yy + .02, 1.92, 1.95, dark);
  }
  // ---- casemate sides: rivets, smoke dischargers, wire tow cables on the rear sides ----
  for (const sy of [-1, 1]) {
    for (let k = 0; k < 9; k++) { const xx = 1.20 - k * .21; M.box(xx - .01, xx + .01, sy * CW - .01, sy * CW + .01, FZ + .04, FZ + .06, dark); }
    if (D) continue;                                                                                    // the Ausf. D carried no smoke dischargers
    L('y', [.95, sy * 1.0, 1.88], [[0, 0], [0, .03], [sy * .19, .03], [sy * .19, 0]], 8, dark);      // rack arm, rooted in the casemate side
    for (let k = 0; k < 3; k++) L('z', [.92 - k * .10, sy * 1.17, 1.80], [[0, 0], [0, .035], [.16, .035], [.16, 0]], 10, dark);
  }
  // ---- engine deck: two big hatches, side air louvres, rear hatches, spare road wheels lying flat, rear plate & muffler ----
  for (const [ya, yb] of [[-.85, -.12], [.10, .81]]) { M.box(-1.61, -.88, ya, yb, DZ, DZ + .025, hull); M.box(-1.58, -.91, ya + .03, yb - .03, DZ + .025, DZ + .035, dark); for (const xx of [-1.0, -1.49]) M.box(xx - .03, xx + .03, ya + .05, ya + .11, DZ + .035, DZ + .06, dark); }
  for (const sy of [-1, 1]) { M.box(-1.62, -.72, sy > 0 ? .84 : -1.0, sy > 0 ? 1.0 : -.84, DZ, DZ + .03, dark); M.box(-1.60, -.74, sy > 0 ? .86 : -.98, sy > 0 ? .98 : -.86, DZ + .03, DZ + .04, grille); }
  M.box(-2.10, -1.70, -.30, .30, DZ, DZ + .03, hull);
  for (const sy of [-1, 1]) for (const z of [DZ, DZ + .14]) {
    L('z', [-2.26, sy * .67, z], [[0, 0], [0, .25, tyre], [.12, .25, tyre], [.12, .20, wheel], [.12, 0, wheel]], 22, tyre);
    L('z', [-2.26, sy * .67, z + .12], [[0, 0], [0, .06], [.02, .05], [.02, 0]], 10, dark);
  }
  M.box(-2.64, -2.58, -.90, .90, .80, 1.25, dark);
  L('y', [-2.70, -.75, 1.05], [[0, 0], [0, .11], [.05, .12], [1.45, .12], [1.50, .11], [1.50, 0]], 18, dark);
  for (const yy of [-.55, .55]) L('x', [-2.72, yy, 1.12], [[0, 0], [0, .04], [-.14, .04], [-.14, 0]], 8, dark);
  for (const yy of [-.75, .75]) { M.box(-2.62, -2.46, yy - .05, yy + .05, .62, .72, dark); }        // rear tow brackets, on the sloped lower plate
  L('x', [-2.49, 0, .66], [[0, 0], [0, .09], [-.19, .09], [-.19, 0]], 12, dark);
  // ---- running gear ----
  const S1 = [2.25, .77], R1 = .40, S2 = [-2.00, .77], R2 = .34, WX = [1.44, .92, .29, -.25, -.77, -1.37], WZ = .33, WR = .25;
  const out = [];
  v5Arc(out, S1, R1 + .02, Math.PI / 2, -1.9, 14);
  out.push([1.40, 0], [-1.40, 0]);
  v5Arc(out, S2, R2 + .04, -2.0, -Math.PI * 1.5, 12);
  out.push([-1.0, 1.10], [1.30, 1.11]);
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? 1.03 : -1.43, yb = sy > 0 ? 1.43 : -1.03, yc = sy * 1.23, f = sy;
    v5Track(M, out, ya, yb, .07, .12, trk, trkR);
    for (const x of WX) {
      L('y', [x, yc, WZ], [[-.15 * f, 0], [-.15 * f, WR * .80, wheel], [-.15 * f, WR * .84, tyre], [-.10 * f, WR, tyre], [-.03 * f, WR, tyre], [-.02 * f, WR * .84, tyre], [.02 * f, WR * .84, tyre], [.03 * f, WR, tyre], [.10 * f, WR, tyre], [.15 * f, WR * .84, tyre], [.15 * f, WR * .80, wheel], [.12 * f, WR * .6, wheel], [.12 * f, 0, wheel]], 24, tyre);
      L('y', [x, yc + .12 * f, WZ], [[0, 0], [0, .08], [.03 * f, .06], [.05 * f, .03], [.05 * f, 0]], 12, dark);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; L('y', [x + .14 * Math.cos(a), yc + .12 * f, WZ + .14 * Math.sin(a)], [[0, 0], [0, .014], [.012 * f, .014], [.012 * f, 0]], 5, dark); }
      extrudeXZ(M, [[x - .05, WZ + .05], [x + .04, WZ - .02], [x + .30, .52], [x + .22, .60]], sy > 0 ? HW - .01 : -HW - .08, sy > 0 ? HW + .08 : -HW + .01, dark);   // swing arm
    }
    for (const x of [1.31, .06, -.96]) { L('y', [x, sy * HW, .97], [[0, 0], [0, .04], [sy * .12, .04], [sy * .12, 0]], 8, dark); L('y', [x, yc, .97], [[-.10 * f, 0], [-.10 * f, .13, tyre], [.10 * f, .13, tyre], [.10 * f, 0]], 18, tyre); L('y', [x, yc + .10 * f, .97], [[0, 0], [0, .05], [.02 * f, .05], [.02 * f, 0]], 10, dark); }
    for (const x of [1.70, -1.80]) M.box(x - .06, x + .06, sy > 0 ? HW - .01 : -HW - .08, sy > 0 ? HW + .08 : -HW + .01, .55, .80, dark);   // shock absorbers / bump stops
    // sprocket (two toothed rims + spoked hub)
    L('y', [S1[0], yc, S1[1]], [[-.12 * f, 0], [-.12 * f, .33, wheel], [-.08 * f, .33, wheel], [-.08 * f, .26, dark], [.08 * f, .26, dark], [.08 * f, .33, wheel], [.12 * f, .33, wheel], [.12 * f, .13, wheel], [.14 * f, .12, wheel], [.14 * f, 0, wheel]], 26, wheel);
    for (let k = 0; k < 21; k++) pnRadial(M, S1[0], S1[1], k * 2 * Math.PI / 21, .32, .41, .07, .04, yc - .11, yc + .11, wheel);
    for (let k = 0; k < 6; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 3 + .3, .12, .27, .07, .05, yc + .09 * f - .012, yc + .09 * f + .012, dark);
    L('y', [S1[0], yc + .14 * f, S1[1]], [[0, 0], [0, .09], [.03 * f, .07], [.03 * f, 0]], 12, dark);
    // idler: spoked wheel
    L('y', [S2[0], yc, S2[1]], [[-.10 * f, 0], [-.10 * f, .34, wheel], [.10 * f, .34, wheel], [.10 * f, .28, wheel], [.05 * f, .26, dark], [.05 * f, .09, dark], [.11 * f, .09, wheel], [.11 * f, 0, wheel]], 26, wheel);
    for (let k = 0; k < 10; k++) pnRadial(M, S2[0], S2[1], k * Math.PI / 5 + .1, .08, .27, .04, .03, yc + .05 * f - .01, yc + .05 * f + .01, dark);
    L('y', [S2[0], yc + .11 * f, S2[1]], [[0, 0], [0, .07], [.03 * f, .05], [.03 * f, 0]], 12, dark);
    extrudeXZ(M, [[-2.20, .98], [-2.40, .80], [-2.15, .62], [-1.95, .80]], sy > 0 ? HW - .01 : -HW - .07, sy > 0 ? HW + .07 : -HW + .01, dark);
    extrudeXZ(M, [[2.55, 1.05], [2.62, .80], [2.25, .62], [2.05, .90]], sy > 0 ? HW - .01 : -HW - .07, sy > 0 ? HW + .07 : -HW + .01, dark);
  }
  return M;
}

function buildStuG3D(paint) { return buildStuG3G(paint, { ausfD: true }); }

// Panzer 38(t) running gear on both sides: front sprocket, 4 large road wheels on 2 leaf-spring bogies, 2 return rollers,
// rear idler, final drive and idler crank. g: sprocket S1 / R1, idler S2 / R2, road wheels WX at WZ / WR, return rollers
// RR [[x, z]] of radius RRr, the track's top-run points (rear to front) and ground run, track side ya..yb, wheel plane yc,
// k scales the hubs, teeth and brackets (1 = the v214 Ausf. M size).
function pz38tRunningGear(M, { trk, trkR, tyre, wheel, dark }, g) {
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const { HW, S1, R1, S2, R2, WX, WZ, WR, RR, RRr, k } = g;
  const out = [];
  v5Arc(out, S1, R1 + .03, Math.PI / 2, -1.95, 14);
  out.push([g.ground[0], 0], [g.ground[1], 0]);
  v5Arc(out, S2, R2 + .03, -2.25, -Math.PI * 1.5, 12);
  out.push(...g.top);
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? g.ya : -g.yb, yb = sy > 0 ? g.yb : -g.ya, yc = sy * g.yc, f = sy;
    v5Track(M, out, ya, yb, .06, .095, trk, trkR);
    for (const x of WX) v5RoadWheel(M, x, yc, WZ, WR, .24, f, tyre, wheel, dark);
    for (const [a, b] of [[0, 1], [2, 3]]) {                                         // bogie: bracket on the hull, leaf spring, swing arms
      const xc = (WX[a] + WX[b]) / 2, yo = yc - sy * .065, bz = WZ + .10 * k;
      M.box(xc - .16 * k, xc + .16 * k, sy > 0 ? HW - .01 : -HW - .12, sy > 0 ? HW + .12 : -HW + .01, bz, bz + .30 * k, dark);
      for (let j = 0; j < 4; j++) M.box(xc - .36 * k + j * .04, xc + .36 * k - j * .04, yo - .04, yo + .04, bz + (.14 - j * .025) * k, bz + (.16 - j * .025) * k, wheel);
      for (const x of [WX[a], WX[b]]) M.hex8([[xc, sy * (HW + .01), bz + .12 * k], [x, sy * (HW + .01), WZ + .03], [x, sy * (HW + .01), WZ - .03], [xc, sy * (HW + .01), bz + .06 * k],
        [xc, sy * (HW + .05), bz + .12 * k], [x, sy * (HW + .05), WZ + .03], [x, sy * (HW + .05), WZ - .03], [xc, sy * (HW + .05), bz + .06 * k]], dark);
    }
    for (const [x, z] of RR) { const sl = sy * (g.yc - .075 - HW); L('y', [x, sy * HW, z], [[0, 0], [0, .03], [sl, .03], [sl, 0]], 8, dark);
      L('y', [x, yc - sy * .045, z], [[-.04 * f, 0], [-.04 * f, RRr, tyre], [.04 * f, RRr, tyre], [.04 * f, 0]], 14, tyre); }
    // sprocket: rim with teeth, spoked hub
    const r1 = t => R1 + (t - .27) * k;
    L('y', [S1[0], yc, S1[1]], [[-.10 * f, 0], [-.10 * f, r1(.25), wheel], [-.06 * f, r1(.25), wheel], [-.06 * f, r1(.20), dark], [.06 * f, r1(.20), dark], [.06 * f, r1(.25), wheel], [.10 * f, r1(.25), wheel], [.10 * f, .10 * k, wheel], [.12 * f, .09 * k, wheel], [.12 * f, 0, wheel]], 24, wheel);
    for (let j = 0; j < 19; j++) pnRadial(M, S1[0], S1[1], j * 2 * Math.PI / 19, r1(.245), r1(.31), .06 * k, .035 * k, yc - .09, yc + .09, wheel);
    for (let j = 0; j < 8; j++) pnRadial(M, S1[0], S1[1], j * Math.PI / 4, .09 * k, r1(.21), .05 * k, .035 * k, yc + .07 * f - .012, yc + .07 * f + .012, dark);
    L('y', [S1[0], yc + .12 * f, S1[1]], [[0, 0], [0, .07 * k], [.03 * f, .05 * k], [.03 * f, 0]], 12, dark);
    // idler: spoked wheel
    const r2 = t => R2 + (t - .25) * k;
    L('y', [S2[0], yc, S2[1]], [[-.09 * f, 0], [-.09 * f, r2(.25), wheel], [.09 * f, r2(.25), wheel], [.09 * f, r2(.19), wheel], [.05 * f, r2(.17), dark], [.05 * f, .08 * k, dark], [.10 * f, .08 * k, wheel], [.10 * f, 0, wheel]], 22, wheel);
    for (let j = 0; j < 8; j++) pnRadial(M, S2[0], S2[1], j * Math.PI / 4 + .2, .07 * k, r2(.19), .045 * k, .03 * k, yc + .05 * f - .01, yc + .05 * f + .01, dark);
    L('y', [S2[0], yc + .10 * f, S2[1]], [[0, 0], [0, .06 * k], [.03 * f, .04 * k], [.03 * f, 0]], 12, dark);
    const yi = sy > 0 ? HW - .01 : -HW - .07, yo = sy > 0 ? HW + .07 : -HW + .01;
    extrudeXZ(M, [[-.21, .18], [-.31, .04], [-.06, -.08], [.06, .06]].map(([x, z]) => [S2[0] + x * k, S2[1] + z * k]), yi, yo, dark);   // idler crank
    extrudeXZ(M, [[.19, .185], [.26, -.035], [.01, -.135], [-.13, .085]].map(([x, z]) => [S1[0] + x * k, S1[1] + z * k]), yi, yo, dark);  // final drive
  }
}

function buildMarder3M(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 }), inner = M.mat([78, 81, 84], { spec: .03, noise: .8 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = .69, DZ = 1.40, FZ = 1.01;                                               // hull half-width, deck height, fender height

  // ---- hull: low front glacis, flat deck, vertical sides between the tracks ----
  extrudeXZ(M, [[2.05, .42], [2.22, .76], [2.22, 1.10], [1.47, DZ], [-2.32, DZ], [-2.32, .48], [-2.00, .42]], -HW, HW, hull);
  // fenders with down-turned front ends
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? HW : -1.04, yb = sy > 0 ? 1.04 : -HW;
    M.box(-.80, 2.30, ya, yb, FZ - .025, FZ, hull);
    M.hex8([[2.30, ya, FZ], [2.40, ya, FZ - .06], [2.40, ya, FZ - .09], [2.30, ya, FZ - .03], [2.30, yb, FZ], [2.40, yb, FZ - .06], [2.40, yb, FZ - .09], [2.30, yb, FZ - .03]], hull);
    M.box(-.80, 2.30, sy > 0 ? 1.02 : -1.04, sy > 0 ? 1.04 : -1.02, FZ - .06, FZ, dark);
  }
  // glacis: driver's hatch, vision slit, headlight ; deck: round access plate, engine plates, spare track links
  const gz = x => 1.10 + (2.22 - x) / .75 * .30;
  const onG = (x0, x1, y0, y1, th, m) => M.hex8([[x0, y0, gz(x0)], [x1, y0, gz(x1)], [x1, y1, gz(x1)], [x0, y1, gz(x0)], [x0, y0, gz(x0) + th], [x1, y0, gz(x1) + th], [x1, y1, gz(x1) + th], [x0, y1, gz(x0) + th]], m);
  onG(2.02, 1.70, -.34, .25, .025, hull); onG(1.99, 1.73, -.31, .22, .04, dark); onG(1.90, 1.82, -.05, .05, .055, hull);
  onG(2.18, 2.08, -.55, -.20, .03, dark); onG(2.17, 2.12, -.50, -.25, .045, glass);
  L('x', [2.16, .53, 1.16], [[0, 0], [0, .06], [.05, .07], [.10, .06], [.12, 0]], 14, dark); L('x', [2.28, .53, 1.16], [[0, 0], [0, .05], [.006, .05], [.006, 0]], 14, glass);
  L('z', [1.09, -.38, DZ], [[0, 0], [0, .27], [.02, .27], [.02, .24], [.035, .24], [.035, 0]], 26, hull);
  for (const yy of [-.20, .20]) M.box(1.05, 1.13, -.38 + yy - .02, -.38 + yy + .02, DZ + .035, DZ + .06, dark);
  for (const [x0, x1] of [[.80, .40], [.38, -.02]]) { M.box(x1, x0, -.58, .58, DZ, DZ + .018, hull); M.box(x1 + .02, x0 - .02, -.56, .56, DZ + .018, DZ + .024, dark); M.box(x1 + .15, x1 + .25, -.06, .06, DZ + .024, DZ + .05, dark); }
  for (let k = 0; k < 9; k++) { const xx = 2.06 - k * .125; M.box(xx - .055, xx + .055, .38, .68, DZ - .01 + (xx > 1.47 ? gz(xx) - DZ : 0), DZ + .035 + (xx > 1.47 ? gz(xx) - DZ : 0), trkR); }
  // ---- fender stowage: right slatted box + jack, left boxes, wooden box, air-intake mesh box; cleaning rods along the left deck edge ----
  M.box(1.52, 2.18, -1.00, -.72, FZ, FZ + .20, hull); for (let k = 0; k < 4; k++) M.box(1.56, 2.14, -1.005, -.995, FZ + .04 + k * .04, FZ + .055 + k * .04, dark);
  L('x', [1.18, -.88, FZ + .09], [[0, 0], [0, .08], [.28, .08], [.28, 0]], 12, dark);
  M.box(1.86, 2.18, .72, 1.00, FZ, FZ + .18, hull); M.box(1.52, 1.86, .74, .98, FZ, FZ + .20, wood);
  M.box(.70, 1.18, .82, 1.00, FZ, FZ + .26, dark); M.box(.72, 1.16, .995, 1.005, FZ + .03, FZ + .24, grille);
  for (const yy of [.66, .63]) L('x', [-.60, yy, DZ + .03], [[0, 0], [0, .018], [2.0, .018], [2.0, 0]], 6, wood);
  L('x', [-.40, -.66, DZ + .03], [[0, 0], [0, .02], [1.6, .02], [1.6, 0]], 6, wood);
  // engine air-intake louvres in the hull sides ahead of the fighting compartment
  for (const sy of [-1, 1]) { const y0 = sy > 0 ? HW : -HW - .02, y1 = sy > 0 ? HW + .02 : -HW;
    M.box(-.39, .33, y0, y1, 1.06, 1.24, dark); M.box(-.37, .31, sy > 0 ? HW + .005 : -HW - .025, sy > 0 ? HW + .025 : -HW - .005, 1.08, 1.22, grille);
    for (let k = 0; k < 4; k++) { const zz = 1.10 + k * .035; M.box(-.37, .31, sy > 0 ? HW + .01 : -HW - .04, sy > 0 ? HW + .04 : -HW - .01, zz, zz + .012, hull); } }
  // ---- fighting compartment: riveted lower box over the fenders, open casemate ----
  const BX0 = -.78, BX1 = -2.32, BZ = 1.42, WT = .028;
  M.box(BX1, BX0, -1.05, 1.05, FZ - .02, BZ, hull);
  M.box(BX1 + .03, BX0 - .03, -1.0, 1.0, BZ, BZ + .01, inner);                          // floor
  for (const sy of [-1, 1]) for (let k = 0; k < 13; k++) { const xx = BX0 - .06 - k * .12; for (const zz of [FZ + .05, BZ - .05]) M.box(xx - .01, xx + .01, sy * 1.05 - .01, sy * 1.05 + .01, zz - .01, zz + .01, dark); }
  const wy = z => 1.0 - (z - BZ) / (2.33 - BZ) * .25;                                   // side-wall half-width at height z
  const SWP = [[-.76, BZ], [-1.18, 2.33], [-2.00, 2.13], [-2.20, 1.95], [-2.31, BZ]];  // side-wall outline (X, Z)
  for (const sy of [-1, 1]) {
    const pts = SWP.map(([x, z]) => [x, sy * wy(z), z]), d = [0, -sy * WT, -WT * .27];
    v5Slab(M, pts, d, hull);
    v5Slab(M, SWP.map(([x, z]) => [x, sy * (wy(z) - WT - .002), z]), [0, -sy * .004, 0], inner);
    // cheek plate from the shield edge to the side wall's front edge
    v5Slab(M, [[-.33, sy * .61, 1.49], [-.76, sy * wy(BZ), BZ], [-1.18, sy * wy(2.33), 2.33], [-.55, sy * .36, 2.27]], [-WT * .5, -sy * WT * .8, 0], hull);
    // rivet rows on the walls, ammunition racks inside, vision slit on the cheek
    for (let k = 0; k < 9; k++) { const xx = -1.25 - k * .11, zz = 2.05; M.box(xx - .01, xx + .01, sy * (wy(zz) + .008) - .01, sy * (wy(zz) + .008) + .01, zz - .01, zz + .01, dark); }
    M.box(-1.95, -1.30, sy > 0 ? .62 : -.86, sy > 0 ? .86 : -.62, BZ, 1.80, dark);
    for (let k = 0; k < 5; k++) { const xx = -1.36 - k * .13; L('y', [xx, sy * .625, 1.70], [[0, 0], [0, .04], [sy * -.045, .04], [sy * -.045, 0]], 8, gun); }
  }
  // rear wall (leans in, top at 1.95), floor-level rear stowage
  v5Slab(M, [[-2.31, -wy(BZ), BZ], [-2.31, wy(BZ), BZ], [-2.20, wy(1.95), 1.95], [-2.20, -wy(1.95), 1.95]], [WT, 0, 0], hull);
  M.box(-2.22, -2.05, -.60, .40, BZ, 1.72, dark);
  // front shield (leans back) with the gun port, curved lower apron, sight hood
  v5Slab(M, [[-.33, -.61, 1.49], [-.33, .61, 1.49], [-.55, .36, 2.27], [-.55, -.36, 2.27]], [-WT, 0, -WT * .3], hull);
  { const ap = []; for (let k = 0; k <= 12; k++) { const a = -Math.PI / 2 + k * Math.PI / 12; ap.push([-.48 + .50 * Math.cos(a) * .9, .62 * Math.sin(a)]); }
    M.prismXY(ap, DZ - .01, 1.495, hull); }
  M.box(-.48, -.38, .36, .50, 1.92, 2.06, dark); M.box(-.39, -.37, .38, .48, 1.95, 2.02, glass);
  // hoop (canvas frame) over the front of the compartment
  for (const sy of [-1, 1]) L('z', [-1.10, sy * .72, 2.29], [[0, 0], [0, .016], [.21, .016], [.21, 0]], 6, dark);
  L('y', [-1.10, -.72, 2.50], [[0, 0], [0, .016], [1.44, .016], [1.44, 0]], 6, dark);
  // ---- 7.5 cm PaK 40/3: cradle / breech inside, recoil sleeve, recuperator, barrel, double-baffle muzzle brake ----
  const GZ = 1.98;
  M.box(-1.05, -.45, -.13, .13, 1.88, 2.06, gun);                                        // breech ring + cradle
  M.box(-1.45, -1.05, -.08, .08, 1.93, 2.03, dark);                                      // recoil guard
  M.box(-.90, -.55, -.22, .22, BZ, 1.85, dark);                                          // pedestal
  M.box(-.44, -.20, -.16, .16, 1.84, 2.10, gun);                                         // gun's own shield block behind the port
  L('x', [-.40, 0, GZ], [[0, 0], [0, .075], [.45, .075], [.47, .06], [.47, 0]], 18, gun);
  L('x', [-.30, 0, 1.79], [[0, 0], [0, .075], [.45, .075], [.47, .05], [.47, 0]], 16, gun);
  L('x', [.05, 0, GZ], [[0, 0], [0, .052], [1.80, .045], [1.80, 0]], 16, gun);
  L('x', [1.85, 0, GZ], [[0, 0], [0, .05], [.06, .065], [.10, .065], [.10, 0]], 14, gun);
  { const brake = (x0, x1) => { M.box(x0, x1, -.12, .12, GZ - .09, GZ + .09, gun); M.box(x0 + .015, x1 - .015, -.125, .125, GZ - .06, GZ + .06, dark); };
    brake(1.94, 2.03); brake(2.07, 2.16); M.box(2.03, 2.07, -.065, .065, GZ - .06, GZ + .06, gun); }
  // ---- rear: muffler across the lower box, exhaust pipe, tow coupling, lights ----
  L('y', [-2.42, -.37, 1.33], [[0, 0], [0, .10], [.04, .11], [.90, .11], [.94, .10], [.94, 0]], 18, dark);
  for (const yy of [-.25, .40]) M.box(-2.36, -2.32, yy - .02, yy + .02, 1.22, 1.44, dark);
  L('x', [-2.42, -.62, 1.15], [[0, 0], [0, .035], [.12, .035], [.12, 0]], 8, dark);
  L('x', [-2.32, 0, .86], [[0, 0], [0, .12], [-.04, .12], [-.04, .06], [-.10, .06], [-.10, 0]], 16, dark);
  for (const yy of [-.58, .58]) M.box(-2.36, -2.31, yy - .05, yy + .05, .52, .62, dark);
  // ---- running gear: front sprocket, 4 road wheels on 2 leaf-spring bogies, 2 return rollers, rear idler ----
  pz38tRunningGear(M, { trk, trkR, tyre, wheel, dark }, { HW, S1: [1.99, .735], R1: .27, S2: [-1.74, .56], R2: .25, WX: [1.37, .56, -.345, -1.14], WZ: .40, WR: .35,
    RR: [[.95, .84], [.10, .84]], RRr: .065, top: [[-1.0, .86], [.10, .905], [1.0, .97]], ground: [1.38, -1.16], ya: .715, yb: 1.015, yc: .865, k: 1 });
  return M;
}

// Marder III Ausf. H (Sd.Kfz. 138): the Panzer 38(t) hull kept whole (driver's plate with the bow MG ball, rear engine),
// an open casemate on the old turret position with a three-plate front and inward-leaning sides overhanging the tracks,
// the 7.5 cm PaK 40/3 on a pedestal inside, a wire stowage basket on the engine deck.
function buildMarder3H(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 }), inner = M.mat([78, 81, 84], { spec: .03, noise: .8 });
  const canvas = M.mat([128, 118, 92], { spec: .02, noise: 1.2 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m), rv = (x, y, z, m = dark) => M.box(x - .011, x + .011, y - .011, y + .011, z - .011, z + .011, m);
  const HW = .70, UW = .90, DZ = 1.40, FZ = 1.10, CZ = 1.47, TZ = 2.34, WT = .028;   // lower / upper hull half-width, deck, fender top, casemate bottom / top

  // ---- hull: lower hull between the tracks, upper hull over them from the driver's plate back, sloped rear ----
  extrudeXZ(M, [[1.40, .42], [1.64, .64], [1.66, 1.05], [-2.74, 1.05], [-2.84, .72], [-2.60, .42]], -HW, HW, hull);
  extrudeXZ(M, [[.80, 1.06], [.80, DZ], [-2.68, DZ], [-2.80, 1.28], [-2.80, 1.06]], -UW, UW, hull);
  for (const sy of [-1, 1]) {                                                          // fenders, down-turned at the front, rivets along the hull top
    const ya = sy > 0 ? HW : -1.08, yb = sy > 0 ? 1.08 : -HW;
    M.box(-2.86, 1.72, ya, yb, FZ - .025, FZ, hull);
    M.hex8([[1.72, ya, FZ], [1.86, ya, FZ - .10], [1.86, ya, FZ - .13], [1.72, ya, FZ - .03], [1.72, yb, FZ], [1.86, yb, FZ - .10], [1.86, yb, FZ - .13], [1.72, yb, FZ - .03]], hull);
    M.box(-2.86, 1.72, sy > 0 ? 1.06 : -1.08, sy > 0 ? 1.08 : -1.06, FZ - .06, FZ, dark);
    for (let k = 0; k < 18; k++) rv(.70 - k * .19, sy * (UW + .008), DZ - .04);
  }
  // front: transmission plate with spare track links, low deck, driver's plate (bow MG ball, two visors) under the casemate front
  M.hex8([[1.64, -.66, .66], [1.68, -.66, .66], [1.68, .66, .66], [1.64, .66, .66], [1.655, -.66, 1.0], [1.695, -.66, 1.0], [1.695, .66, 1.0], [1.655, .66, 1.0]], dark);
  for (let k = 0; k < 7; k++) { const yy = -.45 + k * .15; M.box(1.68, 1.72, yy - .06, yy + .06, .70, .94, trkR); }
  M.hex8([[1.66, -.73, 1.05], [.78, -.73, 1.05], [.78, .73, 1.05], [1.66, .73, 1.05], [1.66, -.73, 1.075], [.78, -.73, 1.09], [.78, .73, 1.09], [1.66, .73, 1.075]], hull);
  for (const yy of [-.36, .36]) M.box(1.10, 1.45, yy - .20, yy + .20, 1.08, 1.10, dark);   // track-brake access hatches
  const dpx = z => .78 - (z - 1.05) / .42 * .08;                                        // driver's plate leans back: x at height z
  M.hex8([[.78, -.73, 1.05], [.40, -.73, 1.05], [.40, .73, 1.05], [.78, .73, 1.05], [dpx(CZ), -.73, CZ], [.40, -.73, CZ], [.40, .73, CZ], [dpx(CZ), .73, CZ]], hull);
  for (let k = 0; k < 8; k++) rv(dpx(1.44) + .008, -.66 + k * .19, 1.44);
  for (const [y0, y1] of [[-.53, -.25], [.37, .63]]) {                                   // visors
    M.hex8([[dpx(1.21), y0, 1.21], [dpx(1.21) + .04, y0, 1.21], [dpx(1.21) + .04, y1, 1.21], [dpx(1.21), y1, 1.21], [dpx(1.34), y0, 1.34], [dpx(1.34) + .04, y0, 1.34], [dpx(1.34) + .04, y1, 1.34], [dpx(1.34), y1, 1.34]], hull);
    M.box(dpx(1.30) + .035, dpx(1.30) + .045, y0 + .05, y1 - .05, 1.27, 1.29, glass);
  }
  { const bx = dpx(1.23), by = .17, bz = 1.23;                                             // bow MG34 in its ball mount
    L('x', [bx - .02, by, bz], [[0, 0], [0, .14], [.03, .14], [.03, .11], [.07, .10], [.11, .06], [.12, 0]], 18, dark);
    L('x', [bx + .11, by, bz], [[0, 0], [0, .032], [.20, .032], [.20, .016], [.47, .016], [.47, 0]], 10, gun); }
  // ---- casemate: floor over the hull top, three-plate front leaning back, sides leaning in; open top and rear ----
  const BOT = [[.62, .45], [-.40, 1.05], [-1.45, 1.05]], TOP = [[.20, .36], [-.55, .77], [-1.00, .77]];
  const plan = h => [[h[0][0], -h[0][1]], [h[0][0], h[0][1]], ...h.slice(1), ...h.slice(1).reverse().map(([x, y]) => [x, -y])];
  M.prismXY(plan(BOT), DZ, CZ, hull);
  M.prismXY(plan(BOT.map(([x, y]) => [x - .03, y - .03])), CZ, CZ + .004, inner);
  const plate = (q, d) => { v5Slab(M, q, d.map(t => t * WT), hull); v5Slab(M, q.map(p => p.map((t, k) => t + d[k] * (WT + .002))), d.map(t => t * .004), inner); };
  plate([[BOT[0][0], -BOT[0][1], CZ], [BOT[0][0], BOT[0][1], CZ], [TOP[0][0], TOP[0][1], TZ], [TOP[0][0], -TOP[0][1], TZ]], [-1, 0, 0]);
  const cn = Math.hypot(.60, 1.02);
  for (const sy of [-1, 1]) {
    const f = ([x, y]) => [x, sy * y];
    plate([[...f(BOT[0]), CZ], [...f(BOT[1]), CZ], [...f(TOP[1]), TZ], [...f(TOP[0]), TZ]], [-.60 / cn, -sy * 1.02 / cn, 0]);   // cheek
    plate([[...f(BOT[1]), CZ], [...f(BOT[2]), CZ], [...f(TOP[2]), TZ], [...f(TOP[1]), TZ]], [0, -sy, 0]);                       // side
    const sw = z => 1.05 - (z - CZ) / (TZ - CZ) * .28, fx = z => -.40 - (z - CZ) / (TZ - CZ) * .15, rx = z => -1.45 + (z - CZ) / (TZ - CZ) * .45;
    for (const z of [CZ + .05, TZ - .05]) { const n = Math.round((fx(z) - rx(z)) / .12); for (let k = 0; k <= n; k++) rv(rx(z) + .04 + k * (fx(z) - rx(z) - .08) / n, sy * (sw(z) + .008), z); }
    for (let k = 1; k < 7; k++) { const z = CZ + k * (TZ - CZ) / 7; rv(fx(z) - .04, sy * (sw(z) + .008), z); }
    // ammunition racks on the side walls, rounds' bases facing the open rear
    const ry = sw(1.95) - WT - .003;
    M.box(-1.00, -.56, sy > 0 ? .62 : -ry, sy > 0 ? ry : -.62, CZ, 1.95, dark);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) L('x', [-1.00, sy * (.67 + c * .065), 1.62 + r * .16], [[0, 0], [0, .03], [-.012, .03], [-.012, 0]], 8, gun);
    // canvas-cover hoop on the cheek tops
    v5Rod(M, [-.30, sy * .63, TZ - .02], [-.30, sy * .63, 2.52], .014, dark);
  }
  v5Rod(M, [-.30, -.63, 2.52], [-.30, .63, 2.52], .014, dark);
  { const roof = [[TOP[0][0], -TOP[0][1]], [TOP[0][0], TOP[0][1]], [TOP[1][0], TOP[1][1]], [-.60, TOP[1][1]], [-.60, -TOP[1][1]], [TOP[1][0], -TOP[1][1]]];   // roof over the gun
    M.prismXY(roof, TZ - WT, TZ, hull); M.prismXY(roof.map(([x, y]) => [x - .02, y * .96]), TZ - WT - .004, TZ - WT, inner);
    for (let k = 0; k < 9; k++) rv(-.57, -.64 + k * .16, TZ + .008); }
  const xs = z => BOT[0][0] - (z - CZ) / (TZ - CZ) * (BOT[0][0] - TOP[0][0]);           // centre plate face at height z
  for (let k = 0; k < 7; k++) rv(xs(CZ + .05) + .008, -.36 + k * .12, CZ + .05);
  v5FacePlate(M, [[xs(1.90) + .002, -.12, 1.90], [xs(1.90) + .002, .12, 1.90], [xs(2.28) + .002, .12, 2.28], [xs(2.28) + .002, -.12, 2.28]], .004, [0, 0, 1.9], dark);   // gun port
  v5FacePlate(M, [[xs(2.06) + .02, .16, 2.06], [xs(2.06) + .02, .34, 2.06], [xs(2.24) + .10, .34, 2.24], [xs(2.24) + .10, .16, 2.24]], .012, [0, .25, 2.0], hull);  // open sight flap
  M.box(xs(2.06) - .02, xs(2.06) + .03, .16, .34, 2.05, 2.075, dark);
  M.box(-1.45, -1.32, -.88, .88, CZ, 1.60, dark);                                         // rear lip stowage box
  // antenna on a bracket at the left side's top rear
  { const sw = z => 1.05 - (z - CZ) / (TZ - CZ) * .28; M.box(-.46, -.36, sw(2.22) - .01, sw(2.22) + .07, 2.18, 2.26, dark); v5Rod(M, [-.41, sw(2.22) + .04, 2.26], [-.41, sw(2.22) + .04, 3.28], .008, dark, 5); }
  // ---- 7.5 cm PaK 40/3: pedestal, cradle and breech inside, recuperator cover, barrel, double-baffle muzzle brake ----
  const GZ = 1.995;
  M.box(-.45, .02, -.22, .22, CZ, 1.86, dark);
  M.box(-.70, .25, -.13, .13, 1.88, 2.08, gun);                                          // cradle + breech ring
  M.box(-1.10, -.70, -.08, .08, 1.93, 2.03, dark);                                       // recoil guard
  M.box(-.12, .25, -.20, .20, 1.84, 2.14, gun);                                          // gun's own shield block behind the port
  M.hex8([[xs(1.80) - .02, -.12, 1.74], [.66, -.12, 1.74], [.66, .12, 1.74], [xs(1.80) - .02, .12, 1.74], [xs(1.92) - .02, -.12, 1.92], [.75, -.12, 1.92], [.75, .12, 1.92], [xs(1.92) - .02, .12, 1.92]], hull);   // recuperator cover
  L('x', [.22, 0, GZ], [[0, 0], [0, .085], [.08, .085], [.08, .075], [.58, .075], [.60, .06], [.60, 0]], 18, gun);
  L('x', [.80, 0, GZ], [[0, 0], [0, .052], [1.81, .045], [1.81, 0]], 16, gun);
  L('x', [2.60, 0, GZ], [[0, 0], [0, .05], [.06, .065], [.10, .065], [.10, 0]], 14, gun);
  { const brake = (x0, x1) => { M.box(x0, x1, -.12, .12, GZ - .09, GZ + .09, gun); M.box(x0 + .015, x1 - .015, -.125, .125, GZ - .06, GZ + .06, dark); };
    brake(2.69, 2.78); brake(2.83, 2.92); M.box(2.78, 2.83, -.065, .065, GZ - .06, GZ + .06, gun); }
  // ---- engine deck: two hatches, wire basket with a rolled-out tarpaulin ----
  for (const [x0, x1] of [[-1.50, -2.05], [-2.08, -2.62]]) { M.box(x1, x0, -.62, .62, DZ, DZ + .015, hull); M.box(x1 + .15, x1 + .25, -.06, .06, DZ + .015, DZ + .04, dark); }
  { const bz = 1.58, bx0 = -1.50, bx1 = -2.72, by = .86, posts = [];
    v5Slab(M, [[bx0 - .02, -by + .03, DZ + .02], [bx0 - .02, by - .03, DZ + .02], [bx1 + .20, by - .03, 1.50], [bx1 + .20, -by + .03, 1.50]], [0, 0, -.03], canvas);
    const rim = [[bx0, -by], [bx0, by], [bx1, by], [bx1, -by]];
    for (let k = 0; k < 4; k++) { const a = rim[k], b = rim[(k + 1) % 4]; v5Rod(M, [a[0], a[1], bz], [b[0], b[1], bz], .012, dark, 5); posts.push(a); }
    for (const t of [.33, .67]) posts.push([bx0 + (bx1 - bx0) * t, by], [bx0 + (bx1 - bx0) * t, -by]);
    for (const [x, y] of posts) v5Rod(M, [x, y, DZ], [x, y, bz + .012], .012, dark, 5);
    for (let k = 1; k < 12; k++) { const y = -by + k * 2 * by / 12; v5Rod(M, [bx1, y, DZ + .01], [bx1, y, bz], .006, dark, 4); v5Rod(M, [bx1, y, bz], [bx1 + .30, y, bz], .006, dark, 4); }
    v5Rod(M, [bx1 + .30, -by, bz], [bx1 + .30, by, bz], .008, dark, 4); }
  // ---- fender stowage: spare track links front and rear, cleaning rods on the hull sides ----
  for (const sy of [-1, 1]) {
    for (let k = 0; k < 4; k++) { const xx = 1.45 - k * .13; M.box(xx - .055, xx + .055, sy * .80 - .10, sy * .80 + .10, FZ, FZ + .06, trkR); }
    for (let k = 0; k < 5; k++) { const xx = -1.85 - k * .13; M.box(xx - .055, xx + .055, sy * .98 - .07, sy * .98 + .07, FZ, FZ + .06, trkR); }
    for (const x of [-.85, .55]) M.box(x - .02, x + .02, sy > 0 ? UW : -UW - .06, sy > 0 ? UW + .06 : -UW, 1.13, 1.27, dark);
    for (const z of [1.17, 1.23]) L('x', [-.87, sy * (UW + .04), z], [[0, 0], [0, .016], [1.44, .016], [1.44, 0]], 6, wood);
  }
  // ---- rear: exhaust loop and silencer on the rear plate, tail lights, tow hooks ----
  { const rx = -2.84 + .02, cz = .80, cy = 0;
    L('x', [rx, cy, cz], [[0, 0], [0, .11], [-.10, .11], [-.10, 0]], 16, dark);
    const loop = []; for (let k = 0; k <= 16; k++) { const a = k * Math.PI * 2 / 16; loop.push([rx - .05, cy + .30 * Math.cos(a), cz + .27 * Math.sin(a)]); }
    for (let k = 0; k < 16; k++) v5Rod(M, loop[k], loop[k + 1], .03, dark, 6);
    for (const yy of [-.30, .30]) v5Rod(M, [rx + .01, yy, cz], [rx - .05, yy, cz], .03, dark, 6);
    for (const yy of [-.55, .55]) { M.box(-2.80, -2.68, yy - .05, yy + .05, .52, .62, dark); M.box(-2.80, -2.75, yy - .05, yy + .05, .94, 1.02, glass); } }
  // ---- running gear (the 38(t)'s, measured on the render: 775 mm road wheels) ----
  pz38tRunningGear(M, { trk, trkR, tyre, wheel, dark }, { HW, S1: [1.327, .744], R1: .32, S2: [-2.567, .556], R2: .27, WX: [.684, -.157, -1.106, -1.946], WZ: .439, WR: .3875,
    RR: [[.276, .88], [-.623, .824]], RRr: .1115, top: [[-.623, .995], [.276, 1.05]], ground: [.70, -1.97], ya: .765, yb: 1.05, yc: .92, k: .3875 / .35 });
  return M;
}

function buildWespe(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), black = M.mat([22, 24, 26], { shadow: false, noise: 0 });
  const inner = M.mat([78, 81, 84], { spec: .03, noise: .8 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = .62, FZ = 1.08;

  // ---- hull: nose, front cab level (1.37-1.42), compartment floor level (1.10) at the rear ----
  extrudeXZ(M, [[2.28, .36], [2.40, .66], [2.32, 1.05], [1.64, 1.37], [.48, 1.42], [.30, 1.42], [-.25, 1.10], [-2.30, 1.10], [-2.30, .46], [-2.02, .36]], -HW, HW, hull);
  // fenders over the tracks, front mud flaps
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? HW : -1.08, yb = sy > 0 ? 1.08 : -HW;
    M.box(-2.30, 2.20, ya, yb, FZ - .03, FZ, hull);
    M.hex8([[2.20, ya, FZ], [2.42, ya, .92], [2.42, ya, .89], [2.20, ya, FZ - .03], [2.20, yb, FZ], [2.42, yb, .92], [2.42, yb, .89], [2.20, yb, FZ - .03]], hull);
    M.box(-2.30, 2.20, sy > 0 ? 1.06 : -1.08, sy > 0 ? 1.08 : -1.06, FZ - .05, FZ, dark);
    // side louvres on the engine compartment plates (front of the fighting compartment)
    const y0 = sy > 0 ? HW : -HW - .02, y1 = sy > 0 ? HW + .02 : -HW;
    for (const [xa, xb] of [[.45, .03], [-.14, -.32]]) { M.box(xb, xa, y0, y1, 1.13, 1.40, dark); for (let k = 0; k < 6; k++) { const zz = 1.16 + k * .042; M.box(xb + .01, xa - .01, sy > 0 ? HW + .01 : -HW - .035, sy > 0 ? HW + .035 : -HW - .01, zz, zz + .014, hull); } }
  }
  // ---- front: driver's cab with visor (front left), vision block, glacis hatch, headlight, Notek ----
  { const gz = x => 1.05 + (2.32 - x) / .68 * .32;
    M.prismXY([[1.80, -.05], [1.74, -.12], [1.58, -.12], [1.53, -.05], [1.53, .46], [1.58, .53], [1.74, .53], [1.80, .46]], gz(1.80) - .01, gz(1.80) + .025, dark);   // driver's hatch
    M.prismXY([[1.77, -.03], [1.72, -.09], [1.60, -.09], [1.56, -.03], [1.56, .44], [1.60, .50], [1.72, .50], [1.77, .44]], gz(1.80) + .025, gz(1.80) + .04, hull);
    L('x', [1.80, .30, 1.26], [[0, 0], [0, .07], [.05, .07], [.10, .06], [.14, .045], [.14, 0]], 14, dark); M.box(1.93, 1.95, .26, .34, 1.245, 1.275, glass);   // driver's visor block
    L('z', [2.08, -.32, gz(2.08)], [[0, 0], [0, .12], [.02, .12], [.02, .10], [.03, .10], [.03, 0]], 18, hull);         // round inspection plate on the glacis
    L('x', [2.18, -.48, gz(2.18) + .12], [[0, 0], [0, .06], [.04, .075], [.10, .075], [.12, .06], [.12, 0]], 14, dark); L('x', [2.30, -.48, gz(2.18) + .12], [[0, 0], [0, .062], [.006, .06], [.006, 0]], 14, glass);
    L('z', [2.20, .45, gz(2.20)], [[0, 0], [0, .045], [.12, .045], [.12, 0]], 10, dark);                                  // Notek
    for (const yy of [-.40, .40]) { M.box(2.36, 2.44, yy - .05, yy + .05, .58, .68, dark); L('y', [2.43, yy - .05, .63], [[0, 0], [0, .03], [.10, .03], [.10, 0]], 8, dark); } }
  // fender stowage: tool box + jack (right front), spare tracks, crowbar / shovel (left)
  M.box(1.55, 1.85, -1.06, -.70, FZ, FZ + .22, wood); M.box(1.70, 2.05, -1.04, -.80, FZ, FZ + .13, hull);
  L('x', [.40, -.95, FZ + .06], [[0, 0], [0, .06], [.70, .06], [.70, 0]], 12, dark);
  L('x', [.25, .95, FZ + .03], [[0, 0], [0, .02], [1.55, .02], [1.55, 0]], 6, wood); M.box(.26, .55, .86, 1.04, FZ, FZ + .05, dark);
  L('x', [-.10, .80, FZ + .10], [[0, 0], [0, .09], [.40, .09], [.40, 0]], 12, dark);                                   // fire extinguisher / can
  // ---- open fighting compartment: front plate, two flank plates, leaning side walls, rear wall ----
  const WT = .02;
  const Fb = [.30, .40, 1.42], Ft = [-.07, .36, 2.19], Sb = [-.20, 1.08, FZ], St = [-.18, .84, 2.17], Rb = [-2.30, 1.08, FZ], Rt = [-2.12, .86, 1.88];
  const sym = (p, sy) => [p[0], sy * p[1], p[2]];
  v5Slab(M, [sym(Fb, -1), sym(Fb, 1), sym(Ft, 1), sym(Ft, -1)], [-WT, 0, -WT * .5], hull);
  for (const sy of [-1, 1]) {
    v5Slab(M, [sym(Fb, sy), sym(Sb, sy), sym(St, sy), sym(Ft, sy)], [-WT * .7, -sy * WT * .7, 0], hull);
    v5Slab(M, [sym(Sb, sy), sym(Rb, sy), sym(Rt, sy), sym(St, sy)], [0, -sy * WT, -WT * .3], hull);
    v5Slab(M, [[Sb[0] - .03, sy * (Sb[1] - WT - .003), Sb[2] + .02], [Rb[0] + .03, sy * (Rb[1] - WT - .003), Rb[2] + .02], [Rt[0] + .03, sy * (Rt[1] - WT - .003), Rt[2] - .01], [St[0] - .03, sy * (St[1] - WT - .003), St[2] - .01]], [0, -sy * .004, 0], inner);
    for (let k = 0; k < 10; k++) { const t = (k + .5) / 10, x = Sb[0] + (Rb[0] - Sb[0]) * t, zt = St[2] + (Rt[2] - St[2]) * t - .05, yt = St[1] + (Rt[1] - St[1]) * t;   // rivet row under the top edge
      M.box(x - .01, x + .01, sy * (yt + .012) - .01, sy * (yt + .012) + .01, zt - .01, zt + .01, dark); }
    M.box(-1.95, -1.10, sy > 0 ? .70 : -1.0, sy > 0 ? 1.0 : -.70, FZ, 1.55, dark);                                       // ammunition bins
    for (let k = 0; k < 6; k++) { const xx = -1.88 + k * .14; L('y', [xx, sy * .70, 1.45], [[0, 0], [0, .045], [-sy * .05, .045], [-sy * .05, 0]], 10, gun); }
  }
  v5Slab(M, [sym(Rb, -1), sym(Rb, 1), sym(Rt, 1), sym(Rt, -1)], [WT, 0, 0], hull);
  M.box(-2.28, -.20, -1.05, 1.05, FZ, FZ + .01, inner);
  // rear: hinged rear plate lowered as a platform, lights, tow coupling
  M.box(-2.62, -2.30, -.70, .70, 1.36, 1.39, hull); for (const sy of [-1, 1]) M.box(-2.60, -2.32, sy * .68 - .015, sy * .68 + .015, 1.30, 1.39, dark);
  for (const sy of [-1, 1]) { L('x', [-2.28, sy * .95, FZ + .045], [[0, 0], [0, .045], [-.06, .045], [-.06, 0]], 10, dark); M.box(-2.30, -2.22, sy * .95 - .03, sy * .95 + .03, FZ, FZ + .02, dark); }
  L('x', [-2.30, 0, .70], [[0, 0], [0, .08], [-.08, .08], [-.08, .04], [-.20, .04], [-.20, 0]], 12, dark);
  L('z', [-.56, .84, 2.02], [[0, 0], [0, .03], [.10, .03], [.10, 0]], 8, dark);                                         // antenna base on the left wall
  // ---- 10.5 cm leFH 18/2 (elevated ~31°): pedestal, cradle, recuperator, barrel, muzzle brake, sight ----
  { const ang = 32.7 * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang), O = [-.62, 0, 1.86], at = t => [O[0] + ca * t, O[1], O[2] + sa * t];
    M.box(-1.05, -.35, -.30, .30, FZ, 1.60, dark);                                                                     // pedestal / top carriage
    for (const sy of [-1, 1]) v5Slab(M, [[-.95, sy * .20, 1.60], [-.30, sy * .20, 1.60], [-.40, sy * .20, 1.95], [-.80, sy * .20, 1.95]], [0, -sy * .04, 0], dark);   // trunnion cheeks
    v5Rod(M, at(-.60), at(.75), .11, gun, 12);                                                                          // cradle / breech
    v5Rod(M, at(-.80), at(-.55), .15, gun, 10);
    v5Rod(M, at(.75), at(1.86), .062, gun, 14);                                                                         // barrel
    v5Rod(M, [at(-.30)[0], 0, at(-.30)[2] - .14], [at(1.25)[0], 0, at(1.25)[2] - .14], .055, gun, 10);                   // recuperator below
    v5Rod(M, [at(-.50)[0], 0, at(-.50)[2] + .13], [at(1.00)[0], 0, at(1.00)[2] + .13], .045, gun, 10);                 // buffer above
    const mb0 = at(1.86), mb1 = at(2.12); v5Rod(M, mb0, mb1, .10, gun, 8);                                              // muzzle brake
    v5Rod(M, at(1.92), at(2.06), .106, dark, 8);
    M.box(-.50, -.36, .16, .24, 1.95, 2.15, dark); M.box(-.48, -.40, .17, .23, 2.15, 2.20, glass);                      // sight
    for (const sy of [-1, 1]) M.box(-.30, .10, sy * .30 - .015, sy * .30 + .015, 1.42, 1.80, hull); }                    // gun shield side plates behind the front plate
  // ---- running gear: sprocket, 5 road wheels on leaf springs, 3 return rollers, idler ----
  const S1 = [2.00, .60], S2 = [-1.71, .59], WX = [1.43, .91, .34, -.28, -.87], WZ = .30, WR = .27;
  const out = [];
  v5Arc(out, S1, .38, Math.PI / 2, -1.85, 14);
  out.push([1.40, 0], [-.95, 0]);
  v5Arc(out, S2, .33, -2.2, -Math.PI * 1.5, 12);
  out.push([-1.0, .965], [1.40, .98]);
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? .66 : -1.0, yb = sy > 0 ? 1.0 : -.66, yc = sy * .83, f = sy;
    v5Track(M, out, ya, yb, .055, .085, trk, trkR);
    for (const x of WX) {
      L('y', [x, yc, WZ], [[-.13 * f, 0], [-.13 * f, WR * .82, wheel], [-.13 * f, WR * .86, tyre], [-.09 * f, WR, tyre], [-.02 * f, WR, tyre], [-.01 * f, WR * .86, tyre], [.01 * f, WR * .86, tyre], [.02 * f, WR, tyre], [.09 * f, WR, tyre], [.13 * f, WR * .86, tyre], [.13 * f, WR * .82, wheel], [.10 * f, WR * .5, wheel], [.10 * f, 0, wheel]], 22, tyre);
      L('y', [x, yc + .10 * f, WZ], [[0, 0], [0, .07], [.03 * f, .05], [.04 * f, .02], [.04 * f, 0]], 12, dark);
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; L('y', [x + .12 * Math.cos(a), yc + .10 * f, WZ + .12 * Math.sin(a)], [[0, 0], [0, .012], [.01 * f, .012], [.01 * f, 0]], 5, dark); }
      extrudeXZ(M, [[x - .02, WZ + .04], [x + .04, WZ - .02], [x + .32, .62], [x + .26, .70]], sy > 0 ? HW - .01 : -HW - .06, sy > 0 ? HW + .06 : -HW + .01, dark);   // swing arm
      extrudeXZ(M, [[x + .20, .66], [x + .42, .72], [x + .42, .76], [x + .16, .72]], sy > 0 ? HW + .01 : -HW - .07, sy > 0 ? HW + .07 : -HW - .01, black);           // quarter-elliptic leaf spring
    }
    for (const x of [1.35, .30, -.75]) { L('y', [x, sy * HW, .86], [[0, 0], [0, .03], [sy * .12, .03], [sy * .12, 0]], 8, dark); L('y', [x, yc, .86], [[-.06 * f, 0], [-.06 * f, .085, tyre], [.06 * f, .085, tyre], [.06 * f, 0]], 14, tyre); }
    L('y', [S1[0], yc, S1[1]], [[-.11 * f, 0], [-.11 * f, .28, wheel], [-.06 * f, .28, wheel], [-.06 * f, .22, dark], [.06 * f, .22, dark], [.06 * f, .28, wheel], [.11 * f, .28, wheel], [.11 * f, .10, wheel], [.13 * f, .09, wheel], [.13 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 20; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 10, .27, .35, .06, .035, yc - .09, yc + .09, wheel);
    L('y', [S1[0], yc + .13 * f, S1[1]], [[0, 0], [0, .08], [.03 * f, .06], [.03 * f, 0]], 12, dark);
    L('y', [S2[0], yc, S2[1]], [[-.09 * f, 0], [-.09 * f, .27, wheel], [.09 * f, .27, wheel], [.09 * f, .21, wheel], [.05 * f, .19, dark], [.05 * f, .07, dark], [.10 * f, .07, wheel], [.10 * f, 0, wheel]], 22, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, S2[0], S2[1], k * Math.PI / 4 + .2, .06, .20, .045, .03, yc + .05 * f - .01, yc + .05 * f + .01, dark);
    extrudeXZ(M, [[2.25, .95], [2.32, .72], [2.05, .48], [1.85, .80]], sy > 0 ? HW - .01 : -HW - .06, sy > 0 ? HW + .06 : -HW + .01, dark);
  }
  return M;
}


function buildHummel(paint, opt = {}) {   // opt.nashorn: the Nashorn's lower front walls, gun shield and 8.8 cm PaK 43/1 on the same chassis
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const NAS = !!opt.nashorn, zF = NAS ? 2.57 : 2.70;                                                // the walls' front top
  const { hull, dark, gun, wheel, trk, trkR, tyre, black, grille, inner, glass } = K;
  const HW = .98, FZ = 1.30, FW = 1.485, YT = 1.26, LEAN = .2607, Yw = z => FW - (z - FZ) * LEAN;   // side wall half-width at height z
  // ---- hull: nose plate, glacis, driver's superstructure, deck under the fighting compartment, rear plate ----
  extrudeXZ(M, [[2.82, .50], [2.82, 1.05], [2.15, 1.30], [1.98, 1.77], [.80, 1.77], [.80, FZ], [-3.0, FZ], [-3.0, .62], [-2.78, .45], [2.55, .45]], -HW, HW, hull);
  M.box(2.15, 2.86, -HW, HW, 1.02, 1.06, dark);                                                                                   // nose / glacis seam
  for (const yy of [-.62, .62]) { M.box(2.80, 2.90, yy - .07, yy + .07, .62, .80, dark); L('y', [2.88, yy - .08, .71], [[0, 0], [0, .045], [.16, .045], [.16, 0]], 10, dark); }   // tow shackles
  const gx = z => 2.82 - (z - 1.05) / .25 * .67, fp = z => 2.15 - (z - 1.30) / .47 * .17;
  for (const sy of [-1, 1]) {                                                                                                     // final-drive covers on the glacis
    const y0 = sy * .30, y1 = sy * .80; M.hex8([[gx(1.10), y0, 1.10], [gx(1.10), y1, 1.10], [gx(1.25), y1, 1.25], [gx(1.25), y0, 1.25], [gx(1.10) + .03, y0, 1.12], [gx(1.10) + .03, y1, 1.12], [gx(1.25) + .03, y1, 1.27], [gx(1.25) + .03, y0, 1.27]], hull); }
  // driver's visor (left) + periscope ports, small visor right, headlights, Notek
  M.hex8([[fp(1.48) + .005, .30, 1.48], [fp(1.48) + .005, .70, 1.48], [fp(1.64) + .005, .70, 1.64], [fp(1.64) + .005, .30, 1.64], [fp(1.48) + .06, .30, 1.48], [fp(1.48) + .06, .70, 1.48], [fp(1.64) + .06, .70, 1.64], [fp(1.64) + .06, .30, 1.64]], hull);
  M.box(fp(1.56) + .055, fp(1.56) + .065, .38, .62, 1.55, 1.58, black);
  M.box(fp(1.62) - .005, fp(1.56) + .04, -.62, -.40, 1.50, 1.62, hull); M.box(fp(1.56) + .035, fp(1.56) + .045, -.58, -.44, 1.55, 1.57, black);
  for (const sy of [-1, 1]) { L('x', [2.18, sy * .82, 1.47], [[0, 0], [0, .07], [.04, .085], [.13, .085], [.14, .07], [.14, 0]], 14, dark); L('x', [2.32, sy * .82, 1.47], [[0, 0], [0, .072], [.006, .07], [.006, 0]], 14, glass); M.box(2.16, 2.26, sy * .82 - .02, sy * .82 + .02, 1.30, 1.40, dark); }
  L('z', [1.92, .55, 1.77], [[0, 0], [0, .05], [.06, .05], [.06, 0]], 10, dark);
  // superstructure roof: two round hatches (driver / radio operator), periscopes
  for (const yy of [.52, -.50]) { L('z', [1.62, yy, 1.77], [[0, 0], [0, .24], [.03, .24], [.03, .20], [.045, .20], [.045, 0]], 22, hull); M.box(1.50, 1.74, yy - .015, yy + .015, 1.815, 1.83, dark); }
  M.box(1.10, 1.30, -.90, -.62, 1.77, 1.83, dark);
  // ---- fenders (track guards ±HW … FW at FZ), front mudguards sloping to the tip, rear mudguards sloping down, outer lips, stowage ----
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? HW : -FW, yb = sy > 0 ? FW : -HW;
    M.box(-2.52, 2.88, ya, yb, FZ - .03, FZ, hull);
    M.box(-2.52, 2.88, sy > 0 ? FW - .015 : -FW, sy > 0 ? FW : -FW + .015, FZ - .09, FZ, hull);
    M.hex8([[2.88, ya, FZ], [3.05, ya, .92], [3.05, yb, .92], [2.88, yb, FZ], [2.86, ya, FZ - .03], [3.02, ya, .90], [3.02, yb, .90], [2.86, yb, FZ - .03]], hull);
    M.hex8([[-2.52, ya, FZ], [-3.40, ya, .80], [-3.40, yb, .80], [-2.52, yb, FZ], [-2.50, ya, FZ - .03], [-3.37, ya, .78], [-3.37, yb, .78], [-2.50, yb, FZ - .03]], hull);
    L('x', [-3.25, sy * 1.53, 1.17], [[0, 0], [0, .055], [2.05, .055], [2.05, 0]], 12, dark);                                     // exhaust pipe along the side to the rear
    for (const x of [-1.5, -2.5]) M.box(x - .03, x + .03, sy > 0 ? FW - .02 : -1.56, sy > 0 ? 1.56 : -FW + .02, 1.12, 1.22, dark);
    L('x', [2.05, sy * 1.25, FZ + .06], [[0, 0], [0, .06], [.65, .06], [.65, 0]], 10, M.mat([112, 84, 56], { spec: .03, noise: 1.3 }));   // jack block / tool roll
  }
  // ---- fighting compartment (open top): side walls on the fenders, cheek plates, front plate, rear plate with door; inner faces, floor, ammunition racks ----
  for (const sy of [-1, 1]) {
    const S = (x, z) => [x, sy * Yw(z), z];
    v5Slab(M, [S(.76, FZ), S(-3.15, FZ), S(-2.97, 2.28), S(-.10, zF)], [0, -sy * .025, -.007], hull);                              // side wall
    v5Slab(M, [[.70, sy * (Yw(FZ) - .03), FZ + .01], [-3.10, sy * (Yw(FZ) - .03), FZ + .01], [-2.94, sy * (Yw(2.28) - .03), 2.27], [-.08, sy * (Yw(zF - .01) - .03), zF - .02]], [0, -sy * .004, 0], inner);
    v5Slab(M, [[1.14, sy * 1.0, FZ], S(.76, FZ), S(-.10, zF), [.27, sy * 1.0, zF - .03]], [-.018, -sy * .012, 0], hull);            // cheek plate
    L('x', [-2.97, sy * (Yw(2.28) - .01), 2.28], [[0, 0], [0, .012], [2.87, .012], [2.87, 0]], 6, dark);
    // air louvres (engine intake) on the lower front of the side wall: frame + 4 slats
    const W = (x, z, o = 0) => [x, sy * (Yw(z) + o), z];
    v5FacePlate(M, [W(.48, 1.33), W(-.80, 1.33), W(-.80, 1.71), W(.48, 1.71)], .03, [-.2, 0, 1.6], dark);
    for (let k = 0; k < 4; k++) { const z = 1.37 + k * .085; v5FacePlate(M, [W(.44, z, .028), W(-.76, z, .028), W(-.76, z + .05, .018), W(.44, z + .05, .018)], .012, [-.2, 0, 1.6], grille); }
    for (const x of [.30, -.15, -.60]) v5FacePlate(M, [W(x + .015, 1.34, .03), W(x - .015, 1.34, .03), W(x - .015, 1.70, .03), W(x + .015, 1.70, .03)], .012, [-.2, 0, 1.6], dark);
    for (let k = 0; k < 10; k++) { const x = .55 - k * .37; if (x + .012 > .76 - (2.21 - k * .01 - FZ) / (zF - FZ) * .86) continue; v5FacePlate(M, [W(x + .012, 2.18 - k * .01), W(x - .012, 2.18 - k * .01), W(x - .012, 2.21 - k * .01), W(x + .012, 2.21 - k * .01)], .012, [-.2, 0, 1.6], dark); }   // rivet line
    M.box(-2.90, -1.10, sy > 0 ? 1.08 : -1.42, sy > 0 ? 1.42 : -1.08, FZ, FZ + .42, inner);                                         // ammunition racks
    for (let k = 0; k < 7; k++) L('z', [-1.25 - k * .25, sy * 1.25, FZ + .42], [[0, 0], [0, .075], [.012, .075], [.012, 0]], 12, M.mat([168, 132, 60], { spec: .5, noise: .3 }));
  }
  v5Slab(M, [[.84, -1.0, 1.77], [.84, 1.0, 1.77], [.27, 1.0, zF - .03], [.27, -1.0, zF - .03]], [-.025, 0, -.016], hull);                    // front plate
  v5Slab(M, [[-2.97, -Yw(2.28), 2.28], [-2.97, Yw(2.28), 2.28], [-3.15, FW, FZ], [-3.15, -FW, FZ]], [.025, 0, -.005], hull);           // rear plate
  { const R = (y, z) => [-2.97 - (2.28 - z) / .98 * .18 - .004, y, z];                                                                 // rear door (two leaves) + hinges
    for (const [y0, y1] of [[-.40, -.01], [.01, .40]]) { v5FacePlate(M, [R(y0, 1.45), R(y1, 1.45), R(y1, 2.15), R(y0, 2.15)], .014, [-2.5, 0, 1.8], hull);
      const ye = Math.abs(y0) > Math.abs(y1) ? y0 : y1; for (const z of [1.60, 2.00]) { const p = R(ye, z); M.box(p[0] - .04, p[0], ye - .05, ye + .05, z - .03, z + .03, dark); } } }
  M.box(-3.0, .80, -1.45, 1.45, FZ, FZ + .02, inner);                                                                              // floor
  // ---- rear: muffler across the plate, tow brackets, idler housings ----
  L('y', [-3.10, -.95, 1.08], [[0, 0], [0, .10], [1.90, .10], [1.90, 0]], 14, dark);
  for (const yy of [-.70, .70]) { M.box(-3.12, -3.00, yy - .06, yy + .06, .70, .90, dark); L('y', [-3.10, yy - .07, .80], [[0, 0], [0, .045], [.14, .045], [.14, 0]], 10, dark); }
  if (NAS) {   // ---- 8.8 cm PaK 43/1 (L/71): axis Z 2.26, the thick tube to X 2.55, the clamp ring, the muzzle brake to X 5.04; recoil cylinder below,
    //   the shield column round the cradle, breech, sight, top carriage on the floor ----
    const BZ = 2.26;
    M.box(-1.45, -.60, -.20, .20, BZ - .20, BZ + .20, gun);                                                                         // breech ring + block
    L('x', [-.60, 0, BZ], [[0, 0], [0, .12], [1.15, .10], [3.15, .10], [3.15, .085], [3.30, .085], [3.30, .062], [5.09, .062], [5.09, .09],
      [5.36, .09], [5.36, .07], [5.40, .07], [5.40, .09], [5.64, .09], [5.64, 0]], 18, gun);                                      // tube, clamp ring, double-baffle brake
    v120Bore(M, K, 5.04, 0, BZ, .088);
    L('x', [-.30, 0, BZ - .16], [[0, 0], [0, .06], [1.85, .06], [1.85, 0]], 12, gun);                                               // recoil cylinder below
    M.box(-.60, .55, -.16, .16, BZ - .26, BZ - .08, hull);                                                                           // cradle
    M.hex8([[.12, -.15, 1.95], [.55, -.15, 1.95], [.55, .15, 1.95], [.12, .15, 1.95], [.12, -.13, 2.75], [.43, -.13, 2.75], [.43, .13, 2.75], [.12, .13, 2.75]], hull);   // the shield column
    M.box(-.70, -.40, .20, .30, BZ + .05, BZ + .32, dark); M.box(-.705, -.695, .22, .28, BZ + .18, BZ + .27, glass);              // sight (left)
    L('y', [-.80, .20, BZ - .10], [[0, 0], [0, .13], [.02, .13], [.02, 0]], 16, dark); L('y', [-.60, -.20, BZ - .10], [[0, 0], [0, .12], [-.02, .12], [-.02, 0]], 16, dark);
    M.box(-.90, -.20, -.50, .50, FZ, BZ - .26, hull);                                                                                // top carriage on the floor
    for (const sy of [-1, 1]) v5Rod(M, [2.64, sy * .90, 1.12], [2.64, sy * .06, BZ - .12], .035, dark, 6);                         // travel lock on the nose
    v5Rod(M, [2.64, -.62, 1.70], [2.64, .62, 1.70], .025, dark, 6);
    M.box(2.58, 2.70, -.14, .14, BZ - .14, BZ - .08, dark); for (const sy of [-1, 1]) M.box(2.58, 2.70, sy * .12 - .025, sy * .12 + .025, BZ - .14, BZ + .1, dark);
  } else
  // ---- 15 cm sFH 18/1: trunnion (−.51, 2.23), bore .17 above → Z 2.40: L/29.5 tube 4.44 m to the muzzle X 3.66 (thick to X 1.59), recuperator above
  //   (X −.81 … .71, Z 2.73), recoil brake below (X .59 … 1.33), armoured cradle housing in the front plate (X .69 … .99), breech, sight, handwheels ----
  { const TX = -.51, TZr = 2.23, BZ = TZr + .17;
    M.box(TX - .70, TX - .27, -.21, .21, TZr - .03, TZr + .37, gun);                                                                 // breech ring + block
    L('x', [TX - .27, 0, BZ], [[0, 0], [0, .15], [.62, .145], [2.37, .145], [2.39, .112], [4.38, .108], [4.40, .122], [4.44, .122], [4.44, 0]], 18, gun);
    v120Bore(M, K, 3.66, 0, BZ, .149);
    L('x', [-.14, 0, 2.72], [[0, 0], [0, .12], [.86, .12], [.88, .13], [.94, .13], [.96, .08], [.96, 0]], 18, gun);                       // recuperator above (drawing: X −.12 … .80)
    M.box(-.40, -.10, -.10, .10, 2.55, 2.66, gun);
    L('x', [.59, 0, 2.03], [[0, 0], [0, .105], [.66, .105], [.70, .085], [.74, .04], [.74, 0]], 16, gun);                              // recoil brake below
    M.box(TX - .20, .62, -.16, .16, TZr - .25, TZr + .05, hull);                                                                     // cradle
    for (const x of [-.05, .45]) M.box(x, x + .06, -.17, .17, TZr - .02, TZr + .58, dark);                                          // cradle bands
    M.box(.69, .99, -.21, .21, 2.15, 2.58, hull); M.box(.97, 1.00, -.17, .17, 2.19, 2.54, dark);                                   // armoured cradle housing
    M.box(TX - .55, TX - .20, .21, .31, TZr + .10, TZr + .40, dark); M.box(TX - .555, TX - .545, .23, .29, TZr + .25, TZr + .34, glass);   // sight (left)
    L('y', [TX - .35, .30, TZr - .05], [[0, 0], [0, .14], [.02, .14], [.02, 0]], 16, dark); L('y', [TX - .15, -.21, TZr - .05], [[0, 0], [0, .13], [-.02, .13], [-.02, 0]], 16, dark);
    M.box(TX - .30, TX + .30, -.50, .50, FZ, TZr - .25, hull);                                                                      // mount / top carriage on the floor
    // travel lock: A-frame on the nose, clamp round the tube
    for (const sy of [-1, 1]) v5Rod(M, [2.64, sy * .90, 1.12], [2.64, sy * .06, BZ - .17], .035, dark, 6);
    v5Rod(M, [2.64, -.62, 1.70], [2.64, .62, 1.70], .025, dark, 6);
    M.box(2.58, 2.70, -.19, .19, BZ - .19, BZ - .13, dark); for (const sy of [-1, 1]) M.box(2.58, 2.70, sy * .165 - .025, sy * .165 + .025, BZ - .19, BZ + .12, dark); M.box(2.58, 2.70, -.19, .19, BZ + .12, BZ + .16, dark); }
  // ---- running gear: Pz IV double road wheels in four leaf-spring bogies, four return rollers, front sprocket, rear idler, track ----
  const C1 = [2.50, .72], R1 = .40, C2 = [-2.56, .58], R2 = .36, WX = [1.82, 1.33, .80, .30, -.25, -.74, -1.32, -1.78], WZ = .29, RX = [1.64, .57, -.47, -1.46], RZ = .97;
  const out = [];
  v5Arc(out, C1, R1 + .03, Math.PI / 2, -1.85, 14);
  out.push([2.05, 0], [-2.05, 0]);
  v5Arc(out, C2, R2 + .05, -2.05, -Math.PI * 1.5, 12);
  out.push([-1.70, 1.08], [1.90, 1.10]);
  for (const sy of [-1, 1]) {
    const ys = sy * YT, f = sy;
    v5Track(M, out, ys - .20, ys + .20, .07, .12, trk, trkR);
    for (let k = 0; k < 8; k++) p4Wheel(M, WX[k], ys, WZ, f, wheel, tyre, dark, L);
    for (let k = 0; k < 8; k += 2) {
      const xc = (WX[k] + WX[k + 1]) / 2;
      M.box(xc - .16, xc + .16, sy > 0 ? HW : -1.14, sy > 0 ? 1.14 : -HW, .56, .74, dark);
      M.box(xc - .13, xc + .13, sy * 1.15 - .015, sy * 1.15 + .015, .58, .72, wheel);
      L('x', [xc - .25, sy * 1.13, .44], [[0, 0], [0, .06], [.50, .06], [.50, 0]], 10, dark);
      M.box(xc - .25, xc + .25, sy > 0 ? 1.05 : -1.17, sy > 0 ? 1.17 : -1.05, .40, .47, dark);
    }
    for (let k = 0; k < 4; k++) {
      const x = RX[k];
      L('y', [x, sy * HW, RZ], [[0, 0], [0, .06], [.22 * sy, .06], [.22 * sy, .045]], 10, dark);
      L('y', [x, ys, RZ], [[-.05 * f, 0], [-.05 * f, .105, tyre], [.05 * f, .105, tyre], [.05 * f, .08, wheel], [.07 * f, .075, wheel], [.07 * f, 0, wheel]], 18, tyre);
    }
    L('y', [C1[0], ys, C1[1]], [[-.12 * f, 0], [-.12 * f, .31, wheel], [-.10 * f, .335, wheel], [-.06 * f, .335, wheel], [-.06 * f, .30, dark], [.06 * f, .30, dark], [.06 * f, .335, wheel], [.10 * f, .335, wheel], [.12 * f, .31, wheel], [.12 * f, .17, wheel], [.15 * f, .156, wheel], [.15 * f, 0, wheel]], 28, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, C1[0], C1[1], k * Math.PI / 4 + .2, .16, .31, .07, .04, ys + .105 * f - .012, ys + .105 * f + .012, dark);
    for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10 + .05; pnRadial(M, C1[0], C1[1], a, .335, .43, .075, .05, ys - .11, ys + .11, wheel); }
    L('y', [C1[0], ys + .15 * f, C1[1]], [[0, 0], [0, .085], [.03 * f, .085], [.03 * f, .04], [.05 * f, .04], [.05 * f, 0]], 14, dark);
    L('y', [C2[0], ys, C2[1]], [[-.11 * f, 0], [-.11 * f, .295, wheel], [-.06 * f, .31, wheel], [.06 * f, .31, wheel], [.11 * f, .295, wheel], [.11 * f, .20, wheel], [.07 * f, .17, dark], [.07 * f, .09, dark], [.13 * f, .09, wheel], [.13 * f, 0, wheel]], 26, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, C2[0], C2[1], k * Math.PI / 4 + .1, .09, .295, .05, .03, ys + .09 * f - .01, ys + .09 * f + .01, dark);
    L('y', [C2[0], ys + .13 * f, C2[1]], [[0, 0], [0, .09], [.03 * f, .09], [.03 * f, .05], [.05 * f, .05], [.05 * f, 0]], 14, dark);
    extrudeXZ(M, [[-2.15, .95], [-2.48, .66], [-2.62, .50], [-2.26, .56]], sy > 0 ? HW : -1.14, sy > 0 ? 1.14 : -HW, dark);
    extrudeXZ(M, [[2.45, 1.0], [2.72, .76], [2.62, .62], [2.34, .90]], sy > 0 ? HW : -1.14, sy > 0 ? 1.14 : -HW, dark);
    L('y', [C1[0], sy * HW, C1[1]], [[0, 0], [0, .17], [(ys - .12 * f) - sy * HW, .17], [(ys - .12 * f) - sy * HW, 0]], 16, dark);   // final drive housing
  }
  return M;
}

function buildNashorn(paint) { return buildHummel(paint, { nashorn: true }); }

function buildBergepanther(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const rack = M.mat([62, 58, 52], { shadow: false, noise: 1.2 }), grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([20, 26, 30], { spec: .8, shadow: false, noise: 0 });
  const wood = M.mat([118, 90, 60], { spec: .03, noise: 1.4 }), innerM = M.mat([78, 81, 84], { spec: .03, noise: .8 }), canvas = M.mat([96, 92, 70], { spec: .03, noise: 1.2 }), chain = M.mat([58, 56, 54], { spec: .3, noise: .4 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const DZ = 1.90, SKT = 1.46;
  const glZ = x => 1.0 + (3.20 - x) * .719;
  // ---- hull ----
  M.hex8([[-2.85, -.90, .52], [2.88, -.90, .52], [2.88, .90, .52], [-2.85, .90, .52],                       // lower tub between the tracks + sloped lower nose
          [-2.95, -.90, 1.05], [3.20, -.90, 1.00], [3.20, .90, 1.00], [-2.95, .90, 1.05]], hull);
  M.box(-2.92, 2.56, -1.50, 1.50, .96, SKT, hull);                                                         // sponson (no skirts on the Bergepanther)
  loftXY(M, [[-2.95, -1.47], [2.56, -1.47], [2.56, 1.47], [-2.95, 1.47]], [[-2.95, -1.26], [1.94, -1.26], [1.94, 1.26], [-2.95, 1.26]], SKT, DZ, hull);   // superstructure: sloped sides, 36° upper front plate
  { const q = [[3.20, -.88], [3.20, .88], [2.56, 1.47], [2.56, -1.47]];                                      // glacis (lower nose → upper front plate)
    M.hex8(q.map(([x, y]) => [x, y, glZ(x) - .07]).concat(q.map(([x, y]) => [x, y, glZ(x) + .012])), hull); }
  // rear: vertical lower plate, overhanging sloped rear plate, exhaust armour boxes with tail pipes
  M.box(-3.00, -2.90, -1.50, 1.50, .55, SKT, hull);
  M.box(-3.02, -3.00, -1.30, 1.30, .60, 1.40, dark);                                                    // rear-plate frame
  extrudeXZ(M, [[-2.95, SKT], [-3.27, 1.77], [-3.29, DZ], [-2.90, DZ], [-2.90, SKT]], -1.34, 1.34, hull);
  for (const sy of [-1, 1]) {
    extrudeXZ(M, [[-3.04, 1.30], [-3.29, 1.23], [-3.55, 1.71], [-3.18, 1.71]], sy * .40 - .15, sy * .40 + .15, dark);
    L('x', [-3.69, sy * .40, 1.77], [[0, 0], [0, .06], [.30, .06], [.30, 0]], 10, dark);
    L('x', [-3.69, sy * .40, 1.77], [[0, 0], [0, .035], [.04, .035], [.04, 0]], 8, grille);
    L('x', [-3.14, sy * 1.12, .98], [[0, 0], [0, .055], [.14, .055], [.14, 0]], 10, dark);                      // tow hooks
    L('x', [-3.06, sy * 1.30, .74], [[0, 0], [0, .115], [.05, .115], [.05, .07], [.08, .07], [.08, 0]], 14, dark);   // idler adjuster covers
  }
  // front mudguards (curved nose, flat top at Z 1.49) with ribbed cover strips
  const fend = [[3.44, .90], [3.40, 1.12], [3.29, 1.31], [3.14, 1.42], [2.99, 1.48], [2.56, 1.49], [2.56, .90]];
  extrudeXZ(M, fend, .86, 1.60, hull); extrudeXZ(M, fend, -1.60, -.86, hull);
  for (const sy of [-1, 1]) {
    for (const yy of [1.03, 1.22, 1.41]) M.box(2.62, 3.02, sy > 0 ? yy - .015 : -yy - .015, sy > 0 ? yy + .015 : -yy + .015, 1.49, 1.515, dark);
    L('z', [2.40, sy * 1.17, 1.56], [[0, 0], [0, .075], [.07, .075], [.07, .04], [.09, .04], [.09, 0]], 10, dark);   // lifting / towing eyes on the hull-front corners
  }
  // ---- front deck: hatches, driver's vision port, bow MG ----
  for (const sy of [-1, 1]) {
    pnOct(M, 1.36, sy * .58, .25, .36, .10, DZ, DZ + .035, dark);
    pnOct(M, 1.36, sy * .58, .21, .31, .09, DZ + .035, DZ + .06, hull);
    M.box(1.28, 1.44, sy * .58 - .03, sy * .58 + .03, DZ + .06, DZ + .075, dark);
  }
  { const xa = 2.18, xb = 2.42, ya = .26, yb = .66, zt = 1.78;                                                // driver's vision port housing on the glacis
    M.hex8([[xb, ya, glZ(xb) - .03], [xb, yb, glZ(xb) - .03], [xa, yb, glZ(xa) - .03], [xa, ya, glZ(xa) - .03], [xb - .02, ya, zt], [xb - .02, yb, zt], [xa + .02, yb, zt], [xa + .02, ya, zt]], hull);
    M.box(xb - .03, xb - .005, .30, .62, 1.66, 1.71, glass); }
  L('x', [2.48, -.42, glZ(2.48) + .06], [[-.10, 0], [-.10, .09], [-.03, .125], [.05, .125], [.09, .09], [.10, .035], [.34, .025], [.34, 0]], 16, hull);   // bow MG ball + barrel
  // ---- engine deck: 4 louvred intakes, 2 fan covers, filler plate, exhaust pots ----
  for (const sy of [-1, 1]) {
    for (const [x0, x1] of [[-3.26, -2.85], [-1.79, -1.38]]) {
      const ya = sy > 0 ? .57 : -1.27, yb = sy > 0 ? 1.27 : -.57;
      M.box(x0, x1, ya, yb, DZ, DZ + .02, hull);
      M.box(x0 + .02, x1 - .02, ya + .02, yb - .02, DZ + .02, DZ + .045, grille);
      for (let k = 0; k < 4; k++) { const xx = x0 + .05 + k * .1; M.box(xx, xx + .025, ya + .02, yb - .02, DZ + .045, DZ + .062, dark); }
    }
    L('z', [-2.32, sy * .87, DZ], [[0, 0], [0, .35], [.07, .35], [.07, .31], [.03, .31], [.03, 0]], 28, hull);   // fan cover ring
    L('z', [-2.32, sy * .87, DZ + .02], [[0, 0], [0, .31], [.012, .31], [.012, 0]], 28, grille);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2; M.rectZ(-2.32 + .21 * Math.cos(a), sy * .87 + .21 * Math.sin(a), a, .22, .028, DZ + .03, DZ + .06, hull); }
    L('z', [-2.32, sy * .87, DZ + .03], [[0, 0], [0, .12], [.04, .12], [.05, .08], [.05, 0]], 14, hull);        // fan hub
    // exhaust pots on the rear deck
    L('z', [-2.88, sy * .29, DZ], [[0, 0], [0, .14], [.03, .14], [.03, .075], [.26, .075], [.28, .06], [.28, 0]], 14, dark);
  }
  pnOct(M, -2.10, 0, .52, .39, .10, DZ, DZ + .022, dark);                                                      // raised filler plate between the fans
  for (const sy of [-1, 1]) L('z', [-2.21, sy * .185, DZ + .022], [[0, 0], [0, .165], [.035, .165], [.035, .125], [.06, .125], [.06, 0]], 18, hull);   // coolant / oil filler caps
  L('z', [-2.79, 0, DZ], [[0, 0], [0, .13], [.02, .13], [.02, .06], [.04, .06], [.04, 0]], 14, dark);        // starter-crank cover
  // ---- hull sides: spare track links in holders, tow cable, tool clamps ----
  for (const sy of [-1, 1]) {
    for (const [x0, x1] of [[1.72, 2.30], [-.02, 1.02]]) { pnSlopeRow(M, sy, x0, x1, 1.72, 1.92, .03, dark);
      for (let r = 0; Math.round((x1 - x0) / .27) > r; r++) { const xs = x0 + .02 + r * .27; pnSlopeRow(M, sy, xs, xs + .23, 1.74, 1.90, .08, rack); pnSlopeRow(M, sy, xs + .07, xs + .16, 1.78, 1.86, .10, dark); } }
    pnSlopeRow(M, sy, -2.80, 1.60, 1.55, 1.58, .05, dark);
    for (const px of [-2.45, -1.40, -.35, .70]) pnSlopeRow(M, sy, px - .03, px + .03, 1.50, 1.64, .07, dark);
    for (const px of [-2.55, -1.85, -.95, .15, 1.15]) M.box(px - .03, px + .03, sy > 0 ? 1.50 : -1.52, sy > 0 ? 1.52 : -1.50, 1.12, 1.30, dark);   // bolt pairs on the sponson side
    // front-fender stowage bins
    M.box(2.62, 3.30, sy > 0 ? 1.02 : -1.60, sy > 0 ? 1.60 : -1.02, 1.49, 1.72, hull); M.box(2.60, 3.32, sy > 0 ? 1.00 : -1.62, sy > 0 ? 1.62 : -1.00, 1.72, 1.745, dark);
  }
  // ---- recovery compartment: steel box, wooden plank sides, grating over the winch, crew seats ----
  const BX0 = 1.55, BX1 = -1.55, BY = 1.28, BZ = 2.47, PX0 = .98, PX1 = -1.45, PZ = 2.95, T = .02;
  for (const sy of [-1, 1]) { M.box(BX1, BX0, sy > 0 ? BY - T : -BY, sy > 0 ? BY : -BY + T, DZ, BZ, hull); M.box(BX1 + .02, BX0 - .02, sy > 0 ? BY - T - .004 : -BY + T, sy > 0 ? BY - T : -BY + T + .004, DZ + .01, BZ - .01, innerM); }
  M.box(BX0 - T, BX0, -BY, BY, DZ, BZ, hull); M.box(BX1, BX1 + T, -BY, BY, DZ, BZ, hull);
  M.box(BX1 + T, BX0 - T, -BY + T, BY - T, DZ, DZ + .015, innerM);
  for (const [xx, yy] of [[BX0, BY], [BX0, -BY], [BX1, BY], [BX1, -BY]]) M.box(xx - .035, xx + .035, yy - .035, yy + .035, DZ, BZ + .02, dark);   // corner angles
  for (let k = 0; k < 9; k++) { const xx = BX1 + .15 + k * .36; for (const sy of [-1, 1]) M.box(xx - .01, xx + .01, sy * BY - .012, sy * BY + .012, BZ - .06, BZ - .04, dark); }   // rivets
  // wooden plank sides (sides up): 4 boards per side between steel uprights, front & rear boards
  const board = (x0, x1, y0, y1, z0, z1) => M.box(x0, x1, y0, y1, z0, z1, wood);
  for (let b = 0; b < 4; b++) { const z0 = BZ + .02 + b * .118, z1 = z0 + .108;
    for (const sy of [-1, 1]) board(PX1, PX0, sy > 0 ? BY - .055 : -BY, sy > 0 ? BY : -BY + .055, z0, z1);
    board(PX0 - .055, PX0, -BY + .055, BY - .055, z0, z1); board(PX1, PX1 + .055, -BY + .055, BY - .055, z0, z1); }
  for (const xx of [PX0 - .02, -.24, PX1 + .02]) for (const sy of [-1, 1]) M.box(xx - .025, xx + .025, sy > 0 ? BY - .005 : -BY - .03, sy > 0 ? BY + .03 : -BY + .005, BZ - .30, PZ + .02, dark);   // steel uprights
  for (const yy of [-.42, .42]) M.box(PX0 - .07, PX0 + .005, yy - .025, yy + .025, BZ - .02, PZ + .02, dark);
  M.box(PX1 + .08, PX0 - .08, -BY + .08, BY - .08, DZ + .015, DZ + .18, wood);                                            // stacked planks on the floor
  for (let k = 0; k < 9; k++) { const yy = -BY + .14 + k * .29; M.box(PX1 + .08, PX0 - .08, yy - .005, yy + .005, DZ + .18, DZ + .19, dark); }
  M.box(PX0, BX0 - .02, -1.06, 1.12, DZ + .44, DZ + .46, dark); M.box(PX0 + .02, BX0 - .04, -1.04, 1.10, DZ + .46, DZ + .47, grille);   // grating over the winch
  for (let k = 0; k < 6; k++) { const xx = PX0 + .06 + k * .09; M.box(xx - .006, xx + .006, -1.04, 1.10, DZ + .46, DZ + .475, dark); }
  M.box(-1.30, -.30, -.40, .40, DZ + .19, DZ + .42, canvas);                                                                 // tarpaulin roll
  // ---- 2 cm KwK 38 on a pedestal with a folded shield, front deck ----
  { const gx = 2.55, gz = 2.45;
    L('z', [gx, 0, glZ(gx) - .02], [[0, 0], [0, .16], [.10, .14], [gz - glZ(gx) - .06, .10], [gz - glZ(gx) - .06, 0]], 14, dark);
    const sh = (y0, y1, xa, xb) => v5Slab(M, [[xa, y0, 2.12], [xb, y1, 2.12], [xb - .10, y1, 2.62], [xa - .10, y0, 2.62]], [-.012, 0, 0], hull);
    sh(-.18, .18, 2.82, 2.82); for (const sy of [-1, 1]) sh(sy * .18, sy * .52, 2.82, 2.42);
    M.box(gx - .25, gx + .25, -.08, .08, gz - .07, gz + .07, gun); M.box(gx - .10, gx + .05, .08, .20, gz - .14, gz + .02, dark);   // receiver + magazine
    L('x', [gx + .25, 0, gz], [[0, 0], [0, .035], [.22, .035], [.22, .025], [1.20, .022], [1.24, .03], [1.30, .03], [1.30, 0]], 12, gun);
    M.box(gx - .05, gx + .08, -.20, -.08, gz + .04, gz + .14, dark); }                                                   // sight, against the receiver
  L('z', [1.10, -1.10, DZ], [[0, 0], [0, .03], [.40, .03], [.40, 0]], 8, dark); L('x', [1.10, -1.10, 2.36], [[0, 0], [0, .025], [.55, .022], [.55, 0]], 8, gun);   // MG 34 on a post
  // ---- A-frame jib crane on the left rear corner: mast, jib, chain, hook block, back stays ----
  { const mx = -1.60, my = 1.42, mzt = 4.35, tip = [1.62, .20, 3.62], base = [mx, my, 2.50];
    v5Rod(M, [mx, my, DZ], [mx, my, mzt], .055, dark, 8); M.box(mx - .10, mx + .10, my - .10, my + .10, DZ, DZ + .16, dark);
    M.box(mx - .14, mx + .14, 1.18, my + .10, DZ - .02, DZ + .04, dark); extrudeXZ(M, [[mx - .12, DZ - .02], [mx + .12, DZ - .02], [mx + .04, 1.60], [mx - .04, 1.60]], my - .02, my + .04, dark);   // mast foot bracket on the hull side
    v5Rod(M, [mx, my, 1.62], [mx, 1.30, 1.62], .03, dark, 4);
    v5Rod(M, [mx - .08, my, DZ + .05], [mx - .08, my, mzt - .08], .03, dark, 6);
    v5Rod(M, base, tip, .05, dark, 8); v5Rod(M, [mx, my - .14, 2.40], [tip[0] - .03, tip[1] - .10, tip[2] - .02], .035, dark, 6);   // jib (twin tubes)
    v5Rod(M, [mx, my, mzt - .05], [tip[0], tip[1], tip[2]], .014, chain, 5); const nl = 18; for (let k = 0; k < nl; k++) { const t0 = k / nl, t1 = (k + .8) / nl, a = [mx + (tip[0] - mx) * t0, my + (tip[1] - my) * t0, mzt - .05 + (tip[2] - mzt + .05) * t0], b = [mx + (tip[0] - mx) * t1, my + (tip[1] - my) * t1, mzt - .05 + (tip[2] - mzt + .05) * t1]; v5Rod(M, a, b, .028, chain, 6); }
    v5Rod(M, [tip[0], tip[1], tip[2]], [tip[0], tip[1], 2.75], .012, chain, 5);                                          // hook rope + block + hook
    L('z', [tip[0], tip[1], 2.95], [[0, 0], [0, .07], [.20, .07], [.20, 0]], 10, dark); L('z', [tip[0], tip[1], 2.68], [[0, 0], [0, .03], [.14, .05], [.27, .03], [.27, 0]], 10, chain);
    v5Rod(M, [mx, my, mzt - .05], [-3.05, 1.15, DZ + .04], .015, chain, 5); v5Rod(M, [mx, my, mzt - .05], [-3.05, .60, DZ + .04], .015, chain, 5);   // back stays
    for (const yy of [1.15, .60]) { M.box(-3.10, -3.00, yy - .04, yy + .04, DZ, DZ + .05, dark); }
    L('z', [mx, my, mzt], [[0, 0], [0, .07], [.06, .07], [.06, 0]], 10, dark); }
  // ---- rear: spade mounts, lowered earth spade (two arms + V-shaped blade), tow coupling ----
  { const sz = (x) => .88 - (-3.05 - x) * .07;
    for (const sy of [-1, 1]) {
      extrudeXZ(M, [[-2.95, 1.10], [-3.20, 1.18], [-3.25, .62], [-3.00, .55]], sy * .95 - .07, sy * .95 + .07, dark);    // hinge bracket
      v5Rod(M, [-3.10, sy * .95, .90], [-4.48, sy * .82, .72], .07, dark, 8);                                             // spade arm
      v5Rod(M, [-3.10, sy * .95, .90], [-3.60, sy * .30, .82], .045, dark, 6);
      L('z', [-3.08, sy * .95, DZ], [[0, 0], [0, .05], [.40, .05], [.40, 0]], 8, dark); M.box(-3.14, -3.02, sy * .95 - .07, sy * .95 + .07, DZ, DZ + .03, dark);   // travel-lock post on the rear deck
    }
    // blade: lower plate digging down to the ground, upper plate leaning back up
    v5Slab(M, [[-4.45, -1.30, .80], [-4.45, 1.30, .80], [-5.10, 1.30, .02], [-5.10, -1.30, .02]], [-.03, 0, .02], hull);
    v5Slab(M, [[-4.45, -1.30, .80], [-4.45, 1.30, .80], [-5.00, 1.30, 1.42], [-5.00, -1.30, 1.42]], [-.03, 0, -.02], hull);
    for (const yy of [-.95, -.32, .32, .95]) v5Slab(M, [[-4.45, yy - .02, .80], [-4.85, yy - .02, .40], [-4.80, yy - .02, 1.12]], [0, .04, 0], dark);   // stiffener ribs
    L('y', [-4.45, -1.30, .80], [[0, 0], [0, .06], [2.60, .06], [2.60, 0]], 10, dark);
    L('x', [-3.00, 0, .70], [[0, 0], [0, .10], [-.12, .10], [-.12, .05], [-.30, .05], [-.30, 0]], 12, dark); }
  // ---- tracks & running gear ----
  const C1 = [2.82, .86], R1 = .50, C2 = [-2.51, .74], R2 = .42, pts = [];
  const arc = (c, r, a0, a1, n) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
  arc(C1, R1, Math.PI / 2, -1.12, 14);                    // sprocket: over the top and the front
  pts.push([2.24, .03], [-2.10, .03]);                     // inclined run to the ground, flat ground run
  arc(C2, R2, -Math.PI * .44, -Math.PI * 1.5, 12);        // idler: up around the rear
  pts.push([-.20, 1.18], [2.00, 1.30]);                    // top run (hidden behind the skirts)
  const n = pts.length, cen = [(C1[0] + C2[0]) / 2, .62], thick = .10, outer = pts, inner = pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let nx = -tz, nz = tx; if (nx * (cen[0] - p[0]) + nz * (cen[1] - p[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * thick, p[1] + nz * thick];
  });
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? .96 : -1.63, yb = sy > 0 ? 1.63 : -.96, f = sy > 0 ? 1 : -1;
    M.belt(outer, inner, ya, yb, trk);
    for (let i = 0; i < n; i++) {                       // link ridges along the outer surface
      const a = outer[i], b = outer[(i + 1) % n], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (seg < 1e-6) continue;
      let nx = (b[1] - a[1]) / seg, nz = -(b[0] - a[0]) / seg; if (nx * ((a[0] + b[0]) / 2 - cen[0]) + nz * ((a[1] + b[1]) / 2 - cen[1]) < 0) { nx = -nx; nz = -nz; }
      const cnt = Math.max(1, Math.round(seg / .15)), h = .035;
      for (let q = 0; q < cnt; q++) {
        const t0 = (q + .15) / cnt, t1 = (q + .62) / cnt, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        M.hex8([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]], [p0[0] + nx * h, ya, p0[1] + nz * h], [p1[0] + nx * h, ya, p1[1] + nz * h], [p1[0] + nx * h, yb, p1[1] + nz * h], [p0[0] + nx * h, yb, p0[1] + nz * h]], trkR);
      }
    }
    M.box(-2.25, 2.20, ya, yb, .02, .24, trk);
    // 8 interleaved road-wheel stations, 0.565 m pitch: odd stations carry the outer wheel row, even stations the inner row
    const RW = .40, WZ = .535;
    for (let k = 0; k < 8; k++) {
      const x = 2.05 - .565 * k, yc = sy * (k % 2 === 1 ? 1.40 : 1.20);
      L('y', [x, yc, WZ], [[-.07 * f, 0], [-.07 * f, RW, wheel], [.04 * f, RW, tyre], [.04 * f, RW - .08, tyre], [.06 * f, RW - .09, wheel], [.035 * f, .22, wheel], [.035 * f, .10, wheel], [.075 * f, .10, wheel], [.075 * f, 0, wheel]], 24, wheel);
      for (let b = 0; b < 8; b++) { const a = b * Math.PI / 4 + .2; L('y', [x + .155 * Math.cos(a), yc + .035 * f, WZ + .155 * Math.sin(a)], [[0, 0], [0, .017], [.03 * f, .017], [.03 * f, 0]], 6, dark); }   // hub bolt ring, on the flat dish (y .035)
      L('y', [x, yc + .075 * f, WZ], [[0, 0], [0, .06], [.02 * f, .06], [.02 * f, 0]], 10, dark);   // hub cap
    }
    // drive sprocket (front): disc, 10 lightening holes, 16 teeth, hub cap
    L('y', [C1[0], sy * 1.30, C1[1]], [[-.08 * f, 0], [-.08 * f, .43, wheel], [.05 * f, .43, wheel], [.05 * f, .37, dark], [.07 * f, .37, wheel], [.07 * f, .15, wheel], [.10 * f, .15, wheel], [.10 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; L('y', [C1[0] + .27 * Math.cos(a), sy * 1.30 + .06 * f, C1[1] + .27 * Math.sin(a)], [[0, 0], [0, .055], [.015 * f, .055], [.015 * f, 0]], 8, dark); }
    for (let k = 0; k < 16; k++) pnRadial(M, C1[0], C1[1], k * Math.PI / 8 + .1, .40, .50, .10, .06, sy * 1.30 - .08, sy * 1.30 + .08, wheel);
    L('y', [C1[0], sy * 1.30 + .10 * f, C1[1]], [[0, 0], [0, .10], [.03 * f, .10], [.03 * f, .05], [.05 * f, .05], [.05 * f, 0]], 14, dark);
    // idler (rear) with hub cap
    L('y', [C2[0], sy * 1.30, C2[1]], [[-.08 * f, 0], [-.08 * f, .34, wheel], [.04 * f, .34, wheel], [.04 * f, .28, dark], [.06 * f, .28, wheel], [.06 * f, .10, wheel], [.09 * f, .10, wheel], [.09 * f, 0, wheel]], 22, wheel);
    L('y', [C2[0], sy * 1.30 + .09 * f, C2[1]], [[0, 0], [0, .12], [.025 * f, .12], [.025 * f, .06], [.05 * f, .06], [.05 * f, 0]], 14, dark);
  }
  return M;
}

function v5StAt(T, x) {
  if (x >= T[0][0]) return T[0][1]; for (let i = 0; i + 1 < T.length; i++) if (x >= T[i + 1][0]) { const t = (x - T[i][0]) / (T[i + 1][0] - T[i][0]); return T[i][1].map((a, k) => a + (T[i + 1][1][k] - a) * t); }
  return T[T.length - 1][1];
}
function buildSdKfz251(paint, opt = {}) {   // opt.flamm: the 251/16's flame projectors, V-shaped MG shield, tarpaulin; opt.stuka: the 251/1 Walking Stuka's rocket frames
  const P = paint, M = new Mesh(), FL = !!opt.flamm, ST = !!opt.stuka;
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), black = M.mat([22, 24, 26], { shadow: false, noise: 0 });
  const inner = M.mat([84, 87, 90], { spec: .03, noise: .8 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 }), seat = M.mat([70, 62, 52], { spec: .03, noise: 1.0 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const TZ = 1.82, TR = .68, WZ0 = 1.0, WW = .98;                                  // rim height / half-width, waist height / half-width

  // ---- closed front body: radiator nose, hood, driver's plate (stations [zb, bb, zw, w, zr, r]) ----
  const F = [
    [2.88, [.45, .40, .97, .50, 1.26, .30]],
    [2.54, [.47, .45, .99, .62, 1.32, .33]],
    [1.65, [.50, .55, 1.00, .80, 1.44, .42]],
    [.82, [.50, .58, 1.00, .95, 1.60, .55]],
    [.61, [.50, .60, 1.00, WW, TZ, TR]]];
  v5Loft(M, F.map(([x, p]) => [x, v5Hex(...p)]), hull);
  // ---- troop compartment: lower hull closed up to the floor, leaning upper side walls, rear wedge walls (open top) ----
  const lowerSec = (zb, bb, zw, w) => [[-bb, zb], [-w, zw], [w, zw], [bb, zb]];
  v5Loft(M, [[.62, lowerSec(.50, .60, WZ0, WW)], [-2.45, lowerSec(.55, .60, WZ0, WW)], [-2.88, lowerSec(1.30, .45, 1.40, .51)]], hull);
  for (const sy of [-1, 1]) {
    v5Slab(M, [[.61, sy * WW, WZ0], [-2.45, sy * WW, WZ0], [-2.55, sy * TR, TZ], [.61, sy * TR, TZ]], [0, -sy * .022, -.008], hull);                       // upper side plate
    v5Slab(M, [[.61, sy * (WW - .03), WZ0 + .02], [-2.45, sy * (WW - .03), WZ0 + .02], [-2.54, sy * (TR - .025), TZ - .01], [.61, sy * (TR - .025), TZ - .01]], [0, -sy * .004, 0], inner);
    v5Slab(M, [[-2.45, sy * WW, WZ0], [-2.88, sy * .51, 1.40], [-2.88, sy * .45, 1.44], [-2.55, sy * TR, TZ]], [sy * .01 * 0 + .015, -sy * .012, 0], hull);   // rear corner plate
  }
  v5Slab(M, [[-2.55, -TR, TZ], [-2.55, TR, TZ], [-2.88, .45, 1.44], [-2.88, -.45, 1.44]], [.02, 0, 0], hull);                                                 // upper rear plate (doors)
  M.box(-2.50, .55, -.92, .92, WZ0, WZ0 + .02, inner);                                                                                                        // floor
  for (const sy of [-1, 1]) {                                                                                                                                 // benches, backrests, rifle racks
    M.box(-2.30, -.30, sy > 0 ? .50 : -.88, sy > 0 ? .88 : -.50, WZ0 + .02, WZ0 + .40, seat);
    M.box(-2.30, -.30, sy > 0 ? .80 : -.86, sy > 0 ? .86 : -.80, WZ0 + .40, WZ0 + .62, seat);
    for (let k = 0; k < 4; k++) M.box(-2.10 + k * .48, -2.06 + k * .48, sy > 0 ? .70 : -.80, sy > 0 ? .80 : -.70, WZ0 + .45, WZ0 + .68, wood);
    M.box(.10, .48, sy > 0 ? .12 : -.52, sy > 0 ? .52 : -.12, WZ0 + .02, WZ0 + .30, seat); M.box(.06, .12, sy > 0 ? .12 : -.52, sy > 0 ? .52 : -.12, WZ0 + .30, WZ0 + .62, seat);   // driver / commander seats
  }
  M.box(.50, .62, -.60, .60, WZ0 + .30, WZ0 + .55, dark);                                                                                                      // dashboard
  // ---- driver's plate: two visors ; side visors ; hood top hatches, side louvres ; radiator grille, headlights, Notek, tow hooks ----
  const dp = z => .82 - (z - 1.60) / .22 * .21;
  for (const yc of [-.33, .33]) { M.hex8([[dp(1.58) + .002, yc - .17, 1.58], [dp(1.58) + .002, yc + .17, 1.58], [dp(1.70) + .002, yc + .17, 1.70], [dp(1.70) + .002, yc - .17, 1.70],
                                          [dp(1.58) + .045, yc - .17, 1.58], [dp(1.58) + .045, yc + .17, 1.58], [dp(1.70) + .045, yc + .17, 1.70], [dp(1.70) + .045, yc - .17, 1.70]], dark);
    M.hex8([[dp(1.625) + .04, yc - .12, 1.625], [dp(1.625) + .04, yc + .12, 1.625], [dp(1.645) + .04, yc + .12, 1.645], [dp(1.645) + .04, yc - .12, 1.645],
            [dp(1.625) + .055, yc - .12, 1.625], [dp(1.625) + .055, yc + .12, 1.625], [dp(1.645) + .055, yc + .12, 1.645], [dp(1.645) + .055, yc - .12, 1.645]], black); }
  for (const sy of [-1, 1]) {
    const p = (x, z) => { const t = (z - WZ0) / (TZ - WZ0); return [x, sy * (WW + (TR - WW) * t + .02), z]; };
    v5FacePlate(M, [p(.55, 1.58), p(.20, 1.58), p(.20, 1.70), p(.55, 1.70)], .02, [0, 0, 1.3], dark);
    v5FacePlate(M, [p(.50, 1.625), p(.25, 1.625), p(.25, 1.645), p(.50, 1.645)], .03, [0, 0, 1.3], black);
  }
  const hz = x => 1.26 + (2.88 - x) / 2.06 * .29, hw = x => .30 + (2.88 - x) / 2.06 * .25;
  for (const [x0, x1] of [[2.40, 1.75], [1.70, 1.05]]) { const w0 = hw(x0) - .04, w1 = hw(x1) - .04;
    M.hex8([[x0, -w0, hz(x0)], [x1, -w1, hz(x1)], [x1, w1, hz(x1)], [x0, w0, hz(x0)], [x0, -w0, hz(x0) + .02], [x1, -w1, hz(x1) + .02], [x1, w1, hz(x1) + .02], [x0, w0, hz(x0) + .02]], hull);
    M.box((x0 + x1) / 2 - .02, (x0 + x1) / 2 + .02, -.05, .05, hz((x0 + x1) / 2) + .02, hz((x0 + x1) / 2) + .05, dark); }
  L('z', [2.10, -.15, hz(2.10) + .02], [[0, 0], [0, .05], [.02, .05], [.02, 0]], 12, dark);
  for (const sy of [-1, 1]) {                                                                                                                                 // hood side louvres
    const sp = (x, f) => { const st = v5StAt(F, x); return [x, sy * (st[3] + (st[5] - st[3]) * f), st[2] + (st[4] - st[2]) * f]; };
    v5FacePlate(M, [sp(2.30, .25), sp(1.30, .25), sp(1.30, .70), sp(2.30, .70)], .015, [1.8, 0, .9], dark);
    for (let k = 0; k < 7; k++) { const xx = 2.24 - k * .14; v5FacePlate(M, [sp(xx, .30), sp(xx - .06, .30), sp(xx - .06, .65), sp(xx, .65)], .03, [1.8, 0, .9], grille); }
  }
  M.hex8([[2.89, -.44, .62], [2.89, .44, .62], [2.89, .30, 1.20], [2.89, -.30, 1.20], [2.91, -.44, .62], [2.91, .44, .62], [2.91, .30, 1.20], [2.91, -.30, 1.20]], dark);   // radiator armour flaps
  for (let k = 0; k < 5; k++) { const w = .42 - (.72 + k * .10 - .62) / .58 * .14; M.box(2.905, 2.93, -w, w, .72 + k * .10, .75 + k * .10, hull); }   // slats within the narrowing flap
  for (const sy of [-1, 1]) {
    L('x', [2.70, sy * .55, 1.15], [[0, 0], [0, .08], [.05, .10], [.16, .10], [.18, .085], [.18, 0]], 16, dark);
    L('x', [2.88, sy * .55, 1.15], [[0, 0], [0, .085], [.008, .082], [.008, 0]], 16, glass);
    M.box(2.70, 2.80, sy * .55 - .02, sy * .55 + .02, .98, 1.06, dark);
    L('y', [2.95, sy * .30 - .04, .60], [[0, 0], [0, .04], [.08, .04], [.08, 0]], 10, dark);                                                                // tow hooks
    M.box(2.86, 2.96, sy * .30 - .05, sy * .30 + .05, .55, .66, dark);
  }
  L('z', [2.55, .62, 1.00], [[0, 0], [0, .02], [.20, .02], [.20, 0]], 6, dark); L('x', [2.50, .62, 1.24], [[0, 0], [0, .05], [.10, .05], [.10, 0]], 10, dark);   // Notek on the left
  L('y', [2.92, -.60, .70], [[0, 0], [0, .035], [1.20, .035], [1.20, 0]], 10, dark);                                                                          // front bumper
  // ---- front mudguards, track guards, side lockers ----
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? .55 : -1.0, yb = sy > 0 ? 1.0 : -.55;
    M.hex8([[2.86, ya, .78], [2.70, ya, 1.00], [2.70, yb, 1.00], [2.86, yb, .78], [2.86, ya, .76], [2.70, ya, .98], [2.70, yb, .98], [2.86, yb, .76]], hull);
    M.box(1.95, 2.70, ya, yb, .98, 1.00, hull);
    M.hex8([[1.95, ya, 1.00], [1.80, ya, .80], [1.80, yb, .80], [1.95, yb, 1.00], [1.93, ya, 1.00], [1.78, ya, .80], [1.78, yb, .80], [1.93, yb, 1.00]], hull);
    M.box(1.80, 2.86, sy > 0 ? .98 : -1.0, sy > 0 ? 1.0 : -.98, .80, 1.00, hull);                                                                           // outer valance
    M.box(-2.45, 1.70, sy > 0 ? .60 : -1.0, sy > 0 ? 1.0 : -.60, .905, .93, hull);                                                                          // track guard
    M.box(-2.45, 1.70, sy > 0 ? .985 : -1.0, sy > 0 ? 1.0 : -.985, .84, .93, hull);
    for (const [xa, xb] of [[-.13, -.80], [-.82, -1.50], [-1.52, -2.20]]) {                                                                                  // three side lockers
      const t = (1.25 - WZ0) / (TZ - WZ0), yin = WW + (TR - WW) * t - .02;
      M.box(xb, xa, sy > 0 ? Math.min(yin, .90) : -1.0, sy > 0 ? 1.0 : -Math.min(yin, .90), .93, 1.25, hull);
      M.box(xb + .02, xa - .02, sy > 0 ? 1.0 : -1.008, sy > 0 ? 1.008 : -1.0, .97, 1.21, dark);
      for (const xx of [xa - .10, xb + .10]) M.box(xx - .02, xx + .02, sy > 0 ? 1.0 : -1.02, sy > 0 ? 1.02 : -1.0, 1.15, 1.22, dark);
    }
    M.box(-.30, .30, sy > 0 ? .95 : -1.0, sy > 0 ? 1.0 : -.95, .93, 1.02, wood);                                                                            // pick / shovel
  }
  // ---- MG 34 with shield at the front of the compartment, rear MG 34 on its AA mount, rear door handles ----
  if (FL) for (const sy of [-1, 1]) v5FacePlate(M, [[.64, 0, TZ - .08], [.47, sy * .34, TZ - .08], [.47, sy * .34, 2.18], [.64, 0, 2.18]], .02, [0, 0, 2.0], hull);   // V-shaped MG shield (render)
  else M.hex8([[.59, -.42, TZ - .03], [.59, .42, TZ - .03], [.57, .42, 2.22], [.57, -.42, 2.22], [.61, -.42, TZ - .03], [.61, .42, TZ - .03], [.59, .42, 2.22], [.59, -.42, 2.22]], hull);   // MG shield on the front rim
  M.box(.52, .62, -.05, .05, TZ - .06, TZ + .02, dark);
  L('x', [.40, 0, 2.02], [[0, 0], [0, .03], [.25, .03], [.25, .022], [.72, .022], [.72, .012], [.84, .012], [.86, .02], [.88, 0]], 10, gun);
  M.box(.25, .58, -.03, .04, 1.98, 2.06, gun); M.box(.54, .58, -.03, .03, TZ, 1.98, dark); L('y', [.38, .04, 2.00], [[0, 0], [0, .05], [.06, .05], [.06, 0]], 12, dark);
  L('z', [-2.56, 0, TZ - .04], [[0, 0], [0, .025], [.26, .025], [.26, 0]], 8, dark); M.box(-2.62, -2.50, -.06, .06, TZ - .06, TZ, dark);
  L('x', [-2.55, 0, 2.08], [[0, 0], [0, .025], [.22, .025], [.22, .02], [.52, .02], [.52, 0]], 10, gun); M.box(-2.70, -2.42, -.03, .04, 2.03, 2.11, gun);
  const rp = (y, z) => [-2.88 + (z - 1.44) / .38 * .33, y, z];                                                                                               // on the sloped rear plate
  for (const yy of [-.10, .10]) v5FacePlate(M, [rp(yy - .02, 1.56), rp(yy + .02, 1.56), rp(yy + .02, 1.60), rp(yy - .02, 1.60)], .05, [0, 0, 1.6], dark);   // door handles
  v5FacePlate(M, [rp(-.012, 1.46), rp(.012, 1.46), rp(.012, 1.72), rp(-.012, 1.72)], .01, [0, 0, 1.6], dark);                                                // door seam
  if (FL) {
    // ---- 251/16 (user's Flammpanzer render, scaled 1/1.167 onto this hull): a flame projector on a pintle at each side of the rim
    // (right one forward, left one aft), swung 45° forward of the beam so the vehicle stays inside its hex (the render shows them
    // square to the side, 2.12 m out); tarpaulin over the troop compartment with rolled ends and side drapes ----
    for (const [sy, x] of [[-1, -.75], [1, -1.59]]) {
      const d = [Math.SQRT1_2, sy * Math.SQRT1_2, 0], at = t => [x + d[0] * t, sy * .69 + d[1] * t, 1.92];
      L('z', [x, sy * .69, 1.78], [[0, 0], [0, .03], [.13, .03], [.13, 0]], 10, dark);                                                                     // pintle
      L('z', [x, sy * .69, 1.85], [[0, 0], [0, .05], [.04, .05], [.04, 0]], 12, dark);                                                                     // swivel
      v5Rod(M, at(-.19), at(.23), .065, gun, 14); v5Rod(M, at(.23), at(1.33), .034, gun, 10); v5Rod(M, at(1.33), at(1.43), .046, gun, 12);   // body, tube, nozzle
      const cap = (t, r, f) => { const c = at(t), nn = d.map(q => q * f), ring = Array.from({ length: 14 }, (_, k) => { const w = k * Math.PI / 7; return [c[0] - d[1] * Math.sin(w) * r, c[1] + d[0] * Math.sin(w) * r, c[2] + Math.cos(w) * r]; });
        for (let k = 0; k < 14; k++) { const j = (k + 1) % 14; M.tri(c, ring[k], ring[j], nn, nn, nn, gun); M.tri(c, ring[j], ring[k], nn, nn, nn, gun); } };   // two-sided end discs
      cap(-.19, .065, -1); cap(.23, .065, 1); cap(1.33, .046, -1); cap(1.43, .046, 1);
      const g = at(-.10), v = at(.12);
      M.box(g[0] - .03, g[0] + .03, g[1] - .03, g[1] + .03, 1.77, 1.865, gun);                                                                                // grip
      M.box(v[0] - .05, v[0] + .05, v[1] - .05, v[1] + .05, 1.88, 1.97, gun);                                                                                 // valve block
    }
    const canvas = M.mat([112, 108, 80], { spec: .03, noise: 1.2 });
    const sec = (x, crest, w = TR) => [x, [[-w, TZ], [-w * .75, crest - .10], [0, crest], [w * .75, crest - .10], [w, TZ]]];
    v5Loft(M, [sec(.50, TZ + .10), sec(.05, 2.02), sec(-.60, 2.06), sec(-1.10, 2.18), sec(-1.80, 2.10), sec(-2.52, TZ + .12, TR - .02)], canvas);
    for (const sy of [-1, 1]) v5Slab(M, [[.50, sy * TR, TZ + .005], [-2.52, sy * (TR - .02), TZ + .005], [-2.52, sy * (TR + .005), TZ - .10], [.50, sy * (TR + .025), TZ - .10]], [0, sy * .012, 0], canvas);   // drapes
    L('y', [.50, -.62, TZ + .07], [[0, 0], [0, .07], [1.24, .07], [1.24, 0]], 14, canvas);                                                                   // rolled front flap
    L('y', [-2.52, -.55, TZ + .10], [[0, 0], [0, .08], [1.10, .08], [1.10, 0]], 14, canvas);                                                                 // rolled rear flap
  }
  for (const sy of [-1, 1]) L('x', [-2.70, sy * .60, 1.30], [[0, 0], [0, .04], [-.05, .04], [-.05, 0]], 10, M.mat([120, 40, 34], { shadow: false }));
  if (ST) {
    // ---- 251/1 Walking Stuka (user's SKDFZ_251 Walking Stuka render, scaled 1/1.167 and placed by its front wheels): three
    // Wurfrahmen 40 cages a side, each holding one 28 cm rocket, warhead forward and pitched 10° up; lower arms from the
    // hull side, diagonal braces to a rail on the rim, a cross bar over the front ----
    const th = 10 * Math.PI / 180, c = Math.cos(th), sn = Math.sin(th), CL = 1.13, CH = .45, CW = .455, R = .016;
    const steel = dark, yh = z => WW + (TR - WW) * (z - WZ0) / (TZ - WZ0);                  // the leaning upper side plate
    const disc = (o, d, r, m) => { const a = Math.abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0], u0 = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], lu = Math.hypot(...u0), u = u0.map(t => t / lu),
      v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      const ring = Array.from({ length: 12 }, (_, k) => { const w = k * Math.PI / 6, cs = Math.cos(w) * r, sw = Math.sin(w) * r; return [o[0] + u[0] * cs + v[0] * sw, o[1] + u[1] * cs + v[1] * sw, o[2] + u[2] * cs + v[2] * sw]; });
      for (let k = 0; k < 12; k++) { const j = (k + 1) % 12; M.tri(o, ring[k], ring[j], d, d, d, m); M.tri(o, ring[j], ring[k], d, d, d, m); } };
    const rod = (a, b, r, m, n = 6) => { v5Rod(M, a, b, r, m, n); const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); disc(a, d.map(t => -t / l), r, m); disc(b, d.map(t => t / l), r, m); };   // capped rod
    const RAIL = TZ + .08, RY = TR - .01;
    for (const sy of [-1, 1]) {
      rod([.50, sy * RY, RAIL], [-2.48, sy * RY, RAIL], R, steel);                                                                   // rail along the rim
      for (const x of [.50, -.40, -1.30, -2.10, -2.48]) rod([x, sy * RY, TZ - .04], [x, sy * RY, RAIL], R, steel);                     // its posts
      for (const [cx, cz, ts] of [[.30, 1.29, [-.30, .30]], [-1.00, 1.43, [-.30, .30]], [-2.30, 1.56, [-.12, .30]]]) {
        const cy = sy * 1.36, P3 = (t, v, h) => [cx + t * c - h * sn, cy + v, cz + t * sn + h * c];     // t along the rocket, v across, h up the cage
        const vi = -sy * CW / 2, vo = sy * CW / 2;
        for (const t of [-CL / 2, 0, CL / 2]) {                                                                                       // end and middle frames
          const q = [P3(t, vi, -CH / 2), P3(t, vo, -CH / 2), P3(t, vo, CH / 2), P3(t, vi, CH / 2)];
          for (let k = 0; k < 4; k++) rod(q[k], q[(k + 1) % 4], R, steel);
        }
        for (const [v, h] of [[vi, -CH / 2], [vo, -CH / 2], [vo, CH / 2], [vi, CH / 2]]) rod(P3(-CL / 2, v, h), P3(CL / 2, v, h), R, steel);   // corner bars
        // the 28 cm rocket: motor tube aft, tail ring, the bulbous warhead forward with a tapered nose
        for (const [t0, t1, r, m] of [[-.50, -.46, .085, steel], [-.46, .02, .065, gun], [.02, .08, .10, gun], [.08, .36, .125, gun], [.36, .43, .10, gun], [.43, .48, .06, gun]])
          rod(P3(t0, 0, 0), P3(t1, 0, 0), r, m, 12);
        for (const [t, r] of [[-.30, .065], [.30, .125]]) { rod(P3(t, vi, -CH / 2), P3(t, vo, -CH / 2), R, steel); rod(P3(t, 0, -r + .004), P3(t, 0, -CH / 2), .012, steel); }   // cross bars and cradle straps under the rocket
        for (const t of ts) {                                                                                                         // lower arm from the hull side, brace up to the rail
          const lo = P3(t, vi, -CH / 2), hi = P3(t, vi, CH / 2);
          rod([lo[0], sy * (yh(lo[2]) - .02), lo[2]], lo, R * 1.4, steel);
          rod([hi[0], sy * RY, RAIL], hi, R, steel);
        }
      }
    }
    rod([.50, -RY, RAIL], [.50, RY, RAIL], R, steel);                                                                                // cross bar over the front
  }
  // ---- running gear: steered front wheels, front sprocket, interleaved road wheels, rear idler, track ----
  const YT = .74;
  for (const sy of [-1, 1]) { v5Tyre(M, 2.39, sy * .75, .44, .44, .20, sy, tyre, wheel, dark, 24); L('y', [2.39, sy * .30, .44], [[0, 0], [0, .05], [sy * .35, .05], [sy * .35, 0]], 10, dark); }
  M.box(2.15, 2.62, -.30, .30, .38, .50, dark);                                                                                                               // front axle leaf spring / beam
  const S1 = [1.20, .49], R1 = .28, S2 = [-1.73, .46], R2 = .29;
  const out = [];
  v5Arc(out, S1, R1 + .02, Math.PI / 2, -1.75, 12);
  out.push([.90, 0], [-1.50, 0]);
  v5Arc(out, S2, R2 + .04, -1.95, -Math.PI * 1.5, 12);
  out.push([.20, .78]);
  for (const sy of [-1, 1]) {
    const yc = sy * YT, f = sy, ya = sy > 0 ? YT - .14 : -YT - .14, yb = sy > 0 ? YT + .14 : -YT + .14;
    v5Track(M, out, ya, yb, .055, .10, trk, trkR, false);
    for (const [xs, dy] of [[[.18, -.54, -1.28], .06], [[.55, -.19, -.93], -.06]]) for (const x of xs) {
      const y = yc + sy * dy;
      L('y', [x, y, .34], [[-.05 * f, 0], [-.05 * f, .25, wheel], [-.05 * f, .26, tyre], [-.04 * f, .28, tyre], [.04 * f, .28, tyre], [.05 * f, .26, tyre], [.05 * f, .25, wheel], [.05 * f, 0, wheel]], 22, tyre);
      if (dy > 0) { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; L('y', [x + .16 * Math.cos(a), y + .05 * f, .34 + .16 * Math.sin(a)], [[0, 0], [0, .035], [.006 * f, .035], [.006 * f, 0]], 8, dark); }
        L('y', [x, y + .05 * f, .34], [[0, 0], [0, .06], [.02 * f, .05], [.02 * f, 0]], 10, dark); }
    }
    for (const x of [.36, -.36, -1.10]) M.box(x - .20, x + .20, sy > 0 ? .55 : -.62, sy > 0 ? .62 : -.55, .38, .62, dark);                                   // torsion-bar arm housings
    L('y', [S1[0], yc, S1[1]], [[-.12 * f, 0], [-.12 * f, .24, wheel], [-.06 * f, .24, wheel], [-.06 * f, .18, dark], [.06 * f, .18, dark], [.06 * f, .24, wheel], [.12 * f, .24, wheel], [.12 * f, .10, wheel], [.14 * f, .09, wheel], [.14 * f, 0, wheel]], 22, wheel);
    for (let k = 0; k < 10; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 5, .235, .30, .07, .04, yc - .10, yc + .10, dark);
    for (let k = 0; k < 8; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 4 + .2, .08, .20, .04, .03, yc + .10 * f - .01, yc + .10 * f + .01, dark);
    L('y', [S2[0], yc, S2[1]], [[-.10 * f, 0], [-.10 * f, .29, wheel], [.10 * f, .29, wheel], [.10 * f, .22, wheel], [.05 * f, .20, dark], [.05 * f, .08, dark], [.11 * f, .08, wheel], [.11 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, S2[0], S2[1], k * Math.PI / 4 + .2, .07, .21, .045, .03, yc + .05 * f - .01, yc + .05 * f + .01, dark);
    L('y', [S2[0], yc + .11 * f, S2[1]], [[0, 0], [0, .06], [.02 * f, .05], [.02 * f, 0]], 10, dark);
    extrudeXZ(M, [[-1.95, .70], [-2.40, .76], [-2.40, .60], [-1.80, .40]], sy > 0 ? .55 : -.62, sy > 0 ? .62 : -.55, dark);
  }
  return M;
}

const V126_DISC = Array.from({ length: 20 }, (_, k) => [Math.cos(k * Math.PI / 10), Math.sin(k * Math.PI / 10)]);

function buildSdKfz251D(paint, kind) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), black = M.mat([22, 24, 26], { shadow: false, noise: 0 });
  const inner = M.mat([84, 87, 90], { spec: .03, noise: .8 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 }), seat = M.mat([70, 62, 52], { spec: .03, noise: 1.0 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const TZ = 1.826, TR = .70, WZ0 = 1.37, WW = 1.0, FL = 1.0;              // rim, waist (top of the built-in lockers), floor                                  // rim height / half-width, waist height / half-width

  // ---- closed front body: radiator nose, hood, driver's plate (stations [zb, bb, zw, w, zr, r]) ----
  const F = [
    [2.88, [.45, .40, .97, .50, 1.26, .30]],
    [2.54, [.47, .45, .99, .62, 1.32, .33]],
    [1.65, [.50, .55, 1.17, .80, 1.44, .42]],
    [.82, [.50, .58, 1.36, .95, 1.60, .55]],
    [.61, [.50, .60, WZ0, WW, TZ, TR]]];
  v5Loft(M, F.map(([x, p]) => [x, v5Hex(...p)]), hull);
  // ---- v126 Ausf. D troop compartment (251/9 drawing, 56.4 px/m): tub closed at the floor FL, stowage lockers built into vertical lower sides (±WW from the
  //   track guard to the waist WZ0 1.37), upper side plates leaning in to the rim (±TR at TZ), rear: upper plate from the rim (X XR) out to the kink (XK at the
  //   waist), lower plate back in to the bottom corner (XB, ZB) — the "<" of the drawing; open top ----
  const XR = -2.335, XK = -2.71, XB = -2.33, ZB = .77, BB = .55, XG = XK + (WZ0 - .93) / (WZ0 - ZB) * (XB - XK);   // XG: rear plate at the track-guard height
  const tub = (zb, bb, w) => [[-bb, zb], [-w, FL], [w, FL], [bb, zb]];
  v5Loft(M, [[.62, tub(.50, .60, .86)], [-2.30, tub(.55, .60, .86)], [-2.45, tub(.80, .58, .86)]], hull);
  for (const sy of [-1, 1]) {
    extrudeXZ(M, [[.60, .93], [.60, WZ0], [XK, WZ0], [XG, .93]], sy > 0 ? WW - .14 : -WW, sy > 0 ? WW : -WW + .14, hull);                    // lockers (built in)
    M.box(XG + .30, .58, sy > 0 ? WW - .16 : -WW + .14, sy > 0 ? WW - .14 : -WW + .16, FL, WZ0, inner);                                         // their inner face
    M.box(XG + .30, .58, sy > 0 ? WW - .16 : -WW + .02, sy > 0 ? WW - .02 : -WW + .16, WZ0 - .015, WZ0 + .005, inner);                          // ledge at the waist
    v5Slab(M, [[.61, sy * WW, WZ0], [XK, sy * WW, WZ0], [XR, sy * TR, TZ], [.61, sy * TR, TZ]], [0, -sy * .022, -.008], hull);                // upper side plate
    v5Slab(M, [[.61, sy * (WW - .03), WZ0 + .02], [XK + .06, sy * (WW - .03), WZ0 + .02], [XR + .03, sy * (TR - .025), TZ - .01], [.61, sy * (TR - .025), TZ - .01]], [0, -sy * .004, 0], inner);
    L('x', [XK + .02, sy * (WW - .005), WZ0], [[0, 0], [0, .012], [.61 - XK, .012], [.61 - XK, 0]], 6, dark);                                   // waist seam
  }
  v5Slab(M, [[XR, -TR, TZ], [XR, TR, TZ], [XK, WW, WZ0], [XK, -WW, WZ0]], [.02, 0, .008], hull);                                                // upper rear plate
  v5Slab(M, [[XK, -WW, WZ0], [XK, WW, WZ0], [XG, WW, .93], [XB, BB, ZB], [XB, -BB, ZB], [XG, -WW, .93]], [.02, 0, .012], hull);                // lower rear plate
  v5Slab(M, [[XR + .03, -TR + .03, TZ - .02], [XR + .03, TR - .03, TZ - .02], [XK + .05, WW - .06, WZ0 + .02], [XK + .05, -WW + .06, WZ0 + .02]], [.004, 0, 0], inner);
  M.box(XG + .05, .55, -.84, .84, FL, FL + .02, inner);                                                                                          // floor
  M.box(XK + .04, XG + .05, -.84, .84, WZ0 - .02, WZ0, inner);                                                                                   // rear shelf at the waist
  for (const sy of [-1, 1]) {                                                                                                                   // benches, backrests, rifle racks (rear) ; driver / commander seats
    if (kind !== 'stummel' || sy > 0) { M.box(-2.20, -.95, sy > 0 ? .50 : -.84, sy > 0 ? .84 : -.50, FL + .02, FL + .40, seat); M.box(-2.20, -.95, sy > 0 ? .78 : -.84, sy > 0 ? .84 : -.78, FL + .40, FL + .62, seat); }
    for (let k = 0; k < 3; k++) M.box(-2.05 + k * .40, -2.01 + k * .40, sy > 0 ? .70 : -.80, sy > 0 ? .80 : -.70, FL + .45, FL + .68, wood);
    M.box(.10, .48, sy > 0 ? .12 : -.52, sy > 0 ? .52 : -.12, FL + .02, FL + .30, seat); M.box(.06, .12, sy > 0 ? .12 : -.52, sy > 0 ? .52 : -.12, FL + .30, FL + .62, seat);
  }
  M.box(.50, .62, -.60, .60, FL + .30, FL + .55, dark);                                                                                          // dashboard
  // rear doors: two leaves bent over the kink (upper + lower rear plates), hinges, handles, tail lights
  { const PU = (y, t) => [XR + (XK - XR) * t, y, TZ + (WZ0 - TZ) * t], PL = (y, t) => [XK + (XB - XK) * t, y, WZ0 + (ZB - WZ0) * t];
    for (const [y0, y1] of [[-.51, -.01], [.01, .51]]) {
      v5FacePlate(M, [PU(y0, .06), PU(y1, .06), PU(y1, 1), PU(y0, 1)], .012, [0, 0, 1.3], hull);
      v5FacePlate(M, [PL(y0, 0), PL(y1, 0), PL(y1, .82), PL(y0, .82)], .012, [0, 0, 1.3], hull);
      const ye = Math.abs(y0) > Math.abs(y1) ? y0 : y1;
      for (const t of [.25, .80]) { const p = PU(ye, t); M.box(p[0] - .035, p[0] + .01, ye - .05, ye + .05, p[2] - .03, p[2] + .03, dark); }
      for (const t of [.20, .65]) { const p = PL(ye, t); M.box(p[0] - .035, p[0] + .01, ye - .05, ye + .05, p[2] - .03, p[2] + .03, dark); }
      const h = PU((y0 + y1) / 2 + (y1 > 0 ? -.16 : .16), .85); M.box(h[0] - .05, h[0], h[1] - .06, h[1] + .06, h[2] - .015, h[2] + .015, dark);
    }
    for (const sy of [-1, 1]) { const p = PL(sy * .70, .55); L('x', [p[0] - .01, p[1], p[2]], [[0, 0], [0, .035], [-.04, .035], [-.04, 0]], 10, M.mat([120, 40, 34], { shadow: false })); } }
  // ---- driver's plate: two visors ; side visors ; hood top hatches, side louvres ; radiator grille, headlights, Notek, tow hooks ----
  const dp = z => .82 - (z - 1.60) / .22 * .21;
  for (const yc of kind === 'stummel' ? [.33] : [-.33, .33]) { M.hex8([[dp(1.58) + .002, yc - .17, 1.58], [dp(1.58) + .002, yc + .17, 1.58], [dp(1.70) + .002, yc + .17, 1.70], [dp(1.70) + .002, yc - .17, 1.70],
                                          [dp(1.58) + .045, yc - .17, 1.58], [dp(1.58) + .045, yc + .17, 1.58], [dp(1.70) + .045, yc + .17, 1.70], [dp(1.70) + .045, yc - .17, 1.70]], dark);
    M.hex8([[dp(1.625) + .04, yc - .12, 1.625], [dp(1.625) + .04, yc + .12, 1.625], [dp(1.645) + .04, yc + .12, 1.645], [dp(1.645) + .04, yc - .12, 1.645],
            [dp(1.625) + .055, yc - .12, 1.625], [dp(1.625) + .055, yc + .12, 1.625], [dp(1.645) + .055, yc + .12, 1.645], [dp(1.645) + .055, yc - .12, 1.645]], black); }
  for (const sy of [-1, 1]) {
    const p = (x, z) => { const t = (z - WZ0) / (TZ - WZ0); return [x, sy * (WW + (TR - WW) * t + .02), z]; };
    v5FacePlate(M, [p(.55, 1.58), p(.20, 1.58), p(.20, 1.70), p(.55, 1.70)], .02, [0, 0, 1.3], dark);
    v5FacePlate(M, [p(.50, 1.625), p(.25, 1.625), p(.25, 1.645), p(.50, 1.645)], .03, [0, 0, 1.3], black);
  }
  const hz = x => 1.26 + (2.88 - x) / 2.06 * .29, hw = x => .30 + (2.88 - x) / 2.06 * .25;
  for (const [x0, x1] of [[2.40, 1.75], [1.70, 1.05]]) { const w0 = hw(x0) - .04, w1 = hw(x1) - .04;
    M.hex8([[x0, -w0, hz(x0)], [x1, -w1, hz(x1)], [x1, w1, hz(x1)], [x0, w0, hz(x0)], [x0, -w0, hz(x0) + .02], [x1, -w1, hz(x1) + .02], [x1, w1, hz(x1) + .02], [x0, w0, hz(x0) + .02]], hull);
    M.box((x0 + x1) / 2 - .02, (x0 + x1) / 2 + .02, -.05, .05, hz((x0 + x1) / 2) + .02, hz((x0 + x1) / 2) + .05, dark); }
  L('z', [2.10, -.15, hz(2.10) + .02], [[0, 0], [0, .05], [.02, .05], [.02, 0]], 12, dark);
  for (const sy of [-1, 1]) {                                                                                                                                 // hood side louvres
    const sp = (x, f) => { const st = v5StAt(F, x); return [x, sy * (st[3] + (st[5] - st[3]) * f), st[2] + (st[4] - st[2]) * f]; };
    v5FacePlate(M, [sp(2.30, .25), sp(1.30, .25), sp(1.30, .70), sp(2.30, .70)], .015, [1.8, 0, .9], dark);
    for (let k = 0; k < 7; k++) { const xx = 2.24 - k * .14; v5FacePlate(M, [sp(xx, .30), sp(xx - .06, .30), sp(xx - .06, .65), sp(xx, .65)], .03, [1.8, 0, .9], grille); }
  }
  M.hex8([[2.89, -.44, .62], [2.89, .44, .62], [2.89, .30, 1.20], [2.89, -.30, 1.20], [2.91, -.44, .62], [2.91, .44, .62], [2.91, .30, 1.20], [2.91, -.30, 1.20]], dark);   // radiator armour flaps
  for (let k = 0; k < 5; k++) M.box(2.905, 2.93, -.36, .36, .72 + k * .10, .75 + k * .10, hull);
  for (const sy of [-1, 1]) {
    L('x', [2.70, sy * .55, 1.15], [[0, 0], [0, .08], [.05, .10], [.16, .10], [.18, .085], [.18, 0]], 16, dark);
    L('x', [2.88, sy * .55, 1.15], [[0, 0], [0, .085], [.008, .082], [.008, 0]], 16, glass);
    M.box(2.70, 2.80, sy * .55 - .02, sy * .55 + .02, .98, 1.06, dark);
    L('y', [2.95, sy * .30 - .04, .60], [[0, 0], [0, .04], [.08, .04], [.08, 0]], 10, dark);                                                                // tow hooks
    M.box(2.86, 2.96, sy * .30 - .05, sy * .30 + .05, .55, .66, dark);
  }
  L('z', [2.55, .62, 1.00], [[0, 0], [0, .02], [.20, .02], [.20, 0]], 6, dark); L('x', [2.50, .62, 1.24], [[0, 0], [0, .05], [.10, .05], [.10, 0]], 10, dark);   // Notek on the left
  L('y', [2.92, -.60, .70], [[0, 0], [0, .035], [1.20, .035], [1.20, 0]], 10, dark);                                                                          // front bumper
  // ---- front mudguards, track guards, side lockers ----
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? .55 : -1.0, yb = sy > 0 ? 1.0 : -.55;
    M.hex8([[2.86, ya, .78], [2.70, ya, 1.00], [2.70, yb, 1.00], [2.86, yb, .78], [2.86, ya, .76], [2.70, ya, .98], [2.70, yb, .98], [2.86, yb, .76]], hull);
    M.box(1.95, 2.70, ya, yb, .98, 1.00, hull);
    M.hex8([[1.95, ya, 1.00], [1.80, ya, .80], [1.80, yb, .80], [1.95, yb, 1.00], [1.93, ya, 1.00], [1.78, ya, .80], [1.78, yb, .80], [1.93, yb, 1.00]], hull);
    M.box(1.80, 2.86, sy > 0 ? .98 : -1.0, sy > 0 ? 1.0 : -.98, .80, 1.00, hull);                                                                           // outer valance
    M.box(-2.45, 1.70, sy > 0 ? .60 : -1.0, sy > 0 ? 1.0 : -.60, .905, .93, hull);                                                                          // track guard
    M.box(-2.45, 1.70, sy > 0 ? .985 : -1.0, sy > 0 ? 1.0 : -.985, .84, .93, hull);
    for (const [xa, xb] of [[-.02, -.67], [-.68, -1.32], [-1.35, -1.97]]) {                                                                                  // v126: three locker doors flush in the side
      M.box(xb, xa, sy > 0 ? WW : -WW - .008, sy > 0 ? WW + .008 : -WW, .98, 1.27, dark); M.box(xb + .02, xa - .02, sy > 0 ? WW : -WW - .012, sy > 0 ? WW + .012 : -WW, 1.00, 1.25, hull);
      for (const xx of [xa - .10, xb + .10]) M.box(xx - .02, xx + .02, sy > 0 ? WW : -WW - .02, sy > 0 ? WW + .02 : -WW, 1.17, 1.24, dark);
    }
    M.box(-1.95, -1.10, sy > 0 ? WW : -WW - .04, sy > 0 ? WW + .04 : -WW, 1.29, 1.35, wood);                                                                   // pick / shovel
  }
  if (kind === 'stummel') {
    // ---- 251/9: 7.5 cm KwK 37 L/24 offset to the right (Y −.24), bore Z 1.72 — box mount in the right half of the driver's plate, recoil sleeve Ø .16
    //   (X .74 … 1.07), tube to the muzzle at X 1.335; breech, cradle and pedestal inside; shield leaning back on the rim above it (drawing: X .35 → .235,
    //   top Z 2.01, gussets back to X .11); MG 42 behind the shield; AA bracket on the rear rim ----
    const GY = -.24, GZ = 1.72;
    M.hex8([[dp(1.58) - .04, GY - .17, 1.58], [dp(1.58) - .04, GY + .17, 1.58], [dp(1.84) - .04, GY + .17, 1.84], [dp(1.84) - .04, GY - .17, 1.84],
            [dp(1.58) + .07, GY - .17, 1.58], [dp(1.58) + .07, GY + .17, 1.58], [dp(1.84) + .07, GY + .17, 1.84], [dp(1.84) + .07, GY - .17, 1.84]], hull);   // mount box
    L('x', [dp(GZ) + .03, GY, GZ], [[0, 0], [0, .095], [.04, .095], [.05, .08], [.33, .075], [.34, .055], [.60, .05], [.60, .056], [.62, .056], [.62, 0]], 18, gun);
    v120Bore(M, { black }, dp(GZ) + .65, GY, GZ, .075);
    M.box(-.47, -.12, GY - .13, GY + .13, GZ - .12, GZ + .12, gun); L('x', [-.12, GY, GZ], [[0, 0], [0, .07], [.70, .07], [.70, 0]], 14, gun);   // breech, tube inside
    M.box(-.25, .55, GY - .10, GY + .10, GZ - .21, GZ - .07, hull); for (const sy of [-1, 1]) L('x', [-.20, GY + sy * .07, GZ - .14], [[0, 0], [0, .035], [.70, .035], [.70, 0]], 10, dark);
    v5Rod(M, [.15, GY, FL], [.15, GY, GZ - .21], .06, dark, 8); M.box(-.05, .35, GY - .22, GY + .22, FL, FL + .05, dark);                        // pedestal
    M.box(-.32, -.05, GY + .13, GY + .23, GZ - .02, GZ + .12, dark); M.box(-.33, -.32, GY + .15, GY + .21, GZ + .02, GZ + .09, glass);          // sight
    L('y', [-.20, GY - .14, GZ - .10], [[0, 0], [0, .09], [-.02, .09], [-.02, 0]], 14, dark);                                                   // handwheel
    v5Slab(M, [[.35, -TR + .02, TZ], [.35, TR - .02, TZ], [.235, TR - .06, 2.01], [.235, -TR + .06, 2.01]], [-.018, 0, -.004], hull);          // shield
    for (const sy of [-1, 1]) v5Slab(M, [[.35, sy * (TR - .03), TZ], [.235, sy * (TR - .07), 2.01], [.11, sy * (TR - .03), TZ]], [0, -sy * .015, 0], hull);
    M.hex8([[.30, GY - .10, 1.87], [.30, GY + .10, 1.87], [.262, GY + .10, 1.95], [.262, GY - .10, 1.95], [.312, GY - .10, 1.87], [.312, GY + .10, 1.87], [.274, GY + .10, 1.95], [.274, GY - .10, 1.95]], black);   // sight slit
    { const my = .32, mz = 1.94;                                                                                                                // MG 42 on the pintle behind the shield
      v5Rod(M, [-.05, my, TZ - .02], [-.05, my, mz - .03], .02, dark, 6);
      M.box(-.10, .30, my - .022, my + .022, mz - .03, mz + .016, gun); for (let k = 0; k < 5; k++) M.box(-.04 + k * .07, -.01 + k * .07, my - .024, my + .024, mz - .012, mz + .004, black);
      L('x', [.30, my, mz - .007], [[0, 0], [0, .02], [.05, .02], [.07, .012], [.10, .011], [.10, 0]], 10, gun);
      M.box(-.42, -.10, my - .03, my + .03, mz - .035, mz + .02, gun); M.box(-.42, -.35, my - .02, my + .02, mz - .09, mz - .035, M.mat([104, 62, 36], { spec: .15 })); }
  } else if (kind === 'amb') {
    // ---- 251/8: canvas cover on bows over the compartment (from just behind the driver's plate to the rear plate), lashed to the rim; white discs with red crosses
    //   on the hood and the cover roof (icon) ----
    const canvas = M.mat([158, 140, 100], { spec: .03, noise: 1.3 }), X0 = .50, X1 = XR - .02;
    const sec = (x, s) => { const w = TR + .02; return [x, [[-w, TZ - .03], [-w, TZ + .06 - s], [-.62, TZ + .16 - s], [-.40, TZ + .23 - s], [-.14, TZ + .26 - s], [.14, TZ + .26 - s], [.40, TZ + .23 - s], [.62, TZ + .16 - s], [w, TZ + .06 - s], [w, TZ - .03]]]; };
    const st = [sec(X0 + .06, .14), sec(X0, .02)]; for (let k = 1; k < 8; k++) st.push(sec(X0 + (X1 - X0) * k / 8, k % 2 ? .03 : 0)); st.push(sec(X1, .02)); st.push(sec(X1 - .05, .12));
    v5Loft(M, st, canvas);
    for (let k = 0; k < 6; k++) { const x = X0 - .25 - k * .48; for (const sy of [-1, 1]) v5Rod(M, [x, sy * (TR + .035), TZ - .02], [x, sy * (TR + .035), TZ + .10], .008, dark, 4); }
    L('x', [X1, 0, TZ + .02], [[0, 0], [0, .01], [X0 - X1, .01], [X0 - X1, 0]], 4, dark);
    const nT = M.M.length, white = M.mat([226, 226, 218], { spec: .05, noise: .3, dirt: .5 }), red = M.mat([176, 34, 30], { spec: .05, noise: .3, dirt: .5 });
    for (const [o, R] of [[[2.02, 0, 4], .25], [[-1.60, 0, 5], .34]]) { v112Decal(M, nT, o, [0, 0, -1], R, V126_DISC, white, [1, 0, 0], .012); v112Decal(M, nT, o, [0, 0, -1], R * .78, V112_CROSS, red, [1, 0, 0], .02); }
  }
  if (kind === 'stummel') {                                                                                                                     // AA bracket + MG on the rear rim
    L('z', [XR + .04, 0, TZ - .04], [[0, 0], [0, .025], [.26, .025], [.26, 0]], 8, dark); M.box(XR - .02, XR + .10, -.06, .06, TZ - .06, TZ, dark);
    L('x', [XR + .02, 0, 2.08], [[0, 0], [0, .025], [-.22, .025], [-.22, .02], [-.50, .02], [-.50, 0]], 10, gun); M.box(XR - .02, XR + .28, -.03, .04, 2.03, 2.11, gun);   // pointing aft
  }
  // ---- running gear: steered front wheels, front sprocket, interleaved road wheels, rear idler, track ----
  const YT = .74;
  for (const sy of [-1, 1]) { v5Tyre(M, 2.39, sy * .75, .44, .44, .20, sy, tyre, wheel, dark, 24); L('y', [2.39, sy * .30, .44], [[0, 0], [0, .05], [sy * .35, .05], [sy * .35, 0]], 10, dark); }
  M.box(2.15, 2.62, -.30, .30, .38, .50, dark);                                                                                                               // front axle leaf spring / beam
  const S1 = [1.20, .49], R1 = .28, S2 = [-1.73, .46], R2 = .29;
  const out = [];
  v5Arc(out, S1, R1 + .02, Math.PI / 2, -1.75, 12);
  out.push([.90, 0], [-1.50, 0]);
  v5Arc(out, S2, R2 + .04, -1.95, -Math.PI * 1.5, 12);
  out.push([.20, .78]);
  for (const sy of [-1, 1]) {
    const yc = sy * YT, f = sy, ya = sy > 0 ? YT - .14 : -YT - .14, yb = sy > 0 ? YT + .14 : -YT + .14;
    v5Track(M, out, ya, yb, .055, .10, trk, trkR, false);
    for (const [xs, dy] of [[[.18, -.54, -1.28], .06], [[.55, -.19, -.93], -.06]]) for (const x of xs) {
      const y = yc + sy * dy;
      L('y', [x, y, .34], [[-.05 * f, 0], [-.05 * f, .25, wheel], [-.05 * f, .26, tyre], [-.04 * f, .28, tyre], [.04 * f, .28, tyre], [.05 * f, .26, tyre], [.05 * f, .25, wheel], [.05 * f, 0, wheel]], 22, tyre);
      if (dy > 0) { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; L('y', [x + .16 * Math.cos(a), y + .05 * f, .34 + .16 * Math.sin(a)], [[0, 0], [0, .035], [.006 * f, .035], [.006 * f, 0]], 8, dark); }
        L('y', [x, y + .05 * f, .34], [[0, 0], [0, .06], [.02 * f, .05], [.02 * f, 0]], 10, dark); }
    }
    for (const x of [.36, -.36, -1.10]) M.box(x - .20, x + .20, sy > 0 ? .55 : -.62, sy > 0 ? .62 : -.55, .38, .62, dark);                                   // torsion-bar arm housings
    L('y', [S1[0], yc, S1[1]], [[-.12 * f, 0], [-.12 * f, .24, wheel], [-.06 * f, .24, wheel], [-.06 * f, .18, dark], [.06 * f, .18, dark], [.06 * f, .24, wheel], [.12 * f, .24, wheel], [.12 * f, .10, wheel], [.14 * f, .09, wheel], [.14 * f, 0, wheel]], 22, wheel);
    for (let k = 0; k < 10; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 5, .235, .30, .07, .04, yc - .10, yc + .10, dark);
    for (let k = 0; k < 8; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 4 + .2, .08, .20, .04, .03, yc + .10 * f - .01, yc + .10 * f + .01, dark);
    L('y', [S2[0], yc, S2[1]], [[-.10 * f, 0], [-.10 * f, .29, wheel], [.10 * f, .29, wheel], [.10 * f, .22, wheel], [.05 * f, .20, dark], [.05 * f, .08, dark], [.11 * f, .08, wheel], [.11 * f, 0, wheel]], 24, wheel);
    for (let k = 0; k < 8; k++) pnRadial(M, S2[0], S2[1], k * Math.PI / 4 + .2, .07, .21, .045, .03, yc + .05 * f - .01, yc + .05 * f + .01, dark);
    L('y', [S2[0], yc + .11 * f, S2[1]], [[0, 0], [0, .06], [.02 * f, .05], [.02 * f, 0]], 10, dark);
    extrudeXZ(M, [[-1.95, .70], [-2.40, .76], [-2.40, .60], [-1.80, .40]], sy > 0 ? .55 : -.62, sy > 0 ? .62 : -.55, dark);
  }
  return M;
}


function v5HullPt(T, face, x, z, sy) {
  const [zb, bb, zw, w, zr, r] = v5StAt(T, x);
  const y = face === 'lo' ? bb + (z - zb) / (zw - zb) * (w - bb) : w + (z - zw) / (zr - zw) * (r - w);
  return [x, sy * y, z];
}
function v5HullPlate(M, T, face, x0, x1, z0, z1, th, sy, m) {
  v5FacePlate(M, [v5HullPt(T, face, x0, z0, sy), v5HullPt(T, face, x1, z0, sy), v5HullPt(T, face, x1, z1, sy), v5HullPt(T, face, x0, z1, sy)], th, [(x0 + x1) / 2, 0, .95], m);
}
function buildSdKfz221(paint, opt = {}) {   // v125: opt.pzb → Sd.Kfz. 221 mit 2.8 cm sPzB 41 (shielded AT gun on the open turret)
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 }), grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 });
  const mesh = M.mat([60, 63, 66], { shadow: false, noise: 1.6 }), canvas = M.mat([118, 112, 92], { spec: .03, noise: 1.2 }), black = M.mat([22, 24, 26], { shadow: false, noise: 0 }), red = M.mat([120, 40, 34], { shadow: false });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);

  // ---- armoured body: hexagonal stations (zb, bb, zw, w, zr, r) lofted along X ----
  const T = [
    [2.06, [.52, .30, .60, .37, .64, .34]],
    [1.75, [.32, .42, 1.00, .445, 1.07, .40]],
    [1.02, [.32, .52, 1.20, .61, 1.29, .48]],
    [.87, [.32, .54, 1.22, .66, 1.585, .52]],
    [.25, [.32, .58, 1.27, .80, 1.585, .56]],
    [-.82, [.32, .58, 1.27, .80, 1.585, .56]],
    [-1.33, [.34, .58, 1.27, .78, 1.585, .55]],
    [-2.20, [.42, .52, 1.12, .62, 1.22, .45]],
    [-2.37, [.60, .46, .66, .48, .70, .42]]];
  v5Loft(M, T.map(([x, p]) => [x, v5Hex(...p)]), hull);
  for (const sy of [-1, 1]) for (let s = 1; s + 2 < T.length; s++) {           // bolted waist seam
    const a = T[s], b = T[s + 1];
    M.hex8([[a[0], sy * (a[1][3] - .006), a[1][2] - .014], [b[0], sy * (b[1][3] - .006), b[1][2] - .014], [b[0], sy * (b[1][3] + .016), b[1][2] - .014], [a[0], sy * (a[1][3] + .016), a[1][2] - .014],
            [a[0], sy * (a[1][3] - .006), a[1][2] + .014], [b[0], sy * (b[1][3] - .006), b[1][2] + .014], [b[0], sy * (b[1][3] + .016), b[1][2] + .014], [a[0], sy * (a[1][3] + .016), a[1][2] + .014]], dark);
  }
  // ---- hood access hatch, driver's plate with two visor blocks ----
  const hz = x => 1.07 + (1.75 - x) * .3014;                                         // hood plate height
  M.hex8([[1.68, -.34, hz(1.68)], [1.10, -.34, hz(1.10)], [1.10, .34, hz(1.10)], [1.68, .34, hz(1.68)], [1.68, -.34, hz(1.68) + .02], [1.10, -.34, hz(1.10) + .02], [1.10, .34, hz(1.10) + .02], [1.68, .34, hz(1.68) + .02]], hull);
  M.hex8([[1.66, -.31, hz(1.66) + .02], [1.12, -.31, hz(1.12) + .02], [1.12, .31, hz(1.12) + .02], [1.66, .31, hz(1.66) + .02], [1.66, -.31, hz(1.66) + .03], [1.12, -.31, hz(1.12) + .03], [1.12, .31, hz(1.12) + .03], [1.66, .31, hz(1.66) + .03]], dark);
  for (const yy of [-.20, .20]) M.box(1.36, 1.44, yy - .03, yy + .03, hz(1.40) + .02, hz(1.40) + .06, dark);
  const fpx = z => 1.02 - (z - 1.29) / .295 * .15;                                   // driver's plate X at height z
  const onFP = (y0, y1, z0, z1, th, m) => M.hex8([[fpx(z0) - .004, y0, z0], [fpx(z0) - .004, y1, z0], [fpx(z1) - .004, y1, z1], [fpx(z1) - .004, y0, z1],
                                                  [fpx(z0) + th, y0, z0], [fpx(z0) + th, y1, z0], [fpx(z1) + th, y1, z1], [fpx(z1) + th, y0, z1]], m);
  for (const yc of [-.15, .15]) { onFP(yc - .15, yc + .15, 1.33, 1.48, .045, hull); onFP(yc - .11, yc + .11, 1.385, 1.425, .055, black); for (const dy of [-.12, .12]) onFP(yc + dy - .012, yc + dy + .012, 1.47, 1.495, .05, dark); }
  onFP(-.42, .42, 1.53, 1.56, .02, dark);
  // ---- vision flaps on the cheek / upper side plates, rear side stowage lids ----
  for (const sy of [-1, 1]) {
    v5HullPlate(M, T, 'up', .82, .50, 1.33, 1.53, .03, sy, dark); v5HullPlate(M, T, 'up', .78, .54, 1.40, 1.45, .045, sy, black);
    for (const xx of [.76, .56]) v5HullPlate(M, T, 'up', xx + .015, xx - .015, 1.50, 1.55, .05, sy, dark);
    v5HullPlate(M, T, 'up', -.20, -.60, 1.35, 1.47, .025, sy, dark); v5HullPlate(M, T, 'up', -.25, -.55, 1.395, 1.425, .04, sy, black);
    v5HullPlate(M, T, 'up', -1.48, -1.98, 1.20, 1.36, .035, sy, hull); v5HullPlate(M, T, 'up', -1.52, -1.94, 1.215, 1.345, .045, sy, dark);
    for (const xx of [-1.56, -1.90]) v5HullPlate(M, T, 'up', xx + .03, xx - .03, 1.34, 1.38, .06, sy, dark);
  }
  const RZ = 1.585, TZ = 1.81;
  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- turret: open-topped heptagonal frustum (vertex forward), measured plan at the roof (Z 1.585) and the rim (Z 1.81) ----
  const TB = [[.35, 0], [.02, .54], [-.47, .54], [-.79, .35], [-.79, -.35], [-.47, -.54], [.02, -.54]];
  const TT = [[.175, 0], [0, .39], [-.257, .39], [-.425, .25], [-.425, -.25], [-.257, -.39], [0, -.39]];
  const shrink = (A, d) => { const c = A.reduce((q, p) => [q[0] + p[0] / A.length, q[1] + p[1] / A.length], [0, 0]); return A.map(([x, y]) => { const dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1; return [x - dx / l * d, y - dy / l * d]; }); };
  v5LoftZ(M, TB, TT, RZ, TZ, hull, false);
  v5LoftZ(M, shrink(TT, .035), shrink(TT, .045), TZ, TZ - .14, dark, false);           // inner wall band
  M.prismXY(shrink(TT, .045), TZ - .15, TZ - .14, black);                              // dark interior
  { const A = TT, B = shrink(TT, .035); for (let i = 0; i < 7; i++) { const j = (i + 1) % 7; M.quad([A[i][0], A[i][1], TZ], [A[j][0], A[j][1], TZ], [B[j][0], B[j][1], TZ], [B[i][0], B[i][1], TZ], hull, [-.12, 0, TZ - 1]); } }
  const tq = (i, s0, s1, f0, f1) => { const j = (i + 1) % 7, P = (s, f) => { const b = [TB[i][0] + (TB[j][0] - TB[i][0]) * s, TB[i][1] + (TB[j][1] - TB[i][1]) * s], t = [TT[i][0] + (TT[j][0] - TT[i][0]) * s, TT[i][1] + (TT[j][1] - TT[i][1]) * s];
    return [b[0] + (t[0] - b[0]) * f, b[1] + (t[1] - b[1]) * f, RZ + (TZ - RZ) * f]; }; return [P(s0, f0), P(s1, f0), P(s1, f1), P(s0, f1)]; };
  const tin = [-.20, 0, 1.70];
  for (const i of [1, 5]) { v5FacePlate(M, tq(i, .25, .75, .38, .70), .02, tin, dark); v5FacePlate(M, tq(i, .32, .68, .50, .58), .03, tin, black); }   // side vision flaps
  for (const i of [0, 6]) { v5FacePlate(M, tq(i, .45, .80, .40, .62), .02, tin, dark); v5FacePlate(M, tq(i, .52, .74, .48, .54), .03, tin, black); }   // front flank flaps
  for (const i of [2, 4]) v5FacePlate(M, tq(i, .30, .70, .40, .60), .02, tin, dark);
  // wire-mesh grenade screens: two hinged halves lying on the rim, framed, hinge bar across
  { const HX = -.12, fr = [[.175, 0], [0, .39], [HX, .39], [HX, -.39], [0, -.39]], rr = [[HX, .39], [-.257, .39], [-.425, .25], [-.425, -.25], [-.257, -.39], [HX, -.39]];
    if (!opt.pzb) M.prismXY(fr, TZ + .012, TZ + .022, mesh); M.prismXY(rr, TZ + .012, TZ + .022, mesh);
    const frame = (A) => { for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); M.rectZ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(dy, dx), l + .02, .022, TZ + .008, TZ + .03, dark); } };
    if (!opt.pzb) frame(fr); frame(rr);
    if (opt.pzb) {   // sPzB 41 version: front screen half swung up about its front edge, leaning back (drawing: (.25, 1.72) → (−.01, 2.20))
      const up = (x, y) => { const t = (.175 - x) / .295; return [.175 - t * .21, y, TZ + .02 + t * .38]; };
      const pts = fr.map(([x, y]) => up(x, y)); v5Slab(M, pts, [-.006, 0, .002], mesh);
      for (let i = 0; i < pts.length; i++) v5Rod(M, pts[i], pts[(i + 1) % pts.length], .01, dark, 4); }
    L('y', [HX, -.40, TZ + .02], [[0, 0], [0, .016], [.80, .016], [.80, 0]], 8, dark);
    if (!opt.pzb) for (const yy of [-.13, .13]) M.rectZ(-.03, yy, 0, .36, .012, TZ + .02, TZ + .028, dark);   // mesh stiffeners
    for (const yy of [-.13, .13]) M.rectZ(-.27, yy, 0, .30, .012, TZ + .02, TZ + .028, dark); }
  if (!opt.pzb) {   // v125: MG 42 through the front faces (square jacket with the oval slots, muzzle booster), small mount block
    const mz = 1.69, my = .03; M.box(.10, .24, -.07, .07, mz - .06, mz + .05, dark);
    M.box(.20, .64, my - .023, my + .023, mz - .03, mz + .016, gun);
    for (let k = 0; k < 6; k++) { const x = .27 + k * .06; for (const sy of [-1, 1]) M.box(x, x + .04, my + sy * .0235 - .002, my + sy * .0235 + .002, mz - .012, mz + .006, black); }
    L('x', [.64, my, mz - .007], [[0, 0], [0, .021], [.05, .021], [.07, .012], [.10, .011], [.10, 0]], 10, gun);
    M.box(-.10, .16, -.01, .07, mz - .04, mz + .04, gun); L('y', [-.02, .07, mz - .01], [[0, 0], [0, .05], [.05, .05], [.05, 0]], 12, dark);
  } else {          // v125: 2.8 cm sPzB 41 (drawing 69.6 px/m: axis Z 2.00, muzzle brake X 2.19 … 2.02, band at 1.17, thick rear barrel 1.11 … .40, mount .47 … −.04)
    const gz = 2.00;
    v5Rod(M, [.05, 0, 1.10], [.05, 0, 1.80], .05, dark, 8); L('z', [.05, 0, 1.80], [[0, 0], [0, .16], [.05, .16], [.05, 0]], 18, dark);   // pedestal + traverse plate
    M.box(-.08, .47, -.09, .09, gz - .10, gz + .08, gun);                                                     // upper carriage / breech housing
    L('x', [.40, 0, gz], [[0, 0], [0, .057], [.71, .052], [.73, .062], [.81, .062], [.82, .033], [1.62, .028], [1.62, 0]], 14, gun);   // tapered barrel to the brake
    L('x', [2.02, 0, gz], [[0, 0], [0, .05], [.02, .085], [.17, .085], [.17, 0]], 14, gun); v120Bore(M, { black }, 2.19, 0, gz, .028);
    for (const k of [0, 1, 2]) for (const sy of [-1, 1]) M.box(2.05 + k * .045, 2.08 + k * .045, sy * .084 - .004, sy * .084 + .004, gz - .04, gz + .04, black);   // brake slots
    // under the shield: cradle with the recoil / recuperator tube below the barrel (X 1.30 … .18, axis Z 1.86), front band, elevating bracket + handwheel
    L('x', [.18, 0, 1.86], [[0, 0], [0, .045], [1.12, .045], [1.12, 0]], 12, gun); M.box(1.10, 1.24, -.06, .06, 1.80, 2.07, dark);
    M.box(.18, .62, -.07, .07, 1.80, 1.94, dark); M.box(.55, .72, -.05, .05, 1.78, 1.86, dark);
    L('y', [.10, .12, 1.88], [[0, 0], [0, .07], [.015, .07], [.015, 0]], 12, dark); L('y', [-.02, -.12, 1.92], [[0, 0], [0, .06], [-.015, .06], [-.015, 0]], 12, dark);
    // shield: sloped plate leaning back from (.83, 1.72) to (.61, 2.20), ±.37 with clipped upper corners, two plates .06 apart, barrel slot; sight box on the left
    const sx = z => .83 - (z - 1.72) / .48 * .22;
    for (const d of [0, .06]) { v5Slab(M, [[sx(1.72) - d, -.37, 1.72], [sx(1.72) - d, .37, 1.72], [sx(2.10) - d, .37, 2.10], [sx(2.20) - d, .27, 2.20], [sx(2.20) - d, -.27, 2.20], [sx(2.10) - d, -.37, 2.10]], [-.012, 0, -.004], hull); }
    for (const [y, z] of [[-.25, 1.80], [.25, 1.80], [-.25, 2.12], [.25, 2.12]]) M.box(sx(z) + .002, sx(z) + .014, y - .014, y + .014, z - .014, z + .014, dark);
    M.box(sx(1.72) - .06, sx(1.72), -.30, .30, 1.70, 1.74, dark);
    M.box(.12, .30, .12, .20, gz + .04, gz + .14, dark); M.box(.295, .305, .13, .19, gz + .07, gz + .12, glass);
  }
  M.grp = 0;
  // ---- front mudguards (sloped top, outer lip, rear splash plate), headlights, width-indicator rods, bumper, towing hooks ----
  // front mudguard (blueprint): flat top at Z 1.05 from X 1.78 back to 1.00, sloped front plate down to (1.98, .83), rear splash plate, bracing strut
  const MZ = 1.05;
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? .40 : -1.00, yb = sy > 0 ? 1.00 : -.40, yl0 = sy > 0 ? .975 : -1.00, yl1 = sy > 0 ? 1.00 : -.975;
    M.box(1.00, 1.78, ya, yb, MZ - .03, MZ, hull);
    M.box(1.00, 1.78, yl0, yl1, MZ - .11, MZ, hull);                                                                                   // outer lip
    M.hex8([[1.78, ya, MZ], [1.98, ya, .83], [1.96, ya, .81], [1.76, ya, MZ - .03], [1.78, yb, MZ], [1.98, yb, .83], [1.96, yb, .81], [1.76, yb, MZ - .03]], hull);       // sloped front plate
    M.hex8([[1.02, ya, MZ - .03], [.99, ya, MZ - .03], [.92, ya, .68], [.95, ya, .68], [1.02, yb, MZ - .03], [.99, yb, MZ - .03], [.92, yb, .68], [.95, yb, .68]], hull);   // rear splash plate
    M.hex8([[1.74, sy * .90 - .015, MZ - .03], [1.76, sy * .90 - .015, MZ - .03], [1.90, sy * .90 - .015, .62], [1.88, sy * .90 - .015, .62],
            [1.74, sy * .90 + .015, MZ - .03], [1.76, sy * .90 + .015, MZ - .03], [1.90, sy * .90 + .015, .62], [1.88, sy * .90 + .015, .62]], dark);                  // strut to the axle
    M.box(1.46, 1.50, sy * .90 - .015, sy * .90 + .015, .86, MZ - .03, dark);
    L('x', [1.92, sy * .59, .86], [[0, 0], [0, .06], [.04, .085], [.11, .085], [.13, .07], [.13, 0]], 16, dark);                               // headlight
    L('x', [2.05, sy * .59, .86], [[0, 0], [0, .07], [.008, .068], [.008, 0]], 16, glass);
    M.box(1.96, 2.02, sy * .59 - .015, sy * .59 + .015, .66, .78, dark);
    L('z', [1.74, sy * .97, MZ], [[0, 0], [0, .008], [.40, .008], [.40, 0]], 6, dark);                                                  // width-indicator rod + ball
    L('z', [1.74, sy * .97, MZ + .40], [[0, 0], [0, .018], [.02, .025], [.04, .018], [.05, 0]], 8, red);
    M.box(1.85, 2.16, sy * .40 - .04, sy * .40 + .04, .52, .63, dark);              // chassis horn
    L('x', [2.16, sy * .40, .55], [[0, 0], [0, .045], [.07, .045], [.07, 0]], 10, dark);   // towing eye
    L('y', [2.23, sy * .40 - .03, .55], [[0, 0], [0, .035], [.06, .035], [.06, 0]], 10, dark);
    // rear mudguards + stowage boxes
    const ra = sy > 0 ? .70 : -1.00, rb = sy > 0 ? 1.00 : -.70;
    M.box(-1.78, -.82, ra, rb, 1.02, 1.05, hull);
    M.hex8([[-.82, ra, 1.05], [-.72, ra, .62], [-.75, ra, .62], [-.85, ra, 1.02], [-.82, rb, 1.05], [-.72, rb, .62], [-.75, rb, .62], [-.85, rb, 1.02]], hull);
    M.box(-1.78, -.82, sy > 0 ? .975 : -1.00, sy > 0 ? 1.00 : -.975, .94, 1.05, hull);
    M.box(-2.10, -1.76, sy > 0 ? .68 : -.98, sy > 0 ? .98 : -.68, .64, 1.02, hull);
    M.box(-2.11, -1.75, sy > 0 ? .98 : -.995, sy > 0 ? .995 : -.98, .66, 1.00, dark);
    M.box(-2.08, -1.78, sy > 0 ? .69 : -.97, sy > 0 ? .97 : -.69, 1.02, 1.035, dark);
  }
  L('y', [2.08, -.84, .64], [[0, 0], [0, .03], [1.68, .03], [1.68, 0]], 10, dark);     // front bumper bar
  for (const sy of [-1, 1]) M.box(2.04, 2.10, sy * .62 - .02, sy * .62 + .02, .58, .70, dark);
  // ---- left side (+Y): tool box, big stowage box, extinguisher, spade ; right side (-Y): canvas bag, jerrycan rack ----
  v5HullPlate(M, T, 'lo', .87, .35, .62, 1.05, .07, 1, hull); v5HullPlate(M, T, 'lo', .84, .38, .64, .70, .085, 1, dark);
  v5HullPlate(M, T, 'lo', .02, -.62, .58, 1.20, .07, 1, hull); v5HullPlate(M, T, 'lo', 0, -.60, 1.16, 1.20, .085, 1, dark);
  for (const xx of [-.08, -.30, -.52]) v5HullPlate(M, T, 'lo', xx + .015, xx - .015, .80, .98, .09, 1, dark);
  { const p = v5HullPt(T, 'lo', -.66, .95, 1); L('z', [-.66, p[1] + .06, .70], [[0, 0], [0, .045], [.48, .045], [.50, .03], [.56, .015], [.56, 0]], 12, red); }
  { const a = v5HullPt(T, 'lo', -.76, .62, 1), b = v5HullPt(T, 'lo', -1.02, 1.12, 1);
    M.hex8([[a[0] - .02, a[1] + .02, a[2]], [a[0] + .02, a[1] + .02, a[2]], [b[0] + .02, b[1] + .02, b[2]], [b[0] - .02, b[1] + .02, b[2]], [a[0] - .02, a[1] + .06, a[2]], [a[0] + .02, a[1] + .06, a[2]], [b[0] + .02, b[1] + .06, b[2]], [b[0] - .02, b[1] + .06, b[2]]], dark); }
  { const p = v5HullPt(T, 'lo', -.30, .98, -1); L('x', [-.68, p[1] - .14, .98], [[0, 0], [0, .12], [.06, .15], [.70, .15], [.76, .12], [.76, 0]], 16, canvas); }
  v5HullPlate(M, T, 'lo', .62, .30, .62, 1.10, .10, -1, dark);
  // ---- roof grille behind the turret, sloping engine deck with access hatch, rear plate grille, lights, exhaust ----
  M.box(-1.16, -.84, -.50, .50, RZ - .005, RZ + .01, dark); M.box(-1.14, -.86, -.48, .48, RZ + .01, RZ + .018, grille);
  for (let k = 0; k < 6; k++) { const xx = -1.12 + k * .052; M.box(xx, xx + .018, -.48, .48, RZ + .012, RZ + .024, dark); }
  const dz = x => 1.585 - (-1.33 - x) / .87 * .365;                                    // deck height on the slope
  const onDeck = (x0, x1, ya, yb, th, m) => M.hex8([[x0, ya, dz(x0) - .005], [x1, ya, dz(x1) - .005], [x1, yb, dz(x1) - .005], [x0, yb, dz(x0) - .005], [x0, ya, dz(x0) + th], [x1, ya, dz(x1) + th], [x1, yb, dz(x1) + th], [x0, yb, dz(x0) + th]], m);
  onDeck(-1.36, -2.14, -.42, .42, .015, dark); onDeck(-1.46, -2.06, -.38, .22, .035, hull);
  for (const yy of [-.30, .14]) onDeck(-1.62, -1.72, yy - .03, yy + .03, .06, dark);
  { const rx = z => -2.20 - (1.22 - z) / .54 * .17, onR = (y0, y1, z0, z1, th, m) => M.hex8([[rx(z0) + .004, y0, z0], [rx(z0) + .004, y1, z0], [rx(z1) + .004, y1, z1], [rx(z1) + .004, y0, z1], [rx(z0) - th, y0, z0], [rx(z0) - th, y1, z0], [rx(z1) - th, y1, z1], [rx(z1) - th, y0, z1]], m);
    onR(-.37, .37, .72, 1.19, .025, dark); onR(-.34, .34, .75, 1.16, .03, grille); for (let k = 0; k < 7; k++) { const zz = .79 + k * .053; onR(-.34, .34, zz, zz + .012, .035, dark); } }
  for (const sy of [-1, 1]) {
    L('z', [-2.00, sy * .80, 1.04], [[0, 0], [0, .02], [.42, .02], [.42, 0]], 8, dark);             // rear marker / light posts
    L('x', [-2.04, sy * .80, 1.40], [[0, 0], [0, .035], [-.05, .035], [-.05, 0]], 10, red);
    L('x', [-1.80, sy * .62, .50], [[0, 0], [0, .07], [-.52, .07], [-.52, 0]], 14, dark);           // exhaust muffler under the rear
  }
  M.box(-2.44, -2.34, -.10, .10, .48, .58, dark);                                       // towing pintle
  M.box(-2.40, -2.36, -.16, .16, .44, .56, black);                                      // licence plate
  // ---- wheels (4), axles, chassis rails ----
  for (const sx of [1.40, -1.40]) for (const sy of [-1, 1]) { v5Tyre(M, sx, sy * .855, .42, .42, .24, sy, tyre, wheel, dark); L('y', [sx, sy * .45, .42], [[0, 0], [0, .05], [sy * .30, .05], [sy * .30, 0]], 10, dark); }
  for (const sx of [1.40, -1.40]) M.box(sx - .07, sx + .07, -.50, .50, .37, .47, dark);
  for (const sy of [-1, 1]) M.box(-2.10, 2.00, sy * .40 - .04, sy * .40 + .04, .40, .52, dark);
  return M;
}

function v124Sprocket(M, K, x, y, z, R, w, sy, n) {
  M.lathe('y', [x, y - w / 2, z], [[0, 0], [0, R * .80], [w, R * .80], [w, 0]], 22, K.wheel);
  M.lathe('y', [x, y + sy * w / 2, z], [[0, 0], [0, R * .32], [sy * .04, R * .28], [sy * .04, 0]], 14, K.dark);
  for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; v5Rod(M, [x + R * .72 * Math.cos(a), y, z + R * .72 * Math.sin(a)], [x + R * Math.cos(a), y, z + R * Math.sin(a)], R * .09, K.dark, 4); }
}

function v118Spoked(M, K, x, y, z, R, w, sy, n, tyreT) {
  const L = (ax, o, p, s, m) => M.lathe(ax, o, p, s, m), tt = tyreT || .06;
  L('y', [x, y - w / 2, z], [[0, R - tt], [0, R - tt * .3], [w * .15, R], [w * .85, R], [w, R - tt * .3], [w, R - tt], [0, R - tt]], 28, K.tyre);
  L('y', [x, y - w * .45, z], [[0, R - tt - .03], [0, R - tt], [w * .9, R - tt], [w * .9, R - tt - .03], [0, R - tt - .03]], 24, K.wheel);
  for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a), r0 = R * .16, r1 = R - tt - .02;
    v5Rod(M, [x + c * r0, y, z + s * r0], [x + c * r1, y, z + s * r1], Math.max(.012, R * .045), K.wheel, 5); }
  L('y', [x, y - sy * .02, z], [[0, 0], [0, R * .2], [sy * w * .9, R * .18], [sy * w * 1.05, R * .1], [sy * w * 1.05, 0]], 16, K.dark);
}

function buildWanze(paint) {
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m), plate = M.mat(P.hull, { spec: .1, noise: 1.6 });
  const out = []; v5Arc(out, [1.64, .50], .29, Math.PI / 2, -2.3, 12); out.push([1.25, .02], [-.95, .02]); v5Arc(out, [-1.35, .35], .25, -1.1, -Math.PI * 1.5, 10); out.push([-1.0, .58], [1.20, .64]);
  for (const sy of [-1, 1]) {
    v5Track(M, out, sy > 0 ? .63 : -.92, sy > 0 ? .92 : -.63, .05, .10, K.trk, K.trkR);
    v124Sprocket(M, K, 1.64, sy * .78, .50, .27, .20, sy, 12);
    for (const x of [1.12, .62, .12, -.41, -.90]) v118Spoked(M, K, x, sy * .78, .25, .22, .12, sy, 6, .04);
    v118Spoked(M, K, -1.35, sy * .78, .35, .21, .12, sy, 6, .035);
    for (const x of [1.02, -.18]) L('y', [x, sy * .70, .53], [[0, 0], [0, .06], [sy * .14, .06], [sy * .14, 0]], 10, K.wheel);   // return rollers
    // chequered fender: sloping front, flat run, rear lip
    const ya = sy > 0 ? .55 : -1.0, yb = sy > 0 ? 1.0 : -.55;
    M.hex8([[2.02, ya, .70], [1.60, ya, .86], [1.60, yb, .86], [2.02, yb, .70], [2.02, ya, .73], [1.60, ya, .89], [1.60, yb, .89], [2.02, yb, .73]], plate);
    M.box(-1.95, 1.60, ya, yb, .82, .86, plate); M.box(-1.95, 1.60, sy > 0 ? .98 : -1.0, sy > 0 ? 1.0 : -.98, .76, .86, plate);
    M.hex8([[-1.95, ya, .82], [-2.08, ya, .72], [-2.08, yb, .72], [-1.95, yb, .82], [-1.95, ya, .86], [-2.08, ya, .76], [-2.08, yb, .76], [-1.95, yb, .86]], plate);
  }
  // --- hull: lower tub + upper body in one profile (nose, front deck, middle deck, rear deck, leaning rear plate)
  extrudeXZ(M, [[1.70, .30], [1.92, .55], [1.92, .88], [1.59, 1.03], [.76, 1.13], [-.06, 1.16], [-.72, 1.16], [-.74, 1.25], [-2.10, 1.27], [-2.00, .95], [-2.06, .62], [-1.65, .42], [-1.20, .30]], -.55, .55, K.hull);
  for (const [x0, x1] of [[1.40, 1.00], [.90, .45]]) M.box(x1, x0, -.40, .40, 1.06 + (1.40 - x0) * .08, 1.08 + (1.40 - x0) * .08, K.dark);   // front deck access plates
  for (const sy of [-1, 1]) { L('x', [1.92, sy * .42, .80], [[0, 0], [0, .06], [.10, .06], [.10, 0]], 12, K.dark); L('x', [2.02, sy * .42, .80], [[0, 0], [0, .05], [.005, .05], [.005, 0]], 12, K.glass);   // headlights
    v5Poly(M, [[1.93, sy * .30, .58], [2.02, sy * .30, .58], [2.02, sy * .30, .66]], .02, K.dark, 5); }                 // tow hooks
  L('x', [1.92, 0, .74], [[0, 0], [0, .04], [.12, .04], [.12, 0]], 10, K.dark);
  // --- open driver's box (left), with a visor in the front wall
  const BZ0 = 1.16, BZ1 = 1.38;
  M.box(-.12, -.08, .02, .58, BZ0, BZ1, K.hull); M.box(-.74, -.70, .02, .58, BZ0, BZ1, K.hull);
  for (const yy of [[.02, .06], [.54, .58]]) M.box(-.74, -.08, yy[0], yy[1], BZ0, BZ1, K.hull);
  M.box(-.70, -.12, .06, .54, BZ0 - .02, BZ0, K.black);
  M.box(-.10, -.07, .18, .42, 1.28, 1.31, K.black);                                                                 // vision slit
  // --- rear deck details: transverse stowage tube, grille plates, antenna base
  for (const sy of [-1, 1]) M.box(-1.70, -1.00, sy > 0 ? .08 : -.48, sy > 0 ? .48 : -.08, 1.25, 1.27, K.dark);
  L('z', [-1.60, .62, 1.25], [[0, 0], [0, .05], [.06, .05], [.06, 0]], 10, K.dark);
  // --- launcher (right): post + strut + base box, rear bracket, two frames, six tubes
  const TY = [-.82, -.56, -.30], TZ = [1.64, 1.47];
  v5Rod(M, [.70, -.45, 1.12], [.70, -.45, 1.38], .04, K.dark, 6); v5Rod(M, [.80, -.45, 1.12], [.55, -.45, 1.40], .025, K.dark, 5);
  M.box(-.44, -.38, -.50, -.40, 1.16, 1.40, K.dark);
  for (const x of [.72, .05, -.37]) { for (const z of [1.37, 1.76]) M.box(x - .03, x + .03, -.94, -.18, z - .02, z + .02, K.hull); for (const y of [-.94, -.18]) M.box(x - .03, x + .03, y - .02, y + .02, 1.37, 1.76, K.hull); }
  for (const y of TY) for (const z of TZ) { L('x', [-.47, y, z], [[0, 0], [0, .055], [1.65, .055], [1.65, 0]], 14, K.gun); v120Bore(M, K, 1.18, y, z, .088); L('x', [-.48, y, z], [[0, .035], [0, .05], [.01, .05], [.01, .035]], 12, K.dark); }
  return M;
}

function v121Fender(M, x, y, z, r, w, a0, a1, m) {
  const N = 10; for (let i = 0; i < N; i++) { const b0 = a0 + (a1 - a0) * i / N, b1 = a0 + (a1 - a0) * (i + 1) / N, P = (b, rr, yy) => [x + rr * Math.cos(b), yy, z + rr * Math.sin(b)];
    M.hex8([P(b0, r, y - w / 2), P(b1, r, y - w / 2), P(b1, r, y + w / 2), P(b0, r, y + w / 2), P(b0, r + .02, y - w / 2), P(b1, r + .02, y - w / 2), P(b1, r + .02, y + w / 2), P(b0, r + .02, y + w / 2)], m); }
}
function v124ExtX(M, prof, x0, x1, m) {
  const n = prof.length, cy = prof.reduce((q, p) => q + p[0] / n, 0), cz = prof.reduce((q, p) => q + p[1] / n, 0), c = [(x0 + x1) / 2, cy, cz];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = prof[i], b = prof[j]; M.quad([x0, a[0], a[1]], [x0, b[0], b[1]], [x1, b[0], b[1]], [x1, a[0], a[1]], m, c); }
  for (const [x, nx] of [[x0, -1], [x1, 1]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.tri([x, cy, cz], [x, prof[i][0], prof[i][1]], [x, prof[j][0], prof[j][1]], [nx, 0, 0], [nx, 0, 0], [nx, 0, 0], m); }
}
function buildOpelBlitz(paint, amb) {
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const tarp = M.mat(paint === 'grey' ? [118, 116, 96] : [112, 110, 84], { spec: .03, noise: 1.4 }), wood = K.wood;
  // --- chassis, axles, wheels
  for (const sy of [-1, 1]) M.box(-3.30, 2.55, sy * .40 - .05, sy * .40 + .05, .58, .74, K.dark);
  for (const x of [1.90, -1.91]) L('y', [x, -.70, .46], [[0, 0], [0, .06], [1.40, .06], [1.40, 0]], 10, K.dark);
  L('y', [-1.91, -.20, .46], [[0, 0], [0, .20], [.40, .20], [.40, 0]], 16, K.dark);                                     // differential
  for (const sy of [-1, 1]) { v5Tyre(M, 1.90, sy * .79, .46, .46, .22, sy, K.tyre, K.wheel, K.dark, 22);
    v5Tyre(M, -1.91, sy * .56, .46, .46, .21, sy, K.tyre, K.wheel, K.dark, 22); v5Tyre(M, -1.91, sy * .80, .46, .46, .21, sy, K.tyre, K.wheel, K.dark, 22); }
  M.box(2.65, 2.73, -.98, .98, .56, .70, K.dark);                                                                     // front bumper
  for (const sy of [-1, 1]) v5Poly(M, [[2.70, sy * .55, .60], [2.82, sy * .55, .60], [2.82, sy * .55, .68]], .02, K.dark, 5);   // tow hooks
  // --- front wings (over the wheels, down to the running boards), hood, grille, headlights
  for (const sy of [-1, 1]) {
    v121Fender(M, 1.90, sy * .80, .46, .60, .42, .05, Math.PI * .98, K.hull);
    M.hex8([[2.58, sy * .55, .72], [2.58, sy * 1.01, .72], [2.30, sy * 1.01, 1.02], [2.30, sy * .55, 1.02], [2.58, sy * .55, .76], [2.58, sy * 1.01, .76], [2.30, sy * 1.01, 1.06], [2.30, sy * .55, 1.06]], K.hull);   // wing front
    M.box(.30, 1.32, sy > 0 ? .62 : -1.01, sy > 0 ? 1.01 : -.62, .68, .72, K.dark);                                   // running board
    M.box(1.24, 2.44, sy > 0 ? .49 : -.60, sy > 0 ? .60 : -.49, .72, 1.02, K.hull);                                   // valance between hood and wing
    L('x', [2.22, sy * .71, 1.12], [[0, 0], [0, .11], [.10, .11], [.14, .08], [.14, 0]], 16, K.dark); L('x', [2.36, sy * .71, 1.12], [[0, 0], [0, .09], [.005, .09], [.005, 0]], 14, K.glass);   // headlight
  }
  extrudeXZ(M, [[2.44, .74], [2.47, 1.46], [2.40, 1.53], [1.24, 1.56], [1.24, .74]], -.49, .49, K.hull);             // hood (side profile)
  for (const sy of [-1, 1]) for (let k = 0; k < 12; k++) M.box(1.45 + k * .075, 1.53 + k * .07, sy > 0 ? .49 : -.50, sy > 0 ? .50 : -.49, 1.18, 1.42, K.grille);   // hood side louvres
  M.box(2.47, 2.50, -.27, .27, .62, 1.46, K.dark); for (let k = -6; k <= 6; k++) M.box(2.50, 2.515, k * .04 - .008, k * .04 + .008, .66, 1.42, K.grille);   // grille + bars
  // --- cab (side profile with the sloped windscreen), windows, door lines, mirror
  extrudeXZ(M, [[1.24, .82], [1.24, 1.60], [1.08, 2.12], [.96, 2.18], [.36, 2.18], [.29, 2.10], [.29, .82]], -.78, .78, K.hull);
  for (const sy of [-1, 1]) { M.box(.45, 1.02, sy > 0 ? .78 : -.79, sy > 0 ? .79 : -.78, 1.64, 2.04, K.glass); M.box(1.14, 1.16, sy > 0 ? .66 : -.67, sy > 0 ? .67 : -.66, .90, 1.60, K.dark);
    M.box(.33, .35, sy > 0 ? .78 : -.79, sy > 0 ? .79 : -.78, .86, 2.08, K.dark); v5Rod(M, [1.18, sy * .80, 1.62], [1.26, sy * .98, 1.80], .012, K.dark, 4); M.box(1.24, 1.27, sy * .98 - .05, sy * .98 + .05, 1.76, 1.86, K.glass); }
  for (const sy of [-1, 1]) { const ws = [[1.24, sy * .05, 1.62], [1.24, sy * .70, 1.62], [1.09, sy * .70, 2.08], [1.09, sy * .05, 2.08]]; v5Slab(M, ws.map(p => [p[0] + .004, p[1], p[2]]), [.006, 0, .002], K.glass); }   // two-pane windscreen
  M.box(.27, .29, -.40, .40, 1.70, 1.98, K.glass);                                                                   // rear window
  // --- bed: floor, side / front boards with stakes, tailgate, mudguards over the rear wheels, fuel tank
  M.box(-3.37, .25, -1.13, 1.13, .98, 1.10, K.wood); for (const x of [-3.1, -2.3, -1.5, -.7, .05]) M.box(x - .04, x + .04, -1.0, 1.0, .74, .98, K.dark);   // floor + cross members
  for (const sy of [-1, 1]) { M.box(-3.37, .25, sy > 0 ? 1.10 : -1.13, sy > 0 ? 1.13 : -1.10, 1.10, 1.55, wood);
    for (const z of [1.25, 1.40]) M.box(-3.37, .25, sy > 0 ? 1.13 : -1.14, sy > 0 ? 1.14 : -1.13, z, z + .015, K.dark);
    for (const x of [-3.0, -2.1, -1.2, -.3]) M.box(x - .03, x + .03, sy > 0 ? 1.13 : -1.16, sy > 0 ? 1.16 : -1.13, .98, 1.52, K.dark);
    v121Fender(M, -1.91, sy * .68, .46, .58, .60, .18, Math.PI * .82, K.hull); }
  M.box(.20, .25, -1.13, 1.13, 1.10, 1.58, wood); M.box(-3.40, -3.36, -1.13, 1.13, 1.10, 1.55, wood);
  for (const sy of [-1, 1]) { M.box(-3.42, -3.38, sy * .70 - .05, sy * .70 + .05, .80, .95, K.lamp); }                   // tail lights
  M.box(-.45, .15, -1.00, -.55, .82, 1.00, K.dark);                                                                  // fuel tank (right)
  M.box(-1.20, -.60, .55, 1.00, .80, .98, K.dark);                                                                   // tool box (left)
  // --- tarp over the bows (rounded top edges), rope line, rear flap
  v124ExtX(M, [[-1.13, 1.55], [1.13, 1.55], [1.13, 2.42], [1.06, 2.56], [.92, 2.62], [-.92, 2.62], [-1.06, 2.56], [-1.13, 2.42]], -3.37, .25, tarp);
  for (const x of [-3.0, -2.1, -1.2, -.3]) for (const sy of [-1, 1]) M.box(x - .02, x + .02, sy > 0 ? 1.13 : -1.145, sy > 0 ? 1.145 : -1.13, 1.55, 2.40, K.dark);   // bow ribs under the canvas
  for (const sy of [-1, 1]) M.box(-3.37, .25, sy > 0 ? 1.13 : -1.142, sy > 0 ? 1.142 : -1.13, 1.57, 1.585, K.dark);   // tie-down rope line
  // --- red crosses (ambulance)
  if (amb) { const nT = M.M.length;
    for (const sy of [-1, 1]) v112RedCross(M, nT, [-1.56, sy * 4, 2.08], [0, -sy, 0], .40, [0, 0, 1]);           // v125: one on each tarp side
    v112RedCross(M, nT, [-1.56, 0, 5], [0, 0, -1], .50, [1, 0, 0]); }                                            //        and one on the top
  return M;
}


function buildSdKfz2(paint) {
  const P = paint, M = new Mesh(), K = v112Mats(M, P), L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  // --- running gear
  const out = []; v5Arc(out, [.95, .38], .34, Math.PI / 2, -2.2, 12); out.push([.55, .02], [-.62, .02]); v5Arc(out, [-.78, .33], .33, -1.25, -Math.PI * 1.5, 10); out.push([-.40, .68], [.62, .71]);
  for (const sy of [-1, 1]) {
    v5Track(M, out, sy > 0 ? .30 : -.48, sy > 0 ? .48 : -.30, .04, .07, K.trk, K.trkR);
    v124Sprocket(M, K, .95, sy * .39, .38, .32, .12, sy, 12);
    [.42, .14, -.14, -.42].forEach((x, i) => v118Spoked(M, K, x, sy * (i % 2 ? .34 : .44), .31, .24, .055, sy, 8, .035));
    v118Spoked(M, K, -.78, sy * .39, .33, .29, .08, sy, 8, .04);                                                     // idler
    M.box(-1.15, .97, sy > 0 ? .28 : -.50, sy > 0 ? .50 : -.28, .76, .80, K.hull);                                    // track cover (top)
    M.box(-1.15, .97, sy > 0 ? .48 : -.50, sy > 0 ? .50 : -.48, .62, .80, K.hull);                                    // outer skirt
    M.hex8([[.97, sy * .28, .80], [1.18, sy * .28, .62], [1.18, sy * .50, .62], [.97, sy * .50, .80], [.97, sy * .28, .76], [1.15, sy * .28, .60], [1.15, sy * .50, .60], [.97, sy * .50, .76]], K.hull);   // front slope
    L('z', [.77, sy * .40, .80], [[0, 0], [0, .045], [.03, .045], [.03, 0]], 12, K.dark);                              // filler cap
  }
  // --- hull tub, engine cover + saddle, rear bench, stowage box, rear plate, tow bracket
  extrudeXZ(M, [[1.12, .78], [1.04, .40], [.80, .22], [-1.05, .22], [-1.16, .36], [-1.16, .80]], -.29, .29, K.hull);
  extrudeXZ(M, [[1.12, .78], [1.06, .92], [.90, .96], [.30, .96], [.30, .78]], -.24, .24, K.hull);                 // engine cover
  for (let k = 0; k < 5; k++) M.box(.52 - k * .05, .54 - k * .05, -.18, .18, .955, .968, K.grille);                  // cover louvres
  M.hex8([[.58, -.08, .96], [.28, -.14, .96], [.28, .14, .96], [.58, .08, .96], [.58, -.07, 1.0], [.28, -.13, 1.02], [.28, .13, 1.02], [.58, .07, 1.0]], K.seat);   // saddle
  M.box(.18, .26, -.44, .44, .80, 1.10, K.seat); M.box(.26, .29, -.44, .44, .80, 1.12, K.hull);                    // rear bench backrest (faces aft)
  M.box(-.48, .18, -.44, .44, .80, .90, K.seat);                                                                    // bench cushion
  M.box(-1.14, -.48, -.46, .46, .80, .88, K.hull); M.box(-1.10, -.52, -.42, .42, .88, .90, K.dark);                 // rear stowage box + lid
  for (const sy of [-1, 1]) { v5Poly(M, [[.24, sy * .47, .80], [.20, sy * .47, 1.12], [-.24, sy * .47, 1.14], [-.40, sy * .47, .90]], .014, K.dark, 5);   // side grab rails
    v5Poly(M, [[-1.10, sy * .44, .88], [-1.08, sy * .44, 1.02], [-.95, sy * .44, 1.04]], .012, K.dark, 5); }
  M.box(-1.19, -1.15, -.30, .30, .30, .80, K.hull); M.box(-1.30, -1.18, -.05, .05, .38, .46, K.dark);                // rear plate + tow bracket
  L('x', [-1.30, 0, .42], [[0, .03], [0, .05], [-.04, .05], [-.04, .03]], 12, K.dark);
  // --- front fork, wheel, mudguard, lamp, bars
  v118Spoked(M, K, 1.44, 0, .36, .36, .10, 1, 12, .07);
  v121Fender(M, 1.44, 0, .36, .42, .14, .30, Math.PI * .92, K.hull);
  for (const sy of [-1, 1]) { v5Rod(M, [1.44, sy * .075, .36], [1.24, sy * .075, .94], .02, K.dark, 6); v5Rod(M, [1.40, sy * .075, .40], [1.12, sy * .06, .80], .015, K.dark, 5); }   // girder fork + link
  v5Rod(M, [1.24, 0, .92], [1.19, 0, 1.04], .035, K.dark, 8);                                                         // steering head
  M.box(1.14, 1.26, -.10, .10, .90, .96, K.dark);                                                                    // fork crown
  L('x', [1.30, 0, .96], [[0, 0], [0, .075], [.06, .075], [.10, .06], [.10, 0]], 14, K.dark); L('x', [1.40, 0, .96], [[0, 0], [0, .06], [.006, .06], [.006, 0]], 14, K.glass);   // headlamp
  v5Poly(M, [[.84, -.32, 1.14], [1.05, -.20, 1.10], [1.19, 0, 1.05], [1.05, .20, 1.10], [.84, .32, 1.14]], .014, K.dark, 6);   // handlebar
  for (const sy of [-1, 1]) v5Rod(M, [.84, sy * .32, 1.14], [.78, sy * .34, 1.15], .022, K.black, 6);                // grips
  return M;
}

function buildPanzer3L(paint, flame = false) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 }), black = M.mat([22, 24, 26], { shadow: false, noise: 0 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = .98, FZ = 1.29, DZ = 1.60;

  // ---- hull: vertical nose plate, glacis, superstructure (front plate, roof), engine deck, sloped rear ----
  extrudeXZ(M, [[2.62, .98], [2.62, 1.20], [1.73, 1.31], [1.69, 1.635], [-.45, 1.635], [-.48, DZ], [-2.55, DZ], [-2.60, 1.30], [-2.60, .78], [-2.30, .45], [2.25, .45]], -HW, HW, hull);
  M.box(2.55, 2.66, -HW, HW, .98, 1.21, hull);                                           // bolted additional nose plate
  for (let k = 0; k < 7; k++) for (const zz of [1.02, 1.17]) L('x', [2.66, -.82 + k * .27, zz], [[0, 0], [0, .016], [.012, .016], [.012, 0]], 6, dark);
  const gz = x => 1.20 + (2.62 - x) / .99 * .13;
  const onG = (x0, x1, y0, y1, th, m) => M.hex8([[x0, y0, gz(x0) - .004], [x1, y0, gz(x1) - .004], [x1, y1, gz(x1) - .004], [x0, y1, gz(x0) - .004], [x0, y0, gz(x0) + th], [x1, y0, gz(x1) + th], [x1, y1, gz(x1) + th], [x0, y1, gz(x0) + th]], m);
  for (const [ya, yb] of [[-.85, -.51], [.14, .79]]) { onG(2.24, 1.85, ya, yb, .03, hull); onG(2.20, 1.89, ya + .03, yb - .03, .04, dark); onG(2.08, 2.00, (ya + yb) / 2 - .05, (ya + yb) / 2 + .05, .055, hull); }
  for (const yy of [-.70, .70]) { M.box(2.62, 2.72, yy - .06, yy + .06, .80, .96, dark); L('y', [2.70, yy - .07, .88], [[0, 0], [0, .045], [.14, .045], [.14, 0]], 10, dark); }
  // fenders (front ends turned down), stowage
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? HW : -1.46, yb = sy > 0 ? 1.46 : -HW;
    M.box(-2.62, 2.50, ya, yb, FZ - .025, FZ, hull);
    M.hex8([[2.50, ya, FZ], [2.66, ya, 1.18], [2.66, ya, 1.15], [2.50, ya, FZ - .03], [2.50, yb, FZ], [2.66, yb, 1.18], [2.66, yb, 1.15], [2.50, yb, FZ - .03]], hull);
    M.hex8([[-2.62, ya, FZ], [-2.72, ya, 1.20], [-2.72, ya, 1.17], [-2.62, ya, FZ - .03], [-2.62, yb, FZ], [-2.72, yb, 1.20], [-2.72, yb, 1.17], [-2.62, yb, FZ - .03]], hull);
    if (sy > 0) { L('x', [2.02, 1.28, FZ + .14], [[0, 0], [0, .07], [.04, .08], [.12, .08], [.13, .065], [.13, 0]], 14, dark); L('x', [2.15, 1.28, FZ + .14], [[0, 0], [0, .072], [.006, .07], [.006, 0]], 14, glass); M.box(2.04, 2.10, 1.26, 1.30, FZ, FZ + .08, dark); }   // headlight (left)
    L('x', [.60, sy * 1.33, FZ + .068], [[0, 0], [0, .07], [1.0, .07], [1.0, 0]], 12, wood);                              // jack block / tool rolls
    M.box(-2.50, -1.70, sy > 0 ? 1.19 : -1.45, sy > 0 ? 1.45 : -1.19, FZ, FZ + .16, hull);                              // rear fender boxes
  }
  // ---- v126 Pz.Kpfw. III superstructure (Ausf. G drawing, 286 px/m): front plate X 1.73 → 1.69 (Z 1.31 … 1.635), roof 1.635 back to the engine deck ----
  const FPx = z => 1.73 - (z - 1.31) / .325 * .04, RZ = 1.635;
  M.box(1.62, 1.72, -HW, HW, RZ - .03, RZ, hull);                                                                                // rounded roof-front edge
  // driver's visor (Fahrersehklappe 50, left) + KFF periscope ports above; MG 34 in the ball mount (Kugelblende 50, right)
  M.box(FPx(1.42), FPx(1.42) + .06, .26, .66, 1.40, 1.56, hull); M.box(FPx(1.42) + .055, FPx(1.42) + .065, .33, .59, 1.465, 1.495, black);
  for (const yy of [.37, .55]) L('x', [FPx(1.59), yy, 1.595], [[0, 0], [0, .022], [.02, .022], [.02, 0]], 10, black);
  L('x', [FPx(1.47), -.45, 1.47], [[0, 0], [0, .15], [.05, .145], [.10, .12], [.12, .075], [.12, 0]], 18, hull);
  L('x', [FPx(1.47) + .11, -.45, 1.47], [[0, 0], [0, .03], [.05, .03], [.05, .02], [.42, .015], [.42, 0]], 10, gun);
  // Ausf. L: 20 mm spaced plate (Vorpanzer) .13 ahead of the front plate on four brackets, open round the ball mount, visor slot cut through
  { const VX = 1.86;
    M.box(VX, VX + .025, -.28, HW - .04, 1.32, 1.625, hull); M.box(VX, VX + .025, -HW + .04, -.63, 1.32, 1.625, hull);
    M.box(VX, VX + .025, -.63, -.28, 1.60, 1.625, hull); M.box(VX, VX + .025, -.63, -.28, 1.32, 1.335, hull);
    M.box(VX + .022, VX + .028, .33, .59, 1.465, 1.495, black);
    for (const yy of [-.85, -.10, .40, .85]) for (const zz of [1.36, 1.58]) M.box(FPx(zz), VX, yy - .025, yy + .025, zz - .02, zz + .02, dark);
    for (let k = 0; k < 7; k++) for (const zz of [1.37, 1.57]) L('x', [VX + .025, -.85 + k * .28 + (k > 1 && k < 4 ? .02 : 0), zz], [[0, 0], [0, .014], [.01, .014], [.01, 0]], 6, dark); }
  // spare track links across the nose plate (render)
  for (let k = 0; k < 4; k++) { const y0 = -.86 + k * .435; M.box(2.665, 2.69, y0, y0 + .40, 1.03, 1.15, trk); M.box(2.69, 2.71, y0 + .17, y0 + .23, 1.05, 1.13, trkR);
    for (const yy of [y0 + .04, y0 + .36]) L('y', [2.69, yy - .015, 1.09], [[0, 0], [0, .018], [.03, .018], [.03, 0]], 6, dark); }
  // side vision ports (front of the superstructure sides), escape hatches between the running gear, side roof edge
  for (const sy of [-1, 1]) {
    M.box(1.20, 1.46, sy > 0 ? HW : -HW - .035, sy > 0 ? HW + .035 : -HW, 1.40, 1.58, hull); M.box(1.25, 1.41, sy > 0 ? HW + .03 : -HW - .04, sy > 0 ? HW + .04 : -HW - .03, 1.475, 1.50, black);
    M.box(.15, .72, sy > 0 ? HW : -HW - .02, sy > 0 ? HW + .02 : -HW, .56, .80, hull); for (const x of [.25, .62]) M.box(x - .04, x + .04, sy > 0 ? HW + .015 : -HW - .03, sy > 0 ? HW + .03 : -HW - .015, .74, .78, dark);
    L('x', [-.40, sy * (HW + .01), RZ - .03], [[0, 0], [0, .012], [2.02, .012], [2.02, 0]], 6, dark);
  }
  // roof: turret ring, ventilator, driver's / radio operator's roof hatches were on the glacis (kept above)
  L('z', [.30, 0, RZ], [[0, 0], [0, .86], [.06, .86], [.06, 0]], 40, dark);
  L('z', [1.10, -.55, RZ], [[0, 0], [0, .09], [.04, .085], [.05, .05], [.05, 0]], 14, dark);
  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- turret (G drawing: front plate X 1.29, sides out to ±.88, rear plate −.58, base Z 1.70, roof 2.15; front view: roof edge ±.71) ----
  const TB0 = 1.695, TT = 2.15;
  v5LoftZ(M, v5Mir([[1.29, .63], [1.17, .80], [.40, .88], [-.25, .86], [-.58, .68]]), v5Mir([[1.25, .58], [1.13, .69], [.40, .72], [-.25, .70], [-.53, .56]]), TB0, TT, hull);
  M.prismXY(v5Mir([[1.27, .60], [1.16, .76], [.40, .84], [-.25, .82], [-.56, .65]]), TB0 - .02, TB0 + .02, dark);
  // turret side: two-piece side doors (visor in the front leaf), vision port ahead of them — on the leaning side faces
  for (const sy of [-1, 1]) {
    const SD = (x, z, o = 0) => { const t = (z - TB0) / (TT - TB0), yb = x > .40 ? .80 + (.88 - .80) * (1.17 - x) / .77 : .88 - (.88 - .86) * (.40 - x) / .65, yt = x > .40 ? .69 + (.72 - .69) * (1.13 - x) / .73 : .72 - (.72 - .70) * (.40 - x) / .65;
      return [x, sy * (yb + (yt - yb) * t + o), z]; };
    for (const [x0, x1] of [[.30, .06], [.04, -.22]]) { v5FacePlate(M, [SD(x0, 1.76), SD(x1, 1.76), SD(x1, 2.08), SD(x0, 2.08)], .016, [.3, 0, 1.9], hull);
      for (const z of [1.82, 2.02]) v5FacePlate(M, [SD(x0 - .005, z - .02, .016), SD(x0 - .04, z - .02, .016), SD(x0 - .04, z + .02, .016), SD(x0 - .005, z + .02, .016)], .012, [.3, 0, 1.9], dark); }
    v5FacePlate(M, [SD(.24, 1.93, .02), SD(.11, 1.93, .02), SD(.11, 1.95, .02), SD(.24, 1.95, .02)], .01, [.3, 0, 1.9], black);
    v5FacePlate(M, [SD(.70, 1.86), SD(.46, 1.86), SD(.46, 2.02), SD(.70, 2.02)], .02, [.3, 0, 1.9], hull);
    v5FacePlate(M, [SD(.66, 1.935, .02), SD(.50, 1.935, .02), SD(.50, 1.955, .02), SD(.66, 1.955, .02)], .01, [.3, 0, 1.9], black);
  }
  // turret front: vision ports either side of the mantlet; external mantlet (Außenblende); Ausf. L spaced plate on the mantlet; 5 cm KwK 39 L/60, coaxial MG 34 (right)
  for (const sy of [-1, 1]) { M.box(1.27, 1.31, sy * .47 - .07, sy * .47 + .07, 1.88, 2.02, hull); M.box(1.305, 1.315, sy * .47 - .05, sy * .47 + .05, 1.945, 1.96, black); }
  const GZ = 1.90;
  M.hex8([[1.27, -.25, 1.75], [1.27, .25, 1.75], [1.27, .25, 2.05], [1.27, -.25, 2.05], [1.54, -.21, 1.78], [1.54, .21, 1.78], [1.54, .21, 2.02], [1.54, -.21, 2.02]], hull);
  M.box(1.54, 1.57, -.20, .20, 1.79, 2.01, hull);
  M.hex8([[1.635, -.31, 1.73], [1.635, .31, 1.73], [1.635, .31, 2.07], [1.635, -.31, 2.07], [1.665, -.29, 1.75], [1.665, .29, 1.75], [1.665, .29, 2.05], [1.665, -.29, 2.05]], hull);
  for (const [yy, zz] of [[-.24, 1.78], [.24, 1.78], [-.24, 2.02], [.24, 2.02]]) M.box(1.56, 1.64, yy - .02, yy + .02, zz - .02, zz + .02, dark);
  for (const [yy, zz] of [[-.24, 1.78], [.24, 1.78], [-.24, 2.02], [.24, 2.02], [0, 2.045], [0, 1.755]]) L('x', [1.665, yy, zz], [[0, 0], [0, .013], [.008, .013], [.008, 0]], 6, dark);
  M.box(1.664, 1.668, .12, .20, 1.93, 1.95, black);                                                                             // sight aperture (left)
  L('x', [1.57, -.17, GZ], [[0, 0], [0, .028], [.14, .028], [.14, .014], [.18, .014], [.18, 0]], 10, gun);                       // coaxial MG 34 (right)
  if (flame) {                                                                                                  // Flammpanzer III: the 1.5 m flame projector tube in a thick sleeve, to X 3.07
    L('x', [1.57, 0, GZ], [[0, 0], [0, .092], [.10, .09], [.10, .078], [1.38, .066], [1.38, .074], [1.50, .074], [1.50, 0]], 18, gun);
    v120Bore(M, { black }, 3.07, 0, GZ, .03);
  } else {
    L('x', [1.57, 0, GZ], [[0, 0], [0, .092], [.10, .09], [.10, .082], [.45, .074], [.47, .052], [2.03, .044], [2.03, .047], [2.08, .047], [2.08, 0]], 18, gun);   // sleeve + L/60 tube to X 3.65
    v120Bore(M, { black }, 3.65, 0, GZ, .05);
  }
  // roof: cupola (rear centre) with five armoured visors and the two-piece hatch, signal port, ventilator, loader's / gunner's roof ports, lifting hooks
  { const cx = -.23;
    L('z', [cx, 0, TT], [[0, 0], [0, .33], [.03, .33], [.03, .30], [.19, .30], [.19, .32], [.21, .32], [.21, 0]], 30, hull);
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI / 4; M.rectZ(cx + .31 * Math.cos(a), .31 * Math.sin(a), a, .05, .11, TT + .06, TT + .15, dark); M.rectZ(cx + .315 * Math.cos(a), .315 * Math.sin(a), a, .045, .07, TT + .09, TT + .12, black); }
    for (const sy of [-1, 1]) v5Slab(M, [[cx - .26, 0, TT + .21], [cx + .26, 0, TT + .21], [cx + .22, sy * .14, TT + .21], [cx, sy * .26, TT + .21], [cx - .22, sy * .14, TT + .21]], [0, 0, .03], dark);
    for (const sy of [-1, 1]) M.box(cx - .02, cx + .02, sy * .02 - .01, sy * .02 + .01, TT + .24, TT + .29, dark); }
  L('z', [.62, .36, TT], [[0, 0], [0, .07], [.06, .06], [.08, .03], [.08, 0]], 12, dark);
  L('z', [.62, -.36, TT], [[0, 0], [0, .09], [.03, .09], [.035, .05], [.035, 0]], 14, dark);
  for (const sy of [-1, 1]) { L('z', [.17, sy * .40, TT], [[0, 0], [0, .07], [.025, .06], [.035, 0]], 10, dark); M.box(1.0, 1.08, sy * .52 - .02, sy * .52 + .02, TT, TT + .05, dark); }
  // turret stowage bin (Rommelkiste) on the rear plate: rounded rear, bottom chamfered, lid hinges
  { const BIN = v5Mir([[-.52, .49], [-1.05, .49], [-1.19, .42], [-1.26, .26], [-1.27, .10]]), BIN2 = v5Mir([[-.52, .47], [-1.02, .47], [-1.13, .40], [-1.18, .25], [-1.19, .10]]);
    v5LoftZ(M, BIN2, BIN, 1.79, 1.88, hull, false); v5LoftZ(M, BIN, BIN, 1.88, 2.13, hull);
    for (const yy of [-.25, .25]) M.box(-.62, -.56, yy - .05, yy + .05, 2.13, 2.15, dark);
    M.box(-1.27, -1.25, -.10, .10, 1.95, 2.03, dark); }
  M.grp = 0;
  // ---- engine deck: two big hatches, side air louvres, rear hatches, spare road wheels lying flat, rear plate & muffler ----
  for (const [ya, yb] of [[-.85, -.12], [.10, .81]]) { M.box(-1.61, -.88, ya, yb, DZ, DZ + .025, hull); M.box(-1.58, -.91, ya + .03, yb - .03, DZ + .025, DZ + .035, dark); for (const xx of [-1.0, -1.49]) M.box(xx - .03, xx + .03, ya + .05, ya + .11, DZ + .035, DZ + .06, dark); }
  for (const sy of [-1, 1]) { M.box(-1.62, -.72, sy > 0 ? .84 : -1.0, sy > 0 ? 1.0 : -.84, DZ, DZ + .03, dark); M.box(-1.60, -.74, sy > 0 ? .86 : -.98, sy > 0 ? .98 : -.86, DZ + .03, DZ + .04, grille); }
  M.box(-2.10, -1.70, -.30, .30, DZ, DZ + .03, hull);
  M.box(-2.64, -2.58, -.90, .90, .80, 1.25, dark);
  L('y', [-2.70, -.75, 1.05], [[0, 0], [0, .11], [.05, .12], [1.45, .12], [1.50, .11], [1.50, 0]], 18, dark);
  for (const yy of [-.55, .55]) L('x', [-2.72, yy, 1.12], [[0, 0], [0, .04], [-.14, .04], [-.14, 0]], 8, dark);
  for (const yy of [-.75, .75]) { M.box(-2.62, -2.46, yy - .05, yy + .05, .62, .72, dark); }        // rear tow brackets, on the sloped lower plate
  L('x', [-2.49, 0, .66], [[0, 0], [0, .09], [-.19, .09], [-.19, 0]], 12, dark);
  // ---- running gear ----
  const S1 = [2.25, .77], R1 = .40, S2 = [-2.00, .77], R2 = .34, WX = [1.44, .92, .29, -.25, -.77, -1.37], WZ = .33, WR = .25;
  const out = [];
  v5Arc(out, S1, R1 + .02, Math.PI / 2, -1.9, 14);
  out.push([1.40, 0], [-1.40, 0]);
  v5Arc(out, S2, R2 + .04, -2.0, -Math.PI * 1.5, 12);
  out.push([-1.0, 1.10], [1.30, 1.11]);
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? 1.03 : -1.43, yb = sy > 0 ? 1.43 : -1.03, yc = sy * 1.23, f = sy;
    v5Track(M, out, ya, yb, .07, .12, trk, trkR);
    for (const x of WX) {
      L('y', [x, yc, WZ], [[-.15 * f, 0], [-.15 * f, WR * .80, wheel], [-.15 * f, WR * .84, tyre], [-.10 * f, WR, tyre], [-.03 * f, WR, tyre], [-.02 * f, WR * .84, tyre], [.02 * f, WR * .84, tyre], [.03 * f, WR, tyre], [.10 * f, WR, tyre], [.15 * f, WR * .84, tyre], [.15 * f, WR * .80, wheel], [.12 * f, WR * .6, wheel], [.12 * f, 0, wheel]], 24, tyre);
      L('y', [x, yc + .12 * f, WZ], [[0, 0], [0, .08], [.03 * f, .06], [.05 * f, .03], [.05 * f, 0]], 12, dark);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; L('y', [x + .14 * Math.cos(a), yc + .12 * f, WZ + .14 * Math.sin(a)], [[0, 0], [0, .014], [.012 * f, .014], [.012 * f, 0]], 5, dark); }
      extrudeXZ(M, [[x - .05, WZ + .05], [x + .04, WZ - .02], [x + .30, .52], [x + .22, .60]], sy > 0 ? HW - .01 : -HW - .08, sy > 0 ? HW + .08 : -HW + .01, dark);   // swing arm
    }
    for (const x of [1.31, .06, -.96]) { L('y', [x, sy * HW, .97], [[0, 0], [0, .04], [sy * .12, .04], [sy * .12, 0]], 8, dark); L('y', [x, yc, .97], [[-.10 * f, 0], [-.10 * f, .13, tyre], [.10 * f, .13, tyre], [.10 * f, 0]], 18, tyre); L('y', [x, yc + .10 * f, .97], [[0, 0], [0, .05], [.02 * f, .05], [.02 * f, 0]], 10, dark); }
    for (const x of [1.70, -1.80]) M.box(x - .06, x + .06, sy > 0 ? HW - .01 : -HW - .08, sy > 0 ? HW + .08 : -HW + .01, .55, .80, dark);   // shock absorbers / bump stops
    // sprocket (two toothed rims + spoked hub)
    L('y', [S1[0], yc, S1[1]], [[-.12 * f, 0], [-.12 * f, .33, wheel], [-.08 * f, .33, wheel], [-.08 * f, .26, dark], [.08 * f, .26, dark], [.08 * f, .33, wheel], [.12 * f, .33, wheel], [.12 * f, .13, wheel], [.14 * f, .12, wheel], [.14 * f, 0, wheel]], 26, wheel);
    for (let k = 0; k < 21; k++) pnRadial(M, S1[0], S1[1], k * 2 * Math.PI / 21, .32, .41, .07, .04, yc - .11, yc + .11, wheel);
    for (let k = 0; k < 6; k++) pnRadial(M, S1[0], S1[1], k * Math.PI / 3 + .3, .12, .27, .07, .05, yc + .09 * f - .012, yc + .09 * f + .012, dark);
    L('y', [S1[0], yc + .14 * f, S1[1]], [[0, 0], [0, .09], [.03 * f, .07], [.03 * f, 0]], 12, dark);
    // idler: spoked wheel
    L('y', [S2[0], yc, S2[1]], [[-.10 * f, 0], [-.10 * f, .34, wheel], [.10 * f, .34, wheel], [.10 * f, .28, wheel], [.05 * f, .26, dark], [.05 * f, .09, dark], [.11 * f, .09, wheel], [.11 * f, 0, wheel]], 26, wheel);
    for (let k = 0; k < 10; k++) pnRadial(M, S2[0], S2[1], k * Math.PI / 5 + .1, .08, .27, .04, .03, yc + .05 * f - .01, yc + .05 * f + .01, dark);
    L('y', [S2[0], yc + .11 * f, S2[1]], [[0, 0], [0, .07], [.03 * f, .05], [.03 * f, 0]], 12, dark);
    extrudeXZ(M, [[-2.20, .98], [-2.40, .80], [-2.15, .62], [-1.95, .80]], sy > 0 ? HW - .01 : -HW - .07, sy > 0 ? HW + .07 : -HW + .01, dark);
    extrudeXZ(M, [[2.55, 1.05], [2.62, .80], [2.25, .62], [2.05, .90]], sy > 0 ? HW - .01 : -HW - .07, sy > 0 ? HW + .07 : -HW + .01, dark);
  }
  return M;
}



function buildSdKfz231(paint, radio = false) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 }), grille = M.mat([34, 36, 38], { shadow: false, noise: .5 }), glass = M.mat([200, 205, 190], { spec: .9, shadow: false, noise: 0 });
  const black = M.mat([22, 24, 26], { shadow: false, noise: 0 }), wood = M.mat([112, 84, 56], { spec: .03, noise: 1.3 }), red = M.mat([120, 40, 34], { shadow: false });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);

  // ---- armoured hull: hexagonal stations [zb, bb, zw, w, zr, r] ----
  const T = [
    [2.92, [1.00, .44, 1.05, .46, 1.07, .44]],
    [2.80, [.85, .48, 1.08, .55, 1.17, .45]],
    [2.63, [.76, .50, 1.13, .68, 1.36, .45]],
    [2.58, [.73, .50, 1.15, .69, 1.39, .45]],
    [1.90, [.70, .50, 1.30, .81, 1.61, .53]],
    [1.76, [.70, .50, 1.33, .84, 1.83, .435]],
    [.75, [.70, .50, 1.58, 1.02, 1.83, .80]],
    [-.42, [.70, .50, 1.43, .91, 1.83, .59]],
    [-.52, [.70, .50, 1.42, .90, 1.65, .70]],
    [-2.53, [.70, .50, 1.16, .72, 1.40, .53]],
    [-2.68, [.78, .50, 1.14, .70, 1.38, .52]],
    [-2.86, [.85, .48, .87, .50, .90, .48]]];
  v5Loft(M, T.map(([x, p]) => [x, v5Hex(...p)]), hull);
  M.box(-2.50, 2.50, -.46, .46, .30, .72, dark);                                       // belly / chassis frame between the wheels
  for (const sy of [-1, 1]) for (let s = 2; s + 2 < T.length; s++) {                   // waist seam strip
    const a = T[s], b = T[s + 1];
    M.hex8([[a[0], sy * (a[1][3] - .006), a[1][2] - .012], [b[0], sy * (b[1][3] - .006), b[1][2] - .012], [b[0], sy * (b[1][3] + .014), b[1][2] - .012], [a[0], sy * (a[1][3] + .014), a[1][2] - .012],
            [a[0], sy * (a[1][3] - .006), a[1][2] + .012], [b[0], sy * (b[1][3] - .006), b[1][2] + .012], [b[0], sy * (b[1][3] + .014), b[1][2] + .012], [a[0], sy * (a[1][3] + .014), a[1][2] + .012]], dark);
  }
  // ---- front: driver's hatch on the glacis deck, visor in the front plate, headlights on stalks, front tow hooks ----
  const gz = x => 1.39 + (2.58 - x) / .68 * .22;                                       // front deck height
  const onD = (x0, x1, y0, y1, th, m) => M.hex8([[x0, y0, gz(x0) - .004], [x1, y0, gz(x1) - .004], [x1, y1, gz(x1) - .004], [x0, y1, gz(x0) - .004], [x0, y0, gz(x0) + th], [x1, y0, gz(x1) + th], [x1, y1, gz(x1) + th], [x0, y1, gz(x0) + th]], m);
  onD(2.46, 1.94, -.38, .38, .03, hull); onD(2.42, 1.98, -.34, .34, .045, dark); onD(2.30, 2.10, -.05, .05, .06, hull);
  for (const yy of [-.24, .24]) onD(2.22, 2.12, yy - .03, yy + .03, .07, dark);
  const fpx = z => 1.90 - (z - 1.61) / .22 * .14;
  for (const yc of [-.18, .18]) M.hex8([[fpx(1.66) + .002, yc - .12, 1.66], [fpx(1.66) + .002, yc + .12, 1.66], [fpx(1.76) + .002, yc + .12, 1.76], [fpx(1.76) + .002, yc - .12, 1.76],
                                         [fpx(1.66) + .04, yc - .12, 1.66], [fpx(1.66) + .04, yc + .12, 1.66], [fpx(1.76) + .04, yc + .12, 1.76], [fpx(1.76) + .04, yc - .12, 1.76]], dark);
  for (const yc of [-.18, .18]) M.hex8([[fpx(1.70) + .03, yc - .09, 1.70], [fpx(1.70) + .03, yc + .09, 1.70], [fpx(1.72) + .03, yc + .09, 1.72], [fpx(1.72) + .03, yc - .09, 1.72],
                                         [fpx(1.70) + .05, yc - .09, 1.70], [fpx(1.70) + .05, yc + .09, 1.70], [fpx(1.72) + .05, yc + .09, 1.72], [fpx(1.72) + .05, yc - .09, 1.72]], black);
  for (const sy of [-1, 1]) {
    L('z', [2.56, sy * .55, gz(2.56)], [[0, 0], [0, .02], [.13, .02], [.13, 0]], 8, dark);
    L('x', [2.53, sy * .55, gz(2.56) + .17], [[0, 0], [0, .05], [.03, .065], [.10, .065], [.12, .05], [.12, 0]], 14, dark);
    L('x', [2.65, sy * .55, gz(2.56) + .17], [[0, 0], [0, .055], [.006, .052], [.006, 0]], 14, glass);
    L('y', [2.94, sy * .30 - .04, .98], [[0, 0], [0, .035], [.08, .035], [.08, 0]], 10, dark);   // tow eyes on the nose ridge
  }
  M.hex8([[2.93, -.40, .99], [2.93, .40, .99], [2.93, .40, 1.035], [2.93, -.40, 1.035], [2.96, -.40, .99], [2.96, .40, .99], [2.96, .40, 1.035], [2.96, -.40, 1.035]], dark);   // nose ridge strip
  // ---- hull-side vision flaps (front & rear crew), grab-rail loop, side stowage box with lid ----
  const hp = (face, x, z, sy) => v5HullPt(T, face, x, z, sy);
  for (const sy of [-1, 1]) {
    for (const [xa, xb] of [[1.72, 1.40], [-.10, -.42]]) { v5HullPlate(M, T, 'up', xa, xb, 1.62, 1.76, .03, sy, dark); v5HullPlate(M, T, 'up', xa - .04, xb + .04, 1.68, 1.70, .045, sy, black); }
    for (const xx of [1.69, 1.43, -.13, -.39]) v5HullPlate(M, T, 'up', xx + .015, xx - .015, 1.75, 1.79, .05, sy, dark);
    const rp = [[1.13, 1.40], [1.00, 1.86], [.83, 1.86], [.27, 1.47]].map(([x, z]) => { const p = hp(z > T[0][1][2] && x < 1.76 ? 'up' : 'up', x, z, sy); return [p[0], p[1] + sy * .03, p[2]]; });
    v5Poly(M, rp, .016, dark);
    v5HullPlate(M, T, 'lo', .38, -.42, .95, 1.38, .05, sy, hull); v5HullPlate(M, T, 'lo', .34, -.38, .99, 1.34, .06, sy, dark);   // lower side door
    for (const [xx, zz] of [[.30, 1.30], [-.34, 1.30], [.30, 1.03], [-.34, 1.03]]) v5HullPlate(M, T, 'lo', xx + .02, xx - .02, zz - .02, zz + .02, .075, sy, dark);
    v5HullPlate(M, T, 'up', -.48, -1.10, 1.30, 1.36, .07, sy, hull);                  // long tool box on the rear upper side
    v5HullPlate(M, T, 'lo', 1.45, 1.10, 1.25, 1.36, .07, sy, wood);                   // pick / shovel handles
  }
  // ---- fenders: flat top at Z 1.13 (±.70…±.97), skirt sloping out to ±1.09 at Z .81 with trapezoid wheel arches ----
  const FZ = 1.13, sk = z => .97 + (FZ - z) / (FZ - .81) * .12;
  const skirtPieces = [[[2.74, .81], [2.49, .81], [2.29, .97], [2.29, FZ], [2.40, FZ]], [[2.29, .97], [1.81, .97], [1.81, FZ], [2.29, FZ]],
    [[1.81, .97], [1.63, .81], [1.13, .81], [.94, .97], [.94, FZ], [1.81, FZ]], [[.94, .97], [.46, .97], [.46, FZ], [.94, FZ]], [[.46, FZ], [.46, .97], [.27, .81], [.05, .81], [.40, FZ]]];
  for (const sy of [-1, 1]) for (const sx of [1, -1]) {
    for (const pc of skirtPieces) v5Slab(M, pc.map(([x, z]) => [sx * x, sy * sk(z), z]), [0, -sy * .02, 0], hull);
    M.box(sx > 0 ? .40 : -2.40, sx > 0 ? 2.40 : -.40, sy > 0 ? .70 : -.97, sy > 0 ? .97 : -.70, FZ - .025, FZ, hull);
    for (const [xa, xb] of [[2.40, 2.74], [.40, .05]]) { const a = sx * xa, b = sx * xb;
      M.hex8([[a, sy * .70, FZ], [b, sy * .70, .81], [b, sy * sk(.81), .81], [a, sy * .97, FZ], [a, sy * .70, FZ - .025], [b, sy * .70, .785], [b, sy * sk(.81), .785], [a, sy * .97, FZ - .025]], hull); }
    // fender stowage bins (lids hinged outboard)
    const bx = sx > 0 ? [1.62, 1.22] : [-1.10, -1.45];
    M.box(Math.min(...bx), Math.max(...bx), sy > 0 ? .72 : -.95, sy > 0 ? .95 : -.72, FZ, FZ + .22, hull);
    M.box(Math.min(...bx) - .01, Math.max(...bx) + .01, sy > 0 ? .71 : -.96, sy > 0 ? .96 : -.71, FZ + .22, FZ + .24, dark);
    M.box(Math.min(...bx) + .08, Math.max(...bx) - .08, sy > 0 ? .95 : -.965, sy > 0 ? .965 : -.95, FZ + .14, FZ + .18, dark);
  }
  for (const sy of [-1, 1]) { M.box(2.05, 2.38, sy > 0 ? .74 : -.95, sy > 0 ? .95 : -.74, FZ, FZ + .16, hull); M.box(-2.38, -1.82, sy > 0 ? .72 : -.95, sy > 0 ? .95 : -.72, FZ, FZ + .20, hull);
    M.box(-2.36, -1.84, sy > 0 ? .95 : -.962, sy > 0 ? .962 : -.95, FZ + .04, FZ + .16, dark); }
  M.box(.02, .38, .72, .96, FZ - .02, FZ + .06, grille);                                     // ventilator grating (left, between the fenders)
  M.box(.02, .38, -.96, -.72, FZ - .02, FZ + .06, grille);
  // ---- rear: engine deck hatches & louvres, rear driver's visors, radiator grille on the rear slope, lights, antenna base ----
  const dz = x => 1.65 - (-.52 - x) / 2.01 * .25;
  const onE = (x0, x1, y0, y1, th, m) => M.hex8([[x0, y0, dz(x0) - .004], [x1, y0, dz(x1) - .004], [x1, y1, dz(x1) - .004], [x0, y1, dz(x0) - .004], [x0, y0, dz(x0) + th], [x1, y0, dz(x1) + th], [x1, y1, dz(x1) + th], [x0, y1, dz(x0) + th]], m);
  onE(-1.10, -1.50, -.48, .48, .025, dark); for (let k = 0; k < 6; k++) { const xx = -1.14 - k * .062; onE(xx, xx - .03, -.45, .45, .045, hull); }
  onE(-1.74, -2.48, -.36, .36, .03, hull); onE(-1.78, -2.44, -.33, .33, .038, dark); M.box(-2.13, -2.09, -.36, .36, dz(-2.11), dz(-2.11) + .045, dark);
  for (const [xx, yy] of [[-1.80, -.28], [-1.80, .28], [-2.42, -.28], [-2.42, .28]]) onE(xx + .03, xx - .03, yy - .03, yy + .03, .06, dark);
  const rpx = z => -.42 - (1.83 - z) / .18 * .10;
  for (const yc of [-.20, .20]) M.hex8([[rpx(1.70) - .002, yc - .10, 1.70], [rpx(1.70) - .002, yc + .10, 1.70], [rpx(1.78) - .002, yc + .10, 1.78], [rpx(1.78) - .002, yc - .10, 1.78],
                                         [rpx(1.70) - .035, yc - .10, 1.70], [rpx(1.70) - .035, yc + .10, 1.70], [rpx(1.78) - .035, yc + .10, 1.78], [rpx(1.78) - .035, yc - .10, 1.78]], dark);
  { const rx = z => -2.68 - (1.38 - z) / .51 * .18, onR = (y0, y1, z0, z1, th, m) => M.hex8([[rx(z0) + .004, y0, z0], [rx(z0) + .004, y1, z0], [rx(z1) + .004, y1, z1], [rx(z1) + .004, y0, z1], [rx(z0) - th, y0, z0], [rx(z0) - th, y1, z0], [rx(z1) - th, y1, z1], [rx(z1) - th, y0, z1]], m);
    onR(-.40, .40, .95, 1.33, .02, dark); onR(-.37, .37, .98, 1.30, .028, grille); for (let k = 0; k < 6; k++) { const zz = 1.01 + k * .05; onR(-.37, .37, zz, zz + .014, .034, dark); } }
  for (const sy of [-1, 1]) { L('x', [-2.70, sy * .62, 1.24], [[0, 0], [0, .045], [-.06, .045], [-.06, 0]], 10, red); M.box(-2.92, -2.84, sy * .30 - .04, sy * .30 + .04, .80, .88, dark); }
  L('z', [-2.45, -.48, dz(-2.45)], [[0, 0], [0, .05], [.06, .05], [.06, .03], [.12, .03], [.12, 0]], 10, dark);
  if (radio) {                                                                                                   // Sd.Kfz. 232: the frame aerial over the hull, on two rear legs
    const FZ = 2.55, FY = .80, fr = (a, b) => v5Rod(M, a, b, .018, dark, 6);
    for (const f of [1, -1]) { fr([1.30, f * FY, FZ], [-2.35, f * FY, FZ]); v5Rod(M, [-2.30, f * .50, dz(-2.30)], [-2.30, f * FY, FZ], .025, dark, 6); }
    for (const x of [1.30, .55, -.90, -2.35]) fr([x, -FY, FZ], [x, FY, FZ]);                                    // end bars, the bar over the turret's bearing, a stiffener
    for (const f of [1, -1]) M.box(-2.38, -2.22, f * .50 - .08, f * .50 + .08, dz(-2.30) - .01, dz(-2.30) + .03, dark);   // leg feet
  }
  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- turret: six-sided frustum, roof rising from the front (Z 2.19) to 2.32, split roof hatches, vision ports, 2 cm KwK 30 + MG 34 ----
  const TZ0 = 1.83, A = [[1.47, -.50], [.75, -.77], [-.04, -.55], [-.04, .55], [.75, .77], [1.47, .50]], B = [[1.36, -.37], [.75, -.52], [.20, -.37], [.20, .37], [.75, .52], [1.36, .37]];
  const tz = x => x >= .75 ? 2.32 - (x - .75) / .61 * .13 : 2.32 - (.75 - x) / .55 * .01;
  loftZ(M, A, B, TZ0, (x, y) => tz(x), hull);
  const tf = (i, s0, s1, f0, f1) => { const j = (i + 1) % 6, Pp = (s, f) => { const b = [A[i][0] + (A[j][0] - A[i][0]) * s, A[i][1] + (A[j][1] - A[i][1]) * s], t = [B[i][0] + (B[j][0] - B[i][0]) * s, B[i][1] + (B[j][1] - B[i][1]) * s];
    const zt = tz(t[0]); return [b[0] + (t[0] - b[0]) * f, b[1] + (t[1] - b[1]) * f, TZ0 + (zt - TZ0) * f]; }; return [Pp(s0, f0), Pp(s1, f0), Pp(s1, f1), Pp(s0, f1)]; };
  const tin = [.70, 0, 2.05];
  for (const i of [0, 4]) { v5FacePlate(M, tf(i, .30, .70, .30, .66), .025, tin, dark); v5FacePlate(M, tf(i, .38, .62, .44, .52), .035, tin, black); }   // front-flank visors
  for (const i of [1, 3]) { v5FacePlate(M, tf(i, .25, .60, .45, .62), .022, tin, dark); v5FacePlate(M, tf(i, .30, .55, .50, .56), .032, tin, black); }   // rear-flank visor slots
  v5FacePlate(M, tf(2, .30, .70, .35, .60), .025, tin, dark);                                                                                          // rear pistol-port plate
  M.box(.74, .76, -.50, .50, tz(.75), tz(.75) + .012, dark);
  for (const sy of [-1, 1]) { const ya = sy > 0 ? .03 : -.40, yb = sy > 0 ? .40 : -.03;                                                                       // split roof hatches
    M.prismXY([[.70, ya], [.30, ya], [.30, yb], [.70, yb]], tz(.5), tz(.5) + .025, dark);
    M.prismXY([[.67, ya + .03 * sy], [.33, ya + .03 * sy], [.33, yb - .03 * sy], [.67, yb - .03 * sy]], tz(.5) + .025, tz(.5) + .04, hull); }
  M.prismXY([[1.10, -.20], [.92, -.20], [.92, .20], [1.10, .20]], tz(1.0) - .01, tz(1.0) + .02, dark);                                                         // sight / periscope plate
  // mantlet plate + guns
  M.hex8([[1.47, -.24, 1.90], [1.47, .30, 1.90], [1.37, .30, 2.15], [1.37, -.24, 2.15], [1.53, -.24, 1.90], [1.53, .30, 1.90], [1.43, .30, 2.15], [1.43, -.24, 2.15]], hull);
  L('x', [1.45, -.02, 2.02], [[0, 0], [0, .07], [.08, .07], [.10, .05], [.10, 0]], 14, gun);
  L('x', [1.55, -.02, 2.02], [[0, 0], [0, .03], [.55, .025], [.55, 0]], 12, gun);
  L('x', [2.10, -.02, 2.02], [[0, 0], [0, .04], [.15, .04], [.15, 0]], 10, gun);                                                                              // flash hider
  L('x', [1.45, .22, 2.02], [[0, 0], [0, .045], [.06, .045], [.06, .022], [.22, .022], [.22, .012], [.32, .012], [.32, 0]], 10, gun);                       // coaxial MG 34
  if (radio) v5Rod(M, [.55, 0, 2.30], [.55, 0, 2.55 - .018], .03, dark, 8);                                      // bearing post on the rotation axis, under the frame's cross bar
  M.grp = 0;
  // ---- running gear: 8 wheels (all driven & steered), axle beams, differentials ----
  const WX = [2.05, .70, -.70, -2.05], WR = .45, WY = .83;
  for (const x of WX) {
    for (const sy of [-1, 1]) v5Tyre(M, x, sy * WY, WR, WR, .22, sy, tyre, wheel, dark, 26);
    L('y', [x, -.72, WR], [[0, 0], [0, .055], [1.44, .055], [1.44, 0]], 10, dark);
    L('y', [x, -.16, WR], [[0, 0], [0, .10], [.32, .10], [.32, 0]], 14, dark);
    for (const sy of [-1, 1]) M.box(x - .30, x + .30, sy * .48 - .04, sy * .48 + .04, .50, .62, dark);   // leaf / coil spring housings
  }
  L('x', [-.40, 0, .40], [[0, 0], [0, .10], [.80, .10], [.80, 0]], 12, dark);                                                                                  // centre gearbox / transfer case
  return M;
}

/** The ported builders by `builder` id (data/art/models.json), as v214 keyed them. */
// ---- v214 Sherman family (legacy/js/0350_17e_models-2-*, with smoothGrid / sqRing from 0340): M4 75 mm (+ M4(105) dozer, Calliope), M4A3E8 ----
// smooth-shaded closed-ring loft: R[i][k] = 3D points (station i, ring index k); per-vertex normals from the neighbouring grid points, oriented away from the ring centroid
function smoothGrid(M, R, m, capA, capB) {
  const S = R.length, n = R[0].length, cen = R.map(r => { const c = [0, 0, 0]; r.forEach(p => { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; }); return c; });
  const nor = R.map((r, i) => r.map((p, k) => {
    const a = r[(k + 1) % n], b = r[(k - 1 + n) % n], c = R[Math.min(S - 1, i + 1)][k], d = R[Math.max(0, i - 1)][k];
    let v = nrm(cross(sub(a, b), sub(c, d))); if (dot(v, sub(p, cen[i])) < 0) v = neg(v); return v;
  }));
  for (let i = 0; i < S - 1; i++) for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    M.tri(R[i][k], R[i][j], R[i + 1][j], nor[i][k], nor[i][j], nor[i + 1][j], m); M.tri(R[i][k], R[i + 1][j], R[i + 1][k], nor[i][k], nor[i + 1][j], nor[i + 1][k], m);
  }
  for (const [cap, i, nd] of [[capA, 0, null], [capB, S - 1, null]]) if (cap) for (let k = 0; k < n; k++) { const j = (k + 1) % n; M.tri(cen[i], R[i][k], R[i][j], cap, cap, cap, m); }
}
// squircle ring (|y/W|^4 + |z'/b|^4 = 1: flat deck and sides with rounded shoulders) at station x
function sqRing(x, W, zT, zB, N, e) {
  const zc = (zT + zB) / 2, b = (zT - zB) / 2, o = []; e = e || .5;
  for (let k = 0; k < N; k++) { const a = k * Math.PI * 2 / N, c = Math.cos(a), s = Math.sin(a); o.push([x, W * Math.sign(c) * Math.pow(Math.abs(c), e), zc + b * Math.sign(s) * Math.pow(Math.abs(s), e)]); }
  return o;
}


// curved panel following a surface: surf(x, z) → [x, y, z]
function patchGrid(M, surf, x0, x1, z0, z1, nx, nz, ny, m) {
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const xa = x0 + (x1 - x0) * i / nx, xb = x0 + (x1 - x0) * (i + 1) / nx, za = z0 + (z1 - z0) * j / nz, zb = z0 + (z1 - z0) * (j + 1) / nz;
    const a = surf(xa, za), b = surf(xb, za), c = surf(xb, zb), d = surf(xa, zb), N = [0, ny, 0];
    M.tri(a, b, c, N, N, N, m); M.tri(a, c, d, N, N, N, m);
  }
}
function buildSherman(paint, opt) {      // opt.howitzer: M4(105) with the stout 105 mm howitzer + M52 mantlet; opt.dozer: adds the M1 bulldozer kit
  // opt.firefly: the Firefly's 17-pounder with its muzzle brake, the radio box on the turret rear, the bow MG plated over, no .50 cal
  opt = opt || {}; const HOW = !!opt.howitzer, CAL = !!opt.calliope, FF = !!opt.firefly;   // CAL: T34 Calliope rocket launcher on the turret (Whizbang)
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const glass = M.mat([20, 26, 30], { spec: .8, shadow: false, noise: 0 });
  const crate = M.mat([P.dark[0] + 16, P.dark[1] + 14, P.dark[2] + 6], { spec: .04 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = 1.31;                                                  // hull half-width (2.62 m over the tracks)
  const deckZ = x => x >= .82 ? 1.91 : 1.91 - .0915 * (.82 - x);   // top deck: flat over the turret ring, falling gently to the rear

  // ---- welded upper hull: one convex side profile (glacis ~32 deg, deck, sloped rear deck, vertical tail plate) extruded across the full width ----
  const G0 = [2.22, 1.16], G1 = [1.04, 1.91];
  extrudeXZ(M, [G0, G1, [.82, 1.91], [-2.81, 1.578], [-2.86, 1.52], [-2.86, 1.16]], -HW, HW, hull);
  M.box(-2.80, 2.30, -.83, .83, .38, 1.17, dark);                  // lower hull between the tracks
  // bolted 3-piece cast final-drive cover (centre piece + two side pieces + raised bolted ribs) — rounded casting bulging out of the lower glacis
  { const cov = d => [[1.55, 1.56], [2.00, 1.46], [2.40 - d * .5, 1.30], [2.66 - d, 1.14], [2.73 - d, .95], [2.68 - d, .70], [2.45 - d * .5, .48], [2.15, .40], [1.90, .40], [1.70, .90], [1.60, 1.40]];
    extrudeXZ(M, cov(0), -.34, .34, hull);
    for (const sy of [-1, 1]) { extrudeXZ(M, cov(.08), sy > 0 ? .34 : -.82, sy > 0 ? .82 : -.34, hull); extrudeXZ(M, cov(-.03), sy > 0 ? .31 : -.37, sy > 0 ? .37 : -.31, dark); }
    for (const sy of [-1, 1]) M.box(2.58, 2.76, sy * .45 - .035, sy * .45 + .035, .54, .60, dark); }                       // tow-eye lugs
  // front fenders / sprocket guards (thin wedge plates over the front track horns)
  for (const sy of [-1, 1]) loftXY(M, [[2.15, sy * .86], [2.62, sy * .86], [2.29, sy * HW], [2.15, sy * HW]], [[2.15, sy * .86], [2.62, sy * .86], [2.29, sy * HW], [2.15, sy * HW]], 1.12, 1.18, hull);

  // glacis fittings: driver / co-driver hatch hoods with periscope blocks, bow MG34-style ball mount (right), headlamps with guards at the corners
  for (const sy of [-1, 1]) {
    plateBlock(M, G0, G1, .62, sy * .52, .46, .34, .13, hull);                         // armoured hatch hood
    plateBlock(M, G0, G1, .55, sy * .52, .30, .06, .145, glass);                       // periscope face
    plateBlock(M, G0, G1, .70, sy * .52, .26, .20, .15, dark);                         // hatch lid
    plateBlock(M, G0, G1, .20, sy * .96, .17, .17, .055, dark);                       // headlamp bezel
    plateBlock(M, G0, G1, .20, sy * .96, .10, .10, .075, glass);                      // lens
    plateBlock(M, G0, G1, .27, sy * .96, .20, .03, .06, dark);                        // lamp guard bar
  }
  plateBlock(M, G0, G1, .28, -.53, .28, .28, .035, hull); if (!FF) mgBall(M, G0, G1, .28, -.53, dark, gun);
  // siren / lamp domes and lifting eyes on the front fender tops (side view detail)
  for (const sy of [-1, 1]) { L('z', [2.30, sy * 1.12, 1.20], [[0, 0], [0, .09], [.07, .09], [.12, .05], [.12, 0]], 14, dark); M.box(1.58, 1.68, sy * 1.00 - .02, sy * 1.00 + .02, 1.50, 1.62, dark); }

  // top deck details: engine deck panel (raised), fuel filler caps, side rails
  { const x0 = -1.06, x1 = -1.66; extrudeXZ(M, [[x0, 1.945], [x1, 1.845], [x1, deckZ(x1) - .05], [x0, deckZ(x0) - .05]], -.57, .57, dark); }
  for (let k = 0; k < 5; k++) { const x = -1.14 - k * .095, pz = 1.945 + (x + 1.06) * .1667; M.box(x - .022, x + .022, -.50, .50, pz - .005, pz + .02, glass); }   // engine deck louvres
  for (const [cx, cy, r] of [[-1.17, -.94, .15], [-1.17, .94, .15], [-1.25, -.56, .09], [-1.25, .56, .09]]) L('z', [cx, cy, deckZ(cx) - .03], [[0, 0], [0, r], [.06, r], [.06, r * .6], [.08, r * .6], [.08, 0]], 18, dark);
  for (const sy of [-1, 1]) extrudeXZ(M, [[-.60, deckZ(-.60) + .005], [-2.20, deckZ(-2.20) + .005], [-2.20, deckZ(-2.20) - .03], [-.60, deckZ(-.60) - .03]], sy > 0 ? HW - .07 : -HW, sy > 0 ? HW : -HW + .07, dark);
  // rear plate: exhaust shields, centre stowage bar, tow hooks
  for (const sy of [-1, 1]) { M.box(-2.94, -2.85, sy * .62 - .17, sy * .62 + .17, .95, 1.30, dark); M.box(-2.92, -2.76, sy * .52 - .035, sy * .52 + .035, .42, .52, dark); }
  M.box(-2.92, -2.76, -.07, .07, .38, 1.15, dark);

  M.grp = 1;   // v182: everything from here to the tracks is turret (hull-mounted pieces switch back below)
  // ---- cast turret: smooth rounded shell, sloped front, near-vertical rear with rounded top corners ----
  const zs = [1.88, 2.15, 2.40, 2.52, 2.60, 2.62], xf = [.82, .64, .44, .34, .25, .18], xr = [-1.16, -1.16, -1.16, -1.12, -.95, -.78], yw = [1.02, 1.01, .97, .92, .84, .70], EXP = .62;
  const lerpZ = (arr, z) => { if (z <= zs[0]) return arr[0]; for (let i = 0; i < zs.length - 1; i++) if (z <= zs[i + 1]) return arr[i] + (arr[i + 1] - arr[i]) * (z - zs[i]) / (zs[i + 1] - zs[i]); return arr[zs.length - 1]; };
  { const NZ = 14, NS = 36, rings = [];
    for (let i = 0; i <= NZ; i++) { const z = zs[0] + (zs[5] - zs[0]) * i / NZ, o = [];
      for (let k = 0; k < NS; k++) { const a = k * Math.PI * 2 / NS, c = Math.cos(a), s = Math.sin(a); o.push([(c >= 0 ? lerpZ(xf, z) : -lerpZ(xr, z)) * Math.sign(c) * Math.pow(Math.abs(c), EXP), lerpZ(yw, z) * Math.sign(s) * Math.pow(Math.abs(s), EXP), z]); }
      rings.push(o); }
    smoothGrid(M, rings, hull, [0, 0, -1], [0, 0, 1]); }
  const turretY = (x, z) => { const a = x >= 0 ? lerpZ(xf, z) : -lerpZ(xr, z), c = Math.min(1, Math.pow(Math.abs(x) / a, 1 / EXP)); return lerpZ(yw, z) * Math.pow(Math.sqrt(Math.max(0, 1 - c * c)), EXP); };
  L('z', [-.12, 0, 1.86], [[0, 0], [0, 1.05], [.07, 1.05], [.07, 0]], 40, dark);                  // turret ring
  // rear bustle (rounded box on the turret rear)
  { const rings = [[-1.08, .52, 2.44, 1.96], [-1.16, .51, 2.44, 1.96], [-1.20, .46, 2.41, 1.99]].map(([x, W, zT, zB]) => sqRing(x, W, zT, zB, 24, .6)); smoothGrid(M, rings, hull, [-1, 0, 0], [-1, 0, 0]); }
  // M34 rotor-shield mantlet: wide rounded outer shield + rotor shield with the gun aperture, gun sleeve, sight slot, M3 75 mm gun (long tapered tube)
  { const mw = HOW ? 1.12 : 1, mh = HOW ? 1.14 : 1;   // the M52 mantlet of the 105 mm howitzer is a bigger, boxier shield
    const rings = [[.55, .50, .24], [.80, .50, .24], [.95, .46, .22], [1.03, .36, .17]].map(([x, W, H]) => sqRing(x, W * mw, 2.16 + H * mh, 2.16 - H * mh, 28, .6));
    smoothGrid(M, rings, hull, [-1, 0, 0], [1, 0, 0]); }
  { const rings = [[.90, .21, .21], [1.04, .20, .20], [1.10, .16, .16]].map(([x, W, H]) => sqRing(x, W, 2.16 + H, 2.16 - H, 24, .7));
    smoothGrid(M, rings, hull, [-1, 0, 0], [1, 0, 0]); }
  if (HOW) {   // 105 mm M4 howitzer: short, thick tube (about 1.2 m beyond the mantlet), no muzzle brake, slight muzzle swell
    L('x', [1.09, 0, 2.16], [[0, 0], [0, .160], [.10, .160], [.10, .138], [.17, .134], [.17, 0]], 24, gun);
    L('x', [1.25, 0, 2.16], [[0, 0], [0, .135], [.28, .128], [.60, .118], [.95, .106], [1.07, .102], [1.10, .112], [1.19, .112], [1.19, 0]], 22, gun);
    L('x', [2.442, 0, 2.16], [[-.002, 0], [-.002, .066], [.008, .066], [.008, 0]], 14, dark);        // bore
  } else {
    L('x', [1.09, 0, 2.16], [[0, 0], [0, .135], [.10, .135], [.10, .115], [.17, .112], [.17, 0]], 22, gun);
    if (FF) L('x', [1.25, 0, 2.16], [[0, 0], [0, .105], [.30, .100], [.60, .085], [3.25, .064], [3.25, .095], [3.33, .095], [3.33, .07],
      [3.43, .07], [3.43, .095], [3.53, .095], [3.53, 0]], 18, gun);                                // 17-pounder, double-baffle muzzle brake
    else L('x', [1.25, 0, 2.16], [[0, 0], [0, .105], [.30, .100], [.55, .092], [1.39, .072], [1.44, .078], [1.47, .078], [1.47, 0]], 18, gun);
  }
  if (FF) { const rings = [[-1.05, .45, 2.50, 2.10], [-1.70, .45, 2.50, 2.10], [-1.75, .41, 2.46, 2.14]].map(([x, W, zT, zB]) => sqRing(x, W, zT, zB, 24, .5));
    smoothGrid(M, rings, hull, [-1, 0, 0], [-1, 0, 0]); }                                          // radio box on the turret rear
  M.box(.98, 1.04, .22, .34, 2.20, 2.28, glass);                                                   // gunner's sight opening
  L('x', [1.04, -.13, 2.10], [[0, 0], [0, .03], [.05, .03], [.05, 0]], 10, dark);                  // co-axial MG muzzle
  // roof: commander's cupola with vision slits + .50 cal M2 on its pintle (right rear), loader's hatch (left), gunner's periscope guard, vent dome, antenna mount
  const zr = 2.60, ccx = -.38, ccy = -.50;
  L('z', [ccx, ccy, zr - .02], [[0, 0], [0, .44], [.05, .44], [.05, .38], [.12, .38], [.12, 0]], 36, hull);
  L('z', [ccx, ccy, zr + .10], [[0, 0], [0, .30], [.025, .30], [.025, 0]], 28, dark);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + .3; M.box(ccx + Math.cos(a) * .38 - .05, ccx + Math.cos(a) * .38 + .05, ccy + Math.sin(a) * .38 - .05, ccy + Math.sin(a) * .38 + .05, zr + .05, zr + .12, glass); }
  if (!CAL && !FF) {   // no pintle .50 cal under the rocket launcher or on the Firefly
  L('z', [ccx + .30, ccy, zr + .10], [[0, 0], [0, .035], [.23, .035], [.23, .05], [.26, .05], [.26, 0]], 12, dark);   // MG pintle post
  L('x', [-.52, ccy, 3.00], [[0, 0], [0, .045], [.45, .045], [.45, .036], [1.40, .034], [1.62, .028], [1.62, 0]], 14, gun);   // M2HB receiver + barrel jacket
  M.box(-.50, -.08, ccy - .06, ccy + .06, 2.95, 3.07, gun);
  M.box(-.10, .12, ccy + .06, ccy + .20, 2.84, 2.98, crate);                                       // ammo box
  }
  M.box(.04, .26, -.72, -.50, zr - .02, zr + .07, hull); M.box(.06, .24, -.69, -.53, zr + .05, zr + .08, glass);   // gunner's periscope + guard
  L('z', [.04, .56, zr - .02], [[0, 0], [0, .24], [.03, .24], [.03, .20], [.07, .20], [.07, 0]], 28, hull);       // loader's hatch
  L('z', [.04, .56, zr + .05], [[0, 0], [0, .18], [.02, .18], [.02, 0]], 20, dark);
  L('z', [.12, .04, zr - .02], [[0, 0], [0, .16], [.05, .16], [.08, .12], [.08, 0]], 20, dark);                    // ventilator dome
  if (CAL) { M.grp = 0; L('z', [-1.95, -.85, 1.62], [[0, 0], [0, .06], [.08, .06], [.08, .035], [.15, .035], [.15, 0]], 12, dark); M.grp = 1; }   // antenna mount on the rear deck (clear of the launcher)
  else L('z', [-.98, .39, 2.50], [[0, 0], [0, .06], [.08, .06], [.08, .035], [.15, .035], [.15, 0]], 12, dark);        // antenna mount
  // left turret side: rectangular hinged panel (framed) + lifting eye
  patchGrid(M, (x, z) => [x, turretY(x, z) + .006, z], -.77, -.31, 2.00, 2.39, 6, 4, 1, dark);
  patchGrid(M, (x, z) => [x, turretY(x, z) + .011, z], -.74, -.34, 2.03, 2.36, 6, 4, 1, hull);
  M.grp = 0;

  // ---- tracks & running gear (VVSS): 6 road wheels in 3 bogies, 3 return rollers, front sprocket, rear idler ----
  const C1 = [2.40, .75], R1 = .38, C2 = [-2.49, .74], R2 = .33, pts = [];
  const arc = (c, r, a0, a1, n) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
  arc(C1, R1, Math.PI / 2, -Math.PI * .34, 12);
  pts.push([2.00, .03], [-1.95, .03]);
  arc(C2, R2, -Math.PI * .40, -Math.PI * 1.5, 10);
  pts.push([-1.0, 1.06], [1.0, 1.11]);
  const n = pts.length, cen = [(C1[0] + C2[0]) / 2, .6], thick = .06, outer = pts, inner = pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let nx = -tz, nz = tx; if (nx * (cen[0] - p[0]) + nz * (cen[1] - p[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * thick, p[1] + nz * thick];
  });
  const YA = .86, YB = 1.31, YC = (YA + YB) / 2;                       // track y-extent (outer edge flush with the hull side)
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? YA : -YB, yb = sy > 0 ? YB : -YA, f = sy > 0 ? 1 : -1;
    M.belt(outer, inner, ya, yb, trk);
    for (let i = 0; i < n; i++) {
      const a = outer[i], b = outer[(i + 1) % n], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (seg < 1e-6) continue;
      let nx = (b[1] - a[1]) / seg, nz = -(b[0] - a[0]) / seg; if (nx * ((a[0] + b[0]) / 2 - cen[0]) + nz * ((a[1] + b[1]) / 2 - cen[1]) < 0) { nx = -nx; nz = -nz; }
      const cnt = Math.max(1, Math.round(seg / .17)), h = .035;
      for (let q = 0; q < cnt; q++) {
        const t0 = (q + .15) / cnt, t1 = (q + .62) / cnt, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        M.hex8([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]], [p0[0] + nx * h, ya, p0[1] + nz * h], [p1[0] + nx * h, ya, p1[1] + nz * h], [p1[0] + nx * h, yb, p1[1] + nz * h], [p0[0] + nx * h, yb, p0[1] + nz * h]], trkR);
      }
    }
    const yIn = sy > 0 ? .80 : -.96, yOut = sy > 0 ? .96 : -.80;
    for (const bx of [1.455, .057, -1.32]) {
      M.box(bx - .17, bx + .17, yIn, yOut, .50, 1.02, dark);                                          // bogie spring housing
      for (const dx of [-.10, 0, .10]) M.box(bx + dx - .015, bx + dx + .015, sy > 0 ? .955 : -.975, sy > 0 ? .975 : -.955, .56, .96, hull);   // spring slots
      M.box(bx - .42, bx + .42, yIn, yOut, .29, .37, dark);                                           // equaliser arms
      for (const dx of [-.405, .405]) {
        const x = bx + dx, RW = .265;
        L('y', [x, sy * YC, .335], [[-.08 * f, 0], [-.08 * f, RW, tyre], [.08 * f, RW, tyre], [.08 * f, RW - .07, tyre], [.06 * f, RW - .07, wheel], [.06 * f, .10, wheel], [.11 * f, .10, wheel], [.11 * f, 0, wheel]], 22, wheel);
      }
      L('y', [bx - .405, sy * YC, .94], [[-.06 * f, 0], [-.06 * f, .09, tyre], [.06 * f, .09, tyre], [.06 * f, .045, wheel], [.08 * f, .045, wheel], [.08 * f, 0, wheel]], 14, wheel);   // return roller (above the rear wheel of each bogie)
    }
    for (const [C, Rr, ns] of [[C1, .30, 13], [C2, .27, 8]]) {
      L('y', [C[0], sy * YC, C[1]], [[-.07 * f, Rr - .05], [-.07 * f, Rr], [.07 * f, Rr], [.07 * f, Rr - .05]], 24, wheel);
      L('y', [C[0], sy * YC, C[1]], [[-.08 * f, 0], [-.08 * f, .10, wheel], [.10 * f, .10, wheel], [.10 * f, 0, dark]], 16, wheel);
      for (let q = 0; q < ns; q++) { const a = q * Math.PI * 2 / ns + .2, ca = Math.cos(a), sa = Math.sin(a), w = .022, r0 = .08, r1 = Rr - .03;
        extrudeXZ(M, [[C[0] + ca * r0 - sa * w, C[1] + sa * r0 + ca * w], [C[0] + ca * r1 - sa * w, C[1] + sa * r1 + ca * w], [C[0] + ca * r1 + sa * w, C[1] + sa * r1 - ca * w], [C[0] + ca * r0 + sa * w, C[1] + sa * r0 - ca * w]], sy * YC - .03, sy * YC + .03, wheel); }
    }
  }
  if (opt.dozer) addDozerBlade(M, P);
  if (CAL) addCalliope(M, P);
  return M;
}

// ---------- M4A3E8 "Easy Eight" (76 mm M1A2 with muzzle brake, HVSS, T23 cast turret, wide hull with track guards) (metres; X forward, Y left, Z up; origin = hull centre on the ground) ----------
// v82: measured from the M4A3E8 3-view drawing (side/plan ~63.5 px/m: 6.27 m hull length; front ~65 px/m for the 2.99 m width) + Tamiya colour plan + photos.
//      47-deg welded glacis with large hatch coamings, rounded cast nose, full-length fender shelves with side rails / angled braces / wedge flaps, 2-row rear grille,
//      T23 teardrop turret with rear bustle, M62 mantlet, long 76 mm gun + T-slot muzzle brake, commander's cupola with the M2 on a tall pintle, HVSS dual road wheels (6 in 3 bogies,
//      horizontal volute spring units), 2 big return rollers, wide 23 in. tracks.
function buildEasyEight(paint) {
  const P = paint, M = new Mesh();
  const hull = M.mat(P.hull, { spec: .08 }), dark = M.mat(P.dark, { spec: .05 }), gun = M.mat(P.gun, { spec: .22, noise: .5 });
  const trk = M.mat([58, 54, 48], { spec: .06, noise: 1.4 }), trkR = M.mat([70, 64, 56], { shadow: false, noise: 1.4 }), tyre = M.mat([30, 31, 33], { noise: .6 }), wheel = M.mat(P.wheel, { spec: .12 });
  const glass = M.mat([20, 26, 30], { spec: .8, shadow: false, noise: 0 });
  const crate = M.mat([P.dark[0] + 16, P.dark[1] + 14, P.dark[2] + 6], { spec: .04 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const HW = 1.34, FW = 1.48;                                       // upper hull half-width / fender (track guard) outer half-width
  const deckZ = x => x >= -.58 ? 1.97 : 1.97 - .195 * (-.58 - x);   // flat deck over the turret ring, engine deck falling toward the rear

  // ---- welded upper hull: 44-deg glacis, flat deck, sloping engine deck, sloped rear plate (one convex profile extruded across the width) ----
  const G0 = [2.35, 1.22], G1 = [1.58, 1.97];
  extrudeXZ(M, [G0, G1, [-.58, 1.97], [-2.58, 1.58], [-2.92, 1.22]], -HW, HW, hull);
  M.box(-2.85, 2.20, -.84, .84, .36, 1.22, dark);                                                       // lower hull between the tracks
  for (const sy of [-1, 1]) M.box(-2.85, 2.35, sy > 0 ? .84 : -HW, sy > 0 ? HW : -.84, 1.08, 1.22, dark);   // sponson underside above the track
  // rounded one-piece cast nose (final-drive housing) bulging out under the glacis
  { const NS = [[2.00, .86, 1.22, .36], [2.40, .84, 1.22, .34], [2.68, .76, 1.14, .38], [2.86, .60, 1.00, .50], [2.95, .40, .86, .62]];
    const xs = []; for (let i = 0; i < NS.length - 1; i++) for (let q = 0; q < 3; q++) xs.push(NS[i][0] + (NS[i + 1][0] - NS[i][0]) * q / 3); xs.push(NS[NS.length - 1][0]);
    const at = x => { let i = 0; while (i < NS.length - 2 && x > NS[i + 1][0]) i++; const a = NS[i], b = NS[i + 1], t = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(q => a[q] + (b[q] - a[q]) * t); };
    smoothGrid(M, xs.map(x => { const h = at(x); return sqRing(x, h[0], h[1], h[2], 28, .55); }), hull, [-1, 0, 0], [1, 0, 0]); }
  // track guards: fender shelf (plan: chamfered inner front corner), sloped wedge flaps front and rear, outer side rail, angled braces
  const FEN = sy => [[2.75, sy * .84], [3.06, sy * 1.05], [3.06, sy * FW], [-2.95, sy * FW], [-2.95, sy * .84]];
  for (const sy of [-1, 1]) {
    loftXY(M, FEN(sy), FEN(sy), 1.16, 1.20, hull);
    extrudeXZ(M, [[3.13, .77], [2.95, 1.04], [2.78, 1.19], [2.62, 1.19], [2.62, 1.12], [2.85, .92]], sy > 0 ? .84 : -FW, sy > 0 ? FW : -.84, hull);   // front flap
    extrudeXZ(M, [[-3.10, .77], [-2.92, 1.19], [-2.70, 1.19], [-2.70, 1.12], [-2.97, .92]], sy > 0 ? .84 : -FW, sy > 0 ? FW : -.84, hull);               // rear flap
    extrudeXZ(M, [[3.13, .77], [1.83, 1.03], [-1.95, 1.03], [-3.10, .77], [-2.92, 1.20], [2.78, 1.20]], sy > 0 ? FW - .04 : -FW, sy > 0 ? FW : -FW + .04, hull);   // outer rail
    for (const x of [1.70, 1.54, .99, .38, .06, -.25, -.57, -.80, -1.51, -1.81, -2.06, -2.19]) bar(M, [x, sy * (HW + .01), 1.40], [x, sy * (FW - .04), 1.20], .035, dark);   // angled fender braces
  }
  // glacis fittings: large hatch coamings with periscope blocks on the deck, bow MG ball (right), headlamp guards, tow lugs
  for (const sy of [-1, 1]) {
    L('z', [1.32, sy * .52, 1.95], [[0, 0], [0, .30], [.05, .30], [.05, .24], [.10, .24], [.10, 0]], 28, hull);                   // hatch coaming ring
    L('z', [1.32, sy * .52, 2.00], [[0, 0], [0, .20], [.02, .20], [.02, 0]], 22, dark);                                              // hatch lid
    M.box(1.50, 1.58, sy * .52 - .08, sy * .52 + .08, 2.00, 2.07, glass);                                                           // periscope head
    plateBlock(M, G0, G1, .34, sy * .96, .17, .17, .055, dark); plateBlock(M, G0, G1, .34, sy * .96, .10, .10, .075, glass);        // headlamp + lens
    plateBlock(M, G0, G1, .41, sy * .96, .20, .03, .06, dark);                                                                      // lamp guard bar
    M.box(1.58, 1.66, sy * 1.36 - .05, sy * 1.36 + .05, 1.78, 1.88, dark);                                                          // clearance lamp
  }
  plateBlock(M, G0, G1, .21, -.50, .34, .34, .04, hull); mgBall(M, G0, G1, .21, -.50, dark, gun);
  for (const sy of [-1, 1]) bar(M, [2.50, sy * .40, .88], [2.84, sy * .40, .66], .07, dark);                                         // tow lugs on the nose
  // engine deck: sloping deck with a slatted radiator grille (4 louvred cells), filler caps, rear plate grille + stowage bar
  { const x0 = -1.32, x1 = -2.06; extrudeXZ(M, [[x0, deckZ(x0) + .05], [x1, deckZ(x1) + .05], [x1, deckZ(x1) - .03], [x0, deckZ(x0) - .03]], -.74, .74, dark);
    for (let k = 0; k < 8; k++) { const x = x0 - .045 - k * .09; M.box(x - .022, x + .022, -.72, .72, deckZ(x) + .045, deckZ(x) + .07, glass); }
    for (const y of [-.37, 0, .37]) M.box(x1 - .0, x0, y - .012, y + .012, deckZ(x0) + .02, deckZ(x1) + .08, hull); }
  for (const [cx, cy, r] of [[-.95, -1.00, .13], [-.95, 1.00, .13], [-2.30, -1.0, .10], [-2.30, 1.0, .10]]) L('z', [cx, cy, deckZ(cx) - .03], [[0, 0], [0, r], [.05, r], [.05, r * .6], [.07, r * .6], [.07, 0]], 16, dark);
  M.box(-2.99, -2.84, -.78, .78, .60, .98, dark); for (let k = 0; k < 5; k++) M.box(-3.02, -2.98, -.74, .74, .64 + k * .07, .68 + k * .07, glass);   // rear grille
  M.box(-2.96, -2.84, -.06, .06, .38, 1.12, dark);
  for (const sy of [-1, 1]) M.box(-2.98, -2.90, sy * 1.12 - .12, sy * 1.12 + .12, .80, 1.10, hull);                                    // rear fender boxes

  M.grp = 1;   // v192: turret part (rotates on its own)
  // ---- T23 cast turret: teardrop plan (round front, tapering rear bustle that overhangs the deck), rounded roof edge ----
  const XA = .30, R0 = 1.12, XF0 = 1.28, XR0 = -1.50;
  const Y0 = x => x >= XA ? R0 * Math.sqrt(Math.max(0, 1 - Math.pow((x - XA) / (XF0 - XA), 2))) : R0 - .30 * (Math.sqrt((XA - x) * (XA - x) + .09) - .3);
  const zsT = [1.90, 1.95, 2.15, 2.40, 2.55, 2.66, 2.70], XFt = [1.28, 1.28, 1.28, 1.25, .95, .65, .58], XRt = [-.60, -.70, -1.20, -1.52, -1.52, -1.50, -1.45], Wt = [1.0, 1.0, 1.0, 1.0, .97, .92, .88];
  const lerpT = (arr, z) => { if (z <= zsT[0]) return arr[0]; for (let i = 0; i < zsT.length - 1; i++) if (z <= zsT[i + 1]) return arr[i] + (arr[i + 1] - arr[i]) * (z - zsT[i]) / (zsT[i + 1] - zsT[i]); return arr[zsT.length - 1]; };
  const baseRing = () => { const NF = 14, NR = 12, half = [];
    for (let i = 1; i <= NF; i++) { const th = i / NF * Math.PI / 2; half.push([XA + (XF0 - XA) * Math.cos(th), R0 * Math.sin(th)]); }
    for (let j = 1; j <= NR; j++) { const x = XA - (XA - XR0) * j / NR; half.push([x, Y0(x)]); }
    const yr = Y0(XR0), ring = [[XF0, 0]].concat(half, [[XR0, yr * .5], [XR0, 0], [XR0, -yr * .5]]);
    for (let k = half.length - 1; k >= 0; k--) ring.push([half[k][0], -half[k][1]]);
    return ring; };
  const BR = baseRing();
  { const rings = []; for (let i = 0, NZ = 16; i <= NZ; i++) { const z = zsT[0] + (zsT[6] - zsT[0]) * i / NZ, xf = lerpT(XFt, z), xr = lerpT(XRt, z), w = lerpT(Wt, z);
      rings.push(BR.map(([x, y]) => [x >= XA ? XA + (x - XA) * (xf - XA) / (XF0 - XA) : XA + (x - XA) * (XA - xr) / (XA - XR0), y * w, z])); }
    smoothGrid(M, rings, hull, [0, 0, -1], [0, 0, 1]); }
  const turretY = (x, z) => { const xf = lerpT(XFt, z), xr = lerpT(XRt, z), x0 = x >= XA ? XA + (x - XA) * (XF0 - XA) / (xf - XA) : XA + (x - XA) * (XA - XR0) / (XA - xr); return lerpT(Wt, z) * Y0(x0); };
  L('z', [.05, 0, 1.92], [[0, 0], [0, 1.18], [.07, 1.18], [.07, 0]], 44, dark);                  // turret ring
  // M62 mantlet (wide cast shield with cloth-cover bulge), thick sleeve, 76 mm gun tube, T-slot muzzle brake
  { const rings = [[1.02, .70, .27], [1.22, .69, .27], [1.40, .62, .25], [1.50, .50, .21]].map(([x, W, H]) => sqRing(x, W, 2.30 + H, 2.30 - H, 28, .55));
    smoothGrid(M, rings, hull, [-1, 0, 0], [1, 0, 0]); }
  L('x', [1.48, 0, 2.30], [[0, 0], [0, .165], [.10, .165], [.10, .125], [.20, .122], [.20, 0]], 22, gun);
  L('x', [1.66, 0, 2.30], [[0, 0], [0, .092], [.45, .088], [2.25, .077], [2.29, .081], [2.29, 0]], 18, gun);
  { const mx = 3.95; L('x', [mx, 0, 2.30], [[0, 0], [0, .105], [.03, .125], [.47, .125], [.51, .105], [.51, 0]], 20, gun);
    for (const t of [.14, .30]) L('x', [mx + t, 0, 2.30], [[0, .120], [.045, .126, dark], [.045, .120]], 20, dark);                       // slot grooves
    L('x', [mx + .51, 0, 2.30], [[0, 0], [0, .06, dark], [.01, .06, dark], [.01, 0]], 12, dark); }                                      // bore
  M.box(1.38, 1.46, .28, .40, 2.38, 2.48, glass);                                                                                       // sight opening
  L('x', [1.46, -.22, 2.20], [[0, 0], [0, .03], [.05, .03], [.05, 0]], 10, dark);                                                       // co-axial MG
  // roof: commander's vision cupola + M2 .50 cal on a tall pintle (right rear), loader's big round hatch (left), vent, periscope guard, antenna base, lifting hooks
  const zr = 2.69, ccx = -.19, ccy = -.44;
  L('z', [ccx, ccy, zr - .02], [[0, 0], [0, .43], [.06, .43], [.06, .35], [.14, .35], [.14, 0]], 36, hull);
  L('z', [ccx, ccy, zr + .12], [[0, 0], [0, .27], [.03, .27], [.06, .22], [.06, 0]], 28, dark);
  for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7 + .2; M.box(ccx + Math.cos(a) * .34 - .045, ccx + Math.cos(a) * .34 + .045, ccy + Math.sin(a) * .34 - .045, ccy + Math.sin(a) * .34 + .045, zr + .06, zr + .15, glass); }
  L('z', [-.70, ccy, zr - .04], [[0, 0], [0, .045], [.59, .045], [.59, .07], [.68, .07], [.68, 0]], 12, dark);                          // MG pintle mast
  L('x', [-.27, ccy, 3.34], [[0, 0], [0, .045], [.30, .045], [.30, .03], [.65, .03], [.65, 0]], 12, gun);                                // M2 barrel + jacket
  M.box(-1.32, -.27, ccy - .065, ccy + .065, 3.27, 3.41, gun);                                                                          // M2 receiver
  M.box(-.90, -.45, ccy + .065, ccy + .20, 3.14, 3.30, crate);                                                                          // ammo box
  L('z', [-.17, .39, zr - .02], [[0, 0], [0, .29], [.04, .29], [.04, .24], [.08, .24], [.08, 0]], 28, hull);
  L('z', [-.17, .39, zr + .05], [[0, 0], [0, .22], [.02, .22], [.02, 0]], 22, dark);
  L('z', [.28, .24, zr - .02], [[0, 0], [0, .12], [.05, .12], [.07, .09], [.07, 0]], 16, dark);                                          // vent dome
  M.box(.50, .70, -.72, -.46, zr - .02, zr + .07, hull); M.box(.54, .66, -.68, -.50, zr + .05, zr + .08, glass);                       // gunner's periscope + guard
  L('z', [-1.00, -.45, zr - .02], [[0, 0], [0, .06], [.08, .06], [.08, .035], [.15, .035], [.15, 0]], 12, dark);                       // antenna mount
  for (const sy of [-1, 1]) M.box(-1.45, -1.36, sy * .50 - .03, sy * .50 + .03, 2.38, 2.54, dark);                                      // rear lifting hooks
  // left turret side: framed rectangular panel + hook
  patchGrid(M, (x, z) => [x, turretY(x, z) + .006, z], -.60, -.12, 2.08, 2.52, 6, 4, 1, dark);
  patchGrid(M, (x, z) => [x, turretY(x, z) + .011, z], -.57, -.15, 2.12, 2.48, 6, 4, 1, hull);

  M.grp = 0;
  // ---- tracks & running gear (HVSS): 6 dual road wheels in 3 bogies with horizontal volute spring units, 2 return rollers, spoked front sprocket, rear idler, wide 23 in. tracks ----
  const C1 = [2.50, .76], R1 = .40, C2 = [-2.39, .70], R2 = .33, pts = [];
  const arc = (c, r, a0, a1, n) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
  arc(C1, R1, Math.PI / 2, -Math.PI * .31, 12);
  pts.push([2.00, .03], [-1.95, .03]);
  arc(C2, R2, -Math.PI * .40, -Math.PI * 1.5, 10);
  pts.push([-1.0, 1.05], [1.0, 1.06]);
  const n = pts.length, cen = [(C1[0] + C2[0]) / 2, .6], thick = .06, outer = pts, inner = pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let nx = -tz, nz = tx; if (nx * (cen[0] - p[0]) + nz * (cen[1] - p[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * thick, p[1] + nz * thick];
  });
  const YA = .84, YB = 1.49, YC = (YA + YB) / 2;
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? YA : -YB, yb = sy > 0 ? YB : -YA, f = sy > 0 ? 1 : -1;
    M.belt(outer, inner, ya, yb, trk);
    for (let i = 0; i < n; i++) {
      const a = outer[i], b = outer[(i + 1) % n], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (seg < 1e-6) continue;
      let nx = (b[1] - a[1]) / seg, nz = -(b[0] - a[0]) / seg; if (nx * ((a[0] + b[0]) / 2 - cen[0]) + nz * ((a[1] + b[1]) / 2 - cen[1]) < 0) { nx = -nx; nz = -nz; }
      const cnt = Math.max(1, Math.round(seg / .17)), h = .035;
      for (let q = 0; q < cnt; q++) {
        const t0 = (q + .15) / cnt, t1 = (q + .62) / cnt, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        M.hex8([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]], [p0[0] + nx * h, ya, p0[1] + nz * h], [p1[0] + nx * h, ya, p1[1] + nz * h], [p1[0] + nx * h, yb, p1[1] + nz * h], [p0[0] + nx * h, yb, p0[1] + nz * h]], trkR);
      }
    }
    for (const bx of [1.60, .12, -1.32]) {
      M.box(bx - .20, bx + .20, sy > 0 ? .70 : -.96, sy > 0 ? .96 : -.70, .60, 1.06, dark);                                              // bogie bracket on the hull side
      L('x', [bx - .34, sy * .86, .66], [[0, 0], [0, .085], [.68, .085], [.68, 0]], 14, dark);                                           // horizontal volute spring unit
      for (const dx of [-.2, .2]) L('x', [bx + dx - .06, sy * .86, .66], [[0, .095], [.12, .095, hull], [.12, .0]], 14, hull);
      M.box(bx - .43, bx + .43, sy > 0 ? .90 : -.96, sy > 0 ? .96 : -.90, .30, .38, dark);                                               // bogie arms
      for (const dx of [-.43, .43]) {
        const x = bx + dx, RW = .265;
        for (const o of [-.135, .135]) L('y', [x, sy * (YC + o), .335], [[-.065 * f, 0], [-.065 * f, RW, tyre], [.065 * f, RW, tyre], [.065 * f, RW - .075, tyre], [.05 * f, RW - .075, wheel], [.05 * f, .09, wheel], [.065 * f, .09, wheel], [.065 * f, 0, wheel]], 22, wheel);
        L('y', [x, sy * YC, .335], [[-.17 * f, 0], [-.17 * f, .10, wheel], [.17 * f, .10, wheel], [.17 * f, 0, dark]], 14, wheel);       // hub
      }
      L('y', [bx, sy * .93, .93], [[-.05 * f, 0], [-.05 * f, .08, tyre], [.05 * f, .08, tyre], [.05 * f, 0, wheel]], 12, wheel);        // roller carrier cap on the bogie top
    }
    for (const rx of [.87, -.61]) {
      M.box(rx - .06, rx + .06, sy > 0 ? .86 : -1.03, sy > 0 ? 1.03 : -.86, .86, 1.10, dark);                                           // return roller bracket
      L('y', [rx, sy * YC, .89], [[-.06 * f, 0], [-.06 * f, .16, tyre], [.06 * f, .16, tyre], [.06 * f, .08, wheel], [.09 * f, .08, wheel], [.09 * f, 0, wheel]], 18, wheel);
    }
    for (const [C, Rr, ns] of [[C1, .34, 13], [C2, .27, 8]]) {
      for (const o of [-.15, .15]) L('y', [C[0], sy * (YC + o), C[1]], [[-.04 * f, Rr - .05], [-.04 * f, Rr], [.04 * f, Rr], [.04 * f, Rr - .05]], 24, wheel);
      L('y', [C[0], sy * YC, C[1]], [[-.17 * f, 0], [-.17 * f, .10, wheel], [.17 * f, .10, wheel], [.17 * f, 0, dark]], 16, wheel);
      for (let q = 0; q < ns; q++) { const a = q * Math.PI * 2 / ns + .2, ca = Math.cos(a), sa = Math.sin(a), w = .022, r0 = .08, r1 = Rr - .03;
        extrudeXZ(M, [[C[0] + ca * r0 - sa * w, C[1] + sa * r0 + ca * w], [C[0] + ca * r1 - sa * w, C[1] + sa * r1 + ca * w], [C[0] + ca * r1 + sa * w, C[1] + sa * r1 - ca * w], [C[0] + ca * r0 + sa * w, C[1] + sa * r0 - ca * w]], sy * YC - .15, sy * YC + .15, wheel); }
    }
  }
  return M;
}

// ======================================================================
// M1 bulldozer kit for the Sherman (124 in straight blade, push arms, lift frame + hydraulic jack under an armoured cover)
// Dimensions follow the Britannica side view (scale ~193 px/m, sprocket hub at x = 2.40, z = .75): blade face at x = 4.07, cutting edge tip at x = 4.33,
// push arms along the outside of the tracks (z .31-.51) pivoting at x = -0.24..0.69 on the hull sides.
// ======================================================================
function addDozerBlade(M, P) {
  const hull = M.mat(P.hull, { spec: .08, noise: .8 }), dark = M.mat(P.dark, { spec: .05 }), steel = M.mat([86, 84, 72], { spec: .22, noise: 1.2 });
  const BW = 1.575, T = .07;                                                          // blade half-width (124 in wide) and plate thickness
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  // ---- mouldboard: three slabs following the curved face (vertical lower face, leaning top, rolled-back lip) ----
  const F = [[4.07, .26], [4.07, .98], [4.03, 1.30], [3.94, 1.41]];
  for (let i = 0; i < F.length - 1; i++) extrudeXZ(M, [F[i], F[i + 1], [F[i + 1][0] - T, F[i + 1][1]], [F[i][0] - T, F[i][1]]], -BW, BW, hull);
  // cutting-edge shoe: plough lip sloping down-forward to the ground + steel edge strip + bolt row
  extrudeXZ(M, [[4.30, .015], [4.33, .06], [4.10, .30], [4.01, .22]], -BW, BW, hull);
  extrudeXZ(M, [[4.335, 0], [4.37, .05], [4.325, .098], [4.28, .045]], -BW, BW, steel);
  for (let k = -7; k <= 7; k++) M.box(4.135, 4.175, k * .2 - .022, k * .2 + .022, .235, .262, dark);
  // top roll bar + back-face stiffening ribs (triangular gussets) + lower cross beam
  L('y', [3.93, 0, 1.40], [[-BW, 0], [-BW, .045], [BW, .045], [BW, 0]], 10, dark);
  for (const y of [-1.05, -.52, 0, .52, 1.05]) extrudeXZ(M, [[3.52, .27], [4.00, .27], [3.95, 1.26]], y - .03, y + .03, dark);
  M.box(3.17, 3.30, -BW + .02, BW - .02, .32, .46, dark);
  // floor plate between the arms (triangular in plan, trapezoid here) behind the lip
  loftXY(M, [[4.03, -1.12], [4.03, 1.12], [3.30, .60], [3.30, -.60]], [[4.03, -1.12], [4.03, 1.12], [3.30, .60], [3.30, -.60]], .20, .25, hull);
  // ---- end plates (large triangular side plates with a lightening slot) ----
  const EP = [[4.07, .26], [4.07, 1.34], [3.90, 1.41], [3.19, .62], [3.19, .31], [3.45, .25]];
  for (const sy of [-1, 1]) {
    extrudeXZ(M, EP, sy > 0 ? BW - .075 : -BW, sy > 0 ? BW : -BW + .075, hull);
    M.box(3.55, 3.88, sy > 0 ? BW - .003 : -BW - .003, sy > 0 ? BW + .003 : -BW + .003, .52, .76, dark);
    M.box(3.58, 3.85, sy > 0 ? BW - .006 : -BW - .002, sy > 0 ? BW + .002 : -BW + .006, .55, .73, steel);
  }
  // ---- push arms (box beams outside the tracks) + pivot brackets on the hull sides ----
  const BR = [[.69, .51], [.69, .36], [-.22, .34], [-.26, .60], [-.12, .84], [.30, .84]];
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? 1.355 : -1.52, yb = sy > 0 ? 1.52 : -1.355;
    M.box(.40, 3.22, ya, yb, .31, .51, hull);
    M.box(.40, 3.22, sy > 0 ? 1.52 : -1.54, sy > 0 ? 1.54 : -1.52, .335, .485, dark);          // arm outer reinforcement strip
    extrudeXZ(M, BR, sy > 0 ? 1.335 : -1.54, sy > 0 ? 1.54 : -1.335, hull);
    L('y', [.06, sy * 1.545, .60], [[0, 0], [0, .075], [sy * .035, .075], [sy * .035, .045], [sy * .05, .045], [sy * .05, 0]], 14, dark);   // pivot pin + cap
    for (const [bx, bz] of [[-.08, .46], [.20, .46], [.40, .68]]) L('y', [bx, sy * 1.545, bz], [[0, 0], [0, .022], [sy * .02, .022], [sy * .02, 0]], 8, dark);   // bolt heads
    M.box(.70, .78, sy * 1.43 - .06, sy * 1.43 + .06, .38, .49, dark);                         // arm / bracket joint block
  }
  // ---- lift frame: armoured cover (wedge) over the hydraulic jack, jack cylinder with collars, drawbar, hull mounts ----
  extrudeXZ(M, [[3.57, 1.27], [3.18, 1.52], [2.87, .69], [3.23, .69]], -.36, .36, hull);        // armoured cover wedge
  M.box(2.96, 3.17, -.19, .19, 1.30, 1.56, dark);                                                // cover top box (jack head)
  M.box(3.01, 3.12, -.15, .15, 1.34, 1.52, hull);
  bar(M, [3.02, 0, 1.46], [2.70, 0, .84], .13, steel);                                          // hydraulic jack cylinder
  bar(M, [2.90, 0, 1.22], [2.84, 0, 1.08], .19, dark);                                           // jack collar
  bar(M, [2.80, 0, 1.02], [2.76, 0, .94], .17, dark);
  bar(M, [2.62, 0, .70], [3.78, 0, .62], .13, dark);                                             // central drawbar (blade A-frame stem)
  for (const sy of [-1, 1]) {
    bar(M, [2.62, sy * .34, .62], [3.30, sy * .34, .90], .10, dark);                            // frame struts from the hull nose up to the cover
    M.box(2.50, 2.72, sy * .92 - .07, sy * .92 + .07, .52, .66, dark);                          // front hull mounting brackets
  }
  M.box(2.62, 2.74, -.30, .30, .58, .74, dark);
}
function buildFirefly(paint) { return buildSherman(paint, { firefly: true }); }
function buildShermanDozer(paint) { return buildSherman(paint, { howitzer: true, dozer: true }); }

// ======================================================================
// M4 (welded hull) Sherman carrying the T34 "Calliope" 60-tube 4.5 in rocket launcher ("Whizbang")
// Launcher geometry measured from the side view (~103 px/m): tube block 2.3 m long x 2.34 m wide, front up 5.7 deg, two rows x ten tube openings
// behind a recessed grid, fish-tail cheek plates at the muzzle end, rear support posts + trunnion blocks, elevating arm clamped to the 75 mm gun barrel (M4 turret / M34 mantlet).
// ======================================================================
function addCalliope(M, P) {
  const hull = M.mat(P.hull, { spec: .08, noise: .8 }), dark = M.mat(P.dark, { spec: .05 }), steel = M.mat([86, 84, 72], { spec: .22, noise: 1.2 }), bore = M.mat([10, 12, 14], { shadow: false, noise: 0 });
  const L = (ax, o, prof, seg, m) => M.lathe(ax, o, prof, seg, m);
  const XB = .96, XF = 1.13, XR = -1.20, WY = 1.17, XG = .945;                           // recessed tube face, frame front, rear end, half-width, dark face
  const zt = x => 3.95 - .10 * (XF - x), zb = x => 3.29 - .047 * (XF - x), zm = x => (zt(x) + zb(x)) / 2;   // top / bottom / mid heights of the tilted block
  extrudeXZ(M, [[XB, zb(XB)], [XR, zb(XR)], [XR, zt(XR)], [XB, zt(XB)]], -WY, WY, hull);       // tube block
  M.box(XG, XB + .004, -WY + .06, WY - .06, zb(XB) + .06, zt(XB) - .06, bore);                  // dark tube openings face
  // front frame: top / bottom / middle bars, two end posts and nine tube dividers
  extrudeXZ(M, [[XG, zt(XG) - .07], [XF, zt(XF) - .07], [XF, zt(XF)], [XG, zt(XG)]], -WY, WY, hull);
  extrudeXZ(M, [[XG, zb(XG)], [XF, zb(XF)], [XF, zb(XF) + .07], [XG, zb(XG) + .07]], -WY, WY, hull);
  extrudeXZ(M, [[XG, zm(XG) - .018], [XF, zm(XF) - .018], [XF, zm(XF) + .018], [XG, zm(XG) + .018]], -WY + .05, WY - .05, hull);
  const vq = [[XG, zb(XG) + .07], [XF, zb(XF) + .07], [XF, zt(XF) - .07], [XG, zt(XG) - .07]], w = .1905, d = .035;
  extrudeXZ(M, vq, -WY, -WY + .06, hull); extrudeXZ(M, vq, WY - .06, WY, hull);
  for (let j = 1; j <= 9; j++) { const y0 = -WY + .06 + j * (w + d) - d; extrudeXZ(M, vq, y0, y0 + d, hull); }
  // top cover plate with three stiffener ribs, dark under-plate and the elevating rack strip
  extrudeXZ(M, [[XF, zt(XF)], [XR - .02, zt(XR - .02)], [XR - .02, zt(XR - .02) + .035], [XF, zt(XF) + .035]], -WY - .02, WY + .02, hull);
  for (const y of [-.80, 0, .80]) extrudeXZ(M, [[XF - .12, zt(XF - .12) + .035], [XR + .10, zt(XR + .10) + .035], [XR + .10, zt(XR + .10) + .062], [XF - .12, zt(XF - .12) + .062]], y - .045, y + .045, hull);
  extrudeXZ(M, [[XB, zb(XB) - .035], [XR, zb(XR) - .035], [XR, zb(XR)], [XB, zb(XB)]], -WY + .03, WY - .03, dark);
  extrudeXZ(M, [[.95, zb(.95) - .075], [-.40, zb(-.40) - .075], [-.40, zb(-.40) - .035], [.95, zb(.95) - .035]], -.05, .05, steel);
  // fish-tail cheek plates (two lobes) at the muzzle end of both sides
  for (const sy of [-1, 1]) {
    const ya = sy > 0 ? WY - .05 : -WY - .02, yb = sy > 0 ? WY + .02 : -WY + .05;
    extrudeXZ(M, [[XF - .02, zt(XF)], [1.50, 4.00], [1.50, 3.66], [1.30, 3.58], [XF - .02, 3.54]], ya, yb, hull);
    extrudeXZ(M, [[XF - .02, 3.49], [1.30, 3.45], [1.46, 3.37], [1.46, 3.27], [XF - .02, zb(XF)]], ya, yb, hull);
    // rear support post, trunnion block and pivot cap
    const pa = sy > 0 ? 1.00 : -1.14, pb = sy > 0 ? 1.14 : -1.00, ta = sy > 0 ? .98 : -1.22, tb = sy > 0 ? 1.22 : -.98;
    M.box(-.95, -.77, pa, pb, 1.66, 3.04, hull);
    extrudeXZ(M, [[-.57, 2.94], [-1.17, 2.94], [-1.17, zb(-1.17) + .01], [-.57, zb(-.57) + .01]], ta, tb, hull);
    L('y', [-.88, sy * (WY - .005), 3.49], [[0, 0], [0, .075], [sy * .035, .075], [sy * .035, 0]], 14, dark);
    M.box(-1.10, -.62, sy * 1.23 - .02, sy * 1.23 + .02, 3.02, 3.14, dark);
  }
  // elevating arm from the launcher cradle down to a clamp on the gun barrel
  extrudeXZ(M, [[.74, 3.30], [1.02, 3.30], [1.38, 2.28], [1.12, 2.28]], -.19, .19, hull);
  M.box(.68, 1.08, -.23, .23, 3.18, 3.33, dark);
  L('x', [1.28, 0, 2.16], [[0, 0], [0, .155], [.32, .155], [.32, 0]], 20, dark);
}
function buildWhizbang(paint) { return buildSherman(paint, { calliope: true }); }

export const VEHICLES = {
  sherman: buildSherman, firefly: buildFirefly, easyeight: buildEasyEight, shermandozer: buildShermanDozer, whizbang: buildWhizbang,
  m24: buildM24, m31: buildM31, jeep: buildJeep, m29: buildM29, m3ht: P => buildM3HT(P, 'm3'), m3ht_assault: P => buildM3HT(P, 'assault'), m16: P => buildM3HT(P, 'm16'), m3gmc: P => buildM3HT(P, 'gmc'),
  m3amb: buildM3Amb, m18: buildM18, m8grey: buildM8Grey, m7: P => buildM7(P), m7_kangaroo: P => buildM7(P, { kangaroo: true }),
  tiger: buildTiger2, panther: buildPanther2, pz4: buildPanzer4b, pz4cmd: P => buildPanzer4b(P, { cmd: true }), brummbar: buildBrummbar,
  stug3g: buildStuG3G, stug3d: buildStuG3D, marder3m: buildMarder3M, marder3h: buildMarder3H, wespe: buildWespe, hummel: buildHummel, nashorn: buildNashorn, bergepanther: buildBergepanther,
  sdkfz251: buildSdKfz251, flamm251: P => buildSdKfz251(P, { flamm: true }), stuka251: P => buildSdKfz251(P, { stuka: true }), stummel: P => buildSdKfz251D(P, 'stummel'), amb251: P => buildSdKfz251D(P, 'amb'), sdkfz221: P => buildSdKfz221(P),
  wanze: buildWanze, blitz: P => buildOpelBlitz(P, false), blitzamb: P => buildOpelBlitz(P, true), sdkfz2: buildSdKfz2,
  pz3l: P => buildPanzer3L(P), pz3l_flame: P => buildPanzer3L(P, true), sdkfz231: P => buildSdKfz231(P), sdkfz232: P => buildSdKfz231(P, true), m3grant: P => buildM3Medium(P),
};

// shared with the builders drawn from blueprints (blueprint-vehicles.js)
export { v112Mats, extrudeXZ, v5Loft, v5Rod, v5Track, v5RoadWheel, v5Tyre, v5Stack, v5Hull2, v112Sprocket, pnRadial };
