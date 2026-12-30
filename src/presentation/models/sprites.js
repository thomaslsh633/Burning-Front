// Baked unit sprites (D7, docs/art-direction.md §5.2): each model part is baked once per 15° direction at BAKE px per
// metre through the bake engine and cached; the renderer scales it to the zoom when it draws, so zooming never re-bakes.
import { build } from './mesh.js';
import { Mesh, bakeSprite, bakeBust } from './bake.js';
import { dressedMesh, wornFigure } from './garment.js';
import { poseFor } from './poses.js';
import { addWeapon } from './weapons.js';
import { squadFigures, crewFigures, crewSlots, emplacementCrew, packedNow, riderFigures, gunScale, casualtyFigure, leaderFigure } from './squad.js';
import { TEAM_WEAPONS, paletteOf } from './team-weapons.js';
import { euler } from './gear.js';
import { poseBones } from './skin.js';
import { createBakeBudget } from './budget.js';

const BAKE = 32, STEP = 15;   // px per metre (2× the closest phone zoom), degrees per frame (24 frames)
const FIGURE_FRAMES = 600, FIGURE_MESHES = 96;   // figure cache caps (~10 KB a frame → ~6 MB), oldest dropped first

/** get-or-make in a Map kept to `cap` entries, least recently used dropped first. */
const mul3 = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));

const cached = (map, cap, k, make) => {
  let v = map.get(k);
  if (v === undefined) { v = make(); if (map.size >= cap) map.delete(map.keys().next().value); } else map.delete(k);
  map.set(k, v);
  return v;
};

/**
 * art: data/art (models, paints, figure …); makeCanvas(w, h) → a canvas (offscreen); units: data.units, to draw squads as
 * one figure per living member (D7-2h; without it only vehicle models) and team weapons as the gun (set up, or packed while
 * the unit is MOBILE) with its living crew at the gun's slots; an emplacement (art.emplacements, S7 batch 3) as its gun set
 * up and manned (emplacementCrew), a fighting position as nothing but its pit (pitOf). → { has(sbps), draw(ctx, unit, faction, x, y, opts) }
 * opts: { angle, turret (deg on screen), scale (px per metre on screen), pitch, alpha, act (a squad's poseOf act) }
 * drawFallen(ctx, unit, member, faction, x, y, opts): that member's casualty figure at his slot of a unit on (x, y)
 * (opts.fall: 0–1 through his fall, 1 lying).
 * Everything is baked through `bakes` (budget.js, shared with the other sprites: here within a budget, or in the bake
 * worker; without it a budget of `budget` ms by `now()`): startFrame() opens a frame; a man whose new look is not baked yet
 * keeps his last one (or waits, the first time), a vehicle or gun shows the nearest angle already baked (or waits, the
 * first time), and pending() says another frame is needed to finish them. jobs: { shape, part, figure }(job), what the
 * bake worker runs (a vehicle's shape: its parts' placing data without the meshes, all the page needs to draw them).
 */
export function createModels(art, makeCanvas, units, { budget = 8, now = () => performance.now(), bakes = createBakeBudget({ ms: budget, now }) } = {}) {
  // one human scale (data/art/infantry.json figure_scale): squad soldiers' images grow in their formation spots; team weapons
  // and vehicles grow whole, with their crews, riders and crew spots, so a man is the same size wherever he is
  const bySquad = {}, GROW = art.infantry?.figure_scale ?? 1, EMPLACED = art.emplacements ?? {};
  for (const [id, m] of Object.entries(art.models)) for (const sq of m.squads) bySquad[sq] = id;
  for (const [sq, e] of Object.entries(EMPLACED)) if (e.model) bySquad[sq] = e.model;   // an emplacement: its gun's model
  const meshes = new Map(), frames = new Map();
  const mesh = (id, faction, size = 1) => {   // size: a team weapon's gunScale
    const k = `${id}|${faction}|${size}`;
    if (!meshes.has(k)) {
      const m = art.models[id], parts = build(m, art.paints[faction] ?? art.paints.default, size);
      const low = P => P.reduce((lo, v, i) => (i % 3 === 2 && v < lo ? v : lo), Infinity), floor = parts.turret && low(parts.turret.P), bottom = low(parts.hull.P);   // the turret's lowest point, in its own frame; the hull's
      if (m.riders && art.figure) for (const f of riderFigures(m, art, faction, id)) {   // riders baked in: the vehicle hides what is inside it
        const t = (-f.turn * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), top = f.part === 'turret' && parts.turret, o = top ? m.pivot : [m.x0 ?? 0, 0, 0];   // a turret's crew turns with it
        const fig = figureMesh(f).M;   // a turret's crew is cut where the turret ends: below it he stands in the hull; a man in a pit where its floor is (structure batch 3)
        (top ? parts.turret : parts.hull).add(fig.above((top ? floor + o[2] : bottom) - f.z), [c, -s, 0, s, c, 0, 0, 0, 1], [f.slot[0] - o[0], f.slot[1] - o[1], f.z - o[2]]);
      }
      meshes.set(k, parts);
    }
    return meshes.get(k);
  };
  /** What drawing a model needs: its parts' placing data (pivot, centre, pit …), each mesh only as `true`. */
  const shapeJob = ({ id, faction, size }) => Object.fromEntries(Object.entries(mesh(id, faction, size)).map(([k, v]) => [k, v instanceof Mesh ? true : v]));
  const partJob = ({ id, faction, size, part, step, pitch }) => bakeSprite(mesh(id, faction, size)[part], { yaw: (step * STEP * Math.PI) / 180, pitch, scale: BAKE, makeCanvas, shadow: part !== 'turret' });
  const shapes = new Map();
  /** A model's shape once built (building its parts, a vehicle's riders dressed soldiers, is a bake). → shape, or undefined when refused */
  const built = (id, faction, size = 1) => {
    const key = `${id}|${faction}|${size}`;
    if (!shapes.has(key)) { const job = { kind: 'shape', key, id, faction, size }, s = bakes.bake(() => shapeJob(job), job); if (!s) return undefined; shapes.set(key, s); }
    return shapes.get(key);
  };
  /** One part baked at a 15° step: { canvas, ox, oy } (the model origin inside the canvas); refused: the nearest step already baked, or null. */
  const frame = (id, faction, part, step, pitch, size = 1) => {
    const at = s => `${id}|${faction}|${size}|${part}|${s}|${pitch}`;
    if (!frames.has(at(step))) {
      const job = { kind: 'part', key: at(step), id, faction, size, part, step, pitch }, f = bakes.bake(() => partJob(job), job);
      if (!f) { for (let d = 1; d <= 12; d++) { const n = frames.get(at((step + d) % 24)) ?? frames.get(at((step + 24 - d) % 24)); if (n) return n; } return null; }
      frames.set(at(step), f);
    }
    return frames.get(at(step));
  };
  const step = deg => ((Math.round(deg / STEP) % 24) + 24) % 24;
  const figMeshes = new Map(), figFrames = new Map(), last = new Map(), busts = new Map(), worn = new Map();
  const lookKey = f => [f.body ?? '', f.face ?? '', f.outfit, f.kit.join('+'), f.cap ?? '', f.capColour ?? '', f.mark ? `${f.mark.on}:${f.mark.light}` : '', f.net ? 'net' : '', f.model ?? '', f.cls, f.pose, f.variant, f.frame, f.carry ? Object.values(f.carry).join(':') : '', f.reach ? JSON.stringify(f.reach) : ''].join('|');
  /** A figure's posed, dressed and armed mesh: { M, head } (head: the Head bone's base in model space, for the portrait). */
  const figureMesh = f => {
    const k = `${f.body}|${f.face}`, fig = worn.get(k) ?? worn.set(k, wornFigure(art, f)).get(k);
    const p = poseFor(fig, art.poses, f.pose, f.cls, { build: art.look.build, frame: f.frame, variant: f.variant, ref: f.model ? art.arms.models[f.model] : undefined, reach: f.reach });
    const M = dressedMesh(fig, art.look, art.wardrobe, f.outfit, { pose: p.pose, kit: f.kit, cap: f.cap, capColour: f.capColour, mark: f.mark, net: f.net });
    // a held tool (binoculars, detector) is a small-arms model too; a carrier's tool is his load frame, the packed gun is drawn on it below
    if (p.weapon && (f.model || (p.tool && !f.carry))) addWeapon(M, art.arms, f.model ?? p.tool, p.weapon);
    if (p.weapon && f.carry) {   // the packed gun on his shoulder: its middle on the load frame, turned by carry_turn
      const c = f.carry, g = TEAM_WEAPONS[c.builder](paletteOf(art.paints[c.faction] ?? art.paints.default), { spread: 0, crew: 0, de: c.de });
      if (c.scale !== 1) for (let i = 0; i < g.P.length; i++) g.P[i] *= c.scale;   // the squad's own gun (gunScale)
      const mid = [0, 1, 2].map(e => { const v = g.P.filter((_, i) => i % 3 === e); return (Math.min(...v) + Math.max(...v)) / 2; });
      const R = mul3(p.weapon.R, euler(c.turn)), Rm = [0, 1, 2].map(e => R[e * 3] * mid[0] + R[e * 3 + 1] * mid[1] + R[e * 3 + 2] * mid[2]);
      M.add(g, R, p.weapon.h.map((x, e) => x - Rm[e]));
    }
    return { M, head: poseBones(fig, p.pose, art.look.build)[fig.bones.findIndex(b => b.name === 'Head')].h };
  };
  /** One soldier figure baked at one of 8 directions: { canvas, ox, oy }; over the frame's budget his last shown look, or null. */
  const figureJob = ({ f, dir, pitch }) => bakeSprite(cached(figMeshes, FIGURE_MESHES, lookKey(f), () => figureMesh(f).M), { yaw: (dir * 45 * Math.PI) / 180, pitch, scale: BAKE, makeCanvas });
  const figure = (f, dir, pitch, who) => {
    const fk = `${lookKey(f)}|${dir}|${pitch}`;
    let fr = figFrames.has(fk) ? cached(figFrames, FIGURE_FRAMES, fk) : undefined;
    if (!fr) { const job = { kind: 'figure', key: fk, f, dir, pitch }, made = bakes.bake(() => figureJob(job), job); if (made) fr = cached(figFrames, FIGURE_FRAMES, fk, () => made); }
    if (!fr) return last.get(who) ?? null;
    last.delete(who); last.set(who, fr);   // per man: what he showed last (most recent last, capped like the frames)
    if (last.size > FIGURE_FRAMES) last.delete(last.keys().next().value);
    return fr;
  };
  const isSquad = sbps => !!units && !!art.figure && ['squad', 'team_weapon'].includes(units.sbps[sbps]?.kind);

  return {
    startFrame: bakes.startFrame,
    pending: bakes.pending,
    jobs: { shape: shapeJob, part: partJob, figure: figureJob },
    /** A model's baked parts ({ hull, turret?, pivot? …}; a vehicle's riders in its hull) in a faction's paint. */
    mesh: (id, faction) => mesh(id, faction),
    has: sbps => sbps in bySquad || sbps in EMPLACED || isSquad(sbps),
    /** Hull at (x, y) on the ground, turret on its pivot, turned to its own direction; a squad as its living members in formation,
     *  or in a trench (S7): spots(n) → the canvas points its n men stand on, sink: how deep they stand (metres of a man), lip:
     *  how far below his spot (canvas px) the trench's near lip hides him. */
    draw(ctx, unit, faction, x, y, { angle, turret = angle, scale, pitch, alpha = 1, act, spots, sink = 0, lip = 0 }) {
      if (EMPLACED[unit.sbps]?.pit) return;   // a fighting position: its pit is all there is (pitOf)
      if (!(unit.sbps in bySquad)) return drawFigures(ctx, unit.id, squadFigures(unit, units, art, faction, act), x, y, { angle, scale, pitch, alpha, grow: GROW, spots, sink, lip });
      scale *= GROW;
      const id = bySquad[unit.sbps], k = scale / BAKE, m = built(id, faction), a = step(angle), r = (a * STEP * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
      if (!m) return;   // not built yet: a later frame
      const blit = (f, px, py) => f && ctx.drawImage(f.canvas, px - f.ox * k, py - f.oy * k, f.canvas.width * k, f.canvas.height * k);
      if (m.packed) {   // a team weapon: the crew in front of the gun's centre drawn over it, the rest under it
        const part = packedNow(unit) ? 'packed' : 'hull', gun = art.models[id];
        const size = gunScale(gun, unit.sbps), crew = EMPLACED[unit.sbps] ? emplacementCrew(unit, gun, EMPLACED[unit.sbps].crew) : unit, g = built(id, faction, size);
        if (!g) return;
        const shape = unit.fsm.life === 'DECREWED' && g.left ? 'left' : part;   // a carried weapon its crew left stands set up on the ground
        const carried = shape === 'packed' && gun.packed.some(s => s.carry);   // a carried gun is on a man's shoulder
        [x, y] = centred(g[shape === 'packed' ? 'packedCentre' : 'centre'], x, y, angle, scale, pitch);
        return drawFigures(ctx, unit.id, units && art.figure ? crewFigures(crew, units, art, faction, gun, act) : [], x, y, { angle, scale, pitch, alpha },
          carried ? undefined : () => { ctx.globalAlpha = alpha; blit(frame(id, faction, shape, a, pitch, size), x, y); });
      }
      const hull = frame(id, faction, 'hull', a, pitch);
      if (!hull) return;   // no step of it baked yet: a later frame (a turret alone would float)
      ctx.globalAlpha = alpha;
      blit(hull, x, y);
      if (m.turret) {   // the pivot turned with the hull (model y is left: the map's y is its negative)
        const [px, py, pz] = m.pivot, X = px, Y = -py, sp = Math.sin((pitch * Math.PI) / 180), cp = Math.cos((pitch * Math.PI) / 180);
        blit(frame(id, faction, 'turret', step(turret), pitch), x + (X * c - Y * s) * scale, y + ((X * s + Y * c) * sp - pz * cp) * scale);
      }
      ctx.globalAlpha = 1;
    },
    /** A set-up team weapon's or an emplacement's gun pit (S7 batch 2–4): { r, reach, bags, open } in metres on the map, the
     *  human scale and its gun's size in (mesh.js teamWeapon pit and reach: the pit's radius, no more than `cap`; how far the
     *  muzzle reaches from its centre; a fighting position's `pit`), bags false for an emplacement without its sandbag ring,
     *  open: [turn, half-width] (radians, the map's turn from the muzzle) where the gun's low parts or its men (an
     *  emplacement: those it shows) pass a pit cut down to `cap`; or null (on the move, not a team weapon or an emplacement). */
    pitOf(unit, faction, cap = Infinity) {
      const e = EMPLACED[unit.sbps], bags = e?.bags !== false;
      if (e?.pit) return { r: Math.min(cap, e.pit * GROW), reach: 0, bags, open: [] };
      const id = bySquad[unit.sbps], gun = id && art.models[id], m = gun?.class === 'team_weapon' && !packedNow(unit) && built(id, faction, gunScale(gun, unit.sbps));
      if (!m) return null;
      const r = Math.min(cap, m.pit * GROW), sector = (2 * Math.PI) / m.rim.length, men = e ? emplacementCrew(unit, gun, e.crew).members.length : m.spots.length;
      const open = [...m.rim.flatMap((d, i) => (d * GROW > r ? [[(i + 0.5) * sector, sector / 2]] : [])),
        ...m.spots.slice(0, men).flatMap(([a, d]) => (d * GROW > r ? [[a, Math.asin(Math.min(1, 0.35 / (d - 0.35)))]] : []))];   // a man as wide as his room to stand
      return { r, reach: m.reach * GROW, bags, open };
    },
    /** The unit card portrait (character-design §5): the squad leader's bust on a transparent 320 × 400 canvas, baked once per look; null for vehicles. */
    portrait(unit, faction) {
      const f = isSquad(unit.sbps) && leaderFigure(unit, units, art, faction);
      if (!f) return null;
      const k = lookKey(f);
      if (!busts.has(k)) { const { M, head } = figureMesh(f); busts.set(k, bakeBust(M, head, makeCanvas)); }
      return busts.get(k);
    },
    drawFallen(ctx, unit, member, faction, x, y, { angle, scale, pitch, alpha = 1, fall = 1 }) {
      const gun = art.models[bySquad[unit.sbps]]?.crew && art.models[bySquad[unit.sbps]];
      const f = isSquad(unit.sbps) && casualtyFigure(unit, member, art, faction, fall, gun && crewSlots(gun, unit));
      if (gun) {
        const g = built(bySquad[unit.sbps], faction, gunScale(gun, unit.sbps));
        if (!g) return;   // the gun not built yet: a later frame
        scale *= GROW; [x, y] = centred(g[packedNow(unit) ? 'packedCentre' : 'centre'], x, y, angle, scale, pitch);
      }
      if (f) drawFigures(ctx, `${unit.id}|fallen`, [f], x, y, { angle, scale, pitch, alpha, grow: gun ? 1 : GROW });
    },
  };
  /** The screen spot of the model origin that puts a team weapon's middle (model x `cx`: its form's, mesh.js teamWeapon) on (x, y). */
  function centred(cx, x, y, angle, scale, pitch) {
    const r = (angle * Math.PI) / 180;
    return [x - cx * Math.cos(r) * scale, y - cx * Math.sin(r) * Math.sin((pitch * Math.PI) / 180) * scale];
  }
  /**
   * Each figure at its slot (raised by its z) turned with the unit and by its own turn (model y is left: the map's y is its
   * negative), back to front, its image `grow` times its size; between() (a team weapon's gun) is drawn where the unit's centre falls in that order.
   */
  function drawFigures(ctx, id, figs, x, y, { angle, scale, pitch, alpha, grow = 1, spots, sink = 0, lip = 0 }, between) {
    const k = (scale / BAKE) * grow, r = (angle * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), sp = Math.sin((pitch * Math.PI) / 180), cp = Math.cos((pitch * Math.PI) / 180);
    const at = spots?.(figs.length), down = sink * grow * cp * scale;   // in a trench: each man on his spot, drawn this much lower
    const placed = figs.map((f, i) => {
      if (at) return { f, d: at[i][1] - y, sx: at[i][0], sy: at[i][1] };
      const [X, Y] = [f.slot[0], -f.slot[1]], d = (X * s + Y * c) * sp; return { f, d, sx: x + (X * c - Y * s) * scale, sy: y + (d - (f.z ?? 0) * cp) * scale };
    });
    let gun = between;
    for (const { f, d, sx, sy } of placed.sort((a, b) => a.d - b.d)) {
      if (gun && d >= 0) { gun(); gun = null; }
      ctx.globalAlpha = alpha;
      const fr = figure(f, ((Math.round((angle + (f.turn ?? 0)) / 45) % 8) + 8) % 8, pitch, `${id}|${f.member}`);
      if (!fr) continue;
      if (down) { ctx.save(); ctx.beginPath(); ctx.rect(-1e5, -1e5, 2e5, 1e5 + sy + lip); ctx.clip(); }   // the trench's near lip hides his legs
      ctx.drawImage(fr.canvas, sx - fr.ox * k, sy + down - fr.oy * k, fr.canvas.width * k, fr.canvas.height * k);
      if (down) ctx.restore();
    }
    gun?.();
    ctx.globalAlpha = 1;
  }
}
