import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as lifecycle from '../../../src/logic/lifecycle/index.js';
import * as status from '../../../src/logic/status/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';

const H = (c, r) => ({ c, r });
const hq = { structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['1,1'] }] };
const hurt = (state, data, id, hp) => tweak(state, id, { members: state.units[id].members.map((m, i) => (i === 0 ? { ...m, hp: 0 } : { ...m, hp })) });
const endRound = (s, data) => apply(apply(s, { type: 'EndTurn', side: 'blue' }, data, createRng(1)).state, { type: 'EndTurn', side: 'red' }, data, createRng(1));

test('heal amount: HQ and each medical vehicle in range add up, capped per turn; not engaged, not vehicles', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 3) }, { team: 'blue', sbps: 'ambulance_us', pos: H(3, 3) },
    { team: 'blue', sbps: 'sherman_us', pos: H(2, 2) }, { team: 'red', sbps: 'grenadier_ger', pos: H(10, 8) }], hq);
  const c = data.balance.economy.heal, cap = Math.round(Math.max(c.turn_cap.min, c.turn_cap.share_of_max_hp * status.fullHp(state.units.u1, data)));
  assert.equal(lifecycle.healAmount(state, data, 'u1'), Math.min(cap, c.hq + c.healer));
  assert.equal(lifecycle.healAmount(tweak(state, 'u2', { pos: H(9, 3) }), data, 'u1'), Math.min(cap, c.hq), 'medic out of range');
  assert.equal(lifecycle.healAmount(tweak(state, 'u1', { pos: H(8, 8) }), data, 'u1'), 0, 'no source in range');
  assert.equal(lifecycle.healAmount(tweak(state, 'u1', { engaged: true }), data, 'u1'), 0, 'in combat');
  assert.equal(lifecycle.healAmount(state, data, 'u3'), 0, 'vehicles are repaired, not healed');
  assert.equal(lifecycle.healAmount(state, data, 'u4'), 0, 'the enemy HQ does not heal');
});

test('heal members: weakest living man first, each up to full; the dead stay dead', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 3) }], hq);
  const full = status.maxHp(state.units.u1, state.units.u1.members[1], data), s = hurt(state, data, 'u1', full - 10);
  const low = tweak(s, 'u1', { members: s.units.u1.members.map((m, i) => (i === 2 ? { ...m, hp: 5 } : m)) });
  const out = lifecycle.healedMembers(low, data, 'u1', 30);
  assert.equal(out[0].hp, 0, 'a dead man is not revived');
  assert.equal(out[2].hp, 35, 'the weakest man takes the heal first');
  assert.equal(out[1].hp, full - 10, 'nothing left for the others');
  assert.ok(lifecycle.healedMembers(low, data, 'u1', 9999).every((m, i) => i === 0 || m.hp === full), 'never above full');
});

test('heal: the side\'s turn start heals out-of-combat squads near the HQ (HP via combat), with a Healed event', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 3) }, { team: 'red', sbps: 'grenadier_ger', pos: H(10, 8) }], hq);
  const full = status.maxHp(state.units.u1, state.units.u1.members[1], data), s = hurt(state, data, 'u1', full - 30);
  const r = endRound(s, data), hp = m => m.reduce((n, x) => n + x.hp, 0);
  const gained = hp(r.state.units.u1.members) - hp(s.units.u1.members);
  assert.equal(gained, data.balance.economy.heal.hq);
  assert.ok(r.events.some(e => e.type === 'Healed' && e.unit === 'u1' && e.hp === gained));
  assert.equal(r.state.units.u1.members[0].hp, 0);
});

test('heal from upgrades: Medical Supplements out of combat; the Stuart survival package repairs a vehicle that did not move', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'panzergrenadier_ak', pos: H(6, 6) }, { team: 'blue', sbps: 'stuart_uk', pos: H(2, 6) },
    { team: 'red', sbps: 'grenadier_ger', pos: H(12, 8) }]);
  const med = tweak(state, 'u1', { upgrades: ['elite_forces_medical_supplements_squad_upgrade_ak'] });
  assert.equal(lifecycle.healAmount(state, data, 'u1'), 0, 'no source in range');
  assert.equal(lifecycle.healAmount(med, data, 'u1'), 32, '3.2 HP/s × 10 s');
  assert.equal(lifecycle.healAmount(tweak(med, 'u1', { engaged: true }), data, 'u1'), 0, 'in combat');
  const kit = tweak(state, 'u2', { upgrades: ['utility_kit_stuart_uk'] }), cap = Math.round(Math.max(36, 0.2 * 420));
  assert.equal(lifecycle.healAmount(state, data, 'u2'), 0, 'a vehicle without it is repaired, not healed');
  assert.equal(lifecycle.healAmount(kit, data, 'u2'), Math.min(cap, 92), '9.2 HP/s, capped per turn');
  assert.equal(lifecycle.healAmount(tweak(kit, 'u2', { budget: { ...kit.units.u2.budget, moved: true } }), data, 'u2'), 0, 'it moved');
});
