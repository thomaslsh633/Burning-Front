// Who a unit's members are changes only by damage (attack.js) or by a crew change: a crew leaving its gun (abandon) or a
// squad taking it over (recrew), and HP by a veterancy rank. Writes only members.
import { putUnit } from '../state/index.js';
import { ev } from '../events/index.js';
import { maxHp } from '../status/index.js';

/** Replace a unit's members: [{ ebps, hp }]. */
export function setMembers(state, unitId, members) {
  const u = state.units[unitId];
  return { state: putUnit(state, { ...u, members: members.map(m => ({ ebps: m.ebps, hp: m.hp })) }), events: [] };
}

/** A bought upgrade (weapon kit) is fitted: its weapons replace models' main weapons (firingWeapons). */
export function addUpgrade(state, unitId, upgradeId) {
  const u = state.units[unitId];
  return { state: putUnit(state, { ...u, upgrades: [...u.upgrades, upgradeId] }), events: [ev('UpgradeFitted', { unit: unitId, upgrade: upgradeId })] };
}

/** After a rank-up from `fromRank`: each living member gains the rise in its full HP (CoH3 adds the health, not a share). */
export function raiseRankHp(state, unitId, fromRank, data) {
  const u = state.units[unitId];
  if (!u || u.rank <= fromRank) return { state, events: [] };
  const was = { ...u, rank: fromRank };
  const members = u.members.map(m => (m.hp > 0 ? { ...m, hp: m.hp + maxHp(u, m, data) - maxHp(was, m, data) } : m));
  return setMembers(state, unitId, members);
}
