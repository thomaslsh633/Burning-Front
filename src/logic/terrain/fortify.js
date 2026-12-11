// Field fortifications placed during a match (SPEC §3, data/balance/fortify.json): sandbag rows and wire on hex edges,
// tank traps as hex objects, mines hidden on hexes. Writes only GameState.map.changes:
//   segments['placed:<edgeKey>'] = { kind, hp, team }   a placed line; edgeAt reads it beside the map's own lines
//   hexes[k].object, hexes[k].team                      a placed object; its HP is its side's CoH3 entity (featureHp)
//   mines[k] = { team }                                 a mine; hidden from the other side (presentation asks mineKeys)
import { key, edgeKey } from '../hex/index.js';
import { featureHp } from './durability.js';

export const PLACED = 'placed';
const withChanges = (state, fn) => ({ ...state, map: { ...state.map, changes: fn(state.map.changes) } });
const NONE = state => ({ state, events: [] });

/** Place a fortification kind on hex h for team; dirs: the edge directions for an edges kind (build.fortifyEdges). */
export function placeFortification(state, data, h, kind, team, dirs = []) {
  const place = data.balance.fortify.kinds[kind]?.place, k = key(h);
  if (place === 'edges') {
    const hp = featureHp(state, data, data.rules.terrain.lines[kind], team).hp;
    const segs = Object.fromEntries(dirs.map(d => [`${PLACED}:${edgeKey(h, d)}`, { kind, hp, team }]));
    return NONE(withChanges(state, c => ({ ...c, segments: { ...c.segments, ...segs } })));
  }
  if (place === 'object') {
    const { hp, ...rest } = state.map.changes.hexes[k] || {};
    return NONE(withChanges(state, c => ({ ...c, hexes: { ...c.hexes, [k]: { ...rest, object: kind, team } } })));
  }
  if (place === 'mine') return NONE(withChanges(state, c => ({ ...c, mines: { ...(c.mines || {}), [k]: { team } } })));
  return NONE(state);
}

/** The mine on hex h ({ team }) or null. */
export const mineAt = (state, h) => state.map.changes.mines?.[key(h)] ?? null;

/** Hex keys of a side's own mines (what that side sees of them). */
export const mineKeys = (state, team) => Object.entries(state.map.changes.mines || {}).filter(([, m]) => m.team === team).map(([k]) => k);

/** The mine on h goes off and is gone. */
export function removeMine(state, h) {
  const { [key(h)]: gone, ...rest } = state.map.changes.mines || {};
  return NONE(gone ? withChanges(state, c => ({ ...c, mines: rest })) : state);
}
