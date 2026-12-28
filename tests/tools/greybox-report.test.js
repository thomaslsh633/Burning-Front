import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duel, ttkTable, markdown, powerTable, armedSquads, reachOf, approachTurns } from '../../tools/greybox/report.js';
import { measurablePairs } from '../../tools/greybox/upgrades.js';
import { gameData } from '../helpers/game-data.js';

const data = gameData();

test('duel: a Sherman kills a rifle squad; a 57 mm AT gun cannot; an MG pins before it kills', () => {
  const tank = duel(data, 'sherman_us', 'riflemen_us', { seeds: 10, maxTurns: 20 });
  assert.ok(tank.turns.every(t => t != null && t <= 20));
  const at = duel(data, 'at_gun_57mm_us', 'riflemen_us', { seeds: 10, maxTurns: 10 });
  assert.ok(at.turns.every(t => t == null));
  const mg = duel(data, 'hmg_mg42_ger', 'riflemen_us', { seeds: 10, maxTurns: 20 });
  assert.ok(mg.pins.every((p, i) => p != null && (mg.turns[i] == null || p <= mg.turns[i])));
});

test('table: rows per attacker and target; a role outside its range is flagged', () => {
  const criteria = { targets: ['riflemen_us', 'sherman_us'], max_turns: 10, ranges: [{ role: 'anti_tank', target_kind: 'vehicle', turns: [1, 1] }] };
  const t = ttkTable(data, criteria, { seeds: 5, attackers: ['at_gun_57mm_us', 'riflemen_us'] });
  assert.deepEqual(t.rows.map(r => r.id), ['at_gun_57mm_us', 'riflemen_us']);
  assert.match(t.rows[0].flags[0], /anti_tank vs vehicle: best TTK \d+ outside 1–1/);
  assert.deepEqual(t.rows[1].flags, []);
  assert.match(markdown(t, criteria, 5), /\| `at_gun_57mm_us` \| american \| anti_tank \|/);
});

test('power: a 57 mm AT gun outguns riflemen against armour, riflemen it against infantry; a Sherman outlasts both vs infantry', () => {
  const criteria = { targets: ['riflemen_us', 'grenadier_ger', 'sherman_us'], max_turns: 10, ranges: [] };
  const p = powerTable(data, ttkTable(data, criteria, { seeds: 5, attackers: ['at_gun_57mm_us', 'riflemen_us', 'sherman_us'] }), { seeds: 5, maxTurns: 10 });
  assert.ok(p.at_gun_57mm_us.fire.armour > p.riflemen_us.fire.armour);
  assert.ok(p.riflemen_us.fire.infantry > p.at_gun_57mm_us.fire.infantry);
  assert.ok(p.sherman_us.life.infantry > p.riflemen_us.life.infantry);
});

test('reach: the outranged side walks the gap first; a structure never closes', () => {
  assert.deepEqual(reachOf(data, 'mortar_81mm_us'), { range: 10, move: 4 });
  assert.equal(approachTurns(reachOf(data, 'riflemen_us'), reachOf(data, 'mortar_81mm_us')), 1, 'rifles 6 → mortar 10: one turn of 4 hexes');
  assert.equal(approachTurns(reachOf(data, 'mortar_81mm_us'), reachOf(data, 'riflemen_us')), 0);
  assert.equal(approachTurns({ range: 6, move: 0 }, { range: 10, move: 4 }), Infinity);
});

test('data/generated/power.json covers every armed squad (rerun tools/greybox/report.js after adding units)', () => {
  assert.deepEqual(armedSquads(data).filter(id => !data.power[id]), []);
});

test('data/generated/upgrade-power.json covers every upgrade a duel shows (rerun tools/greybox/upgrades.js after adding upgrades)', () => {
  const pairs = measurablePairs(data);
  assert.ok(pairs.some(p => p.upgrade === 'hmg_sherman_us') && !pairs.some(p => p.upgrade === 'spotting_scopes_ger'), 'a mounted gun counts; sight does not');
  assert.deepEqual(pairs.filter(p => !data.upgradePower[p.sbps]?.upgrades[p.upgrade]).map(p => `${p.sbps}:${p.upgrade}`), []);
});

test('duel: an upgrade is fitted as bought, so the HP it adds counts (Greyhound side skirts outlast the bare car)', () => {
  const kill = ups => duel(data, 'at_gun_50mm_pak_38_ak', 'greyhound_us', { seeds: 20, maxTurns: 20, upgrades: { t: ups } }).turns.reduce((a, t) => a + (t ?? 20), 0);
  assert.ok(kill(['greyhound_side_skirt_us']) > kill([]));
});
