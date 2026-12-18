// Abilities (SPEC §10, 2026-11-28): an ability fires its own weapon `shells` times at a hex (each shell lands there or within
// the spread and hits whatever stands where it lands) or at a unit, paid in resources, once per cooldown. Owns cooldowns.
// Smoke abilities lay smoke on the target hex (or the unit's own) and the hexes within radius_hex (logic/terrain, vision).
// Delayed barrages (SPEC §10, 2026-12-18): a barrage whose weapon's indirect class is `delayed` (data/balance/indirect.json)
// lands at the start of the firing side's next own turn. Stored in state.map.changes.strikes: [{ team, unit, ability, hex,
// shooter }] — shooter: the firing unit as it was when it fired; the shells land whatever happens to it since.
// Data: data.units.ability (groups weapon, smoke; buffs, toggles and off-map strikes are not built).
import { putUnit } from '../state/index.js';
import { inside, key, disk, distance } from '../hex/index.js';
import { canAttack, weaponReach } from '../combat/index.js';
import { visibleHexes } from '../vision/index.js';
import { canAfford, requirementsMet } from '../economy/index.js';
import { rankMods } from '../status/index.js';
import { ev } from '../events/index.js';

/** Ability ids the unit has that the rules can play (an ability record exists). */
export const abilitiesOf = (unit, data) => (data.units.sbps[unit.sbps].abilities || []).filter(id => data.units.ability[id]);

/** The ability's weapon as combat fires it: the CoH3 weapon with the ability's shells, accuracy, range and spread. */
/** An ability's maximum range in hexes with the unit's veterancy (CoH3 ability range ×, + metres stored as hexes), rounded. */
export function abilityRange(unit, ab, data) {
  const m = rankMods(unit, data);
  return Math.round(ab.range_hex.max * (m.ability_range ?? 1) + (m.ability_range_add ?? 0));
}

export function abilityWeapon(unit, abilityId, data) {
  const ab = data.units.ability[abilityId], w = data.units.weapon[ab.weapon], per = v => ({ near: v, mid: v, far: v });
  const own = unit.members.flatMap(m => data.units.ebps[m.ebps]?.weapons || []).find(x => x.weapon === ab.weapon);
  // reach: the veteran ability range (combat's weaponRange uses it); bands stay on the base range
  return { id: ab.weapon, mount: own?.mount ?? 'hull', reach: abilityRange(unit, ab, data), weapon: { ...w,
    attack: { fire_mode: ab.target === 'hex' ? 'indirect' : 'direct', accuracy: ab.accuracy, ...(ab.direct_share ? { direct_share: ab.direct_share } : {}), range_hex: ab.range_hex,
      shots_per_turn: per(ab.shells), damage_per_shot: per(w.damage), ...(w.attack?.vs_cover ? { vs_cover: w.attack.vs_cover } : {}) },
    indirect: { ...(w.indirect || {}), spread_hex: ab.spread_hex } } };
}

export const isSmoke = (data, abilityId) => data.units.ability[abilityId]?.category === 'smoke';

/** Hexes a smoke ability covers: the target hex (its own hex for target self) and those within radius_hex, on the map. */
export function smokeHexes(state, cmd, data) {
  const ab = data.units.ability[cmd.ability], centre = ab.target === 'self' ? state.units[cmd.unit].pos : cmd.hex;
  return disk(centre, ab.radius_hex).filter(h => inside(h, state.map.cols, state.map.rows));
}

/** What combat needs for this use: { weapons, hex? }. */
export const useOf = (state, cmd, data) => ({ weapons: [abilityWeapon(state.units[cmd.unit], cmd.ability, data)], ...(cmd.hex ? { hex: cmd.hex } : {}) });

/**
 * UseSkill command: { unit, ability, hex } (hex abilities) or { unit, ability, target } (unit abilities). The unit has the
 * ability, it is not cooling down, its CoH3 requirements are met (research, the squad's upgrades, veterancy rank), the cost
 * is in hand, and the weapon reaches: a hex in range (seen, unless the ability may fire into the fog), or an enemy it may
 * attack. → reason or null
 */
export function validateUseSkill(state, cmd, data) {
  const u = state.units[cmd.unit], ab = data.units.ability[cmd.ability];
  const notReady = skillReady(state, u, cmd.ability, data);
  if (notReady) return notReady;
  if (isSmoke(data, cmd.ability)) {
    if (ab.target === 'self') return null;
    if (!cmd.hex || !inside(cmd.hex, state.map.cols, state.map.rows)) return 'bad_hex';
    if (!ab.fog && !visibleHexes(state, data, u.team).has(key(cmd.hex))) return 'hex_not_seen';
    const d = distance(u.pos, cmd.hex);
    return d > abilityRange(u, ab, data) ? 'out_of_range' : d < ab.range_hex.min ? 'too_close' : null;
  }
  const use = useOf(state, cmd, data);
  if (ab.target === 'unit') return cmd.target ? canAttack(state, data, cmd.unit, cmd.target, use) : 'no_target';
  if (!cmd.hex || !inside(cmd.hex, state.map.cols, state.map.rows)) return 'bad_hex';
  if (!ab.fog && !visibleHexes(state, data, u.team).has(key(cmd.hex))) return 'hex_not_seen';
  return weaponReach(state, data, u, use.weapons[0], cmd.hex);
}

/** Can the unit use this ability now, before a target is chosen? → reason or null */
export function skillReady(state, u, abilityId, data) {
  const ab = data.units.ability[abilityId];
  if (!ab || !abilitiesOf(u, data).includes(abilityId)) return 'no_such_ability';
  if ((u.cooldowns[abilityId] ?? 0) > 0) return 'cooling_down';
  const r = ab.requires ?? {};
  if (!requirementsMet(state, data, u.team, { upgrades: r.upgrades }) || !(r.squad_upgrades || []).every(x => u.upgrades.includes(x))) return 'needs_unlock';
  if (u.rank < (r.rank ?? 0)) return 'needs_rank';
  return canAfford(state, u.team, abilityCost(u, ab, data)) ? null : 'cannot_afford';
}

/** An ability's price for this unit: its cost × the unit's veterancy ability cost, rounded. */
export function abilityCost(unit, ab, data) {
  const m = rankMods(unit, data).ability_cost ?? 1;
  return Object.fromEntries(Object.entries(ab.cost ?? {}).map(([r, v]) => [r, Math.round(v * m)]));
}

/** After a use: the ability waits its cooldown (own turns) × the unit's veterancy cooldown, rounded, at least 1 turn. */
export function startCooldown(state, unitId, abilityId, data) {
  const u = state.units[unitId], t = data.units.ability[abilityId].cooldown_turns;
  const turns = t ? Math.max(1, Math.round(t * (rankMods(u, data).ability_cooldown ?? 1))) : t;
  return { state: putUnit(state, { ...u, cooldowns: { ...u.cooldowns, [abilityId]: turns } }), events: [] };
}

/** Own turn start: every cooldown one turn shorter (the one used last turn is ready after cooldown_turns turns). */
export function tickCooldowns(state, unitId) {
  const u = state.units[unitId], left = Object.entries(u.cooldowns).filter(([, t]) => t > 1).map(([id, t]) => [id, t - 1]);
  if (!Object.keys(u.cooldowns).length) return { state, events: [] };
  return { state: putUnit(state, { ...u, cooldowns: Object.fromEntries(left) }), events: [] };
}

/** Does this ability's barrage land next own turn? (a hex weapon ability of a `delayed` indirect class) */
export function isDelayed(data, abilityId) {
  const ab = data.units.ability[abilityId], cls = data.units.weapon[ab?.weapon]?.indirect?.class;
  return ab?.target === 'hex' && !!ab.weapon && !!data.balance.indirect.classes[cls]?.delayed;
}

const withStrikes = (state, strikes) => ({ ...state, map: { ...state.map, changes: { ...state.map.changes, strikes } } });

/** UseSkill of a delayed barrage: the shells are on their way; they land at the side's next turn start. → { state, events } */
export function orderStrike(state, cmd, data) {
  const u = state.units[cmd.unit], strike = { team: u.team, unit: u.id, ability: cmd.ability, hex: { ...cmd.hex }, shooter: u };
  return { state: withStrikes(state, [...(state.map.changes.strikes ?? []), strike]),
    events: [ev('StrikeOrdered', { unit: u.id, team: u.team, ability: cmd.ability, hex: { ...cmd.hex } })] };
}

/** The side's barrages on their way, in the order they were fired. */
export const strikesOf = (state, team) => (state.map.changes.strikes ?? []).filter(s => s.team === team);

/** Drop the side's barrages (they have landed). → { state, events } */
export const clearStrikes = (state, team) => ({ state: withStrikes(state, (state.map.changes.strikes ?? []).filter(s => s.team !== team)), events: [] });

/** What combat needs to land a barrage: the ability's weapon as the shooter fired it, at the hex. */
export const strikeUse = (strike, data) => ({ weapons: [abilityWeapon(strike.shooter, strike.ability, data)], hex: strike.hex, shooter: strike.shooter, landing: true });

/** Hexes the barrages on their way may hit (both sides see them): [{ team, hex: "c,r" }]. */
export const strikeHexes = (state, data) => (state.map.changes.strikes ?? []).flatMap(s => {
  const spread = abilityWeapon(s.shooter, s.ability, data).weapon.indirect.spread_hex ?? 0;
  return disk(s.hex, spread).filter(h => inside(h, state.map.cols, state.map.rows)).map(h => ({ team: s.team, hex: key(h) }));
});
