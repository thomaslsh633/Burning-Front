// Terrain props (docs/terrain-asset-plan.md T4, §7): meshes in metres (x forward, y left, z up, origin on the ground at
// the prop's middle), one builder per model id of data/art/terrain.json. v214's builders are ported unchanged (vertices
// equal v214's for the same seed): boulder, hay, log (legacy 0770), vine rows, cart, crate pile (0710), crate, drum, tyre
// (0590); the Czech hedgehog (0800) stands on three feet. Trees and bushes (user 2026-12-19, replacing v214's oak, pines,
// cypress, tree, orchard, tuft) grow from tapered branching limbs with clustered, vertex-shaded leaf clumps. New: palm,
// dunes, scree stones, stone and brick rubble. A builder's main material takes the look's colour (the theatre palette;
// foliage is tinted 20 % toward it); a look's snow whitens the faces that look up (winter).
import { Mesh, bakeSprite } from './bake.js';

// ---------- v214 helpers (0770 sph / cyl / cone, 0710 blob, 0590 obox / cylZ, 0800 beam) ----------
const cyl = (M, x, y, z, h, r, m, seg = 6) => M.lathe('z', [x, y, z], [[0, 0], [0, r], [h, r * .8], [h, 0]], seg, m);
export const cylZ = (M, x, y, z0, z1, r, m, seg = 14) => M.lathe('z', [x, y, z0], [[0, 0], [0, r], [z1 - z0, r], [z1 - z0, 0]], seg, m);
export function obox(M, cx, cy, z0, yaw, L, W, H, ins, m) {
  const c = Math.cos(yaw), s = Math.sin(yaw), q = (a, b, z) => [cx + a * c - b * s, cy + a * s + b * c, z];
  M.hex8([q(-L, -W, z0), q(L, -W, z0), q(L, W, z0), q(-L, W, z0), q(-L + ins, -W + ins, z0 + H), q(L - ins, -W + ins, z0 + H), q(L - ins, W - ins, z0 + H), q(-L + ins, W - ins, z0 + H)], m);
}
export function beam(M, a, b, r, m) {   // square bar between two points (0800)
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
  let u = Math.abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0]; let v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; const lv = Math.hypot(...v); v = v.map(q => q / lv);
  u = [v[1] * d[2] - v[2] * d[1], v[2] * d[0] - v[0] * d[2], v[0] * d[1] - v[1] * d[0]];
  const P = (p, s, t) => [p[0] + (u[0] * s + v[0] * t) * r, p[1] + (u[1] * s + v[1] * t) * r, p[2] + (u[2] * s + v[2] * t) * r];
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], S = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let i = 0; i < 4; i++) { const s0 = S[i], s1 = S[(i + 1) % 4]; M.quad(P(a, ...s0), P(b, ...s0), P(b, ...s1), P(a, ...s1), m, c); }
}
const crate = (M, x, y, z, yaw, L, W, H, K) => { obox(M, x, y, z, yaw, L, W, H, .02, K.wood); obox(M, x, y, z + H * .45, yaw, L + .02, W + .02, H * .1, 0, K.woodD); };
const drum = (M, x, y, K, red, z = 0) => { cylZ(M, x, y, z, z + .88, .29, red ? K.drumR : K.drumG, 12); cylZ(M, x, y, z + .3, z + .34, .3, K.steel, 12); cylZ(M, x, y, z + .58, z + .62, .3, K.steel, 12); };
const tyre = (M, x, y, z, K) => M.lathe('z', [x, y, z], [[0, .2], [0, .44], [.05, .47], [.22, .47], [.27, .44], [.27, .2], [0, .2]], 14, K.tyre);
/** v153's sphere (0780): a rounder crown lobe. */
const lobe = (M, x, y, z, r, m) => M.lathe('z', [x, y, z - r], [[0, 0], [r * .2, r * .62], [r * .55, r * .94], [r, r], [r * 1.45, r * .9], [r * 1.8, r * .5], [r * 2, 0]], 12, m);

// ---------- new helpers ----------
/** A ground mound as a height field over [-L, L] × [-W, W]: z = H · f(x / L, y / W) (f ≤ 0 is bare ground, left out). */
function mound(M, L, W, H, f, m, n = 40) {
  const z = (i, j) => H * Math.max(0, f(-1 + (2 * i) / n, -1 + (2 * j) / n)), pt = (i, j) => [L * (-1 + (2 * i) / n), W * (-1 + (2 * j) / n), z(i, j)];
  const normal = (i, j) => {   // central differences on the height field
    const i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(n, j + 1);
    const dx = (z(i1, j) - z(i0, j)) / ((i1 - i0) * 2 * L / n), dy = (z(i, j1) - z(i, j0)) / ((j1 - j0) * 2 * W / n), l = Math.hypot(dx, dy, 1);
    return [-dx / l, -dy / l, 1 / l];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (z(i, j) + z(i + 1, j) + z(i + 1, j + 1) + z(i, j + 1) <= 0) continue;
    const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
    M.tri(a, b, c, normal(i, j), normal(i + 1, j), normal(i + 1, j + 1), m); M.tri(a, c, d, normal(i, j), normal(i + 1, j + 1), normal(i, j + 1), m);
  }
}
/** A frond or leaf blade: a strip through the points, `w` wide at each, both faces (fronds are seen from below too); rgb: its vertex colour (else the material's). */
export function blade(M, pts, w, m, rgb) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1, s = [-d[1] / l, d[0] / l];
    const q = (p, k) => [p[0] + s[0] * k, p[1] + s[1] * k, p[2]], A = q(a, -w[i]), B = q(b, -w[i + 1]), C = q(b, w[i + 1]), D = q(a, w[i]);
    const up = [0, 0, 1], down = [0, 0, -1];
    const c = rgb && [rgb, rgb, rgb];
    M.tri(A, B, C, up, up, up, m, ...(c ?? [])); M.tri(A, C, D, up, up, up, m, ...(c ?? [])); M.tri(A, C, B, down, down, down, m, ...(c ?? [])); M.tri(A, D, C, down, down, down, m, ...(c ?? []));
  }
}
/** A species palette pulled 20 % toward the look's colour, so the theatre's palette tints every tree. */
export const tint = (P, pal) => pal.map(c => c.map((x, i) => x + (P.rgb[i] - x) * .2));
export const shade = (rgb, k) => rgb.map(x => Math.max(0, Math.min(255, Math.round(x * k))));

// ---------- vegetation (2026-12-19, user: "make tree and bush more natural"): branching limbs, crowns of leaf clumps ----------
const ICO_T = (1 + Math.sqrt(5)) / 2, ICO_V0 = [[-1, ICO_T, 0], [1, ICO_T, 0], [-1, -ICO_T, 0], [1, -ICO_T, 0], [0, -1, ICO_T], [0, 1, ICO_T], [0, -1, -ICO_T], [0, 1, -ICO_T], [ICO_T, 0, -1], [ICO_T, 0, 1], [-ICO_T, 0, -1], [-ICO_T, 0, 1]];
const ICO_F0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
/** The icosahedron split once (42 corners, 80 faces): round enough that a clump shows no facets at zoom ×3. */
const [ICO_V, ICO_F] = (() => {
  const V = ICO_V0.map(q => q.map(x => x / Math.hypot(...q))), F = [], mid = new Map();
  const at = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!mid.has(k)) { const q = V[a].map((x, e) => x + V[b][e]), l = Math.hypot(...q); mid.set(k, V.push(q.map(x => x / l)) - 1); } return mid.get(k); };
  for (const [a, b, c] of ICO_F0) { const ab = at(a, b), bc = at(b, c), ca = at(c, a); F.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  return [V, F];
})();
export const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mixRgb = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const across = d => { const e1 = unit(cross3(d, Math.abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0])); return [e1, cross3(d, e1)]; };   // two unit vectors square to d
export const ball = (s, flat = 1) => [[s, 0, 0], [0, s, 0], [0, 0, s * flat]];
export const around = (rnd, c, r, inner = .5) => {   // a point in the ellipsoid c ± r, crowded toward its skin
  let d; do d = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; while (Math.hypot(...d) > 1 || Math.hypot(...d) < .05);
  const k = (inner + (1 - inner) * Math.sqrt(rnd())) / Math.hypot(...d); return c.map((x, e) => x + d[e] * k * r[e]);
};
export const ellipsoidNormal = (c, r) => q => unit([(q[0] - c[0]) / r[0] ** 2, (q[1] - c[1]) / r[1] ** 2, (q[2] - c[2]) / r[2] ** 2]);
/** Light on a point of a crown, 0 (shaded underside) … 1 (sunlit top): between the palette's dark, mid and light. The sun turns with the camera, so only height and facing up count. */
export const sunlit = (pal, e) => { e = Math.max(0, Math.min(1, e)); return e < .5 ? mixRgb(pal[0], pal[1], e * 2) : mixRgb(pal[1], pal[2], (e - .5) * 2); };

/**
 * A leaf clump: an icosahedron on axes ax (three vectors whose lengths are its radii) at p, its corners pushed in and out
 * by rnd; its normals bent `bend` toward toCrown(q) (the crown's surface normal), so clumps shade as one leafy mass;
 * vertex colours rgb ±6 % per corner. Foliage materials are soft: no inner edge line between clumps.
 */
export function clump(M, p, ax, m, rgb, rnd, toCrown = null, bend = 0) {
  const l2 = ax.map(a => a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
  const pos = ICO_V.map(d => { const k = .8 + rnd() * .36; return [0, 1, 2].map(e => p[e] + (ax[0][e] * d[0] + ax[1][e] * d[1] + ax[2][e] * d[2]) * k); });
  const nor = ICO_V.map((d, i) => {
    const local = unit([0, 1, 2].map(e => ax[0][e] * d[0] / l2[0] + ax[1][e] * d[1] / l2[1] + ax[2][e] * d[2] / l2[2])), c = toCrown ? toCrown(pos[i]) : local;
    return unit(local.map((x, e) => x * (1 - bend) + c[e] * bend));
  });
  const col = ICO_V.map(() => { const j = .94 + rnd() * .12; return rgb.map(x => Math.min(255, x * j)); });
  for (const [a, b, c] of ICO_F) M.tri(pos[a], pos[b], pos[c], nor[a], nor[b], nor[c], m, col[a], col[b], col[c]);
}
/** A tapered round limb from a (radius r0) to b (r1), seg sides, radial normals. */
export function limb(M, a, b, r0, r1, m, seg = 6) {
  const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), [e1, e2] = across(d);
  const ring = (q, r) => Array.from({ length: seg }, (_, i) => { const t = (2 * Math.PI * i) / seg, n = [0, 1, 2].map(k => e1[k] * Math.cos(t) + e2[k] * Math.sin(t)); return { q: [0, 1, 2].map(k => q[k] + n[k] * r), n }; });
  const A = ring(a, r0), B = ring(b, r1);
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; M.tri(A[i].q, B[i].q, B[j].q, A[i].n, B[i].n, B[j].n, m); M.tri(A[i].q, B[j].q, A[j].q, A[i].n, B[j].n, A[j].n, m); }
}
/**
 * Limbs that branch: from `base` along unit `dir` for `len` m at radius r, then `depth` more times into two or three
 * children (o.spread rad off the parent, lifted o.up toward the sky, o.shrink as long (o.first: the first children's
 * length, when the first segment is only a stub), o.taper as thick, a o.wobble kink);
 * each twig end goes into tips as { p, d }.
 */
function grow(M, base, dir, len, r, depth, rnd, m, tips, o) {
  const d = unit(dir.map((x, i) => x + (i < 2 ? (rnd() - .5) * o.wobble : 0))), end = base.map((x, i) => x + d[i] * len), r1 = Math.max(o.twig, r * o.taper);
  limb(M, base, end, r, r1, m, r > .1 ? 6 : 4);
  if (depth === 0) { tips.push({ p: end, d }); return; }
  const k = 2 + (rnd() < o.third ? 1 : 0), a0 = rnd() * 2 * Math.PI, [e1, e2] = across(d);
  for (let i = 0; i < k; i++) {
    const az = a0 + (2 * Math.PI * i) / k + (rnd() - .5) * .8, tilt = o.spread * (.6 + .8 * rnd()), side = [0, 1, 2].map(e => e1[e] * Math.cos(az) + e2[e] * Math.sin(az));
    grow(M, end, unit([0, 1, 2].map(e => d[e] * Math.cos(tilt) + side[e] * Math.sin(tilt) + (e === 2 ? o.up : 0))), (o.first ?? len * o.shrink) * (.8 + .4 * rnd()), r1, depth - 1, rnd, m, tips, { ...o, first: undefined });
  }
}
/**
 * A broadleaf tree at (x, y): a trunk `trunk` m high (radius r, leaning up to `lean`), limbs branching `depth` times from
 * `len` m, and around every twig end `per` leaf clumps `size` [min, max] m across (squashed by `flat`), sunlit by height;
 * the crown's normal is the ellipsoid round the twig ends; `gap`: the share of twig ends left bare (light through the
 * crown); `core`: dark clumps filling the middle. pal: [dark, mid, light].
 */
function broadleaf(M, P, rnd, x, y, o) {
  const tips = [], lean = [(rnd() - .5) * o.lean, (rnd() - .5) * o.lean], top = [x + lean[0] * o.trunk, y + lean[1] * o.trunk, o.trunk];
  limb(M, [x, y, -.05], [x + lean[0] * .4, y + lean[1] * .4, .4], o.r * 1.35, o.r, P.bark, 7);   // the root flare
  limb(M, [x + lean[0] * .4, y + lean[1] * .4, .4], top, o.r, o.r * .8, P.bark, 7);
  grow(M, top, unit([lean[0], lean[1], 1]), o.len * .25, o.r * .8, o.depth, rnd, P.bark, tips, { spread: o.spread, up: o.up, shrink: (o.shrink ?? .74) * 1, taper: .62, third: .45, twig: .03, wobble: .3, first: o.len });
  const lo = [0, 1, 2].map(e => Math.min(...tips.map(t => t.p[e]))), hi = [0, 1, 2].map(e => Math.max(...tips.map(t => t.p[e])));
  const c = lo.map((v, e) => (v + hi[e]) / 2), r = lo.map((v, e) => (hi[e] - v) / 2 + o.size[1]), toCrown = ellipsoidNormal(c, r);
  for (let i = 0; i < (o.core ?? 3); i++) clump(M, around(rnd, c, r.map(v => v * .35), 0), ball(Math.min(...r) * .38), P.foliage, o.pal[0], rnd, toCrown, .3);
  for (const t of tips) {
    if (rnd() < (o.gap ?? 0)) continue;
    for (let i = 0; i < o.per; i++) {
      const s = o.size[0] + rnd() * (o.size[1] - o.size[0]), q = t.p.map((v, e) => v + (rnd() - .5) * s * 1.6 + t.d[e] * s * .3), n = toCrown(q);
      clump(M, q, ball(s, o.flat ?? .8), P.foliage, sunlit(o.pal, .45 + .3 * n[2] + .25 * (q[2] - c[2]) / r[2] + (rnd() - .5) * .25), rnd, toCrown, o.bend ?? .7);
    }
  }
}
/** A conifer (spruce, fir): a straight trunk h m, tiers of drooping branch sprays widest (R) low, narrowing to a spire, a dark core cone. */
function conifer(M, P, rnd, x, y, h, R, pal) {
  limb(M, [x, y, -.05], [x, y, h * .95], .06 + h * .016, .03, P.bark, 6);
  const core = M.mat(pal[0], { noise: 2, dirt: .1, soft: true });
  M.lathe('z', [x, y, h * .1], [[0, 0], [0, R * .42], [h * .82, 0]], 7, core);
  const toCrown = q => { const dx = q[0] - x, dy = q[1] - y, l = Math.hypot(dx, dy) || 1; return unit([dx / l, dy / l, .3 + 1.6 * R / h]); };
  const tiers = Math.round(h * 1.7);
  for (let k = 0; k < tiers; k++) {
    const t = (k + rnd() * .6) / tiers, z = h * (.1 + .86 * t), rr = R * Math.pow(1 - t, .9) * (.85 + .3 * rnd()) + .12, n = Math.max(3, Math.round(3 + rr * 3.5)), a0 = rnd() * 2 * Math.PI;
    for (let i = 0; i < n; i++) {
      const a = a0 + (2 * Math.PI * i) / n + (rnd() - .5) * .5, d = [Math.cos(a), Math.sin(a)], L = rr * (.5 + .12 * rnd());
      clump(M, [x + d[0] * L, y + d[1] * L, Math.max(z - L * .28, L * .45 + .15)], [[d[0] * L, d[1] * L, -L * .3], [-d[1] * L * .55, d[0] * L * .55, 0], [0, 0, .16 + .06 * rr]], P.foliage, sunlit(pal, .3 + .5 * t + (rnd() - .5) * .3), rnd, toCrown, .35);
    }
  }
  clump(M, [x, y, h * .97], [[.12, 0, 0], [0, .12, 0], [0, 0, .35]], P.foliage, pal[1], rnd);
}
/** A columnar cypress: a short trunk, clumps in a spindle h m tall and R wide a third of the way up, a flame tip. */
function spindle(M, P, rnd, x, y, h, R, pal) {
  limb(M, [x, y, -.05], [x, y, h * .3], .14, .1, P.bark, 6);
  const prof = t => R * Math.pow(Math.sin(Math.PI * Math.min(1, .15 + t * .9)), .7) * (1 - .3 * t), core = M.mat(pal[0], { noise: 2, dirt: .1, soft: true });
  M.lathe('z', [x, y, .5], [[0, 0], [0, R * .5], [h * .4, R * .6], [h * .85, 0]], 7, core);
  const toCrown = q => { const dx = q[0] - x, dy = q[1] - y, l = Math.hypot(dx, dy) || 1; return unit([dx / l, dy / l, .25 + .5 * (q[2] / h)]); };
  for (let i = 0, n = Math.round(h * 10); i < n; i++) {
    const t = rnd(), a = rnd() * 2 * Math.PI, d = prof(t) * (.55 + .45 * Math.sqrt(rnd())), s = (.2 + .16 * rnd()) * (1 - t * .4);
    clump(M, [x + Math.cos(a) * d, y + Math.sin(a) * d, .5 + t * (h - .6)], ball(s, 1.5), P.foliage, sunlit(pal, .3 + .5 * t + (rnd() - .5) * .3), rnd, toCrown, .5);
  }
}
/** A shrub: a few stems and clumps in a low ellipsoid R wide, H high; the lowest clumps sit on the ground (none floats). */
function shrub(M, P, rnd, o) {
  for (let i = 0; i < (o.stems ?? 4); i++) { const a = rnd() * 2 * Math.PI, r = o.R * .5 * rnd(); limb(M, [0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, o.H * (.45 + .3 * rnd())], .035, .015, P.bark, 4); }
  const c = [0, 0, o.H * .5], r = [o.R, o.R * (o.wide ?? 1), o.H * .5], toCrown = ellipsoidNormal(c, r);
  for (let i = 0; i < o.n; i++) {
    const s = o.size[0] + rnd() * (o.size[1] - o.size[0]), q = around(rnd, c, r);
    q[2] = Math.max(q[2], s * .55);
    clump(M, q, ball(s, .85), P.foliage, sunlit(o.pal, .4 + .35 * toCrown(q)[2] + .25 * q[2] / o.H + (rnd() - .5) * .25), rnd, toCrown, .5);
  }
}
/** A bare winter crown: a trunk h m splitting at once into three or so limbs, branching five times down to fine twigs (a lacy crown). */
function bareCrown(M, P, rnd, x, y, h) {
  const tips = [], lean = [(rnd() - .5) * .3, (rnd() - .5) * .3], top = [x + lean[0] * h, y + lean[1] * h, h];
  limb(M, [x, y, -.05], [x + lean[0] * .4, y + lean[1] * .4, .4], .3, .22, P.barkG, 7);
  limb(M, [x + lean[0] * .4, y + lean[1] * .4, .4], top, .22, .18, P.barkG, 7);
  grow(M, top, unit([lean[0], lean[1], 1]), .4, .18, 5, rnd, P.barkG, tips, { spread: .6, up: .35, shrink: .72, taper: .66, third: .45, twig: .02, wobble: .45, first: 1.6 });
}
/** A grass blade from `base` leaning `lean` toward unit (dx, dy), h m tall, curving over. */
const grassBlade = (M, base, dx, dy, h, lean, w, m, rgb) =>
  blade(M, [0, .35, .7, 1].map(t => [base[0] + dx * lean * h * t * t * 1.4, base[1] + dy * lean * h * t * t * 1.4, h * t * (1 - .25 * t * t)]), [w, w * .8, w * .5, w * .08], m, rgb);

/** Builders: (M, P, rnd) where P holds the materials (P.main: the look's colour, P.mainD / P.mainL a shade darker / lighter). */
/** A blob of foliage or bloom: a squat lathe of radius r on z. */
export const blob = (M, x, y, z, r, m, seg = 8) => M.lathe('z', [x, y, z], [[0, 0], [0, r * .55], [r * .45, r], [r * 1.05, r * .85], [r * 1.45, r * .35], [r * 1.55, 0]], seg, m);
/** v214's iron lamp post (0710): a 3.7 m post with a glass lantern. P: any palette with iron and lampG. */
export const lampPost = (M, P, x, y, z = 0) => { cylZ(M, x, y, z, z + .45, .14, P.iron, 8); cylZ(M, x, y, z + .45, z + 3.2, .05, P.iron, 6); M.box(x - .17, x + .17, y - .17, y + .17, z + 3.2, z + 3.6, P.lampG); M.box(x - .22, x + .22, y - .22, y + .22, z + 3.6, z + 3.72, P.iron); };
/** v214's flower pot (0710): terracotta, a shrub, red (fl 1) or violet (fl 2) blooms or none (0). P: any palette with pot, leaf, bloomR, bloomV. */
export function flowerPot(M, P, rnd, x, y, fl) {
  cylZ(M, x, y, 0, .42, .24, P.pot, 10); blob(M, x, y, .38, .3, P.leaf, 7);
  if (fl) for (let k = 0; k < 3; k++) blob(M, x + (rnd() - .5) * .3, y + (rnd() - .5) * .3, .62, .1, fl === 1 ? P.bloomR : P.bloomV, 5);
}

export const PROPS = {
  // ---------- v214, unchanged ----------
  boulder(M, P, rnd) { for (let i = 0; i < 3; i++) { const r = .45 + rnd() * .5; M.lathe('z', [(rnd() - .5) * 1.2, (rnd() - .5) * 1, -r * .3], [[0, 0], [0, r * .9], [r * .9, r], [r * 1.4, r * .6], [r * 1.55, 0]], 5, rnd() < .5 ? P.main : P.mainD); } },
  hay(M, P) { for (let i = 0; i < 2; i++) M.lathe('x', [-.7, (i - .5) * 1.5, .62], [[0, 0], [0, .62], [1.4, .62], [1.4, 0]], 10, P.hay); },
  log(M, P) { M.lathe('x', [-1.9, 0, .28], [[0, 0], [0, .28], [3.8, .24], [3.8, 0]], 7, P.bark); cyl(M, 1.6, 1.1, 0, .45, .34, P.bark, 7); M.box(1.4, 1.8, .9, 1.3, .44, .47, P.wood); },
  vineyard(M, P, rnd, v, rows = 5, len = 18, gap = 2.6) {   // v214's 18 m block cut to the hex: 3 rows of 5.5 m
    rows = 3; len = 5.5; gap = 2.0;
    for (let r = 0; r < rows; r++) { const y = (r - (rows - 1) / 2) * gap;
      for (let x = -len / 2; x <= len / 2 + 1e-6; x += 2.2) cylZ(M, x, y, 0, 1.45, .05, P.plankD, 5);
      for (let x = -len / 2; x < len / 2 - .2; x += 1.1) obox(M, x + .55, y + (rnd() - .5) * .08, .45 + rnd() * .1, (rnd() - .5) * .1, .58, .2 + rnd() * .06, .8 + rnd() * .25, .08, rnd() < .4 ? P.leafL : P.leaf); }
  },
  cart(M, P) {
    const yaw = 0, c = 1, s = 0, q = (a, b) => [a * c - b * s, a * s + b * c];
    obox(M, ...q(0, 0), .6, yaw, 1.15, .65, .22, .02, P.plank);
    [-1, 1].forEach(sd => { obox(M, ...q(0, sd * .62), .82, yaw, 1.15, .04, .3, 0, P.plankD); const w = q(-.1, sd * .78); M.lathe('y', [w[0], w[1] - .05, .55], [[0, 0], [0, .55], [.1, .55], [.1, 0]], 12, P.plankD); });
    [-1, 1].forEach(sd => { const a = q(1.1, sd * .4), b = q(2.6, sd * .3); beam(M, [a[0], a[1], .7], [b[0], b[1], .45], .04, P.plankD); });
    obox(M, ...q(-.3, 0), .82, yaw + .1, .5, .4, .45, .04, P.hay); crate(M, ...q(.5, .1), .82, yaw - .2, .3, .3, .4, P);
  },
  lamp(M, P) { lampPost(M, P, 0, 0); },
  /** v214's three flower pots by a door (0710). */
  pots(M, P, rnd) { for (const [x, y, fl] of [[0, 0, 1], [.7, .2, 2], [-.6, .3, 1]]) flowerPot(M, P, rnd, x, y, fl); },
  pile(M, P) {
    crate(M, 0, 0, 0, .1, .45, .45, .7, P); crate(M, .95, .1, 0, -.15, .45, .4, .6, P); crate(M, .4, .1, .7, .3, .4, .35, .55, P);
    drum(M, -.9, .5, P, false); drum(M, -.85, -.25, P, true); obox(M, 1.6, .9, 0, .4, .6, .55, .8, .06, P.hay);
  },
  crate(M, P, rnd) { crate(M, 0, 0, 0, 0, .45, .4, .55, P); if (rnd() < .6) crate(M, .1, .05, .55, .3 + rnd() * .3, .38, .32, .45, P); },
  drum(M, P, rnd) { drum(M, 0, 0, P, rnd() < .4); if (rnd() < .5) drum(M, .62, .2, P, rnd() < .4); },
  tyre(M, P, rnd) { const n = 1 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) tyre(M, 0, 0, k * .27, P); },
  hedgehog(M, P, rnd) {   // 0800's three steel bars, set on three feet as a real one stands: each bar 35° off the ground, 120° apart
    const a = rnd() * 3, h = .9 / Math.sqrt(3), w = .9 * Math.sqrt(2 / 3);
    for (let k = 0; k < 3; k++) { const dx = w * Math.cos(a + (2 * Math.PI * k) / 3), dy = w * Math.sin(a + (2 * Math.PI * k) / 3); beam(M, [-dx, -dy, 0], [dx, dy, 2 * h], .06, P.steelD); }
  },
  // ---------- vegetation (2026-12-19: grown from limbs and leaf clumps, replacing v214's lathe trees) ----------
  /** Oak: a stout trunk, limbs spreading three times, a broad rounded crown 7–9 m high. */
  oak(M, P, rnd) { broadleaf(M, P, rnd, 0, 0, { trunk: 1.6 + rnd() * .5, r: .3, lean: .25, len: 2, depth: 3, spread: .85, up: .25, per: 6, size: [.5, .85], pal: tint(P, [[44, 62, 32], [70, 94, 44], [112, 132, 62]]), core: 4 }); },
  /** A round broadleaf (lime, elm, plane) 6–8 m high, its crown taller than wide. */
  tree(M, P, rnd) { broadleaf(M, P, rnd, 0, 0, { trunk: 1.3 + rnd() * .4, r: .2, lean: .3, len: 1.8, depth: 3, spread: .65, up: .4, per: 6, size: [.45, .75], pal: tint(P, [[48, 68, 36], [78, 102, 50], [120, 138, 70]]) }); },
  /** Fruit trees: three low trees a few metres apart (an orchard corner; v214's was a 10 m block, more than a hex). */
  orchard(M, P, rnd) {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * Math.PI + rnd() * .5, d = 1.8 + rnd() * .6;
      broadleaf(M, P, rnd, Math.cos(a) * d, Math.sin(a) * d, { trunk: .8 + rnd() * .3, r: .12, lean: .4, len: 1.1, depth: 2, spread: .9, up: .25, per: 6, size: [.35, .55], pal: tint(P, [[56, 74, 38], [88, 110, 54], [130, 146, 78]]), core: 2 }); }
  },
  /** Olive: a short gnarled leaning trunk, an airy silver-green crown. */
  olive(M, P, rnd) { broadleaf(M, P, rnd, 0, 0, { trunk: .8 + rnd() * .3, r: .2, lean: .7, len: 1.1, depth: 2, spread: 1, up: .25, per: 7, size: [.32, .52], flat: .75, gap: .1, pal: tint(P, [[70, 80, 58], [108, 116, 86], [150, 156, 122]]), core: 2 }); },
  /** Umbrella thorn acacia: a short trunk forking wide under a flat crown. */
  acacia(M, P, rnd) { broadleaf(M, P, rnd, 0, 0, { trunk: 1.5 + rnd() * .4, r: .15, lean: .4, len: 1.9, depth: 2, spread: .85, up: .55, shrink: .8, per: 9, size: [.45, .7], flat: .5, bend: .85, pal: tint(P, [[60, 70, 38], [90, 100, 54], [126, 132, 76]]), core: 2 }); },
  /** Italian cypress: a dark green flame 6–9 m high. */
  cypress(M, P, rnd, v) { spindle(M, P, rnd, 0, 0, 6 + (v % 3) + rnd(), .8, tint(P, [[30, 46, 32], [44, 64, 40], [66, 88, 52]])); },
  /** Two cypresses side by side. */
  cypress2(M, P, rnd) { const pal = tint(P, [[30, 46, 32], [44, 64, 40], [66, 88, 52]]); spindle(M, P, rnd, -1, 0, 7 + rnd(), .8, pal); spindle(M, P, rnd, 1.1, .3, 6 + rnd(), .75, pal); },
  /** Stone pines: two tall leaning trunks under flat dark crowns. */
  pines(M, P, rnd) {
    const pal = tint(P, [[34, 50, 34], [52, 72, 44], [84, 102, 62]]);
    broadleaf(M, P, rnd, -.9, -.4, { trunk: 5 + rnd() * 1.5, r: .28, lean: .35, len: 2, depth: 2, spread: 1.25, up: 0, shrink: .85, per: 8, size: [.55, .85], flat: .45, bend: .85, pal, core: 0 });
    broadleaf(M, P, rnd, 1.2, .6, { trunk: 3.8 + rnd() * 1.2, r: .22, lean: .35, len: 1.7, depth: 2, spread: 1.25, up: 0, shrink: .85, per: 8, size: [.5, .8], flat: .45, bend: .85, pal, core: 0 });
  },
  /** Spruce (Ardennes): a dense dark cone 9–13 m high of drooping branch tiers. */
  fir(M, P, rnd) { conifer(M, P, rnd, 0, 0, 9 + rnd() * 4, 2 + rnd() * .6, tint(P, [[26, 40, 32], [40, 58, 44], [62, 82, 60]])); },
  /** A young spruce, 1.4–2.4 m. */
  sapling(M, P, rnd) { conifer(M, P, rnd, 0, 0, 1.4 + rnd(), .7 + rnd() * .2, tint(P, [[28, 44, 34], [44, 62, 46], [66, 86, 62]])); },
  /** A leafless winter broadleaf (beech, oak): grey limbs, fine twigs. */
  bare_tree(M, P, rnd) { bareCrown(M, P, rnd, 0, 0, 2 + rnd() * .8); },
  /** Bramble and hazel in winter: a low arching tangle of bare red-brown stems. */
  bramble(M, P, rnd) {
    const tips = [], stem = M.mat([96, 62, 52], { noise: 1.6 });
    for (let i = 0; i < 7; i++) { const a = rnd() * 2 * Math.PI; grow(M, [0, 0, 0], unit([Math.cos(a) * .7, Math.sin(a) * .7, 1]), .35, .03, 3, rnd, stem, tips, { spread: .9, up: -.1, shrink: .8, taper: .72, third: .35, twig: .014, wobble: .5 }); }
  },
  /** Grass tuft: curving blades, yellow-green to straw. */
  tuft(M, P, rnd) {
    const pal = tint(P, [[118, 134, 70], [152, 158, 90], [188, 178, 118]]);
    for (let i = 0; i < 26; i++) { const a = rnd() * 2 * Math.PI, d = rnd() * .14; grassBlade(M, [Math.cos(a) * d, Math.sin(a) * d, 0], Math.cos(a), Math.sin(a), .35 + rnd() * .45, .15 + rnd() * .35, .025, P.foliage, pal[i % 3]); }
  },
  /** Reeds: tall straight blades, a few dark seed heads. */
  reeds(M, P, rnd) {
    const pal = [[110, 118, 70], [148, 140, 90], [176, 164, 116]];
    for (let i = 0; i < 22; i++) { const a = rnd() * 2 * Math.PI, d = rnd() * .7; grassBlade(M, [Math.cos(a) * d, Math.sin(a) * d, 0], Math.cos(a), Math.sin(a), 1.2 + rnd() * .7, .05 + rnd() * .12, .03, P.foliage, pal[i % 3]); }
    for (let i = 0; i < 5; i++) { const a = rnd() * 2 * Math.PI, d = rnd() * .6, z = 1.5 + rnd() * .5; limb(M, [Math.cos(a) * d, Math.sin(a) * d, 0], [Math.cos(a) * d, Math.sin(a) * d, z], .012, .01, P.reed, 3); clump(M, [Math.cos(a) * d, Math.sin(a) * d, z + .1], ball(.04, 3), P.foliage, [92, 70, 48], rnd); }
  },
  /** Camel thorn: a low spiny shrub, bare twigs through sparse grey-green tufts. */
  camel_thorn(M, P, rnd) {
    const tips = [], pal = tint(P, [[84, 88, 60], [116, 118, 82], [148, 148, 106]]);
    for (let i = 0; i < 5; i++) { const a = rnd() * 2 * Math.PI; grow(M, [0, 0, 0], unit([Math.cos(a) * .7, Math.sin(a) * .7, 1]), .3, .025, 2, rnd, P.bark, tips, { spread: .9, up: .1, shrink: .85, taper: .7, third: .4, twig: .01, wobble: .4 }); }
    for (const t of tips) for (let k = 0; k < 2; k++) clump(M, t.p.map((v, e) => v + (rnd() - .5) * .15), ball(.08 + rnd() * .07, .8), P.foliage, sunlit(pal, .3 + .6 * rnd()), rnd);
  },
  /** Saltbush: a low silvery grey-green mound. */
  saltbush(M, P, rnd) { shrub(M, P, rnd, { R: .7 + rnd() * .2, H: .6 + rnd() * .2, n: 26, size: [.16, .26], pal: tint(P, [[90, 98, 78], [126, 134, 108], [164, 168, 144]]) }); },
  /** Broom and maquis: a dark upright shrub, yellow flower sprigs. */
  broom(M, P, rnd) {
    shrub(M, P, rnd, { R: .65 + rnd() * .2, H: 1.1 + rnd() * .3, n: 30, size: [.14, .24], stems: 6, pal: tint(P, [[42, 56, 32], [64, 82, 44], [96, 112, 60]]) });
    for (let i = 0; i < 8; i++) clump(M, around(rnd, [0, 0, 1], [.55, .55, .3]), ball(.06 + rnd() * .03), P.foliage, [206, 182, 72], rnd);
  },
  // ---------- new ----------
  /** Date palm: a ringed trunk 6–10 m leaning a little, a crown of drooping fronds, a skirt of dead ones. */
  palm(M, P, rnd) {
    const h = 6 + rnd() * 4, lean = [(rnd() - .5) * .9, (rnd() - .5) * .9], top = [lean[0], lean[1], h], n = 8;
    for (let i = 0; i < n; i++) {   // trunk in rings, thicker at the foot
      const t0 = i / n, t1 = (i + 1) / n, at = t => [lean[0] * t * t, lean[1] * t * t, h * t];
      const a = at(t0), b = at(t1), r0 = .26 - .08 * t0, r1 = .26 - .08 * t1;
      M.lathe('z', a, [[0, r0 * .92], [(b[2] - a[2]) * .7, r0], [b[2] - a[2], r1 * .92]], 7, i % 2 ? P.bark : P.barkL);
    }
    lobe(M, top[0], top[1], h - .1, .35, P.barkL);
    const fronds = 11 + Math.floor(rnd() * 4);
    for (let i = 0; i < fronds; i++) {
      const a = (i / fronds) * 6.283 + rnd() * .4, up = .3 + rnd() * .5, len = 3 + rnd() * .8, d = [Math.cos(a), Math.sin(a)];
      const pts = [0, .35, .7, 1].map(t => [top[0] + d[0] * len * t, top[1] + d[1] * len * t, h + up * Math.sin(t * 2.2) * 1.4 - t * t * 1.8]);
      blade(M, pts, [.05, .32, .26, .02], i % 3 ? P.main : P.mainL);
    }
    for (let i = 0; i < 6; i++) { const a = rnd() * 6.283, d = [Math.cos(a), Math.sin(a)]; blade(M, [0, .5, 1].map(t => [top[0] + d[0] * (.2 + t * .6), top[1] + d[1] * (.2 + t * .6), h - .2 - t * 1.6]), [.05, .18, .04], P.dead); }
  },
  /** A seif dune: a long ridge with a sharp crest, ~1.5 m high. */
  dune_long(M, P, rnd) { const sk = (rnd() - .5) * .4; mound(M, 3.3, 1.6, 1.1 + rnd() * .5, (x, y) => (1 - x * x) * (1 - Math.abs(y - sk * x) ** 1.4 * 1.15) - .02, P.sand); },
  /** A barchan: a crescent with a steep scooped lee face and horns trailing downwind. */
  dune_barchan(M, P, rnd) { const H = 1.2 + rnd() * .5; mound(M, 2.8, 2.8, H, (x, y) => { const r = 1 - x * x - y * y, lee = x > -.2 ? Math.max(0, .9 - Math.hypot(x - .55, y * 1.15) * 1.6) : 0; return r - lee * 1.3; }, P.sand); },
  /** A low rounded sand hummock. */
  dune_low(M, P, rnd) { mound(M, 2.4 + rnd() * .6, 1.8 + rnd() * .5, .6 + rnd() * .3, (x, y) => (1 - x * x - y * y) * (.8 + .2 * Math.cos(x * 3 + y * 2)), P.sand); },
  /** Scree: loose stones down a slope (v214's boulder, small and many). */
  scree_stones(M, P, rnd) { for (let i = 0; i < 9; i++) { const r = .12 + rnd() * .2; M.lathe('z', [(rnd() - .5) * 2.6, (rnd() - .5) * 2.2, -r * .3], [[0, 0], [0, r * .9], [r * .9, r], [r * 1.4, r * .6], [r * 1.55, 0]], 5, rnd() < .5 ? P.main : P.mainD); } },
  /** Stone rubble: a heap of broken blocks (as v214's ruin rubble). */
  rubble_stone(M, P, rnd) { for (let k = 0; k < 16; k++) { const d = rnd() * 1.3, a = rnd() * 6.283; obox(M, Math.cos(a) * d, Math.sin(a) * d, Math.max(0, .35 - d * .3) * rnd(), rnd() * 3, .15 + rnd() * .3, .12 + rnd() * .25, .12 + rnd() * .3, .04, rnd() < .55 ? P.main : P.mainD); } },
  /** Brick and roof-tile rubble (Italy). */
  rubble_brick(M, P, rnd) { for (let k = 0; k < 18; k++) { const d = rnd() * 1.3, a = rnd() * 6.283; obox(M, Math.cos(a) * d, Math.sin(a) * d, Math.max(0, .35 - d * .3) * rnd(), rnd() * 3, .12 + rnd() * .25, .1 + rnd() * .2, .1 + rnd() * .25, .04, rnd() < .5 ? P.main : rnd() < .6 ? P.roofD : P.mainD); } },
};

/**
 * The mesh of prop `id` in a look's colour ('#RRGGBB', as data/art gives it), variant v (0, 1, 2 …: v214 seeded each kind and variant the same
 * way, so a variant is the same every game). null when there is no builder.
 */
export function propMesh(id, colour, v = 0, snow = 0) {
  if (!PROPS[id]) return null;
  let seed = 11 + v * 7919 + id.length * 131;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const M = new Mesh(), P = palette(M, colour);
  PROPS[id](M, P, rnd, v);
  if (snow > 0) snowOn(M, snow);
  return M;
}

/** A prop's or line's materials: P.main the look's colour ('#RRGGBB'), P.mainD / P.mainL a shade darker / lighter, P.rgb the colour; v214's others kept. */
export function palette(M, colour) {
  const m = (c, o) => M.mat(c, { noise: 1.2, ...o }), rgb = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
  return {
    main: m(rgb), mainD: m(shade(rgb, .82)), mainL: m(shade(rgb, 1.15)), sand: m(rgb, { dirt: 0, noise: .6, shadow: false, recv: false }),   // a dune neither casts nor takes shadow: its own, on its far slope, read as a hollow
    bark: m([82, 64, 48]), barkL: m([112, 92, 68]), bark78: m([78, 62, 48], { noise: 1.4 }), pine: m([40, 62, 40]), dead: m([128, 104, 70]), flower: m([216, 190, 70]),
    oak1: m([58, 84, 40], { noise: 1.4 }), oak2: m([74, 100, 48], { noise: 1.4 }), oak3: m([92, 118, 56], { noise: 1.4 }), oak4: m([50, 72, 38], { noise: 1.4 }),
    tuft1: m([140, 164, 84], { noise: 1.4 }), tuft2: m([168, 174, 100], { noise: 1.4 }), tuft3: m([196, 184, 124], { noise: 1.4 }),
    grass: m([104, 130, 62]), reed: m([150, 140, 90]), hay: M.mat([196, 170, 104], { spec: .02, noise: 2.6 }), wood: M.mat([118, 90, 62], { spec: .03, noise: 1.5 }),
    woodD: M.mat([92, 70, 50], { spec: .03, noise: 1.5 }), plank: M.mat([112, 86, 60], { spec: .03, noise: 2.2 }), plankD: M.mat([78, 62, 46], { spec: .03, noise: 2.2 }),
    leaf: M.mat([58, 84, 52], { noise: 3.0, dirt: .2 }), leafD: M.mat([40, 62, 42], { noise: 3.0, dirt: .2 }), leafL: M.mat([92, 118, 64], { noise: 3.0, dirt: .2 }),
    roofD: M.mat([128, 68, 50], { spec: .04, noise: 2.4, dirt: .4 }), steel: M.mat([66, 68, 70], { spec: .25, noise: .6 }), steelD: m([44, 47, 50], { noise: 1.1 }),
    foliage: M.mat([80, 100, 56], { noise: 2.2, dirt: .12, soft: true }), barkG: m([104, 98, 90], { noise: 1.6 }), rgb,
    iron: M.mat([40, 42, 44], { spec: .3, noise: .4 }), lampG: M.mat([236, 214, 150], { spec: .6, noise: 0, dirt: 0 }), pot: m([170, 98, 64]), bloomR: m([196, 52, 56], { noise: 1.4 }), bloomV: m([150, 112, 190], { noise: 1.4 }),
    tyre: M.mat([33, 34, 36], { noise: .6, dirt: .3 }), drumG: M.mat([74, 84, 64], { spec: .15, noise: .8 }), drumR: M.mat([124, 46, 38], { spec: .15, noise: .8 }),
  };
}

const SNOW = [236, 240, 245];
/** Snow lying on a prop: each vertex mixed toward snow white by how far its normal faces up (none below 15° above level). */
export function snowOn(M, snow) {
  const { N, C } = M;
  for (let t = 0; t < M.M.length; t++) {
    const i = t * 9, w = [0, 3, 6].map(o => { const z = N[i + o + 2] / Math.hypot(N[i + o], N[i + o + 1], N[i + o + 2]), s = Math.min(1, Math.max(0, (z - .25) / .6)); return snow * s * s * (3 - 2 * s); });
    if (!w.some(Boolean)) continue;
    const c = C[i] >= 0 ? C.slice(i, i + 9) : [0, 1, 2].flatMap(() => M.mats[M.M[t]].c);
    for (let k = 0; k < 9; k++) C[i + k] = c[k] + (SNOW[k % 3] - c[k]) * w[(k / 3) | 0];
  }
}

// px per metre a frame is baked at: the smallest of these at least 1.4× the shown scale (art-direction §5.2: props baked
// at 1.5× display scale), so zoom 1 (5.4 px per metre) bakes a quarter of the pixels zoom 3 does
export const BAKES = [8, 12, 16];
export const bakeScale = scale => BAKES.find(b => b >= scale * 1.4) ?? BAKES[BAKES.length - 1];
// degrees per frame, frame cache cap (oldest dropped first); a dune is ground: no cast shadow
const STEP = 15, FRAMES = 1500, FLAT = new Set(['dune_long', 'dune_barchan', 'dune_low']);

/**
 * Prop sprites: each prop (id, colour, variant) baked at the nearest 15° step, the view's pitch and the zoom's bake scale
 * (bakeScale), once, then scaled to the zoom. → { draw(ctx, id, colour, v, x, y, { angle, scale, pitch, snow = 0, bake = true }) → false when there is no builder }
 * (angle: degrees on screen, the prop's own turn plus the view's yaw; scale: px per metre; (x, y): the prop's foot; snow: the look's snow cover;
 * bake false: bake nothing, draw the nearest step already baked at any bake scale, or nothing — a gliding camera must not
 * stall).
 */
export function createPropSprites(makeCanvas, { grow = 1, grown = [] } = {}) {   // grow: the human scale, for the man-made props in grown (terrain.json human_scale)
  const meshes = new Map(), frames = new Map(), big = new Set(grown);
  return {
    draw(ctx, id, colour, v, x, y, { angle, scale, pitch, snow = 0, bake = true }) {
      if (!PROPS[id]) return false;
      if (big.has(id)) scale *= grow;
      const mk = `${id}|${colour}|${v}|${snow}`, step = ((Math.round(angle / STEP) % 24) + 24) % 24, want = bakeScale(scale), fk = (b, s) => `${mk}|${s}|${pitch}|${b}`;
      let f = frames.get(fk(want, step));
      for (const b of bake ? [] : [want, ...BAKES]) for (let d = 0; !f && d <= 12; d++) f = frames.get(fk(b, (step + d) % 24)) ?? frames.get(fk(b, (step + 24 - d) % 24));
      if (!f && !bake) return true;
      if (!f) {
        if (!meshes.has(mk)) meshes.set(mk, propMesh(id, colour, v, snow));
        f = Object.assign(bakeSprite(meshes.get(mk), { yaw: (step * STEP * Math.PI) / 180, pitch, scale: want, makeCanvas, shadow: !FLAT.has(id) }), { scale: want });
        if (frames.size >= FRAMES) frames.delete(frames.keys().next().value);
        frames.set(fk(want, step), f);
      }
      const k = scale / f.scale;
      ctx.drawImage(f.canvas, x - f.ox * k, y - f.oy * k, f.canvas.width * k, f.canvas.height * k);
      return true;
    },
  };
}
