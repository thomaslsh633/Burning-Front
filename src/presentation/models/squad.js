// Squads on the map (D7-2h, docs/art-direction.md §4.2): one figure per living member in a loose wedge on its hex, each
// dressed by soldierFor, carrying the weapon it fires (the same member order as logic/combat firingWeapons) and posed from
// the unit's state. Dead members keep their slot empty, so the survivors never shuffle.
import { soldierFor } from './infantry.js';
import { weaponFor } from './weapons.js';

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

/** Pose name from the unit's state: pinned men lie in cover, suppressed men crouch, the rest stand ready. */
export const poseOf = unit => ({ PINNED: 'prone-cover', SUPPRESSED: 'crouch' })[unit.fsm.morale] ?? 'ready';

/**
 * The figures of a squad: [{ slot: [x, y] m, outfit, kit, cap?, model (small-arms id or null), cls (handling class), pose }],
 * one per living soldier member. units = data.units; art = data.art (infantry, arms); faction = the unit data's faction key.
 */
export function squadFigures(unit, units, art, faction) {
  const slots = wedge(unit.members.length, unit.id), weapons = memberWeapons(unit, units), pose = poseOf(unit);
  return unit.members.flatMap((m, i) => {
    const dress = alive(m) && soldierFor(art.infantry, faction, m.ebps);
    if (!dress) return [];
    const model = weapons[i] ? weaponFor(art.arms, weapons[i]) : null;
    return [{ slot: slots[i], ...dress, model, cls: model ? art.arms.models[model].class : 'L', pose }];
  });
}
