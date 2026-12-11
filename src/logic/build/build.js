// Construction: rebuilding a destroyed HQ on its own footprint (2026-11-26), so a side never has more than one HQ, and
// squads building the structures on their CoH3 build menu that are units (bunkers, fighting positions, emplacements).
// Owns timers.build (work turns a site still needs). Sandbags, wire, tank traps and mines: fortify.js.
import { distance, fromKey, inside } from '../hex/index.js';
import { unitAt, putUnit } from '../state/index.js';
import { mapOf, isCollapsed, isUnbuilt, hexAt, structureAt } from '../terrain/index.js';
import { canAfford, priceOf, slotBuilding } from '../economy/index.js';
import { rankMods } from '../status/index.js';
import { canRepair } from '../lifecycle/index.js';

/**
 * The rebuild rule of a structure's kind (data/rules/terrain.json structures.<kind>.rebuild), or null. A tier site not yet
 * built takes its faction's building price and build turns (data/rules/production.json `build`, CoH3) and stands at full HP.
 */
export function rebuildOf(state, data, id) {
  const m = mapOf(state, data), r = data.rules.terrain.structures[m.structures[id]?.kind]?.rebuild ?? null;
  if (!r || !isUnbuilt(state, id)) return r;
  const slot = m.production.find(b => b.id === id), faction = state.teams[slot.team]?.faction;
  const spec = data.rules.production.factions[faction]?.buildings[slotBuilding(data, faction, slot.type)]?.build;
  return spec ? { ...r, cost: spec.cost, turns: spec.turns, hp_share: 1 } : r;
}

/** Map tier of a production slot ('t2a' → 2; the HQ 0). */
const tierOf = slot => (slot.type === 'hq' ? 0 : Number(slot.type[1]));

/** A tier site needs a standing own building of the tier below (T1 needs only the HQ), as in CoH3's tech tree. */
export function tierReady(state, data, id) {
  const m = mapOf(state, data), slot = m.production.find(b => b.id === id);
  if (!slot || tierOf(slot) <= 1) return true;
  return m.production.some(b => b.team === slot.team && tierOf(b) === tierOf(slot) - 1 && !isCollapsed(state, b.id));
}

/** Has rebuilding started (paid)? */
const started = (state, id) => (state.map.changes.structures[id]?.work ?? 0) > 0;

/**
 * Rebuild command: { unit, structure }. The side's own (or a neutral: a bridge) destroyed building of a rebuildable kind; a unit of a rebuild role
 * within 2 hexes of its footprint (SPEC §3 build range); the footprint clear of units; the cost in hand when work starts.
 */
export function validateRebuild(state, cmd, data) {
  const u = state.units[cmd.unit], s = mapOf(state, data).structures[cmd.structure], r = rebuildOf(state, data, cmd.structure);
  if (!s || !r || (s.team && s.team !== u.team)) return 'cannot_rebuild';   // a neutral structure (a bridge): either side
  if (!isCollapsed(state, cmd.structure)) return 'not_destroyed';
  if (!r.roles.includes(data.units.sbps[u.sbps].role)) return 'cannot_build';
  if (isUnbuilt(state, cmd.structure) && !tierReady(state, data, cmd.structure)) return 'needs_tier';
  const hexes = s.hexes.map(fromKey);
  if (!hexes.some(h => distance(u.pos, h) <= 2)) return 'too_far';
  if (hexes.some(h => unitAt(state, h))) return 'hex_occupied';
  return started(state, cmd.structure) || canAfford(state, u.team, r.cost) ? null : 'cannot_afford';
}

/**
 * RepairStructure { unit, structure } (legacy L6, 2026-12-11): a repairer squad mends a standing, damaged structure it could
 * rebuild (a rebuild rule; own or neutral) within repair.structure_range_hex; the route adds repair.structure_hp. → reason or null
 */
export function validateRepairStructure(state, cmd, data) {
  const u = state.units[cmd.unit], s = mapOf(state, data).structures[cmd.structure], cfg = data.balance.economy.repair;
  if (!canRepair(u, data) || u.kind !== 'squad' || u.fsm.life !== 'ACTIVE' || u.fsm.location !== 'ON_MAP') return 'cannot_repair';
  if (!s || !rebuildOf(state, data, cmd.structure) || (s.team && s.team !== u.team)) return 'bad_target';
  if (isCollapsed(state, cmd.structure)) return 'cannot_repair';
  const hp = state.map.changes.structures[cmd.structure]?.hp;
  if (hp == null || hp >= data.rules.terrain.structures[s.kind].hp) return 'not_damaged';
  return s.hexes.some(k => distance(u.pos, fromKey(k)) <= cfg.structure_range_hex) ? null : 'too_far';
}

/** The price to pay now: the rebuild cost when work starts, nothing after. */
export const rebuildCost = (state, data, id) => (started(state, id) ? {} : rebuildOf(state, data, id).cost);

/** Structure squads a unit can build: kind structure, source built, its entity on the unit's CoH3 build menu. */
export function buildable(unit, data) {
  const menu = data.units.sbps[unit.sbps].build?.menu || [];
  return Object.entries(data.units.sbps).filter(([, s]) => s.kind === 'structure' && s.source === 'built' && menu.includes(s.members[0]?.entity)).map(([id]) => id);
}

/**
 * Build command { unit, sbps, hex }: a structure on the unit's build menu, 1–2 hexes away (never its own hex), on open
 * ground with no unit, building or capture point (SPEC §3 build range), its price in hand. Later work needs no command
 * (hasBuilder: the site's turn start, 2026-11-30).
 */
export function validateBuild(state, cmd, data) {
  const u = state.units[cmd.unit];
  if (!buildable(u, data).includes(cmd.sbps)) return 'cannot_build';
  const d = cmd.hex && distance(u.pos, cmd.hex);
  if (!d || d > 2) return 'too_far';
  const t = hexAt(state, data, cmd.hex), points = new Set(mapOf(state, data).points.map(p => p.hex));
  if (!inside(cmd.hex, state.map.cols, state.map.rows) || t.oob || t.feature || t.ground.cost.infantry == null || structureAt(state, data, cmd.hex)
    || points.has(`${cmd.hex.c},${cmd.hex.r}`)) return 'bad_hex';
  if (unitAt(state, cmd.hex)) return 'hex_occupied';
  return canAfford(state, u.team, priceOf(cmd.sbps, data)) ? null : 'cannot_afford';
}

/** A new site: CoH3 build turns, the first one done by the placing builder (SPEC §3: a site starts at 50 % HP). */
export function startSite(state, siteId, data) {
  const u = state.units[siteId];
  return { state: putUnit(state, { ...u, timers: { ...u.timers, build: (data.units.sbps[u.sbps].build_turns ?? 1) - 1 } }), events: [] };
}

/** Own units on the map that could build this site and stand within 2 hexes of it (SPEC §3 build range). */
const builders = (state, site, data) => Object.values(state.units).filter(u => u.team === site.team && u.id !== site.id && u.fsm.life === 'ACTIVE'
  && u.fsm.location === 'ON_MAP' && distance(u.pos, site.pos) <= 2 && buildable(u, data).includes(site.sbps));

/** Does a builder stand by this site? */
export const hasBuilder = (state, siteId, data) => builders(state, state.units[siteId], data).length > 0;

/** One more turn of work on a site: the fastest builder by it does 1 turn × its veterancy build speed (CoH3 BUILD_RATE). */
export function work(state, siteId, data) {
  const u = state.units[siteId], speed = Math.max(1, ...builders(state, u, data).map(b => rankMods(b, data).build_speed ?? 1));
  return { state: putUnit(state, { ...u, timers: { ...u.timers, build: Math.max(0, u.timers.build - speed) } }), events: [] };
}

export const isBuilt = (state, siteId) => state.units[siteId]?.fsm.life === 'CONSTRUCTING' && state.units[siteId].timers.build <= 0;

/** Site HP: placed at half (SPEC §3: a site starts at 50 % HP); finishing adds the other half, keeping damage taken. */
export const siteMembers = (unit, data, finished) => unit.members.map(m => {
  const max = data.units.ebps[m.ebps].hp, half = Math.round(max / 2);
  return { ...m, hp: finished ? Math.min(max, m.hp + max - half) : half };
});
