import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { linePieces } from '../../../src/presentation/terrain/index.js';
import { testMatch } from '../../helpers/match.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const looks = art.theatres.italy.looks, lookAt = k => looks[k] ?? null, EDGE_M = 7 / Math.sqrt(3);
const withChanges = (state, segments) => ({ ...state, map: { ...state.map, changes: { ...state.map.changes, segments: { ...state.map.changes.segments, ...segments } } } });

test('line pieces: a polyline cut into pieces no longer than a hex edge, gate pillars at its two ends, an edge line as one piece', () => {
  const { state, data } = testMatch([], { lines: [{ id: 'w', kind: 'low_wall', points: [[1, 1], [5, 1], [5, 4]] }], edges: { '6,6,0': 'hedge' } });
  const ps = linePieces(state, data, lookAt), runs = ps.filter(p => p.length > 0), ends = ps.filter(p => p.length === 0);
  for (const p of runs) assert.ok(p.length <= EDGE_M + 0.05 && looks[p.kind].models[0] === p.model && [0, 1, 2].includes(p.variant), `${p.id}: ${p.length} m`);
  const wall0 = runs.filter(p => p.id === 'w:0');
  assert.ok(Math.abs(wall0.reduce((s, p) => s + p.length, 0) - 4 * Math.sqrt(3) * EDGE_M) < 1e-6, 'the pieces add up to the segment');
  assert.ok(wall0.every(p => Math.abs(p.angle) < 1e-9 && Math.abs(p.v - 1.5) < 1e-9), 'segment 0 runs east along row 1');
  assert.ok(runs.filter(p => p.id === 'w:1').every(p => Math.abs(p.angle - 90) < 1e-9), 'segment 1 runs south');
  assert.deepEqual(ends.map(p => [p.model, Math.round(p.u * 1e6) / 1e6, p.v]), [['gatepost', Math.round(Math.sqrt(3) * 1e6) / 1e6, 1.5], ['gatepost', Math.round(5 * Math.sqrt(3) * 1e6) / 1e6, 6]]);
  const hedge = ps.filter(p => p.kind === 'hedge');
  assert.equal(hedge.length, 1); assert.equal(hedge[0].id, 'edge:6,6,0:0'); assert.equal(hedge[0].model, 'hedge');
  assert.ok(Math.abs(hedge[0].length - EDGE_M) < 1e-9 && Math.abs(hedge[0].angle - 90) < 1e-9, 'edge 0 (east) of a hex runs north–south');
  assert.deepEqual(linePieces(state, data, lookAt), ps, 'the same every time');
});

test('line pieces follow the map changes: broken below half HP, a destroyed wall left as rubble, a gone one and a placed one', () => {
  const { state, data } = testMatch([], { lines: [{ id: 'w', kind: 'stone_wall', points: [[1, 1], [3, 1], [5, 1], [7, 1]] }] });
  const s = withChanges(state, { 'w:0': { kind: 'stone_wall', hp: 1 }, 'w:1': { kind: 'rubble_wall', hp: 400 }, 'w:2': { kind: null }, 'placed:4,5,1': { kind: 'sandbag_row', hp: 1000, team: 'blue' } });
  const ps = linePieces(s, data, lookAt), of = id => ps.filter(p => p.id === id);
  assert.ok(of('w:0').length && of('w:0').every(p => p.broken && p.model === 'stone_wall'), 'below half: broken');
  assert.ok(of('w:1').length && of('w:1').every(p => p.model === 'wall_rubble' && !p.broken), 'the rubble a destroyed wall leaves');
  assert.equal(of('w:2').length, 0, 'gone');
  assert.ok(linePieces(state, data, lookAt).every(p => !p.broken), 'no change: whole');
  const bags = of('placed:4,5,1');
  assert.equal(bags.length, 1); assert.equal(bags[0].model, 'sandbags'); assert.equal(bags[0].broken, false);
  assert.ok(linePieces(withChanges(state, { 'placed:4,5,1': { kind: 'sandbag_row', hp: 1, team: 'blue' } }), data, lookAt).find(p => p.kind === 'sandbag_row').broken);
  assert.deepEqual(linePieces(s, data, () => null), [], 'a kind without a look gives nothing');
});
