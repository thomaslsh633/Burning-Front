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

/** Surface distance of girth g ({ r: radii at equal angles from +x, tools/lib/girth.js }) at angle a (rad), between sectors linear. */
export function girthAt(g, a) {
  const n = g.r.length, t = ((((a / (2 * Math.PI)) * n) % n) + n) % n, i = Math.floor(t), f = t - i;
  return g.r[i] * (1 - f) + g.r[(i + 1) % n] * f;
}

/**
 * Offset `at` from a bone's head, authored on a figure of girth ref, moved for a figure of girth g: out or in by the
 * surface's difference in its direction, and to the authored height (docs/infantry-art-plan.md §5). Bones neither girth
 * measures keep `at`.
 */
export function fitAt(g, ref, bone, at) {
  const a = g?.[bone], b = ref?.[bone];
  if (!a || !b || g === ref) return at;
  const d = Math.hypot(at[0], at[1]), th = Math.atan2(at[1], at[0]), dr = girthAt(a, th) - girthAt(b, th);
  return [at[0] + (d ? (at[0] / d) * dr : 0), at[1] + (d ? (at[1] / d) * dr : 0), at[2] + b.z - a.z];
}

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

/** Triangles (index triples) filling the simple polygon pts [[u, v], …] given counter-clockwise, by ear clipping. */
function earClip(pts) {
  const idx = pts.map((_, i) => i), I = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const same = (p, q) => p[0] === q[0] && p[1] === q[1], inside = (p, a, b, c) => !same(p, a) && !same(p, b) && !same(p, c) && cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0;
  while (idx.length > 3) {
    const n = idx.length, k = idx.findIndex((i1, k) => {
      const i0 = idx[(k + n - 1) % n], i2 = idx[(k + 1) % n], [a, b, c] = [pts[i0], pts[i1], pts[i2]];
      return cr(a, b, c) > 1e-12 && !idx.some(j => j !== i0 && j !== i1 && j !== i2 && inside(pts[j], a, b, c));
    });
    // no clean ear (a self-touching traced outline): clip the most convex corner anyway rather than leave a hole
    const at = k >= 0 ? k : idx.reduce((best, i1, k) => { const c = cr(pts[idx[(k + n - 1) % n]], pts[i1], pts[idx[(k + 1) % n]]); return c > best[1] ? [k, c] : best; }, [0, -Infinity])[0];
    I.push(idx[(at + n - 1) % n], idx[at], idx[(at + 1) % n]);
    idx.splice(at, 1);
  }
  if (idx.length === 3) I.push(...idx);
  return I;
}

/**
 * A flat-sided piece (stock, receiver, magazine, grip): the side outline [[x, z], …] extruded `width` m across y,
 * its edges chamfered by `bevel` m → { P, N, I }.
 */
export function prism(outline, width, bevel = 0.002) {
  outline = outline.filter((p, i) => { const q = outline[(i + outline.length - 1) % outline.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
  const ccw = outline.reduce((s, p, i) => { const q = outline[(i + 1) % outline.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0;
  const o = ccw ? outline : [...outline].reverse(), n = o.length, h = width / 2, b = Math.min(bevel, h * 0.8);
  const out = i => { const p = o[i], q = o[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; };   // outward edge normal
  const inset = o.map((p, i) => {   // the outline moved in by b (mitred, the mitre capped at 3 b)
    const m1 = out((i + n - 1) % n), m2 = out(i), m = [m1[0] + m2[0], m1[1] + m2[1]], ml = Math.hypot(...m) || 1, c = Math.max(1 / 3, (m[0] * m2[0] + m[1] * m2[1]) / ml);
    return [p[0] - (m[0] / ml) * (b / c), p[1] - (m[1] / ml) * (b / c)];
  });
  // a part thinner than the chamfer somewhere folds the inset outline over itself (an edge turns back, or its triangles
  // cover more than its area): no chamfer then
  const area = q => q.reduce((s, p, i) => { const r = q[(i + 1) % n]; return s + p[0] * r[1] - r[0] * p[1]; }, 0) / 2;
  const cover = (q, T) => { let s = 0; for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [q[T[t]], q[T[t + 1]], q[T[t + 2]]]; s += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; } return s; };
  const turns = inset.some((p, i) => { const q = inset[(i + 1) % n], a = o[i], c = o[(i + 1) % n]; return (q[0] - p[0]) * (c[0] - a[0]) + (q[1] - p[1]) * (c[1] - a[1]) <= 0; });
  const T0 = turns ? null : earClip(inset), folds = turns || cover(inset, T0) > area(inset) * 1.01 + 1e-9;
  const inner = folds ? o : inset, T = folds ? earClip(o) : T0;
  const P = [], N = [], I = [], v = (x, y, z, nn) => { P.push(x, y, z); N.push(...nn); return P.length / 3 - 1; };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [ex, ez] = out(i), e = unit([ex, 0, ez]);
    // per edge: top chamfer, side, bottom chamfer, each a quad with its own normal
    for (const [r0, y0, r1, y1, nn] of [[inner, h, o, h - b, unit([ex, 1, ez])], [o, h - b, o, b - h, e], [o, b - h, inner, -h, unit([ex, -1, ez])]]) {
      const a = v(r0[i][0], y0, r0[i][1], nn), c = v(r0[j][0], y0, r0[j][1], nn), d = v(r1[j][0], y1, r1[j][1], nn), f = v(r1[i][0], y1, r1[i][1], nn);
      I.push(a, f, c, c, f, d);
    }
  }
  for (const s of [1, -1]) {
    const base = P.length / 3;
    inner.forEach(p => v(p[0], s * h, p[1], [0, s, 0]));
    for (let t = 0; t < T.length; t += 3) I.push(base + T[t], base + (s > 0 ? T[t + 2] : T[t + 1]), base + (s > 0 ? T[t + 1] : T[t + 2]));
  }
  return { P, N, I };
}

/** The solid of a shape { box, round }, { lathe, squash } or { prism, width, bevel }, in its own frame → { P, N, I }, or null for a strap. */
const solids = new WeakMap();   // per shape record: every look of every man reuses it (callers only read it)
export const solid = sh => {
  if (!solids.has(sh)) solids.set(sh, sh.box ? roundBox(sh.box, sh.round ?? 0.01) : sh.lathe ? lathe(sh.lathe, sh.squash) : sh.prism ? prism(sh.prism, sh.width, sh.bevel) : null);
  return solids.get(sh);
};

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
 * A shape takes the outfit's paint[shape.paint], or its own fixed `colour`; `spec` overrides its shine.
 */
export function addGear(M, fig, wardrobe, outfit, id, G, k) {
  const kit = wardrobe.gear?.[id];
  if (!kit) throw new Error(`no gear ${id}`);
  const cloth = fig.meshes.filter(m => m.zones !== undefined && outfit.wear[m.part]), mats = {};
  for (const pl of kit) {
    const part = wardrobe.parts?.[pl.part], b = fig.bones.findIndex(x => x.name === pl.bone);
    if (!part || b < 0) throw new Error(`gear ${id}: no part ${pl.part} or bone ${pl.bone}`);
    const { R, h } = G[b], head = fig.bones[b].head, PR = euler(pl.rot), at = fitAt(fig.girth, wardrobe.fit_girth, pl.bone, pl.at ?? [0, 0, 0]);
    for (const sh of part.shapes) {
      if (!sh.box && !sh.lathe && !sh.prism && !sh.strap) throw new Error(`gear ${id}: a shape of ${pl.part} is no box, lathe or strap`);
      const hex = sh.colour ?? outfit.paint?.[sh.paint], spec = sh.spec ?? (sh.paint === 'metal' ? 0.25 : 0.05);   // colour: the same on every outfit (glass)
      if (!hex) throw new Error(`gear ${id}: ${pl.part} has no paint ${sh.paint} in this outfit`);
      const col = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) * (sh.shade ?? 1)), SR = euler(sh.rot);
      const mat = (mats[`${sh.paint ?? hex}:${spec}`] ??= M.mat([128, 128, 128], { spec, noise: 0.25, dirt: 0.2 }));
      for (const y of pl.mirror || sh.mirror ? [1, -1] : [1]) {
        const fl = v => [v[0], v[1] * y, v[2]];   // the left-right twin
        // shape → part → bind space, relative to the bone head
        const toBind = v => fl(mul(PR, mul(SR, v).map((x, e) => x + (sh.at?.[e] ?? 0))).map((x, e) => x + at[e]));
        const g = solid(sh);
        const geo = g ?? strapOn(cloth, sh.strap.map(p => toBind(p).map((x, e) => x + head[e])), sh);
        const Pv = [], Nv = [];   // each vertex once: a corner is shared by several triangles
        const P = i => (Pv[i] ??= mul(R, g ? toBind([geo.P[i * 3], geo.P[i * 3 + 1], geo.P[i * 3 + 2]]) : sub([geo.P[i * 3], geo.P[i * 3 + 1], geo.P[i * 3 + 2]], head)).map((d, e) => (h[e] + d) * k));
        const Nn = i => (Nv[i] ??= (n => mul(R, g ? fl(mul(PR, mul(SR, n))) : n))([geo.N[i * 3], geo.N[i * 3 + 1], geo.N[i * 3 + 2]]));
        for (let t = 0; t < geo.I.length; t += 3) { const [a, bb, c] = [geo.I[t], geo.I[t + 1], geo.I[t + 2]]; M.tri(P(a), P(bb), P(c), Nn(a), Nn(bb), Nn(c), mat, col, col, col); }
      }
    }
  }
}
