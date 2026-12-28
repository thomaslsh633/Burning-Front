// Which weapons a unit fires and whether one can reach a target.
import { distance, arcContains } from '../hex/index.js';
import { hasLineOfSight } from '../vision/index.js';
import { unitMods } from '../status/index.js';

const SLOTS = ['main', 'secondary'];
const alive = m => m.hp > 0;

/**
 * Weapons that fire in an attack: [{ weapon (record), id }]. Squads: every living member's main / secondary weapon, kits
 * instead of main weapons; vehicles: their entity's weapons and the weapons their upgrades mount; replace_weapon swaps one.
 * Carried team weapons (HMG, mortar): the crew's weapon once, while any crew lives (crew carbines stay quiet).
 * Towed guns: the gun entity's weapons while it and a crewman live; a crew whose gun is gone (destroyed or abandoned)
 * fights as a small infantry squad with its own small arms. A damaged main gun does not fire.
 */
export function firingWeapons(unit, data) {
  const sq = data.units.sbps[unit.sbps], tw = sq.team_weapon, c = data.balance.combat;
  const usable = id => {
    const w = data.units.weapon[id];
    return w && !c.no_fire_rules.includes(w.fire_rule) && !c.no_fire_categories.includes(w.category) ? { id, weapon: w } : null;
  };
  // upgrades: replace_weapon swaps a weapon wherever it is carried (the 221's MG 34 → Panzerbüchse 41)
  const fx = (unit.upgrades || []).flatMap(id => data.units.upgrade[id]?.effects || []);
  const swap = id => fx.find(e => e.type === 'replace_weapon' && e.from === id);
  const fromEntity = (ebpsId, count = 1, noMain = false) => (data.units.ebps[ebpsId]?.weapons || [])
    .filter(w => SLOTS.includes(w.slot) && !(w.slot === 'main' && (noMain || unit.criticals.includes('main_gun_damaged'))))
    .flatMap(w => Array.from({ length: count }, () => usable(swap(w.weapon)?.to ?? w.weapon)).filter(Boolean).map(x => ({ ...x, mount: w.mount ?? 'hull' })));
  if (tw) {
    const crewAlive = unit.members.some(m => m.ebps === tw.crew_entity && alive(m));
    if (!crewAlive) return [];
    if (tw.weapon) { const x = usable(tw.weapon); return x ? [{ ...x, mount: 'fixed' }] : []; }
    if (unit.members.some(m => m.ebps === tw.weapon_entity && alive(m))) return fromEntity(tw.weapon_entity);
    return unit.members.filter(m => m.ebps === tw.crew_entity && alive(m)).flatMap(m => fromEntity(m.ebps));
  }
  const living = unit.members.filter(alive), out = [];
  // a vehicle mounts an upgrade's weapon as more weapons (pintle and hull machine guns), while the vehicle lives
  if (unit.kind === 'vehicle') {
    const mounts = living.length ? fx.filter(e => e.type === 'add_weapon').flatMap(e => Array.from({ length: e.members ?? 1 }, () => usable(e.weapon)).filter(Boolean)
      .map(x => ({ ...x, mount: e.mount ?? 'hull' }))) : [];
    return [...living.flatMap(m => fromEntity(m.ebps)), ...mounts];
  }
  // loadout weapons (CoH3 spawn-granted, e.g. a bazooka team's bazookas) and kits (add_weapon, `members` models, default 1):
  // the first living models fire them instead of their entity's main weapon, keeping their secondary. A replace_weapon of a
  // loadout weapon gives it to `members` models (the Panzerjäger tank buster: two Panzerbüchse → one Panzerschreck).
  let i = 0;
  const kits = fx.filter(e => e.type === 'add_weapon').map(e => ({ weapon: e.weapon, num: e.members ?? 1 }));
  const loadout = (sq.loadout_weapons || []).map(lw => (swap(lw.weapon) ? { weapon: swap(lw.weapon).to, num: swap(lw.weapon).members ?? lw.num } : lw));
  for (const lw of [...kits, ...loadout]) {
    for (let k = 0; k < lw.num && i < living.length; k++, i++) {
      const x = usable(lw.weapon);
      if (x) out.push({ ...x, mount: 'hull' });
      out.push(...fromEntity(living[i].ebps, 1, true));
    }
  }
  return [...out, ...living.slice(i).flatMap(m => fromEntity(m.ebps))];
}

/**
 * Firing arc of a weapon on this unit (2026-11-28, data/balance/combat.json weapon_arcs_deg): a machine-gun team 120°, an
 * anti-tank heavy weapon team 60°, a vehicle's fixed (casemate) gun 60°; every other weapon fires all round, and so does
 * every indirect-fire weapon (mortars, field guns, artillery, self-propelled guns), whatever carries it.
 */
export function arcOf(unit, w, data) {
  const a = data.balance.combat.weapon_arcs_deg, cat = w.weapon.category;
  if (w.weapon.attack?.fire_mode === 'indirect') return 360;
  if (unit.kind === 'team_weapon') return cat === 'heavy_machine_gun' ? a.mg_team : cat === 'anti_tank_gun' ? a.anti_tank_team : 360;
  return unit.kind === 'vehicle' && w.mount === 'fixed' ? a.fixed_gun : 360;
}

/** Maximum range in hexes with the unit's veterancy (CoH3 range ×, + metres stored as hexes), rounded; an ability's
 * weapon brings its own (`reach`, logic/skills). */
export function weaponRange(unit, w, data) {
  if (w.reach != null) return w.reach;
  const m = unitMods(unit, data);
  return Math.round(w.weapon.attack.range_hex.max * (m.weapon_range ?? 1) + (m.weapon_range_add ?? 0));
}

/** Can this weapon fire at that hex now? → reason or null. Range, minimum range, arc, line of sight, move and emplace rules. */
export function weaponReach(state, data, unit, w, targetHex) {
  const a = w.weapon.attack, d = distance(unit.pos, targetHex);
  if (d > weaponRange(unit, w, data)) return 'out_of_range';
  if (d < (a.range_hex.min ?? 0)) return 'too_close';
  const facing = w.mount === 'turret' ? unit.turretFacing : unit.facing;
  if (unit.fsm.location !== 'GARRISONED' && !arcContains(unit.pos, facing, arcOf(unit, w, data), targetHex)) return 'out_of_arc';   // a building's windows face every way
  if (unit.budget.moved && w.weapon.moving && !w.weapon.moving.can_fire) return 'cannot_fire_after_moving';
  if ((w.weapon.traits || []).includes('emplace_required') && unit.kind === 'team_weapon' && unit.fsm.stance !== 'EMPLACED') return 'must_emplace';
  const indirect = a.fire_mode === 'indirect' || (w.weapon.traits || []).includes('ignores_blockers');
  if (!indirect && !hasLineOfSight(state, data, unit, targetHex)) return 'no_line_of_sight';
  return null;
}
