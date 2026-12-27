// The bake engine (D7-2a, ported from v214's TankBaker, legacy/js/0340_17e_models-1-…): a small z-buffer renderer that
// turns a triangle mesh into a lit sprite for one direction — shadow map, soft sky light, material noise and ground
// dirt, ambient occlusion, a warm rim along the upper silhouette and a projected ground shadow (docs/art-direction.md
// §4.1, §5.1, §5.3). No outline (§4.1: gradient and rim instead). Shared by figures and vehicles.
// Model space in metres: x forward, y left, z up, origin on the ground under the model's centre (v214's convention, so
// its vehicle models port unchanged).

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const neg = a => [-a[0], -a[1], -a[2]];


/** A triangle mesh: positions, per-vertex normals, optional per-vertex colours (C, -1 = the material's) and a material per triangle. */
export class Mesh {
  constructor() { this.P = []; this.N = []; this.C = []; this.M = []; this.G = []; this.grp = 0; this.mats = []; this.UV = []; }   // G: per-triangle part (1 = turret, set by grp while building)
  /**
   * A material: { c: [r, g, b] albedo, spec, dirt (ground dirt 0–1), noise (surface variation), shadow (casts), recv (takes
   * cast shadows and AO), soft (no inner edge line: foliage), tex? }. tex = { w, h, sx, sy (metres per tile), idx (colour index per pixel), pal ([r, g, b] per
   * index) }: a pattern repeated mirrored over the triangles' uv (metres), the pixel's colour × pal / 200.
   */
  mat(rgb, o) { this.mats.push({ c: rgb, spec: 0, dirt: 1, shadow: true, noise: 1, ...o }); return this.mats.length - 1; }
  /** ca, cb, cc: optional vertex colours [r, g, b] (imported figures); without them the material's colour is used. uv: [u, v] × 3 in metres, for a patterned material. */
  tri(a, b, c, na, nb, nc, m, ca, cb, cc, uv) {   // plain pushes: spreading is the slowest part of building a figure
    const { P, N, C } = this;
    if (uv) this.UV[this.M.length] = uv;
    P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); N.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    if (ca) C.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]); else C.push(-1, -1, -1, -1, -1, -1, -1, -1, -1);
    this.M.push(m); this.G.push(this.grp);
  }
  /** A flat quad; its normal points away from `inside` (a point inside the solid). */
  quad(a, b, c, d, m, inside) {
    let n = nrm(cross(sub(b, a), sub(d, a)));
    if (inside && dot(n, sub([(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4], inside)) < 0) n = neg(n);
    this.tri(a, b, c, n, n, n, m); this.tri(a, c, d, n, n, n, m);
  }
  box(x0, x1, y0, y1, z0, z1, m) {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], m, c); this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], m, c);
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], m, c); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], m, c);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], m, c); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], m, c);
  }
  /** Append mesh m's triangles turned by R (3 × 3, row-major) and moved by t (a carried gun on a soldier, a vehicle's riders). */
  add(m, R, t) {
    const k = this.mats.length, r = (A, i) => [0, 1, 2].map(e => R[e * 3] * A[i] + R[e * 3 + 1] * A[i + 1] + R[e * 3 + 2] * A[i + 2]), at = i => r(m.P, i).map((x, e) => x + t[e]);
    this.mats.push(...m.mats);
    const col = i => (m.C[i] === undefined || m.C[i] < 0 ? undefined : m.C.slice(i, i + 3));   // vertex colours (a figure) and pattern uv kept
    for (let j = 0; j < m.M.length; j++) { const i = j * 9; this.tri(at(i), at(i + 3), at(i + 6), r(m.N, i), r(m.N, i + 3), r(m.N, i + 6), m.M[j] + k, col(i), col(i + 3), col(i + 6), m.UV[j]); }
  }
  /** Stretched k times upward in place (a building grown to the human scale on its own footprint); normals follow. */
  taller(k) {
    for (let i = 0; i < this.P.length; i += 3) {
      this.P[i + 2] *= k;
      const n = nrm([this.N[i], this.N[i + 1], this.N[i + 2] / k]);
      this.N[i] = n[0]; this.N[i + 1] = n[1]; this.N[i + 2] = n[2];
    }
    return this;
  }
  /** A copy cut at height z, only what is above it (a turret crewman: his legs stand in the hull, which the turret sprite would not hide). */
  above(z) {
    const o = new Mesh(), mix = (a, b, t) => a && a.map((x, e) => x + (b[e] - x) * t), A = (X, i) => [X[i], X[i + 1], X[i + 2]];
    o.mats = this.mats;
    for (let j = 0; j < this.M.length; j++) {
      const i = j * 9, uv = this.UV[j], keep = [];
      const v = [0, 1, 2].map(k => ({ p: A(this.P, i + k * 3), n: A(this.N, i + k * 3), c: this.C[i + k * 3] < 0 ? undefined : A(this.C, i + k * 3), uv: uv && uv.slice(k * 2, k * 2 + 2) }));
      v.forEach((a, k) => {   // walk the edges: keep the corners above, add a corner where an edge crosses z
        const b = v[(k + 1) % 3], t = (z - a.p[2]) / (b.p[2] - a.p[2]);
        if (a.p[2] >= z) keep.push(a);
        if ((a.p[2] >= z) !== (b.p[2] >= z)) keep.push({ p: mix(a.p, b.p, t), n: nrm(mix(a.n, b.n, t)), c: mix(a.c, b.c, t), uv: mix(a.uv, b.uv, t) });
      });
      for (let k = 1; k + 1 < keep.length; k++) {
        const [a, b, c] = [keep[0], keep[k], keep[k + 1]];
        o.tri(a.p, b.p, c.p, a.n, b.n, c.n, this.M[j], a.c, b.c, c.c, uv && [...a.uv, ...b.uv, ...c.uv]);
      }
    }
    return o;
  }
  /** A six-sided solid from 8 corners: the bottom 4 around, then the top 4 in the same order (beams, tapered blocks). */
  hex8(p, m) {
    const c = [0, 1, 2].map(k => p.reduce((s, q) => s + q[k], 0) / 8);
    this.quad(p[0], p[1], p[2], p[3], m, c); this.quad(p[4], p[5], p[6], p[7], m, c);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(p[i], p[j], p[j + 4], p[i + 4], m, c); }
  }
  /** A convex side profile [[x, z], …] extruded across y0 … y1 (hulls, turrets, shields), flat faces. */
  prismXZ(profile, y0, y1, m) {
    const n = profile.length, c = [profile.reduce((s, p) => s + p[0], 0) / n, (y0 + y1) / 2, profile.reduce((s, p) => s + p[1], 0) / n];
    const at = (p, y) => [p[0], y, p[1]];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(at(profile[i], y0), at(profile[j], y0), at(profile[j], y1), at(profile[i], y1), m, c); }
    for (const y of [y0, y1]) for (let i = 1; i + 1 < n; i++) { const a = at(profile[0], y), b = at(profile[i], y), d = at(profile[i + 1], y), f = nrm(cross(sub(b, a), sub(d, a))), nn = dot(f, sub(a, c)) < 0 ? neg(f) : f; this.tri(a, b, d, nn, nn, nn, m); }
  }
  /** Surface of revolution around `axis` ('x' | 'y' | 'z') through o; prof = [[t along the axis, radius, material?], …]. */
  lathe(axis, o, prof, seg, defMat) {
    const AX = axis === 'x' ? [1, 0, 0] : axis === 'y' ? [0, 1, 0] : [0, 0, 1], U = axis === 'x' ? [0, 1, 0] : axis === 'y' ? [0, 0, 1] : [1, 0, 0], W = axis === 'x' ? [0, 0, 1] : axis === 'y' ? [1, 0, 0] : [0, 1, 0];
    const pos = (t, r, cs, sn) => [0, 1, 2].map(k => o[k] + AX[k] * t + (U[k] * cs + W[k] * sn) * r), nor = (na, nr, cs, sn) => [0, 1, 2].map(k => AX[k] * na + (U[k] * cs + W[k] * sn) * nr);
    for (let i = 0; i < prof.length - 1; i++) {
      const [t0, r0] = prof[i], [t1, r1] = prof[i + 1], m = prof[i + 1][2] ?? defMat, dt = t1 - t0, dr = r1 - r0, L = Math.hypot(dt, dr);
      if (L < 1e-9) continue;
      const na = -dr / L, nr = dt / L;
      for (let j = 0; j < seg; j++) {
        const a0 = (j / seg) * 2 * Math.PI, a1 = ((j + 1) / seg) * 2 * Math.PI, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const A = pos(t0, r0, c0, s0), B = pos(t1, r1, c0, s0), C = pos(t1, r1, c1, s1), D = pos(t0, r0, c1, s1), n0 = nor(na, nr, c0, s0), n1 = nor(na, nr, c1, s1);
        this.tri(A, B, C, n0, n0, n1, m); this.tri(A, C, D, n0, n1, n1, m);
      }
    }
  }
  // prismXY, rectZ, belt: v214 TankBaker Mesh methods, unchanged (its vehicles call them: vehicles.js)
  prismXY(poly, z0, z1, m) {
    const n = poly.length; let cx = 0, cy = 0; poly.forEach(p => { cx += p[0] / n; cy += p[1] / n; });
    const fn = poly.map((a, i) => { const b = poly[(i + 1) % n]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; } return [nx, ny]; });
    const vn = (i, e) => { const f0 = fn[(i - 1 + n) % n], f1 = fn[i]; if (f0[0] * f1[0] + f0[1] * f1[1] > 0.8) { const x = f0[0] + f1[0], y = f0[1] + f1[1], l = Math.hypot(x, y); return [x / l, y / l, 0]; } return [fn[e][0], fn[e][1], 0]; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = poly[i], b = poly[j], na = vn(i, i), nb = vn(j, i);
      this.tri([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], na, nb, nb, m); this.tri([a[0], a[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], na, nb, na, m);
      this.tri([cx, cy, z1], [a[0], a[1], z1], [b[0], b[1], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], m);
      this.tri([cx, cy, z0], [a[0], a[1], z0], [b[0], b[1], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1], m);
    }
  }
  // rectangle in XY rotated by `ang`, extruded along Z
  rectZ(cx, cy, ang, len, wid, z0, z1, m) {
    const c = Math.cos(ang), s = Math.sin(ang), h = [[len / 2, wid / 2], [len / 2, -wid / 2], [-len / 2, -wid / 2], [-len / 2, wid / 2]];
    this.prismXY(h.map(([a, b]) => [cx + a * c - b * s, cy + a * s + b * c]), z0, z1, m);
  }
  // hollow loop (track belt): outer/inner = [[x,z],…] same length, extruded along Y
  belt(outer, inner, y0, y1, m) {
    const n = outer.length; let cx = 0, cz = 0; outer.forEach(p => { cx += p[0] / n; cz += p[1] / n; });
    const fn = outer.map((a, i) => { const b = outer[(i + 1) % n]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * ((a[0] + b[0]) / 2 - cx) + nz * ((a[1] + b[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; } return [nx, nz]; });
    const vn = (i, e) => { const f0 = fn[(i - 1 + n) % n], f1 = fn[i]; if (f0[0] * f1[0] + f0[1] * f1[1] > 0.8) { const x = f0[0] + f1[0], z = f0[1] + f1[1], l = Math.hypot(x, z); return [x / l, z / l]; } return fn[e]; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, oa = outer[i], ob = outer[j], ia = inner[i], ib = inner[j];
      const na = vn(i, i), nb = vn(j, i);
      for (const [ya, yb] of [[y0, y1]]) {
        // outer wall
        this.tri([oa[0], ya, oa[1]], [ob[0], ya, ob[1]], [ob[0], yb, ob[1]], [na[0], 0, na[1]], [nb[0], 0, nb[1]], [nb[0], 0, nb[1]], m);
        this.tri([oa[0], ya, oa[1]], [ob[0], yb, ob[1]], [oa[0], yb, oa[1]], [na[0], 0, na[1]], [nb[0], 0, nb[1]], [na[0], 0, na[1]], m);
        // inner wall (faces the hollow)
        this.tri([ia[0], ya, ia[1]], [ib[0], ya, ib[1]], [ib[0], yb, ib[1]], [-na[0], 0, -na[1]], [-nb[0], 0, -nb[1]], [-nb[0], 0, -nb[1]], m);
        this.tri([ia[0], ya, ia[1]], [ib[0], yb, ib[1]], [ia[0], yb, ia[1]], [-na[0], 0, -na[1]], [-nb[0], 0, -nb[1]], [-na[0], 0, -na[1]], m);
      }
      // side faces (±Y)
      this.tri([oa[0], y0, oa[1]], [ob[0], y0, ob[1]], [ib[0], y0, ib[1]], [0, -1, 0], [0, -1, 0], [0, -1, 0], m); this.tri([oa[0], y0, oa[1]], [ib[0], y0, ib[1]], [ia[0], y0, ia[1]], [0, -1, 0], [0, -1, 0], [0, -1, 0], m);
      this.tri([oa[0], y1, oa[1]], [ob[0], y1, ob[1]], [ib[0], y1, ib[1]], [0, 1, 0], [0, 1, 0], [0, 1, 0], m); this.tri([oa[0], y1, oa[1]], [ib[0], y1, ib[1]], [ia[0], y1, ia[1]], [0, 1, 0], [0, 1, 0], [0, 1, 0], m);
    }
  }
}

/** The map camera for the bake: the world turned az (rad), seen from elev (rad) above the ground (renderer.project). */
export function viewFor(az, elev) {
  const ca = Math.cos(az), sa = Math.sin(az), se = Math.sin(elev), ce = Math.cos(elev);
  return { a1: ca, a2: -sa, b1: sa * se, b2: ca * se, b3: ce, d1: sa * ce, d2: ca * ce, d3: se };
}

/** Bake Rig A's key light, fixed to the camera: from the upper left, a little toward the viewer (§5.1). */
export function lightFor(az) {
  const ca = Math.cos(az), sa = Math.sin(az), lr = -0.62, lv = 0.26, lz = 0.74;
  return nrm([lr * ca + lv * sa, -lr * sa + lv * ca, lz]);
}

/** Pixel of a tile n px across at x tiles, the tile mirrored every other repeat. */
const mirror = (x, n) => { const k = ((Math.floor(x * n) % (2 * n)) + 2 * n) % (2 * n); return k < n ? k : 2 * n - 1 - k; };

function raster(SC, nt, w, h, zb, idb) {
  for (let t = 0; t < nt; t++) {
    const i = t * 9, x0 = SC[i], y0 = SC[i + 1], z0 = SC[i + 2], x1 = SC[i + 3], y1 = SC[i + 4], z1 = SC[i + 5], x2 = SC[i + 6], y2 = SC[i + 7], z2 = SC[i + 8];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-7) continue;
    const inv = 1 / area, xa = Math.max(0, Math.floor(Math.min(x0, x1, x2) - 0.5)), xb = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2) + 0.5));
    const ya = Math.max(0, Math.floor(Math.min(y0, y1, y2) - 0.5)), yb = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2) + 0.5));
    for (let y = ya; y <= yb; y++) {
      const py = y + 0.5;
      for (let x = xa; x <= xb; x++) {
        const px = x + 0.5, w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * inv, w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * inv, w2 = 1 - w0 - w1;
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        const z = w0 * z0 + w1 * z1 + w2 * z2, k = y * w + x;
        if (z > zb[k]) { zb[k] = z; if (idb) idb[k] = t; }
      }
    }
  }
}
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const vnoise = (x, y, z) => {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), sx), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), sx), sy), l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), sx), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), sx), sy), sz);
};

/**
 * Render a mesh at heading `yaw` (rad, the model's forward on screen with the map's turn included). o = { yaw, S (px per
 * metre), ss (supersampling), W, H (px), px, py (the model origin in px), view, L }. Pure: typed arrays in, an RGBA image
 * W·ss × H·ss out. → { img, BW, BH, WP (world positions per triangle vertex), nt, zb }
 */
export function renderMesh(mesh, o) {
  const { yaw, S, ss, W, H, px, py, view, L } = o, BW = W * ss, BH = H * ss, SB = S * ss, c = Math.cos(yaw), s = Math.sin(yaw), nt = mesh.M.length;
  const SC = new Float32Array(nt * 9), WP = new Float32Array(nt * 9), WN = new Float32Array(nt * 9);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const i = t * 9 + k * 3, X = mesh.P[i], Y = -mesh.P[i + 1], Z = mesh.P[i + 2], wx = X * c - Y * s, wy = X * s + Y * c;
    WP[i] = wx; WP[i + 1] = wy; WP[i + 2] = Z;
    const nx = mesh.N[i], ny = -mesh.N[i + 1];
    WN[i] = nx * c - ny * s; WN[i + 1] = nx * s + ny * c; WN[i + 2] = mesh.N[i + 2];
    SC[i] = (view.a1 * wx + view.a2 * wy) * SB + px * ss; SC[i + 1] = (view.b1 * wx + view.b2 * wy - view.b3 * Z) * SB + py * ss; SC[i + 2] = view.d1 * wx + view.d2 * wy + view.d3 * Z;
  }
  const zb = new Float32Array(BW * BH).fill(-1e9), idb = new Int32Array(BW * BH).fill(-1);
  raster(SC, nt, BW, BH, zb, idb);
  // shadow map, orthographic along the light
  const up = Math.abs(L[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1], e1 = nrm(cross(L, up)), e2 = cross(L, e1), SL = new Float32Array(nt * 9);
  let mn1 = 1e9, mx1 = -1e9, mn2 = 1e9, mx2 = -1e9;
  const along = (i, e) => WP[i] * e[0] + WP[i + 1] * e[1] + WP[i + 2] * e[2];
  for (let i = 0; i < nt * 9; i += 3) { const a = along(i, e1), b = along(i, e2); if (a < mn1) mn1 = a; if (a > mx1) mx1 = a; if (b < mn2) mn2 = b; if (b > mx2) mx2 = b; }
  const SW = Math.ceil((mx1 - mn1) * SB) + 4, SH = Math.ceil((mx2 - mn2) * SB) + 4;
  for (let i = 0; i < nt * 9; i += 3) { SL[i] = (along(i, e1) - mn1) * SB + 2; SL[i + 1] = (along(i, e2) - mn2) * SB + 2; SL[i + 2] = along(i, L); }
  const sm = new Float32Array(SW * SH).fill(-1e9);
  raster(SL, nt, SW, SH, sm, null);
  // shade: sky (hemisphere) + key light with 3×3 PCF shadows, material noise, dirt toward the ground, a soft specular
  const V = nrm([view.d1, view.d2, view.d3]), Hh = nrm([L[0] + V[0], L[1] + V[1], L[2] + V[2]]), img = new Float32Array(BW * BH * 4), cov = new Uint8Array(BW * BH);
  for (let k = 0; k < BW * BH; k++) {
    const t = idb[k];
    if (t < 0) continue;
    cov[k] = 1;
    const i = t * 9, x0 = SC[i], y0 = SC[i + 1], x1 = SC[i + 3], y1 = SC[i + 4], x2 = SC[i + 6], y2 = SC[i + 7];
    const inv = 1 / ((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)), X = (k % BW) + 0.5, Y = ((k / BW) | 0) + 0.5;
    const w0 = ((x1 - X) * (y2 - Y) - (x2 - X) * (y1 - Y)) * inv, w1 = ((x2 - X) * (y0 - Y) - (x0 - X) * (y2 - Y)) * inv, w2 = 1 - w0 - w1;
    let nx = w0 * WN[i] + w1 * WN[i + 3] + w2 * WN[i + 6], ny = w0 * WN[i + 1] + w1 * WN[i + 4] + w2 * WN[i + 7], nz = w0 * WN[i + 2] + w1 * WN[i + 5] + w2 * WN[i + 8];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    if (nx * V[0] + ny * V[1] + nz * V[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const wx = w0 * WP[i] + w1 * WP[i + 3] + w2 * WP[i + 6], wy = w0 * WP[i + 1] + w1 * WP[i + 4] + w2 * WP[i + 7], wz = w0 * WP[i + 2] + w1 * WP[i + 5] + w2 * WP[i + 8];
    const m = mesh.mats[mesh.M[t]], mX = wx * c + wy * s, mY = wx * s - wy * c;   // model-space position: the noise sticks to the model
    const lsx = (wx * e1[0] + wy * e1[1] + wz * e1[2] - mn1) * SB + 2, lsy = (wx * e2[0] + wy * e2[1] + wz * e2[2] - mn2) * SB + 2, ld = wx * L[0] + wy * L[1] + wz * L[2];
    const ndl = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), bias = 0.035 + 0.07 * (1 - ndl);
    let lit = 0, cnt = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const sx = (lsx | 0) + dx, sy = (lsy | 0) + dy; cnt++; if (sx < 0 || sy < 0 || sx >= SW || sy >= SH || sm[sy * SW + sx] <= ld + bias) lit++; }
    const vis = m.recv === false ? 1 : lit / cnt, diff = ndl * vis, hemi = 0.5 + 0.5 * nz, ar = 0.30 + 0.26 * hemi, ag = 0.31 + 0.29 * hemi, ab = 0.32 + 0.36 * hemi;
    const f = 1 + ((vnoise(mX * 7, mY * 7, wz * 7) - 0.5) * 0.2 + (vnoise(mX * 23, mY * 23, wz * 23) - 0.5) * 0.12) * m.noise;
    const C = mesh.C, vc = C[i] >= 0;
    let r = (vc ? w0 * C[i] + w1 * C[i + 3] + w2 * C[i + 6] : m.c[0]) * f, g = (vc ? w0 * C[i + 1] + w1 * C[i + 4] + w2 * C[i + 7] : m.c[1]) * f, b = (vc ? w0 * C[i + 2] + w1 * C[i + 5] + w2 * C[i + 8] : m.c[2]) * f;
    const uv = m.tex && mesh.UV[t];
    if (uv) {   // the pattern's pixel, repeated mirrored so the tile has no seams
      const T = m.tex, p = T.pal[T.idx[mirror((w0 * uv[1] + w1 * uv[3] + w2 * uv[5]) / T.sy, T.h) * T.w + mirror((w0 * uv[0] + w1 * uv[2] + w2 * uv[4]) / T.sx, T.w)]];
      r *= p[0] / 200; g *= p[1] / 200; b *= p[2] / 200;
    }
    const dirt = Math.max(0, Math.min(1, (0.95 - wz) / 0.95)) * 0.42 * m.dirt;
    r += (92 - r) * dirt; g += (78 - g) * dirt; b += (60 - b) * dirt;
    const sp = m.spec ? Math.pow(Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]), 28) * m.spec * vis : 0, o4 = k * 4;
    img[o4] = r * (ar + diff * 0.98) + sp * 255; img[o4 + 1] = g * (ag + diff * 0.91) + sp * 250; img[o4 + 2] = b * (ab + diff * 0.8) + sp * 240; img[o4 + 3] = 255;
  }
  // screen-space ambient occlusion (world-sized) and inner depth edges (a 1.5 px line, whatever the scale)
  const R = Math.max(2, Math.round(0.2 * SB)), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]], ed = Math.max(1, Math.round(1.5 * ss));
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const k = y * BW + x;
    const mat = cov[k] && mesh.mats[mesh.M[idb[k]]];
    if (!mat || mat.recv === false) continue;
    const z = zb[k], lines = !mat.soft;   // a soft material (foliage) takes the occlusion but no inner edge line: leaf clumps are no hard edges
    let occ = 0, edge = 0;
    for (const [dx, dy] of dirs) {
      const xx = Math.round(x + dx * R), yy = Math.round(y + dy * R);
      if (xx >= 0 && yy >= 0 && xx < BW && yy < BH) { const dz = zb[yy * BW + xx] - z; if (dz > 0.03 && dz < 0.9) occ += Math.min(1, dz / 0.35); }
      const xe = Math.round(x + dx * ed), ye = Math.round(y + dy * ed);
      if (lines && xe >= 0 && ye >= 0 && xe < BW && ye < BH && cov[ye * BW + xe] && z - zb[ye * BW + xe] > 0.16) edge = 1;
    }
    const fct = Math.max(0.35, 1 - occ / 8) * (edge ? 0.6 : 1), k4 = k * 4;
    img[k4] *= fct; img[k4 + 1] *= fct; img[k4 + 2] *= fct;
  }
  return { img: Uint8ClampedArray.from(img), BW, BH, WP, nt, zb };   // clamped once, after the occlusion: a lit face clipped earlier lost its hue
}

/**
 * One sprite: the mesh at heading `yaw` (rad), seen from `pitch` (deg) at `scale` px per metre, with its ground shadow
 * and the rim; sized to fit. makeCanvas(w, h) → canvas. → { canvas, ox, oy } (the model origin inside the canvas)
 */
export function bakeSprite(mesh, { yaw, pitch, scale, makeCanvas, shadow = true, rim = 0.32, ss = 2 }) {
  const view = viewFor(0, (pitch * Math.PI) / 180), L = lightFor(0), c = Math.cos(yaw), s = Math.sin(yaw);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < mesh.P.length; i += 3) {   // bounds of the model and of its shadow on the ground
    const X = mesh.P[i], Y = -mesh.P[i + 1], Z = mesh.P[i + 2], wx = X * c - Y * s, wy = X * s + Y * c, q = Math.max(0, Z) / L[2];   // under the ground casts nothing (a pit's inside)
    for (let k = 0; k < 2; k++) {
      const ax = k ? wx - L[0] * q : wx, ay = k ? wy - L[1] * q : wy, az = k ? 0 : Z;
      const sx = (view.a1 * ax + view.a2 * ay) * scale, sy = (view.b1 * ax + view.b2 * ay - view.b3 * az) * scale;
      if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
    }
  }
  const W = Math.ceil(x1 - x0) + 6, H = Math.ceil(y1 - y0) + 6, px = 3 - Math.floor(x0), py = 3 - Math.floor(y0);
  const { img, BW, BH, WP, nt } = renderMesh(mesh, { yaw, S: scale, ss, W, H, px, py, view, L });
  const big = makeCanvas(BW, BH);
  big.getContext('2d').putImageData(new ImageData(img, BW, BH), 0, 0);
  const canvas = makeCanvas(W, H), ctx = canvas.getContext('2d');
  if (shadow) {   // the casting triangles flattened onto the ground along the light (rasterised, grown 1 px), softened by a down- and up-scale
    const SG = new Float32Array(nt * 9);
    let n = 0;
    for (let t = 0; t < nt; t++) {
      if (!mesh.mats[mesh.M[t]].shadow) continue;
      for (let k = 0; k < 3; k++) {
        const i = t * 9 + k * 3, q = Math.max(0, WP[i + 2]) / L[2], X = WP[i] - L[0] * q, Y = WP[i + 1] - L[1] * q, o = n * 9 + k * 3;
        SG[o] = (view.a1 * X + view.a2 * Y) * scale + px; SG[o + 1] = (view.b1 * X + view.b2 * Y) * scale + py;
      }
      n++;
    }
    const zb = new Float32Array(W * H).fill(-1e9), mask = new Uint8ClampedArray(W * H * 4);
    raster(SG, n, W, H, zb, null);
    const on = k => zb[k] > -1e8;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (on(k) || (x > 0 && on(k - 1)) || (x < W - 1 && on(k + 1)) || (y > 0 && on(k - W)) || (y < H - 1 && on(k + W))) mask[k * 4 + 3] = 255;
    }
    const sh = makeCanvas(W, H);
    sh.getContext('2d').putImageData(new ImageData(mask, W, H), 0, 0);
    const sm = makeCanvas(Math.max(1, W >> 2), Math.max(1, H >> 2)), smc = sm.getContext('2d');
    smc.imageSmoothingEnabled = true; smc.drawImage(sh, 0, 0, sm.width, sm.height);
    ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 0.46; ctx.drawImage(sm, 0, 0, W, H); ctx.globalAlpha = 0.22; ctx.drawImage(sh, 0, 0); ctx.globalAlpha = 1;
  }
  withRim(ctx, big, W, H, rim, Math.max(1, Math.round(scale / 20)), makeCanvas);
  return { canvas, ox: px, oy: py };
}

/** The supersampled render `big` scaled down onto ctx (W × H), then the warm sky rim: the model minus itself shifted down d px leaves its upper edges. */
function withRim(ctx, big, W, H, rim, d, makeCanvas) {
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(big, 0, 0, W, H);
  if (rim <= 0) return;
  const rc = makeCanvas(W, H), rg = rc.getContext('2d');
  rg.imageSmoothingEnabled = true; rg.drawImage(big, 0, 0, W, H); rg.globalCompositeOperation = 'destination-out'; rg.drawImage(big, 0, d, W, H);
  rg.globalCompositeOperation = 'source-in'; rg.fillStyle = '#fff7e6'; rg.fillRect(0, 0, W, H);
  ctx.globalAlpha = rim; ctx.drawImage(rc, 0, 0); ctx.globalAlpha = 1;
}

// The unit card portrait (docs/character-design.md §5): head and shoulders, three-quarter turn toward the key light, eye level.
export const BUST = { W: 320, H: 400, yaw: Math.PI / 2 + 0.6, elev: 0.06, span: 0.62, crown: 0.26 };

/**
 * Camera for a bust: `head` (the head bone's base, model space) centred across, `crown` m above it just under the top
 * edge, `span` m of the figure down from there filling the height (a raised weapon or antenna never moves the frame).
 * → renderMesh options { yaw, S, W, H, px, py, view, L }
 */
export function bustFrame(head, { W, H, yaw, elev, span, crown } = BUST) {
  const view = viewFor(0, elev), c = Math.cos(yaw), s = Math.sin(yaw), S = (H * 0.94) / span;
  const [X, Y, Z] = [head[0], -head[1], head[2]], wx = X * c - Y * s, wy = X * s + Y * c;
  return { yaw, S, W, H, px: W / 2 - (view.a1 * wx + view.a2 * wy) * S, py: H * 0.04 - (view.b1 * wx + view.b2 * wy - view.b3 * (Z + crown)) * S, view, L: lightFor(0) };
}

/** The bust baked at 2× and scaled to W × H on a transparent canvas (the card puts it on the faction plate). makeCanvas(w, h) → canvas */
export function bakeBust(mesh, head, makeCanvas, o = BUST) {
  const f = bustFrame(head, o), { img, BW, BH } = renderMesh(mesh, { ...f, ss: 2 });
  const big = makeCanvas(BW, BH), canvas = makeCanvas(f.W, f.H);
  big.getContext('2d').putImageData(new ImageData(img, BW, BH), 0, 0);
  withRim(canvas.getContext('2d'), big, f.W, f.H, 0.32, 2, makeCanvas);
  return canvas;
}
