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

/** A triangle mesh: positions, per-vertex normals and a material per triangle. */
export class Mesh {
  constructor() { this.P = []; this.N = []; this.M = []; this.mats = []; }
  /** A material: { c: [r, g, b] albedo, spec, dirt (ground dirt 0–1), noise (surface variation), shadow (casts), recv (takes cast shadows and AO) }. */
  mat(rgb, o) { this.mats.push({ c: rgb, spec: 0, dirt: 1, shadow: true, noise: 1, ...o }); return this.mats.length - 1; }
  tri(a, b, c, na, nb, nc, m) { this.P.push(...a, ...b, ...c); this.N.push(...na, ...nb, ...nc); this.M.push(m); }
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
  /**
   * The surface f = 0 of a signed distance f(x, y, z) (negative inside, metres), sampled every h in the box lo … hi
   * (naive surface nets): one vertex per crossed cell at the mean of its edge crossings, one quad per crossed grid edge;
   * smooth normals from the gradient of nf (default f: a field shifted near a seam can take the unshifted one's normals).
   * mat(x, y, z) → the material of the face there. Figures and soft gear.
   */
  surface(f, lo, hi, h, mat, nf = f) {
    const n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / h) + 1), st = [1, n[0], n[0] * n[1]], v = new Float32Array(n[0] * n[1] * n[2]), exact = new Uint8Array(v.length);
    const at = (i, j, k) => { const o = i + j * st[1] + k * st[2]; if (!exact[o]) { v[o] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); exact[o] = 1; } return v[o]; };
    // coarse to fine: a block whose corners all lie well beyond its half-diagonal from the surface holds none of it, so
    // its inner samples only need the side (1.5: margin for fields that change a little faster than the distance)
    const block = (i0, j0, k0, s) => {
      const I = [i0, Math.min(i0 + s, n[0] - 1)], Jj = [j0, Math.min(j0 + s, n[1] - 1)], K = [k0, Math.min(k0 + s, n[2] - 1)], c = [];
      for (const k of K) for (const j of Jj) for (const i of I) c.push(at(i, j, k));
      const far = 1.5 * 0.87 * s * h;
      if (c.every(x => x > far) || c.every(x => x < -far)) {
        for (let k = K[0]; k <= K[1]; k++) for (let j = Jj[0]; j <= Jj[1]; j++) for (let i = I[0]; i <= I[1]; i++) { const o = i + j * st[1] + k * st[2]; if (!exact[o]) v[o] = c[0]; }
      } else if (s > 1) for (const dk of [0, s / 2]) for (const dj of [0, s / 2]) for (const di of [0, s / 2]) if (i0 + di < n[0] - 1 && j0 + dj < n[1] - 1 && k0 + dk < n[2] - 1) block(i0 + di, j0 + dj, k0 + dk, s / 2);
    };
    for (let k = 0; k + 1 < n[2]; k += 8) for (let j = 0; j + 1 < n[1]; j += 8) for (let i = 0; i + 1 < n[0]; i += 8) block(i, j, k, 8);
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const id = new Int32Array(v.length).fill(-1), V = [], VN = [], e = h / 2, co = C.map(c => c[0] + c[1] * st[1] + c[2] * st[2]), g = new Float32Array(8);
    for (let k = 0; k + 1 < n[2]; k++) for (let j = 0; j + 1 < n[1]; j++) for (let i = 0; i + 1 < n[0]; i++) {
      const o = i + j * st[1] + k * st[2];
      let inside = 0;
      for (let c = 0; c < 8; c++) { g[c] = v[o + co[c]]; if (g[c] < 0) inside++; }
      if (inside === 0 || inside === 8) continue;
      const q = [0, 0, 0];
      let cnt = 0;
      for (const [a, b] of E) if ((g[a] < 0) !== (g[b] < 0)) { const t = g[a] / (g[a] - g[b]); for (let x = 0; x < 3; x++) q[x] += C[a][x] + (C[b][x] - C[a][x]) * t; cnt++; }
      const p = [lo[0] + (i + q[0] / cnt) * h, lo[1] + (j + q[1] / cnt) * h, lo[2] + (k + q[2] / cnt) * h];
      id[o] = V.length; V.push(p);
      VN.push(nrm([nf(p[0] + e, p[1], p[2]) - nf(p[0] - e, p[1], p[2]), nf(p[0], p[1] + e, p[2]) - nf(p[0], p[1] - e, p[2]), nf(p[0], p[1], p[2] + e) - nf(p[0], p[1], p[2] - e)]));
    }
    for (let k = 1; k + 1 < n[2]; k++) for (let j = 1; j + 1 < n[1]; j++) for (let i = 1; i + 1 < n[0]; i++) {
      const o = i + j * st[1] + k * st[2];
      for (let a = 0; a < 3; a++) {
        if ((v[o] < 0) === (v[o + st[a]] < 0)) continue;
        const b = st[(a + 1) % 3], c = st[(a + 2) % 3], q = [o, o - b, o - b - c, o - c].map(x => id[x]);
        if (q.some(x => x < 0)) continue;
        const [A, B, Cc, D] = q.map(x => V[x]), [nA, nB, nC, nD] = q.map(x => VN[x]), m = mat((A[0] + Cc[0]) / 2, (A[1] + Cc[1]) / 2, (A[2] + Cc[2]) / 2);
        this.tri(A, B, Cc, nA, nB, nC, m); this.tri(A, Cc, D, nA, nC, nD, m);
      }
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
  for (let v = 0; v < nt * 3; v++) { const p = [WP[v * 3], WP[v * 3 + 1], WP[v * 3 + 2]], a = dot(p, e1), b = dot(p, e2); mn1 = Math.min(mn1, a); mx1 = Math.max(mx1, a); mn2 = Math.min(mn2, b); mx2 = Math.max(mx2, b); }
  const SW = Math.ceil((mx1 - mn1) * SB) + 4, SH = Math.ceil((mx2 - mn2) * SB) + 4;
  for (let v = 0; v < nt * 3; v++) { const i = v * 3, p = [WP[i], WP[i + 1], WP[i + 2]]; SL[i] = (dot(p, e1) - mn1) * SB + 2; SL[i + 1] = (dot(p, e2) - mn2) * SB + 2; SL[i + 2] = dot(p, L); }
  const sm = new Float32Array(SW * SH).fill(-1e9);
  raster(SL, nt, SW, SH, sm, null);
  // shade: sky (hemisphere) + key light with 3×3 PCF shadows, material noise, dirt toward the ground, a soft specular
  const V = nrm([view.d1, view.d2, view.d3]), Hh = nrm([L[0] + V[0], L[1] + V[1], L[2] + V[2]]), img = new Uint8ClampedArray(BW * BH * 4), cov = new Uint8Array(BW * BH);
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
    let r = m.c[0] * f, g = m.c[1] * f, b = m.c[2] * f;
    const dirt = Math.max(0, Math.min(1, (0.95 - wz) / 0.95)) * 0.42 * m.dirt;
    r += (92 - r) * dirt; g += (78 - g) * dirt; b += (60 - b) * dirt;
    const sp = m.spec ? Math.pow(Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]), 28) * m.spec * vis : 0, o4 = k * 4;
    img[o4] = r * (ar + diff * 0.98) + sp * 255; img[o4 + 1] = g * (ag + diff * 0.91) + sp * 250; img[o4 + 2] = b * (ab + diff * 0.8) + sp * 240; img[o4 + 3] = 255;
  }
  // screen-space ambient occlusion (world-sized) and inner depth edges (a 1.5 px line, whatever the scale)
  const R = Math.max(2, Math.round(0.2 * SB)), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]], ed = Math.max(1, Math.round(1.5 * ss));
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const k = y * BW + x;
    if (!cov[k] || mesh.mats[mesh.M[idb[k]]].recv === false) continue;
    const z = zb[k];
    let occ = 0, edge = 0;
    for (const [dx, dy] of dirs) {
      const xx = Math.round(x + dx * R), yy = Math.round(y + dy * R);
      if (xx >= 0 && yy >= 0 && xx < BW && yy < BH) { const dz = zb[yy * BW + xx] - z; if (dz > 0.03 && dz < 0.9) occ += Math.min(1, dz / 0.35); }
      const xe = Math.round(x + dx * ed), ye = Math.round(y + dy * ed);
      if (xe >= 0 && ye >= 0 && xe < BW && ye < BH && cov[ye * BW + xe] && z - zb[ye * BW + xe] > 0.16) edge = 1;
    }
    const fct = Math.max(0.35, 1 - occ / 8) * (edge ? 0.6 : 1), k4 = k * 4;
    img[k4] *= fct; img[k4 + 1] *= fct; img[k4 + 2] *= fct;
  }
  return { img, BW, BH, WP, nt, zb };
}

/**
 * One sprite: the mesh at heading `yaw` (rad), seen from `pitch` (deg) at `scale` px per metre, with its ground shadow
 * and the rim; sized to fit. makeCanvas(w, h) → canvas. → { canvas, ox, oy } (the model origin inside the canvas)
 */
export function bakeSprite(mesh, { yaw, pitch, scale, makeCanvas, shadow = true, rim = 0.32, ss = 2 }) {
  const view = viewFor(0, (pitch * Math.PI) / 180), L = lightFor(0), c = Math.cos(yaw), s = Math.sin(yaw);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < mesh.P.length; i += 3) {   // bounds of the model and of its shadow on the ground
    const X = mesh.P[i], Y = -mesh.P[i + 1], Z = mesh.P[i + 2], wx = X * c - Y * s, wy = X * s + Y * c, q = Z / L[2];
    for (const [ax, ay, az] of [[wx, wy, Z], [wx - L[0] * q, wy - L[1] * q, 0]]) {
      const sx = (view.a1 * ax + view.a2 * ay) * scale, sy = (view.b1 * ax + view.b2 * ay - view.b3 * az) * scale;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
  }
  const W = Math.ceil(x1 - x0) + 6, H = Math.ceil(y1 - y0) + 6, px = 3 - Math.floor(x0), py = 3 - Math.floor(y0);
  const { img, BW, BH, WP, nt } = renderMesh(mesh, { yaw, S: scale, ss, W, H, px, py, view, L });
  const big = makeCanvas(BW, BH);
  big.getContext('2d').putImageData(new ImageData(img, BW, BH), 0, 0);
  const canvas = makeCanvas(W, H), ctx = canvas.getContext('2d');
  if (shadow) {   // the casting triangles flattened onto the ground along the light, softened by a down- and up-scale
    const sh = makeCanvas(W, H), sc = sh.getContext('2d');
    sc.fillStyle = '#000'; sc.strokeStyle = '#000'; sc.lineJoin = 'round'; sc.lineWidth = 2.2;
    const gx = (wx, wy) => (view.a1 * wx + view.a2 * wy) * scale + px, gy = (wx, wy) => (view.b1 * wx + view.b2 * wy) * scale + py;
    for (let t = 0; t < nt; t++) {
      if (!mesh.mats[mesh.M[t]].shadow) continue;
      sc.beginPath();
      for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3, q = WP[i + 2] / L[2], X = WP[i] - L[0] * q, Y = WP[i + 1] - L[1] * q; sc[k ? 'lineTo' : 'moveTo'](gx(X, Y), gy(X, Y)); }
      sc.closePath(); sc.fill(); sc.stroke();
    }
    const sm = makeCanvas(Math.max(1, W >> 2), Math.max(1, H >> 2)), smc = sm.getContext('2d');
    smc.imageSmoothingEnabled = true; smc.drawImage(sh, 0, 0, sm.width, sm.height);
    ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 0.46; ctx.drawImage(sm, 0, 0, W, H); ctx.globalAlpha = 0.22; ctx.drawImage(sh, 0, 0); ctx.globalAlpha = 1;
  }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(big, 0, 0, W, H);
  if (rim > 0) {   // sky rim: the model minus itself shifted down leaves its upper edges
    const rc = makeCanvas(W, H), rg = rc.getContext('2d'), d = Math.max(1, Math.round(scale / 20));
    rg.imageSmoothingEnabled = true; rg.drawImage(big, 0, 0, W, H); rg.globalCompositeOperation = 'destination-out'; rg.drawImage(big, 0, d, W, H);
    rg.globalCompositeOperation = 'source-in'; rg.fillStyle = '#fff7e6'; rg.fillRect(0, 0, W, H);
    ctx.globalAlpha = rim; ctx.drawImage(rc, 0, 0); ctx.globalAlpha = 1;
  }
  return { canvas, ox: px, oy: py };
}
