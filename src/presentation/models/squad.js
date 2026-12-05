// Squads on the map (D7-2h, docs/art-direction.md §4.2): one figure per living member in a loose wedge on its hex, each
// dressed by soldierFor, carrying the weapon it fires (the same member order as logic/combat firingWeapons) and posed from
// the unit's state. Dead members keep their slot empty, so the survivors never shuffle.
import { soldierFor } from './infantry.js';
import { weaponFor } from './weapons.js';
import { variantsOf } from './poses.js';

const alive = m => m.hp > 0;

/** A number in [0, 1) from a string and an index: the same unit always gets the same jitter. */
const hash = (s, i) => { let h = 2166136261 ^ i; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 10007) / 10007; };

/**
 * n slots of a loose wedge, metres in the unit frame (x forward, y left): the first member at the tip, the rest in pairs
 * behind, spacing ~1.2 m, jittered by `seed` (the unit id), centred and kept within `reach` m of the hex centre.
 */
export function wedge(n, seed, { spacing = 1.2, jitter = 0.25, reach = 2.6 } = {}) {
  const slots = Array.from({ length: n }, (_, i) => {
    const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
    return [-row * spacing * 0.8 + (hash(seed, 2 * i) - 0.5) * jitter, (i ? side * row * spacing * 0.75 : 0) + (hash(seed, 2 * i + 1) - 0.5) * jitter];
  });
  const [cx, cy] = [0, 1].map(e => slots.reduce((s, p) => s + p[e], 0) / (n || 1)), far = Math.max(1e-9, ...slots.map(([x, y]) => Math.hypot(x - cx, y - cy)));
  const k = Math.min(1, reach / far);
  return slots.map(([x, y]) => [(x - cx) * k, (y - cy) * k]);
}

/** Weapon id each member carries (null when dead): kits and loadout weapons go to the first living members, the rest their entity's main weapon. */
export function memberWeapons(unit, units) {
  const sq = units.sbps[unit.sbps];
  const kits = (unit.upgrades || []).flatMap(id => (units.upgrade[id]?.effects || []).filter(e => e.type === 'add_weapon').map(e => ({ weapon: e.weapon, num: 1 })));
  const given = [...kits, ...(sq.loadout_weapons || [])].flatMap(l => Array(l.num).fill(l.weapon));
  let i = 0;
  return unit.members.map(m => (alive(m) ? given[i++] ?? units.ebps[m.ebps]?.weapons?.find(w => w.slot === 'main')?.weapon ?? null : null));
}

/**
 * Poses to try, best first, from the unit's state and what it is doing now (act: { fire: true } while its shot flies,
 * { move: k } along a step): firing men aim (kneeling when suppressed, prone when pinned), moving men walk, pinned men lie
 * in cover, suppressed men crouch, the rest stand ready. A figure takes the first pose its weapon class has a hold for.
 */
export function poseOf(unit, act = {}) {
  const m = unit.fsm.morale;
  const rest = m === 'PINNED' ? ['prone-cover'] : m === 'SUPPRESSED' ? ['crouch'] : ['ready'];
  if (act.fire) return [...(m === 'PINNED' ? ['aim-prone'] : m === 'SUPPRESSED' ? ['aim-kneel'] : ['aim-stand', 'hip-fire']), ...rest];
  if (act.move !== undefined) return ['walk', ...rest];
  return rest;
}

/** Member i's variant of pose `name` for class `cls`: one of those it may take, fixed by unit id and slot (poses.js variantsOf). */
const variantOf = (poses, name, cls, unit, i) => { const vs = variantsOf(poses, name, cls); return vs[Math.floor(hash(unit.id, 101 + i) * vs.length)]; };

/** Does pose `name` of data/art/poses.json hold weapon class `cls` (or hold nothing)? */
const holds = (poses, name, cls) => { const d = poses.poses[name], h = d.hold ?? d.frames?.[0]?.hold; return !h || cls in h; };

/**
 * The figures of a squad: [{ slot: [x, y] m, outfit, kit, cap?, model (small-arms id or null), cls (handling class), pose,
 * variant, frame }], one per living soldier member, each in his own variant of the pose (CoH3-style: some kneel, some stand). units = data.units; art = data.art (infantry, arms, poses); faction = the unit
 * data's faction key; act as in poseOf (a walk cycle's frame from how far along the step).
 */
export function squadFigures(unit, units, art, faction, act = {}) {
  const slots = wedge(unit.members.length, unit.id), weapons = memberWeapons(unit, units), tries = poseOf(unit, act);
  return unit.members.flatMap((m, i) => {
    const dress = alive(m) && soldierFor(art.infantry, faction, m.ebps);
    if (!dress) return [];
    const model = weapons[i] ? weaponFor(art.arms, weapons[i]) : null, cls = model ? art.arms.models[model].class : 'L';
    const pose = tries.find(n => holds(art.poses, n, cls)), n = art.poses.poses[pose].frames?.length ?? 1;
    return [{ slot: slots[i], ...dress, model, cls, pose, variant: variantOf(art.poses, pose, cls, unit, i), frame: act.move !== undefined ? Math.floor(act.move * n) % n : 0 }];
  });
}

/** The casualty of member i where he fell: his slot and dress in his variant of the `dead` pose, unarmed; null if he is no soldier. */
export function casualtyFigure(unit, i, art, faction) {
  const dress = soldierFor(art.infantry, faction, unit.members[i].ebps);
  return dress && { slot: wedge(unit.members.length, unit.id)[i], ...dress, model: null, cls: 'L', pose: 'dead', variant: variantOf(art.poses, 'dead', 'L', unit, i), frame: 0 };
}
