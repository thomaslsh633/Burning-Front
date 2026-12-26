// Prop placement (docs/terrain-asset-plan.md T4, §2 rule 5): where each instance of a look's models stands in its hex,
// seeded by the hex and the map, so a map always looks the same. A prop may overhang a neighbour hex; the rules and the
// tap still go to the hex centre. The meshes are presentation/models' (props.js).
import { hash01 } from './decals.js';

const ROOT3 = Math.sqrt(3), R_M = 7 / ROOT3;   // a hex radius in metres
const GOLDEN = Math.PI * (3 - Math.sqrt(5)), SPREAD = 0.75;   // sunflower spiral: the golden angle; how far out the props spread (hex radii; the edge is 0.87)

/**
 * The props of hex h, in hex radii (world): `look.per_hex` [min, max] instances of `look.models`, spread over the hex on a
 * sunflower spiral (even spacing, out to 0.75 radius, nudged by the seed), so neighbouring hexes' props meet across their
 * edge and no hex lattice shows (S5); a lone prop stands off the middle. look: a prop look (or null → []).
 * → [{ model, u, v, turn (degrees: the look's `turn` (a field's rows), else a seeded multiple of 60, so six frames per model
 *   serve every camera 60° apart), variant (0–2) }]
 */
export function propsOf(h, look, seed) {
  if (look?.models && look.rows) return grove(h, look, seed);
  if (!look?.models || !look.per_hex) return [];
  const { c, r } = h, x0 = ROOT3 * (c + (r & 1) / 2), y0 = 1.5 * r, out = [], H = salt => hash01(c, r, salt, seed);
  const [lo, hi] = look.per_hex, n = lo + Math.floor(H(101) * (hi - lo + 1)), a0 = H(102) * 2 * Math.PI;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * GOLDEN, d = SPREAD * Math.sqrt((i + 0.5) / n), u = d * Math.cos(a) + (H(120 + i) - 0.5) * 0.1, v = d * Math.sin(a) + (H(140 + i) - 0.5) * 0.1, salt = 160 + 3 * i;
    out.push({ model: look.models[Math.floor(H(salt) * look.models.length)], u: x0 + u, v: y0 + v, turn: look.turn ?? 60 * Math.floor(H(salt + 1) * 6), variant: Math.floor(H(salt + 2) * 3) });
  }
  return out;
}

/**
 * An orchard or grove (T8): its trees on one lattice across the whole map, `look.rows` [along, across] metres apart, the
 * rows at `look.turn`° and every other row shifted half a step (quincunx planting), each tree nudged by its own seed and
 * placed in the hex its spot falls in, so rows run on unbroken from hex to hex. Same output as propsOf; trees turn by a
 * seeded multiple of 60°.
 */
function grove(h, look, seed) {
  const { c, r } = h, x0 = ROOT3 * (c + (r & 1) / 2), y0 = 1.5 * r, [a, b] = look.rows.map(m => m / R_M), t = ((look.turn ?? 0) * Math.PI) / 180;
  const ca = Math.cos(t), sa = Math.sin(t), pa = x0 * ca + y0 * sa, pb = -x0 * sa + y0 * ca, out = [];
  // inside this hex (pointy-top, radius 1): within the three flat pairs, half-open so a spot on a shared edge goes to one hex
  const inHex = (du, dv) => [[1, 0], [0.5, ROOT3 / 2], [-0.5, ROOT3 / 2]].every(([nx, ny]) => { const d = du * nx + dv * ny; return d >= -ROOT3 / 2 && d < ROOT3 / 2; });
  for (let j = Math.floor((pb - 1) / b); j <= Math.ceil((pb + 1) / b); j++) for (let i = Math.floor((pa - 1) / a) - 1; i <= Math.ceil((pa + 1) / a); i++) {
    const H = salt => hash01(i, j, salt, seed), A = (i + (j & 1) / 2 + (H(1) - 0.5) * 0.12) * a, B = (j + (H(2) - 0.5) * 0.08) * b;
    const u = A * ca - B * sa, v = A * sa + B * ca;
    if (inHex(u - x0, v - y0)) out.push({ model: look.models[Math.floor(H(3) * look.models.length)], u, v, turn: 60 * Math.floor(H(4) * 6), variant: Math.floor(H(5) * 3) });
  }
  return out;
}

