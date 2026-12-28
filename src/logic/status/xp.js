// Veterancy (CoH3 ranks, data/units veterancy sets): XP = share of the victim's HP destroyed × its price, then ranks at
// the CoH3 thresholds. Owns xp and rank. Rank effects come from the squad's class (data/balance/veterancy.json); unitMods adds
// the upgrades' stat effects, and is read by combat, skills, movement, vision, capture, build and maxHp (HP per model).
import { putUnit } from '../state/index.js';
import { ev } from '../events/index.js';

/** Price used as XP value: manpower + munitions + fuel of the squad. */
export const unitValue = (unit, data) => Object.values(data.units.sbps[unit.sbps]?.price?.cost || {}).reduce((a, b) => a + b, 0);

/** XP an attacker earns for `damage` HP taken from the victim. */
export function xpFor(victim, damage, data) {
  const full = data.units.sbps[victim.sbps].members.reduce((s, m) => s + m.count * (data.units.ebps[m.entity]?.hp ?? 0), 0);
  return full ? Math.round((damage / full) * unitValue(victim, data) * data.balance.status.xp.per_value_destroyed) : 0;
}

/** XP earned in combat, times the unit's xp_gain (upgrades: Long War Veterans), then ranks at the CoH3 thresholds. */
export function gainXp(state, unitId, xp, data) {
  const u = state.units[unitId];
  return u ? addXp(state, unitId, Math.round(xp * (unitMods(u, data).xp_gain ?? 1)), data) : { state, events: [] };
}

/** XP an upgrade grants when fitted (add_xp: by the vehicle's CoH3 move class, light / medium / heavy), not scaled by xp_gain. */
export function upgradeXp(state, unitId, upgradeId, data) {
  const u = state.units[unitId], grants = (data.units.upgrade[upgradeId]?.effects || []).filter(e => e.type === 'add_xp');
  if (!u || !grants.length) return { state, events: [] };
  const pass = data.units.ebps[u.members[0]?.ebps]?.move?.pass ?? '', weight = /heavy/.test(pass) ? 'heavy' : /medium/.test(pass) ? 'medium' : 'light';
  return addXp(state, unitId, grants.reduce((n, e) => n + e[weight], 0), data);
}

function addXp(state, unitId, xp, data) {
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

/** The unit's stat effects: its rank's (veterancy class, ranks up to its own) and its upgrades' `stat` effects (`add` →
 * `<stat>_add`, `mult` → `<stat>`); *_add keys summed, the rest multiplied ({ received_accuracy, hp_add, sight_add, … }). */
export function unitMods(unit, data) {
  const out = {};
  const put = (k, v) => { out[k] = k.endsWith('_add') ? (out[k] ?? 0) + v : (out[k] ?? 1) * v; };
  if (unit.rank) for (const r of vetClass(unit.sbps, data).ranks.slice(0, unit.rank)) for (const [k, v] of Object.entries(r)) put(k, v);
  for (const id of unit.upgrades || []) for (const e of data.units.upgrade[id]?.effects || []) if (e.type === 'stat') {
    if (e.add != null) put(`${e.stat}_add`, e.add);
    if (e.mult != null) put(e.stat, e.mult);
  }
  return out;
}

/** A member's full HP: its entity's HP plus the unit's veterancy HP (CoH3 HEALTH_MODIFIER_ADDITION, per model). */
export const maxHp = (unit, member, data) => (data.units.ebps[member.ebps]?.hp ?? 0) + (unitMods(unit, data).hp_add ?? 0);

/** A unit's full HP over all members (a member with no entity record counts its current HP). */
export const fullHp = (unit, data) => unit.members.reduce((n, m) => n + (data.units.ebps[m.ebps] ? maxHp(unit, m, data) : m.hp), 0);
