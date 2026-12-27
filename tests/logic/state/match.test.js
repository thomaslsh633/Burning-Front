import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../../../src/logic/state/index.js';
import { mineKeys, mineAt } from '../../../src/logic/terrain/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { gameData } from '../../helpers/game-data.js';
import { testMatch } from '../../helpers/match.js';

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

test('a map\'s own mines are laid for their side at the start: hidden from the enemy, they go off under it', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: { c: 3, r: 6 } }], { mines: [{ team: 'red', hex: '4,6' }, { team: 'blue', hex: '8,2' }] });
  assert.deepEqual([mineKeys(state, 'red'), mineKeys(state, 'blue')], [['4,6'], ['8,2']]);
  const r = apply(state, { side: 'blue', type: 'Move', unit: 'u1', to: { c: 5, r: 6 } }, data, createRng(1));
  assert.deepEqual(r.state.units.u1.pos, { c: 4, r: 6 }, 'stops on the red mine');
  assert.ok(r.events.some(e => e.type === 'MineExploded'));
  assert.equal(mineAt(r.state, { c: 4, r: 6 }), null);
  const none = testMatch([]).state;
  assert.equal(none.map.changes.mines, undefined, 'a map without mines adds no mines layer');
});
