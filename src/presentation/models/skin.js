// The imported CC0 figure (data/art/figure/, tools/import-figure.js) turned into a Mesh: linear-blend skinning on its
// 65-bone rig with a per-bone build scale, per-man variation, two-bone IK, coloured from its vertex colours
// (docs/character-plan.md §2, §9).
import { Mesh } from './bake.js';
import { createRng } from '../../services/rng/index.js';

const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mul3 = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const tr3 = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const app3 = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** The rotation (row-major 3×3) about `axis` by `a` rad. */
export function rotation(axis, a) {
  const [x, y, z] = nrm(axis), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}
/** Rotation whose columns are the frame (f, p, f × p) of two directions, p made square to f. */
const basis = (f, q) => { const a = nrm(f), b = nrm(sub(q, a.map(x => x * dot(q, a)))), c = cross(a, b); return [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]]; };
/** The shortest rotation taking direction a onto direction b. */
const between = (a, b) => { const u = nrm(a), v = nrm(b), ax = cross(u, v), s = Math.hypot(...ax); return s < 1e-9 ? I3 : rotation(ax, Math.atan2(s, dot(u, v))); };

// Each bone's build frame [along, lateral, depth]: along points to its main child (to its parent's end for a leaf),
// lateral is the figure's left (up for bones that run left-right, the arms), depth completes the frame.
const frames = new WeakMap();
function frameOf(fig) {
  if (frames.has(fig)) return frames.get(fig);
  const kids = fig.bones.map((_, k) => fig.bones.map((b, i) => (b.parent === k ? i : -1)).filter(i => i >= 0));
  const F = fig.bones.map((b, k) => {
    const c = kids[k].find(i => !/thumb|index|middle|pinky|ring|clavicle|thigh/.test(fig.bones[i].name)) ?? kids[k][0];
    const a = nrm(c !== undefined ? sub(fig.bones[c].head, b.head) : b.parent >= 0 ? sub(b.head, fig.bones[b.parent].head) : [0, 0, 1]);
    const ref = Math.abs(a[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], u = nrm(sub(ref, a.map(x => x * dot(ref, a))));
    return [a, u, cross(a, u)];
  });
  frames.set(fig, F);
  return F;
}
/** The bone's build scale as a matrix: s = [along, lateral, depth] in its frame F. */
const scaleIn = (F, s) => { const m = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let e = 0; e < 3; e++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 3 + c] += F[e][r] * F[e][c] * s[e]; return m; };

/**
 * One man's variation from his seed (look.variation: height ± m, girth ± fraction, skin and hair tints to pick from).
 * → { height, girth, skin, hair }
 */
export function manFor(look, seed) {
  const v = look.variation, r = createRng(seed), pm = x => (r.next() * 2 - 1) * x;
  return { height: look.height + pm(v.height), girth: 1 + pm(v.girth), skin: v.skin[r.int(v.skin.length)], hair: v.hair[r.int(v.hair.length)] };
}

/**
 * Each bone's world transform for a pose and build: pose = { boneName: 3×3 rotation (row-major, world axes) about the
 * bone's head, relative to its parent; offset?: [x, y, z] m moves the whole figure }; build = { boneName without _l/_r: [along, lateral, depth] }, girth multiplies
 * every lateral and depth. Children's heads follow their parent's rotation and scale; scale is not passed down.
 * → [{ R (rotation), A (rotation × scale), B (rotation × the length scale only, for garments), h (head) }] per bone
 */
export function poseBones(fig, pose = {}, build = {}, girth = 1) {
  const F = frameOf(fig), out = [];
  const at = k => {
    if (out[k]) return out[k];
    const b = fig.bones[k], own = pose[b.name] ?? I3, s = build[b.name.replace(/_[lr]$/, '')] ?? [1, 1, 1];
    const S = scaleIn(F[k], [s[0], s[1] * girth, s[2] * girth]), L = scaleIn(F[k], [s[0], 1, 1]);
    if (b.parent < 0) return (out[k] = { R: own, A: mul3(own, S), B: mul3(own, L), h: pose.offset ? b.head.map((x, i) => x + pose.offset[i]) : b.head });
    const p = at(b.parent), d = app3(p.A, sub(b.head, fig.bones[b.parent].head)), R = mul3(p.R, own);
    return (out[k] = { R, A: mul3(R, S), B: mul3(R, L), h: [p.h[0] + d[0], p.h[1] + d[1], p.h[2] + d[2]] });
  };
  fig.bones.forEach((_, k) => at(k));
  return out;
}

/** Skinned positions and normals of one imported mesh for posed bones X (poseBones). → { P, N } flat arrays */
export function skinMesh(fig, m, X) {
  const n = m.P.length / 3, P = new Float64Array(n * 3), N = new Float64Array(n * 3);
  for (let q = 0; q < n; q++) {
    const v = [m.P[q * 3], m.P[q * 3 + 1], m.P[q * 3 + 2]], nv = [m.N[q * 3], m.N[q * 3 + 1], m.N[q * 3 + 2]];
    for (let t = 0; t < 4; t++) {
      const w = m.W[q * 4 + t];
      if (!w) continue;
      const k = m.J[q * 4 + t], { R, A, h } = X[k], a = app3(A, sub(v, fig.bones[k].head)), b = app3(R, nv);
      for (let c = 0; c < 3; c++) { P[q * 3 + c] += w * (h[c] + a[c]); N[q * 3 + c] += w * b[c]; }
    }
  }
  return { P, N };
}

/**
 * Two-bone IK: turn chain [root, mid, end] (e.g. upperarm_l, lowerarm_l, hand_l) so the end bone's head reaches
 * `target`, the mid joint bending toward `pole` (a direction). The joint is a hinge: the root is turned so that its
 * bind-space `flex` direction (where the end moves when the joint bends: forward for an elbow) faces the bend, and the
 * mid bone only bends about the hinge, so the limb never bends backward or sideways. Out of reach: the limb points
 * straight at it. → a new pose with the root and mid rotations set.
 */
export function solveLimb(fig, pose, chain, target, pole, build = {}, girth = 1, flex = [1, 0, 0]) {
  const ix = chain.map(n => fig.bones.findIndex(b => b.name === n)), X = poseBones(fig, pose, build, girth), [A, B, C] = ix.map(k => X[k].h);
  const l1 = Math.hypot(...sub(B, A)), l2 = Math.hypot(...sub(C, B)), d = Math.min(Math.max(Math.hypot(...sub(target, A)), Math.abs(l1 - l2) + 1e-6), l1 + l2 - 1e-6);
  const t = nrm(sub(target, A)), p = nrm(sub(pole, t.map(x => x * dot(pole, t)))), ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  const B2 = A.map((x, i) => x + l1 * (ca * t[i] + sa * p[i])), C2 = B2.map((x, i) => x + l2 * nrm(sub(target, B2))[i]);
  // the bones' rest directions (bind space, with the build) and the hinge's front, square to the root bone
  const a0 = nrm(app3(tr3(X[ix[0]].R), sub(B, A))), a1 = nrm(app3(tr3(X[ix[1]].R), sub(C, B))), f0 = nrm(sub(flex, a0.map(x => x * dot(flex, a0))));
  const U = nrm(sub(B2, A)), F = nrm(sub(C2, B2)), bend = sub(F, U.map(x => x * dot(F, U)));
  const front = Math.hypot(...bend) > 1e-6 ? nrm(bend) : p.map(x => -x);   // straight limb: the elbow points to the pole, the front away from it
  const Wa = mul3(basis(U, front), tr3(basis(a0, f0))), Wb = mul3(between(app3(Wa, a1), F), Wa);
  const parentR = fig.bones[ix[0]].parent >= 0 ? X[fig.bones[ix[0]].parent].R : I3;
  return { ...pose, [chain[0]]: mul3(tr3(parentR), Wa), [chain[1]]: mul3(tr3(Wa), Wb) };
}

/**
 * The colour multiplier (×/255) of a figure part for a man: skin is scaled from the texture's own face colour
 * (look.parts.skin.base) to his tone (man.skin, else look.parts.skin.tone); hair and brows take his hair tint; other
 * parts their own `tint`. → [r, g, b] or undefined (vertex colours as imported)
 */
export function tintOf(look, part, man) {
  const p = look.parts[part] ?? {};
  if (part === 'skin') { const tone = man?.skin ?? p.tone; return tone && p.base ? tone.map((c, i) => (c * 255) / p.base[i]) : p.tint; }
  return ((part === 'hair' || part === 'brows') && man?.hair) || p.tint;
}

/**
 * Vertex colour of body mesh m (not a garment): the texture colour times its tint (tintOf) and the part's `regions`
 * scale, e.g. the hands darker than the palm-lit texture; blended by bone weight so no seam shows. → i => [r, g, b]
 */
export function partColour(fig, look, m, man) {
  const tint = tintOf(look, m.part, man), R = look.parts[m.part]?.regions;
  if (!tint) return i => [m.C[i * 3], m.C[i * 3 + 1], m.C[i * 3 + 2]];
  const sc = R?.length ? fig.bones.map(b => R.find(r => r.bones.some(p => b.name.startsWith(p)))?.scale ?? [1, 1, 1]) : null;
  return i => [0, 1, 2].map(c => { let s = 1; if (sc) { s = 0; for (let t = 0; t < 4; t++) s += m.W[i * 4 + t] * sc[m.J[i * 4 + t]][c]; }
    return Math.min(255, (m.C[i * 3 + c] * tint[c] * s) / 255); });
}

/**
 * The figure as a Mesh. look = data/art/body.json (parts: { spec, noise, dirt, tint }, build); man = manFor(…) or
 * omitted for the base man; pose as in poseBones. Skin tone, hair tints and region scales multiply the vertex colours (partColour; the hair texture is
 * grey); the whole figure scales to the man's height.
 */
export function figureMesh(fig, look, { pose, man } = {}) {
  const M = new Mesh(), X = poseBones(fig, pose, look.build, man?.girth ?? 1), k = (man?.height ?? fig.height) / fig.height;
  for (const m of fig.meshes) {
    const p = look.parts[m.part] ?? {}, mat = M.mat([128, 128, 128], { spec: p.spec ?? 0, noise: p.noise ?? 0.3, dirt: p.dirt ?? 0 });
    const { P, N } = skinMesh(fig, m, X), v = i => [P[i * 3] * k, P[i * 3 + 1] * k, P[i * 3 + 2] * k], nv = i => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
    const col = partColour(fig, look, m, man);
    for (let t = 0; t < m.I.length; t += 3) { const [a, b, c] = [m.I[t], m.I[t + 1], m.I[t + 2]]; M.tri(v(a), v(b), v(c), nv(a), nv(b), nv(c), mat, col(a), col(b), col(c)); }
  }
  return M;
}
