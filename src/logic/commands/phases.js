// Turn phases (SPEC §2, docs/unit-state.md §3): the order in which the owners run at a side's turn start and end.
// Only sequencing lives here (logic/turn cannot import every system without import cycles); each rule is its owner's.
import * as movement from '../movement/index.js';
import * as turn from '../turn/index.js';
import * as vision from '../vision/index.js';
import * as status from '../status/index.js';
import * as crew from '../crew/index.js';
import * as lifecycle from '../lifecycle/index.js';
import * as capture from '../capture/index.js';
import * as economy from '../economy/index.js';
import * as victory from '../victory/index.js';
import * as skills from '../skills/index.js';
import * as combat from '../combat/index.js';
import { distance } from '../hex/index.js';
import { ev } from '../events/index.js';
import { unitsOf, enemyOf } from '../state/index.js';
import { chain, ifUnit, overwatchStep, finishSite, abandonGun } from './steps.js';
import * as build from '../build/index.js';
import * as mission from '../mission/index.js';

/**
 * A retreating unit walks on toward its rally point (×1.6 move, SPEC §4); enemy overwatch may fire. Its turn is spent,
 * unless the walk at its turn start brings it within reach of the rally point: then it keeps its action (2026-11-28).
 * A crew that can no longer move its gun leaves it DECREWED and retreats on as its own unit; with no room beside the gun
 * (or a gun that cannot be left) it stays where it is (SPEC §5). Shared by the Retreat command and the turn start.
 */
export const retreatWalk = (s, d, rng, id, atTurnStart = false) => {
  const stuck = crew.validateCrewMove(s, { unit: id }, d);
  if (stuck && !lifecycle.validateAbandon(s, { unit: id }, d, false)) {
    const left = abandonGun(s, d, id);
    const run = chain(left.state, [x => status.resetMorale(x, id), x => status.startRetreat(x, left.crew), x => retreatWalk(x, d, rng, left.crew, atTurnStart)]);
    return { state: run.state, events: [...left.events, ...run.events] };
  }
  return retreatSteps(s, d, rng, id, atTurnStart, stuck ? 0 : movement.movePoints(s.units[id], d));
};

const retreatSteps = (s, d, rng, id, atTurnStart, points) => chain(s, [
  x => movement.moveToward(x, d, id, x.units[id].retreatTo, points, overwatchStep(d, rng)),
  ifUnit(id, x => vision.revealOnMove(x, id)),
  ifUnit(id, x => status.arriveIfNear(x, id, d, distance(x.units[id].pos, x.units[id].retreatTo ?? x.units[id].pos))),
  ifUnit(id, x => (atTurnStart && x.units[id].fsm.morale !== 'RETREATING'
    ? chain(x, [y => turn.refreshUnit(y, id, d), y => turn.spend(y, id, { move: y.units[id].budget.move })])
    : turn.exhaust(x, id))),
]);

/** A construction site's turn start (2026-11-30): one turn of work while an own unit that could build it stands within 2
 *  hexes (it keeps its action); work done → finished. */
const siteWork = (s, d, id) => (s.units[id].fsm.life === 'CONSTRUCTING' && build.hasBuilder(s, id, d) ? finishSite(build.work(s, id, d).state, d, id) : { state: s, events: [] });

/** Healing out of combat at the turn start (SPEC §7): the HQ and medical vehicles in range; the HP write is combat's. */
const heal = (s, d, id) => {
  const amount = lifecycle.healAmount(s, d, id);
  if (!amount) return { state: s, events: [] };
  const members = lifecycle.healedMembers(s, d, id, amount), hp = members.reduce((n, m, i) => n + m.hp - s.units[id].members[i].hp, 0);
  return hp ? chain(s, [x => combat.setMembers(x, id, members), x => ({ state: x, events: [ev('Healed', { unit: id, hp })] })]) : { state: s, events: [] };
};

/** Per-unit hooks at the own turn start, in axis order (docs/unit-state.md §3). null: the axis has nothing to do yet. */
export const UNIT_TURN_START = Object.freeze([
  { axis: 'life', run: (s, d, rng, id) => chain(s, [x => siteWork(x, d, id), ifUnit(id, x => heal(x, d, id))]) },
  { axis: 'location', run: null },
  { axis: 'stance', run: (s, d, rng, id) => crew.crewTurnStart(s, id) },
  { axis: 'morale', run: (s, d, rng, id) => chain(s, [x => status.decaySuppression(x, id, d), x => status.clearMarks(x, id)]) },
  { axis: 'action', run: (s, d, rng, id) => (s.units[id].fsm.morale === 'RETREATING' ? retreatWalk(s, d, rng, id, true) : turn.refreshUnit(s, id, d)) },
  { axis: 'visibility', run: null },
  { axis: 'cooldowns', run: (s, d, rng, id) => skills.tickCooldowns(s, id) },
  { axis: 'supplies', run: (s, d, rng, id) => combat.restockAtHq(s, id, d) },
]);

/** Per-unit hooks at the own turn end: the reverse axis order. The turret swings back last (it reads engaged). */
export const UNIT_TURN_END = Object.freeze([
  { axis: 'visibility', run: (s, d, rng, id) => vision.visibilityTurnEnd(s, id, d) },
  { axis: 'action', run: (s, d, rng, id) => turn.actionTurnEnd(s, id) },
  { axis: 'morale', run: (s, d, rng, id) => status.engagedTurnEnd(s, id) },
  { axis: 'stance', run: (s, d, rng, id) => crew.crewTurnEnd(s, id) },
  { axis: 'location', run: null },
  { axis: 'life', run: (s, d, rng, id) => lifecycle.lifeTurnEnd(s, id) },
  { axis: 'turret', run: (s, d, rng, id) => movement.turretReturn(s, id, s.units[id].engaged) },
]);

/** Run hooks for every unit of a team (unit by unit, hooks in order); a unit removed on the way is skipped. */
function eachUnit(state, d, rng, team, hooks) {
  const ids = unitsOf(state, team).map(u => u.id);
  return chain(state, ids.flatMap(id => hooks.filter(h => h.run).map(h => ifUnit(id, x => h.run(x, d, rng, id)))));
}

/**
 * Side turn start in SPEC §2 order: strikes → status → capture tick → victory settlement → income.
 * status: the side's units run their turn-start hooks; the other side's units get their counter fire for this turn.
 * Phases with run null are filled by later systems (skills: pending strikes).
 */
export const SIDE_TURN_START = Object.freeze([
  { phase: 'strikes', run: null },
  { phase: 'status', run: (s, d, rng) => chain(s, [
    x => eachUnit(x, d, rng, x.match.side, UNIT_TURN_START),
    x => eachUnit(x, d, rng, enemyOf(x, x.match.side), [{ run: (y, dd, r, id) => turn.armCounter(y, id, dd) }]),
  ]) },
  { phase: 'capture', run: (s, d) => capture.captureTick(s, d, s.match.side) },
  { phase: 'mission', run: (s, d) => mission.missionTick(s, d) },
  { phase: 'victory', run: (s, d) => victory.settle(s, d, s.match.side) },
  { phase: 'income', run: (s, d) => chain(s, [x => economy.collectIncome(x, d, x.match.side), x => economy.researchTick(x, d, x.match.side)]) },
]);

/** The next side's turn begins: the clock moves, then the start phases. */
export function startTurn(state, d, rng) {
  return chain(state, [turn.openTurn, ...SIDE_TURN_START.filter(p => p.run).map(p => x => p.run(x, d, rng))]);
}

/** The side to move ends its turn: its units' turn-end hooks, then the clock closes the turn. */
export function endTurn(state, d, rng) {
  return chain(state, [x => eachUnit(x, d, rng, x.match.side, UNIT_TURN_END), turn.closeTurn]);
}
