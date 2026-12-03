import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../../../src/logic/state/index.js';
import { gameData } from '../../helpers/game-data.js';

test('skirmish setup: tier sites unbuilt, the second side starts with the one-time bonus; a plain setup has neither', () => {
  const data = gameData(), resources = { manpower: 600, munition: 10, fuel: 20 };
  const setup = { map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, units: [], teams: { blue: { faction: 'american', resources }, red: { faction: 'german', resources } } };
  const s = createMatch({ ...setup, skirmish: true }, data);
  assert.deepEqual(s.teams.blue.resources, resources);
  assert.deepEqual(s.teams.red.resources, { manpower: 640, munition: 20, fuel: 20 });
  assert.ok(s.map.changes.structures.blue_t1.unbuilt && s.map.changes.structures.red_t3.unbuilt);
  const plain = createMatch(setup, data);
  assert.deepEqual([plain.teams.red.resources, plain.map.changes.structures], [resources, {}]);
});
