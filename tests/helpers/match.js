// Small matches for logic tests: real unit data, a compiled test map, blue to move with fresh budgets.
import { createMatch } from '../../src/logic/state/index.js';
import { refreshUnit } from '../../src/logic/turn/index.js';
import { compileMap } from '../../src/logic/terrain/index.js';
import { gameData } from './game-data.js';

/**
 * units: [{ team, sbps, pos, facing?, stance?, id? }]
 * map: { cols, rows, terrain: { "c,r": { ground?, object?, elev? } }, edges: { edgeKey: kind }, lines, structures, points, sectors (default none), production, decor, mines: [{ team, hex }] } (map definition layers)
 * map.mode: match mode, default capture (without VPs it never ends; annihilation ends when a side has nothing left).
 * → { state, data } with data.maps.test the compiled map. Blue units get their turn budget; red counter fire is not armed
 * (end the turn twice with EndTurn for a real enemy turn).
 */
export function testMatch(units, map = {}) {
  const def = { meta: { id: 'test', cols: map.cols ?? 12, rows: map.rows ?? 10 }, hexes: map.terrain, edges: map.edges, lines: map.lines, structures: map.structures,
    points: map.points, sectors: map.sectors ?? [], production: map.production, decor: map.decor, mines: map.mines };   // no auto sectors unless a test asks
  const base = gameData();
  const compiled = compileMap(def, base.rules.terrain);
  if (compiled.errors.length) throw new Error(compiled.errors.join('\n'));
  const data = { ...base, maps: { ...base.maps, test: compiled.map } };
  let state = createMatch({ map: { id: 'test' }, mode: map.mode ?? 'capture', order: ['blue', 'red'], rng: 1,
    teams: { blue: { faction: 'american', resources: { manpower: 600, munition: 10, fuel: 20 }, rally: { c: 0, r: 0 } },
      red: { faction: 'german', resources: { manpower: 600, munition: 10, fuel: 20 }, rally: { c: 11, r: 9 } } },
    units }, data);
  state = { ...state, match: { ...state.match, turn: 1, side: 'blue' } };
  for (const u of Object.values(state.units)) if (u.team === 'blue') state = refreshUnit(state, u.id, data).state;
  return { state, data };
}

/** Set fields on one unit (test setup only). */
export const tweak = (state, id, patch) => ({ ...state, units: { ...state.units, [id]: { ...state.units[id], ...patch } } });
