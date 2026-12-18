import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { decalsOf, decalPainter, trackLine, lookOf, hexRgb } from '../../../src/presentation/terrain/index.js';
import { neighbour } from '../../../src/logic/hex/index.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const ROOT3 = Math.sqrt(3), centreOf = ({ c, r }) => [ROOT3 * (c + (r & 1) / 2), 1.5 * r];
const decalsNA = art.theatres.north_africa.decals;

/** A 20 × 14 map: sea along the top rows, sand and hardpan below, craters at 6,9 and 12,10, an HQ at 15,12. */
function sample(decals = decalsNA, seed = 4) {
  const hexes = {};
  for (let r = 0; r < 14; r++) for (let c = 0; c < 20; c++) hexes[`${c},${r}`] = { ground: r < 3 ? 'deep_water' : (c + r) % 7 < 3 ? 'desert' : 'plains' };
  hexes['6,9'].object = 'crater'; hexes['12,10'].object = 'crater';
  const m = { cols: 20, rows: 14, hexes, structures: { hq: { kind: 'hq', hexes: ['15,12'] } } };
  const groundOf = k => m.hexes[k]?.ground ?? 'plains';
  const landAt = k => { const [c, r] = k.split(',').map(Number); return c >= 0 && r >= 0 && c < 20 && r < 14 && !groundOf(k).includes('water'); };
  return { m, landAt, out: decalsOf(m, { groundOf, lookAt: id => lookOf(art, 'north_africa', id), landAt, decals, seed, rgb: hexRgb }) };
}

test('patches stay off the water and the map rim, take another ground colour, and come out the same for the same map', () => {
  const { m, out } = sample();
  assert.ok(out.patches.length > 0);
  for (const p of out.patches) {
    for (let r = 0; r < 14; r++) for (let c = 0; c < 20; c++) {
      if (!m.hexes[`${c},${r}`].ground.includes('water')) continue;
      const [x, y] = centreOf({ c, r });
      assert.ok(Math.hypot(p.u - x, p.v - y) > p.rad + 0.5, 'a patch never reaches water');
    }
    assert.ok(p.u - p.rad > -0.5 && p.v + p.rad < 1.5 * 13 + 1, 'nor past the rim');
    assert.ok(p.alpha === decalsNA.patch_alpha && p.rad >= 0.7 && p.rad <= 1.8);
  }
  assert.deepEqual(sample().out, out);
  assert.notDeepEqual(sample(decalsNA, 5).out.patches, out.patches, 'another map seed, other patches');
  assert.equal(sample(null).out.patches.length, 0, 'a theatre without decals: none');
});

test('craters: one to three per crater hex, in three sizes, inside the hex', () => {
  const { out } = sample();
  for (const h of [{ c: 6, r: 9 }, { c: 12, r: 10 }]) {
    const [x, y] = centreOf(h), mine = out.craters.filter(k => Math.hypot(k.u - x, k.v - y) < 0.5);
    assert.ok(mine.length >= 1 && mine.length <= 3, `${h.c},${h.r}: ${mine.length}`);
    assert.ok(mine.every(k => [0.18, 0.28, 0.4].includes(k.rad)));
  }
  assert.equal(out.craters.length, out.craters.filter(k => [[6, 9], [12, 10]].some(([c, r]) => Math.hypot(k.u - centreOf({ c, r })[0], k.v - centreOf({ c, r })[1]) < 0.5)).length);
});

test('the painter: a crater is a round darker bowl (the same at every turn), a patch tints toward its colour, far away nothing changes', () => {
  const base = [160, 133, 96], crater = { u: 5, v: 5, rad: 0.4, rgb: [122, 106, 82] }, patch = { u: 20, v: 5, rad: 1.2, rgb: [100, 120, 80], alpha: 0.3 };
  const paint = decalPainter({ patches: [patch], craters: [crater] }, 3);
  const mid = paint(5, 5, base);
  assert.ok(mid.every((x, i) => x < base[i]), 'bowl darker');
  const ring = [0, 1, 2, 3, 4, 5].map(i => paint(5 + 0.2 * Math.cos(i), 5 + 0.2 * Math.sin(i), base));
  assert.ok(ring.every(p => p.every((x, i) => Math.abs(x - ring[0][i]) < 1e-9)), 'symmetric: no light direction');
  const rim = paint(5.38, 5, base);
  assert.ok(rim[0] > base[0], 'rim a little lighter');
  const pc = paint(20, 5, base);
  assert.ok(pc.every((x, i) => Math.abs(x - (base[i] + (patch.rgb[i] - base[i]) * 0.3)) < 1e-9), 'patch centre: alpha of the way');
  assert.deepEqual(paint(40, 40, base), base);
});

test('tyre tracks: over open land only, through the shared edge midpoints, as continuous lines', () => {
  const { m, out } = sample();
  assert.ok(out.tracks.length > 0 && out.tracks.length <= Math.round((decalsNA.tracks_per_100_hexes * 17 * 20) / 100));
  for (const line of out.tracks) {
    for (let i = 1; i < line.length; i++) assert.ok(Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) < 0.4, 'no jumps');
    for (const [, v] of line) assert.ok(Math.round(v / 1.5) >= 3, 'never over the sea (rows 0-2)');
  }
  const path = [{ c: 3, r: 5 }, neighbour({ c: 3, r: 5 }, 0), neighbour(neighbour({ c: 3, r: 5 }, 0), 1)], line = trackLine(path);
  const mid = (a, b) => centreOf(a).map((x, i) => (x + centreOf(b)[i]) / 2);
  for (const [a, b] of [[path[0], path[1]], [path[1], path[2]]]) assert.ok(line.some(p => Math.hypot(p[0] - mid(a, b)[0], p[1] - mid(a, b)[1]) < 1e-9), 'midpoint on the line');
  assert.ok(!m.structures.hq.hexes.some(k => out.tracks.flat().some(([u, v]) => Math.hypot(u - centreOf({ c: 15, r: 12 })[0], v - centreOf({ c: 15, r: 12 })[1]) < 0.5)), 'not through a structure');
});
