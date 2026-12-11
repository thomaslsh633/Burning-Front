import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoSectors, compileMap } from '../../../src/logic/terrain/index.js';
import { gameData } from '../../helpers/game-data.js';
import fs from 'node:fs';

const def = { cols: 10, rows: 6, structures: [{ id: 'hq_b', kind: 'hq', hexes: ['0,2'] }, { id: 'hq_r', kind: 'hq', hexes: ['9,3'] }],
  points: [{ id: 'f1', kind: 'fuel', hex: '3,1' }, { id: 'f2', kind: 'fuel', hex: '6,4' }, { id: 'vp', kind: 'vp', hex: '5,2', twin: '4,3' }] };

test('auto sectors: one per HQ and resource point, every in-bounds hex in exactly one, nearest seed', () => {
  const s = autoSectors({ ...def, oob: k => k === '0,0' });
  assert.deepEqual(s.map(x => x.id), ['hq_b', 'hq_r', 'f1', 'f2'], 'the VP seeds none');
  const all = s.flatMap(x => x.hexes);
  assert.equal(all.length, 10 * 6 - 1); assert.equal(new Set(all).size, all.length);
  assert.ok(!all.includes('0,0'), 'out of bounds: no sector');
  assert.ok(s[2].hexes.includes('3,1') && s[0].hexes.includes('1,2'));
});

test('auto sectors: a map that is its own 180° turn gets mirrored sectors', () => {
  const s = autoSectors(def), of = Object.fromEntries(s.flatMap(x => x.hexes.map(k => [k, x.id]))), twin = { hq_b: 'hq_r', hq_r: 'hq_b', f1: 'f2', f2: 'f1' };
  for (const [k, id] of Object.entries(of)) { const [c, r] = k.split(',').map(Number); assert.equal(of[`${9 - c},${5 - r}`], twin[id], k); }
});

test('auto sectors: fewer than two seeds → none; a map sets its own (or [] for none)', () => {
  assert.deepEqual(autoSectors({ ...def, structures: [], points: [def.points[0]] }), []);
  const rules = gameData().rules.terrain, map = JSON.parse(fs.readFileSync(new URL('../../../data/maps/greybox/map.json', import.meta.url)));
  assert.equal(compileMap({ ...map, sectors: [] }, rules).map.sectors.length, 0);
  assert.ok(compileMap(map, rules).map.sectors.length >= 2);
});
