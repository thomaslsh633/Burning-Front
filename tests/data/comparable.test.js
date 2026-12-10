// D6 balance by unit stats: units of one class, price and tier keep comparable stats across factions
// (docs/balance-log.md says why each override exists).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameData } from '../helpers/game-data.js';
import { unitValue, vetClass } from '../../src/logic/status/index.js';

const d = gameData();
const json = f => JSON.parse(fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'));
const { classes } = json('data/balance/greybox.json'), power = json('data/generated/power.json').squads;
// what decides a mortar team's fight: price, crew, gun, barrage, veterancy class, weapon abilities
function mortarStats(id) {
  const s = d.units.sbps[id], strip = o => { const { coh3_ref, id: _, ...rest } = o; return rest; };
  const weaponAbilities = s.abilities.map(a => d.units.ability[a]).filter(a => a?.weapon).map(a => ({ ...strip(a), weapon: strip(d.units.weapon[a.weapon]) }));
  return {
    price: s.price.cost, pop: s.pop, build_turns: s.build_turns, ammo: s.supply.ammo,
    crew: s.members.map(m => ({ count: m.count, hp: d.units.ebps[m.entity].hp, target_size: d.units.ebps[m.entity].target_size })),
    gun: strip(d.units.weapon[s.team_weapon.weapon]),
    abilities: weaponAbilities, veterancy: vetClass(id, d).id,
  };
}

test('81 mm mortar teams (240 MP, T1) have the same price, crew, gun, barrage and veterancy in every faction', () => {
  const [us, ...others] = ['mortar_81mm_us', 'mortar_81mm_ger', 'mortar_81mm_africa_uk'].map(mortarStats);
  for (const o of others) assert.deepEqual(o, us);
});

test('heavy MGs (240 MP) have the same price, crew and veterancy class in every faction', () => {
  const sameOf = id => { const s = d.units.sbps[id]; return { price: s.price.cost, crew: s.members.map(m => [m.count, d.units.ebps[m.entity].hp]), veterancy: vetClass(id, d).id }; };
  const [first, ...others] = classes.groups.heavy_machine_gun.squads.map(sameOf);
  for (const o of others) assert.deepEqual(o, first);
});

test('every class group: power per cost (√(fire × life) ÷ cost, the AI production score) within the tolerance of the group mean', () => {
  for (const [name, g] of Object.entries(classes.groups)) {
    const one = (id, k) => Math.sqrt(power[id].fire[k] * power[id].life[k]) / unitValue({ sbps: id }, d);
    const score = id => (g.against === 'both' ? Math.sqrt(one(id, 'infantry') * one(id, 'armour')) : one(id, g.against));
    const mean = g.squads.reduce((a, id) => a + score(id), 0) / g.squads.length;
    for (const id of g.squads) assert.ok(Math.abs(score(id) / mean - 1) <= classes.tolerance, `${name}: ${id} ${(100 * (score(id) / mean - 1)).toFixed(1)} % from the mean`);
  }
});

test('every kit group: the squad with its kit, priced squad + kit, within the tolerance of the group mean (data/generated/kit-power.json)', () => {
  const kitPower = json('data/generated/kit-power.json').groups;
  for (const [name, g] of Object.entries(classes.kits)) {
    const m = kitPower[name];
    assert.deepEqual(m?.kits, g.kits, `${name}: measured with other kits (rerun tools/greybox/kits.js)`);
    const score = ([id, up]) => { const p = m.power[`${id}:${up}`], cost = unitValue({ sbps: id }, d) + Object.values(d.units.upgrade[up].cost).reduce((a, b) => a + b, 0);
      assert.ok(d.units.sbps[id].upgrades.list.includes(up), `${id} cannot take ${up}`);
      return Math.sqrt(p.fire[g.against] * p.life[g.against]) / cost; };
    const scores = Object.entries(g.kits).map(score), mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    Object.keys(g.kits).forEach((id, i) => assert.ok(Math.abs(scores[i] / mean - 1) <= classes.tolerance, `${name}: ${id} ${(100 * (scores[i] / mean - 1)).toFixed(1)} % from the mean`));
  }
});
