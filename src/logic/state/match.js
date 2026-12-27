// GameState: the whole simulation as one plain object. Units are kept by id.
// { match: { mode, turn, side, order, over }, map: { id, cols, rows, changes (logic/terrain) }, units: { id: unit }, teams: { team: { faction, resources, tickets } },
//   points: [{ id, owner, progress, by }] (logic/capture), victory (logic/victory), rng: integer (services/rng state; the store restores the generator from it) }
import { createUnit } from './unit.js';
import { fromKey } from '../hex/index.js';

/**
 * setup: { mode, map: { id } (compiled map in data.maps), order: [first team, second], teams: { team: { faction, resources, tickets? } },
 *          units?: [{ team, sbps, pos, facing?, stance? }], roundCap?, rng: integer }; every map point starts neutral;
 *          tickets default to data/balance/victory.json; teams[t].unlocks: research / doctrine unlocks held (ids, or 'all' for testing); teams[t].research: under way [{ id, building, left }]
 * skirmish: true — skirmish rules: the map's tier buildings start as empty sites the side's engineers build, and the side
 *   moving second starts with data/balance/economy.json second_side_bonus more (once; SPEC v206), or setup.bonus when the
 *   setup set its own. Missions: neither.
 * fog: false — fog of war off (skirmish setup, 2026-12-27): both sides see every hex (logic/vision); kept as match.fog only then.
 * Without `units` the map's placements are used; a team without `rally` takes the map's deploy rally point.
 */
const plus = (a, b) => ({ ...a, ...Object.fromEntries(Object.entries(b).map(([r, v]) => [r, (a[r] ?? 0) + v])) });

export function createMatch(setup, data) {
  const map = data.maps[setup.map.id];
  const specs = setup.units ?? (map.placements || []).map(p => ({ team: p.team, sbps: p.sbps, pos: fromKey(p.hex), facing: p.facing, stance: p.stance }));
  const units = {};
  specs.forEach((spec, i) => {
    const id = spec.id ?? `u${i + 1}`;
    units[id] = createUnit({ ...spec, id }, data);
  });
  return {
    match: { mode: setup.mode ?? 'annihilation', turn: 0, side: null, order: [...setup.order], over: null, nextId: specs.length + 1, roundCap: setup.roundCap ?? null,
      ...(setup.fog === false ? { fog: false } : {}) },
    map: { id: setup.map.id, cols: map.cols, rows: map.rows, changes: { hexes: {}, segments: {}, structures: setup.skirmish   // tier sites engineers build (D6)
      ? Object.fromEntries((map.production || []).map(b => [b.id, { hp: 0, collapsed: true, unbuilt: true }])) : {},
      ...(map.mines?.length ? { mines: Object.fromEntries(map.mines.map(m => [m.hex, { team: m.team }])) } : {}) } },   // the map's own mines, as if laid by their side
    units,
    teams: Object.fromEntries(Object.entries(setup.teams).map(([t, v]) => [t, { tickets: data.balance?.victory?.tickets ?? null, unlocks: [], research: [], doctrine: null, ...structuredClone(v),
      ...(setup.skirmish && t === setup.order[1] && v.resources ? { resources: plus(v.resources, setup.bonus ?? data.balance.economy.second_side_bonus ?? {}) } : {}),
      rally: v.rally ?? (map.deploy?.[t] ? fromKey(map.deploy[t].rally) : null) }])),
    points: (map.points || []).map(p => ({ id: p.id, owner: null, progress: 0, by: null })),
    victory: { leader: null, streak: 0, prevLead: 0 },
    rng: setup.rng >>> 0,
  };
}

/**
 * The skirmish setup screen's choices (SPEC §2) as the page address carries them: strings, any of them missing or not one
 * the setup offers (the address can be edited), then the data's default. o: { mode, funds (a data/balance/economy.json
 * start_resources preset), tickets, cap (annihilation round cap), fog ('off'), bonus_manpower, bonus_munition, bonus_fuel }.
 * → { resources, tickets, roundCap, fog, bonus } for createMatch: tickets and round cap from data/balance/victory.json's
 * choices, the second side's bonus to its steps and limits (economy.json second_side_bonus_limits).
 */
export function skirmishChoices(o, data) {
  const e = data.balance.economy, v = data.balance.victory, offered = (x, list, otherwise) => (list.includes(Number(x)) ? Number(x) : otherwise);
  const bonus = Object.fromEntries(Object.entries(e.second_side_bonus_limits).map(([r, { step, max }]) => {
    const n = Number(o[`bonus_${r}`] ?? e.second_side_bonus[r] ?? 0);
    return [r, Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n / step) * step)) : e.second_side_bonus[r] ?? 0];
  }));
  return { resources: e.start_resources[o.funds] ?? Object.values(e.start_resources)[0], tickets: offered(o.tickets, v.ticket_choices, v.tickets),
    roundCap: (o.mode === 'annihilation' && offered(o.cap, v.round_cap_choices, 0)) || null, fog: o.fog !== 'off', bonus };
}

/** Add a new unit with the next free id (match.nextId). spec as createUnit, without id. → { state, id } */
export function spawnUnit(state, spec, data) {
  const id = `u${state.match.nextId}`;
  const unit = createUnit({ ...spec, id }, data);
  return { state: { ...state, match: { ...state.match, nextId: state.match.nextId + 1 }, units: { ...state.units, [id]: unit } }, id };
}
