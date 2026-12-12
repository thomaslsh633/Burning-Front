import { test } from 'node:test';
import assert from 'node:assert/strict';
import { euler, roundBox, lathe, prism, strapOn, girthAt, fitAt } from '../../../src/presentation/models/index.js';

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

test('prism: the side outline extruded across y, either winding; caps face out and fill the outline less the bevel', () => {
  const L = [[0, 0], [0.3, 0], [0.3, 0.05], [0.1, 0.05], [0.1, 0.2], [0, 0.2]];   // area 0.03 m², perimeter 1 m
  for (const outline of [L, [...L].reverse()]) {
    const { P, I } = prism(outline, 0.04, 0.002);
    assert.deepEqual(extent(P).map(e => e.map(x => +x.toFixed(9))), [[0, 0.3], [-0.02, 0.02], [0, 0.2]]);
    assert.ok(I.every(i => i < P.length / 3));
    let cap = 0;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map(i => P.slice(i * 3, i * 3 + 3));
      if (![a, b, c].every(p => Math.abs(p[1] - 0.02) < 1e-12)) continue;
      const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);   // y of (b−a)×(c−a)
      assert.ok(ny > 0, 'top cap faces +y'); cap += ny / 2;
    }
    assert.ok(Math.abs(cap - (0.03 - 1 * 0.002)) < 0.0005, `cap ${cap}`);
  }
});

test('prism: a part thinner than its bevel keeps its outline (no chamfer) rather than folding over itself', () => {
  const sliver = [[0, 0], [0.2, 0], [0.2, 0.002], [0.1, 0.0035], [0, 0.002]];   // 2–3.5 mm tall, bevel 2 mm
  const { P, I } = prism(sliver, 0.02, 0.002);
  let cap = 0;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map(i => P.slice(i * 3, i * 3 + 3));
    if ([a, b, c].every(p => Math.abs(p[1] - 0.01) < 1e-12)) cap += Math.abs((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) / 2;
  }
  assert.ok(Math.abs(cap - 0.00055) < 1e-9, `cap ${cap}`);   // the outline's own area
});

test('strapOn: the band lies just off the cloth along the path, `width` wide', () => {
  const g = []; for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) g.push(x * 0.02, y * 0.02, 0);
  const cloth = [{ P: g, N: g.map((_, i) => (i % 3 === 2 ? 1 : 0)) }];
  const { P } = strapOn(cloth, [[-0.08, 0, 0.05], [0.08, 0, 0.05]], { width: 0.04, thick: 0.004, lift: 0.003 });
  const [x, y, z] = extent(P);
  assert.ok(close(z, [0.003, 0.007], 1e-9), `z ${z}`);
  assert.ok(close(y, [-0.02, 0.02], 1e-9) && close(x, [-0.08, 0.08], 1e-9));
});

test('girthAt: the surface distance at an angle, linear between the measured sectors', () => {
  const g = { r: [0.1, 0.2, 0.3, 0.4] };   // sectors at 0, 90, 180, 270 degrees
  assert.ok(Math.abs(girthAt(g, 0) - 0.1) < 1e-12);
  assert.ok(Math.abs(girthAt(g, Math.PI / 4) - 0.15) < 1e-12);
  assert.ok(Math.abs(girthAt(g, -Math.PI / 4) - 0.25) < 1e-12);   // between 270 (0.4) and 0 (0.1)
});

test('fitAt: gear stays put on the figure it was authored on; on another it moves out by the surface difference and to the authored height; unmeasured bones keep it', () => {
  const ref = { spine_03: { z: 1.27, r: Array(16).fill(0.15) } }, big = { spine_03: { z: 1.2, r: Array(16).fill(0.2) } };
  assert.deepEqual(fitAt(ref, ref, 'spine_03', [-0.2, 0, 0.05]), [-0.2, 0, 0.05]);
  assert.ok(close(fitAt(big, ref, 'spine_03', [-0.2, 0, 0.05]), [-0.25, 0, 0.12]));
  assert.ok(close(fitAt(big, ref, 'spine_03', [0, 0.1, 0]), [0, 0.15, 0.07]));
  assert.deepEqual(fitAt(big, ref, 'thigh_l', [1, 2, 3]), [1, 2, 3]);
  assert.deepEqual(fitAt(undefined, ref, 'spine_03', [1, 2, 3]), [1, 2, 3]);
});
