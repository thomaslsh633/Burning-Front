import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selfplayMatch, squadStats, markdown, balancedOnly } from '../../tools/greybox/selfplay.js';
import { gameData } from '../helpers/game-data.js';

test('AI against AI: a short skirmish runs clean; squad stats weigh each squad by its share of the spending', () => {
  const data = gameData();
  const r = selfplayMatch(data, { blue: 'american', red: 'german', map: 'greybox', seed: 1, maxTurns: 3 });
  assert.equal(r.error, null);
  assert.deepEqual(r.invariants, []);
  assert.ok(Object.keys(r.fielded.blue).length && Object.keys(r.fielded.red).length);
  const fake = [{ winner: 'blue', fielded: { blue: { riflemen_us: 1 }, red: { grenadier_ger: 1 } }, damage: { riflemen_us: 300 } },
    { winner: null, fielded: { blue: { riflemen_us: 1 }, red: { grenadier_ger: 1 } }, damage: {} }];
  const s = squadStats(fake, data);
  assert.deepEqual([s.riflemen_us.matches, s.riflemen_us.winRate, s.grenadier_ger.winRate], [2, 0.75, 0.25], 'a draw counts half');
  assert.ok(s.riflemen_us.damagePer100 > 0);
  assert.match(markdown([r], [], data, ''), /# AI against AI/);
});

test('balance runs take balanced maps only: a historical map is refused by name', () => {
  const data = gameData();
  balancedOnly(data, ['greybox', 'test32', 'skirmish']);
  assert.throws(() => balancedOnly(data, ['greybox', 'faymonville']), /faymonville \(historical\)/);
});
