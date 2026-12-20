// Map decor (docs/terrain-asset-plan.md T8): the set dressing a map places by hand (a jetty, lamp posts, flower pots, a
// cart), in its theatre's `decor` looks. Shaped like structure pieces (structures.js) so the renderer draws them with the
// buildings; a prop look's piece is drawn with the prop meshes (prop: true). No rule reads decor. Reads the state; never
// changes it.
import { mapOf } from '../../logic/terrain/index.js';

const ROOT3 = Math.sqrt(3), R_M = 7 / ROOT3;   // a hex radius in metres
const hash = s => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 11);
const centre = k => { const [c, r] = k.split(',').map(Number); return { c, r, u: ROOT3 * (c + (r & 1) / 2), v: 1.5 * r }; };

/**
 * → [{ id, kind, look, model, u, v (hex radii), angle (degrees), cells ([[0, 0]], and [7, 0] for the hex it runs out
 * over), hexes, state: 'intact', variant 0–2, prop }]. The angle: toward `to`, else the entry's `angle`, else a seeded
 * multiple of 60°. lookAt(kind) → the theatre's decor look or null (then nothing).
 */
export function decorPieces(state, data, lookAt) {
  return (mapOf(state, data).decor ?? []).flatMap((d, i) => {
    const look = lookAt(d.kind), h = hash(`${d.kind}@${d.hex}#${i}`);
    if (!look?.models?.length) return [];
    const a = centre(d.hex), b = d.to && centre(d.to), [ex, ey] = d.at ?? [0, 0];
    const angle = b ? Math.round((Math.atan2(b.v - a.v, b.u - a.u) * 180) / Math.PI + 360) % 360 : d.angle ?? (h % 6) * 60;
    return [{ id: `decor:${i}`, kind: d.kind, look, model: look.models[h % look.models.length], u: a.u + ex / R_M, v: a.v + ey / R_M, angle,
      cells: b ? [[0, 0], [7, 0]] : [[0, 0]], hexes: [a, ...(b ? [b] : [])].map(({ c, r }) => ({ c, r })), state: 'intact', variant: (h >>> 5) % 3, prop: look.class === 'prop' }];
  });
}
