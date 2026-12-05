import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { poseBones, skinMesh, figureMesh, manFor, solveLimb, rotation, tintOf, partColour } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/art/${f}`, import.meta.url)));
const look = read('body.json'), fig = read(`figure/${look.figure}.json`);
const bone = n => fig.bones.findIndex(b => b.name === n);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('figure: the imported CC0 man is 1.75 m (hair on top), feet on the ground, 65 bones with parents first-class, weights sum to 1', () => {
  assert.equal(fig.bones.length, 65);
  let lo = Infinity, hi = -Infinity;
  for (const m of fig.meshes) {
    if (m.part === 'skin') for (let i = 2; i < m.P.length; i += 3) { lo = Math.min(lo, m.P[i]); hi = Math.max(hi, m.P[i]); }
    for (let q = 0; q < m.W.length; q += 4) assert.ok(Math.abs(m.W[q] + m.W[q + 1] + m.W[q + 2] + m.W[q + 3] - 1) < 1e-6, `${m.part} vertex ${q / 4}`);
    assert.ok(m.J.every(k => k >= 0 && k < fig.bones.length), m.part);
    assert.equal(m.C.length, m.P.length, `${m.part} colours`);
  }
  assert.ok(Math.abs(lo) < 1e-4 && Math.abs(hi - 1.75) < 1e-3, `${lo} … ${hi}`);
  assert.ok(fig.bones.every(b => b.parent < fig.bones.length), 'parents');
  assert.deepEqual(new Set(fig.meshes.filter(m => !m.zones).map(m => m.part)), new Set(Object.keys(look.parts)), 'every body part has its shading in body.json');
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
  assert.ok(dist(X[hr].h, fig.bones[hr].head) < 1e-9);
});

test('figureMesh: every triangle carries vertex colours; the hair is darker than the skin', () => {
  const M = figureMesh(fig, look);
  assert.equal(M.C.length, M.P.length);
  assert.ok(M.C.every(c => c >= 0));
  const mean = part => { const m = fig.meshes.find(x => x.part === part), t = look.parts[part].tint; let s = 0; for (let i = 0; i < m.C.length; i += 3) s += t ? m.C[i] * t[0] / 255 : m.C[i]; return s / (m.C.length / 3); };
  assert.ok(mean('hair') < mean('skin') - 60, `hair ${mean('hair')} skin ${mean('skin')}`);
});

test('tintOf: skin goes from the texture\'s face colour to the man\'s tone; hair takes his tint', () => {
  const sk = look.parts.skin, man = { skin: [200, 150, 120], hair: [10, 20, 30] };
  assert.deepEqual(tintOf(look, 'skin', man).map((c, i) => (sk.base[i] * c) / 255).map(Math.round), man.skin);
  assert.deepEqual(tintOf(look, 'skin').map((c, i) => (sk.base[i] * c) / 255).map(Math.round), sk.tone);
  assert.deepEqual(tintOf(look, 'hair', man), man.hair);
  assert.equal(tintOf(look, 'eyes', man), look.parts.eyes.tint);
});

test('partColour: a hand vertex takes the skin tint times the hands\' region scale, a face vertex the tint alone; eyes keep their own tint', () => {
  const sk = fig.meshes.find(m => m.part === 'skin'), col = partColour(fig, look, sk), t = tintOf(look, 'skin'), sc = look.parts.skin.regions[0].scale;
  const pure = b => { for (let q = 0; q < sk.W.length / 4; q++) if (sk.J[q * 4] === bone(b) && sk.W[q * 4] === 1) return q; return -1; };
  const h = pure('hand_l'), f = pure('Head');
  assert.ok(h >= 0 && f >= 0);
  assert.deepEqual(col(h).map(Math.round), [0, 1, 2].map(c => Math.round(Math.min(255, (sk.C[h * 3 + c] * t[c] * sc[c]) / 255))));
  assert.deepEqual(col(f).map(Math.round), [0, 1, 2].map(c => Math.round(Math.min(255, (sk.C[f * 3 + c] * t[c]) / 255))));
  const ey = fig.meshes.find(m => m.part === 'eyes'), et = tintOf(look, 'eyes');
  assert.deepEqual(partColour(fig, look, ey)(0), [0, 1, 2].map(c => (et ? Math.min(255, (ey.C[c] * et[c]) / 255) : ey.C[c])));
});

const near = (X, n) => X[bone(n)].h;
const axisDist = (fig, X, m, P, name) => {   // mean distance of the bone's own vertices (weight > 0.5) from its axis
  const k = bone(name), a = X[k].h, c = X[fig.bones.findIndex(b => b.parent === k && !/twist/.test(b.name))].h, L = dist(a, c), u = [0, 1, 2].map(i => (c[i] - a[i]) / L);
  let s = 0, n = 0;
  for (let q = 0; q < m.P.length / 3; q++) {
    let w = 0; for (let t = 0; t < 4; t++) if (m.J[q * 4 + t] === k) w += m.W[q * 4 + t];
    if (w < 0.5) continue;
    const d = [0, 1, 2].map(i => P[q * 3 + i] - a[i]), along = d[0] * u[0] + d[1] * u[1] + d[2] * u[2];
    s += Math.hypot(d[0] - along * u[0], d[1] - along * u[1], d[2] - along * u[2]); n++;
  }
  return s / n;
};

test('build: the bone-scale table slims the heroic upper arm by about a quarter and lengthens it by its along scale', () => {
  const sk = fig.meshes.find(m => m.part === 'skin'), X0 = poseBones(fig), X1 = poseBones(fig, {}, look.build);
  const r = axisDist(fig, X1, sk, skinMesh(fig, sk, X1).P, 'upperarm_l') / axisDist(fig, X0, sk, skinMesh(fig, sk, X0).P, 'upperarm_l');
  assert.ok(r > 0.72 && r < 0.8, `upper arm ${r}`);
  assert.ok(Math.abs(dist(near(X1, 'upperarm_l'), near(X1, 'lowerarm_l')) - dist(near(X0, 'upperarm_l'), near(X0, 'lowerarm_l')) * look.build.upperarm[0]) < 1e-9);
  assert.ok(Math.abs(dist(near(X1, 'thigh_l'), near(X1, 'calf_l')) - dist(near(X0, 'thigh_l'), near(X0, 'calf_l'))) < 1e-9, 'the thigh keeps its length');
});

test('IK: the hand reaches a target within 1 cm, the elbow bends toward the pole; out of reach the arm points straight at it', () => {
  const target = [0.12, 0.22, 1.05], pose = solveLimb(fig, {}, ['upperarm_l', 'lowerarm_l', 'hand_l'], target, [-1, 0, 0], look.build), X = poseBones(fig, pose, look.build);
  assert.ok(dist(near(X, 'hand_l'), target) < 0.01, `miss ${dist(near(X, 'hand_l'), target)}`);
  const sh = near(X, 'upperarm_l'), mid = sh.map((x, i) => (x + target[i]) / 2);
  assert.ok(near(X, 'lowerarm_l')[0] < mid[0] - 0.02, 'elbow behind the shoulder-hand line');
  const far = [0.03, 1.5, 1.4], Y = poseBones(fig, solveLimb(fig, {}, ['upperarm_l', 'lowerarm_l', 'hand_l'], far, [-1, 0, 0], look.build), look.build);
  const reach = dist(near(Y, 'upperarm_l'), near(Y, 'hand_l')), arm = dist(near(Y, 'upperarm_l'), near(Y, 'lowerarm_l')) + dist(near(Y, 'lowerarm_l'), near(Y, 'hand_l'));
  assert.ok(Math.abs(reach - arm) < 0.002, `straight arm ${reach} vs ${arm}`);
});

test('men: the same seed gives the same man; men differ within the ranges of body.json; the figure takes his height', () => {
  assert.deepEqual(manFor(look, 'riflemen_us:3'), manFor(look, 'riflemen_us:3'));
  const men = Array.from({ length: 40 }, (_, i) => manFor(look, i)), v = look.variation;
  assert.ok(men.every(m => Math.abs(m.height - look.height) <= v.height && Math.abs(m.girth - 1) <= v.girth));
  assert.ok(new Set(men.map(m => m.height)).size > 30 && new Set(men.map(m => String(m.skin))).size > 1);
  const top = M => { let z = 0; for (let i = 2; i < M.P.length; i += 3) z = Math.max(z, M.P[i]); return z; };
  const m = { ...men[0], height: 1.8 };
  assert.ok(Math.abs(top(figureMesh(fig, look, { man: m })) - 1.8) < 0.01);
  assert.ok(rotation([0, 0, 1], Math.PI / 2).every((x, i) => Math.abs(x - [0, -1, 0, 1, 0, 0, 0, 0, 1][i]) < 1e-12), 'rotation about z');
});

test('poseBones: pose.offset moves the whole figure', () => {
  const a = poseBones(fig, {}), b = poseBones(fig, { offset: [0.1, -0.2, 0.3] });
  a.forEach((x, i) => assert.deepEqual(b[i].h.map((v, e) => +(v - x.h[e]).toFixed(9)), [0.1, -0.2, 0.3]));
});
