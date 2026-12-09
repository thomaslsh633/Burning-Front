// D6 balance by unit stats: units of one class, price and tier keep comparable stats across factions
// (docs/balance-log.md says why each override exists).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../helpers/game-data.js';

const d = gameData();
// what decides a mortar team's fight: price, crew, gun, barrage, veterancy ranks, weapon abilities
function mortarStats(id) {
  const s = d.units.sbps[id], strip = o => { const { coh3_ref, id: _, ...rest } = o; return rest; };
  const weaponAbilities = s.abilities.map(a => d.units.ability[a]).filter(a => a?.weapon).map(a => ({ ...strip(a), weapon: strip(d.units.weapon[a.weapon]) }));
  return {
    price: s.price.cost, pop: s.pop, build_turns: s.build_turns, ammo: s.supply.ammo,
    crew: s.members.map(m => ({ count: m.count, hp: d.units.ebps[m.entity].hp, target_size: d.units.ebps[m.entity].target_size })),
    gun: strip(d.units.weapon[s.team_weapon.weapon]),
    abilities: weaponAbilities, ranks: d.units.veterancy[s.veterancy.set].ranks,
  };
}

test('81 mm mortar teams (240 MP, T1) have the same price, crew, gun, barrage and veterancy in every faction', () => {
  const [us, ...others] = ['mortar_81mm_us', 'mortar_81mm_ger', 'mortar_81mm_africa_uk'].map(mortarStats);
  for (const o of others) assert.deepEqual(o, us);
});
