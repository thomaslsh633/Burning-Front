// Resupply (SPEC §10, 2026-11-28, v127 values in data/balance/ammo.json supply). A supply vehicle carries `supplies` (the
// full stock until first used); one supply refills an adjacent own squad or team weapon to full ammo, a vehicle or structure
// by vehicle_ammo. It restocks next to its own standing HQ at its own turn start. Writes ammo and supplies.
import { putUnit } from '../state/index.js';
import { distance, fromKey } from '../hex/index.js';
import { mapOf, isCollapsed } from '../terrain/index.js';
import { ev } from '../events/index.js';

const cfg = data => data.balance.ammo.supply;
export const isSupplier = (unit, data) => { const s = data.units.sbps[unit.sbps]; return unit.kind === 'vehicle' && s.role === cfg(data).role && !(s.tags || []).some(t => cfg(data).not_tags.includes(t)); };
export const suppliesOf = (unit, data) => (isSupplier(unit, data) ? unit.supplies ?? cfg(data).stock : 0);
export const maxAmmo = (unit, data) => data.units.sbps[unit.sbps].supply?.ammo ?? 0;

/** Resupply command: { unit (the supply vehicle), target }. Supplies left; an own active unit next to it, short of ammo. */
export function validateResupply(state, cmd, data) {
  const u = state.units[cmd.unit], t = state.units[cmd.target];
  if (!isSupplier(u, data)) return 'not_a_supplier';
  if (suppliesOf(u, data) < 1) return 'no_supplies';
  if (!t || t.id === u.id || t.team !== u.team || t.fsm.life !== 'ACTIVE' || t.fsm.location === 'LOADED') return 'bad_target';
  if (distance(u.pos, t.pos) > 1) return 'too_far';
  return t.ammo < maxAmmo(t, data) ? null : 'full_ammo';
}

export function resupply(state, cmd, data) {
  const u = state.units[cmd.unit], t = state.units[cmd.target], max = maxAmmo(t, data);
  const ammo = ['squad', 'team_weapon'].includes(t.kind) ? max : Math.min(max, t.ammo + cfg(data).vehicle_ammo);
  const s = putUnit(putUnit(state, { ...u, supplies: suppliesOf(u, data) - 1 }), { ...state.units[cmd.target], ammo });
  return { state: s, events: [ev('Resupplied', { unit: cmd.unit, target: cmd.target, ammo, supplies: s.units[cmd.unit].supplies })] };
}

/** Own turn start: a supply vehicle next to its own standing HQ restocks. */
export function restockAtHq(state, unitId, data) {
  const u = state.units[unitId];
  if (!isSupplier(u, data) || suppliesOf(u, data) >= cfg(data).stock) return { state, events: [] };
  const near = Object.entries(mapOf(state, data).structures).some(([id, st]) => st.kind === 'hq' && st.team === u.team && !isCollapsed(state, id) && st.hexes.some(k => distance(fromKey(k), u.pos) <= 1));
  return near ? { state: putUnit(state, { ...u, supplies: cfg(data).stock }), events: [] } : { state, events: [] };
}
