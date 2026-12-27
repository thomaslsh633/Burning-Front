import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, skirmishChoices } from '../../../src/logic/state/index.js';
import { mineKeys, mineAt } from '../../../src/logic/terrain/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { gameData } from '../../helpers/game-data.js';
import { testMatch } from '../../helpers/match.js';

test('skirmish setup options: a preset, tickets of its own, a bonus of its own; fog off is kept on the match, fog on leaves no trace', () => {
  const data = gameData(), resources = data.balance.economy.start_resources.reinforced;
  const setup = { map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, units: [], skirmish: true,
    teams: { blue: { faction: 'american', resources, tickets: 500 }, red: { faction: 'german', resources, tickets: 500 } } };
  const s = createMatch({ ...setup, bonus: { manpower: 100, fuel: 15 }, fog: false }, data);
  assert.deepEqual([s.teams.blue.resources, s.teams.red.resources], [{ manpower: 2000, munition: 60, fuel: 140 }, { manpower: 2100, munition: 60, fuel: 155 }]);
  assert.deepEqual([s.teams.blue.tickets, s.teams.red.tickets, s.match.fog], [500, 500, false]);
  assert.equal('fog' in createMatch(setup, data).match, false);
});

test('setup choices (SPEC §2, v206): Standard is 600 / 10 / 20 and the default; larger presets 60 munitions and fuel 7 % of the manpower; default tickets offered', () => {
  const { economy, victory } = gameData().balance, presets = Object.entries(economy.start_resources);
  assert.deepEqual(presets[0], ['standard', { manpower: 600, munition: 10, fuel: 20 }]);
  for (const [, p] of presets.slice(1)) assert.deepEqual([p.munition, p.fuel], [60, Math.round((p.manpower * 0.07) / 10) * 10]);
  assert.ok(victory.ticket_choices.includes(victory.tickets) && victory.round_cap_choices.includes(0));
  for (const [r, v] of Object.entries(economy.second_side_bonus)) assert.ok(v <= economy.second_side_bonus_limits[r].max && v % economy.second_side_bonus_limits[r].step === 0, r);
});

test('skirmishChoices: the address\'s choices, or the data\'s defaults for any missing or not offered; the bonus in its steps and limits', () => {
  const data = gameData(), none = skirmishChoices({}, data);
  assert.deepEqual(none, { resources: { manpower: 600, munition: 10, fuel: 20 }, tickets: 350, roundCap: null, fog: true, bonus: { manpower: 40, munition: 10, fuel: 0 } }, "today's game");
  const set = skirmishChoices({ mode: 'annihilation', funds: 'heavy', tickets: '500', cap: '20', fog: 'off', bonus_manpower: '73', bonus_munition: '999', bonus_fuel: '-5' }, data);
  assert.deepEqual(set, { resources: { manpower: 3500, munition: 60, fuel: 250 }, tickets: 500, roundCap: 20, fog: false, bonus: { manpower: 70, munition: 100, fuel: 0 } });
  const odd = skirmishChoices({ mode: 'capture', funds: 'lots', tickets: '9999', cap: '20', bonus_fuel: 'x' }, data);
  assert.deepEqual([odd.resources.manpower, odd.tickets, odd.roundCap, odd.bonus.fuel], [600, 350, null, 0], 'a round cap only in annihilation');
});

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
