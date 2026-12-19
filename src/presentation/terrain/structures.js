// Structure pieces (docs/terrain-asset-plan.md T6): one per map building, its model laid along its footprint, in the state
// the match left it, for the renderer to draw as one mesh. A model's x axis runs along the footprint's longest row of
// hexes (a lone hex: one of the three hex axes, either way, seeded by the building's id; a bridge: the axis with land at
// both ends); the model gets its footprint's hex centres in its own frame (metres) and builds to fit them. Reads the
// state; never changes it.
import { mapOf } from '../../logic/terrain/index.js';
import { hexOfPoint } from './ground.js';

const ROOT3 = Math.sqrt(3), R_M = 7 / ROOT3;   // a hex radius in metres (7 m across the flats)
const hash = s => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 11);
const centre = k => { const [c, r] = k.split(',').map(Number); return { c, r, u: ROOT3 * (c + (r & 1) / 2), v: 1.5 * r }; };

/**
 * → [{ id, kind, look, model, u, v (the footprint's middle, hex radii), angle (degrees: the model's x axis on the ground),
 * cells ([[x, y], …] the footprint's hex centres in the model's frame, metres), hexes ([{ c, r }]), state ('intact' |
 * 'damaged' at half HP or less | 'ruin' once collapsed), variant 0–2 }]. lookAt(kind) → the theatre's look or null.
 * The model: the look's `models`, else its `by_faction` list for the owner's faction (else the first list), picked by
 * the id. A tier site not built yet gives nothing (it is no building).
 */
export function structurePieces(state, data, lookAt) {
  const m = mapOf(state, data), rules = data.rules.terrain.structures, out = [];
  const land = ({ c, r }) => c >= 0 && r >= 0 && c < m.cols && r < m.rows && data.rules.terrain.ground[m.hexes[`${c},${r}`]?.ground ?? data.rules.terrain.default_ground]?.cost.infantry != null;
  for (const [id, s] of Object.entries(m.structures)) {
    const ch = state.map.changes.structures[id] ?? {}, look = lookAt(s.kind);
    if (ch.unbuilt || !look) continue;
    const list = look.models ?? look.by_faction?.[state.teams?.[s.team]?.faction] ?? Object.values(look.by_faction ?? {})[0];
    if (!list?.length) continue;
    const hx = s.hexes.map(centre), u = hx.reduce((a, h) => a + h.u, 0) / hx.length, v = hx.reduce((a, h) => a + h.v, 0) / hx.length, h0 = hash(id);
    // the axis (0°, 60° or 120°) a bridge has land at both ends of, then the one the footprint is longest along, then
    // narrowest across; ties and a lone hex by the id
    const spans = [0, 60, 120].map((a, i) => {
      const t = (a * Math.PI) / 180, along = hx.map(h => (h.u - u) * Math.cos(t) + (h.v - v) * Math.sin(t)), across = hx.map(h => -(h.u - u) * Math.sin(t) + (h.v - v) * Math.cos(t));
      const end = d => hexOfPoint(u + d * Math.cos(t), v + d * Math.sin(t)), banks = rules[s.kind].deck ? +land(end(Math.max(...along) + ROOT3)) + +land(end(Math.min(...along) - ROOT3)) : 0;
      return { a, banks, L: Math.max(...along) - Math.min(...along), W: Math.max(...across) - Math.min(...across), tie: (h0 + i) % 3 };
    }).sort((p, q) => q.banks - p.banks || q.L - p.L || p.W - q.W || p.tie - q.tie);
    const angle = spans[0].a + ((h0 >>> 3) & 1 ? 180 : 0), t = (angle * Math.PI) / 180;
    const cells = hx.map(h => [((h.u - u) * Math.cos(t) + (h.v - v) * Math.sin(t)) * R_M, (-(h.u - u) * Math.sin(t) + (h.v - v) * Math.cos(t)) * R_M].map(x => Math.round(x * 1000) / 1000));
    const full = rules[s.kind].hp, hp = ch.hp ?? full;
    out.push({ id, kind: s.kind, look, model: list[h0 % list.length], u, v, angle, cells, hexes: hx.map(({ c, r }) => ({ c, r })),
      state: ch.collapsed ? 'ruin' : hp <= full * 0.5 ? 'damaged' : 'intact', variant: (h0 >>> 5) % 3 });
  }
  return out;
}
