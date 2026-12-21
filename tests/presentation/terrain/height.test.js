import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heightField } from '../../../src/presentation/terrain/index.js';

const ROOT3 = Math.sqrt(3), centreOf = ({ c, r }) => [ROOT3 * (c + (r & 1) / 2), 1.5 * r];

test('height field: a flat map is flat; a raised block becomes a continuous hill, highest over the block, level 0 far off', () => {
  const flat = heightField({ cols: 8, rows: 6, levelAt: () => 0 });
  assert.equal(flat.flat, true); assert.equal(flat.max, 0); assert.equal(flat.at(5, 4), 0);
  const block = (c, r) => (c >= 5 && c <= 7 && r >= 4 && r <= 7 ? 1 : 0);   // Hill 209's shape: 3 hexes by 4 rows at level 1
  const f = heightField({ cols: 16, rows: 12, levelAt: block });
  assert.equal(f.flat, false); assert.equal(f.max, 1);
  const top = f.at(...centreOf({ c: 6, r: 6 })), far = f.at(...centreOf({ c: 14, r: 1 }));
  assert.ok(top > 0.6 && top <= 1, `the hilltop: ${top}`);
  assert.equal(far, 0);
  let prev = f.at(centreOf({ c: 7, r: 6 })[0], 9);   // walking east off the hill: never up, and no step (no cliff)
  for (let u = centreOf({ c: 7, r: 6 })[0]; u < 25; u += 0.1) { const h = f.at(u, 9); assert.ok(h <= prev + 1e-6 && prev - h < 0.05, `at u ${u.toFixed(1)}`); prev = h; }
  const edge = heightField({ cols: 6, rows: 4, levelAt: (c, r) => (c === 0 && r === 0 ? 2 : 0) });
  assert.ok(edge.at(-1, -1) > 1, 'off the map: hexes take the nearest map hex\'s height, so the rim does not fall to 0');
});
