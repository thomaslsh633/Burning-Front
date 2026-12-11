import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sectorBorders } from '../../../src/presentation/render/borders.js';
import { gameData } from '../../helpers/game-data.js';

const strips = { cols: 12, rows: 6, hexes: {}, sectors: [0, 1, 2].map(i => ({ id: `s${i}`, hexes: [0, 1, 2, 3].flatMap(c => [0, 1, 2, 3, 4, 5].map(r => `${i * 4 + c},${r}`)) })) };

test('borders: a straight border between two sectors is one straight line between the tile centres either side, the same from both sides', () => {
  const { runs } = sectorBorders(strips), a = runs.s0.find(r => r.nb === 's1'), b = runs.s1.find(r => r.nb === 's0');
  assert.equal(a.pts.length, 2, 'the hex staircase straightened to one segment');
  const xs = a.pts.map(p => p.x / Math.sqrt(3));
  assert.ok(xs.every(x => x > 3 && x < 4.5), `between the columns: ${xs}`);
  const at = p => [p.x, p.y].map(v => Math.round(v * 1e6));
  assert.deepEqual(a.pts.map(at), [...b.pts].reverse().map(at));
});

test('borders: each sector has a closed loop; edges face the map edge or a sector; the middle one borders both sides', () => {
  const { runs, loops } = sectorBorders(strips);
  assert.deepEqual(Object.keys(loops), ['s0', 's1', 's2']);
  for (const id of ['s0', 's1', 's2']) assert.equal(loops[id].length, 1);
  assert.deepEqual(runs.s1.map(r => r.nb).filter(nb => nb !== '#out').sort(), ['s0', 's2']);
});

test('borders: every shipped map gets lines for every sector it has, on both sides of each shared border', () => {
  for (const m of Object.values(gameData().maps).filter(x => x.sectors?.length)) {
    const { runs } = sectorBorders(m);
    for (const [id, rs] of Object.entries(runs)) for (const r of rs.filter(x => x.nb in runs)) assert.ok(runs[r.nb].some(x => x.nb === id), `${m.id}: ${id} / ${r.nb}`);
  }
});
