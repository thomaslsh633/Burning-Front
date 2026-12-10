// Unit ammo (data/balance/ammo.json, D6 2026-12-10): every armed squad carries enough for its role's longest expected fight,
// the upper end of its TTK range in data/balance/greybox.json, firing every own turn (salvo reloads counted).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameData } from '../helpers/game-data.js';
import { createMatch } from '../../src/logic/state/index.js';
import { firingWeapons, maxAmmo } from '../../src/logic/combat/index.js';
import { armedSquads } from '../../tools/greybox/report.js';

const d = gameData(), criteria = JSON.parse(fs.readFileSync(new URL('../../data/balance/greybox.json', import.meta.url), 'utf8'));
const longest = role => Math.max(0, ...criteria.ranges.filter(r => r.role === role).map(r => r.turns[1]));

test('ammo lasts the role\'s longest expected fight for every armed squad', () => {
  const short = [];
  for (const id of armedSquads(d)) {
    const u = createMatch({ map: { id: 'test32' }, order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
      units: [{ id: 'a', team: 'blue', sbps: id, pos: { c: 1, r: 1 }, stance: 'EMPLACED' }] }, d).units.a;
    const perTurn = Math.max(...firingWeapons(u, d).map(w => (w.weapon.ammo?.per_shot ?? 1)
      * (w.weapon.attack.fire_mode === 'indirect' ? w.weapon.attack.shots_per_turn.mid : 1) / (w.weapon.indirect?.usage_turns ?? 1)));
    const turns = maxAmmo(u, d) / perTurn, need = longest(d.units.sbps[id].role);
    if (turns < need) short.push(`${id} ${turns.toFixed(1)} < ${need}`);
  }
  assert.deepEqual(short, []);
});
