// Baked unit sprites (D7, docs/art-direction.md §5.2): each model part is baked once per 15° direction at BAKE px per
// metre through the bake engine and cached; the renderer scales it to the zoom when it draws, so zooming never re-bakes.
import { build } from './mesh.js';
import { bakeSprite } from './bake.js';

const BAKE = 32, STEP = 15;   // px per metre (2× the closest phone zoom), degrees per frame (24 frames)

/**
 * art: data/art (models, paints); makeCanvas(w, h) → a canvas (offscreen). → { has(sbps), draw(ctx, unit, faction, x, y, opts) }
 * opts: { angle, turret (deg on screen), scale (px per metre on screen), pitch, alpha }
 */
export function createModels(art, makeCanvas) {
  const bySquad = {};
  for (const [id, m] of Object.entries(art.models)) for (const sq of m.squads) bySquad[sq] = id;
  const meshes = new Map(), frames = new Map();
  const mesh = (id, faction) => {
    const k = `${id}|${faction}`;
    if (!meshes.has(k)) meshes.set(k, build(art.models[id], art.paints[faction] ?? art.paints.default));
    return meshes.get(k);
  };
  /** One part baked at a 15° step: { canvas, ox, oy } (the model origin inside the canvas). */
  const frame = (id, faction, part, step, pitch) => {
    const k = `${id}|${faction}|${part}|${step}|${pitch}`;
    if (!frames.has(k)) frames.set(k, bakeSprite(mesh(id, faction)[part], { yaw: (step * STEP * Math.PI) / 180, pitch, scale: BAKE, makeCanvas, shadow: part === 'hull' }));
    return frames.get(k);
  };
  const step = deg => ((Math.round(deg / STEP) % 24) + 24) % 24;
  return {
    has: sbps => sbps in bySquad,
    /** Hull at (x, y) on the ground, turret on its pivot, turned to its own direction. */
    draw(ctx, unit, faction, x, y, { angle, turret = angle, scale, pitch, alpha = 1 }) {
      const id = bySquad[unit.sbps], k = scale / BAKE, m = mesh(id, faction), a = step(angle), r = (a * STEP * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
      const blit = (f, px, py) => ctx.drawImage(f.canvas, px - f.ox * k, py - f.oy * k, f.canvas.width * k, f.canvas.height * k);
      ctx.globalAlpha = alpha;
      blit(frame(id, faction, 'hull', a, pitch), x, y);
      if (m.turret) {   // the pivot turned with the hull (model y is left: the map's y is its negative)
        const [px, py, pz] = m.pivot, X = px, Y = -py, sp = Math.sin((pitch * Math.PI) / 180), cp = Math.cos((pitch * Math.PI) / 180);
        blit(frame(id, faction, 'turret', step(turret), pitch), x + (X * c - Y * s) * scale, y + ((X * s + Y * c) * sp - pz * cp) * scale);
      }
      ctx.globalAlpha = 1;
    },
  };
}
