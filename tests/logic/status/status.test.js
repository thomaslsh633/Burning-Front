import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as status from '../../../src/logic/status/index.js';
import { table } from '../../../src/logic/fsm/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { distance } from '../../../src/logic/hex/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';
import { withVet } from '../../helpers/veterancy.js';

const H = (c, r) => ({ c, r });
const rifles = (x = {}) => testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(5, 5), ...x }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 5) }]);

test('morale transition table (thresholds 30 / 80, recover below 20)', () => {
  const { data } = rifles();
  const at = p => ({ suppression: p });
  const rows = s => table(status.MORALE, at(s), { data }).map(r => `${r.state} ${r.event} → ${r.to}`);
  assert.deepEqual(rows(85), ['NORMAL SuppressionChanged → PINNED', 'NORMAL Retreat → RETREATING', 'SUPPRESSED Retreat → RETREATING',
    'SUPPRESSED SuppressionChanged → PINNED', 'PINNED Retreat → RETREATING', 'PINNED SuppressionChanged → null', 'RETREATING Arrived → NORMAL']);
  assert.deepEqual(rows(40).filter(r => r.includes('SuppressionChanged')), ['NORMAL SuppressionChanged → SUPPRESSED', 'SUPPRESSED SuppressionChanged → null', 'PINNED SuppressionChanged → SUPPRESSED']);
  assert.deepEqual(rows(10).filter(r => r.includes('SuppressionChanged')), ['NORMAL SuppressionChanged → null', 'SUPPRESSED SuppressionChanged → NORMAL', 'PINNED SuppressionChanged → NORMAL']);
});

test('suppression adds up to the cap and moves the morale state; decay is faster in cover', () => {
  const { state, data } = rifles();
  const a = status.applySuppression(state, 'u1', 45, data);
  assert.equal(a.state.units.u1.fsm.morale, 'SUPPRESSED');
  const b = status.applySuppression(a.state, 'u1', 90, data);
  assert.equal(b.state.units.u1.suppression, 100);
  assert.equal(b.state.units.u1.fsm.morale, 'PINNED');
  assertOwnsOnly('status', state, b.state);
  assert.equal(status.decaySuppression(b.state, 'u1', data).state.units.u1.suppression, 65);
  const cover = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(5, 5) }], { terrain: { '5,5': { object: 'crater' } } });
  const inCrater = status.applySuppression(cover.state, 'u1', 100, cover.data).state;
  assert.equal(status.decaySuppression(inCrater, 'u1', cover.data).state.units.u1.suppression, 50);
});

test('pinned units cannot move; retreat is still allowed; retreat moves ×1.6 toward the rally point and ends the turn', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(11, 9) }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 9) }]);
  const pinned = status.applySuppression(state, 'u1', 90, data).state;
  assert.equal(apply(pinned, { type: 'Move', side: 'blue', unit: 'u1', to: H(10, 9) }, data, null).error, 'pinned');
  const r = apply(pinned, { type: 'Retreat', side: 'blue', unit: 'u1' }, data, null);
  const u = r.state.units.u1;
  assert.equal(u.fsm.morale, 'RETREATING');
  assert.equal(distance(u.pos, H(11, 9)), 6, '4 move points × 1.6 = 6 hexes');
  assert.deepEqual(u.retreatTo, H(0, 0));
  assert.equal(u.fsm.action, 'EXHAUSTED');
  assert.equal(apply(r.state, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, data, null).error, 'retreating');
  const fired = tweak(state, 'u1', { budget: { ...state.units.u1.budget, fired: true } });
  assert.equal(apply(fired, { type: 'Retreat', side: 'blue', unit: 'u1' }, data, null).error, 'already_fired');
});

test('veterancy: XP from damage dealt × victim price, ranks at the CoH3 thresholds; rank modifiers', () => {
  const { state, data } = rifles();
  const g = state.units.u2;
  const full = g.members.reduce((s, m) => s + m.hp, 0);
  assert.equal(status.xpFor(g, full, data), status.unitValue(g, data));
  const r = status.gainXp(state, 'u1', 1000, data);
  assert.equal(r.state.units.u1.rank, 1);
  assert.deepEqual(r.events, [{ type: 'RankGained', unit: 'u1', rank: 1 }]);
  assert.deepEqual(status.unitMods(r.state.units.u1, data), { received_accuracy: 0.9 });
  assert.equal(status.gainXp(state, 'u1', 6000, data).state.units.u1.rank, 3);
});

test('upgrades in unitMods and XP: stat effects join the rank\'s; xp_gain scales combat XP; add_xp by weight class', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'armored_car_ger', pos: { c: 2, r: 2 } }, { team: 'blue', sbps: 'tiger_ak', pos: { c: 4, r: 4 } },
    { team: 'blue', sbps: 'armored_car_8_rad_ak', pos: { c: 6, r: 6 } }]);
  const car = { ...state.units.u1, upgrades: ['spotting_scopes_ger'] };
  assert.deepEqual(status.unitMods(car, data), { sight_add: 1.43 }, '+10 m sight = 1.43 hexes');
  const ranked = status.unitMods({ ...car, rank: 3 }, data), rankOnly = status.unitMods({ ...state.units.u1, rank: 3 }, data);
  assert.equal(ranked.sight_add, (rankOnly.sight_add ?? 0) + 1.43, 'added to the rank\'s');
  const lwv = 'elite_forces_long_war_veterans_squad_upgrade_ak', vets = tweak(state, 'u3', { upgrades: [lwv] });
  assert.equal(status.gainXp(vets, 'u3', 1000, data).state.units.u3.xp, 1250, 'Long War Veterans: +25 % XP gain');
  const light = status.upgradeXp(vets, 'u3', lwv, data), heavy = status.upgradeXp(tweak(state, 'u2', { upgrades: [lwv] }), 'u2', lwv, data);
  assert.equal(light.state.units.u3.xp, 1300, 'a light vehicle: +1300, not scaled');
  assert.equal(heavy.state.units.u2.xp, 3500, 'a heavy tank: +3500');
  assert.equal(status.upgradeXp(state, 'u1', 'spotting_scopes_ger', data).state, state, 'no add_xp: nothing');
  assertOwnsOnly('status', vets, light.state);
});

test('ammo state', () => {
  const { state, data } = rifles();
  const u = state.units.u1;
  assert.equal(status.ammoState(u, data), 'ok');
  assert.equal(status.ammoState({ ...u, ammo: 5 }, data), 'low');
  assert.equal(status.ammoState({ ...u, ammo: 0 }, data), 'out');
});

test('engaged: set by attacking, kept through an own turn end with an attack, cleared without one and by retreat', () => {
  const { state } = rifles();
  const e = status.setEngaged(state, 'u1').state;
  assert.equal(e.units.u1.engaged, true);
  const fired = tweak(e, 'u1', { budget: { ...e.units.u1.budget, fired: true } });
  assert.equal(status.engagedTurnEnd(fired, 'u1').state.units.u1.engaged, true);
  const quiet = status.engagedTurnEnd(e, 'u1').state;
  assert.equal(quiet.units.u1.engaged, false);
  assert.equal(status.startRetreat(e, 'u1').state.units.u1.engaged, false);
  assertOwnsOnly('status', state, quiet);
  assertOwnsOnly('status', state, e);
});

test('resetMorale: a recrewed unit starts with no veterancy, suppression or engagement', () => {
  const { state } = rifles();
  const worn = tweak(state, 'u1', { xp: 500, rank: 2, suppression: 85, engaged: true, fsm: { ...state.units.u1.fsm, morale: 'PINNED' } });
  const r = status.resetMorale(worn, 'u1'), u = r.state.units.u1;
  assert.deepEqual([u.xp, u.rank, u.suppression, u.engaged, u.fsm.morale], [0, 0, 0, false, 'NORMAL']);
  assertOwnsOnly('status', worn, r.state);
});

test('retreating units never counter fire', () => {
  const { state } = rifles();
  const r = status.startRetreat(state, 'u1').state.units.u1;
  assert.equal(status.MORALE.states[r.fsm.morale].denies.Counter, 'retreating');
});

test('full HP per member: entity HP + the rank HP (summed over ranks); fullHp sums the unit', () => {
  const t = testMatch([{ team: 'blue', sbps: 'hmg_mg42_ger', pos: H(5, 5) }]), ranks = [{ hp_add: 10 }, { hp_add: 15 }, {}];
  const data = withVet(t.data, ranks), u = t.state.units.u1, m = u.members[0], base = data.units.ebps[m.ebps].hp;
  assert.equal(status.maxHp(u, m, data), base);
  assert.equal(status.maxHp({ ...u, rank: 2 }, m, data), base + ranks[0].hp_add + ranks[1].hp_add);
  assert.equal(status.fullHp({ ...u, rank: 1 }, data), u.members.reduce((n, x) => n + data.units.ebps[x.ebps].hp + ranks[0].hp_add, 0));
});

test('vetClass reads the balance table: the first class whose match fits kind, role and tags', () => {
  const t = testMatch([]), data = withVet(t.data, [{}, {}, {}]);
  const two = { ...data, balance: { ...data.balance, veterancy: { ...data.balance.veterancy, classes: [
    { id: 'tank', match: [{ kind: ['vehicle'], tags_any: ['medium_armor'] }], tested: [], ranks: [{}, {}, {}] },
    { id: 'mg', match: [{ kind: ['team_weapon'], role: ['suppression'] }], tested: [], ranks: [{}, {}, {}] },
    { id: 'rest', match: [{}], tested: [], ranks: [{}, {}, {}] }] } } };
  assert.deepEqual(['sherman_us', 'hmg_mg42_ger', 'riflemen_us', 'tiger_ak'].map(id => status.vetClass(id, two).id), ['tank', 'mg', 'rest', 'rest']);
});
