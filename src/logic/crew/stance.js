// Stance axis for team weapons (docs/unit-state.md §5.2, SPEC §5). Owns fsm.stance and timers.stance.
// Setup / teardown turns: the team weapon's weapon emplace data, else data/balance/scale.json emplace.
import { defineMachine, transition } from '../fsm/index.js';
import { putUnit } from '../state/index.js';
import { ev } from '../events/index.js';

const NOT_WHILE = reason => Object.fromEntries(['Move', 'Turn', 'Attack', 'AttackFeature', 'UseSkill', 'Emplace', 'Pack', 'Board', 'Garrison', 'Exit', 'Hold', 'Counter'].map(c => [c, reason]));

export const STANCE = defineMachine('stance', 'MOBILE', {
  MOBILE: { denies: { Pack: 'not_emplaced', Hold: 'not_emplaced' } },
  SETTING_UP: { denies: NOT_WHILE('setting_up') },
  EMPLACED: { denies: { Move: 'emplaced', Turn: 'emplaced', Emplace: 'already_emplaced', Board: 'emplaced', Garrison: 'emplaced', Exit: 'emplaced' } },
  PACKING_UP: { denies: NOT_WHILE('packing_up') },
});

/** The weapon that decides the team weapon's setup (its carried weapon, or the gun's main weapon); null for a crew without its gun. */
function crewWeapon(unit, data) {
  const tw = data.units.sbps[unit.sbps]?.team_weapon;
  if (!tw || (tw.weapon_entity && !unit.members.some(m => m.ebps === tw.weapon_entity && m.hp > 0))) return null;
  const id = tw.weapon ?? data.units.ebps[tw.weapon_entity]?.weapons?.find(w => w.slot === 'main')?.weapon;
  return data.units.weapon[id] ?? null;
}

export const setupTurns = (unit, data) => crewWeapon(unit, data)?.emplace?.setup_turns ?? data.balance.scale.emplace.setup_turns;
export const teardownTurns = (unit, data) => crewWeapon(unit, data)?.emplace?.teardown_turns ?? data.balance.scale.emplace.teardown_turns;
const needsEmplace = (unit, data) => (crewWeapon(unit, data)?.traits || []).includes('emplace_required');

export function validateEmplace(state, cmd, data) {
  const u = state.units[cmd.unit];
  return u.kind === 'team_weapon' && crewWeapon(u, data) ? null : 'cannot_emplace';
}

/** Start setting up; EMPLACED at the own turn start after setup_turns (fires from the turn after emplacing, SPEC §5). */
export function emplace(state, unitId, data) {
  const u = state.units[unitId];
  const t = transition(STANCE, { ...u, timers: { ...u.timers, stance: setupTurns(u, data) } }, 'SETTING_UP');
  return { state: putUnit(state, t.unit), events: [ev('Emplacing', { unit: unitId }), ...t.events] };
}

/** A heavy gun: its living gun entity has no CoH3 move, so its crew cannot walk it; only a vehicle tows it (SPEC §5). */
export function towedOnly(unit, data) {
  const gun = data.units.sbps[unit.sbps]?.team_weapon?.weapon_entity;
  return !!gun && unit.members.some(m => m.ebps === gun && m.hp > 0) && !data.units.ebps[gun]?.move;
}

/** A team weapon with its gun and fewer living crew than balance crew.min_crew_to_move (the gun not counted). */
const tooFewCrew = (u, data) => {
  const gun = data.units.sbps[u.sbps]?.team_weapon?.weapon_entity;
  return !!crewWeapon(u, data) && u.members.filter(m => m.hp > 0 && m.ebps !== gun).length < data.balance.crew.min_crew_to_move;
};

/** Move / Retreat: a heavy gun never walks, nor does a crew too small to move its gun (SPEC §5). */
export function validateCrewMove(state, cmd, data) {
  const u = state.units[cmd.unit];
  if (u.kind !== 'team_weapon') return null;
  return towedOnly(u, data) ? 'towed_only' : tooFewCrew(u, data) ? 'too_few_crew' : null;
}

/** A crew that fired this turn cannot pack up; nor can one too small to move its gun (a heavy gun packs to be towed, SPEC §5). */
export function validatePack(state, cmd, data) {
  const u = state.units[cmd.unit];
  return u.budget.fired ? 'fired_this_turn' : u.kind === 'team_weapon' && tooFewCrew(u, data) ? 'too_few_crew' : null;
}

export function pack(state, unitId, data) {
  const u = state.units[unitId];
  const t = transition(STANCE, { ...u, timers: { ...u.timers, stance: teardownTurns(u, data) } }, 'PACKING_UP');
  return { state: putUnit(state, t.unit), events: [ev('Packing', { unit: unitId }), ...t.events] };
}

/** Own turn start: count down setup / teardown. */
export function crewTurnStart(state, unitId) {
  const u = state.units[unitId];
  if (!['SETTING_UP', 'PACKING_UP'].includes(u.fsm.stance)) return { state, events: [] };
  const left = u.timers.stance - 1, done = left <= 0;
  const next = { ...u, timers: { ...u.timers, stance: Math.max(0, left) } };
  if (!done) return { state: putUnit(state, next), events: [] };
  const to = u.fsm.stance === 'SETTING_UP' ? 'EMPLACED' : 'MOBILE';
  const t = transition(STANCE, next, to);
  return { state: putUnit(state, t.unit), events: [ev(to === 'EMPLACED' ? 'Emplaced' : 'Packed', { unit: unitId }), ...t.events] };
}

/** A recrewed or captured gun must set up again (docs/unit-state.md §6). */
export function resetStance(state, unitId) {
  const u = state.units[unitId];
  const t = transition(STANCE, { ...u, timers: { ...u.timers, stance: 0 } }, 'MOBILE');
  return { state: putUnit(state, t.unit), events: t.events };
}

/** Own turn end: teardown 0 finishes now; packed crews that must emplace to fire set up by themselves (SPEC §5). */
export function crewTurnEnd(state, unitId, data) {
  const u = state.units[unitId];
  if (u.kind !== 'team_weapon' || u.fsm.life !== 'ACTIVE') return { state, events: [] };
  if (u.fsm.stance === 'PACKING_UP' && u.timers.stance <= 0) {
    const t = transition(STANCE, u, 'MOBILE');
    return { state: putUnit(state, t.unit), events: [ev('Packed', { unit: unitId }), ...t.events] };
  }
  if (u.fsm.stance === 'MOBILE' && data.balance.crew.auto_emplace_at_turn_end && needsEmplace(u, data) && u.fsm.location !== 'LOADED') return emplace(state, unitId, data);
  return { state, events: [] };
}
