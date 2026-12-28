// Which system handles each command, and the unit state machines every unit command must pass.
// A route only sequences the owning systems' functions (each writes only its own fields); it holds no rule itself.
//
// route: { validate(state, cmd, data) → reason | null, apply(state, cmd, data, rng) → { state, events, undoable? },
//          unit?: true (cmd.unit must be an own unit and every axis must permit cmd.type), undoable?: true }
// apply may return undoable: false when this run revealed something (a reaction fired), even on an undoable route.
import * as movement from '../movement/index.js';
import * as turn from '../turn/index.js';
import * as vision from '../vision/index.js';
import * as combat from '../combat/index.js';
import * as status from '../status/index.js';
import * as crew from '../crew/index.js';
import * as lifecycle from '../lifecycle/index.js';
import * as terrain from '../terrain/index.js';
import * as economy from '../economy/index.js';
import * as build from '../build/index.js';
import * as transport from '../transport/index.js';
import * as skills from '../skills/index.js';
import * as mission from '../mission/index.js';
import { spawnUnit } from '../state/index.js';
import { ev } from '../events/index.js';
import { MACHINES, chain, ifUnit, featureSteps, fire, orderStrike, counterFire, moveStep, finishSite, abandonGun } from './steps.js';
import { startTurn, endTurn, retreatWalk } from './phases.js';

export { MACHINES };

/** Garrison / Board: the same entry under two names (cmd.building or cmd.vehicle). */
function enterRoute(field) {
  const as = c => ({ ...c, into: c[field] });
  return {
    unit: true,
    validate: (s, c, d) => transport.validateEnter(s, as(c), d),
    apply(s, c, d) {
      const into = transport.containerOf(s, d, c[field]);
      return chain(s, [x => movement.place(x, c.unit, into.hexes[0]), x => transport.enter(x, c.unit, c[field], d),
        x => turn.spend(x, c.unit, { move: x.units[c.unit].budget.move })]);
    },
  };
}

const moveCost = (s, c, d) => movement.reachable(s, d, c.unit, { reverse: !!c.reverse }).get(`${c.to.c},${c.to.r}`)?.cost ?? 0;

export const ROUTES = {
  Move: {
    unit: true, undoable: true,
    validate: (s, c, d) => movement.validateMove(s, c, d) ?? crew.validateCrewMove(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Move', moveCost(s, c, d)),
    apply(s, c, d, rng) {
      let cost = 0;
      const reacted = { fired: 0, spotted: 0 };
      const out = chain(s, [
        x => { const m = movement.applyMove(x, c, d, moveStep(d, rng, x, x.units[c.unit].team, reacted)); cost = m.cost; return m; },
        ifUnit(c.unit, x => turn.spend(x, c.unit, { move: cost })),
        ifUnit(c.unit, x => vision.revealOnMove(x, c.unit)),
      ]);
      return { ...out, undoable: reacted.fired === 0 && reacted.spotted === 0 };   // no undo after it saw something new
    },
  },
  Turn: {
    unit: true, undoable: true,
    validate: (s, c, d) => movement.validateTurn(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Turn', movement.turnCost(s.units[c.unit], d, c.facing)),
    apply(s, c, d) {
      let cost = 0;
      return chain(s, [x => { const m = movement.applyTurn(x, c, d); cost = m.cost; return m; }, x => turn.spend(x, c.unit, { move: cost })]);
    },
  },
  Attack: {
    unit: true,
    validate: (s, c, d) => combat.canAttack(s, d, c.unit, c.target) ?? turn.budgetCheck(s.units[c.unit], 'Attack') ?? turn.reloadCheck(s.units[c.unit]),
    apply: (s, c, d, rng) => chain(s, [
      x => fire(x, d, rng, c.unit, c.target),
      x => turn.spend(x, c.unit, { action: 1, fired: true }),
      x => counterFire(x, d, rng, c.target, c.unit),
    ]),
  },
  AttackHex: {   // blind fire at a hex the side does not see: no target, so no counter fire (SPEC §5, §10)
    unit: true,
    validate: (s, c, d) => combat.canAttackHex(s, d, c.unit, c.hex) ?? turn.budgetCheck(s.units[c.unit], 'Attack') ?? turn.reloadCheck(s.units[c.unit]),
    apply: (s, c, d, rng) => chain(s, [
      x => fire(x, d, rng, c.unit, null, { weapons: combat.blindWeapons(x.units[c.unit], d), hex: c.hex, blind: !vision.isSoundRanged(x, d, x.units[c.unit].team, c.hex), own: true }),   // a sound-ranged hex: no blind penalty
      x => turn.spend(x, c.unit, { action: 1, fired: true }),
    ]),
  },
  AttackFeature: {
    unit: true,
    validate: (s, c, d) => combat.canAttackFeature(s, d, c.unit, c.target) ?? turn.budgetCheck(s.units[c.unit], 'Attack') ?? turn.reloadCheck(s.units[c.unit]),
    apply(s, c, d, rng) {
      const r = combat.resolveFeatureAttack(s, d, c.unit, c.target, rng);
      const out = chain(r.state, [...featureSteps(r.featureHits, d), x => vision.revealOnFire(x, c.unit, d), x => (vision.firedIndirect(d, r.events) ? vision.soundRange(x, d, c.unit) : { state: x, events: [] }), x => status.setEngaged(x, c.unit),
        x => turn.startReload(x, c.unit, d), x => turn.spend(x, c.unit, { action: 1, fired: true })]);
      return { state: out.state, events: [...r.events, ...out.events] };
    },
  },
  Emplace: {
    unit: true,
    validate: (s, c, d) => crew.validateEmplace(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Emplace'),
    apply: (s, c, d) => chain(s, [
      x => crew.emplace(x, c.unit, d),
      x => turn.spend(x, c.unit, { action: 1, move: d.balance.crew.emplace_spends_remaining_move ? x.units[c.unit].budget.move : 0 }),
    ]),
  },
  Pack: {
    unit: true,
    validate: (s, c, d) => crew.validatePack(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Pack'),
    apply: (s, c, d) => chain(s, [x => crew.pack(x, c.unit, d), x => turn.spend(x, c.unit, { action: 1 })]),
  },
  Hold: {
    unit: true,
    validate: (s, c, d) => turn.validateHold(s, c, d),
    apply: (s, c, d) => turn.hold(s, c.unit, d),
  },
  Retreat: {
    unit: true,
    validate: (s, c, d) => status.validateRetreat(s, c) ?? crew.validateCrewMove(s, c, d),
    apply: (s, c, d, rng) => chain(s, [x => status.startRetreat(x, c.unit), x => retreatWalk(x, d, rng, c.unit)]),
  },
  Recrew: {
    unit: true,
    validate: (s, c, d) => lifecycle.validateRecrew(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Recrew'),
    apply(s, c, d) {
      const men = lifecycle.recrewMembers(s, c.target, c.unit, d);
      return chain(s, [
        x => combat.setMembers(x, c.target, men.gun),
        x => combat.setMembers(x, c.unit, men.squad),
        x => lifecycle.recrew(x, c.target, c.unit, d),
        x => crew.resetStance(x, c.target),
        x => status.resetMorale(x, c.target),
        ifUnit(c.unit, x => turn.spend(x, c.unit, { action: 1 })),
      ]);
    },
  },
  /** { unit }: buy back one lost man near the own HQ (CoH3 price); spends the action. */
  Reinforce: {
    unit: true,
    validate: (s, c, d) => lifecycle.validateReinforce(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Reinforce'),
    apply: (s, c, d) => chain(s, [
      x => economy.pay(x, x.units[c.unit].team, lifecycle.reinforceCost(x.units[c.unit], d)),
      x => combat.setMembers(x, c.unit, lifecycle.reinforcedMembers(x, c.unit, d)),
      x => turn.spend(x, c.unit, { action: 1 }),
    ]),
  },
  Repair: {   // one critical first, else HP; the vehicle carries the repair mark (SPEC §7)
    unit: true,
    validate: (s, c, d) => lifecycle.validateRepair(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Repair'),
    apply: (s, c, d) => {
      const critical = s.units[c.target].criticals[0];
      return chain(s, [
        x => (critical ? lifecycle.fixCritical(x, c.target) : combat.setMembers(x, c.target, lifecycle.repairedMembers(x, c, d))),
        x => status.markRepaired(x, c.target),
        x => turn.spend(x, c.unit, { action: 1 }),
        x => ({ state: x, events: [ev('Repaired', { unit: c.target, by: c.unit, ...(critical ? { critical } : {}) })] }),
      ]);
    },
  },
  Abandon: {
    unit: true,
    validate: (s, c, d) => lifecycle.validateAbandon(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Abandon'),
    apply: (s, c, d) => abandonGun(s, d, c.unit),
  },
  ClearWreck: {
    unit: true,
    validate: (s, c, d) => lifecycle.validateClearWreck(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'ClearWreck'),
    apply: (s, c, d) => chain(s, [x => terrain.clearWreck(x, d, c.hex, c.unit), x => turn.spend(x, c.unit, { action: 1 })]),
  },
  /** { side, building, sbps, hex }: the new unit stands beside the building and acts at once (fresh budget, 2026-11-28). */
  Produce: {
    validate: (s, c, d) => economy.validateProduce(s, c, d),
    apply(s, c, d) {
      const paid = economy.pay(s, c.side, economy.priceOf(c.sbps, d));
      const born = spawnUnit(paid.state, { team: c.side, sbps: c.sbps, pos: c.hex, facing: movement.frontFacing(s, c.side, c.hex) }, d), ready = turn.refreshUnit(born.state, born.id, d);
      return { state: ready.state, events: [ev('UnitProduced', { unit: born.id, team: c.side, sbps: c.sbps, building: c.building }), ...ready.events] };
    },
  },
  /** { unit (supply vehicle), target }: one supply refills an adjacent own unit's ammo; no action spent. */
  Resupply: {
    unit: true,
    validate: (s, c, d) => combat.validateResupply(s, c, d),
    apply: (s, c, d) => combat.resupply(s, c, d),
  },
  /** { side, doctrine }: pick the side's doctrine (a CoH3 battlegroup), once per match, free. */
  ChooseDoctrine: {
    validate: (s, c, d) => economy.validateDoctrine(s, c, d),
    apply: (s, c, d) => economy.chooseDoctrine(s, c, d),
  },
  /** { side, building, research }: start research in a production building (data/rules/research.json); paid now. */
  Research: {
    validate: (s, c, d) => economy.validateResearch(s, c, d),
    apply: (s, c, d) => chain(s, [x => economy.pay(x, c.side, economy.researchOf(x, d, c.building, c.research).cost), x => economy.startResearch(x, c, d)]),
  },
  /** { unit, to }: a field conversion (data/rules/conversions.json); spends the action. */
  Convert: {
    unit: true,
    validate: (s, c, d) => economy.validateConvert(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Convert'),
    apply: (s, c, d) => chain(s, [
      x => economy.pay(x, x.units[c.unit].team, economy.conversionOf(d, x.units[c.unit].sbps, c.to).cost),
      x => combat.setMembers(x, c.unit, lifecycle.convertedMembers(x, c.unit, c.to, d)),
      x => lifecycle.convert(x, c.unit, c.to),
      x => turn.spend(x, c.unit, { action: 1 }),
    ]),
  },
  /** { unit, structure }: one turn of rebuilding work on the side's destroyed HQ; paid when work starts. */
  Rebuild: {
    unit: true,
    validate: (s, c, d) => build.validateRebuild(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Rebuild'),
    apply: (s, c, d) => chain(s, [
      x => economy.pay(x, x.units[c.unit].team, build.rebuildCost(x, d, c.structure)),
      x => terrain.rebuildStructure(x, d, c.structure, build.rebuildOf(x, d, c.structure), c.unit),
      x => turn.spend(x, c.unit, { action: 1 }),
    ]),
  },
  /** { unit, upgrade }: buy a CoH3 squad upgrade (weapon kit, mounted gun, weapon swap, stats …); its XP grant; spends the action. */
  Upgrade: {
    unit: true,
    validate: (s, c, d) => economy.validateUpgrade(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Upgrade'),
    apply: (s, c, d) => chain(s, [
      x => economy.pay(x, x.units[c.unit].team, d.units.upgrade[c.upgrade].cost ?? {}),
      x => combat.addUpgrade(x, c.unit, c.upgrade, d),
      x => status.upgradeXp(x, c.unit, c.upgrade, d),
      x => turn.spend(x, c.unit, { action: 1 }),
    ]),
  },
  /** { unit, ability, hex | target }: an ability fires its weapon (a unit target fires back) or lays smoke; paid, spends the action, then cools down. */
  UseSkill: {
    unit: true,
    validate: (s, c, d) => skills.validateUseSkill(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'UseSkill'),
    apply: (s, c, d, rng) => chain(s, [
      x => economy.pay(x, x.units[c.unit].team, skills.abilityCost(x.units[c.unit], d.units.ability[c.ability], d)),
      x => (skills.isSmoke(d, c.ability) ? terrain.placeSmoke(x, skills.smokeHexes(x, c, d), d.balance.vision.smoke_turns)
        : skills.isDelayed(d, c.ability) ? orderStrike(x, d, c)   // lands at the side's next turn start (SPEC §10)
          : fire(x, d, rng, c.unit, c.target ?? null, skills.useOf(x, c, d))),
      ifUnit(c.unit, x => skills.startCooldown(x, c.unit, c.ability, d)),
      ifUnit(c.unit, x => turn.spend(x, c.unit, { action: 1, fired: true })),
      x => (c.target ? counterFire(x, d, rng, c.target, c.unit) : { state: x, events: [] }),
    ]),
  },
  /** { unit, sbps, hex }: place a structure site (paid, the first turn of work); the rest happens at the side's turn starts. */
  Build: {
    unit: true,
    validate: (s, c, d) => build.validateBuild(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Build'),
    apply(s, c, d) {
      const u = s.units[c.unit];
      const born = spawnUnit(economy.pay(s, u.team, economy.priceOf(c.sbps, d)).state, { team: u.team, sbps: c.sbps, pos: c.hex, facing: u.facing }, d), site = born.id;
      const out = chain(born.state, [x => lifecycle.startConstruction(x, site, c.unit), x => combat.setMembers(x, site, build.siteMembers(x.units[site], d, false)),
        x => build.startSite(x, site, d), x => finishSite(x, d, site), x => turn.spend(x, c.unit, { action: 1 })]);
      return { state: out.state, events: [ev('UnitCreated', { unit: site, from: c.unit }), ...out.events] };
    },
  },
  /** { unit, kind, hex }: sandbags, wire, tank traps or a mine, placed at once (data/balance/fortify.json, SPEC §3). */
  Sweep: {   // a mine the side's detectors show, cleared (SPEC §3)
    unit: true,
    validate: (s, c, d) => build.validateSweep(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Sweep'),
    apply: (s, c) => chain(terrain.removeMine(s, c.hex).state, [
      x => turn.spend(x, c.unit, { action: 1 }),
      x => ({ state: x, events: [ev('MineCleared', { unit: c.unit, hex: { ...c.hex } })] }),
    ]),
  },
  RepairStructure: {   // +repair.structure_hp to a standing structure (SPEC §7)
    unit: true,
    validate: (s, c, d) => build.validateRepairStructure(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'RepairStructure'),
    apply: (s, c, d) => chain(s, [
      x => terrain.repairStructure(x, d, c.structure, d.balance.economy.repair.structure_hp, c.unit),
      x => turn.spend(x, c.unit, { action: 1 }),
    ]),
  },
  Fortify: {
    unit: true,
    validate: (s, c, d) => build.validateFortify(s, c, d) ?? turn.budgetCheck(s.units[c.unit], 'Fortify'),
    apply(s, c, d) {
      const u = s.units[c.unit];
      return chain(economy.pay(s, u.team, d.balance.fortify.kinds[c.kind].cost).state, [
        x => terrain.placeFortification(x, d, c.hex, c.kind, u.team, build.fortifyEdges(u, c.hex)),
        x => turn.spend(x, c.unit, { action: 1 }),
        x => ({ state: x, events: [ev('Fortified', { unit: c.unit, kind: c.kind, hex: { ...c.hex } })] }),
      ]);
    },
  },
  /** { unit, building } / { unit, vehicle }: go inside a building or an own transport / position; ends the move. */
  Garrison: enterRoute('building'),
  Board: enterRoute('vehicle'),
  /** { unit, hex? }: step out beside the building or transport; one move point. */
  Exit: {
    unit: true,
    validate: (s, c, d) => transport.validateExit(s, c, d),
    apply(s, c, d) {
      const hex = transport.exitHex(s, d, c.unit, c.hex);
      return chain(s, [x => transport.leave(x, c.unit), x => movement.place(x, c.unit, hex), x => turn.spend(x, c.unit, { move: 1 })]);
    },
  },
  /** { unit (the transport) }: every passenger out where there is room. */
  Unload: {
    unit: true,
    validate: (s, c) => transport.validateUnload(s, c),
    apply(s, c, d) {
      return chain(s, transport.passengers(s, c.unit).map(p => x => {
        const hex = transport.exitHex(x, d, p.id);
        return hex ? chain(x, [y => transport.leave(y, p.id), y => movement.place(y, p.id, hex)]) : { state: x, events: [] };
      }));
    },
  },
  EndTurn: {
    apply: (s, c, d, rng) => chain(s, [x => endTurn(x, d, rng), x => startTurn(x, d, rng)]),
  },
  /** The first turn: { type: 'StartMatch', side: null } (no side moves before it); a mission's deployment ends here. */
  StartMatch: {
    validate: s => (s.match.side == null ? null : 'already_started'),
    apply: (s, c, d, rng) => chain(s, [mission.endDeployment, x => startTurn(x, d, rng)]),
  },
  /** Mission deployment { side: null, sbps, hex }: buy an allowed unit and place it in the deploy area (undo takes it back). */
  Deploy: {
    undoable: true,
    validate: (s, c, d) => mission.validateDeploy(s, c, d),
    apply: (s, c, d) => mission.deploy(s, c, d),
  },
};
