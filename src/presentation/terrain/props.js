// Prop placement (docs/terrain-asset-plan.md T4, §2 rule 5): where each instance of a look's models stands in its hex,
// seeded by the hex and the map, so a map always looks the same. A prop may overhang a neighbour hex; the rules and the
// tap still go to the hex centre. The meshes are presentation/models' (props.js).
import { hash01 } from './decals.js';

const ROOT3 = Math.sqrt(3);

/**
 * The props of hex h, in hex radii (world): `look.per_hex` [min, max] instances of `look.models`, one in the middle
 * when alone or from five up, the others on a ring 0.3–0.55 radius out. look: a prop look (or null → []).
 * → [{ model, u, v, turn (degrees: the look's `turn` (a field's rows), else a seeded multiple of 60, so six frames per model
 *   serve every camera 60° apart), variant (0–2) }]
 */
export function propsOf(h, look, seed) {
  if (!look?.models || !look.per_hex) return [];
  const { c, r } = h, x0 = ROOT3 * (c + (r & 1) / 2), y0 = 1.5 * r, out = [], H = salt => hash01(c, r, salt, seed);
  const put = (u, v, salt) => out.push({ model: look.models[Math.floor(H(salt) * look.models.length)], u: x0 + u, v: y0 + v, turn: look.turn ?? 60 * Math.floor(H(salt + 1) * 6), variant: Math.floor(H(salt + 2) * 3) });
  const [lo, hi] = look.per_hex, n = lo + Math.floor(H(101) * (hi - lo + 1)), mid = n === 1 || n >= 5, ring = n - (mid ? 1 : 0), a0 = H(102) * 2 * Math.PI;
  if (mid) put((H(103) - 0.5) * 0.2, (H(104) - 0.5) * 0.2, 110);
  for (let i = 0; i < ring; i++) {
    const a = a0 + (2 * Math.PI * i) / ring + (H(120 + i) - 0.5) * 0.6, d = 0.3 + 0.25 * H(140 + i);
    put(d * Math.cos(a), d * Math.sin(a), 160 + 3 * i);
  }
  return out;
}
