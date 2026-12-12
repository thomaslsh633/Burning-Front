import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFigure, neckSeam, worseThan } from '../../tools/cod/check-local.js';
import { variantsOf } from '../../tools/cod/build-local.js';

const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const BONES = [{ name: 'pelvis', parent: -1, head: [0, 0, 0.9] }, { name: 'neck_01', parent: 0, head: [0, 0, 1.45] }, { name: 'Head', parent: 1, head: [0, 0, 1.6] },
  { name: 'hand_l', parent: 0, head: [0, 0.6, 1.0] }];
// a mesh of triangles [[p, p, p], bone index per corner]; weights w per corner (default 1)
function mesh(tris, extra = {}) {
  const m = { part: 'uniform', P: [], N: [], C: [], J: [], W: [], I: [], ...extra };
  for (const { at, b, w = 1 } of tris) for (const p of at) { m.I.push(m.P.length / 3); m.P.push(...p); m.N.push(0, 0, 1); m.C.push(1, 1, 1); m.J.push(b, 0, 0, 0); m.W.push(w, 0, 0, 0); }
  return m;
}
const at = (x, y, z) => [[x, y, z], [x + 0.02, y, z], [x, y + 0.02, z]];

test('checkFigure: a clean body passes; a half-weighted vertex, a hand far from its bone and a spike in the pose are each caught', () => {
  const clean = { bones: BONES, meshes: [mesh([{ at: at(0.05, 0, 1.2), b: 0 }, { at: at(0, 0.62, 1.0), b: 3 }])] };
  const still = BONES.map(b => ({ R: I, A: I, h: b.head }));
  assert.deepEqual(checkFigure(clean, still), []);
  const bad = { bones: BONES, meshes: [mesh([{ at: at(0.05, 0, 1.2), b: 0, w: 0.5 }, { at: at(0, 0.2, 1.0), b: 3 }])] };   // the hand 40 cm from its bone
  assert.deepEqual(checkFigure(bad).map(p => [p.check, p.count]), [['weights', 3], ['detached', 3]]);
  const spike = { bones: BONES, meshes: [mesh([{ at: at(0, 0.6, 1.0), b: 3 }])] };
  spike.meshes[0].J[0] = 0;   // one corner of the hand on the pelvis: moving the hand tears the triangle
  const moved = BONES.map((b, k) => ({ R: I, A: I, h: k === 3 ? [0.3, 0.6, 1.0] : b.head }));
  assert.ok(checkFigure(spike, moved).some(p => p.check === 'stretch' && p.count === 1));
  assert.ok(!checkFigure(spike, BONES.map(b => ({ R: I, A: I, h: b.head }))).some(p => p.check === 'stretch'), 'at rest it is no spike');
});

test('neckSeam: zero when the collar rises past the neck\'s open edge, the height of the bare neck above it otherwise', () => {
  const ring = Array.from({ length: 8 }, (_, k) => [0.05 * Math.cos(k), 0.05 * Math.sin(k), 1.44]);
  const face = { bones: BONES, meshes: [mesh(ring.map(p => ({ at: [p, [p[0] * 0.5, p[1] * 0.5, 1.62], [p[0] * 0.6, p[1] * 0.4, 1.62]], b: 2 })), { part: 'skin', face: true })] };
  const body = top => ({ bones: BONES, meshes: [mesh([{ at: [[0.08, 0, top], [0, 0.08, top], [-0.08, 0, top]], b: 0 }, { at: [[0, -0.08, top], [0.06, -0.06, top], [-0.06, 0.06, top]], b: 0 }])] });
  assert.equal(neckSeam(body(1.47), face), 0);
  assert.ok(Math.abs(neckSeam(body(1.38), face) - 0.06) < 1e-9);
});

test('variantsOf: the bodies of each base with defaults, base and own rules, then the pool\'s other soldiers as faces only', () => {
  const file = { faces: 'p', pool: ['a_1', 'a_3'], defaults: { boot_top: 0.2, belt: [1, 2] }, bases: { warm: { variants: ['a_1', 'a_2'], boot_top: 0.3 } }, variants: { a_2: { belt: [0, 1] } } };
  assert.deepEqual(variantsOf(file), [
    { id: 'a_1', base: 'warm', rules: { boot_top: 0.3, belt: [1, 2] } },
    { id: 'a_2', base: 'warm', rules: { boot_top: 0.3, belt: [0, 1] } },
    { id: 'a_3', base: null, rules: { boot_top: 0.2, belt: [1, 2] } }]);
});

test('worseThan: a body fails only beyond the committed figure: longer stretch, flips over a larger share, any problem it lacks; never on its hands', () => {
  const m = (part, n, material) => ({ part, material, I: Array(n * 3).fill(0) }), base = { fig: { meshes: [m('uniform', 100)] }, probs: [
    { check: 'stretch', mesh: '0:uniform', count: 9, worst: 0.2 }, { check: 'flipped', mesh: '0:uniform', count: 10, worst: 1 }] };
  const fig = { meshes: [m('uniform', 400), m('skin', 50, 'reference hands')] };
  const p = (check, mesh, count, worst) => ({ check, mesh, count, worst });
  assert.deepEqual(worseThan(fig, [p('stretch', '0:uniform', 30, 0.19), p('flipped', '0:uniform', 40, 1), p('flipped', '1:skin', 50, 1)], base), [], 'denser, no worse');
  assert.deepEqual(worseThan(fig, [p('stretch', '0:uniform', 1, 0.3), p('flipped', '0:uniform', 60, 1), p('detached', '0:uniform', 1, 0.5)], base).map(x => x.check), ['stretch', 'flipped', 'detached']);
});

test('checkFigure: a triangle the pose turns inside out is flipped; one already so at rest is not', () => {
  const tri = { bones: BONES, meshes: [mesh([{ at: [[-0.05, -0.05, 1.2], [0.05, 0, 1.2], [0, 0.05, 1.2]], b: 0 }])] };   // facing up
  tri.meshes[0].J[0] = 1;   // its first corner on the neck, which the pose turns half round: the corner crosses the other two
  const turned = BONES.map((b, k) => ({ R: I, A: k === 1 ? [-1, 0, 0, 0, -1, 0, 0, 0, 1] : I, h: b.head }));
  assert.deepEqual(checkFigure(tri, turned).filter(p => p.check === 'flipped').map(p => p.count), [1]);
  const still = BONES.map(b => ({ R: I, A: I, h: b.head }));
  assert.deepEqual(checkFigure(tri, still).filter(p => p.check === 'flipped'), []);
});
