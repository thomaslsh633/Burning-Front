import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as life from '../../../src/logic/lifecycle/index.js';
import { checkUnit } from '../../../src/logic/state/index.js';
import { exhaust } from '../../../src/logic/turn/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });
const killCrew = (state, id) => tweak(state, id, { members: state.units[id].members.map(m => (m.ebps.startsWith('crew_') ? { ...m, hp: 0 } : m)) });
const fiveMen = (state, id) => tweak(state, id, { members: state.units[id].members.map((m, i) => (i === 0 ? { ...m, hp: 0 } : m)) });

/** A red 75 mm gun whose crew died at (4, 4), a blue rifle squad beside it. */
function decrewed(squad = {}) {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 4), ...squad }, { team: 'red', sbps: 'at_gun_75mm_ger', pos: H(4, 4) }]);
  const s = life.checkDeaths(killCrew(state, 'u2'), 'u2', data).state;
  return { state: s, data };
}

test('Recrew check: a decrewed gun next to any squad, whatever its size; captured as the squad\'s faction blueprint', () => {
  const { state, data } = decrewed();
  assert.equal(life.validateRecrew(state, { unit: 'u1', target: 'u2' }, data), null, 'six riflemen');
  const five = fiveMen(state, 'u1');
  const one = tweak(five, 'u1', { members: five.units.u1.members.map((m, i) => (i > 1 ? { ...m, hp: 0 } : m)) });
  assert.equal(life.validateRecrew(one, { unit: 'u1', target: 'u2' }, data), null, 'one man');
  const far = tweak(five, 'u1', { pos: H(1, 4) });
  assert.equal(life.validateRecrew(far, { unit: 'u1', target: 'u2' }, data), 'too_far');
  const { state: active, data: d2 } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 4) }, { team: 'red', sbps: 'at_gun_75mm_ger', pos: H(4, 4) }]);
  assert.equal(life.validateRecrew(fiveMen(active, 'u1'), { unit: 'u1', target: 'u2' }, d2), 'not_recrewable', 'a crewed gun');
});

test('only men on foot recrew: squads, or a crew that lost its gun', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(3, 4) }, { team: 'red', sbps: 'at_gun_75mm_ger', pos: H(4, 4) }]);
  const s = life.checkDeaths(killCrew(state, 'u2'), 'u2', data).state;
  assert.equal(life.validateRecrew(s, { unit: 'u1', target: 'u2' }, data), 'cannot_recrew');
});

test('recrew: a squad gives the gun\'s CoH3 min_crew men (its last ones) and keeps the rest; the gun turns ACTIVE for its side', () => {
  const { state: s0, data } = decrewed();
  const state = fiveMen(s0, 'u1'), men = life.recrewMembers(state, 'u2', 'u1', data);
  assert.equal(data.units.ebps.tw_at_gun_75mm_ger.recrew.min_crew, 2);
  assert.deepEqual(men.gun.map(m => m.ebps), ['tw_at_gun_75mm_ger', 'crew_at_gun_75mm_ger', 'crew_at_gun_75mm_ger']);
  assert.ok(men.gun.slice(1).every(m => m.hp > 0 && m.hp <= data.units.ebps.crew_at_gun_75mm_ger.hp));
  assert.deepEqual(men.squad.map(m => m.hp > 0), [false, true, true, true, false, false], 'the leader stays; the two who left count as lost');
  const split = tweak(state, 'u1', { members: men.squad }), r = life.recrew(split, 'u2', 'u1', data), gun = r.state.units.u2;
  assert.deepEqual([gun.team, gun.sbps, gun.fsm.life], ['blue', 'at_gun_75mm_ger', 'ACTIVE']);
  assert.ok(r.state.units.u1, 'the squad goes on with three men');
  assert.deepEqual(r.events.map(e => e.type), ['Recrewed', 'StateChanged']);
  const two = tweak(state, 'u1', { members: state.units.u1.members.map((m, i) => (i < 4 ? { ...m, hp: 0 } : m)) });
  const all = life.recrew(tweak(two, 'u1', { members: life.recrewMembers(two, 'u2', 'u1', data).squad }), 'u2', 'u1', data);
  assert.equal(all.state.units.u1, undefined, 'two men: both go, the squad is gone');
  assert.deepEqual(all.events.map(e => e.type), ['Recrewed', 'StateChanged', 'UnitRemoved']);
  assertOwnsOnly('lifecycle', split, r.state);
});

test('abandon: a towed gun with crew and room beside it; the gun is left DECREWED', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(4, 4) }, { team: 'blue', sbps: 'hmg_30cal_us', pos: H(1, 1) }]);
  assert.equal(life.validateAbandon(state, { unit: 'u1' }, data), null);
  assert.equal(life.validateAbandon(state, { unit: 'u2' }, data), 'cannot_abandon', 'carried MG: nothing to leave');
  const { gun, crew } = life.splitCrew(state, 'u1', data);
  assert.deepEqual([gun.length, crew.length], [1, 5]);
  const spent = exhaust(state, 'u1').state;
  const r = life.abandon(spent, 'u1'), u = r.state.units.u1;
  assert.deepEqual([u.fsm.life, u.team], ['DECREWED', null]);
  assert.deepEqual(checkUnit(u), []);
  assert.equal(r.events[0].type, 'Abandoned');
  assertOwnsOnly('lifecycle', spent, r.state);
});

test('abandon needs a free hex for the crew', () => {
  const ring = [H(5, 4), H(4, 5), H(3, 5), H(3, 4), H(3, 3), H(4, 3)].map(pos => ({ team: 'blue', sbps: 'riflemen_us', pos }));
  const { state, data } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(4, 4) }, ...ring]);
  assert.equal(life.freeNeighbour(state, data, 'u1'), null);
  assert.equal(life.validateAbandon(state, { unit: 'u1' }, data), 'no_room');
});

test('wreck clearing: units of a clearing role, on or next to a wreck', () => {
  const { state, data: d0 } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 4) }, { team: 'blue', sbps: 'sherman_us', pos: H(4, 4) }]);
  const s = life.checkDeaths(tweak(state, 'u2', { members: state.units.u2.members.map(m => ({ ...m, hp: 0 })) }), 'u2', d0).state;
  assert.equal(life.validateClearWreck(s, { unit: 'u1', hex: H(4, 4) }, d0), 'cannot_clear', 'riflemen are not engineers');
  const data = { ...d0, units: { ...d0.units, sbps: { ...d0.units.sbps, riflemen_us: { ...d0.units.sbps.riflemen_us, role: 'engineer' } } } };
  assert.equal(life.validateClearWreck(s, { unit: 'u1', hex: H(4, 4) }, data), null);
  assert.equal(life.validateClearWreck(s, { unit: 'u1', hex: H(6, 4) }, data), 'too_far');
  assert.equal(life.validateClearWreck(s, { unit: 'u1', hex: H(3, 5) }, data), 'no_wreck');
});

test('a crew shock that cost a turn\'s action is cleared at that turn end', () => {
  const { state } = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(3, 4) }]);
  const shocked = tweak(state, 'u1', { criticals: ['crew_shocked', 'engine_damaged'] });
  assert.equal(life.lifeTurnEnd(shocked, 'u1').state, shocked, 'shocked after its turn started: kept for the next one');
  const served = tweak(shocked, 'u1', { budget: { ...shocked.units.u1.budget, shocked: true } });
  const r = life.lifeTurnEnd(served, 'u1');
  assert.deepEqual(r.state.units.u1.criticals, ['engine_damaged']);
  assertOwnsOnly('lifecycle', served, r.state);
});

test('a crew without its gun dies without leaving a wreck', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(4, 4) }]);
  const crewOnly = tweak(state, 'u1', { members: state.units.u1.members.filter(m => m.ebps.startsWith('crew_')).map(m => ({ ...m, hp: 0 })) });
  const r = life.checkDeaths(crewOnly, 'u1', data);
  assert.equal(r.state.units.u1, undefined);
  assert.equal(r.state.map.changes.hexes['4,4'], undefined);
});

test('convert writes the blueprint only', () => {
  const { state } = testMatch([{ team: 'blue', sbps: 'hmg_30cal_us', pos: H(3, 4) }]);
  const r = life.convert(state, 'u1', 'mortar_81mm_us');
  assert.equal(r.state.units.u1.sbps, 'mortar_81mm_us');
  assertOwnsOnly('lifecycle', state, r.state);
});

/** A red carried weapon whose crew died at (4, 4) (the weapon left there), a blue squad beside it. */
function dropped(sbps = 'hmg_mg42_ger', squad = {}) {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 4), ...squad }, { team: 'red', sbps, pos: H(4, 4) }]);
  return { state: life.checkDeaths(killCrew(state, 'u2'), 'u2', data).state, data };
}

test('a dropped MG 42: a squad beside it gives one man (CoH3) and keeps five; the man carries it, no weapon member', () => {
  const { state, data } = dropped();
  assert.equal(life.validateRecrew(state, { unit: 'u1', target: 'u2' }, data), null);
  const men = life.recrewMembers(state, 'u2', 'u1', data);
  assert.deepEqual(men.gun.map(m => m.ebps), ['crew_hmg_ger']);
  assert.equal(men.squad.filter(m => m.hp > 0).length, 5);
  const after = life.recrew(state, 'u2', 'u1', data).state.units.u2;
  assert.deepEqual([after.team, after.sbps, after.fsm.life], ['blue', 'hmg_mg42_ger', 'ACTIVE']);
});

test('a dropped mortar takes two men; an HMG team cannot pick up another weapon; a carried weapon is not abandoned by order', () => {
  const mortar = dropped('mortar_81mm_ger');
  assert.deepEqual(life.recrewMembers(mortar.state, 'u2', 'u1', mortar.data).gun.map(m => m.ebps), ['crew_mortar_ger', 'crew_mortar_ger']);
  const hmg = dropped('hmg_mg42_ger', { sbps: 'hmg_30cal_us' });
  assert.equal(life.validateRecrew(hmg.state, { unit: 'u1', target: 'u2' }, hmg.data), 'cannot_recrew');
  assert.equal(life.validateAbandon(hmg.state, { unit: 'u1' }, hmg.data), 'cannot_abandon', 'left out (CoH3 allows it)');
});

test('captured as the capturer\'s variant: the gun becomes that blueprint\'s gun', () => {
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 4) }, { team: 'red', sbps: 'at_gun_17pdr_pheasant_uk', pos: H(4, 4) }]);
  const s = life.checkDeaths(killCrew(s0, 'u2'), 'u2', data).state;
  const gun = life.recrewMembers(s, 'u2', 'u1', data).gun[0], sq = data.units.ebps.tw_at_gun_17pdr_pheasant_uk.recrew.by_faction.american;
  assert.deepEqual([gun.ebps, gun.hp > 0], [data.units.sbps[sq].team_weapon.weapon_entity, true]);
});
