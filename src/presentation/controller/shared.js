// Helpers every controller mode uses (map taps and tiles). No rules: those are asked of logic.
import { unitAt } from '../../logic/state/index.js';

/** The unit a tap on this hex means: one standing there or garrisoned there (passengers are inside their transport). */
export const occupant = (s, h) => unitAt(s, h) ?? Object.values(s.units).find(u => u.fsm.location === 'GARRISONED' && u.pos.c === h.c && u.pos.r === h.r);
export const same = (a, b) => a && b && a.c === b.c && a.r === b.r;
/** Every hex of the map. */
export const allHexes = s => { const out = []; for (let r = 0; r < s.map.rows; r++) for (let c = 0; c < s.map.cols; c++) out.push({ c, r }); return out; };
