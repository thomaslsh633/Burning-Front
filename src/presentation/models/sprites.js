// Baked unit sprites (D7-1, docs/art-direction.md §5.2): each model part is baked once per 15° direction at BAKE px per
// metre and cached; the renderer scales it to the zoom when it draws, so zooming never re-bakes.
import { build, project } from './mesh.js';

const BAKE = 32, STEP = 15;   // px per metre (2× the closest phone zoom), degrees per frame (24 frames)

/**
 * art: data/art/models.json; makeCanvas(w, h) → a canvas (offscreen). → { has(sbps), draw(ctx, unit, faction, x, y, opts) }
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
    if (!frames.has(k)) {
      const polys = project(mesh(id, faction)[part], step * STEP, pitch, BAKE), xs = polys.flatMap(p => p.pts.map(q => q[0])), ys = polys.flatMap(p => p.pts.map(q => q[1]));
      const x0 = Math.floor(Math.min(...xs)) - 1, y0 = Math.floor(Math.min(...ys)) - 1, canvas = makeCanvas(Math.ceil(Math.max(...xs)) - x0 + 2, Math.ceil(Math.max(...ys)) - y0 + 2);
      const g = canvas.getContext('2d');
      for (const p of polys) {
        g.beginPath(); p.pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x - x0, y - y0)); g.closePath();
        g.fillStyle = p.fill; g.fill(); g.strokeStyle = p.fill; g.lineWidth = 0.6; g.stroke();   // the stroke closes hairline seams between faces
      }
      frames.set(k, { canvas, ox: -x0, oy: -y0 });
    }
    return frames.get(k);
  };
  const step = deg => ((Math.round(deg / STEP) % 24) + 24) % 24;
  return {
    has: sbps => sbps in bySquad,
    /** Hull at (x, y) on the ground, turret on its pivot, turned to its own direction. */
    draw(ctx, unit, faction, x, y, { angle, turret = angle, scale, pitch, alpha = 1 }) {
      const id = bySquad[unit.sbps], k = scale / BAKE, m = mesh(id, faction), a = step(angle), ca = Math.cos(a * STEP * Math.PI / 180), sa = Math.sin(a * STEP * Math.PI / 180);
      const blit = (f, px, py) => ctx.drawImage(f.canvas, px - f.ox * k, py - f.oy * k, f.canvas.width * k, f.canvas.height * k);
      ctx.globalAlpha = alpha;
      blit(frame(id, faction, 'hull', a, pitch), x, y);
      if (m.turret) {
        const [px, py, pz] = m.pivot, sp = Math.sin(pitch * Math.PI / 180), cp = Math.cos(pitch * Math.PI / 180);
        blit(frame(id, faction, 'turret', step(turret), pitch), x + (px * ca - py * sa) * scale, y + ((px * sa + py * ca) * sp - pz * cp) * scale);
      }
      ctx.globalAlpha = 1;
    },
  };
}
