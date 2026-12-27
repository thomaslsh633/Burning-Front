// Map features take damage and break (docs/map-design.md §5, SPEC §10): garrisonable buildings collapse, natural cover and
// defensive structures are destroyed (some leave a weaker feature), vehicles crush crushable lines, wrecks are placed,
// heavy shells dig craters on bare ground.
// Writes only GameState.map.changes.
import { key } from '../hex/index.js';
import { ev } from '../events/index.js';
import { mapOf, structureAt, edgeAt } from './access.js';

const withChanges = (state, fn) => ({ ...state, map: { ...state.map, changes: fn(state.map.changes) } });

/** May this weapon damage a feature of this definition? (explosives, fire, AT weapons per the feature's group) */
export function canDamage(data, def, weapon) {
  const rules = data.rules.terrain, group = rules.groups[def.group ?? 'building'];
  return group.damaged_by.some(src => {
    const s = rules.damage_sources[src];
    return (s.damage_types || []).includes(weapon.damage_type) || (s.weapon_categories || []).includes(weapon.category);
  });
}

/** Full HP of a feature: a defensive feature placed by a side takes its faction's CoH3 entity; else the rule's own HP. */
export function featureHp(state, data, def, team) {
  const faction = team ? state.teams[team]?.faction : null, ebps = faction ? data.units.ebps[def.faction_ebps?.[faction]] : null;
  return { hp: ebps?.hp ?? def.hp ?? 0, armor: ebps?.armor?.front ?? def.armor ?? 1 };
}

/** Damage after armour: × the weapon's CoH3 vs_target for the feature's kind (def.coh3_target: sandbag, barbed_wire,
 *  ambient_building, building), then penetration below the armour scales it down (CoH3 rule, no rolls on terrain);
 *  explosives ignore armour. */
const effective = (data, hit, armor, def) => {
  const vs = hit.weapon?.vs_target?.[def.coh3_target] ?? {}, amount = hit.amount * (vs.damage ?? 1);
  return (data.rules.terrain.armor_ignored_by || []).includes(hit.weapon?.damage_type) || hit.pen == null || armor <= 1
    ? amount : amount * Math.min(1, (hit.pen * (vs.penetration ?? 1)) / armor);
};

/** Damage the line on the edge between a and b. hit: { weapon, amount, pen? } → { state, events } */
export function damageEdge(state, data, a, b, hit) {
  const e = edgeAt(state, data, a, b);
  if (!e || !canDamage(data, e.def, hit.weapon)) return { state, events: [] };
  const id = `${e.line}:${e.seg}`;
  const full = featureHp(state, data, e.def, e.team);
  const cur = state.map.changes.segments[id]?.hp ?? full.hp;
  const hp = Math.max(0, Math.round(cur - effective(data, hit, full.armor, e.def)));
  if (hp > 0) {
    return { state: withChanges(state, c => ({ ...c, segments: { ...c.segments, [id]: { kind: e.kind, hp } } })), events: [ev('FeatureDamaged', { feature: id, kind: e.kind, hp })] };
  }
  return destroySegment(state, data, e, id, 'damage');
}

function destroySegment(state, data, e, id, by) {
  const leaves = e.def.leaves ?? null;
  const next = { kind: leaves, hp: leaves ? data.rules.terrain.lines[leaves].hp : 0 };
  return { state: withChanges(state, c => ({ ...c, segments: { ...c.segments, [id]: next } })),
    events: [ev('FeatureDestroyed', { feature: id, kind: e.kind, leaves, by })] };
}

/** A vehicle crossing a crushable line breaks it. mover: 'vehicle' | 'infantry' */
export function crushEdge(state, data, a, b, moveClass) {
  const e = edgeAt(state, data, a, b);
  if (moveClass !== 'vehicle' || !e?.def.crushable) return { state, events: [] };
  const r = destroySegment(state, data, e, `${e.line}:${e.seg}`, 'crush');
  return { state: r.state, events: [ev('Crushed', { feature: `${e.line}:${e.seg}`, kind: e.kind }), ...r.events] };
}

/**
 * Damage a building. A collapse turns its footprint to rubble (a bridge: the water below) and reports the units inside
 * (container = building id; on a bridge, everyone on its deck):
 * lifecycle kills them (SPEC §10). Every building can be destroyed, the HQ included (2026-11-26). → { state, events, collapsed, garrison }
 */
export function damageStructure(state, data, id, hit) {
  const m = mapOf(state, data), s = m.structures[id], def = data.rules.terrain.structures[s.kind], ch = state.map.changes.structures[id] || {};
  const none = { state, events: [], collapsed: false, garrison: [] };
  if (ch.collapsed || !canDamage(data, { group: def.group ?? 'building' }, hit.weapon)) return none;
  const hp = Math.max(0, Math.round((ch.hp ?? def.hp) - effective(data, hit, def.armor, def)));
  if (hp > 0) {
    return { ...none, state: withChanges(state, c => ({ ...c, structures: { ...c.structures, [id]: { hp } } })), events: [ev('FeatureDamaged', { feature: id, kind: s.kind, hp })] };
  }
  // the garrison, and on a bridge (deck) everyone on it, passengers included: they go down with it
  const garrison = Object.values(state.units).filter(u => u.container === id || (def.deck && u.pos && s.hexes.includes(key(u.pos)))).map(u => u.id);
  const next = withChanges(state, c => ({
    ...c,
    structures: { ...c.structures, [id]: { hp: 0, collapsed: true } },
    hexes: { ...c.hexes, ...Object.fromEntries(s.hexes.map(k => [k, { ...(c.hexes[k] || {}), object: def.leaves ?? null }])) },
  }));
  return { state: next, events: [ev('StructureCollapsed', { feature: id, kind: s.kind, garrison })], collapsed: true, garrison };
}

/** A shell of a cratering class (balance indirect classes' `craters`) leaves a crater on the bare hex it lands on, when the
 *  hex's ground takes one (rules.terrain.craters.ground: never roads or water, nor ground a crater would make cheaper).
 *  An airburst (CoH3 mid-air detonation) digs none. */
function digCrater(state, data, k, hit) {
  const rule = data.rules.terrain.craters, base = mapOf(state, data).hexes[k] || {};
  if (!data.balance.indirect.classes[hit.weapon?.indirect?.class]?.craters || hit.weapon.airburst || base.oob || !rule.ground.includes(base.ground ?? data.rules.terrain.default_ground)) return { state, events: [] };
  return { state: withChanges(state, c => ({ ...c, hexes: { ...c.hexes, [k]: { ...(c.hexes[k] || {}), object: rule.object } } })), events: [] };
}

/** Damage whatever stands on a hex: a building, else a wreck, else a hex object with HP; a bare hex may take a crater. */
export function damageHex(state, data, h, hit) {
  const s = structureAt(state, data, h);
  if (s) return damageStructure(state, data, s.id, hit);
  const k = key(h), rules = data.rules.terrain, ch = state.map.changes.hexes[k] || {};
  if (ch.wreck) {
    const def = rules.wrecks[ch.wreck.kind];
    if (!canDamage(data, def, hit.weapon)) return { state, events: [] };
    const hp = Math.max(0, Math.round(ch.wreck.hp - effective(data, hit, def.armor, def)));
    const wreck = hp > 0 ? { ...ch.wreck, hp } : undefined;
    const next = withChanges(state, c => ({ ...c, hexes: { ...c.hexes, [k]: { ...ch, wreck } } }));
    return { state: next, events: [ev(hp > 0 ? 'FeatureDamaged' : 'FeatureDestroyed', { feature: `wreck:${k}`, kind: ch.wreck.kind, hp })] };
  }
  const objId = 'object' in ch ? ch.object : mapOf(state, data).hexes[k]?.object;
  if (!objId) return digCrater(state, data, k, hit);
  const def = rules.objects[objId];
  if (!def?.hp || !canDamage(data, def, hit.weapon)) return { state, events: [] };
  const full = featureHp(state, data, def, ch.team ?? null);   // a placed object takes its side's entity
  const hp = Math.max(0, Math.round((ch.hp ?? full.hp) - effective(data, hit, full.armor, def)));
  const next = withChanges(state, c => ({ ...c, hexes: { ...c.hexes, [k]: hp > 0 ? { ...ch, object: objId, hp } : { ...ch, object: def.leaves ?? null, hp: undefined } } }));
  return { state: next, events: [ev(hp > 0 ? 'FeatureDamaged' : 'FeatureDestroyed', { feature: `hex:${k}`, kind: objId, hp })] };
}

/** A destroyed vehicle or emplacement leaves a wreck object (heavy cover for infantry). kind: 'vehicle' | 'emplacement' */
export function placeWreck(state, data, h, kind) {
  const k = key(h), def = data.rules.terrain.wrecks[kind];
  const next = withChanges(state, c => ({ ...c, hexes: { ...c.hexes, [k]: { ...(c.hexes[k] || {}), wreck: { kind, hp: def.hp } } } }));
  return { state: next, events: [ev('WreckPlaced', { hex: { ...h }, kind })] };
}

/** One turn of clearing work on a wreck by unit `by`; gone after its clear_turns (data). → { state, events, cleared } */
export function clearWreck(state, data, h, by) {
  const k = key(h), ch = state.map.changes.hexes[k] || {};
  if (!ch.wreck) return { state, events: [], cleared: false };
  const need = data.rules.terrain.wrecks[ch.wreck.kind].clear_turns ?? 1, work = (ch.wreck.work ?? 0) + 1;
  if (work >= need) {
    const { wreck, ...rest } = ch;
    return { state: withChanges(state, c => ({ ...c, hexes: { ...c.hexes, [k]: rest } })), events: [ev('WreckCleared', { hex: { ...h }, kind: wreck.kind, by })], cleared: true };
  }
  return { state: withChanges(state, c => ({ ...c, hexes: { ...c.hexes, [k]: { ...ch, wreck: { ...ch.wreck, work } } } })),
    events: [ev('WreckClearing', { hex: { ...h }, kind: ch.wreck.kind, work, of: need, by })], cleared: false };
}

/**
 * One turn of rebuilding work on a collapsed building whose kind can be rebuilt (the HQ): it stands again after its
 * rebuild.turns at rebuild.hp_share of its HP; by: the working unit. → { state, events, done }
 */
export function rebuildStructure(state, data, id, r = data.rules.terrain.structures[mapOf(state, data).structures[id].kind].rebuild, by) {
  const s = mapOf(state, data).structures[id], ch = state.map.changes.structures[id];
  const work = (ch.work ?? 0) + 1, done = work >= r.turns;
  const next = done ? { hp: Math.round(data.rules.terrain.structures[s.kind].hp * r.hp_share) } : { ...ch, work };
  return { state: withChanges(state, c => ({ ...c, structures: { ...c.structures, [id]: next } })), done,
    events: [ev(done ? 'StructureRebuilt' : 'StructureRebuilding', { feature: id, kind: s.kind, work, of: r.turns, by })] };
}

/** Mend a standing structure: amount HP more, up to its full HP; by: the working unit. → { state, events } */
export function repairStructure(state, data, id, amount, by) {
  const s = mapOf(state, data).structures[id], full = data.rules.terrain.structures[s.kind].hp, ch = state.map.changes.structures[id] || {};
  const hp = Math.min(full, (ch.hp ?? full) + amount);
  return { state: withChanges(state, c => ({ ...c, structures: { ...c.structures, [id]: { ...ch, hp } } })), events: [ev('StructureRepaired', { feature: id, kind: s.kind, hp, by })] };
}
