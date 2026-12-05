// The imported CC0 figure (data/art/figure/, tools/import-figure.js) turned into a Mesh: linear-blend skinning on its
// 65-bone rig, coloured from its vertex colours (docs/character-plan.md §2, §9). Pose and build come in D7-2c.
import { Mesh } from './bake.js';

const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mul3 = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const app3 = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

/**
 * Each bone's world transform for a pose: pose = { boneName: 3×3 rotation (row-major, world axes) about the bone's
 * rest head }; children follow their parent. → [{ R, h }] per bone (h = the posed head).
 */
export function poseBones(fig, pose = {}) {
  const out = [];
  const at = k => {
    if (out[k]) return out[k];
    const b = fig.bones[k], own = pose[b.name] ?? I3;
    if (b.parent < 0) return (out[k] = { R: own, h: b.head });
    const p = at(b.parent), ph = fig.bones[b.parent].head, d = app3(p.R, [b.head[0] - ph[0], b.head[1] - ph[1], b.head[2] - ph[2]]);
    return (out[k] = { R: mul3(p.R, own), h: [p.h[0] + d[0], p.h[1] + d[1], p.h[2] + d[2]] });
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
      const k = m.J[q * 4 + t], { R, h } = X[k], h0 = fig.bones[k].head, a = app3(R, [v[0] - h0[0], v[1] - h0[1], v[2] - h0[2]]), b = app3(R, nv);
      for (let c = 0; c < 3; c++) { P[q * 3 + c] += w * (h[c] + a[c]); N[q * 3 + c] += w * b[c]; }
    }
  }
  return { P, N };
}

/**
 * The figure as a Mesh. look = data/art/body.json: { parts: { <part>: { spec, noise, tint? } } } (tint multiplies the
 * vertex colour, for the grey hair texture); pose as in poseBones.
 */
export function figureMesh(fig, look, pose) {
  const M = new Mesh(), X = poseBones(fig, pose);
  for (const m of fig.meshes) {
    const p = look.parts[m.part] ?? {}, mat = M.mat([128, 128, 128], { spec: p.spec ?? 0, noise: p.noise ?? 0.3, dirt: p.dirt ?? 0 }), tint = p.tint;
    const { P, N } = skinMesh(fig, m, X), v = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], nv = i => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
    const col = i => tint ? [0, 1, 2].map(c => (m.C[i * 3 + c] * tint[c]) / 255) : [m.C[i * 3], m.C[i * 3 + 1], m.C[i * 3 + 2]];
    for (let t = 0; t < m.I.length; t += 3) { const [a, b, c] = [m.I[t], m.I[t + 1], m.I[t + 2]]; M.tri(v(a), v(b), v(c), nv(a), nv(b), nv(c), mat, col(a), col(b), col(c)); }
  }
  return M;
}
