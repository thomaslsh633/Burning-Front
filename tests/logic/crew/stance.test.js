import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crew from '../../../src/logic/crew/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { startRetreat } from '../../../src/logic/status/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });

test('emplace: spends the rest of the move and the action; emplaced at the next own turn start', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'hmg_30cal_us', pos: H(3, 3) }, { team: 'red', sbps: 'grenadier_ger', pos: H(7, 3) }]);
  const r = apply(state, { type: 'Emplace', side: 'blue', unit: 'u1' }, data, null);
  const u = r.state.units.u1;
  assert.equal(u.fsm.stance, 'SETTING_UP');
  assert.deepEqual([u.budget.move, u.budget.action, u.fsm.action], [0, 0, 'EXHAUSTED']);
  const next = crew.crewTurnStart(r.state, 'u1');
  assert.equal(next.state.units.u1.fsm.stance, 'EMPLACED');
  assertOwnsOnly('crew', r.state, next.state);
});

test('emplaced crews cannot move; a crew that fired cannot pack; packing ends at turn end (teardown 0)', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'hmg_30cal_us', pos: H(3, 3), stance: 'EMPLACED' }]);
  assert.equal(apply(state, { type: 'Move', side: 'blue', unit: 'u1', to: H(4, 3) }, data, null).error, 'emplaced');
  const fired = tweak(state, 'u1', { budget: { ...state.units.u1.budget, fired: true } });
  assert.equal(apply(fired, { type: 'Pack', side: 'blue', unit: 'u1' }, data, null).error, 'fired_this_turn');
  const p = apply(state, { type: 'Pack', side: 'blue', unit: 'u1' }, data, null);
  assert.equal(p.state.units.u1.fsm.stance, 'PACKING_UP');
  assert.equal(apply(p.state, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u1' }, data, null).error, 'packing_up');
  assert.equal(crew.crewTurnEnd(p.state, 'u1', data).state.units.u1.fsm.stance, 'MOBILE');
});

test('packed crews that must emplace set up by themselves at turn end; squads cannot emplace', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(3, 3) }, { team: 'blue', sbps: 'riflemen_us', pos: H(6, 6) }]);
  assert.equal(crew.crewTurnEnd(state, 'u1', data).state.units.u1.fsm.stance, 'SETTING_UP');
  assert.equal(crew.crewTurnEnd(state, 'u2', data).state, state);
  assert.equal(apply(state, { type: 'Emplace', side: 'blue', unit: 'u2' }, data, null).error, 'cannot_emplace');
  assert.equal(crew.setupTurns(state.units.u1, data), 1);
});

test('too few crew: a gun with fewer living crew than min_crew_to_move cannot move or pack up; its gun is not crew', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(3, 3) }, { team: 'blue', sbps: 'hmg_30cal_us', pos: H(6, 3), stance: 'EMPLACED' }]);
  const gun = data.units.sbps.at_gun_57mm_us.team_weapon.weapon_entity, left = (id, n) => {
    let k = 0;
    return tweak(state, id, { members: state.units[id].members.map(m => (m.ebps === gun || k++ < n ? m : { ...m, hp: 0 })) });
  };
  const move = s => apply(s, { type: 'Move', side: 'blue', unit: 'u1', to: H(4, 3) }, data, null).error;
  assert.equal(data.balance.crew.min_crew_to_move, 2);
  assert.equal(move(left('u1', 1)), 'too_few_crew');
  assert.notEqual(move(left('u1', 2)), 'too_few_crew', 'two men and the gun can move it');
  assert.equal(apply(left('u2', 1), { type: 'Pack', side: 'blue', unit: 'u2' }, data, null).error, 'too_few_crew');
  assert.equal(apply(left('u1', 1), { type: 'Emplace', side: 'blue', unit: 'u1' }, data, null).error, undefined, 'it may still set up where it is');
});

test('too few crew: no retreat order; a retreating gun that loses its crew is left decrewed and the crew runs on', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(9, 7) }, { team: 'blue', sbps: 'hmg_30cal_us', pos: H(9, 3) }]);
  const gun = data.units.sbps.at_gun_57mm_us.team_weapon.weapon_entity;
  const one = (s, id) => tweak(s, id, { members: s.units[id].members.map((m, i) => (m.ebps === gun || i < 2 - (id === 'u2') ? m : { ...m, hp: 0 })) });
  assert.equal(apply(one(state, 'u1'), { type: 'Retreat', side: 'blue', unit: 'u1' }, data, null).error, 'too_few_crew');
  let s = one(one(startRetreat(startRetreat(state, 'u1').state, 'u2').state, 'u1'), 'u2');
  for (const side of ['blue', 'red']) s = apply(s, { type: 'EndTurn', side }, data, null).state;
  const left = s.units.u1, men = s.units.u3;
  assert.deepEqual([left.fsm.life, left.team, left.fsm.morale, left.pos], ['DECREWED', null, 'NORMAL', H(9, 7)]);
  assert.deepEqual([men.team, men.fsm.morale, men.members.filter(m => m.hp > 0).length], ['blue', 'RETREATING', 1]);
  assert.ok(men.pos.c + men.pos.r < 14, 'the crewman walks back toward the rally point');
  assert.deepEqual([s.units.u2.fsm.morale, s.units.u2.pos], ['RETREATING', H(9, 3)], 'a carried MG has nothing to leave: it stops');
  assert.notDeepEqual(apply(state, { type: 'Retreat', side: 'blue', unit: 'u1' }, data, null).state.units.u1.pos, H(9, 7), 'a full crew walks back');
});

test('heavy guns (no CoH3 move on the gun entity: 88 mm, 105 mm, 3-inch, 17-pdr) never walk or retreat; they still pack up', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'at_gun_3in_m5_us', pos: H(3, 3) }, { team: 'blue', sbps: 'at_gun_3in_m5_us', pos: H(6, 6), stance: 'EMPLACED' }]);
  const heavy = Object.keys(data.units.sbps).filter(id => data.units.sbps[id].team_weapon && crew.towedOnly({ sbps: id, members: [{ ebps: data.units.sbps[id].team_weapon.weapon_entity, hp: 1 }] }, data));
  assert.deepEqual(heavy.sort(), ['at_gun_17pdr_mobile_africa_uk', 'at_gun_17pdr_mobile_uk', 'at_gun_17pdr_pheasant_uk', 'at_gun_3in_m5_us', 'at_gun_88mm_mobile_ak',
    'at_gun_88mm_pak43_ger', 'howitzer_cannone_da_105_ak', 'howitzer_cannone_da_105_ger']);
  assert.equal(apply(state, { type: 'Move', side: 'blue', unit: 'u1', to: H(4, 3) }, data, null).error, 'towed_only');
  assert.equal(apply(state, { type: 'Retreat', side: 'blue', unit: 'u1' }, data, null).error, 'towed_only');
  assert.equal(apply(state, { type: 'Pack', side: 'blue', unit: 'u2' }, data, null).error, undefined, 'packs to be towed');
  const gun = data.units.sbps.at_gun_3in_m5_us.team_weapon.weapon_entity, lost = tweak(state, 'u1', { members: state.units.u1.members.map(m => (m.ebps === gun ? { ...m, hp: 0 } : m)) });
  assert.equal(crew.validateCrewMove(lost, { unit: 'u1' }, data), null, 'its crew walks once the gun is gone');
});

test('resetStance: a recrewed gun starts packed', () => {
  const { state } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(3, 3), stance: 'EMPLACED' }]);
  const r = crew.resetStance(state, 'u1');
  assert.equal(r.state.units.u1.fsm.stance, 'MOBILE');
  assertOwnsOnly('crew', state, r.state);
});

test('a crew without its towed gun cannot emplace and does not auto-emplace', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(3, 3) }]);
  const crewOnly = tweak(state, 'u1', { members: state.units.u1.members.filter(m => m.ebps !== 'tw_at_gun_57mm_us') });
  assert.equal(crew.validateEmplace(crewOnly, { unit: 'u1' }, data), 'cannot_emplace');
  assert.equal(crew.validateEmplace(state, { unit: 'u1' }, data), null);
  assert.equal(crew.crewTurnEnd(crewOnly, 'u1', data).state, crewOnly);
  assert.equal(crew.STANCE.states.SETTING_UP.denies.Counter, 'setting_up');
});
