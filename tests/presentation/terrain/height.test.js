import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heightField, moundAt } from '../../../src/presentation/terrain/index.js';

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

test('a mound (S8): a soft ridge, longer than wide, steeper in its lee; a rising hex adds it on the slopes, its height at the top', () => {
  let crest = [0, 0];
  for (let u = -2; u <= 2; u += 0.02) for (let v = -2; v <= 2; v += 0.02) if (moundAt(u, v) > moundAt(...crest)) crest = [u, v];
  assert.ok(moundAt(...crest) > 0.999 && Math.hypot(...crest) < 0.5, 'the crest: 1, near the centre');
  const reach = a => { let t = 0; while (moundAt(crest[0] + Math.cos(a) * t, crest[1] + Math.sin(a) * t) > 0) t += 0.01; return t; };
  let n = 0, su = 0, sv = 0, suu = 0, suv = 0, svv = 0;   // the crest's direction: the major axis of the mound's second moments
  for (let u = -3; u <= 3; u += 0.05) for (let v = -3; v <= 3; v += 0.05) { const w = moundAt(u, v); n += w; su += w * u; sv += w * v; suu += w * u * u; suv += w * u * v; svv += w * v * v; }
  const along = 0.5 * Math.atan2(2 * (suv / n - (su / n) * (sv / n)), suu / n - (su / n) ** 2 - (svv / n - (sv / n) ** 2));
  const [side1, side2] = [reach(along + Math.PI / 2), reach(along - Math.PI / 2)], lee = Math.min(side1, side2), wind = Math.max(side1, side2);
  assert.ok(reach(along) > 1.3 * wind, `longer along the crest (${reach(along).toFixed(2)}) than across (${wind.toFixed(2)})`);
  assert.ok(wind > 1.3 * lee, `gentle to windward (${wind.toFixed(2)}), steeper in the lee (${lee.toFixed(2)})`);
  for (let a = 0; a < 2 * Math.PI; a += 0.3) assert.equal(moundAt(Math.cos(a) * 3, Math.sin(a) * 3), 0, 'nothing 3 radii out');
  const f = heightField({ cols: 10, rows: 8, levelAt: (c, r) => (c >= 6 ? 1 : 0), riseAt: (c, r) => (c === 3 && r === 4) || (c === 7 && r === 3) ? 0.5 : 0 });
  const [u, v] = centreOf({ c: 3, r: 4 });
  assert.ok(Math.abs(f.at(u, v) - 0.5) < 0.1, `the dune's top: about its rise (${f.at(u, v)})`);
  assert.equal(f.at(...centreOf({ c: 1, r: 4 })), 0, 'two hexes off: level ground');
  assert.ok(f.at(...centreOf({ c: 7, r: 3 })) > 1.35, 'a dune on raised ground rises from that ground');
  assert.equal(f.flat, false); assert.ok(f.max > 1.35);
  assert.equal(heightField({ cols: 4, rows: 4, levelAt: () => 0, riseAt: () => 0 }).flat, true, 'no rise: flat');
});
