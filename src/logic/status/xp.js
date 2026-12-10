// Veterancy (CoH3 ranks, data/units veterancy sets): XP = share of the victim's HP destroyed × its price, then ranks at
// the CoH3 thresholds. Owns xp and rank. Rank effects come from the squad's class (data/balance/veterancy.json) and are read by
// combat, skills, movement, vision, capture, build and maxHp (HP per model).
import { putUnit } from '../state/index.js';
import { ev } from '../events/index.js';

/** Price used as XP value: manpower + munitions + fuel of the squad. */
export const unitValue = (unit, data) => Object.values(data.units.sbps[unit.sbps]?.price?.cost || {}).reduce((a, b) => a + b, 0);

/** XP an attacker earns for `damage` HP taken from the victim. */
export function xpFor(victim, damage, data) {
  const full = data.units.sbps[victim.sbps].members.reduce((s, m) => s + m.count * (data.units.ebps[m.entity]?.hp ?? 0), 0);
  return full ? Math.round((damage / full) * unitValue(victim, data) * data.balance.status.xp.per_value_destroyed) : 0;
}

export function gainXp(state, unitId, xp, data) {
  const u = state.units[unitId];
  if (!u || xp <= 0) return { state, events: [] };
  const set = data.units.veterancy[data.units.sbps[u.sbps]?.veterancy?.set];
  const total = u.xp + xp, rank = set ? set.xp.filter(t => total >= t).length : 0;
  const events = rank > u.rank ? [ev('RankGained', { unit: unitId, rank })] : [];
  return { state: putUnit(state, { ...u, xp: total, rank }), events };
}

/** A squad's veterancy class (data/balance/veterancy.json): its hand placement, else the first class whose match fits its sbps. */
export function vetClass(sbpsId, data) {
  const v = data.balance.veterancy, sq = data.units.sbps[sbpsId] ?? {};
  const fits = c => (!c.kind || c.kind.includes(sq.kind)) && (!c.role || c.role.includes(sq.role)) && (!c.tags_any || c.tags_any.some(t => sq.tags?.includes(t)));
  return v.classes.find(c => (v.squads[sbpsId] ? c.id === v.squads[sbpsId] : c.match.some(fits)));
}

/** Effects of the unit's current rank from its class: *_add keys summed over ranks, the rest multiplied ({ received_accuracy, hp_add, … }). */
export function rankMods(unit, data) {
  const out = {};
  if (!unit.rank) return out;
  for (const r of vetClass(unit.sbps, data).ranks.slice(0, unit.rank)) for (const [k, v] of Object.entries(r)) out[k] = k.endsWith('_add') ? (out[k] ?? 0) + v : (out[k] ?? 1) * v;
  return out;
}

/** A member's full HP: its entity's HP plus the unit's veterancy HP (CoH3 HEALTH_MODIFIER_ADDITION, per model). */
export const maxHp = (unit, member, data) => (data.units.ebps[member.ebps]?.hp ?? 0) + (rankMods(unit, data).hp_add ?? 0);

/** A unit's full HP over all members (a member with no entity record counts its current HP). */
export const fullHp = (unit, data) => unit.members.reduce((n, m) => n + (data.units.ebps[m.ebps] ? maxHp(unit, m, data) : m.hp), 0);
