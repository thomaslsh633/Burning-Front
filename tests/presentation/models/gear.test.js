import { test } from 'node:test';
import assert from 'node:assert/strict';
import { euler, roundBox, lathe, strapOn } from '../../../src/presentation/models/index.js';

const close = (a, b, e = 1e-9) => a.every((x, i) => Math.abs(x - b[i]) < e);
const extent = P => [0, 1, 2].map(e => { let lo = Infinity, hi = -Infinity; for (let i = e; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } return [lo, hi]; });

test('euler: z turns x onto y, x turns y onto z, angles apply x first', () => {
  const v = (R, p) => [0, 1, 2].map(r => R[r * 3] * p[0] + R[r * 3 + 1] * p[1] + R[r * 3 + 2] * p[2]);
  assert.ok(close(v(euler([0, 0, 90]), [1, 0, 0]), [0, 1, 0]));
  assert.ok(close(v(euler([90, 0, 0]), [0, 1, 0]), [0, 0, 1]));
  assert.ok(close(v(euler([90, 0, 90]), [0, 1, 0]), [0, 0, 1]));   // x first: y → z, then z leaves z alone
});

test('roundBox: fills its size exactly, corners cut by the radius, unit normals pointing out', () => {
  const { P, N, I } = roundBox([0.2, 0.1, 0.4], 0.02);
  assert.deepEqual(extent(P).map(([lo, hi]) => +(hi - lo).toFixed(9)), [0.2, 0.1, 0.4]);
  for (let i = 0; i < P.length; i += 3) {
    assert.ok(Math.abs(Math.hypot(N[i], N[i + 1], N[i + 2]) - 1) < 1e-9);
    assert.ok(P[i] * N[i] + P[i + 1] * N[i + 1] + P[i + 2] * N[i + 2] > 0, 'normal points out');
    assert.ok(Math.hypot(P[i] - 0.1, P[i + 1] - 0.05, P[i + 2] - 0.2) > 0.005, 'the corner is rounded off');
  }
  assert.ok(I.every(i => i < P.length / 3) && I.length % 3 === 0);
});

test('lathe: turns the profile about z, squash scales x and y radii', () => {
  const { P, I } = lathe([[0, 0.1], [0.05, 0.08], [0.05, -0.08], [0, -0.1]], [0.5, 1]);
  const [x, y, z] = extent(P);
  assert.ok(close([x[1], y[1], z[0], z[1]], [0.025, 0.05, -0.1, 0.1], 1e-9));
  assert.ok(I.every(i => i < P.length / 3));
});

test('strapOn: the band lies just off the cloth along the path, `width` wide', () => {
  const g = []; for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) g.push(x * 0.02, y * 0.02, 0);
  const cloth = [{ P: g, N: g.map((_, i) => (i % 3 === 2 ? 1 : 0)) }];
  const { P } = strapOn(cloth, [[-0.08, 0, 0.05], [0.08, 0, 0.05]], { width: 0.04, thick: 0.004, lift: 0.003 });
  const [x, y, z] = extent(P);
  assert.ok(close(z, [0.003, 0.007], 1e-9), `z ${z}`);
  assert.ok(close(y, [-0.02, 0.02], 1e-9) && close(x, [-0.08, 0.08], 1e-9));
});
