// Kit a soldier carries (D7-2e, docs/character-plan.md §10.2): each kit item (data/art/outfits.json `gear`) places
// reusable parts (`parts`: canteen, pack, entrenching tool, shoulder straps …), each part a few shapes sized from the
// real item: rounded boxes, lathes (round things) and straps that lie on the uniform. Rigid on their bone.

const RING = 16;   // lathe steps around the axis
const rad = d => (d * Math.PI) / 180;
const mul = (R, v) => [0, 1, 2].map(r => R[r * 3] * v[0] + R[r * 3 + 1] * v[1] + R[r * 3 + 2] * v[2]);
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Rotation matrix (row-major 3×3) for Euler angles [x, y, z] in degrees, applied x first. */
export function euler([x = 0, y = 0, z = 0] = []) {
  const [cx, sx, cy, sy, cz, sz] = [x, x, y, y, z, z].map((a, i) => (i % 2 ? Math.sin : Math.cos)(rad(a)));
  return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
}

/** A box of `size` [x, y, z] m with edges rounded by r, centred on the origin → { P, N, I }. */
export function roundBox(size, r = 0) {
  const h = size.map(s => s / 2), rr = Math.min(r, ...h), P = [], N = [], I = [];
  const ticks = e => { const a = h[e], b = h[e] - rr; return [...new Set([-a, -a + rr * 0.3, -b, b, a - rr * 0.3, a])]; };   // three rows across each rounded edge
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const u = ticks((a + 1) % 3), w = ticks((a + 2) % 3), base = P.length / 3;
    for (const x of u) for (const y of w) {
      const p = [0, 0, 0]; p[a] = s * h[a]; p[(a + 1) % 3] = x; p[(a + 2) % 3] = y;
      const q = p.map((c, e) => Math.max(-(h[e] - rr), Math.min(h[e] - rr, c))), n = unit(sub(p, q));
      P.push(...q.map((c, e) => c + n[e] * rr)); N.push(...n);
    }
    for (let i = 0; i + 1 < u.length; i++) for (let j = 0; j + 1 < w.length; j++) {
      const v = base + i * w.length + j;
      I.push(v, v + w.length, v + 1, v + 1, v + w.length, v + w.length + 1);
    }
  }
  return { P, N, I };
}

/** A solid turned about z from profile [[r, z], …] (top first; start and end at r = 0 to close it), its x and y radii
 * scaled by squash [sx, sy] → { P, N, I }. */
export function lathe(profile, [sx, sy] = [1, 1]) {
  const P = [], N = [], I = [], n = profile.length;
  for (let j = 0; j < RING; j++) {
    const t = (j / RING) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    profile.forEach(([r, z], i) => {
      const p = profile[Math.max(0, i - 1)], q = profile[Math.min(n - 1, i + 1)], [nr, nz] = unit([q[1] - p[1], p[0] - q[0]]);
      P.push(r * c * sx, r * s * sy, z); N.push(...unit([(nr * c) / sx, (nr * s) / sy, nz]));
    });
  }
  for (let j = 0; j < RING; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i, b = ((j + 1) % RING) * n + i; I.push(a, b, a + 1, a + 1, b, b + 1); }
  return { P, N, I };
}

/** The solid of a shape { box, round } or { lathe, squash }, in its own frame → { P, N, I }, or null for a strap. */
export const solid = sh => sh.box ? roundBox(sh.box, sh.round ?? 0.01) : sh.lathe ? lathe(sh.lathe, sh.squash) : null;

/**
 * A strap `width` m wide lying on the uniform (bind space): the polyline `path` resampled every 2 cm, each sample
 * pressed onto the tangent plane of the nearest cloth vertex and lifted `lift` m off it; the band is `thick` m deep.
 * cloth = [{ P, N }] bind-space meshes → { P, N, I }.
 */
export function strapOn(cloth, path, { width = 0.045, thick = 0.004, lift = 0.004 } = {}) {
  const pts = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1], k = Math.max(1, Math.ceil(Math.hypot(...sub(b, a)) / 0.02));
    for (let t = 0; t < k; t++) pts.push(a.map((x, e) => x + ((b[e] - x) * t) / k));
  }
  pts.push(path.at(-1));
  // the cloth's plane under each sample: mean position and normal of the cloth within 4 cm (the nearest vertex if none)
  let lay = pts.map(p => {
    const o = [0, 0, 0], n = [0, 0, 0];
    let c = 0, best = Infinity, near;
    for (const m of cloth) for (let i = 0; i < m.P.length; i += 3) {
      const d = (m.P[i] - p[0]) ** 2 + (m.P[i + 1] - p[1]) ** 2 + (m.P[i + 2] - p[2]) ** 2;
      if (d < best) { best = d; near = [m, i]; }
      if (d < 0.0016) { c++; for (let e = 0; e < 3; e++) { o[e] += m.P[i + e]; n[e] += m.N[i + e]; } }
    }
    if (!c) { const [m, i] = near; for (let e = 0; e < 3; e++) { o[e] = m.P[i + e]; n[e] = m.N[i + e]; } c = 1; }
    const oo = o.map(x => x / c), nn = unit(n), off = dot(sub(p, oo), nn);
    return { p: p.map((x, e) => x - nn[e] * (off - lift)), n: nn };
  });
  for (let pass = 0; pass < 3; pass++)   // smooth out the folds of the low-poly cloth
    lay = lay.map((l, i) => i === 0 || i === lay.length - 1 ? l : { p: l.p.map((x, e) => (lay[i - 1].p[e] + 2 * x + lay[i + 1].p[e]) / 4), n: unit(l.n.map((x, e) => lay[i - 1].n[e] + 2 * x + lay[i + 1].n[e])) });
  const P = [], N = [], I = [];
  lay.forEach(({ p, n }, i) => {
    const t = unit(sub(lay[Math.min(lay.length - 1, i + 1)].p, lay[Math.max(0, i - 1)].p)), side = unit(cross(n, t));
    for (const [w, d, nn] of [[-1, 1, n], [1, 1, n], [1, 0, side], [-1, 0, side.map(x => -x)]])   // outer face, then the two edges
      P.push(...p.map((x, e) => x + (side[e] * width * w) / 2 + n[e] * thick * d)), N.push(...nn);
  });
  for (let i = 0; i + 1 < lay.length; i++) {
    const a = i * 4, b = a + 4;
    I.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2, a + 3, b + 3, a, a, b + 3, b);
  }
  return { P, N, I };
}

/**
 * Kit item `id` of wardrobe.gear: its parts (wardrobe.parts) placed on their bones, in the outfit's paint, added to
 * mesh M (G: posed bones as in dressedMesh, k: height scale). A placement { part, bone, at, rot, mirror } puts the
 * part's centre at `at` from the bone head (bind space) turned by `rot` (Euler degrees); mirror adds its left-right twin.
 */
export function addGear(M, fig, wardrobe, outfit, id, G, k) {
  const kit = wardrobe.gear?.[id];
  if (!kit) throw new Error(`no gear ${id}`);
  const cloth = fig.meshes.filter(m => m.zones !== undefined && outfit.wear[m.part]), mats = {};
  for (const pl of kit) {
    const part = wardrobe.parts?.[pl.part], b = fig.bones.findIndex(x => x.name === pl.bone);
    if (!part || b < 0) throw new Error(`gear ${id}: no part ${pl.part} or bone ${pl.bone}`);
    const { R, h } = G[b], head = fig.bones[b].head, PR = euler(pl.rot), at = pl.at ?? [0, 0, 0];
    for (const sh of part.shapes) {
      if (!sh.box && !sh.lathe && !sh.strap) throw new Error(`gear ${id}: a shape of ${pl.part} is no box, lathe or strap`);
      const hex = outfit.paint?.[sh.paint];
      if (!hex) throw new Error(`gear ${id}: ${pl.part} has no paint ${sh.paint} in this outfit`);
      const col = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) * (sh.shade ?? 1)), SR = euler(sh.rot);
      const mat = (mats[sh.paint] ??= M.mat([128, 128, 128], { spec: sh.paint === 'metal' ? 0.25 : 0.05, noise: 0.25, dirt: 0.2 }));
      for (const y of pl.mirror || sh.mirror ? [1, -1] : [1]) {
        const fl = v => [v[0], v[1] * y, v[2]];   // the left-right twin
        // shape → part → bind space, relative to the bone head
        const toBind = v => fl(mul(PR, mul(SR, v).map((x, e) => x + (sh.at?.[e] ?? 0))).map((x, e) => x + at[e]));
        const g = solid(sh);
        const geo = g ?? strapOn(cloth, sh.strap.map(p => toBind(p).map((x, e) => x + head[e])), sh);
        const P = i => { const v = [geo.P[i * 3], geo.P[i * 3 + 1], geo.P[i * 3 + 2]]; return mul(R, g ? toBind(v) : sub(v, head)).map((d, e) => (h[e] + d) * k); };
        const Nn = i => { const n = [geo.N[i * 3], geo.N[i * 3 + 1], geo.N[i * 3 + 2]]; return mul(R, g ? fl(mul(PR, mul(SR, n))) : n); };
        for (let t = 0; t < geo.I.length; t += 3) { const [a, bb, c] = [geo.I[t], geo.I[t + 1], geo.I[t + 2]]; M.tri(P(a), P(bb), P(c), Nn(a), Nn(bb), Nn(c), mat, col, col, col); }
      }
    }
  }
}
