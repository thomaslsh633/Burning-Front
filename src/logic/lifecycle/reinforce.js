// Reinforcing (2026-12-03, user; CoH3): a squad near its own HQ buys back lost men, one per order, at the CoH3 price.
// The route sequences the owners: pay (economy), the restored member (combat.setMembers), the action (turn).
import { distance, fromKey } from '../hex/index.js';
import { mapOf, isCollapsed } from '../terrain/index.js';
import { canAfford, priceOf } from '../economy/index.js';
import { maxHp } from '../status/index.js';

const gunOf = (u, data) => data.units.sbps[u.sbps]?.team_weapon?.weapon_entity ?? null;

/** Index of the first lost man (not a team weapon's gun), or -1. */
const lostMan = (u, data) => u.members.findIndex(m => m.hp <= 0 && m.ebps !== gunOf(u, data));

/** One man's price: the squad's price ÷ its full size × its CoH3 reinforce cost_ratio, per resource, rounded. */
export function reinforceCost(u, data) {
  const sq = data.units.sbps[u.sbps], men = sq.members.reduce((n, m) => n + m.count, 0), ratio = sq.reinforce?.cost_ratio ?? 1;
  return Object.fromEntries(Object.entries(priceOf(u.sbps, data)).map(([r, v]) => [r, Math.round((v / men) * ratio)]).filter(([, v]) => v > 0));
}

/**
 * Reinforce: { unit }. A squad or team weapon with a CoH3 reinforce block and a lost man, not in combat (v158), within
 * data/balance/economy.json reinforce.range_hex of its side's standing HQ, the price in hand. → reason or null
 */
export function validateReinforce(state, cmd, data) {
  const u = state.units[cmd.unit];
  if (!u || !data.units.sbps[u.sbps]?.reinforce || !['squad', 'team_weapon'].includes(u.kind)) return 'cannot_reinforce';
  if (lostMan(u, data) < 0) return 'full_strength';
  if (u.engaged) return 'engaged';
  const range = data.balance.economy.reinforce.range_hex;
  const near = Object.entries(mapOf(state, data).structures).some(([id, s]) => s.kind === 'hq' && s.team === u.team && !isCollapsed(state, id)
    && s.hexes.some(k => distance(fromKey(k), u.pos) <= range));
  if (!near) return 'too_far';
  return canAfford(state, u.team, reinforceCost(u, data)) ? null : 'cannot_afford';
}

/** The members after one lost man is back at full HP (with the squad's veterancy HP). */
export function reinforcedMembers(state, unitId, data) {
  const u = state.units[unitId], i = lostMan(u, data);
  return u.members.map((m, j) => (j === i ? { ...m, hp: maxHp(u, m, data) } : m));
}
