import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ik, skeleton, figure } from '../../../src/presentation/models/index.js';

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

test('every pose: hands and feet reach their targets, the body stands on the ground, 1.75 m tall standing', () => {
  for (const [name, p] of frames) {
    const k = skeleton(body, p), M = figure(body, p);
    k.ankles.forEach((a, i) => assert.ok(dist(a, p.feet[i].at) < 1e-3, `${name}: foot ${i} short of its target`));
    k.wrists.forEach((w, i) => assert.ok(dist(w, p.hands[i]) < 1e-3, `${name}: hand ${i} short of its target`));
    let lo = Infinity, hi = -Infinity;
    for (let i = 2; i < M.P.length; i += 3) { lo = Math.min(lo, M.P[i]); hi = Math.max(hi, M.P[i]); }
    assert.ok(lo > -0.01 && lo < 0.01, `${name}: lowest point ${lo.toFixed(3)} not on the ground`);
    if (name === 'ready') assert.ok(Math.abs(hi - body.height) < 0.03, `standing height ${hi.toFixed(3)}`);
  }
});
