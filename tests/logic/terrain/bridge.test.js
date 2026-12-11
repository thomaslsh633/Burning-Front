import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as terrain from '../../../src/logic/terrain/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { stepCost } from '../../../src/logic/movement/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { gameData } from '../../helpers/game-data.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });
const weapon = id => gameData().units.weapon[id];
// a river down column 5 with one bridge at 5,4
const river = Object.fromEntries(Array.from({ length: 10 }, (_, r) => [`5,${r}`, { ground: 'deep_water' }]));
const map = { terrain: river, structures: [{ id: 'br', kind: 'bridge', hexes: ['5,4'] }] };
const bridge = gameData().rules.terrain.structures.bridge;

test('a bridge stands on water: both move classes cross its deck, nowhere else; a house on water is still refused', () => {
  const { state, data } = testMatch([], map);
  assert.deepEqual([stepCost(state, data, H(4, 4), H(5, 4), 'infantry'), stepCost(state, data, H(4, 4), H(5, 4), 'vehicle')], [1, 1]);
  assert.equal(stepCost(state, data, H(4, 3), H(5, 3), 'infantry'), null);
  assert.equal(terrain.hexAt(state, data, H(5, 4)).feature.cover, 'none');
  assert.match(terrain.compileMap({ meta: { id: 't', cols: 12, rows: 10 }, hexes: river, structures: [{ id: 'h', kind: 'house_small', hexes: ['5,4'] }] }, data.rules.terrain).errors.join(), /is water/);
  assert.ok(Object.values(data.maps.river.structures).filter(s => s.kind === 'bridge').length >= 2, 'the river map has its bridges');
});

test('only explosives drop a bridge; everyone on the deck goes down with it and the water is back', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(5, 4) }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 4) }], map);
  assert.equal(terrain.damageStructure(state, data, 'br', { amount: 99999, pen: 999, weapon: weapon('57mm_at_gun_us') }).collapsed, false, 'AT shells do nothing');
  const r = terrain.damageStructure(state, data, 'br', { amount: 99999, weapon: weapon('81mm_mortar_us') });
  assert.deepEqual([r.collapsed, r.garrison], [true, ['u1']]);
  assert.equal(stepCost(r.state, data, H(4, 4), H(5, 4), 'infantry'), null);
  assert.equal(terrain.hexAt(r.state, data, H(5, 4)).feature, null, 'no rubble: the river');
  assertOwnsOnly('terrain', state, r.state);
});

test('AttackFeature: mortar fire collapses the bridge and kills the squad crossing it', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(1, 4), stance: 'EMPLACED' }, { team: 'red', sbps: 'grenadier_ger', pos: H(5, 4) }], map);
  let s = state;
  for (let i = 0; i < 40 && s.units.u2; i++) {
    s = tweak(s, 'u1', { budget: { ...s.units.u1.budget, action: 1 }, fsm: { ...s.units.u1.fsm, action: 'IDLE' }, ammo: 12 });
    const r = apply(s, { type: 'AttackFeature', side: 'blue', unit: 'u1', target: { hex: H(5, 4) } }, data, createRng(i));
    assert.equal(r.error, undefined);
    s = r.state;
  }
  assert.equal(s.units.u2, undefined);
  assert.equal(terrain.isCollapsed(s, 'br'), true);
});

test('Rebuild: an engineer of either side rebuilds a fallen bridge (paid once, its turns of work) at half HP', () => {
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(4, 4) }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }], map);
  const rich = { ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, resources: { manpower: 600, munition: 100, fuel: 20 } } } };
  const down = terrain.damageStructure(rich, data, 'br', { amount: 99999, weapon: weapon('81mm_mortar_us') }).state;
  const cmd = { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'br' };
  assert.equal(apply(rich, cmd, data, createRng(1)).error, 'not_destroyed');
  let r = apply(down, cmd, data, createRng(1));
  assert.equal(r.error, undefined, 'a neutral bridge: no team check');
  assert.deepEqual(r.state.teams.blue.resources, { manpower: 600 - bridge.rebuild.cost.manpower, munition: 100 - bridge.rebuild.cost.munition, fuel: 20 });
  for (let t = 1; t < bridge.rebuild.turns; t++) {
    for (let k = 0; k < 2; k++) r = apply(r.state, { type: 'EndTurn', side: r.state.match.side }, data, createRng(t));
    r = apply(r.state, cmd, data, createRng(t));
    assert.equal(r.error, undefined);
  }
  assert.ok(r.events.some(e => e.type === 'StructureRebuilt'));
  assert.equal(terrain.structureAt(r.state, data, H(5, 4)).hp, bridge.hp * bridge.rebuild.hp_share);
  assert.equal(stepCost(r.state, data, H(4, 4), H(5, 4), 'vehicle'), 1);
});
