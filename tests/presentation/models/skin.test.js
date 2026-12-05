import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { poseBones, skinMesh, figureMesh } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/art/${f}`, import.meta.url)));
const look = read('body.json'), fig = read(`figure/${look.figure}.json`);
const bone = n => fig.bones.findIndex(b => b.name === n);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('figure: the imported CC0 man is 1.75 m, feet on the ground, 65 bones with parents first-class, weights sum to 1', () => {
  assert.equal(fig.bones.length, 65);
  let lo = Infinity, hi = -Infinity;
  for (const m of fig.meshes) {
    for (let i = 2; i < m.P.length; i += 3) { lo = Math.min(lo, m.P[i]); hi = Math.max(hi, m.P[i]); }
    for (let q = 0; q < m.W.length; q += 4) assert.ok(Math.abs(m.W[q] + m.W[q + 1] + m.W[q + 2] + m.W[q + 3] - 1) < 1e-6, `${m.part} vertex ${q / 4}`);
    assert.ok(m.J.every(k => k >= 0 && k < fig.bones.length), m.part);
    assert.equal(m.C.length, m.P.length, `${m.part} colours`);
  }
  assert.ok(Math.abs(lo) < 1e-4 && Math.abs(hi - 1.75) < 1e-3, `${lo} … ${hi}`);
  assert.ok(fig.bones.every(b => b.parent < fig.bones.length), 'parents');
  assert.deepEqual(new Set(fig.meshes.map(m => m.part)), new Set(Object.keys(look.parts)), 'every part has its shading in body.json');
});

test('skin: the bind pose reproduces the imported positions within 1 mm', () => {
  const X = poseBones(fig);
  for (const m of fig.meshes) {
    const { P } = skinMesh(fig, m, X);
    let worst = 0;
    for (let i = 0; i < P.length; i++) worst = Math.max(worst, Math.abs(P[i] - m.P[i]));
    assert.ok(worst < 0.001, `${m.part}: ${worst}`);
  }
});

test('skin: bending the left elbow 90° swings the hand around it and leaves the other arm alone', () => {
  const rz = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
  const X = poseBones(fig, { lowerarm_l: rz(Math.PI / 2) }), el = bone('lowerarm_l'), ha = bone('hand_l'), hr = bone('hand_r');
  const h0 = fig.bones[ha].head, e0 = fig.bones[el].head, h1 = X[ha].h;
  assert.ok(Math.abs(dist(h1, X[el].h) - dist(h0, e0)) < 1e-9, 'forearm length kept');
  assert.ok(dist(h1, h0) > 0.3, `the hand moved ${dist(h1, h0)}`);
  assert.deepEqual(X[hr].h, fig.bones[hr].head);
});

test('figureMesh: every triangle carries vertex colours; the hair is darker than the skin', () => {
  const M = figureMesh(fig, look);
  assert.equal(M.C.length, M.P.length);
  assert.ok(M.C.every(c => c >= 0));
  const mean = part => { const m = fig.meshes.find(x => x.part === part), t = look.parts[part].tint; let s = 0; for (let i = 0; i < m.C.length; i += 3) s += t ? m.C[i] * t[0] / 255 : m.C[i]; return s / (m.C.length / 3); };
  assert.ok(mean('hair') < mean('skin') - 60, `hair ${mean('hair')} skin ${mean('skin')}`);
});
