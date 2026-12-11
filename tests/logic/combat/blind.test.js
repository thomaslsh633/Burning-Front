import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as combat from '../../../src/logic/combat/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });
const hp = u => u.members.reduce((n, m) => n + m.hp, 0);
// crew sight 6: the grenadiers at (9,5) are out of sight, inside the mortar's range
const setup = () => testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(1, 5), stance: 'EMPLACED' }, { team: 'red', sbps: 'grenadier_ger', pos: H(9, 5) },
  { team: 'blue', sbps: 'riflemen_us', pos: H(1, 7) }]);

test('blind fire: indirect weapons only, only at hexes the side does not see', () => {
  const { state, data } = setup();
  assert.equal(combat.canAttack(state, data, 'u1', 'u2'), 'target_not_seen');
  assert.equal(combat.canAttackHex(state, data, 'u1', H(9, 5)), null);
  assert.equal(combat.canAttackHex(state, data, 'u1', H(4, 5)), 'hex_seen', 'a seen hex: attack what is there');
  assert.equal(combat.canAttackHex(state, data, 'u1', H(40, 5)), 'bad_hex');
  assert.equal(combat.canAttackHex(state, data, 'u3', H(9, 5)), 'cannot_fire_blind', 'rifles need sight');
  const keys = combat.blindTargets(state, data, 'u1');
  assert.ok(keys.includes('9,5') && !keys.includes('4,5'));
  assert.deepEqual(combat.blindTargets(state, data, 'u3'), []);
});

test('AttackHex: spends ammo and the action, draws no counter fire; the shells hit whatever stands there', () => {
  const { state, data } = setup(), cmd = { type: 'AttackHex', side: 'blue', unit: 'u1', hex: H(9, 5) };
  let hurt = 0;
  for (let seed = 0; seed < 40; seed++) {
    const r = apply(state, cmd, data, createRng(seed));
    assert.equal(r.error, undefined);
    if (hp(r.state.units.u2) < hp(state.units.u2)) hurt++;
    assert.ok(r.state.units.u1.ammo < state.units.u1.ammo && r.state.units.u1.budget.action === 0);
    assert.ok(!r.events.some(e => e.type === 'CounterFired'));
    assert.ok(r.events.some(e => e.type === 'Fired' && e.target === null && e.hex.c === 9));
  }
  assert.ok(hurt > 0, 'some shells find the squad');
  assert.ok(apply(apply(state, cmd, data, createRng(1)).state, cmd, data, createRng(1)).error, 'one attack per turn');
});

test('blind fire is less accurate and spreads one hex wider than the same fire at a seen hex', () => {
  const { state, data } = setup(), weapons = combat.blindWeapons(state.units.u1, data);
  let aimed = 0, blind = 0;
  for (let seed = 0; seed < 200; seed++) {
    aimed += hp(state.units.u2) - hp(combat.resolveAttack(state, data, 'u1', null, createRng(seed), { weapons, hex: H(9, 5), own: true }).state.units.u2);
    blind += hp(state.units.u2) - hp(combat.resolveAttack(state, data, 'u1', null, createRng(seed), { weapons, hex: H(9, 5), own: true, blind: true }).state.units.u2);
  }
  assert.ok(blind < aimed * 0.7, `blind ${blind} vs aimed ${aimed}`);
  const r = combat.resolveAttack(state, data, 'u1', null, createRng(3), { weapons, hex: H(9, 5), own: true, blind: true });
  assert.ok(r.state.units.u1.ammo < state.units.u1.ammo, 'own fire spends ammo');
  assertOwnsOnly('combat', state, r.state);
});
