import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as lifecycle from '../../../src/logic/lifecycle/index.js';
import * as status from '../../../src/logic/status/index.js';
import { volleyModel, firingWeapons } from '../../../src/logic/combat/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });
const setup = () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(3, 3) }, { team: 'blue', sbps: 'sherman_us', pos: H(4, 3) },
    { team: 'blue', sbps: 'riflemen_us', pos: H(3, 4) }, { team: 'red', sbps: 'grenadier_ger', pos: H(10, 8) }]);
  const full = status.maxHp(state.units.u2, state.units.u2.members[0], data);
  return { data, full, state: tweak(state, 'u2', { members: [{ ...state.units.u2.members[0], hp: Math.round(full / 2) }] }) };
};
const cmd = { type: 'Repair', side: 'blue', unit: 'u1', target: 'u2' };

test('repair: who may repair (CoH3 repair ability), what (an own damaged vehicle) and how far', () => {
  const { state, data } = setup();
  assert.ok(lifecycle.canRepair(state.units.u1, data) && !lifecycle.canRepair(state.units.u3, data));
  assert.equal(lifecycle.validateRepair(state, cmd, data), null);
  assert.equal(lifecycle.validateRepair(state, { ...cmd, unit: 'u3' }, data), 'cannot_repair');
  assert.equal(lifecycle.validateRepair(state, { ...cmd, target: 'u3' }, data), 'bad_target', 'squads are not repaired');
  assert.equal(lifecycle.validateRepair(state, { ...cmd, target: 'u4' }, data), 'bad_target', 'enemies are not repaired');
  assert.equal(lifecycle.validateRepair(tweak(state, 'u1', { pos: H(1, 1) }), cmd, data), 'too_far');
  const whole = tweak(state, 'u2', { members: [{ ...state.units.u2.members[0], hp: 99999 }] });
  assert.equal(lifecycle.validateRepair(whole, cmd, data), 'not_damaged');
  assert.equal(lifecycle.validateRepair(tweak(whole, 'u2', { criticals: ['engine_damaged'] }), cmd, data), null, 'a critical needs repair at full HP');
});

test('repair: engineers restore their share of HP as their action, also while engaged; the vehicle is marked until its side\'s next turn', () => {
  const { state, data, full } = setup(), engaged = tweak(state, 'u1', { engaged: true });
  const r = apply(engaged, cmd, data, createRng(1));
  assert.equal(r.error, undefined);
  const share = data.balance.economy.repair.share_of_max_hp.squad;
  assert.equal(r.state.units.u2.members[0].hp, Math.min(full, Math.round(Math.round(full / 2) + share * full)));
  assert.deepEqual([r.state.units.u2.marks.repair, r.state.units.u1.budget.action], [true, 0]);
  assert.ok(r.events.some(e => e.type === 'Repaired' && e.unit === 'u2' && e.by === 'u1'));
  assert.ok(apply(r.state, cmd, data, createRng(1)).error, 'one repair per turn: the action is spent');
  const back = apply(apply(r.state, { type: 'EndTurn', side: 'blue' }, data, createRng(1)).state, { type: 'EndTurn', side: 'red' }, data, createRng(1)).state;
  assert.equal(back.units.u2.marks.repair, undefined, 'mark gone at its side\'s next turn');
});

test('repair: a critical is fixed first, instead of HP', () => {
  const { state, data } = setup(), hurt = tweak(state, 'u2', { criticals: ['engine_damaged', 'main_gun_damaged'] });
  const r = apply(hurt, cmd, data, createRng(1));
  assert.deepEqual(r.state.units.u2.criticals, ['main_gun_damaged']);
  assert.equal(r.state.units.u2.members[0].hp, hurt.units.u2.members[0].hp);
  assert.equal(r.events.find(e => e.type === 'Repaired').critical, 'engine_damaged');
  const fixed = lifecycle.fixCritical(hurt, 'u2').state;
  assertOwnsOnly('lifecycle', hurt, fixed);
});

test('repair mark: hit chance and damage against the repaired vehicle × repaired_received; status owns the mark', () => {
  const { state, data } = setup(), shooter = { ...state.units.u4, pos: H(6, 3) }, w = firingWeapons(shooter, data)[0];
  const plain = volleyModel(state, data, shooter, w, state.units.u2);
  const marked = status.markRepaired(state, 'u2').state;
  const hot = volleyModel(marked, data, shooter, w, marked.units.u2), k = data.balance.combat.repaired_received;
  assert.ok(Math.abs(hot.damage - plain.damage * k.damage) < 1e-9);
  assert.ok(Math.abs(hot.factors.reduce((a, f) => a * f, 1) - plain.factors.reduce((a, f) => a * f, 1) * k.accuracy) < 1e-9);
  assertOwnsOnly('status', state, marked);
  assertOwnsOnly('status', marked, status.clearMarks(marked, 'u2').state);
});
