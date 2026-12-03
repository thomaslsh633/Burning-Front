import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ik, skeleton, figure, Mesh } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/art/${f}`, import.meta.url)));
const body = read('body.json'), poses = read('poses.json').poses;
const frames = Object.entries(poses).flatMap(([n, p]) => (Array.isArray(p) ? p.map((f, i) => [`${n} ${i + 1}`, f]) : [[n, p]]));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('ik: bone lengths kept, the end on the target, the bend toward the hint; out of reach it straightens', () => {
  const r = ik([0, 0, 1], [0.2, 0, 0.3], 0.4, 0.4, [1, 0, 0]);
  assert.ok(Math.abs(dist([0, 0, 1], r.mid) - 0.4) < 1e-9 && Math.abs(dist(r.mid, r.end) - 0.4) < 1e-9);
  assert.ok(dist(r.end, [0.2, 0, 0.3]) < 1e-9);
  assert.ok(r.mid[0] > 0.1, 'the knee goes toward the hint');
  const far = ik([0, 0, 1], [0, 0, -1], 0.4, 0.4, [1, 0, 0]);
  assert.ok(Math.abs(dist([0, 0, 1], far.end) - 0.8) < 1e-3, 'pulled in to full reach');
});

test('Mesh.surface: a sphere field gives vertices on the sphere with outward normals', () => {
  const M = new Mesh(), m = M.mat([1, 1, 1]);
  M.surface((x, y, z) => Math.hypot(x, y, z) - 0.5, [-0.6, -0.6, -0.6], [0.6, 0.6, 0.6], 0.05, () => m);
  assert.ok(M.M.length > 500);
  for (let i = 0; i < M.P.length; i += 3) {
    const r = Math.hypot(M.P[i], M.P[i + 1], M.P[i + 2]);
    assert.ok(Math.abs(r - 0.5) < 0.01, `vertex at radius ${r.toFixed(3)}`);
    assert.ok((M.P[i] * M.N[i] + M.P[i + 1] * M.N[i + 1] + M.P[i + 2] * M.N[i + 2]) / r > 0.99, 'normal not outward');
  }
});

/** Connected pieces of a mesh: triangles sharing a vertex position belong together. */
function pieces(M) {
  const ids = new Map(), up = [], find = a => (up[a] === a ? a : (up[a] = find(up[a])));
  const id = i => { const k = `${M.P[i].toFixed(5)},${M.P[i + 1].toFixed(5)},${M.P[i + 2].toFixed(5)}`; if (!ids.has(k)) { ids.set(k, up.length); up.push(up.length); } return ids.get(k); };
  for (let t = 0; t < M.M.length; t++) { const a = find(id(t * 9)); for (const k of [3, 6]) up[find(id(t * 9 + k))] = a; }
  return new Set(up.map((_, i) => find(i))).size;
}

test('every pose: hands and feet reach their targets, one body surface standing on the ground, 1.75 m tall standing', () => {
  for (const [name, p] of frames) {
    const k = skeleton(body, p), M = figure(body, p);
    k.ankles.forEach((a, i) => assert.ok(dist(a, p.feet[i].at) < 1e-3, `${name}: foot ${i} short of its target`));
    k.wrists.forEach((w, i) => assert.ok(dist(w, p.hands[i]) < 1e-3, `${name}: hand ${i} short of its target`));
    let lo = Infinity, hi = -Infinity;
    for (let i = 2; i < M.P.length; i += 3) { lo = Math.min(lo, M.P[i]); hi = Math.max(hi, M.P[i]); }
    assert.ok(lo > -0.01 && lo < 0.01, `${name}: lowest point ${lo.toFixed(3)} not on the ground`);
    if (name === 'ready') assert.ok(Math.abs(hi - body.height) < 0.03, `standing height ${hi.toFixed(3)}`);
    // two meshes: the body and the finer head mesh over it (figure: detail); each must be one piece, nothing floats off
    assert.equal(pieces(M), 2, `${name}: the body or head is not one surface (head, arms and legs blend into the torso)`);
  }
});
