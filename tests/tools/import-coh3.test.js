// D1-5: conversion of real CoH3 records (data/source/coh3) into the data forms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importFaction } from '../../tools/import-coh3/import.js';
import { hexHitChance, scatterAccuracy, directShare, effectInGameUnits } from '../../tools/import-coh3/convert.js';

const { files, report } = importFaction('american', ['riflemen_us', 'sherman_us', 'at_gun_57mm_us', 'mortar_81mm_us', 'hmg_30cal_us', 'halftrack_75mm_us']);
const find = (k, id) => Object.values(files[k]).map(c => c[id]).find(Boolean);

test('infantry moves 4 hexes (3.6 m/s), a Sherman 6 (5.5 m/s); sight = metres / 7 + 1', () => {
  assert.equal(find('ebps', 'rifleman_us').move.hex, 4);
  assert.equal(find('ebps', 'sherman_us').move.hex, 6);
  assert.equal(find('ebps', 'rifleman_us').sight.hex, 6);
});

test('role comes from the main weapon; engineers only by engineer tag', () => {
  assert.equal(find('sbps', 'riflemen_us').role, 'anti_infantry');
  assert.equal(find('sbps', 'hmg_30cal_us').role, 'suppression');
  assert.equal(find('sbps', 'mortar_81mm_us').role, 'indirect');
});

test('one weapon per hardpoint: upgrade alternatives are not extra guns', () => {
  const ws = find('ebps', 'sherman_us').weapons.map(w => w.weapon);
  assert.ok(ws.includes('75mm_sherman_us'));
  assert.ok(!ws.includes('76mm_sherman_us'));
});

test('roster.armed_slot: the Hardpoint comes armed with the quad 20 mm from the second slot of its hardpoint', () => {
  const { files: ak } = importFaction('afrika_korps', ['point_fortification_20mm_aa_ak']);
  const e = Object.values(ak.ebps).map(c => c.point_fortification_cache_20mm_aa_ak).find(Boolean);
  assert.deepEqual(e.weapons.map(w => w.weapon), ['20mm_flakvierling_fortification_ak']);
});

test('airburst: a shell CoH3 detonates in mid-air is marked (it digs no crater); a ground burst is not', () => {
  const { files } = importFaction('british', ['howitzer_bl_5_5_africa_uk']);
  const w = Object.assign({}, ...Object.values(files.weapon));
  assert.equal(w.bl_5_5_airburst_howitzer_uk.airburst, true);
  assert.equal(w.bl_5_5_howitzer_uk.airburst, undefined);
});

test('indirect accuracy = chance to land on the hex from the scatter ellipse', () => {
  const m = find('weapon', '81mm_mortar_us').attack.accuracy;
  assert.ok(m.near > 0 && m.near <= 1 && m.far <= m.near);
  assert.equal(hexHitChance({ angle_scatter: 0, distance_scatter_ratio: 0, distance_scatter_max: 0 }, 50, 7), 1);
  assert.ok(hexHitChance({ angle_scatter: 10, distance_scatter_ratio: 0.1, distance_scatter_max: 10 }, 80, 7) < 0.5);
});

test('one accuracy rule for scatter weapons: a CoH3 hit, or a miss that still lands on the hex', () => {
  const sc = { angle_scatter: 10, distance_scatter_ratio: 0.1, distance_scatter_max: 10 }, land = hexHitChance(sc, 80, 7);
  assert.equal(scatterAccuracy(0, sc, 80, 7), land, 'accuracy 0: the chance to land on the hex');
  assert.equal(scatterAccuracy(0.05, sc, 80, 7), Math.round((0.05 + 0.95 * land) * 100) / 100);
  assert.equal(scatterAccuracy(1, sc, 80, 7), 1);
  const gun = find('weapon', '75mm_howitzer_halftrack_us').attack.accuracy, mortar = find('weapon', '81mm_mortar_us').attack.accuracy;
  assert.ok(gun.far > 0.6 && mortar.far > 0.2, 'the 75 mm halftrack (CoH3 accuracy 0.3 far) and the mortar (0) both hit by scatter');
});

test('direct share: of the shells that land on the hex, the CoH3 hits; mortars (accuracy 0) land all by scatter', () => {
  const sc = { angle_scatter: 10, distance_scatter_ratio: 0.1, distance_scatter_max: 10 };
  assert.equal(directShare(0, sc, 80, 7), 0);
  assert.equal(directShare(1, sc, 80, 7), 1);
  assert.ok(directShare(0.3, sc, 80, 7) > 0.3 && directShare(0.3, sc, 80, 7) < 1);
  assert.deepEqual(find('weapon', '81mm_mortar_us').attack.direct_share, { near: 0, mid: 0, far: 0 });
  assert.equal(find('weapon', 'garand_rifleman_us').attack.direct_share, undefined, 'aimed weapons: no share');
});

test('team weapons find their veterancy in the common file; upgrades keep only required player upgrades', () => {
  assert.equal(report.filter(r => r.kind === 'veterancy' && r.notes.some(n => n.includes('not found'))).length, 0);
  assert.deepEqual(find('upgrade', 'bar_rifleman_squad_us').requires?.upgrades, ['bar_riflemen_global_us']);
});

test('veterancy attack speed is a multiplier: CoH3 *_MULT_ADD -0.1 becomes ×0.9 (rank 3 mortar fires faster, never 20×)', () => {
  const ranks = files.veterancy.mortar_81mm_us.ranks;
  assert.equal(ranks[0].attack_speed, 0.9);
  for (const r of ranks) if ('attack_speed' in r) assert.ok(r.attack_speed > 0 && r.attack_speed <= 1);
});

test('veterancy: additive CoH3 modifiers get their own _add keys; range additions are metres stored as hexes', () => {
  const r3 = files.veterancy.halftrack_75mm_us.ranks[2];
  assert.equal(r3.weapon_range_add, Math.round((5 / 7) * 100) / 100);   // CoH3 WEAPON_RANGE_MODIFIER +5 m, 7 m per hex
  assert.equal(r3.weapon_range, undefined, 'the multiplier key holds only multipliers');
});

test('carried team weapon: crew members only, the crew carries the weapon; its own entity is what the crew leaves', () => {
  const hmg = find('sbps', 'hmg_30cal_us');
  assert.deepEqual(hmg.members, [{ entity: 'crew_hmg_us', count: 4 }]);
  assert.deepEqual(hmg.team_weapon, { weapon: '30cal_hmg_us', crew_entity: 'crew_hmg_us', carried_entity: 'w_30cal_hmg_us' });
  assert.ok(find('weapon', '30cal_hmg_us'), 'the carried weapon is imported');
  const left = find('ebps', 'w_30cal_hmg_us');   // CoH3: 180 HP, armour 60, recrewed by one man; it does not move, see or fire
  assert.deepEqual([left.hp, left.armor.front, left.recrew.min_crew, left.recrew.by_faction.german], [180, 60, 1, 'hmg_30cal_us']);
  assert.ok(!left.move && !left.sight && !left.weapons);
  // towed gun: the gun is an entity with its own HP
  assert.deepEqual(find('sbps', 'at_gun_57mm_us').team_weapon, { weapon_entity: 'tw_at_gun_57mm_us', crew_entity: 'crew_at_gun_57mm_us' });
});

test('squad upgrades: imported ones in list, the rest pending', () => {
  const riflemen = find('sbps', 'riflemen_us'), hmg = find('sbps', 'hmg_30cal_us');
  assert.ok(riflemen.upgrades.list.includes('bar_rifleman_squad_us'));
  for (const u of riflemen.upgrades.list) assert.ok(find('upgrade', u), `${u} is imported`);
  assert.ok(!hmg.upgrades.list.includes('50cal_hmg_us'));
  assert.ok(!(hmg.upgrades.pending || []).includes('50cal_hmg_us'), 'M1919 → M2HB is a conversion (conversions.json coh3_upgrade)');
  // effects written by hand (data/rules/upgrades.json) are imported; an upgrade with no published number stays pending
  const ger = importFaction('german', ['armored_car_ger']).files, findGer = (k, id) => Object.values(ger[k]).map(c => c[id]).find(Boolean);
  const car = findGer('sbps', 'armored_car_ger');
  assert.ok(car.upgrades.list.includes('20mm_panzerbuchse_armored_car_ger'));
  assert.ok(car.upgrades.pending.includes('radio_armored_car_ger'));
  assert.ok(findGer('weapon', '20mm_panzerbuchse_armored_car_ger'), 'the swapped-in weapon is imported');
  assert.deepEqual(findGer('upgrade', '20mm_panzerbuchse_armored_car_ger').effects, [{ type: 'replace_weapon', from: 'mg34_armored_car_ger', to: '20mm_panzerbuchse_armored_car_ger' }]);
});

test('hand-written upgrade effects in game units: sight metres → hexes, heal per second → HP per turn', () => {
  const scale = { metres_per_hex: 7, seconds_per_turn: 10 };
  assert.deepEqual(effectInGameUnits({ type: 'stat', stat: 'sight', add: 10 }, scale), { type: 'stat', stat: 'sight', add: 1.43 });
  assert.deepEqual(effectInGameUnits({ type: 'stat', stat: 'hp', add: 80 }, scale), { type: 'stat', stat: 'hp', add: 80 });
  assert.deepEqual(effectInGameUnits({ type: 'heal', per_second: 3.2, stationary: true }, scale), { type: 'heal', stationary: true, hp: 32 });
});
