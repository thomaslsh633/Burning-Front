// Computer player, tactical layer (D5-1, docs/game-design.md §10): each unit scores what it can do with the same rule
// functions the player's previews use, and does the best — retreat when badly hurt and under pressure, attack the target
// with the best expected HP loss for its value, set a team weapon up facing an enemy in range, move to the reachable hex
// that best trades progress toward its goal, cover, enemy fire and a shot from there, or hold (overwatch); repairers fix own vehicles
// and structures in reach and walk to damaged vehicles; sweepers clear found mines; builders rebuild fallen bridges and fortify own
// points while no enemy is seen; bridges with an enemy on them are blown; mortars fire blind at unseen enemy points; a unit that must
// reach a place itself (an escorted unit) moves first and counts progress more. It sees only
// what its side sees (vision). Goals: in capture mode the nearest point it does not own, a mission's player side its
// primary objectives, otherwise the seen enemy; a mission's computer side follows its groups' orders (hold, defend an
// area, attack toward an area and seen enemies; D5-2), a unit with no group holds where it stands. Weights in
// data/balance/ai.json. Squads capture crewless guns close by; vehicles tow heavy guns (2026-12-06). It returns commands;
// the caller applies them (aiTurn yields one at a time on the fresh state).
import { validate } from '../commands/index.js';
import { previewAttack, firingWeapons, weaponRange, arcOf, blindWeapons } from '../combat/index.js';
import { reachable, frontFacing } from '../movement/index.js';
import { visibleHexes, canSee, receivesCover, soundHexes } from '../vision/index.js';
import { unitValue, fullHp } from '../status/index.js';
import { producers, offers, priceOf, canAfford, doctrinesOf, grossIncome, slotBuilding } from '../economy/index.js';
import { unitsOf, enemyOf } from '../state/index.js';
import { mapOf, isUnbuilt, isCollapsed, hexCover, mineKeys, structureAt } from '../terrain/index.js';
import { rebuildOf, tierReady, fortifyKinds, canSweep, detectedMines } from '../build/index.js';
import { abilitiesOf, isSmoke, useOf, isDelayed } from '../skills/index.js';
import { orderOf } from '../mission/index.js';
import { validateCrewMove, towedOnly } from '../crew/index.js';
import { passengers, validateEnter } from '../transport/index.js';
import { validateRecrew, canRepair } from '../lifecycle/index.js';
import { distance, direction, fromKey, neighbour, neighbours, key, arcContains } from '../hex/index.js';

const seenCache = new WeakMap();   // state → { team: { hexes, enemies } }: a turn asks the same state many times
function seenBy(state, data, team) {
  let memo = seenCache.get(state);
  if (!memo) seenCache.set(state, (memo = {}));
  return (memo[team] ??= { hexes: visibleHexes(state, data, team) });
}
/** Enemy units the team sees now (no hidden information). */
function seenEnemies(state, data, team) {
  const m = seenBy(state, data, team);
  return (m.enemies ??= Object.values(state.units).filter(u => u.team && u.team !== team && u.fsm.life === 'ACTIVE' && u.fsm.location !== 'LOADED' && canSee(state, data, team, u, m.hexes)));
}

/** Crewless guns the team sees within capture_range that this unit could recrew once next to them, nearest first. */
function prizesFor(state, data, team, u) {
  const range = data.balance.ai.team_weapon.capture_range, guns = Object.values(state.units).filter(g => g.fsm.life === 'DECREWED' && distance(g.pos, u.pos) <= range);
  return guns.filter(g => seenBy(state, data, team).hexes.has(key(g.pos)) && [null, 'too_far'].includes(validateRecrew(state, { unit: u.id, target: g.id }, data)))
    .sort((a, b) => distance(a.pos, u.pos) - distance(b.pos, u.pos));
}

const goalDistance = (goals, h) => (goals?.length ? Math.min(...goals.map(g => distance(g, h))) : 0);
/** Own vehicles that can take this gun aboard (room, a hold for heavy weapons), wherever they stand. */
const carriersFor = (state, data, team, g) => unitsOf(state, team).filter(v => v.kind === 'vehicle' && v.fsm.location === 'ON_MAP'
  && [null, 'too_far', 'no_move_left'].includes(validateEnter(state, { unit: g.id, into: v.id }, data)));
/** A heavy gun (its crew cannot move it) packed and waiting for a tow: no enemy in sight, its goal past pack_goal_distance. */
const waitsForTow = (state, data, team, g) => g.kind === 'team_weapon' && g.fsm.life === 'ACTIVE' && g.fsm.stance === 'MOBILE' && g.fsm.location === 'ON_MAP'
  && towedOnly(g, data) && !seenEnemies(state, data, team).length && goalDistance(goalOf(state, data, team, g), g.pos) > data.balance.ai.team_weapon.pack_goal_distance;

/** The longest reach of the unit's weapons now, in hexes. */
export const maxRange = (unit, data) => Math.max(0, ...firingWeapons(unit, data).map(w => (w.weapon.attack?.range_hex ? weaponRange(unit, w, data) : 0)));
const hpShare = (u, data) => { const max = fullHp(u, data); return max ? u.members.reduce((n, m) => n + m.hp, 0) / max : 0; };

/** Where the team's units head (hexes), or null to hold where they stand. */
export function goalsOf(state, data, team) {
  const seen = seenEnemies(state, data, team), enemies = seen.map(e => e.pos), m = state.mission && data.missions?.[state.mission.id];
  if (m) {
    if (m.player !== team) return null;   // a mission's defender holds (group orders give it more, D5-2)
    const want = m.objectives.filter(o => o.primary && state.mission.objectives[o.id] === 'active');
    const hexes = want.flatMap(o => (o.area ? m.areas[o.area].map(fromKey) : o.point ? [fromKey(mapOf(state, data).points.find(p => p.id === o.point).hex)]
      : seen.filter(e => (o.targets ?? []).includes(e.id)).map(e => e.pos)));
    return hexes.length ? hexes : enemies;
  }
  if (state.match.mode === 'capture') {
    const points = mapOf(state, data).points.filter(p => state.points.find(x => x.id === p.id)?.owner !== team).map(p => fromKey(p.hex));
    if (points.length) return points;
  }
  return enemies.length ? enemies : [state.teams[enemyOf(state, team)]?.rally].filter(Boolean);
}

const canCapture = (sbps, data) => data.units.sbps[sbps].capture?.rate > 0;

/**
 * Where one unit heads: its group's order (a mission's computer side), else its team's goals — except, in capture mode, a
 * unit that cannot capture (most vehicles), which heads for seen enemies, else the enemy's points, else the enemy's rally.
 */
export function goalOf(state, data, team, u) {
  const o = orderOf(state, data, u.id);
  if (!o && !state.mission && state.match.mode === 'capture' && !canCapture(u.sbps, data)) {
    const enemy = enemyOf(state, team), seen = seenEnemies(state, data, team).map(e => e.pos);
    const theirs = mapOf(state, data).points.filter(p => state.points.find(x => x.id === p.id)?.owner === enemy).map(p => fromKey(p.hex));
    return seen.length ? seen : theirs.length ? theirs : [state.teams[enemy]?.rally].filter(Boolean);
  }
  if (!o) return goalsOf(state, data, team);
  if (o.order === 'hold') return null;
  const area = o.area.map(fromKey);
  return o.order === 'attack' ? [...area, ...seenEnemies(state, data, team).map(e => e.pos)] : area;
}

/**
 * The best attack, with the unit's weapons or one of its weapon abilities (grenades, anti-tank grenades, satchels; a hex
 * ability aimed at the enemy's hex): expected HP loss share × target value / 100 + kills × kill_bonus, + point_bonus when
 * the target stands in a capture point's zone (cheap squads holding points are what decide capture mode), at least min_score.
 * A delayed barrage (lands next turn) counts × delayed_factor unless the target cannot walk away (stays).
 */
/** Will the unit still be on its hex next turn? Structures, team weapons set up or setting up, garrisons. */
const stays = u => u.kind === 'structure' || u.fsm.stance !== 'MOBILE' || u.fsm.location === 'GARRISONED';

function bestAttack(state, data, u, enemies) { return bestAttackOf(state, data, u, enemies)?.cmd ?? null; }

function bestAttackOf(state, data, u, enemies, withSkills = true) {
  const w = data.balance.ai.attack, zones = new Set(mapOf(state, data).points.flatMap(pt => pt.zone ?? [pt.hex]));
  const skills = withSkills ? abilitiesOf(u, data).filter(a => !isSmoke(data, a) && data.units.ability[a].target !== 'self') : [];
  let best = null;
  for (const e of enemies) for (const cmd of [{ type: 'Attack', side: u.team, unit: u.id, target: e.id },
    ...skills.map(a => ({ type: 'UseSkill', side: u.team, unit: u.id, ability: a, ...(data.units.ability[a].target === 'unit' ? { target: e.id } : { hex: e.pos }) }))]) {
    if (validate(state, cmd, data)) continue;
    const p = previewAttack(state, data, u.id, e.id, cmd.ability ? useOf(state, cmd, data) : null), max = fullHp(e, data);
    const late = cmd.ability && isDelayed(data, cmd.ability) && !stays(e) ? w.delayed_factor : 1;
    const score = late * ((max ? p.hpLoss.reduce((a, b) => a + b, 0) / max : 0) * unitValue(e, data) / 100 + p.expectedKills * w.kill_bonus + (zones.has(key(e.pos)) ? w.point_bonus : 0));
    if (score >= w.min_score && (!best || score > best.score)) best = { cmd, score };
  }
  return best;
}

/**
 * Close in before firing (D6, 2026-12-08): a squad or vehicle that could fire now moves first when a reachable hex nearer its
 * target gives a weapon attack on it worth advance_gain × the best attack from here, moving-accuracy penalty included
 * (rifles that lose accuracy with range, SMGs, tank guns walk into their near band; flat-accuracy rifles stay). Of the
 * hexes worth it, the one with the best cover and fewest enemies in range.
 */
function closeIn(state, data, u, enemies) {
  if (u.kind === 'team_weapon' || u.fsm.stance !== 'MOBILE' || u.container || u.budget.moved || u.budget.fired || u.budget.move <= 0 || u.budget.action <= 0) return null;
  const here = bestAttackOf(state, data, u, enemies);
  if (!here) return null;
  const target = state.units[here.cmd.target ?? enemies.find(e => key(e.pos) === key(here.cmd.hex))?.id];
  if (!target) return null;
  const w = data.balance.ai.move, cover = receivesCover(u, data), reach = enemies.map(e => ({ pos: e.pos, range: maxRange(e, data) }));
  const safety = h => (cover ? w.cover[hexCover(state, data, h)] ?? 0 : 0) - w.threat * reach.filter(e => distance(e.pos, h) <= e.range).length;
  let best = null;
  for (const [k, v] of reachable(state, data, u.id)) {
    const h = fromKey(k);
    if (!v.stop || k === key(u.pos) || distance(h, target.pos) >= distance(u.pos, target.pos)) continue;
    const there = { ...state, units: { ...state.units, [u.id]: { ...u, pos: h, budget: { ...u.budget, moved: true } } } };
    const a = bestAttackOf(there, data, there.units[u.id], [target], false);
    if (!a || a.score < here.score * w.advance_gain) continue;   // of the hexes worth it, the safest (cover, fewer enemies in range)
    const s = safety(h);
    if (!best || s > best.s || (s === best.s && a.score > best.score)) best = { h, s, score: a.score };
  }
  if (!best) return null;
  const cmd = { type: 'Move', side: u.team, unit: u.id, to: best.h };
  return validate(state, cmd, data) ? null : cmd;
}

/**
 * The side's tier sites its engineers can build now (D6): not built, the tier below standing; started ones first, then by
 * tier. → [{ b: map production slot, r: build rule, started }]
 */
function sitesOf(state, data, team) {
  const m = mapOf(state, data), faction = state.teams[team].faction, kind = b => slotBuilding(data, faction, b.type);
  const standing = new Set(m.production.filter(b => b.team === team && !isCollapsed(state, b.id)).map(kind));   // a second copy of a building it has: not worth it
  return m.production.filter(b => b.team === team && isUnbuilt(state, b.id) && tierReady(state, data, b.id) && !standing.has(kind(b)))
    .map(b => ({ b, r: rebuildOf(state, data, b.id), started: (state.map.changes.structures[b.id].work ?? 0) > 0 }))
    .sort((x, y) => y.started - x.started || x.b.type.localeCompare(y.b.type))
    .filter((x, i, all) => all.findIndex(y => kind(y.b) === kind(x.b)) === i);   // one site per building (map slots can share one)
}

/** Hexes beside a site's footprint (the footprint must stay clear while it is built). */
const siteSides = b => b.hexes.flatMap(k => neighbours(fromKey(k))).filter(h => !b.hexes.includes(key(h)));

/** The site this unit should build: one it is a builder for, under way or paid for now. */
const siteFor = (state, data, team, u) => sitesOf(state, data, team).find(x => x.r?.roles.includes(data.units.sbps[u.sbps].role) && (x.started || canAfford(state, team, x.r.cost)));

/** A fallen neutral bridge (a deck structure) this builder could rebuild, within bridge.rebuild_range, nearest first. → map structure or null */
function bridgeFor(state, data, team, u) {
  const w = data.balance.ai.bridge, rules = data.rules.terrain.structures;
  return Object.entries(mapOf(state, data).structures).map(([id, s]) => ({ id, ...s }))
    .filter(s => !s.team && rules[s.kind].deck && isCollapsed(state, s.id) && rebuildOf(state, data, s.id)?.roles.includes(data.units.sbps[u.sbps].role)
      && ((state.map.changes.structures[s.id].work ?? 0) > 0 || canAfford(state, team, rebuildOf(state, data, s.id).cost))
      && Math.min(...s.hexes.map(k => distance(fromKey(k), u.pos))) <= w.rebuild_range)
    .sort((a, b) => Math.min(...a.hexes.map(k => distance(fromKey(k), u.pos))) - Math.min(...b.hexes.map(k => distance(fromKey(k), u.pos))))[0] ?? null;
}

/** Blow a standing bridge a seen enemy stands on (its fall takes them down); weakOnly: only one down to bridge.finish_share of its HP. */
function bridgeShot(state, data, team, u, enemies, weakOnly) {
  const w = data.balance.ai.bridge;
  for (const e of enemies) {
    const s = structureAt(state, data, e.pos);
    if (!s?.def.deck || (weakOnly && s.hp > s.def.hp * w.finish_share)) continue;
    const cmd = { type: 'AttackFeature', side: team, unit: u.id, target: { hex: e.pos } };
    if (!validate(state, cmd, data)) return cmd;
  }
  return null;
}

/**
 * Field work while no enemy is in sight (2026-12-11): a builder near an own capture point (fortify.point_range) lays a mine
 * just outside the point toward the enemy's rally (munitions above munition_reserve, at most max_mines on the map), else
 * sandbags on a zone hex between it and the enemy (at most sandbags_per_point placed sandbag edges touching the zone).
 */
function fortifyFor(state, data, team, u) {
  const w = data.balance.ai.fortify, kinds = fortifyKinds(u, data), rally = state.teams[enemyOf(state, team)]?.rally;
  if (!kinds.length || !rally) return null;
  const ok = cmd => (validate(state, cmd, data) ? null : cmd), toRally = h => distance(h, rally);
  const points = mapOf(state, data).points.filter(p => state.points.find(x => x.id === p.id)?.owner === team && distance(fromKey(p.hex), u.pos) <= w.point_range);
  const mine = data.balance.fortify.kinds.mine;
  const mines = kinds.includes('mine') && mineKeys(state, team).length < w.max_mines && (state.teams[team].resources.munition ?? 0) >= (mine.cost.munition ?? 0) + w.munition_reserve;
  for (const p of points) {
    const zone = new Set(p.zone ?? [p.hex]), rim = [...zone].flatMap(k => neighbours(fromKey(k))).filter(h => !zone.has(key(h)));
    if (mines) {
      for (const h of rim.filter(h => toRally(h) < toRally(fromKey(p.hex))).sort((a, b) => toRally(a) - toRally(b))) {
        const c = ok({ type: 'Fortify', side: team, unit: u.id, kind: 'mine', hex: h });
        if (c) return c;
      }
    }
    const bags = Object.keys(state.map.changes.segments).filter(k => k.startsWith('placed:') && state.map.changes.segments[k].kind === 'sandbag_row'
      && [...zone].some(z => k.slice(7).startsWith(`${z},`))).length;
    if (kinds.includes('sandbag_row') && bags < w.sandbags_per_point) {
      for (const h of [...zone].map(fromKey).filter(h => toRally(h) < toRally(u.pos)).sort((a, b) => toRally(a) - toRally(b))) {
        const c = ok({ type: 'Fortify', side: team, unit: u.id, kind: 'sandbag_row', hex: h });
        if (c) return c;
      }
    }
  }
  return null;
}

/** Blind fire (2026-12-11): an indirect-fire unit with nothing to shoot at fires where enemy guns fired from (counter-battery), else on an enemy-held capture point it cannot see, the nearest first. */
function blindShot(state, data, team, u) {
  if (!blindWeapons(u, data).length) return null;
  const enemy = enemyOf(state, team), seen = seenBy(state, data, team).hexes;
  const hexes = mapOf(state, data).points.filter(p => state.points.find(x => x.id === p.id)?.owner === enemy).map(p => fromKey(p.hex)).filter(h => !seen.has(key(h)));
  for (const h of [...soundHexes(state, data, team).map(fromKey), ...hexes.sort((a, b) => distance(a, u.pos) - distance(b, u.pos))]) {
    const cmd = { type: 'AttackHex', side: team, unit: u.id, hex: h };
    if (!validate(state, cmd, data)) return cmd;
  }
  return null;
}

/** Must this unit reach a place itself (the escorted unit, a unit named in a reach objective)? It moves before it fires. */
function mustReach(state, data, team, id) {
  const m = state.mission && data.missions?.[state.mission.id];
  return !!m && m.player === team && m.objectives.some(o => state.mission.objectives[o.id] === 'active' && (o.unit === id || o.units?.includes(id)));
}

/** The best hex to move to, if it beats staying by min_gain. urgent: progress counts urgent_progress times (mustReach). */
function bestMove(state, data, u, enemies, goals, urgent = false) {
  if (u.fsm.stance !== 'MOBILE' || u.container || u.budget.moved || u.budget.fired || u.budget.move <= 0) return null;
  const w = data.balance.ai.move, range = maxRange(u, data), cover = receivesCover(u, data);
  const toGoal = h => Math.min(...goals.map(g => distance(h, g)));   // to the nearest goal: no tie between goals to break
  const reach = enemies.map(e => ({ pos: e.pos, range: maxRange(e, data) }));
  const score = h => (goals?.length ? (toGoal(u.pos) - toGoal(h)) * w.progress * (urgent ? w.urgent_progress : 1) : 0) + (cover ? w.cover[hexCover(state, data, h)] ?? 0 : 0)
    - w.threat * reach.filter(e => distance(e.pos, h) <= e.range).length + (u.budget.action > 0 && enemies.some(e => distance(e.pos, h) <= range) ? w.can_fire : 0);
  const here = score(u.pos);
  let best = null;
  for (const [k, v] of reachable(state, data, u.id)) {
    if (!v.stop || k === key(u.pos)) continue;
    const s = score(fromKey(k));
    if (!best || s > best.s) best = { h: fromKey(k), s };
  }
  if (!best || best.s < here + w.min_gain) return null;
  const cmd = { type: 'Move', side: u.team, unit: u.id, to: best.h };
  return validate(state, cmd, data) ? null : cmd;
}

/** One unit's next command now, or null when it has nothing worth doing. */
export function unitCommand(state, team, data, id) {
  const u = state.units[id], w = data.balance.ai;
  if (!u || u.team !== team || u.fsm.life !== 'ACTIVE' || u.fsm.action === 'EXHAUSTED' || u.kind === 'structure' || u.fsm.location === 'LOADED') return null;
  const ok = cmd => (validate(state, cmd, data) ? null : cmd), enemies = seenEnemies(state, data, team);
  if (hpShare(u, data) < w.retreat.hp_share && (u.fsm.morale !== 'NORMAL' || u.engaged)) { const c = ok({ type: 'Retreat', side: team, unit: id }); if (c) return c; }
  const re = ok({ type: 'Reinforce', side: team, unit: id });   // near its HQ with lost men: buy them back (2026-12-03)
  if (re) return re;
  if (validate(state, { type: 'Reinforce', side: team, unit: id }, data) === 'no_action_left') return null;   // stay to reinforce next turn
  const fix = canRepair(u, data) && unitsOf(state, team).filter(v => v.kind === 'vehicle' && (v.criticals.length || hpShare(v, data) < w.repair.hp_share))
    .map(v => ok({ type: 'Repair', side: team, unit: id, target: v.id })).filter(Boolean)
    .sort((a, b) => state.units[b.target].criticals.length - state.units[a.target].criticals.length || hpShare(state.units[a.target], data) - hpShare(state.units[b.target], data))[0];
  if (fix) return fix;   // a repairer fixes the worst own vehicle in reach (2026-12-11)
  const mend = canRepair(u, data) && Object.keys(mapOf(state, data).structures).map(s => ok({ type: 'RepairStructure', side: team, unit: id, structure: s })).find(Boolean);
  if (mend) return mend;   // a damaged own building or bridge in reach
  const sweep = canSweep(u, data) && detectedMines(state, data, team).map(k => ok({ type: 'Sweep', side: team, unit: id, hex: fromKey(k) })).find(Boolean);
  if (sweep) return sweep;   // a found enemy mine beside it
  const site = siteFor(state, data, team, u);   // engineers build the next tier first (D6)
  if (site) { const c = ok({ type: 'Rebuild', side: team, unit: id, structure: site.b.id }); if (c) return c; }
  const span = !site && bridgeFor(state, data, team, u);   // then a fallen bridge near it (2026-12-11)
  if (span) { const c = ok({ type: 'Rebuild', side: team, unit: id, structure: span.id }); if (c) return c; }
  const prize = !site && !span && prizesFor(state, data, team, u)[0];   // a crewless gun close by: capture it (2026-12-06)
  if (prize) { const c = ok({ type: 'Recrew', side: team, unit: id, target: prize.id }); if (c) return c; }
  const works = !enemies.length && !site && !span && fortifyFor(state, data, team, u);   // quiet: fortify an own point
  if (works) return works;
  // a repairer walks to the worst own vehicle needing repair within repair.walk_range (2026-12-11)
  const patient = canRepair(u, data) && !site && !span && unitsOf(state, team).filter(v => v.id !== id && v.kind === 'vehicle' && v.fsm.location === 'ON_MAP'
    && (v.criticals.length || hpShare(v, data) < w.repair.hp_share) && distance(v.pos, u.pos) <= w.repair.walk_range)
    .sort((a, b) => b.criticals.length - a.criticals.length || hpShare(a, data) - hpShare(b, data))[0];
  // towing (2026-12-06): a vehicle with a gun aboard heads for the gun's goal and unloads it short of there or once an
  // enemy is within the gun's range + setup_margin; an empty one fetches the nearest heavy gun waiting for a tow
  const tw = w.team_weapon, towing = u.kind === 'vehicle' && passengers(state, id).find(p => p.kind === 'team_weapon');
  const pickup = u.kind === 'vehicle' && !towing && unitsOf(state, team).filter(g => waitsForTow(state, data, team, g) && carriersFor(state, data, team, g).some(v => v.id === id))
    .sort((a, b) => distance(a.pos, u.pos) - distance(b.pos, u.pos))[0];
  const urgent = mustReach(state, data, team, id);
  const goals = site ? siteSides(site.b) : span ? siteSides(span) : prize ? [prize.pos] : patient ? [patient.pos] : towing ? goalOf(state, data, team, towing) : pickup ? [pickup.pos] : goalOf(state, data, team, u);
  if (towing && (goalDistance(goals, u.pos) < tw.pack_goal_distance || enemies.some(e => distance(e.pos, u.pos) <= maxRange(towing, data) + tw.setup_margin))) {
    const c = ok({ type: 'Unload', side: team, unit: id });
    if (c) return c;
  }
  const first = urgent && bestMove(state, data, u, enemies, goals, true);
  if (first) return first;
  const advance = closeIn(state, data, u, enemies);
  if (advance) return advance;
  const finish = bridgeShot(state, data, team, u, enemies, true);   // a weakened bridge with an enemy on it: bring it down
  if (finish) return finish;
  const attack = bestAttack(state, data, u, enemies) ?? bridgeShot(state, data, team, u, enemies, false) ?? blindShot(state, data, team, u);
  if (attack) return attack;
  // team weapons (2026-12-03): set up facing the nearest seen enemy before it is in range (range + setup_margin); a gun set
  // up facing away from it, or far from its goal with no enemy in sight, packs up (not under a mission hold order); after its
  // move it turns to the front and sets up (crews no longer set up by themselves, playtest 2026-12-11)
  const gun = u.kind === 'team_weapon', near = gun && [...enemies].sort((a, b) => distance(a.pos, u.pos) - distance(b.pos, u.pos))[0];
  if (gun) {
    const close = near && distance(near.pos, u.pos) <= maxRange(u, data) + tw.setup_margin;
    if (u.fsm.stance === 'MOBILE' && close) {
      const face = direction(u.pos, near.pos), turn = face !== u.facing && ok({ type: 'Turn', side: team, unit: id, facing: face });
      if (turn) return turn;
      const set = ok({ type: 'Emplace', side: team, unit: id });
      if (set) return set;
    }
    if (u.fsm.stance === 'EMPLACED' && orderOf(state, data, id)?.order !== 'hold') {   // a mission's hold order keeps its guns as placed
      const wpn = firingWeapons(u, data)[0], facing = wpn && near && arcContains(u.pos, u.facing, arcOf(u, wpn, data), near.pos);
      const far = !near && goalDistance(goals, u.pos) > tw.pack_goal_distance && (!validateCrewMove(state, { unit: id }, data) || carriersFor(state, data, team, u).length);   // a heavy gun packs only for a tow
      if ((close && !facing) || far) { const c = ok({ type: 'Pack', side: team, unit: id }); if (c) return c; }
    }
    if (waitsForTow(state, data, team, u)) for (const v of carriersFor(state, data, team, u)) { const c = ok({ type: 'Board', side: team, unit: id, vehicle: v.id }); if (c) return c; }
  }
  const move = bestMove(state, data, u, enemies, goals, urgent);
  if (move) return move;
  if (gun && u.fsm.stance === 'MOBILE' && orderOf(state, data, id)?.order !== 'hold') {
    const face = direction(u.pos, near?.pos ?? state.teams[enemyOf(state, team)]?.rally ?? u.pos), turn = face !== u.facing && ok({ type: 'Turn', side: team, unit: id, facing: face });
    if (turn) return turn;
    const set = ok({ type: 'Emplace', side: team, unit: id });
    if (set) return set;
  }
  if (enemies.some(e => distance(e.pos, u.pos) <= w.hold_range)) return ok({ type: 'Hold', side: team, unit: id });
  return null;
}

/** A number in [0, 1) fixed by the match's dice state, the turn and the unit: the same state always gives the same value
 *  (pure; a mirrored position on the other half gets the same one), another match seed another. */
function jitter(state, id) {
  let h = (state.rng ^ Math.imul(state.match.turn + 1, 0x9e3779b1)) >>> 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return ((h ^ (h >>> 12)) >>> 0) / 2 ** 32;
}

/** Share of vehicles among the enemies the team sees (0 when it sees none: it expects infantry). */
const enemyArmour = (state, data, team) => { const seen = seenEnemies(state, data, team); return seen.length ? seen.filter(e => e.kind === 'vehicle').length / seen.length : 0; };

/** Combat power √(fire × life) of a power row ({ fire, life } vs infantry and vs armour), mixed by the enemy's vehicle share; 0 without a row. */
const powerOf = (row, armour) => { const mix = x => (1 - armour) * x.infantry + armour * x.armour; return row ? Math.sqrt(mix(row.fire) * mix(row.life)) : 0; };
const priceValue = cost => Object.values(cost).reduce((a, c) => a + c, 0);

/**
 * Production (D6-3): a doctrine on the first turn, then, best first across all own buildings (one unit each a turn), the
 * fighting unit with the most combat power for its price against the enemy it sees — √(fire × life) / price, from the
 * simulated duels in data.power (data/generated/power.json; vs infantry and vs armour, mixed by the seen enemy's vehicle
 * share): by Lanchester's square law, two squads of half the price each with the same fire and life are worth one; in capture
 * mode, until it has opening_line line squads (infantry that can capture, not engineers) it buys only those; in capture mode a
 * unit that cannot capture is not bought while capturers are capture_share of the army or fewer (it would hold nothing);
 * each copy it already has counts × repeat (a mixed army), and team
 * weapons × repeat once they are team_weapon_share of the army. It buys nothing scoring under save_ratio of the best unit
 * on offer that it has or earns every resource for (it saves for that one; a mission without fuel income never waits for
 * fuel); in a mission (a fixed budget and a turn limit) it does not save. None under
 * save_share of the building's dearest fighting unit: it saves for line units instead of cheap spam. Each score is raised by
 * up to `randomness` (a share) by a value the match's dice state fixes, so another seed plays another opening.
 */
function* production(getState, team, data) {
  const s = getState(), ids = Object.keys(doctrinesOf(s, data, team)), p = data.balance.ai.production;
  if (!s.teams[team].doctrine && ids.length) yield { type: 'ChooseDoctrine', side: team, doctrine: ids[0] };
  const value = id => priceValue(priceOf(id, data)), used = new Set();
  for (;;) {
    const st = getState(), armour = enemyArmour(st, data, team), own = unitsOf(st, team), have = st.teams[team].resources, income = grossIncome(st, data, team);
    const reachable = id => Object.entries(priceOf(id, data)).every(([r, v]) => (have[r] ?? 0) >= v || income[r] > 0);
    const capturers = own.filter(u => canCapture(u.sbps, data)).length, needCapture = st.match.mode === 'capture' && capturers <= own.length * p.capture_share;
    const capture = id => (needCapture && !canCapture(id, data) ? 0 : 1);
    const line = id => data.units.sbps[id].kind === 'squad' && data.units.sbps[id].role !== 'engineer' && canCapture(id, data);
    const opening = st.match.mode === 'capture' && own.filter(u => line(u.sbps)).length < p.opening_line;   // line squads first
    const repeat = id => p.repeat ** own.filter(u => u.sbps === id).length;
    const support = own.filter(u => u.kind === 'team_weapon').length >= own.length * p.team_weapon_share;   // enough guns: line units next
    const kindOk = id => (support && data.units.sbps[id].kind === 'team_weapon' ? p.repeat : 1);
    const power = id => powerOf(data.power[id], armour) / value(id);
    // tier sites (D6): no builder → a builder first; with one, the next site's price is kept back so the side techs up —
    // only while its income pays for it within p.build_saving_turns (no hoarding manpower while fuel is far off) and a
    // builder is within build_hold_hexes of building range (no hoarding while it walks there)
    const sites = sitesOf(st, data, team), builder = id => sites.some(x => x.r?.roles.includes(data.units.sbps[id].role));
    const soon = x => Object.entries(x.r.cost).every(([r, v]) => (have[r] ?? 0) + p.build_saving_turns * (income[r] ?? 0) >= v);
    const ready = x => own.some(u => builder(u.sbps) && x.b.hexes.some(k => distance(fromKey(k), u.pos) <= 2 + p.build_hold_hexes));   // a builder there by next turn
    const needBuilder = sites.length > 0 && !own.some(u => builder(u.sbps)), next = !needBuilder && sites.find(x => !x.started && soon(x) && ready(x));
    const afford = id => Object.entries(priceOf(id, data)).every(([r, v]) => (have[r] ?? 0) - (next ? next.r.cost[r] ?? 0 : 0) >= v);
    let best = null, wanted = 0;   // wanted: the best score on offer, affordable or not
    for (const b of producers(st, data).filter(x => x.team === team && !used.has(x.id))) {
      const fighters = offers(st, data, b.id).filter(id => data.power[id] && reachable(id)), top = Math.max(0, ...fighters.map(value));
      for (const id of fighters) {
        if (needBuilder ? !builder(id) : value(id) < top * p.save_share || (opening && !line(id))) continue;
        const score = power(id) * capture(id) * repeat(id) * kindOk(id) * (1 + p.randomness * jitter(st, id));   // seeded variety (Wesnoth's recruitment_randomness)
        wanted = Math.max(wanted, score);
        if (afford(id) && (!best || score > best.score)) best = { b, id, score };
      }
    }
    if (!best || (!st.mission && !needBuilder && best.score < wanted * p.save_ratio)) return;   // it saves for the better unit instead of buying a lesser one; a mission's clock does not wait
    used.add(best.b.id);
    const hex = best.b.hexes.map(fromKey).flatMap(h => [0, 1, 5, 2, 4, 3].map(k => neighbour(h, (frontFacing(st, team, h) + k) % 6)))   // the front side first
      .find(h => !validate(st, { type: 'Produce', side: team, building: best.b.id, sbps: best.id, hex: h }, data));
    if (hex) yield { type: 'Produce', side: team, building: best.b.id, sbps: best.id, hex };
  }
}

/**
 * Refits (docs/ai-upgrades-plan.md, after production): best first, an own unit with its action left and no seen enemy within
 * refit.quiet_range (it keeps its shot for a fight) buys the upgrade or conversion that adds the most combat power per
 * resource spent: an upgrade's power from data.upgradePower (the squad bare and with it, one duel run), a conversion's from
 * data.power (the unit it becomes against the one it is), mixed by the seen enemy's vehicle share as production is. It must
 * add min_gain of the unit's power (no near-free swaps back and forth) and at least ratio × the unit's own power per price
 * per resource (as good as buying more of that unit), and leave the side refit.reserve of each resource. Upgrades a duel
 * cannot show have no row and are skipped; so are conversions into an unarmed unit or one that can no longer repair.
 * One refit a unit a turn; the rules validate each as they do the player's.
 */
function* refits(getState, team, data) {
  const r = data.balance.ai.refit, used = new Set();
  for (;;) {
    const st = getState(), armour = enemyArmour(st, data, team), enemies = seenEnemies(st, data, team), have = st.teams[team].resources;
    let best = null;
    for (const u of unitsOf(st, team)) {
      if (used.has(u.id) || u.kind === 'structure' || u.fsm.location === 'LOADED' || enemies.some(e => distance(e.pos, u.pos) <= r.quiet_range)) continue;
      const own = data.upgradePower[u.sbps];
      const options = [
        ...(data.units.sbps[u.sbps].upgrades?.list || []).map(id => ({ cmd: { type: 'Upgrade', side: team, unit: u.id, upgrade: id },
          before: own?.base, after: own?.upgrades[id], cost: data.units.upgrade[id]?.cost ?? {} })),
        ...data.rules.conversions.conversions.filter(c => c.from === u.sbps && (!canRepair(u, data) || canRepair({ sbps: c.to }, data)))
          .map(c => ({ cmd: { type: 'Convert', side: team, unit: u.id, to: c.to }, before: data.power[u.sbps], after: data.power[c.to], cost: c.cost ?? {} })),
      ];
      for (const o of options) {
        const before = powerOf(o.before, armour), after = powerOf(o.after, armour), spend = priceValue(o.cost);
        if (!before || after < before * (1 + r.min_gain)) continue;
        if (spend && (after - before) / spend < r.ratio * before / priceValue(priceOf(u.sbps, data))) continue;
        if (Object.entries(o.cost).some(([k, v]) => (have[k] ?? 0) - v < (r.reserve[k] ?? 0)) || validate(st, o.cmd, data)) continue;
        const score = (after - before) / Math.max(1, spend);
        if (!best || score > best.score) best = { cmd: o.cmd, score };
      }
    }
    if (!best) return;
    used.add(best.cmd.unit);
    yield best.cmd;
  }
}

/**
 * The AI's turn for `team`, one command at a time: getState() is read before each decision, so every command sees the
 * result of the last one. Production first (new units act at once), then refits, then each unit, front line first, then EndTurn.
 */
export function* aiTurn(getState, team, data) {
  yield* production(getState, team, data);
  yield* refits(getState, team, data);
  const s = getState(), enemies = seenEnemies(s, data, team), front = u => (enemies.length ? Math.min(...enemies.map(e => distance(e.pos, u.pos))) : 0);
  const last = u => (mustReach(s, data, team, u.id) ? 1 : 0);   // the escorted unit moves after its escorts have engaged
  for (const u of unitsOf(s, team).sort((a, b) => last(a) - last(b) || front(a) - front(b))) {
    for (let i = 0; i < 4; i++) {   // move, then fire, then perhaps hold: a few commands a unit at most
      const cmd = unitCommand(getState(), team, data, u.id);
      if (!cmd) break;
      yield cmd;
    }
  }
  yield { type: 'EndTurn', side: team };
}
