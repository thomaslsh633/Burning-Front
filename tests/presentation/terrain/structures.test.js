import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { structurePieces } from '../../../src/presentation/terrain/index.js';
import { testMatch } from '../../helpers/match.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const lookIn = theatre => k => art.theatres[theatre].looks[k] ?? null, desert = lookIn('north_africa');
const withChanges = (state, structures) => ({ ...state, map: { ...state.map, changes: { ...state.map.changes, structures: { ...state.map.changes.structures, ...structures } } } });
const near = (a, b) => Math.abs(a - b) < 0.01;

test('structure pieces: a model laid along its footprint, its hex centres in the model frame, the same every time', () => {
  const { state, data } = testMatch([], { structures: [{ id: 'h2', kind: 'house', hexes: ['3,2', '4,2'] }, { id: 'h3', kind: 'house_large', hexes: ['6,5', '7,5', '6,6'] }] });
  const ps = structurePieces(state, data, desert), h2 = ps.find(p => p.id === 'h2'), h3 = ps.find(p => p.id === 'h3');
  assert.equal(h2.model, 'desert_house'); assert.equal(h3.model, 'desert_house_large');
  assert.equal(h2.angle % 180, 0, 'two hexes in a row: along the row');
  assert.deepEqual(h2.cells.map(c => c[1]), [0, 0]);
  assert.ok(near(Math.abs(h2.cells[0][0] - h2.cells[1][0]), 7), 'neighbours 7 m apart');
  for (const p of ps) {
    assert.ok(p.cells.every(c => c.length === 2) && near(p.cells.reduce((s, c) => s + c[0], 0), 0) && near(p.cells.reduce((s, c) => s + c[1], 0), 0), `${p.id}: centred`);
    assert.ok([0, 1, 2].includes(p.variant) && p.state === 'intact', `${p.id}: variant ${p.variant}, ${p.state}`);
  }
  assert.deepEqual(h2.hexes, [{ c: 3, r: 2 }, { c: 4, r: 2 }]);
  assert.deepEqual(structurePieces(state, data, desert), ps);
});

test('structure pieces: a one-hex bridge runs bank to bank across the river', () => {
  const river = Object.fromEntries(Array.from({ length: 10 }, (_, r) => [`5,${r}`, { ground: 'deep_water' }]));
  const { state, data } = testMatch([], { terrain: river, structures: [{ id: 'br', kind: 'bridge', hexes: ['5,4'] }] });
  const [br] = structurePieces(state, data, desert);
  assert.equal(br.model, 'bridge_wadi');
  assert.equal(br.angle % 180, 0, 'east–west: land at both ends');
});

test('structure pieces follow the map changes and the owner: damaged at half HP, a ruin once collapsed, an unbuilt site is nothing', () => {
  const { state, data } = testMatch([], { structures: [{ id: 'h', kind: 'house', hexes: ['3,2'] }, { id: 'hq', kind: 'hq', hexes: ['8,7'], team: 'red' }] });
  const full = data.rules.terrain.structures.house.hp, at = s => structurePieces(s, data, desert).find(p => p.id === 'h')?.state;
  assert.equal(at(withChanges(state, { h: { hp: full / 2 + 1 } })), 'intact');
  assert.equal(at(withChanges(state, { h: { hp: full / 2 } })), 'damaged');
  assert.equal(at(withChanges(state, { h: { hp: 0, collapsed: true } })), 'ruin');
  assert.equal(at(withChanges(state, { h: { hp: 0, collapsed: true, unbuilt: true } })), undefined);
  // the faction's own buildings; a faction the theatre has none for takes the first list
  assert.equal(structurePieces(state, data, lookIn('italy')).find(p => p.id === 'hq').model, 'de_hq');
  assert.equal(structurePieces(state, data, desert).find(p => p.id === 'hq').model, 'tent_hq');
  assert.deepEqual(structurePieces(state, data, () => null), [], 'a kind without a look gives nothing');
});
