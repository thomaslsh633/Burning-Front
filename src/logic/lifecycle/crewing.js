// Recrew, capture, manual abandon, wreck clearing and conversion (docs/unit-state.md §6). Owns fsm.life, team, sbps.
// The route sequences the other owners: members (combat), stance (crew), morale and veterancy (status), the wreck (terrain).
import { transition } from '../fsm/index.js';
import { putUnit, unitAt } from '../state/index.js';
import { ev } from '../events/index.js';
import { distance, neighbours, inside } from '../hex/index.js';
import { hexAt } from '../terrain/index.js';
import { stepCost } from '../movement/index.js';
import { LIFE } from './life.js';
import { maxHp } from '../status/index.js';

const alive = m => m.hp > 0;
const teamWeapon = (u, data) => data.units.sbps[u.sbps]?.team_weapon ?? null;

/**
 * The towed gun of a unit, or the carried weapon its dead crew left (`carried_entity`), with its CoH3 recrew block, or null.
 * Vehicles are never recrewed (2026-11-26).
 */
function recrewable(u, data) {
  const gun = gunOf(u, data), member = gun ? u.members.find(m => m.ebps === gun) : null;
  const recrew = member && data.units.ebps[gun]?.recrew;
  return recrew ? { member, recrew } : null;
}

/** A unit's gun or carried weapon entity, from its blueprint (whatever its members are now), or undefined. */
const gunOf = (u, data) => { const tw = teamWeapon(u, data); return tw?.weapon_entity ?? tw?.carried_entity; };

/** Men on foot: an infantry squad, or a gun crew without a living gun. */
function onFoot(u, data) {
  if (u.kind === 'squad') return true;
  const tw = teamWeapon(u, data);
  return !!tw?.weapon_entity && !u.members.some(m => m.ebps === tw.weapon_entity && alive(m));
}

/**
 * Recrew / capture: { unit (squad), target (DECREWED gun) }. Any squad on foot on or next to the hex, whatever its size
 * (capacity counts squads, not men: 2026-11-28); own or enemy equipment alike. → reason or null
 */
export function validateRecrew(state, cmd, data) {
  const squad = state.units[cmd.unit], gun = state.units[cmd.target];
  if (!gun || gun.fsm.life !== 'DECREWED') return 'not_recrewable';
  const r = recrewable(gun, data), faction = state.teams[squad.team].faction;
  if (!r || !r.recrew.by_faction[faction] || !teamWeapon({ sbps: r.recrew.by_faction[faction] }, data)) return 'not_recrewable';
  if (!onFoot(squad, data)) return 'cannot_recrew';
  return distance(squad.pos, gun.pos) > 1 ? 'too_far' : null;
}

/**
 * Members after a recrew → { gun, squad }. An infantry squad gives the gun's CoH3 min_crew men (its last ones: the leader
 * stays), a crew on foot all its men (user 2026-12-06); they become crewmen of the new blueprint (HP kept, capped). The
 * squad keeps its other men; the men who left count as lost (hp 0), so it can reinforce them. The gun becomes the new
 * blueprint's gun (CoH3 captures some guns as the capturer's own variant), HP kept, capped. A carried weapon (HMG, mortar)
 * is no member: the new crew carries it again, as its blueprint has it.
 * shortcut: a carried weapon's damage on the ground is not kept once carried; store it on the unit if that ever matters.
 */
export function recrewMembers(state, gunId, squadId, data) {
  const gun = state.units[gunId], squad = state.units[squadId], r = recrewable(gun, data);
  const tw = teamWeapon({ sbps: r.recrew.by_faction[state.teams[squad.team].faction] }, data), cap = e => data.units.ebps[e].hp;
  const living = squad.members.filter(alive), going = new Set(squad.kind === 'squad' ? living.slice(-r.recrew.min_crew) : living);
  const weapon = tw.weapon_entity ? [{ ebps: tw.weapon_entity, hp: Math.min(r.member.hp, cap(tw.weapon_entity)) }] : [];
  return { gun: [...weapon, ...[...going].map(m => ({ ebps: tw.crew_entity, hp: Math.min(m.hp, cap(tw.crew_entity)) }))],
    squad: squad.members.map(m => (going.has(m) ? { ...m, hp: 0 } : m)) };
}

/**
 * The men take over: the gun turns ACTIVE under the squad's side as its faction's blueprint; a squad with no man left is gone.
 * The route has already given the gun its new members (a variant's gun, or a carried weapon's crew alone), so the blueprint
 * comes from the old one's recrew block, not from a member.
 */
export function recrew(state, gunId, squadId, data) {
  const gun = state.units[gunId], squad = state.units[squadId];
  const sbps = data.units.ebps[gunOf(gun, data)].recrew.by_faction[state.teams[squad.team].faction];
  const t = transition(LIFE, { ...gun, team: squad.team, sbps }, 'ACTIVE'), done = putUnit(state, t.unit), events = [ev('Recrewed', { unit: gunId, by: squadId, team: squad.team, sbps }), ...t.events];
  if (squad.members.some(alive)) return { state: done, events };
  const { [squadId]: gone, ...units } = done.units;
  return { state: { ...done, units }, events: [...events, ev('UnitRemoved', { unit: squadId })] };
}

/**
 * Members after a conversion: the new blueprint's members; member i keeps the HP share of old member i (dead stay dead),
 * members the old blueprint did not have start at the unit's overall HP share.
 */
export function convertedMembers(state, unitId, to, data) {
  const u = state.units[unitId], max = m => maxHp(u, m, data), next = { ...u, sbps: to };   // veterancy kept: full HP with its HP
  const share = u.members.reduce((s, m) => s + m.hp, 0) / u.members.reduce((s, m) => s + max(m), 0);
  return data.units.sbps[to].members.flatMap(m => Array(m.count).fill(m.entity)).map((ebps, i) => {
    const old = u.members[i], hp = maxHp(next, { ebps }, data);
    return { ebps, hp: Math.round(hp * (old ? old.hp / max(old) : share)) };
  });
}

/** The unit becomes another blueprint in place (id, hex, facing, veterancy kept). */
export function convert(state, unitId, to) {
  const u = state.units[unitId];
  return { state: putUnit(state, { ...u, sbps: to }), events: [ev('Converted', { unit: unitId, from: u.sbps, to })] };
}

/** A free hex next to the unit that men on foot can step onto (the first in direction order), or null. */
export function freeNeighbour(state, data, unitId) {
  const u = state.units[unitId];
  return neighbours(u.pos).find(h => inside(h, state.map.cols, state.map.rows) && !unitAt(state, h) && stepCost(state, data, u.pos, h, 'infantry') != null) ?? null;
}

/**
 * Abandon: a towed gun with a living crew and a free hex beside it. → reason or null. manual (the Abandon command) also
 * needs CoH3 can_manual_abandon; a retreating crew that can no longer move its gun leaves it without (SPEC §5).
 */
export function validateAbandon(state, cmd, data, manual = true) {
  const u = state.units[cmd.unit], r = recrewable(u, data), tw = teamWeapon(u, data);
  if (!r || (manual && !r.recrew.manual_abandon) || !tw?.weapon_entity || !alive(r.member)) return 'cannot_abandon';
  if (!u.members.some(m => m.ebps === tw.crew_entity && alive(m))) return 'cannot_abandon';
  return freeNeighbour(state, data, cmd.unit) ? null : 'no_room';
}

/** Abandon splits the unit: the gun stays (gun members), the living crew walks away with its HP (crew members). */
export function splitCrew(state, unitId, data) {
  const u = state.units[unitId], tw = teamWeapon(u, data);
  return { gun: u.members.filter(m => m.ebps === tw.weapon_entity), crew: u.members.filter(m => m.ebps === tw.crew_entity && alive(m)) };
}

/** The gun left behind: DECREWED, no owner (its crew is now a separate unit next to it). The route exhausts it first (turn). */
export function abandon(state, unitId) {
  const u = state.units[unitId];
  const t = transition(LIFE, { ...u, team: null }, 'DECREWED');
  return { state: putUnit(state, t.unit), events: [ev('Abandoned', { unit: unitId, team: u.team }), ...t.events] };
}

/** Clear a wreck: a unit of a clearing role (data/rules/terrain.json wreck_clearing), on or next to the wreck. → reason or null */
export function validateClearWreck(state, cmd, data) {
  const u = state.units[cmd.unit];
  if (!data.rules.terrain.wreck_clearing.roles.includes(data.units.sbps[u.sbps].role)) return 'cannot_clear';
  if (!cmd.hex || distance(u.pos, cmd.hex) > 1) return 'too_far';
  return hexAt(state, data, cmd.hex).featureKind === 'wreck' ? null : 'no_wreck';
}
