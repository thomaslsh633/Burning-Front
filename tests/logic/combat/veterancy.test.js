// Veterancy in combat (SPEC §5): rank effects on the volley, range and HP. The rank effects come from a test class
// (tests/helpers/veterancy.js), so these tests check the rules, not the tuned table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as combat from '../../../src/logic/combat/index.js';
import * as status from '../../../src/logic/status/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';
import { withVet } from '../../helpers/veterancy.js';

const H = (c, r) => ({ c, r });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const product = xs => xs.reduce((a, x) => a * x, 1);

/** A two-unit match with the given test ranks; → { state, data, att, w }. */
function duel(attSbps, tgtSbps, ranks, attRank = 0, tgtRank = 0, dist = 3) {
  const t = testMatch([{ team: 'blue', sbps: attSbps, pos: H(2, 5), facing: 0, stance: 'EMPLACED' }, { team: 'red', sbps: tgtSbps, pos: H(2 + dist, 5), facing: 3 }]);
  const state = tweak(tweak(t.state, 'u1', { rank: attRank }), 'u2', { rank: tgtRank }), data = withVet(t.data, ranks);
  return { state, data, att: state.units.u1, w: combat.firingWeapons(state.units.u1, data)[0] };
}
const volley = (...args) => { const x = duel(...args); return combat.volleyModel(x.state, x.data, x.att, x.w, x.state.units.u2); };

test('rank effects scale the volley: damage × and +, received damage, suppression × and +', () => {
  const ranks = [{ weapon_damage: 1.2, weapon_damage_add: 20 }, { weapon_suppression: 1.5, weapon_suppression_add: 0.01 }, { received_damage: 0.8 }];
  const m0 = volley('mortar_81mm_ger', 'riflemen_us', ranks), m1 = volley('mortar_81mm_ger', 'riflemen_us', ranks, 1);
  const { data, w } = duel('mortar_81mm_ger', 'riflemen_us', ranks);
  close(m1.damage / m0.damage, 1.2 * (1 + 20 / w.weapon.damage));   // the addition is per CoH3 hit
  close(volley('riflemen_us', 'hmg_mg42_ger', ranks, 0, 3).damage / volley('riflemen_us', 'hmg_mg42_ger', ranks).damage, 0.8);
  const mg = duel('hmg_mg42_ger', 'riflemen_us', ranks), amount = mg.w.weapon.suppression.amount;
  close(volley('hmg_mg42_ger', 'riflemen_us', ranks, 2).suppressionPerShot / volley('hmg_mg42_ger', 'riflemen_us', ranks).suppressionPerShot, ((amount + 0.01) * 1.5) / amount);
  assert.equal(volley('halftrack_250_ak', 'riflemen_us', ranks).suppressionPerShot, 0, 'the 250\'s MG34 has no suppression of its own');
  assert.ok(volley('halftrack_250_ak', 'riflemen_us', ranks, 2).suppressionPerShot > 0, 'the addition gives it some');
  assert.ok(data.balance.veterancy.classes.length === 1);
});

test('tighter scatter raises only the share of hits that land by scatter (÷ scatter²)', () => {
  const ranks = [{ scatter: 0.8 }, {}, {}];
  const m0 = volley('mortar_81mm_ger', 'riflemen_us', ranks, 0, 0, 8), m1 = volley('mortar_81mm_ger', 'riflemen_us', ranks, 1, 0, 8);
  const { w } = duel('mortar_81mm_ger', 'riflemen_us', ranks, 0, 0, 8), ds = w.weapon.attack.direct_share[m0.band];
  close(product(m1.factors) / product(m0.factors), ds + (1 - ds) / 0.64);
  const rifle = [0, 1].map(r => product(volley('riflemen_us', 'grenadier_ger', ranks, r).factors));
  assert.equal(rifle[1], rifle[0], 'rifles do not hit by scatter');
});

test('penetration × and armour + (front and side, not rear) change the chance to penetrate a tank', () => {
  const ranks = [{ weapon_penetration: 1.5, armor_add: 100 }, {}, {}];
  const hp = (attRank, tgtRank, facing = 3) => {
    const x = duel('at_gun_57mm_us', 'tiger_ak', ranks, attRank, tgtRank);
    const s = tweak(x.state, 'u2', { facing });
    return combat.previewAttack(s, x.data, 'u1', 'u2').weapons[0].expectedDamage;
  };
  const base = hp(0, 0);
  assert.ok(base > 0);
  assert.ok(hp(1, 0) > base, 'more penetration, more damage');
  assert.ok(hp(0, 1) < base, 'more armour, less damage');
  assert.equal(hp(0, 1, 0), hp(0, 0, 0), 'rear armour gains nothing');
});

test('splash members +: a shell may hurt one more member of the squad', () => {
  const ranks = [{ aoe_member_cap: 1 }, {}, {}];
  const x = duel('mortar_81mm_ger', 'riflemen_us', ranks, 0, 0, 6), cap = x.w.weapon.aoe.max_members;
  assert.ok(cap < x.state.units.u2.members.length, 'the cap bites on a full squad');
  assert.equal(volley('mortar_81mm_ger', 'riflemen_us', ranks, 1, 0, 6).aoeAdd, 1);
  const loss = r => { const s = tweak(x.state, 'u1', { rank: r }); return combat.previewAttack(s, x.data, 'u1', 'u2').hpLoss.reduce((a, b) => a + b, 0); };
  assert.ok(loss(1) > loss(0));
});

test('weapon range: base × weapon_range + weapon_range_add (hexes), rounded; ranks below add nothing', () => {
  const { att, w, data } = duel('humber_africa_uk', 'riflemen_us', [{}, {}, { weapon_range_add: 0.71 }]), base = w.weapon.attack.range_hex.max;
  assert.equal(combat.weaponRange(att, w, data), base);
  assert.equal(combat.weaponRange({ ...att, rank: 2 }, w, data), base);
  assert.equal(combat.weaponRange({ ...att, rank: 3 }, w, data), base + 1);   // CoH3 +5 m = 0.71 hex
  assert.equal(combat.weaponRange({ ...att, rank: 1 }, w, withVet(data, [{ weapon_range: 1.2 }, {}, {}])), Math.round(base * 1.2));
});

test('a rank-up raises each living member by the rise in its full HP; the dead stay dead', () => {
  const t = testMatch([{ team: 'blue', sbps: 'hmg_mg42_ger', pos: H(2, 5) }]), data = withVet(t.data, [{ hp_add: 10 }, { hp_add: 15 }, {}]), u0 = t.state.units.u1;
  const state = tweak(t.state, 'u1', { rank: 2, members: u0.members.map((m, i) => ({ ...m, hp: i === 0 ? 0 : m.hp - 30 })) });
  const r = combat.raiseRankHp(state, 'u1', 0, data);
  assert.deepEqual(r.state.units.u1.members.map(m => m.hp), state.units.u1.members.map((m, i) => (i === 0 ? 0 : m.hp + 25)));
  assert.equal(combat.raiseRankHp(state, 'u1', 2, data).state, state, 'no rank-up, no change');
  assertOwnsOnly('combat', state, r.state);
});

test('an attack that earns a rank raises HP (commands chain XP, then HP)', () => {
  const t = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(4, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(6, 5) }]);
  const data = withVet(t.data, [{}, {}, { hp_add: 15 }]), set = data.units.veterancy[data.units.sbps.riflemen_us.veterancy.set];
  const state = tweak(t.state, 'u1', { xp: set.xp[2] - 1, rank: 2 }), before = state.units.u1.members.map(m => m.hp);
  const r = apply(state, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, data, createRng(3));
  assert.ifError(r.error);
  const u = r.state.units.u1;
  assert.equal(u.rank, 3);
  assert.deepEqual(u.members.map(m => m.hp), before.map(hp => (hp > 0 ? hp + 15 : hp)));
  assert.equal(status.fullHp(u, data), u.members.reduce((n, m) => n + data.units.ebps[m.ebps].hp + 15, 0));   // full HP counts the rank too
});
