// Vehicle, team-weapon and structure class templates (D7-1, D7-2h, structure batch 3): a model record
// (data/art/models.json) built into bake-engine meshes (bake.js; x forward, y left, z up, metres, origin on the ground
// under the hull's centre). Hull and turret are separate meshes so the turret can be baked in its own direction.
import { Mesh } from './bake.js';
import { TEAM_WEAPONS, paletteOf } from './team-weapons.js';
import { VEHICLES } from './vehicles.js';
import { BLUEPRINT_VEHICLES } from './blueprint-vehicles.js';
import { EMPLACEMENTS } from './emplacements.js';

/** A team weapon (team-weapons.js): { hull: set up, packed: on the move }, in its side's paint, drawn k times its size (a
 *  squad's own gun by its barrel: squad.js gunScale). A gun with `tow` moves with its trails open, lifted by the crew: the
 *  set-up gun pitched `tow.pitch` degrees about its axle [x, z], muzzle down. Each form sits on its hex centre by its own
 *  middle: centre, the x (metres) on the set-up gun's axis nearest to its pit's contents (its low parts, under 0.5 m: carriage,
 *  trails, legs, 0.15 m to spare; its crew at their spots, 0.35 m to stand), so it stands in the middle of its pit; packedCentre,
 *  the x nearest to every point of the packed mesh and every packed slot (0.25 m a man). pit: the radius (metres, from centre)
 *  of the round gun pit holding those contents (S7 batch 2); reach: how far the set-up gun reaches ahead of centre (its muzzle).
 *  rim: how far those low parts reach (the same measure) in each of RIM sectors of the map's turn from the muzzle (model y is
 *  left: sector i covers i·360/RIM … (i+1)·360/RIM degrees); spots: each set-up crew slot's [turn, reach] alike (S7 batch 4: a
 *  ring cut down to its hex opens where they pass it). left (a carried weapon: its packed slots have a carrier): the set-up
 *  weapon its dead crew left on the ground, built without what the crew holds (a mortar's bomb over the muzzle, ammo boxes);
 *  its packed form is a shoulder load that would float. */
const RIM = 72;   // a team weapon's rim sectors (5° each)
export function teamWeapon(m, paint, k = 1) {
  const make = TEAM_WEAPONS[m.builder], P = paletteOf(paint), hull = make(P, { de: m.de });
  let packed = make(P, { de: m.de, spread: 0 });
  const left = m.packed?.some(s => s.carry) ? make(P, { de: m.de, crew: 0 }) : null;
  if (m.tow) {
    const a = (m.tow.pitch * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), [ax, az] = m.tow.axle;
    packed = new Mesh();
    packed.add(hull, [c, 0, s, 0, 1, 0, -s, 0, c], [ax - c * ax - s * az, 0, az + s * ax - c * az]);   // about the axle: rear up
  }
  if (k !== 1) for (const g of [hull, packed, left]) for (let i = 0; i < (g?.P.length ?? 0); i++) g.P[i] *= k;   // uniform: normals unchanged
  const inPit = m.crew.map(s => [s.at[0] * k, s.at[1] * k, 0.35]), onMove = (m.packed ?? []).map(s => [s.at[0] * k, s.at[1] * k, 0.25]);   // no packed slots: an emplacement's gun only
  for (let i = 0; i < hull.P.length; i += 3) if (hull.P[i + 2] < 0.5 * k) inPit.push([hull.P[i], hull.P[i + 1], 0.15]);
  for (let i = 0; i < packed.P.length; i += 3) onMove.push([packed.P[i], packed.P[i + 1], 0]);
  const centre = middle(inPit), packedCentre = middle(onMove);
  const turn = (x, y) => (Math.atan2(-y, x - centre) + 2 * Math.PI) % (2 * Math.PI), rim = new Array(RIM).fill(0);
  const spots = m.crew.map(s => [turn(s.at[0] * k, s.at[1] * k), Math.hypot(s.at[0] * k - centre, s.at[1] * k) + 0.35]);
  let reach = 0;
  for (let i = 0; i < hull.P.length; i += 3) {
    const x = hull.P[i], y = hull.P[i + 1], b = Math.floor((turn(x, y) / (2 * Math.PI)) * RIM) % RIM;
    reach = Math.max(reach, x - centre);
    if (hull.P[i + 2] < 0.5 * k) rim[b] = Math.max(rim[b], Math.hypot(x - centre, y) + 0.15);
  }
  return { hull, packed, left, centre, packedCentre, pit: Math.max(...rim, ...spots.map(s => s[1])), reach, rim, spots };
}

/** The x on the axis nearest to all of `pts` ([x, y, room]: the farthest reach, room added, is least there). */
function middle(pts) {
  const far = cx => Math.max(...pts.map(([x, y, r]) => Math.hypot(x - cx, y) + r));
  let [lo, hi] = [Math.min(...pts.map(p => p[0])), Math.max(...pts.map(p => p[0]))];
  for (let i = 0; i < 40; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (far(a) > far(b)) lo = a; else hi = b; }   // far() is convex
  return (lo + hi) / 2;
}

/** A vehicle ported from v214 (vehicles.js) or drawn from blueprints (blueprint-vehicles.js), or a unit structure built in
 *  code (emplacements.js, structure batch 3): its builder's mesh in the side's paint, moved so the model's centre `x0`
 *  (v214's X0) is the origin. With a `pivot` (v214's tp: the turret ring centre, builder frame) the triangles built as
 *  the turret are a mesh of their own around it. → { hull, turret?, pivot? } */
function parts(all, m) {
  const x0 = m.x0 ?? 0, hull = new Mesh(), turret = m.pivot && new Mesh();
  hull.mats = all.mats;
  if (turret) turret.mats = all.mats;
  for (let j = 0; j < all.M.length; j++) {
    const top = turret && all.G[j], o = top ? m.pivot : [x0, 0, 0], i = j * 9;
    const v = k => [0, 1, 2].map(e => all.P[i + k * 3 + e] - o[e]), n = k => all.N.slice(i + k * 3, i + k * 3 + 3);
    (top ? turret : hull).tri(v(0), v(1), v(2), n(0), n(1), n(2), all.M[j]);
  }
  return turret ? { hull, turret, pivot: [m.pivot[0] - x0, m.pivot[1], m.pivot[2]] } : { hull };
}
export const vehicle = (m, paint) => parts((VEHICLES[m.builder] ?? BLUEPRINT_VEHICLES[m.builder])(paletteOf(paint)), m);
const structure = (m, paint) => parts(EMPLACEMENTS[m.builder](paletteOf(paint)), m);

const TEMPLATES = { team_weapon: teamWeapon, vehicle, structure };

/** A model record (data/art/models.json) built in a paint (a team weapon k times its size): { hull, turret?, pivot?, packed? }. */
export const build = (m, paint, k) => TEMPLATES[m.class](m, paint, k);
