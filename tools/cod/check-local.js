// Integrity checks of the local base figures (tools/cod/build-local.js), run before any render: every body must pass.
//   weights   every vertex's skin weights sum to 1 (no orphan vertex left at the origin)
//   stretch   no triangle in the 'ready' pose grows past 12 cm and 3 times its bind size (a spike)
//   detached  every vertex lies near its main bone (a hand or a coat flap left behind by a bad weight)
//   seam      a face donor's neck shows no gap above the collar of each body of its faction
// node tools/cod/check-local.js   → a line per figure, exit 1 if any check fails
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCAL_FIGURES } from '../../src/services/data/index.js';
import { skinMesh, poseBones, wornFigure } from '../../src/presentation/models/index.js';
import { poseFor } from '../../src/presentation/models/poses.js';

export const LIMITS = { stretch: [0.12, 3], hand: 0.16, limb: 0.24, leg: 0.36, trunk: 0.42, seam: 0.03 };
const reach = name => (/^(hand|thumb|index|middle|ring|pinky)/.test(name) ? LIMITS.hand : /^(upperarm|lowerarm|clavicle)/.test(name) ? LIMITS.limb
  : /^(thigh|calf|foot|ball)/.test(name) ? LIMITS.leg : LIMITS.trunk);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const at = (P, q) => [P[q * 3], P[q * 3 + 1], P[q * 3 + 2]];

/** Distance from point p to bone k's segment (its head to its first child's head). */
function boneDist(fig, k, p) {
  const a = fig.bones[k].head, c = fig.bones.find(b => b.parent === k)?.head ?? a, d = sub(c, a), v = sub(p, a);
  const t = Math.max(0, Math.min(1, dot(v, d) / (dot(d, d) || 1))), e = [v[0] - t * d[0], v[1] - t * d[1], v[2] - t * d[2]];
  return Math.hypot(...e);
}

/** A body's problems: [{ check, mesh, count, worst }] (empty: clean). pose: posed bones (poseBones) for the stretch check. */
export function checkFigure(fig, pose) {
  const out = [], add = (check, mesh, list) => list.length && out.push({ check, mesh, count: list.length, worst: Math.max(...list) });
  fig.meshes.forEach((m, i) => {
    const name = `${i}:${m.part}`, n = m.P.length / 3, bad = [], far = [], long = [];
    for (let q = 0; q < n; q++) {
      const w = m.W.slice(q * 4, q * 4 + 4), s = w.reduce((a, b) => a + b, 0);
      if (!(Math.abs(s - 1) < 0.01)) bad.push(Math.abs(s - 1) || 1);
      const k = m.J[q * 4 + w.indexOf(Math.max(...w))], d = boneDist(fig, k, at(m.P, q));
      if (d > reach(fig.bones[k].name)) far.push(d);
    }
    if (pose) {
      const { P } = skinMesh(fig, m, pose), edge = (A, a, b) => Math.hypot(...sub(at(A, a), at(A, b)));
      for (let t = 0; t < m.I.length; t += 3) {
        const [a, b, c] = m.I.slice(t, t + 3), r = Math.max(edge(P, a, b), edge(P, b, c), edge(P, a, c)), r0 = Math.max(edge(m.P, a, b), edge(m.P, b, c), edge(m.P, a, c));
        if (r > LIMITS.stretch[0] && r > LIMITS.stretch[1] * r0) long.push(r);
      }
    }
    add('weights', name, bad); add('detached', name, far); add('stretch', name, long);
  });
  return out;
}

/** How far a face's neck shows above the collar of the body it is worn on, in m: each open-edge vertex of the face below
 * the neck bone against the highest body vertex within 10 cm across (0: the collar covers the neck all round). */
export function neckSeam(body, face) {
  const worn = wornFigure({ figures: { b: body, f: face }, figure: null }, { body: 'b', face: 'f' });
  const neck = worn.bones.find(b => b.name === 'neck_01').head[2] + 0.03;
  const rest = worn.meshes.filter(m => !m.face).flatMap(m => Array.from({ length: m.P.length / 3 }, (_, q) => at(m.P, q)));
  let worst = 0;
  for (const m of worn.meshes.filter(m => m.face)) {
    const uses = new Map(), key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
    for (let t = 0; t < m.I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = key(m.I[t + a], m.I[t + b]); uses.set(k, (uses.get(k) ?? 0) + 1); }
    const ring = new Set([...uses].filter(([, u]) => u === 1).flatMap(([k]) => k.split(',').map(Number)).filter(q => m.P[q * 3 + 2] < neck));
    for (const q of ring) {
      const p = at(m.P, q), top = Math.max(-Infinity, ...rest.filter(r => Math.hypot(r[0] - p[0], r[1] - p[1]) < 0.1).map(r => r[2]));
      worst = Math.max(worst, p[2] - top);
    }
  }
  return worst;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = path.join(root, LOCAL_FIGURES);
  const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), index = read(path.join(dir, 'index.json')), poses = read(path.join(root, 'data/art/poses.json'));
  const figs = {}, fig = id => (figs[id] ??= read(path.join(dir, `${id}.json`)));
  let failed = 0;
  for (const [base, ids] of Object.entries(index.bases)) for (const id of ids) {
    const f = fig(id), probs = checkFigure(f, poseBones(f, poseFor(f, poses, 'ready', 'L', { build: {} }).pose));
    failed += probs.length > 0;
    console.log(`${probs.length ? 'FAIL' : 'ok  '} ${base} ${id}${probs.map(p => `\n     ${p.check} ${p.mesh}: ${p.count}, worst ${p.worst.toFixed(3)}`).join('')}`);
  }
  const pools = {};   // a pool's bodies: its faction file's
  const faction = Object.fromEntries(fs.readdirSync(path.join(root, 'tools/cod/bases')).map(f => read(path.join(root, 'tools/cod/bases', f))).map(j => [j.faces, Object.values(j.bases).flatMap(b => b.variants)]));
  for (const pool of Object.keys(index.faces)) pools[pool] = faction[pool] ?? [];
  for (const [pool, ids] of Object.entries(index.faces)) for (const id of ids) {
    const gaps = pools[pool].map(b => (b === id ? 0 : neckSeam(fig(b), fig(id)))), bad = gaps.some(g => g > LIMITS.seam);   // his own body is the source mesh
    failed += bad;
    console.log(`${bad ? 'FAIL' : 'ok  '} face ${pool} ${id}: neck gap ${gaps.map(g => g.toFixed(3)).join(' ')} (on ${pools[pool].join(' ')})`);
  }
  process.exit(failed ? 1 : 0);
}
