// Veterancy in combat (SPEC §5): rank damage, received damage, suppression, range and HP (CoH3 rank modifiers).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as combat from '../../../src/logic/combat/index.js';
import * as status from '../../../src/logic/status/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });
const ranksOf = (data, sbps) => data.units.veterancy[data.units.sbps[sbps].veterancy.set].ranks;
const prod = (ranks, k, n) => ranks.slice(0, n).reduce((a, r) => a * (r[k] ?? 1), 1);
const sum = (ranks, k, n) => ranks.slice(0, n).reduce((a, r) => a + (r[k] ?? 0), 0);

/** The volley of the attacker's first weapon on the target, with the given ranks. */
function volley(attSbps, tgtSbps, attRank = 0, tgtRank = 0) {
  let { state, data } = testMatch([{ team: 'blue', sbps: attSbps, pos: H(2, 5) }, { team: 'red', sbps: tgtSbps, pos: H(5, 5) }]);
  state = tweak(tweak(state, 'u1', { rank: attRank }), 'u2', { rank: tgtRank });
  const att = state.units.u1;
  return { m: combat.volleyModel(state, data, att, combat.firingWeapons(att, data)[0], state.units.u2), data };
}

test('rank modifiers scale the volley: weapon damage, received damage, suppression × and +', () => {
  const { m: mortar0, data } = volley('mortar_81mm_ger', 'riflemen_us'), mortar2 = volley('mortar_81mm_ger', 'riflemen_us', 2).m;
  assert.ok(Math.abs(mortar2.damage / mortar0.damage - prod(ranksOf(data, 'mortar_81mm_ger'), 'weapon_damage', 2)) < 1e-9);
  assert.ok(mortar2.damage > mortar0.damage);

  const rifle0 = volley('riflemen_us', 'hmg_mg42_ger').m, rifle3 = volley('riflemen_us', 'hmg_mg42_ger', 0, 3).m;
  assert.ok(Math.abs(rifle3.damage / rifle0.damage - prod(ranksOf(data, 'hmg_mg42_ger'), 'received_damage', 3)) < 1e-9);
  assert.ok(rifle3.damage < rifle0.damage);

  const mg0 = volley('hmg_mg42_ger', 'riflemen_us').m, mg2 = volley('hmg_mg42_ger', 'riflemen_us', 2).m;
  assert.ok(Math.abs(mg2.suppressionPerShot / mg0.suppressionPerShot - prod(ranksOf(data, 'hmg_mg42_ger'), 'weapon_suppression', 2)) < 1e-9);
  assert.ok(mg2.suppressionPerShot > mg0.suppressionPerShot);

  // the 250's MG34 has no suppression of its own: the rank-3 addition (CoH3 +0.0135) gives it some
  const ht0 = volley('halftrack_250_ak', 'riflemen_us').m, ht3 = volley('halftrack_250_ak', 'riflemen_us', 3).m;
  assert.ok(sum(ranksOf(data, 'halftrack_250_ak'), 'weapon_suppression_add', 3) > 0);
  assert.equal(ht0.suppressionPerShot, 0);
  assert.ok(ht3.suppressionPerShot > 0);
});

test('weapon range: base × weapon_range + weapon_range_add (hexes), rounded; ranks below add nothing', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'humber_africa_uk', pos: H(2, 5) }]);
  const u = state.units.u1, w = combat.firingWeapons(u, data)[0], base = w.weapon.attack.range_hex.max;
  const add = sum(ranksOf(data, 'humber_africa_uk'), 'weapon_range_add', 3);
  assert.equal(combat.weaponRange(u, w, data), base);
  assert.equal(combat.weaponRange({ ...u, rank: 2 }, w, data), base);
  assert.equal(combat.weaponRange({ ...u, rank: 3 }, w, data), Math.round(base + add));
  assert.equal(combat.weaponRange({ ...u, rank: 3 }, w, data), base + 1);   // CoH3 +5 m = 0.71 hex
});

test('a rank-up raises each living member by the rise in its full HP; the dead stay dead', () => {
  let { state, data } = testMatch([{ team: 'blue', sbps: 'hmg_mg42_ger', pos: H(2, 5) }]);
  const ranks = ranksOf(data, 'hmg_mg42_ger'), u0 = state.units.u1;
  state = tweak(state, 'u1', { rank: 2, members: u0.members.map((m, i) => ({ ...m, hp: i === 0 ? 0 : m.hp - 30 })) });
  const r = combat.raiseRankHp(state, 'u1', 0, data), rise = sum(ranks, 'hp_add', 2);
  assert.ok(rise > 0);
  assert.deepEqual(r.state.units.u1.members.map(m => m.hp), state.units.u1.members.map((m, i) => (i === 0 ? 0 : m.hp + rise)));
  assert.equal(combat.raiseRankHp(state, 'u1', 2, data).state, state, 'no rank-up, no change');
  assertOwnsOnly('combat', state, r.state);
});

test('an attack that earns a rank raises HP (commands chain XP, then HP)', () => {
  let { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(4, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(6, 5) }]);
  const set = data.units.veterancy[data.units.sbps.riflemen_us.veterancy.set];
  state = tweak(state, 'u1', { xp: set.xp[2] - 1, rank: 2 });   // riflemen gain HP at rank 3
  const before = state.units.u1.members.map(m => m.hp), rise = set.ranks[2].hp_add;
  assert.ok(rise > 0);
  const r = apply(state, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, data, createRng(3));
  assert.ifError(r.error);
  const u = r.state.units.u1;
  assert.equal(u.rank, 3);
  assert.deepEqual(u.members.map(m => m.hp), before.map(hp => (hp > 0 ? hp + rise : hp)));
  assert.equal(status.fullHp(u, data), u.members.reduce((n, m) => n + data.units.ebps[m.ebps].hp + rise, 0));   // full HP counts the rank too
});
