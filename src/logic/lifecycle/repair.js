// Repair (SPEC §7, legacy v140 / v158; 2026-12-11): a unit with a CoH3 repair ability (data/balance/economy.json repair:
// engineers, pioneers, sappers, recovery vehicles) fixes an own vehicle within range as its action, free, also while engaged:
// one critical first, else a share of the vehicle's HP. The route sequences the owners: the critical here, the members'
// HP (combat.setMembers), the repair mark (status), the action (turn).
import { distance } from '../hex/index.js';
import { putUnit } from '../state/index.js';
import { maxHp } from '../status/index.js';

const onMap = u => u.fsm.life === 'ACTIVE' && u.fsm.location === 'ON_MAP';

/** Does the unit's CoH3 ability list hold a repair ability? */
export const canRepair = (u, data) => {
  const re = new RegExp(data.balance.economy.repair.repairer_abilities);
  return (data.units.sbps[u.sbps]?.abilities || []).some(a => re.test(a));
};

/** Repair: { unit, target }. A repairer on the map; an own active vehicle on the map, damaged or with a critical, within range_hex. → reason or null */
export function validateRepair(state, cmd, data) {
  const u = state.units[cmd.unit], t = state.units[cmd.target];
  if (!canRepair(u, data) || !onMap(u)) return 'cannot_repair';
  if (!t || t.id === u.id || t.team !== u.team || t.kind !== 'vehicle' || !onMap(t)) return 'bad_target';
  if (!t.criticals.length && t.members.every(m => m.hp <= 0 || m.hp >= maxHp(t, m, data))) return 'not_damaged';
  return distance(u.pos, t.pos) <= data.balance.economy.repair.range_hex ? null : 'too_far';
}

/** The first critical the target suffered is fixed. → { state, events } */
export function fixCritical(state, targetId) {
  const t = state.units[targetId];
  return { state: putUnit(state, { ...t, criticals: t.criticals.slice(1) }), events: [] };
}

/** The target's members after an HP repair: each living one gains share_of_max_hp (by the repairer's kind) of its full HP, up to full. */
export function repairedMembers(state, cmd, data) {
  const t = state.units[cmd.target], share = data.balance.economy.repair.share_of_max_hp[state.units[cmd.unit].kind] ?? 0;
  return t.members.map(m => (m.hp <= 0 ? m : { ...m, hp: Math.min(maxHp(t, m, data), Math.round(m.hp + share * maxHp(t, m, data))) }));
}
