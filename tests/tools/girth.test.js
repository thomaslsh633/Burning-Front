import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measureGirth, SECTORS } from '../../tools/lib/girth.js';

// a ring of radius r at height z around (cx, cy): one vertex every 10 degrees
const ring = (r, z, cx = 0, cy = 0) => Array.from({ length: 36 }, (_, i) => [cx + r * Math.cos((i * Math.PI) / 18), cy + r * Math.sin((i * Math.PI) / 18), z]).flat();

test('measureGirth: the surface distance from each measured bone in every direction at its height; the head across the skull, with its crown', () => {
  const fig = { bones: [{ name: 'spine_03', head: [0.01, 0, 1.3] }, { name: 'Head', head: [0, 0, 1.6] }, { name: 'calf_l', head: [0, 0.1, 0.45] }],
    meshes: [{ part: 'skin', P: [...ring(0.16, 1.3, 0.01), ...ring(0.3, 1.0), ...ring(0.09, 1.7), 0, 0, 1.78] }] };
  const g = measureGirth(fig);
  assert.deepEqual(Object.keys(g).sort(), ['Head', 'spine_03']);
  assert.equal(g.spine_03.r.length, SECTORS);
  assert.ok(g.spine_03.r.every(r => Math.abs(r - 0.16) < 1e-3), String(g.spine_03.r));   // the ring at 1.0 m is out of the slab
  assert.equal(g.Head.z, 1.7);
  assert.equal(g.Head.top, 1.78);
  assert.ok(g.Head.r.every(r => Math.abs(r - 0.09) < 1e-3));
});
