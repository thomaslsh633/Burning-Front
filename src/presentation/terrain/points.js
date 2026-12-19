// Capture point masts (docs/terrain-asset-plan.md T6 batch 2): a model on each point's hex (both hexes of a twin middle
// point), the theatre's `points` look by kind (vp, else resource), turned by a multiple of 60° seeded by the id. Shaped
// like structure pieces (structures.js) so the renderer draws both the same way. Reads the state; never changes it.
import { mapOf } from '../../logic/terrain/index.js';

const ROOT3 = Math.sqrt(3), hash = s => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 11);

/** → [{ id, kind, look, model, u, v (hex radii), angle, cells: [[0, 0]], hexes: [{ c, r }], state: 'intact', variant: 0 }]; lookAt('vp' | 'resource') → look | null. */
export function pointPieces(state, data, lookAt) {
  const out = [];
  for (const p of mapOf(state, data).points) {
    const look = lookAt(p.kind === 'vp' ? 'vp' : 'resource'), h = hash(p.id);
    if (!look?.models?.length) continue;
    for (const k of [p.hex, ...(p.twin ? [p.twin] : [])]) {
      const [c, r] = k.split(',').map(Number);
      out.push({ id: p.id, kind: p.kind, look, model: look.models[h % look.models.length], u: ROOT3 * (c + (r & 1) / 2), v: 1.5 * r, angle: (h % 6) * 60, cells: [[0, 0]], hexes: [{ c, r }], state: 'intact', variant: 0 });
    }
  }
  return out;
}
