// Sectors a map leaves out (v131, SPEC §3): one per HQ and per resource point (VPs sit inside one), each hex taking the
// nearest seed on the ground (in hexes), HQ sectors drawn bigger; out-of-bounds hexes belong to none. On a map that is a
// 180° turn of itself the second half is the mirror of the first, so ties fall the same way for both sides.
import { key } from '../hex/index.js';
import { hexCentre } from './geometry.js';

const mid = keys => { const ps = keys.map(k => { const [c, r] = k.split(',').map(Number); return hexCentre({ c, r }); }); return { x: ps.reduce((a, p) => a + p.x, 0) / ps.length, y: ps.reduce((a, p) => a + p.y, 0) / ps.length }; };

/**
 * cols, rows; structures: [{ id, kind, hexes }]; points: [{ id, kind, hex, twin? }]; oob(k) → true outside the play area.
 * → [{ id (the HQ's or point's id), hexes }], or [] with fewer than two seeds.
 */
export function autoSectors({ cols, rows, structures, points, oob = () => false }) {
  const hqWeight = cols >= 40 ? 3.5 : 1;   // legacy v131: HQ sectors reach this many hexes further
  const seeds = [...structures.filter(s => s.kind === 'hq').map(s => ({ id: s.id, at: mid(s.hexes), w: hqWeight })),
    ...points.filter(p => p.kind !== 'vp').map(p => ({ id: p.id, at: mid([p.hex, ...(p.twin ? [p.twin] : [])]), w: 0 }))];
  if (seeds.length < 2) return [];
  const nearest = h => {
    const q = hexCentre(h);
    let best = 0, bd = Infinity;
    seeds.forEach((s, i) => { const d = Math.hypot(q.x - s.at.x, q.y - s.at.y) - s.w; if (d < bd - 1e-9) { bd = d; best = i; } });
    return best;
  };
  const W = cols - 1, H = rows - 1, turned = p => hexCentre({ c: W, r: H }).x + hexCentre({ c: 0, r: 0 }).x - p.x;   // x after the 180° turn
  const twin = seeds.map(s => seeds.findIndex(o => Math.abs(o.at.x - turned(s.at)) < 1e-6 && Math.abs(o.at.y - (hexCentre({ c: 0, r: H }).y - s.at.y)) < 1e-6));
  const mirror = H % 2 === 1 && twin.every(i => i >= 0);   // odd row count above the last: the turn keeps the half-hex offset
  const at = {};
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const k = key({ c, r });
    if (oob(k)) continue;
    const seen = mirror && r * cols + c > (H - r) * cols + (W - c) ? at[key({ c: W - c, r: H - r })] : undefined;   // the mirror hex came first
    at[k] = seen !== undefined ? twin[seen] : nearest({ c, r });
  }
  return seeds.map((s, i) => ({ id: s.id, hexes: Object.keys(at).filter(k => at[k] === i) }));
}
