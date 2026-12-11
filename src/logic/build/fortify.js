// Field fortifications (2026-12-11, user; data/balance/fortify.json, SPEC §3): who may place which kind, where, at what
// price. A kind is on a unit's menu when the unit's CoH3 build menu holds one of the kind's entities. The map change is
// logic/terrain's (placeFortification); the route pays and spends the action. Mine detectors and sweeping: the end of the file.
import { distance, direction, inside, key, fromKey } from '../hex/index.js';
import { unitAt } from '../state/index.js';
import { mapOf, hexAt, structureAt, mineAt } from '../terrain/index.js';
import { canAfford } from '../economy/index.js';

const cfg = data => data.balance.fortify;

/** Kinds the unit may place (its CoH3 build menu). */
export function fortifyKinds(unit, data) {
  const menu = data.units.sbps[unit.sbps]?.build?.menu || [];
  return Object.entries(cfg(data).kinds).filter(([, k]) => k.from.some(e => menu.includes(e))).map(([id]) => id);
}

/** An edges kind goes on the target hex's front edge and both front sides, facing away from the builder. */
export const fortifyEdges = (unit, hex) => { const d = direction(unit.pos, hex); return [(d + 5) % 6, d, (d + 1) % 6]; };

/** Fortify { unit, kind, hex } → reason or null. */
export function validateFortify(state, cmd, data) {
  const u = state.units[cmd.unit], k = cfg(data).kinds[cmd.kind];
  if (!k || !fortifyKinds(u, data).includes(cmd.kind) || u.fsm.life !== 'ACTIVE' || u.fsm.location !== 'ON_MAP') return 'cannot_build';
  if (!cmd.hex || !inside(cmd.hex, state.map.cols, state.map.rows)) return 'bad_hex';
  const d = distance(u.pos, cmd.hex), r = cfg(data).range_hex;
  if (d < r.min) return 'too_close';
  if (d > r.max) return 'too_far';
  const t = hexAt(state, data, cmd.hex);
  if (t.oob || t.ground.cost.infantry == null || structureAt(state, data, cmd.hex)) return 'bad_hex';
  if (k.place !== 'edges') {   // a hex of its own: open ground, no point, no mine
    if (t.feature || mapOf(state, data).points.some(p => p.hex === key(cmd.hex)) || mineAt(state, cmd.hex)) return 'bad_hex';
    if (unitAt(state, cmd.hex)) return 'hex_occupied';
  }
  return canAfford(state, u.team, k.cost) ? null : 'cannot_afford';
}

const carries = (unit, data, list) => (data.units.sbps[unit.sbps]?.abilities || []).some(a => list.includes(a));
const active = u => u.fsm.life === 'ACTIVE' && u.fsm.location === 'ON_MAP';

/** Can the unit clear mines (a CoH3 defuse ability)? */
export const canSweep = (unit, data) => carries(unit, data, cfg(data).sweep.defuse);

/** Enemy mines a side sees now: within sweep.detect_hex of one of its active units with a mine detector. → ["c,r"] */
export function detectedMines(state, data, team) {
  const sw = cfg(data).sweep, eyes = Object.values(state.units).filter(u => u.team === team && active(u) && carries(u, data, sw.detect));
  return Object.entries(state.map.changes.mines || {})
    .filter(([k, m]) => m.team !== team && eyes.some(u => distance(u.pos, fromKey(k)) <= sw.detect_hex)).map(([k]) => k);
}

/** Sweep { unit, hex }: a mine the side sees, within sweep.range_hex. An unseen hex is bad_hex whatever is there (no leak). */
export function validateSweep(state, cmd, data) {
  const u = state.units[cmd.unit];
  if (!canSweep(u, data) || !active(u)) return 'cannot_sweep';
  if (!cmd.hex || !detectedMines(state, data, u.team).includes(key(cmd.hex))) return 'bad_hex';
  return distance(u.pos, cmd.hex) <= cfg(data).sweep.range_hex ? null : 'too_far';
}
