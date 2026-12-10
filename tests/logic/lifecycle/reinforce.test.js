import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as lifecycle from '../../../src/logic/lifecycle/index.js';
import { testMatch, tweak } from '../../helpers/match.js';

test('a reinforced man comes back at the squad\'s full HP, veterancy HP included; a converted unit keeps its HP share', () => {
  let { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: { c: 2, r: 5 } }]);
  const u = state.units.u1, add = data.units.veterancy[data.units.sbps.riflemen_us.veterancy.set].ranks.reduce((a, r) => a + (r.hp_add ?? 0), 0);
  assert.ok(add > 0);
  state = tweak(state, 'u1', { rank: 3, members: u.members.map((m, i) => (i === 1 ? { ...m, hp: 0 } : m)) });
  const men = lifecycle.reinforcedMembers(state, 'u1', data);
  assert.equal(men[1].hp, data.units.ebps[men[1].ebps].hp + add);
  const full = tweak(state, 'u1', { members: u.members.map(m => ({ ...m, hp: data.units.ebps[m.ebps].hp + add })) });
  const conv = lifecycle.convertedMembers(full, 'u1', 'riflemen_us', data);
  assert.deepEqual(conv.map(m => m.hp), u.members.map(m => data.units.ebps[m.ebps].hp + add), 'a full veteran stays full');
});
