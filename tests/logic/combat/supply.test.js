import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as combat from '../../../src/logic/combat/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });
const blue = (sbps, pos) => ({ team: 'blue', sbps, pos });

test('resupply: a supply truck refills an adjacent squad to full and a vehicle by 4; one supply each; restock at the HQ', () => {
  const map = { structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['1,1'] }] };
  const { state: s0, data } = testMatch([blue('truck_4x4_us', H(4, 4)), blue('riflemen_us', H(5, 4)), blue('sherman_us', H(4, 5)), blue('riflemen_us', H(8, 8)),
    blue('ambulance_us', H(3, 4))], map);
  assert.deepEqual([combat.isSupplier(s0.units.u1, data), combat.isSupplier(s0.units.u5, data)], [true, false], 'an ambulance (healer) is not');
  let s = tweak(tweak(tweak(s0, 'u2', { ammo: 3 }), 'u3', { ammo: 2 }), 'u4', { ammo: 1 });
  assert.equal(combat.validateResupply(s, { unit: 'u1', target: 'u4' }, data), 'too_far');
  assert.equal(combat.validateResupply(s0, { unit: 'u1', target: 'u2' }, data), 'full_ammo');
  s = apply(s, { type: 'Resupply', side: 'blue', unit: 'u1', target: 'u2' }, data, createRng(1)).state;
  s = apply(s, { type: 'Resupply', side: 'blue', unit: 'u1', target: 'u3' }, data, createRng(1)).state;
  assert.deepEqual([s.units.u2.ammo, s.units.u3.ammo, combat.suppliesOf(s.units.u1, data)], [combat.maxAmmo(s.units.u2, data), 6, 18]);
  assert.equal(s.units.u1.budget.action, 1, 'no action spent');
  assertOwnsOnly('combat', s0, combat.resupply(tweak(s0, 'u2', { ammo: 3 }), { unit: 'u1', target: 'u2' }, data).state);
  const near = tweak(s, 'u1', { pos: H(2, 1) });
  assert.equal(combat.suppliesOf(combat.restockAtHq(near, 'u1', data).state.units.u1, data), 20);
  assert.equal(combat.suppliesOf(combat.restockAtHq(s, 'u1', data).state.units.u1, data), 18, 'not next to the HQ');
});
