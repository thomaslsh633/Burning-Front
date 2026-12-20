// Missions (D4, docs/game-design.md §6): a map, two sides (factions, budgets, placed units), named areas, objectives,
// failure conditions and triggers, from mission data (data/missions/<id>/mission.json, compiled by compileMission).
// Owns GameState.mission { id, objectives: { id: hidden | active | done | failed }, fired: [trigger id], deploying,
// groups: { id: { order: hold | defend | attack, area? } }, members: { unit id: group id } } — the computer side's orders
// (D5-2; logic/ai reads them through orderOf). Everything is
// judged at each turn start (the 'mission' phase): objectives first, then triggers, then the outcome — the player side
// wins when every primary objective is done (protect and unseen objectives only fail), and loses when one fails, at the
// turn limit or with no units left. Stars: 1 the win, 2 every secondary objective done too (a protect or unseen one kept
// to the end counts as done), 3 also won within par turns.
import { ev } from '../events/index.js';
import { createMatch, spawnUnit, unitAt, enemyOf } from '../state/index.js';
import { key, fromKey, inside, disk } from '../hex/index.js';
import { pay, canAfford, priceOf } from '../economy/index.js';
import { endMatch } from '../victory/index.js';
import { frontFacing } from '../movement/index.js';
import { refreshUnit } from '../turn/index.js';
import { canSee, visibleHexes } from '../vision/index.js';

const NEEDS = { destroy: ['targets'], capture: [], escort: ['unit', 'area'], reach: ['area'], hold: ['area', 'until'], survive: ['until'], eliminate: [], protect: ['targets'], unseen: [] };
const KEPT = new Set(['protect', 'unseen']);   // objectives that can only fail: kept to the end, they count as done
const NONE = state => ({ state, events: [] });

/**
 * Check a mission against its compiled map and the squads that exist; areas become hex-key lists.
 * def: mission data; map: compiled map; squads: Set of squad ids. → { mission, errors: [text] }
 */
export function compileMission(def, map, squads) {
  const errors = [], ok = k => { const h = fromKey(k); return inside(h, map.cols, map.rows) && !map.hexes[k]?.oob; };
  const areas = Object.fromEntries(Object.entries(def.areas ?? {}).map(([id, a]) => {
    const keys = [...(a.hexes ?? []), ...(a.hex ? disk(fromKey(a.hex), a.radius ?? 0).map(key) : [])].filter(ok);
    if (!keys.length) errors.push(`area ${id}: no hex on the map`);
    return [id, [...new Set(keys)]];
  }));
  const units = Object.values(def.sides).flatMap(s => s.units ?? []), ids = new Set(units.filter(u => u.id).map(u => u.id));
  const unitCheck = (u, where) => {
    if (!squads.has(u.sbps)) errors.push(`${where}: unknown squad "${u.sbps}"`);
    if (!ok(u.hex)) errors.push(`${where}: hex ${u.hex} is off the map`);
  };
  units.forEach((u, i) => unitCheck(u, `unit ${u.id ?? i}`));
  if (ids.size !== units.filter(u => u.id).length) errors.push('unit ids must be unique');
  if (!def.sides.blue || !def.sides.red || !def.sides[def.player]) errors.push('sides: blue and red, the player one of them');
  for (const s of Object.values(def.sides)) {
    for (const id of s.allowed ?? []) if (!squads.has(id)) errors.push(`allowed: unknown squad "${id}"`);
    if (s.deploy && !areas[s.deploy]) errors.push(`deploy: unknown area "${s.deploy}"`);
  }
  const points = new Set((map.points || []).map(p => p.id)), objectives = new Set(def.objectives.map(o => o.id)), groups = def.groups ?? {};
  const order = (o, at) => { if (['defend', 'attack'].includes(o.order) && !o.area) errors.push(`${at}: ${o.order} needs an area`); if (o.area && !areas[o.area]) errors.push(`${at}: unknown area "${o.area}"`); };
  for (const [id, g] of Object.entries(groups)) order(g, `group ${id}`);
  const inGroup = (u, at) => { if (u.group && !groups[u.group]) errors.push(`${at}: unknown group "${u.group}"`); };
  units.forEach((u, i) => inGroup(u, `unit ${u.id ?? i}`));
  const ref = (kind, v, where) => {
    const known = { area: areas, unit: ids, point: points, objective: objectives }[kind];
    if (v != null && !(known instanceof Set ? known.has(v) : v in known)) errors.push(`${where}: unknown ${kind} "${v}"`);
  };
  for (const o of def.objectives) {
    for (const f of NEEDS[o.type]) if (o[f] == null) errors.push(`objective ${o.id}: ${o.type} needs ${f}`);
    if (o.type === 'capture' && !o.point && !o.area) errors.push(`objective ${o.id}: capture needs a point or an area`);
    ref('area', o.area, `objective ${o.id}`); ref('point', o.point, `objective ${o.id}`); ref('unit', o.unit, `objective ${o.id}`);
    for (const u of [...(o.targets ?? []), ...(o.units ?? [])]) ref('unit', u, `objective ${o.id}`);
  }
  if (objectives.size !== def.objectives.length) errors.push('objective ids must be unique');
  if (!def.objectives.some(o => o.primary && !KEPT.has(o.type))) errors.push('at least one primary objective that can be done');
  for (const t of def.triggers ?? []) {
    const w = t.when, at = `trigger ${t.id}`;
    if (!Object.keys(w).length) errors.push(`${at}: when is empty`);
    if ((w.area || w.point) && !w.team) errors.push(`${at}: area / point needs a team`);
    ref('objective', w.objective_done, at); ref('unit', w.destroyed, at); ref('area', w.area, at); ref('point', w.point, at);
    for (const d of t.do) {
      ref('objective', d.objective, at);
      if ((d.spawn || d.resources) && !d.team) errors.push(`${at}: spawn / resources need a team`);
      for (const u of d.spawn ?? []) { unitCheck(u, `${at} spawn`); inGroup(u, `${at} spawn`); if (u.id) errors.push(`${at}: spawned units take no id`); }
      if (d.group) { if (!groups[d.group]) errors.push(`${at}: unknown group "${d.group}"`); else if (d.order) order(d, at); }
    }
  }
  return { mission: { ...def, areas }, errors };
}

/** A new match for a mission: its factions, budgets as resources, placed units (named ones keep their ids), player first. */
export function startMission(mission, data, rng) {
  const other = mission.player === 'blue' ? 'red' : 'blue';
  const placed = Object.entries(mission.sides).flatMap(([team, s]) => (s.units ?? []).map(u => ({ team, ...u })));
  const units = placed.map(u => ({ team: u.team, sbps: u.sbps, pos: fromKey(u.hex), facing: u.facing, stance: u.stance, ...(u.id ? { id: u.id } : {}) }));
  const teams = Object.fromEntries(Object.entries(mission.sides).map(([t, s]) => [t, { faction: s.faction, resources: { manpower: 0, munition: 0, fuel: 0, ...s.budget } }]));
  const state = createMatch({ mode: 'mission', map: { id: mission.map }, order: [mission.player, other], teams, units, rng }, data);
  const own = mission.sides[mission.player], deploying = !!(own.allowed?.length && own.deploy);
  const members = Object.fromEntries(placed.flatMap((u, i) => (u.group ? [[u.id ?? `u${i + 1}`, u.group]] : [])));   // the ids createMatch gives
  return { ...state, mission: { id: mission.id, objectives: Object.fromEntries(mission.objectives.map(o => [o.id, o.hidden ? 'hidden' : 'active'])), fired: [], deploying,
    groups: structuredClone(mission.groups ?? {}), members } };
}

/** Is the mission still in its deployment phase (before the first turn)? */
export const deploying = state => !!state.mission?.deploying;

/**
 * Deployment (D4-3, docs/game-design.md §6): before the first turn the player buys units from the mission's allowed list
 * with the budget and places them in its deploy area. Deploy { side: null, sbps, hex } (no side moves yet).
 */
export function validateDeploy(state, cmd, data) {
  if (!deploying(state)) return 'not_deploying';
  const m = data.missions[state.mission.id], own = m.sides[m.player];
  if (!own.allowed.includes(cmd.sbps)) return 'not_allowed';
  if (!cmd.hex || !m.areas[own.deploy].includes(key(cmd.hex))) return 'outside_zone';
  if (unitAt(state, cmd.hex)) return 'hex_occupied';
  return canAfford(state, m.player, priceOf(cmd.sbps, data)) ? null : 'cannot_afford';
}

/** Pay and place the unit; it acts from the first turn. */
export function deploy(state, cmd, data) {
  const player = data.missions[state.mission.id].player;
  const born = spawnUnit(pay(state, player, priceOf(cmd.sbps, data)).state, { team: player, sbps: cmd.sbps, pos: { ...cmd.hex }, facing: frontFacing(state, player, cmd.hex) }, data);
  return { state: born.state, events: [ev('UnitCreated', { unit: born.id, from: null })] };
}

/** Deployment over (StartMatch): the battle begins. */
export const endDeployment = state => ({ state: deploying(state) ? { ...state, mission: { ...state.mission, deploying: false } } : state, events: [] });

const alive = (s, id) => s.units[id]?.fsm.life === 'ACTIVE';
const active = (s, team) => Object.values(s.units).filter(u => u.team === team && u.fsm.life === 'ACTIVE');
const inArea = (m, u, area) => !!u && m.areas[area].includes(key(u.pos));

/** An active objective's status now: active, done or failed. */
function judge(s, m, o, data) {
  const player = m.player, enemy = enemyOf(s, player), here = team => active(s, team).filter(u => inArea(m, u, o.area));
  switch (o.type) {
    case 'destroy': return o.targets.every(id => !alive(s, id)) ? 'done' : 'active';
    case 'capture': return (o.point ? s.points.find(p => p.id === o.point)?.owner === player : here(player).length && !here(enemy).length) ? 'done' : 'active';
    case 'escort': return !alive(s, o.unit) ? 'failed' : inArea(m, s.units[o.unit], o.area) ? 'done' : 'active';
    case 'reach': {
      const who = o.units ? o.units.filter(id => alive(s, id)).map(id => s.units[id]) : active(s, player);
      return who.some(u => inArea(m, u, o.area)) ? 'done' : o.units && !who.length ? 'failed' : 'active';
    }
    // contested (user 2026-12-10): lost only when the enemy stands in the area and none of the player's units do
    case 'hold': return here(enemy).length && !here(player).length ? 'failed' : s.match.turn >= o.until ? 'done' : 'active';
    case 'survive': return (o.units ? !o.units.every(id => alive(s, id)) : !active(s, player).length) ? 'failed' : s.match.turn >= o.until ? 'done' : 'active';
    case 'eliminate': return active(s, enemy).length ? 'active' : 'done';
    case 'protect': return o.targets.every(id => alive(s, id)) ? 'active' : 'failed';
    // stay unseen (mission 1-1-1): lost once the enemy side sees one of the player's units (or the listed ones) at a turn start
    case 'unseen': {
      const seen = visibleHexes(s, data, enemy), who = o.units ? o.units.filter(id => alive(s, id)).map(id => s.units[id]) : active(s, player);
      return who.some(u => canSee(s, data, enemy, u, seen)) ? 'failed' : 'active';
    }
    default: return 'active';
  }
}

const setObjective = (s, id, status) => ({ state: { ...s, mission: { ...s.mission, objectives: { ...s.mission.objectives, [id]: status } } },
  events: [ev('ObjectiveChanged', { objective: id, status })] });

/** Do a trigger's conditions all hold now? */
function holds(s, m, w) {
  return (w.turn == null || s.match.turn >= w.turn) && (w.objective_done == null || s.mission.objectives[w.objective_done] === 'done')
    && (w.destroyed == null || !alive(s, w.destroyed)) && (w.area == null || active(s, w.team).some(u => inArea(m, u, w.area)))
    && (w.point == null || s.points.find(p => p.id === w.point)?.owner === w.team);
}

/** Fire a trigger: spawn units (on the hex, or the nearest free one; the side to move's act at once), messages, objective changes, resources. */
function fire(s, m, t, data) {
  let state = { ...s, mission: { ...s.mission, fired: [...s.mission.fired, t.id] } };
  const events = [];
  for (const d of t.do) {
    for (const u of d.spawn ?? []) {
      const hex = disk(fromKey(u.hex), 2).find(h => inside(h, state.map.cols, state.map.rows) && !unitAt(state, h));
      if (!hex) continue;
      const born = spawnUnit(state, { team: d.team, sbps: u.sbps, pos: hex, facing: u.facing, stance: u.stance }, data);
      state = d.team === state.match.side ? refreshUnit(born.state, born.id, data).state : born.state;   // the side to move uses them at once (playtest 2026-12-11)
      events.push(ev('UnitCreated', { unit: born.id, from: null }));
      if (u.group) state = { ...state, mission: { ...state.mission, members: { ...state.mission.members, [born.id]: u.group } } };
    }
    if (d.message) events.push(ev('MissionMessage', { key: d.message }));
    if (d.objective) { const r = setObjective(state, d.objective, d.set ?? 'active'); state = r.state; events.push(...r.events); }
    if (d.group && d.order) state = { ...state, mission: { ...state.mission, groups: { ...state.mission.groups, [d.group]: { order: d.order, ...(d.area ? { area: d.area } : {}) } } } };
    if (d.resources) state = pay(state, d.team, Object.fromEntries(Object.entries(d.resources).map(([r, v]) => [r, -v]))).state;   // a negative price: a gift
  }
  return { state, events };
}

/** The mission phase of a turn start: objectives, triggers, then the outcome. */
export function missionTick(state, data) {
  if (state.match.over || !state.mission) return NONE(state);
  const m = data.missions[state.mission.id], player = m.player, events = [];
  let s = state;
  for (const o of m.objectives) {
    if (s.mission.objectives[o.id] !== 'active') continue;
    const next = judge(s, m, o, data);
    if (next !== 'active') { const r = setObjective(s, o.id, next); s = r.state; events.push(...r.events); }
  }
  for (const t of m.triggers ?? []) if (!s.mission.fired.includes(t.id) && holds(s, m, t.when)) { const r = fire(s, m, t, data); s = r.state; events.push(...r.events); }
  const status = o => s.mission.objectives[o.id], primary = m.objectives.filter(o => o.primary);
  const fail = primary.some(o => status(o) === 'failed') ? 'objective_failed'
    : (m.fail ?? []).some(f => f.type === 'all_lost') && !active(s, player).length ? 'all_lost'
    : (m.fail ?? []).some(f => f.type === 'turn_limit') && m.turn_limit && s.match.turn > m.turn_limit ? 'turn_limit' : null;
  const won = !fail && primary.every(o => status(o) === 'done' || (KEPT.has(o.type) && status(o) === 'active'));
  if (!fail && !won) return { state: s, events };
  const end = endMatch(s, won ? player : enemyOf(s, player), won ? 'objectives' : fail);
  return { state: end.state, events: [...events, ...end.events] };
}

/** The order a unit follows (its group's), or null when it has none. → { order, area: [hex keys] | null } */
export function orderOf(state, data, unitId) {
  const g = state.mission?.groups?.[state.mission.members?.[unitId]];
  return g ? { order: g.order, area: g.area ? data.missions[state.mission.id].areas[g.area] : null } : null;
}

/** The objectives' statuses as the result shows them: a won mission's protect and unseen objectives still active count as done. */
export function keptObjectives(state, mission) {
  const won = state.match.over?.winner === mission.player, s = state.mission.objectives;
  return Object.fromEntries(Object.entries(s).map(([id, v]) => [id, won && v === 'active' && KEPT.has(mission.objectives.find(o => o.id === id).type) ? 'done' : v]));
}

/** Stars for a won mission (0 otherwise): the win, every secondary objective done (or kept), won within par turns. */
export function missionStars(state, mission) {
  if (state.match.over?.winner !== mission.player) return 0;
  const end = keptObjectives(state, mission), secondary = mission.objectives.filter(o => !o.primary);
  return 1 + (secondary.every(o => end[o.id] === 'done') ? 1 : 0) + (!mission.par_turns || state.match.turn <= mission.par_turns ? 1 : 0);
}
