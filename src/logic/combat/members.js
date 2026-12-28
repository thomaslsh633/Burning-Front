// Who a unit's members are changes only by damage (attack.js) or by a crew change: a crew leaving its gun (abandon) or a
// squad taking it over (recrew), and HP by a veterancy rank or an upgrade (and men an upgrade adds). Writes only members and upgrades.
import { putUnit } from '../state/index.js';
import { ev } from '../events/index.js';
import { maxHp } from '../status/index.js';

/** Replace a unit's members: [{ ebps, hp }]. */
export function setMembers(state, unitId, members) {
  const u = state.units[unitId];
  return { state: putUnit(state, { ...u, members: members.map(m => ({ ebps: m.ebps, hp: m.hp })) }), events: [] };
}

/** Members after a mine blast (data/balance/fortify.json blast): a squad's blast.members weakest living men take blast.damage
 *  each; a vehicle's hull (its first living member) takes it once. CoH3 mine penetration 1000: armour never stops it. */
export function mineMembers(unit, blast) {
  const living = unit.members.map((m, i) => i).filter(i => unit.members[i].hp > 0).sort((a, b) => unit.members[a].hp - unit.members[b].hp);
  const hit = unit.kind === 'vehicle' ? living.slice(0, 1) : living.slice(0, blast.members);
  return unit.members.map((m, i) => (hit.includes(i) ? { ...m, hp: Math.max(0, m.hp - blast.damage) } : m));
}

/** A bought upgrade is fitted (its weapons: firingWeapons; its stats: status unitMods). HP it adds raises each living man's HP
 * by the same, as a rank-up does; men it adds (add_members, e.g. the Commando bolster) join at full HP. */
export function addUpgrade(state, unitId, upgradeId, data) {
  const u = state.units[unitId], fitted = { ...u, upgrades: [...u.upgrades, upgradeId] };
  const join = (data.units.upgrade[upgradeId]?.effects || []).filter(e => e.type === 'add_members').reduce((n, e) => n + e.num, 0);
  const ebps = data.units.sbps[u.sbps].members[0]?.entity;
  const members = [...u.members.map(m => (m.hp > 0 ? { ...m, hp: m.hp + maxHp(fitted, m, data) - maxHp(u, m, data) } : m)),
    ...Array.from({ length: join }, () => ({ ebps, hp: maxHp(fitted, { ebps }, data) }))];
  return { state: putUnit(state, { ...fitted, members }), events: [ev('UpgradeFitted', { unit: unitId, upgrade: upgradeId })] };
}

/** After a rank-up from `fromRank`: each living member gains the rise in its full HP (CoH3 adds the health, not a share). */
export function raiseRankHp(state, unitId, fromRank, data) {
  const u = state.units[unitId];
  if (!u || u.rank <= fromRank) return { state, events: [] };
  const was = { ...u, rank: fromRank };
  const members = u.members.map(m => (m.hp > 0 ? { ...m, hp: m.hp + maxHp(u, m, data) - maxHp(was, m, data) } : m));
  return setMembers(state, unitId, members);
}
