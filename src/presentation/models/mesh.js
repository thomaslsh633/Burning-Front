// Vehicle and team-weapon class templates (D7-1, D7-2h): a model's blueprint sizes (data/art/models.json) built into bake-engine meshes
// (bake.js; x forward, y left, z up, metres, origin on the ground under the hull's centre). Hull and turret are separate
// meshes so the turret can be baked in its own direction.
import { Mesh } from './bake.js';
import { TEAM_WEAPONS, paletteOf } from './team-weapons.js';
import { VEHICLES } from './vehicles.js';
import { BLUEPRINT_VEHICLES } from './blueprint-vehicles.js';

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

/** A team weapon (team-weapons.js): { hull: set up, packed: on the move }, in its side's paint, drawn k times its size (a
 *  squad's own gun by its barrel: squad.js gunScale). A gun with `tow` moves with its trails open, lifted by the crew: the
 *  set-up gun pitched `tow.pitch` degrees about its axle [x, z], muzzle down. centre: the x (metres) on the gun's axis
 *  nearest to every point of both meshes and every crew spot (0.25 m a man), so the drawn unit can sit on its hex centre. */
export function teamWeapon(m, paint, k = 1) {
  const make = TEAM_WEAPONS[m.builder], P = paletteOf(paint), hull = make(P, { de: m.de });
  let packed = make(P, { de: m.de, spread: 0 });
  if (m.tow) {
    const a = (m.tow.pitch * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), [ax, az] = m.tow.axle;
    packed = new Mesh();
    packed.add(hull, [c, 0, s, 0, 1, 0, -s, 0, c], [ax - c * ax - s * az, 0, az + s * ax - c * az]);   // about the axle: rear up
  }
  if (k !== 1) for (const g of [hull, packed]) for (let i = 0; i < g.P.length; i++) g.P[i] *= k;   // uniform: normals unchanged
  const pts = [...m.crew, ...m.packed].map(s => [s.at[0] * k, s.at[1] * k, 0.25]);
  for (const g of [hull, packed]) for (let i = 0; i < g.P.length; i += 3) pts.push([g.P[i], g.P[i + 1], 0]);
  const far = cx => Math.max(...pts.map(([x, y, r]) => Math.hypot(x - cx, y) + r));
  let [lo, hi] = [Math.min(...pts.map(p => p[0])), Math.max(...pts.map(p => p[0]))];
  for (let i = 0; i < 40; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (far(a) > far(b)) lo = a; else hi = b; }   // far() is convex
  return { hull, packed, centre: (lo + hi) / 2 };
}

/** A vehicle ported from v214 (vehicles.js) or drawn from blueprints (blueprint-vehicles.js): its builder's mesh in the side's paint, moved so the model's centre `x0`
 *  (v214's X0) is the origin. With a `pivot` (v214's tp: the turret ring centre, builder frame) the triangles built as
 *  the turret are a mesh of their own around it. → { hull, turret?, pivot? } */
export function vehicle(m, paint) {
  const all = (VEHICLES[m.builder] ?? BLUEPRINT_VEHICLES[m.builder])(paletteOf(paint)), x0 = m.x0 ?? 0, hull = new Mesh(), turret = m.pivot && new Mesh();
  hull.mats = all.mats;
  if (turret) turret.mats = all.mats;
  for (let j = 0; j < all.M.length; j++) {
    const top = turret && all.G[j], o = top ? m.pivot : [x0, 0, 0], i = j * 9;
    const v = k => [0, 1, 2].map(e => all.P[i + k * 3 + e] - o[e]), n = k => all.N.slice(i + k * 3, i + k * 3 + 3);
    (top ? turret : hull).tri(v(0), v(1), v(2), n(0), n(1), n(2), all.M[j]);
  }
  return turret ? { hull, turret, pivot: [m.pivot[0] - x0, m.pivot[1], m.pivot[2]] } : { hull };
}

const TEMPLATES = { tank, team_weapon: teamWeapon, vehicle };

/** A model record (data/art/models.json) built in a paint (a team weapon k times its size): { hull, turret?, pivot?, packed? }. */
export const build = (m, paint, k) => TEMPLATES[m.class](m, paint, k);
