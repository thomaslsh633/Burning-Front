// Short marks on a unit (unit.marks, SPEC §7): `repair` from a Repair until the unit's side's next turn start; while it
// lasts the unit takes more hits and damage (data/balance/combat.json repaired_received, read by combat).
import { putUnit } from '../state/index.js';

/** The repaired unit is marked. → { state, events } */
export function markRepaired(state, unitId) {
  const u = state.units[unitId];
  return { state: putUnit(state, { ...u, marks: { ...u.marks, repair: true } }), events: [] };
}

/** Own turn start: the repair mark ends. → { state, events } */
export function clearMarks(state, unitId) {
  const u = state.units[unitId];
  if (!u.marks?.repair) return { state, events: [] };
  const { repair, ...rest } = u.marks;
  return { state: putUnit(state, { ...u, marks: rest }), events: [] };
}
