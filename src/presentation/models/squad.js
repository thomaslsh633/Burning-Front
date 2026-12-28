// Squads on the map (D7-2h, docs/art-direction.md §4.2): one figure per living member in a loose formation on its hex, each
// dressed by soldierFor, carrying the weapon it fires (the same member order as logic/combat firingWeapons) and posed from
// the unit's state. Dead members keep their slot empty, so the survivors never shuffle.
import { soldierFor } from './infantry.js';
import { weaponFor } from './weapons.js';
import { variantsOf } from './poses.js';

const alive = m => m.hp > 0;

/**
 * Member i's dress with his squad type's own look (data/art/infantry.json squads): its outfit, its gear added, a helmet
 * net, its own soft cap (`cap`, in `cap_colour` when given: berets, knit caps); and, where this copy has the local figures (art.bases, art.faces: services/data LOCAL_FIGURES), his own body of
 * the outfit's base and face of its pool: squad mates step through them from an offset of the unit id, so they differ.
 */
const dressOf = (art, unit, dress, i) => {
  const s = art.infantry.squads?.[unit.sbps], d = s ? { ...dress, ...(s.outfit && { outfit: s.outfit }), kit: [...dress.kit, ...(s.gear ?? [])], ...(s.net && { net: true }), ...(s.cap && { cap: s.cap }), ...(s.cap_colour && { capColour: s.cap_colour }) } : dress;
  const o = art.wardrobe.outfits[d.outfit], bodies = art.bases?.[o?.base] ?? [], faces = art.faces?.[o?.faces] ?? [];
  const at = (list, salt) => list[(i + Math.floor(hash(unit.id, salt) * list.length)) % list.length];
  return bodies.length ? { ...d, body: at(bodies, 307), ...(faces.length && { face: at(faces, 409) }) } : d;
};

/** The squad type's mark (data/art/infantry.json marks, mark_palette) as a figure field: { mark: { light, deep, on } } or nothing. */
const markOf = (art, unit) => { const m = art.infantry.marks?.[unit.sbps], p = m && art.infantry.mark_palette[m.tone]; return p ? { mark: { light: p.light, deep: p.deep, on: m.on } } : {}; };

/** A number in [0, 1) from a string and an index: the same unit always gets the same jitter. */
const hash = (s, i) => { let h = 2166136261 ^ i; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 10007) / 10007; };

// Formation shapes per squad size in units of the spacing (x forward, y left), first member first; a squad takes one of its
// size's shapes by its id. Larger squads: a wedge or a staggered line abreast.
const wedgeShape = n => Array.from({ length: n }, (_, i) => { const row = Math.ceil(i / 2); return [-row * 0.8, i ? (i % 2 ? 1 : -1) * row * 0.75 : 0]; });
const lineShape = n => Array.from({ length: n }, (_, i) => [i % 2 ? -0.35 : 0.35, (i - (n - 1) / 2) * 0.95]);
const SHAPES = {
  1: [[[0, 0]]],
  2: [[[0.3, 0.55], [-0.3, -0.55]], [[0.55, 0], [-0.55, 0.15]]],                                         // staggered pair, file
  3: [[[0.7, 0], [-0.35, 0.75], [-0.35, -0.75]], [[0.6, -0.8], [0, 0], [-0.6, 0.8]]],                    // triangle, echelon
  4: [[[0.9, 0], [0, 0.8], [0, -0.8], [-0.9, 0]], [[0.45, 0.6], [0.45, -0.6], [-0.45, 0.6], [-0.45, -0.6]]],  // diamond, box
};

/**
 * n slots in metres in the unit frame (x forward, y left): a shape for the squad's size picked by `seed` (the unit id),
 * spread by a random spacing (×0.85–1.25), turned up to ±12°, each man moved up to `jitter` m, men closer than `gap`
 * pushed apart, centred and kept within `reach` m of the hex centre. The same seed always gives the same slots.
 */
export function formation(n, seed, { spacing = 1.2, jitter = 0.3, gap = 0.8, reach = 2.6 } = {}) {
  const r = k => hash(seed, k), shapes = SHAPES[n] ?? [wedgeShape(n), lineShape(n)], shape = shapes[Math.floor(r(997) * shapes.length)];
  const s = spacing * (0.85 + 0.4 * r(998)), turn = (r(999) - 0.5) * 0.42, c = Math.cos(turn), sn = Math.sin(turn);
  const p = shape.map(([x, y], i) => { const X = x * s + (r(2 * i) - 0.5) * 2 * jitter, Y = y * s + (r(2 * i + 1) - 0.5) * 2 * jitter; return [X * c - Y * sn, X * sn + Y * c]; });
  for (let it = 0; it < 10; it++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {   // relax: no two men on top of each other
    const dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1], d = Math.hypot(dx, dy) || 1e-6;
    if (d < gap) { const k = (gap - d) / 2 / d; p[i][0] -= dx * k; p[i][1] -= dy * k; p[j][0] += dx * k; p[j][1] += dy * k; }
  }
  const [cx, cy] = [0, 1].map(e => p.reduce((t, q) => t + q[e], 0) / (n || 1)), far = Math.max(1e-9, ...p.map(([x, y]) => Math.hypot(x - cx, y - cy)));
  const k = Math.min(1, reach / far);
  return p.map(([x, y]) => [(x - cx) * k, (y - cy) * k]);
}

/** Weapon id each member carries (null when dead): kits (`members` men each) and loadout weapons go to the first living
 *  members, the rest their entity's main weapon; an upgrade's replace_weapon swaps one (as logic/combat firingWeapons). */
export function memberWeapons(unit, units) {
  const sq = units.sbps[unit.sbps], fx = (unit.upgrades || []).flatMap(id => units.upgrade[id]?.effects || []);
  const swap = id => fx.find(e => e.type === 'replace_weapon' && e.from === id);
  const kits = fx.filter(e => e.type === 'add_weapon').map(e => ({ weapon: e.weapon, num: e.members ?? 1 }));
  const loadout = (sq.loadout_weapons || []).map(l => (swap(l.weapon) ? { weapon: swap(l.weapon).to, num: swap(l.weapon).members ?? l.num } : l));
  const given = [...kits, ...loadout].flatMap(l => Array(l.num).fill(l.weapon));
  const main = m => { const w = units.ebps[m.ebps]?.weapons?.find(x => x.slot === 'main')?.weapon; return swap(w)?.to ?? w ?? null; };
  let i = 0;
  return unit.members.map(m => (alive(m) ? given[i++] ?? main(m) : null));
}

/**
 * Poses to try, best first, from the unit's state and what it is doing now (act: { fire: true } while its shot flies,
 * { throw: k } while its grenade flies (the thrower: squadFigures), { move: k } along a step, { flinch: true } as a hit
 * lands on it, { work: k } while it builds, repairs or clears): firing men aim (kneeling when suppressed, prone when
 * pinned), moving men walk (run when retreating), hit men flinch, working men kneel at work, pinned men lie in cover,
 * suppressed men crouch, the rest stand ready. A figure takes the first pose its
 * weapon class has a hold for.
 */
export function poseOf(unit, act = {}) {
  const m = unit.fsm.morale;
  const rest = m === 'PINNED' ? ['prone-cover'] : m === 'SUPPRESSED' ? ['crouch'] : ['ready'];
  if (act.fire) return [...(m === 'PINNED' ? ['aim-prone'] : m === 'SUPPRESSED' ? ['aim-kneel'] : ['aim-stand', 'hip-fire']), ...rest];
  if (act.move !== undefined) return [...(m === 'RETREATING' ? ['run'] : []), 'walk', ...rest];
  if (act.flinch && m !== 'PINNED') return ['flinch', ...rest];
  if (act.work !== undefined) return ['work', ...rest];
  return rest;
}

const LOOKOUT = 0.5;   // share of squads whose leader scans with binoculars at rest

/** Member i's variant of pose `name` for class `cls`: one of those it may take, fixed by unit id and slot (poses.js variantsOf). */
const variantOf = (poses, name, cls, unit, i) => { const vs = variantsOf(poses, name, cls); return vs[Math.floor(hash(unit.id, 101 + i) * vs.length)]; };

/** Does pose `name` of data/art/poses.json hold weapon class `cls` (or hold nothing)? */
const holds = (poses, name, cls) => { const d = poses.poses[name], h = d.hold ?? d.frames?.[0]?.hold; return !h || cls in h; };

/**
 * The figures of a squad: [{ member (index), slot: [x, y] m, outfit, kit, cap?, mark? (the squad type's colour), model (small-arms id or null), cls (handling class), pose,
 * variant, frame }], one per living soldier member, each in his own variant of the pose (CoH3-style: some kneel, some
 * stand). units = data.units; art = data.art (infantry, arms, poses); faction = the unit data's faction key; act as in
 * poseOf (a cycle's frame from how far along the step or throw). While the squad throws, its first living man after the
 * leader throws (unarmed: the grenade in his hand); while it clears a mine ({ work: k, sweep: true }) the same man sweeps
 * with the mine detector and the rest kneel at work; at rest, the leader of some squads (art.infantry `leader`) scans with
 * binoculars.
 */
export function squadFigures(unit, units, art, faction, act = {}) {
  const slots = formation(unit.members.length, unit.id), weapons = memberWeapons(unit, units), tries = poseOf(unit, act);
  const living = unit.members.flatMap((m, i) => (alive(m) && soldierFor(art.infantry, faction, m.ebps) ? [i] : []));
  const thrower = act.throw !== undefined || act.sweep ? living.find(i => i > 0) ?? living[0] : -1;
  const lookout = !Object.keys(act).length && unit.fsm.morale === 'NORMAL' && hash(unit.id, 7) < LOOKOUT && new RegExp(art.infantry.leader).test(unit.members[0].ebps) ? 0 : -1;
  return living.map(i => {
    const dress = dressOf(art, unit, soldierFor(art.infantry, faction, unit.members[i].ebps), i), t = i === thrower ? act.throw ?? act.work : act.move ?? act.work;
    const model = i === thrower || i === lookout ? null : weapons[i] ? weaponFor(art.arms, weapons[i]) : null;
    const cls = i === thrower || i === lookout ? 'U' : model ? art.arms.models[model].class : 'L';
    const pose = i === thrower ? (act.sweep ? 'sweep' : 'throw') : i === lookout ? 'binoculars' : tries.find(n => holds(art.poses, n, cls)), n = art.poses.poses[pose].frames?.length ?? 1;
    return { member: i, slot: slots[i], ...dress, ...markOf(art, unit), model, cls, pose, variant: variantOf(art.poses, pose, cls, unit, i), frame: t !== undefined ? Math.min(n - 1, Math.floor(t * n)) : 0 };
  });
}

/** How much bigger than its builder's gun a squad's gun is drawn (data/art/models.json): its barrel ÷ the builder's. */
export const gunScale = (gun, sbps) => (gun.barrels?.[sbps] ?? gun.barrel) / gun.barrel || 1;

/** A team weapon on the move (stance MOBILE): its gun drawn packed. An emplacement (a unit structure) is always set up. */
export const packedNow = unit => unit.kind !== 'structure' && unit.fsm.stance === 'MOBILE';

/**
 * A team weapon's crew slots now (data/art/models.json): `packed` while it is on the move (packedNow), the set-up `crew`
 * otherwise, their spots and grips scaled with the unit's gun (gunScale).
 */
export function crewSlots(gun, unit) {
  const slots = (packedNow(unit) && gun.packed) || gun.crew, k = gunScale(gun, unit.sbps), sc = p => p.map(v => v * k);
  return k === 1 ? slots : slots.map(s => ({ ...s, at: sc(s.at), ...(s.grip ? { grip: s.grip.map(sc) } : {}) }));
}

/** A trail mover's pose for his grips: knees bent (`lift-trail`) for a grip below .7 m, which `push-trail` cannot reach. */
const TRAIL = ['push-trail', 'lift-trail'];
const trailPose = s => (TRAIL.includes(s.pose) && s.grip ? (Math.min(s.grip[0][2], s.grip[1][2]) < 0.7 ? 'lift-trail' : 'push-trail') : s.pose);

/** A slot's `grip` (its hands' points on the gun, gun frame: [right, left]) in the man's own frame, as a pose's `reach`. */
function gripReach(s) {
  const t = ((s.turn ?? 0) * Math.PI) / 180, c = Math.cos(t), si = Math.sin(t), z0 = s.at[2] ?? 0;   // turn: clockwise on the map
  const own = ([x, y, z]) => { const dx = x - s.at[0], dy = y - s.at[1]; return [+(dx * c - dy * si).toFixed(3), +(dx * si + dy * c).toFixed(3), +(z - z0).toFixed(3)]; };
  return { hand_r: { at: own(s.grip[0]) }, hand_l: { at: own(s.grip[1]) } };
}

/**
 * The crew of a team weapon (gun: its data/art/models.json record): its living soldiers in member order take the slots of
 * crewSlots in order (so the gunner's place is manned first), each at the slot's spot, turn and height, in the slot's pose
 * (CoH3's emplaced crew: layer, loader, belt feeder, seated gunner …) — unarmed, or with his own weapon when the slot is
 * `armed`. Along a step (act as in poseOf) a slot whose pose is a cycle (pushing, carrying) goes through it, the others walk
 * with their weapons; the `carry` slot's man has the gun on his shoulder (`carry`: what sprites draws on his load frame).
 * Figures as squadFigures, plus `turn` (degrees), `z` (m), `carry`, and `reach` for a slot with a `grip` (its hands on the gun).
 */
export function crewFigures(unit, units, art, faction, gun, act = {}) {
  const slots = crewSlots(gun, unit), weapons = memberWeapons(unit, units), moving = act.move !== undefined, walk = moving ? poseOf(unit, act) : null;
  const living = unit.members.flatMap((m, i) => (alive(m) && soldierFor(art.infantry, faction, m.ebps) ? [i] : [])).slice(0, slots.length);
  return living.map((i, k) => {
    const s = slots[k], stride = moving && !art.poses.poses[s.pose].frames;   // a walking man, not one at a push or a carry
    const model = (s.armed || stride) && weapons[i] ? weaponFor(art.arms, weapons[i]) : null, cls = model ? art.arms.models[model].class : 'U';
    const pose = (stride && walk.find(n => holds(art.poses, n, cls))) || trailPose(s), n = art.poses.poses[pose].frames?.length ?? 1;
    return { member: i, slot: [s.at[0], s.at[1]], z: s.at[2] ?? 0, turn: stride ? 0 : s.turn ?? 0, ...dressOf(art, unit, soldierFor(art.infantry, faction, unit.members[i].ebps), i), ...markOf(art, unit),
      model, cls, pose, variant: variantOf(art.poses, pose, cls, unit, i), frame: moving ? Math.min(n - 1, Math.floor(act.move * n)) : 0,
      ...(s.carry ? { carry: { builder: gun.builder, de: !!gun.de, turn: gun.carry_turn ?? [0, 0, 0], faction, scale: gunScale(gun, unit.sbps) } } : {}),
      ...(s.grip ? { reach: gripReach(s) } : {}) };
  });
}

/**
 * An emplacement drawn with a team weapon's model (data/art/models.json `emplacements`): the unit as crewFigures takes it,
 * its members the men at the gun's set-up slots up to its first armed one, each dressed as `entity`. They belong to the
 * emplacement, not to a squad (as a vehicle's riders): the unit data's member is the emplacement itself.
 */
export function emplacementCrew(unit, gun, entity) {
  const armed = gun.crew.findIndex(s => s.armed);
  return { ...unit, members: Array.from({ length: armed < 0 ? gun.crew.length : armed }, () => ({ ebps: entity, hp: 1 })) };
}

/**
 * The riders of a vehicle model (data/art/models.json `riders`: a motorcycle's driver, its sidecar gunner): one figure per
 * slot, dressed for the faction by the slot's `entity` (soldierFor), unarmed, in the slot's pose at its spot, turn and
 * height, its hands on the slot's `grip` points (handlebar grips, the gun) by IK. They belong to the vehicle, not to a
 * squad: sprites bakes them into its mesh. id: the model id (their looks vary by it).
 */
export function riderFigures(model, art, faction, id) {
  return (model.riders ?? []).map((s, k) => ({ member: k, slot: [s.at[0], s.at[1]], z: s.at[2], turn: s.turn ?? 0, part: s.part ?? 'hull',
    ...dressOf(art, { id, sbps: '' }, soldierFor(art.infantry, faction, s.entity), k), model: null, cls: 'U', pose: s.pose, variant: 0, frame: 0,
    ...(s.grip ? { reach: gripReach(s) } : {}) }));
}

/**
 * The casualty of member i where he fell: his slot and dress, unarmed, falling (k 0–1 through the `fall` frames) and then
 * in his variant of the `dead` pose (k 1); null if he is no soldier. crew: a team weapon's slots (crewSlots), so he
 * lies at his gun; unit is the squad as it was when he fell.
 */
export function casualtyFigure(unit, i, art, faction, k = 1, crew) {
  const worn = soldierFor(art.infantry, faction, unit.members[i].ebps), dress = worn && dressOf(art, unit, worn, i);
  const at = crew?.[unit.members.slice(0, i).filter(m => alive(m) && soldierFor(art.infantry, faction, m.ebps)).length]?.at;
  const n = art.poses.poses.fall.frames.length, pose = k < 1 ? 'fall' : 'dead';
  return dress && { member: i, slot: at ? [at[0], at[1]] : formation(unit.members.length, unit.id)[i], ...dress, ...markOf(art, unit), model: null, cls: 'L', pose,
    variant: variantOf(art.poses, pose, 'L', unit, i), frame: k < 1 ? Math.floor(k * n) : 0 };
}

/**
 * The squad leader for the unit card portrait: the first member who is a soldier (a gun's crew chief), at full strength
 * (dress, and the weapon he carries with no upgrades: memberWeapons) in the ready pose, or the first rest pose his weapon
 * has a hold for; null if the squad has no soldier.
 */
export function leaderFigure(unit, units, art, faction) {
  const i = unit.members.findIndex(m => soldierFor(art.infantry, faction, m.ebps));
  if (i < 0) return null;
  const w = memberWeapons({ ...unit, upgrades: [], members: unit.members.map(m => ({ ...m, hp: 1 })) }, units)[i];
  const model = w ? weaponFor(art.arms, w) : null, cls = model ? art.arms.models[model].class : 'L';
  return { member: i, slot: [0, 0], ...dressOf(art, unit, soldierFor(art.infantry, faction, unit.members[i].ebps), i), ...markOf(art, unit), model, cls,
    pose: ['ready', 'crouch', 'aim-stand'].find(n => holds(art.poses, n, cls)), variant: 0, frame: 0 };
}
