// The greybox gate (dev plan G): every unit can fire. A vehicle or team weapon fires a weapon or an ability that fires one;
// only logistics units (trucks, ambulances, recovery vehicles, tows) are unarmed by design.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../helpers/game-data.js';

test('every vehicle and team weapon outside the logistics role can fire', () => {
  const d = gameData(), weaponAbility = id => d.units.ability[id]?.weapon;
  const silent = Object.entries(d.units.sbps).filter(([, s]) => ['vehicle', 'team_weapon'].includes(s.kind) && s.role !== 'logistics')
    .filter(([, s]) => !s.members.some(m => d.units.ebps[m.entity]?.weapons?.length) && !(s.abilities || []).some(weaponAbility))
    .map(([id]) => id);
  assert.deepEqual(silent, []);
});

test('every structure fires, except logistics ones and garrison holds (their occupants fire); gun pits that hold a garrison still fire', () => {
  const d = gameData(), weaponAbility = id => d.units.ability[id]?.weapon;
  const exempt = s => s.role === 'logistics' || (s.role !== 'indirect' && s.members.some(m => d.units.ebps[m.entity]?.hold));
  const silent = Object.entries(d.units.sbps).filter(([, s]) => s.kind === 'structure' && !exempt(s))
    .filter(([, s]) => !s.members.some(m => d.units.ebps[m.entity]?.weapons?.length) && !(s.abilities || []).some(weaponAbility))
    .map(([id]) => id);
  assert.deepEqual(silent, []);
});
