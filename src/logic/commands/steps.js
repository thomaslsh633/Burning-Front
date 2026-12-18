// Shared step sequences for routes and turn phases: an attack with all its consequences, counter fire and the overwatch
// reaction. Like the routes, these only sequence the owners' functions; every rule is in the owning system.
import * as turn from '../turn/index.js';
import * as vision from '../vision/index.js';
import * as combat from '../combat/index.js';
import * as status from '../status/index.js';
import * as crew from '../crew/index.js';
import * as lifecycle from '../lifecycle/index.js';
import * as build from '../build/index.js';
import * as terrain from '../terrain/index.js';
import * as transport from '../transport/index.js';
import * as movement from '../movement/index.js';
import { permits } from '../fsm/index.js';
import * as skills from '../skills/index.js';
import { spawnUnit } from '../state/index.js';
import { ev } from '../events/index.js';

/** Unit axes in hierarchy order: lifecycle first (docs/unit-state.md §3). */
export const MACHINES = [lifecycle.LIFE, transport.LOCATION, crew.STANCE, status.MORALE, turn.ACTION, vision.VISIBILITY];

const NONE = s => ({ state: s, events: [] });

/** Run steps in order; each gets the state the previous one returned. */
export function chain(state, steps) {
  let s = state;
  const events = [];
  for (const step of steps) { const r = step(s); s = r.state; events.push(...r.events); }
  return { state: s, events };
}

/** A step that runs only while the unit still exists (it may die in a reaction). */
export const ifUnit = (id, step) => x => (x.units[id] ? step(x) : NONE(x));

/** A site whose work is done: full HP (damage kept), then active (logic/build, combat, lifecycle). */
export const finishSite = (state, d, id) => (build.isBuilt(state, id)
  ? chain(state, [y => combat.setMembers(y, id, build.siteMembers(y.units[id], d, true)), y => lifecycle.finishConstruction(y, id)]) : NONE(state));

/** The crew leaves its gun: the living crew steps beside it as its own unit, the gun stays DECREWED. → { state, events, crew } */
export function abandonGun(state, d, id) {
  const u = state.units[id], { gun, crew: men } = lifecycle.splitCrew(state, id, d);
  const born = spawnUnit(state, { team: u.team, sbps: u.sbps, pos: lifecycle.freeNeighbour(state, d, id), facing: u.facing, members: men }, d);
  const out = chain(born.state, [x => combat.setMembers(x, id, gun), x => turn.exhaust(x, id), x => lifecycle.abandon(x, id)]);
  return { state: out.state, events: [ev('UnitCreated', { unit: born.id, from: id }), ...out.events], crew: born.id };
}

/** Feature hits from combat → terrain damage; a collapsing building kills its garrison (lifecycle). */
export const featureSteps = (hits, d) => hits.map(h => x => {
  if (h.edge) return terrain.damageEdge(x, d, h.edge[0], h.edge[1], h);
  const r = terrain.damageHex(x, d, h.hex, h);
  if (!r.collapsed) return r;
  const k = lifecycle.killGarrison(r.state, d, r.garrison);
  return { state: k.state, events: [...r.events, ...k.events] };
});

const hpOf = u => (u ? u.members.reduce((a, m) => a + m.hp, 0) : 0);

/**
 * One attack and everything it causes: damage (combat), suppression and XP (status), criticals and deaths (lifecycle),
 * map damage (terrain), the attacker revealed (vision) and engaged (status). The budget is the caller's. use: an ability (logic/skills).
 */
export function fire(state, d, rng, attackerId, targetId, use = null) {
  const before = Object.fromEntries(Object.values(state.units).map(u => [u.id, hpOf(u)]));
  const r = combat.resolveAttack(state, d, attackerId, targetId, rng, use);
  const hit = Object.keys(before).filter(id => hpOf(r.state.units[id]) < before[id]);
  const team = (use?.shooter ?? state.units[attackerId]).team, landing = !!use?.landing;
  const enemyLoss = hit.filter(id => state.units[id].team && state.units[id].team !== team)   // no XP for ownerless guns
    .reduce((xp, id) => xp + status.xpFor(state.units[id], before[id] - hpOf(r.state.units[id]), d), 0);
  const out = chain(r.state, [
    ...Object.entries(r.suppression).map(([id, pts]) => x => status.applySuppression(x, id, pts, d)),
    x => lifecycle.applyCriticals(x, r.criticals),
    ...featureSteps(r.featureHits, d),
    ifUnit(attackerId, x => status.gainXp(x, attackerId, enemyLoss, d)),
    ifUnit(attackerId, x => combat.raiseRankHp(x, attackerId, state.units[attackerId].rank, d)),
    ...hit.map(id => ifUnit(id, x => lifecycle.checkDeaths(x, id, d))),
    x => strandedSteps(x, state, d),
    ...(landing ? [] : firedSteps(attackerId, d, vision.firedIndirect(d, r.events))),   // a delayed barrage was revealed and marked when it fired
    x => (use && !use.own ? NONE(x) : turn.startReload(x, attackerId, d)),   // an ability has its own cooldown
  ]);
  return { state: out.state, events: [...r.events, ...out.events] };
}

/** The shooter has fired: revealed, its hex sound-ranged after indirect fire (counter-battery), engaged. */
const firedSteps = (id, d, indirect) => [
  ifUnit(id, x => vision.revealOnFire(x, id, d)),
  ifUnit(id, x => (indirect ? vision.soundRange(x, d, id) : NONE(x))),   // counter-battery mark
  x => status.setEngaged(x, id),
];

/** A delayed barrage fired (UseSkill): its shells are on their way; the unit is revealed and marked as if it had fired. */
export function orderStrike(state, d, cmd) {
  const o = skills.orderStrike(state, cmd, d), out = chain(o.state, firedSteps(cmd.unit, d, true));   // a barrage is indirect fire
  return { state: out.state, events: [...o.events, ...out.events] };
}

/** Side turn start: the side's delayed barrages land (SPEC §10), each as its shooter fired it, then are cleared. */
export function landStrikes(state, d, rng) {
  const side = state.match.side;
  return chain(state, [...skills.strikesOf(state, side).map(st => x => fire(x, d, rng, st.unit, null, skills.strikeUse(st, d))), x => skills.clearStrikes(x, side)]);
}

/**
 * Passengers of a transport (or position) that was just destroyed get out beside its wreck, keeping CoH3's
 * percent_unload_on_death share of their models; with no room outside, or no one left, they are gone.
 * before: the state before the attack (the dead transport's hold is read there).
 */
function strandedSteps(state, before, d) {
  return chain(state, transport.stranded(state).map(p => x => {
    const share = d.units.ebps[before.units[p.container]?.members[0]?.ebps]?.hold?.survive_share ?? 0.5;
    const hex = transport.exitHex(x, d, p.id);
    if (!hex) return lifecycle.remove(x, d, p.id, null);
    return chain(x, [y => combat.setMembers(y, p.id, transport.survivors(y.units[p.id], share)), y => transport.leave(y, p.id),
      y => movement.place(y, p.id, hex), y => lifecycle.checkDeaths(y, p.id, d)]);
  }));
}

/**
 * Counter fire (SPEC §4): the unit that was attacked fires back once per enemy turn if every axis permits it (not
 * retreating, set up, active), it has its counter left, is not reloading and can attack the attacker from where it stands.
 */
export function counterFire(state, d, rng, unitId, attackerId) {
  const u = state.units[unitId];
  if (!u || !state.units[attackerId] || !permits(MACHINES, u, 'Counter').ok || turn.counterCheck(u) || turn.reloadCheck(u)
    || combat.canAttack(state, d, unitId, attackerId)) return NONE(state);
  const out = chain(state, [x => fire(x, d, rng, unitId, attackerId), x => turn.spendCounter(x, unitId)]);
  return { state: out.state, events: [ev('CounterFired', { unit: unitId, target: attackerId }), ...out.events] };
}

/**
 * The onStep hook for a move (movement.applyMove): every enemy MG on overwatch that can see and hit the mover fires once
 * (no counter fire); the move stops when the mover dies or is pinned (data/balance/turn.json). reacted.fired counts shots.
 */
/**
 * Move step (playtest 2026-12-11): overwatch fires first; then a mover that sees an enemy its side did not see when the
 * move began stops there (the rest of its move is kept). reacted.spotted counts such stops.
 */
export const moveStep = (d, rng, start, side, reacted) => {
  const seen = vision.visibleHexes(start, d, side);
  const known = new Set(Object.values(start.units).filter(e => e.team && e.team !== side && vision.canSee(start, d, side, e, seen)).map(e => e.id));
  const fire = overwatchStep(d, rng, reacted);
  return (state, moverId) => {
    const r = fire(state, moverId), u = r.state.units[moverId];
    if (r.stop || !u) return r;
    const spotted = Object.values(r.state.units).some(e => e.team && e.team !== u.team && e.fsm.life === 'ACTIVE' && !known.has(e.id) && vision.unitSees(r.state, d, u, e));
    if (spotted) reacted.spotted++;
    return { ...r, stop: spotted };
  };
};

/** An enemy mine on the hex the mover just entered goes off (SPEC §3 fortify): the mover stops there. null: no mine. */
function mineStep(state, d, moverId) {
  const u = state.units[moverId], mine = u && terrain.mineAt(state, u.pos), blast = d.balance.fortify.kinds.mine?.blast;
  if (!mine || mine.team === u.team || !blast) return null;
  const out = chain(state, [
    x => terrain.removeMine(x, u.pos),
    x => combat.setMembers(x, moverId, combat.mineMembers(x.units[moverId], blast)),
    x => (u.kind === 'vehicle' && blast.critical ? lifecycle.applyCriticals(x, [{ unit: moverId, critical: blast.critical }]) : NONE(x)),
    x => lifecycle.checkDeaths(x, moverId, d),
  ]);
  return { state: out.state, events: [ev('MineExploded', { unit: moverId, hex: { ...u.pos } }), ...out.events], stop: true };
}

export const overwatchStep = (d, rng, reacted = { fired: 0 }) => (state, moverId) => {
  const mine = mineStep(state, d, moverId);
  if (mine) { reacted.fired++; return mine; }   // a move that set off a mine cannot be undone
  const ids = turn.overwatchers(state, d, moverId);
  if (!ids.length) return { state, events: [], stop: false };
  const out = chain(state, ids.map(id => ifUnit(moverId, x => {
    reacted.fired++;
    return chain(x, [x2 => fire(x2, d, rng, id, moverId), x2 => turn.overwatchFired(x2, id, moverId)]);
  })));
  return { ...out, stop: turn.stopsMover(out.state, d, moverId) };
};
