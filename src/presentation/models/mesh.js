// Vehicle and team-weapon class templates (D7-1, D7-2h): a model's blueprint sizes (data/art/models.json) built into bake-engine meshes
// (bake.js; x forward, y left, z up, metres, origin on the ground under the hull's centre). Hull and turret are separate
// meshes so the turret can be baked in its own direction.
import { Mesh } from './bake.js';
import { TEAM_WEAPONS, paletteOf } from './team-weapons.js';

/** The tank template: tracks, hull with a glacis, turret, gun. → { hull: Mesh, turret: Mesh (around its pivot), pivot: [x, y, z] } */
export function tank(m, paint) {
  const L = m.length, W = m.width, H = m.height, t = m.turret, dark = paint.map(v => Math.round(v * 0.72));
  const tw = W * 0.2, th = H * 0.32, hh = H - t.height, gl = m.glacis ?? 0.9, hull = new Mesh(), turret = new Mesh();
  const body = hull.mat(paint, { spec: 0.08 }), trk = hull.mat([58, 54, 48], { spec: 0.06, noise: 1.4 });
  for (const y0 of [W / 2 - tw, -W / 2]) hull.prismXZ([[-L / 2, th * 0.55], [-L / 2 + 0.35, 0], [L / 2 - 0.35, 0], [L / 2, th * 0.55], [L / 2 - 0.15, th], [-L / 2 + 0.15, th]], y0, y0 + tw, trk);
  hull.prismXZ([[-L / 2 + 0.1, th * 0.45], [L / 2 - 0.25, th * 0.45], [L / 2, hh * 0.62], [L / 2 - gl, hh], [-L / 2 + 0.1, hh]], -W * 0.47, W * 0.47, body);
  const tb = turret.mat(paint, { spec: 0.08 }), gun = turret.mat(dark, { spec: 0.22, noise: 0.5 });
  turret.prismXZ([[-t.length / 2, 0], [t.length / 2, 0], [t.length / 2 - (t.slope ?? 0.25), t.height], [-t.length / 2 + 0.1, t.height]], -t.width / 2, t.width / 2, tb);
  turret.lathe('x', [t.length / 2 - 0.1, 0, t.height * 0.45], [[0, 0], [0, m.gun.radius], [m.gun.length, m.gun.radius], [m.gun.length, 0]], 8, gun);
  return { hull, turret, pivot: [t.x ?? 0, 0, hh] };
}

/** A team weapon (team-weapons.js): { hull: set up, packed: trails closed for travelling }, in its side's paint. */
export function teamWeapon(m, paint) {
  const make = TEAM_WEAPONS[m.builder], P = paletteOf(paint);
  return { hull: make(P, { de: m.de }), packed: make(P, { de: m.de, spread: 0 }) };
}

const TEMPLATES = { tank, team_weapon: teamWeapon };

/** A model record (data/art/models.json) built in a paint: { hull, turret?, pivot?, packed? }. */
export const build = (m, paint) => TEMPLATES[m.class](m, paint);
