import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as skills from '../../../src/logic/skills/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { checkUnit } from '../../../src/logic/state/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { withVet } from '../../helpers/veterancy.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });
const blue = (sbps, pos, x = {}) => ({ team: 'blue', sbps, pos, ...x });
const red = (sbps, pos, x = {}) => ({ team: 'red', sbps, pos, ...x });
const rich = (s, extra = {}) => ({ ...s, teams: { ...s.teams, blue: { ...s.teams.blue, resources: { manpower: 600, munition: 200, fuel: 20 }, ...extra } } });
const run = (s, d, cmd, seed = 1) => { const r = apply(s, cmd, d, createRng(seed)); if (r.error) throw new Error(`${cmd.type}: ${r.error}`); for (const u of Object.values(r.state.units)) assert.deepEqual(checkUnit(u), [], u.id); return r; };
const hp = u => u.members.reduce((n, m) => n + m.hp, 0);
const nextOwnTurn = (s, d) => run(run(s, d, { type: 'EndTurn', side: 'blue' }).state, d, { type: 'EndTurn', side: 'red' }).state;

test('a hex ability: a stick grenade thrown at a hex, paid in munitions, then cooling down for its CoH3 recharge in turns', () => {
  const { state: s0, data } = testMatch([blue('grenadier_ger', H(3, 5), { facing: 0 }), red('riflemen_us', H(5, 5))]);
  const state = rich(s0), cmd = x => ({ type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'grenade_m24_stick_grenadier_ger', hex: H(5, 5), ...x });
  assert.ok(skills.abilitiesOf(state.units.u1, data).includes('grenade_m24_stick_grenadier_ger'));
  assert.equal(skills.validateUseSkill(state, cmd({ ability: 'grenade_riflemen_us' }), data), 'no_such_ability');
  assert.equal(skills.validateUseSkill(state, cmd({ hex: H(8, 5) }), data), 'out_of_range');
  assert.equal(skills.validateUseSkill(state, cmd({ hex: H(30, 5) }), data), 'bad_hex');
  assert.equal(skills.validateUseSkill(s0, cmd(), data), 'cannot_afford', '30 munitions; the side has 10');
  let r;
  for (let seed = 1; seed < 20 && (!r || hp(r.state.units.u2) === hp(state.units.u2)); seed++) r = run(state, data, cmd(), seed);
  assert.ok(hp(r.state.units.u2) < hp(state.units.u2), 'the grenade hurts the squad on the hex');
  assert.equal(r.state.teams.blue.resources.munition, 170);
  assert.equal(r.state.units.u1.ammo, state.units.u1.ammo, 'no ammo: the ability is paid in munitions');
  assert.ok(r.events.some(e => e.type === 'Fired' && e.hex && e.weapon === 'grenade_grenadier_ger'));
  assert.equal(r.state.units.u1.cooldowns.grenade_m24_stick_grenadier_ger, 3);
  assert.equal(apply(r.state, cmd(), data, createRng(1)).error, 'cooling_down');
  let s = r.state;
  for (let t = 0; t < 2; t++) s = nextOwnTurn(s, data);
  assert.equal(skills.validateUseSkill(s, cmd(), data), 'cooling_down', 'one turn still to wait');
  s = nextOwnTurn(s, data);
  assert.equal(skills.validateUseSkill(s, cmd(), data), null, 'ready again after 3 own turns');
  assertOwnsOnly('skills', state, skills.startCooldown(state, 'u1', 'grenade_m24_stick_grenadier_ger', data).state);
});

test('a unit ability: a Panzerfaust at a Sherman in sight; the Sherman fires back', () => {
  const { state: s0, data } = testMatch([blue('grenadier_ger', H(3, 5), { facing: 0 }), red('sherman_us', H(5, 5), { facing: 3 })]);
  const armed = { ...s0, units: { ...s0.units, u2: { ...s0.units.u2, budget: { ...s0.units.u2.budget, counter: 1 } } } };   // red's counter for blue's turn
  const state = rich(armed);
  const cmd = { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'panzerfaust_grenadier_ger', target: 'u2' };
  assert.equal(skills.validateUseSkill(state, { ...cmd, target: undefined }, data), 'no_target');
  const r = run(state, data, cmd);
  assert.ok(r.events.some(e => e.type === 'Fired' && e.unit === 'u1' && e.weapon === 'panzerfaust_grenadier_ger'));
  assert.ok(r.events.some(e => e.type === 'CounterFired' && e.unit === 'u2'));
  assert.equal(r.state.units.u1?.budget.action ?? 0, 0);
});

test('requirements: the Riflemen grenade needs its CoH3 research; a barrage needs the mortar set up', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(3, 5), { facing: 0 }), blue('mortar_81mm_us', H(2, 2), { facing: 0 }), red('grenadier_ger', H(5, 5))]);
  const g = { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'grenade_riflemen_us', hex: H(5, 5) };
  assert.equal(skills.validateUseSkill(rich(s0), g, data), 'needs_unlock');
  assert.equal(skills.validateUseSkill(rich(s0, { unlocks: ['all'] }), g, data), null);
  const b = { type: 'UseSkill', side: 'blue', unit: 'u2', ability: 'barrage_81mm_mortar_us', hex: H(8, 2) };
  assert.equal(skills.validateUseSkill(s0, b, data), 'must_emplace');
  const set = { ...s0, units: { ...s0.units, u2: { ...s0.units.u2, fsm: { ...s0.units.u2.fsm, stance: 'EMPLACED' } } } };
  assert.equal(skills.validateUseSkill(set, b, data), null, 'into the fog: CoH3 barrages may target unseen ground');
  assert.equal(skills.validateUseSkill(set, { ...b, hex: H(3, 3) }, data), 'too_close');
  const r = run(set, data, b);
  assert.equal(r.events.filter(e => e.type === 'Fired').length, 0, 'a mortar barrage lands next own turn (SPEC §10)');
  const landed = run(run(r.state, data, { type: 'EndTurn', side: 'blue' }).state, data, { type: 'EndTurn', side: 'red' }).events.filter(e => e.type === 'Fired');
  assert.equal(landed.length, 1);
  assert.equal(landed[0].shots, data.units.ability.barrage_81mm_mortar_us.shells, 'CoH3 shells over the turn cadence');
  assert.equal(data.units.ability.barrage_81mm_mortar_us.shells, 2, '6 shells over 20 s recharge + 22 s firing → 1.4 a turn → 2');
});

test('smoke: a rifle smoke grenade blocks sight through its hex for 2 turns; a tank smokes its own hex', async () => {
  const { sightLine } = await import('../../../src/logic/vision/index.js');
  const { isSmoked } = await import('../../../src/logic/terrain/index.js');
  const { state, data } = testMatch([blue('scout_us', H(2, 5), { facing: 0 }), red('grenadier_ger', H(8, 5)), blue('matilda_africa_uk', H(2, 8), { facing: 0 })]);
  const cmd = { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'smoke_rifle_grenade_scout_us', hex: H(5, 5) };
  assert.equal(skills.validateUseSkill(state, { ...cmd, hex: H(3, 5) }, data), 'too_close');
  assert.equal(sightLine(state, data, H(2, 5), H(8, 5), 1.5).block, false);
  const r = run(state, data, cmd);
  assert.ok(isSmoked(r.state, H(5, 5)) && !isSmoked(r.state, H(5, 6)), 'radius 0: the hex alone (CoH3 6 m ÷ 7)');
  assert.equal(sightLine(r.state, data, H(2, 5), H(8, 5), 1.5).block, true);
  assert.equal(r.state.units.u1.cooldowns.smoke_rifle_grenade_scout_us, 18, 'CoH3 180 s recharge');
  let s = nextOwnTurn(r.state, data);
  assert.ok(isSmoked(s, H(5, 5)), 'still there next turn');
  s = nextOwnTurn(s, data);
  assert.equal(isSmoked(s, H(5, 5)), false, 'gone after 2 turns');
  const t = run(rich(state), data, { type: 'UseSkill', side: 'blue', unit: 'u3', ability: 'matilda_smoke_uk' });
  assert.ok(isSmoked(t.state, H(2, 8)));
  assert.equal(t.state.teams.blue.resources.munition, 175);
});

test('ability range with veterancy: base × ability_range + ability_range_add (hexes), rounded; the ability weapon carries it', async () => {
  const { weaponRange } = await import('../../../src/logic/combat/index.js');
  const m = testMatch([{ team: 'blue', sbps: 'scott_us', pos: { c: 2, r: 5 } }]), state = m.state;
  const data = withVet(m.data, [{}, { ability_range_add: 0.71 }, {}]);   // CoH3 +5 m
  const u = state.units.u1, ab = data.units.ability.barrage_scott_us, vet = { ...u, rank: 3 };
  assert.equal(skills.abilityRange(u, ab, data), ab.range_hex.max);
  assert.equal(skills.abilityRange({ ...u, rank: 1 }, ab, data), ab.range_hex.max);
  assert.equal(skills.abilityRange(vet, ab, data), ab.range_hex.max + 1);
  assert.equal(skills.abilityRange(vet, ab, withVet(data, [{ ability_range: 1.2 }, {}, {}])), Math.round(ab.range_hex.max * 1.2));
  const w = skills.abilityWeapon(vet, 'barrage_scott_us', data);
  assert.equal(w.reach, ab.range_hex.max + 1);
  assert.equal(weaponRange(vet, w, data), w.reach, 'the ability range, not the weapon range bonus');
  assert.equal(w.weapon.attack.range_hex.max, ab.range_hex.max, 'bands stay on the base range');
});

test('veterancy ability cost and cooldown: the price × ability_cost and the recharge × ability_cooldown, rounded', () => {
  const t = testMatch([blue('grenadier_ger', H(3, 5), { facing: 0 }), red('riflemen_us', H(5, 5))]);
  const data = withVet(t.data, [{ ability_cost: 0.5, ability_cooldown: 0.5 }, {}, {}]);
  const xp = data.units.veterancy[data.units.sbps.grenadier_ger.veterancy.set].xp[0];   // gainXp ranks by XP
  const state = rich(tweak(t.state, 'u1', { rank: 1, xp })), ab = data.units.ability.grenade_m24_stick_grenadier_ger;
  assert.deepEqual(skills.abilityCost(state.units.u1, ab, data), { munition: 15 });
  assert.deepEqual(skills.abilityCost(t.state.units.u1, ab, data), ab.cost, 'rank 0: the CoH3 price');
  const r = run(state, data, { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'grenade_m24_stick_grenadier_ger', hex: H(5, 5) });
  assert.equal(r.state.teams.blue.resources.munition, 185);
  assert.equal(r.state.units.u1.cooldowns.grenade_m24_stick_grenadier_ger, 2, '3 × 0.5 = 1.5 → 2');
});

test('the British Priest fires its 25-pdr barrage (written by hand: CoH3 runs it in a state tree; 6 shells, 2026-12-18)', () => {
  const { state, data } = testMatch([blue('priest_africa_uk', H(1, 5), { facing: 0 }), red('grenadier_ger', H(9, 5))]);
  const b = { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'barrage_priest_uk', hex: H(9, 5) };
  assert.equal(data.units.ability.barrage_priest_uk.weapon, '25pdr_bishop_uk', 'CoH3: the Priest barrage item fires the 25-pdr Bishop weapon');
  assert.equal(skills.validateUseSkill(state, b, data), null);
  assert.equal(skills.validateUseSkill(state, { ...b, hex: H(2, 5) }, data), 'too_close');
});

test('a delayed barrage (SPEC §10, 2026-12-18): ordered now, marked for both sides, lands at the next own turn start even if its gun is gone', () => {
  const { state, data } = testMatch([blue('priest_africa_uk', H(1, 5), { facing: 0 }), red('grenadier_ger', H(9, 5))]);
  const ab = data.units.ability.barrage_priest_uk, b = { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'barrage_priest_uk', hex: H(9, 5) };
  assert.ok(skills.isDelayed(data, 'barrage_priest_uk'), 'SPG class: delayed');
  assert.ok(!skills.isDelayed(data, 'barrage_nebelwerfer_150mm_ger'), 'rockets land at once');
  assert.ok(!skills.isDelayed(data, 'grenade_riflemen_us'));
  const r = run(state, data, b);
  assert.deepEqual(r.events.filter(e => e.type === 'Fired'), [], 'nothing lands yet');
  assert.ok(r.events.some(e => e.type === 'StrikeOrdered' && e.unit === 'u1' && e.hex.c === 9));
  assert.equal(skills.strikesOf(r.state, 'blue').length, 1);
  assert.equal(skills.strikeHexes(r.state, data).length, 7, 'the aimed hex and the spread ring, shown to both sides');
  assert.equal(r.state.units.u1.cooldowns.barrage_priest_uk, ab.cooldown_turns);
  assert.ok(r.state.map.changes.sound['1,5'], 'sound-ranged when it fired (counter-battery)');
  const enemyTurn = run(r.state, data, { type: 'EndTurn', side: 'blue' }).state;
  assert.equal(skills.strikesOf(enemyTurn, 'blue').length, 1, 'still on its way during the enemy turn');
  const { u1, ...rest } = enemyTurn.units, gone = { ...enemyTurn, units: rest };   // the Priest is destroyed before its shells land
  const back = run(gone, data, { type: 'EndTurn', side: 'red' }), fired = back.events.filter(e => e.type === 'Fired');
  assert.equal(fired.length, 1);
  assert.equal(fired[0].unit, 'u1');
  assert.deepEqual(fired[0].hex, H(9, 5));
  assert.equal(fired[0].shots, ab.shells);
  assert.deepEqual(skills.strikesOf(back.state, 'blue'), [], 'landed and cleared');
  assertOwnsOnly('skills', state, skills.orderStrike(state, b, data).state);
});
