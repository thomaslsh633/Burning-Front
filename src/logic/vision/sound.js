// Counter-battery sound ranging (SPEC §10, data/rules/status-flags.json sound_ranged; 2026-12-11): the hex an indirect weapon
// fires from is marked for the opponent for its next counter_battery.mark_turns turns (data/balance/indirect.json); fire at
// a marked hex carries no blind-fire penalty, even out of sight. Stored in state.map.changes.sound:
// { "c,r": { team: the side that fired, ply } } where ply = turn × 2 + the side's place in the turn order.
import { key } from '../hex/index.js';

const ply = (state, team) => state.match.turn * 2 + state.match.order.indexOf(team);
const live = (state, data, m) => { const d = ply(state, state.match.side) - m.ply; return d > 0 && d < 2 * data.balance.indirect.counter_battery.mark_turns; };

/** Did this volley come from an indirect weapon? (its Fired events) */
export const firedIndirect = (data, events) => events.some(e => e.type === 'Fired' && data.units.weapon[e.weapon]?.attack?.fire_mode === 'indirect');

/** Mark the firing unit's hex (and drop marks that ran out). → { state, events } */
export function soundRange(state, data, unitId) {
  const u = state.units[unitId], now = ply(state, u.team), limit = 2 * data.balance.indirect.counter_battery.mark_turns;
  const kept = Object.fromEntries(Object.entries(state.map.changes.sound || {}).filter(([, m]) => now - m.ply < limit));
  const changes = { ...state.map.changes, sound: { ...kept, [key(u.pos)]: { team: u.team, ply: now } } };
  return { state: { ...state, map: { ...state.map, changes } }, events: [] };
}

/** Is the hex sound-ranged for this side now (the other side's guns fired from it)? */
export function isSoundRanged(state, data, team, hex) {
  const m = state.map.changes.sound?.[key(hex)];
  return !!m && m.team !== team && state.match.side === team && live(state, data, m);
}

/** The hexes sound-ranged for this side now. → ["c,r"] */
export const soundHexes = (state, data, team) => Object.entries(state.map.changes.sound || {})
  .filter(([, m]) => m.team !== team && state.match.side === team && live(state, data, m)).map(([k]) => k);
