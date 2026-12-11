import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as build from '../../../src/logic/build/index.js';
import * as terrain from '../../../src/logic/terrain/index.js';
import { reachable } from '../../../src/logic/movement/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { neighbour, key } from '../../../src/logic/hex/index.js';
import { testMatch, tweak } from '../../helpers/match.js';

const H = (c, r) => ({ c, r });
const go = (s, data, cmd) => apply(s, { side: 'blue', ...cmd }, data, createRng(1));
const setup = () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(3, 4) }, { team: 'blue', sbps: 'riflemen_us', pos: H(3, 6) },
    { team: 'blue', sbps: 'sherman_us', pos: H(1, 1) }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }]);
  const blue = state.teams.blue;
  return { data, state: { ...state, teams: { ...state.teams, blue: { ...blue, resources: { ...blue.resources, munition: 100 } } } } };
};

test('fortify menu: CoH3 build menus give engineers sandbags, wire, tank traps and mines; riflemen nothing', () => {
  const { state, data } = setup();
  assert.deepEqual(build.fortifyKinds(state.units.u1, data).sort(), ['mine', 'sandbag_row', 'tank_trap', 'wire']);
  assert.deepEqual(build.fortifyKinds(state.units.u2, data), []);
});

test('fortify: 1–2 hexes away, open ground for objects and mines, the price in hand', () => {
  const { state, data } = setup(), v = (kind, hex, s = state) => build.validateFortify(s, { unit: 'u1', kind, hex }, data);
  assert.equal(v('mine', H(3, 4)), 'too_close');
  assert.equal(v('mine', H(6, 4)), 'too_far');
  assert.equal(v('mine', H(5, 4)), null);
  assert.equal(v('tank_trap', H(3, 5)), null);
  assert.equal(v('mine', H(3, 6)), 'hex_occupied');
  assert.equal(v('sandbag_row', H(3, 6)), null, 'sandbags may go round a hex with own men on it');
  assert.equal(build.validateFortify(state, { unit: 'u2', kind: 'mine', hex: H(3, 5) }, data), 'cannot_build');
  const poor = { ...state, teams: { ...state.teams, blue: { ...state.teams.blue, resources: { ...state.teams.blue.resources, munition: 0 } } } };
  assert.equal(v('mine', H(5, 4), poor), 'cannot_afford');
  assert.equal(v('wire', H(5, 4), poor), null, 'wire is free (CoH3)');
});

test('sandbags go on the target hex\'s three edges facing away from the builder; they give cover there and cost the action', () => {
  const { state, data } = setup(), r = go(state, data, { type: 'Fortify', unit: 'u1', kind: 'sandbag_row', hex: H(4, 4) });
  assert.equal(r.error, undefined);
  const dirs = build.fortifyEdges(state.units.u1, H(4, 4));
  assert.deepEqual(dirs, [5, 0, 1], 'east of the builder: north-east, east, south-east edges');
  for (const d of dirs) assert.equal(terrain.edgeAt(r.state, data, H(4, 4), neighbour(H(4, 4), d))?.kind, 'sandbag_row');
  assert.equal(terrain.edgeAt(r.state, data, H(4, 4), neighbour(H(4, 4), 3)), null, 'not on the builder\'s side');
  assert.equal(terrain.edgeAt(r.state, data, neighbour(H(4, 4), 0), H(4, 4)).team, 'blue', 'the same edge seen from the other hex');
  assert.equal(r.state.units.u1.budget.action, 0);
  assert.ok(r.events.some(e => e.type === 'Fortified' && e.kind === 'sandbag_row'));
});

test('a tank trap fills the hex: infantry pass, vehicles cannot; its HP is its side\'s CoH3 entity', () => {
  const { state, data } = setup(), r = go(state, data, { type: 'Fortify', unit: 'u1', kind: 'tank_trap', hex: H(2, 2) });
  assert.equal(terrain.hexAt(r.state, data, H(2, 2)).featureId, 'tank_trap');
  assert.ok(!reachable(r.state, data, 'u3').has('2,2'), 'vehicles cannot enter');
  assert.equal(terrain.featureHp(r.state, data, data.rules.terrain.objects.tank_trap, 'blue').hp, data.units.ebps.tank_trap_us.hp);
});

test('mines: hidden from the enemy; an enemy stepping on one stops there and loses men; own units walk over it', () => {
  const { state, data } = setup();
  const laid = go(state, data, { type: 'Fortify', unit: 'u1', kind: 'mine', hex: H(4, 6) }).state;
  assert.deepEqual(terrain.mineKeys(laid, 'blue'), ['4,6']);
  assert.deepEqual(terrain.mineKeys(laid, 'red'), []);
  assert.equal(laid.teams.blue.resources.munition, state.teams.blue.resources.munition - 30);
  const own = go(laid, data, { type: 'Move', unit: 'u2', to: H(5, 6) });
  assert.deepEqual(own.state.units.u2.pos, H(5, 6), 'own mine: nothing');
  // a red mine on the riflemen's path
  const red = terrain.placeFortification(state, data, H(4, 6), 'mine', 'red').state;
  const r = go(red, data, { type: 'Move', unit: 'u2', to: H(5, 6) });
  assert.deepEqual(r.state.units.u2.pos, H(4, 6), 'stops on the mine');
  assert.equal(r.state.units.u2.members.filter(m => m.hp > 0).length, state.units.u2.members.length - 2, 'two riflemen killed (200 each)');
  assert.equal(terrain.mineAt(r.state, H(4, 6)), null, 'the mine is gone');
  assert.ok(r.events.some(e => e.type === 'MineExploded') && r.undoable === false);
});

test('a vehicle on a mine: its hull takes the blast and the engine is damaged', () => {
  const { state, data } = setup();
  const red = terrain.placeFortification(state, data, H(2, 1), 'mine', 'red').state;
  const r = go(red, data, { type: 'Move', unit: 'u3', to: H(3, 1) });
  const u = r.state.units.u3;
  assert.deepEqual(u.pos, H(2, 1));
  assert.equal(u.members[0].hp, state.units.u3.members[0].hp - data.balance.fortify.kinds.mine.blast.damage);
  assert.ok(u.criticals.includes('engine_damaged'));
});

test('placed lines take damage like the map\'s own (their side\'s entity HP)', () => {
  const { state, data } = setup(), r = go(state, data, { type: 'Fortify', unit: 'u1', kind: 'wire', hex: H(4, 4) });
  const e = terrain.edgeAt(r.state, data, H(4, 4), neighbour(H(4, 4), 0));
  const hit = terrain.damageEdge(r.state, data, H(4, 4), neighbour(H(4, 4), 0), { weapon: { damage_type: 'explosive', category: 'explosive' }, amount: 9999 });
  assert.equal(e.kind, 'wire');
  assert.equal(terrain.edgeAt(hit.state, data, H(4, 4), neighbour(H(4, 4), 0)), null, 'blown away');
  assert.ok(hit.events.some(x => x.type === 'FeatureDestroyed'));
  assert.equal(key(H(4, 4)), '4,4');
});

test('sweeping: an engineer\'s detector shows enemy mines within detect_hex; it clears one beside it as its action', async () => {
  const { assertOwnsOnly } = await import('../../helpers/ownership.js');
  const { state, data } = setup(), sw = data.balance.fortify.sweep;
  const mined = terrain.placeFortification(terrain.placeFortification(state, data, H(4, 4), 'mine', 'red').state, data, H(8, 4), 'mine', 'red').state;
  assert.deepEqual(build.detectedMines(mined, data, 'blue'), ['4,4'], `only within ${sw.detect_hex} hexes`);
  assert.deepEqual(build.detectedMines(mined, data, 'red'), [], 'own mines are not "found"');
  assert.equal([build.canSweep(state.units.u1, data), build.canSweep(state.units.u2, data)].join(), 'true,false');
  const v = (unit, hex) => build.validateSweep(mined, { unit, hex }, data);
  assert.deepEqual([v('u2', H(4, 4)), v('u1', H(8, 4)), v('u1', H(5, 4)), v('u1', H(4, 4))], ['cannot_sweep', 'bad_hex', 'bad_hex', null], 'an unseen mine is just a bad hex');
  const far = tweak(mined, 'u1', { pos: H(2, 4) });
  assert.equal(build.validateSweep(far, { unit: 'u1', hex: H(4, 4) }, data), 'too_far');
  const r = go(mined, data, { type: 'Sweep', unit: 'u1', hex: H(4, 4) });
  assert.equal(r.error, undefined);
  assert.deepEqual([terrain.mineAt(r.state, H(4, 4)), r.state.units.u1.budget.action, r.events.some(e => e.type === 'MineCleared')], [null, 0, true]);
  assertOwnsOnly('terrain', mined, terrain.removeMine(mined, H(4, 4)).state);
});

test('RepairStructure: a repairer squad mends an own or neutral structure it could rebuild, +structure_hp up to full; not a house', () => {
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(3, 4) }, { team: 'blue', sbps: 'riflemen_us', pos: H(3, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }],
    { terrain: { '5,4': { ground: 'deep_water' } }, structures: [{ id: 'br', kind: 'bridge', hexes: ['5,4'] }, { id: 'h', kind: 'house_small', hexes: ['3,2'] }, { id: 'rhq', kind: 'hq', team: 'red', hexes: ['2,4'] }] });
  const hit = (s, id, hp) => ({ ...s, map: { ...s.map, changes: { ...s.map.changes, structures: { ...s.map.changes.structures, [id]: { hp } } } } });
  const full = data.rules.terrain.structures.bridge.hp, step = data.balance.economy.repair.structure_hp;
  const s = hit(hit(hit(s0, 'br', full - 30), 'h', 100), 'rhq', 100);
  const v = (unit, structure, st = s) => build.validateRepairStructure(st, { unit, structure }, data);
  assert.deepEqual([v('u1', 'br', s0), v('u2', 'br'), v('u1', 'h'), v('u1', 'rhq'), v('u1', 'br')], ['not_damaged', 'cannot_repair', 'bad_target', 'bad_target', null]);
  const r = go(hit(s, 'br', full - 3 * step), data, { type: 'RepairStructure', unit: 'u1', structure: 'br' });
  assert.equal(r.error, undefined);
  assert.equal(terrain.structureAt(r.state, data, H(5, 4)).hp, full - 2 * step);
  assert.equal(terrain.structureAt(go(s, data, { type: 'RepairStructure', unit: 'u1', structure: 'br' }).state, data, H(5, 4)).hp, full, 'never above full');
  assert.equal(r.state.units.u1.budget.action, 0);
});
