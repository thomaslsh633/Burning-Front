// Attacks: check, preview and resolve with the same numbers (SPEC §4, §5, §10).
// Writes only members (HP) and ammo (src/logic/state/ownership.js). Suppression, criticals, deaths, reveal and the
// action budget belong to status, lifecycle, vision and turn; resolveAttack returns them for the route to apply.
import { distance, disk, inside, key } from '../hex/index.js';
import { unitAt, putUnit, isOnMap } from '../state/index.js';
import { canSee, coverAgainst, sightLine, eyeHeight, coverEntry, visibleHexes } from '../vision/index.js';
import { ev } from '../events/index.js';
import { rankMods } from '../status/index.js';
import { band, armorFace, penChance, splashFactor, targetMods, hitChance, wholeDamage } from './formulas.js';
import { firingWeapons, weaponReach } from './weapons.js';

const alive = m => m.hp > 0;
const isVehicle = u => u.kind === 'vehicle';
const takesSuppression = u => u.kind === 'squad' || u.kind === 'team_weapon';

/** → reason or null. Own turn, own unit and state vetoes are checked by commands first. use: an ability's { weapons } (no ammo needed). */
export function canAttack(state, data, attackerId, targetId, use = null) {
  const att = state.units[attackerId], tgt = state.units[targetId];
  if (!tgt) return 'no_such_target';
  if (tgt.team === att.team) return 'friendly_target';
  // a DECREWED gun (no team) is a target for every side (CoH3)
  if (!['ACTIVE', 'DECREWED', 'CONSTRUCTING'].includes(tgt.fsm.life) || (!isOnMap(tgt) && tgt.fsm.location !== 'GARRISONED')) return 'not_a_target';
  if (!use && att.ammo <= 0) return 'out_of_ammo';
  if (!canSee(state, data, att.team, tgt)) return 'target_not_seen';
  const ws = use?.weapons ?? firingWeapons(att, data);
  if (!ws.length) return 'no_weapon';
  const reasons = ws.map(w => weaponReach(state, data, att, w, tgt.pos));
  return reasons.some(r => r === null) ? null : reasons[0];
}

/** Everything one weapon's volley needs: band, shots, hit chance, damage, suppression per shot. */
export function volleyModel(state, data, att, w, tgt) {
  const c = data.balance.combat, a = w.weapon.attack, wp = w.weapon;
  const d = distance(att.pos, tgt.pos), b = band(d, a.range_hex.max);
  const cover = a.fire_mode === 'indirect' ? 'none' : coverAgainst(state, data, tgt, att.pos);
  const coverMods = a.vs_cover?.[cover] || {};
  const moraleMods = tgt.fsm.morale === 'SUPPRESSED' ? a.vs_suppressed || {} : tgt.fsm.morale === 'PINNED' ? a.vs_pinned || {} : {};
  const n = data.units.sbps[tgt.sbps].members.reduce((s, m) => s + m.count, 0), lost = tgt.members.filter(m => !alive(m)).length;
  const obscured = a.fire_mode !== 'indirect' && sightLine(state, data, att.pos, tgt.pos, eyeHeight(att, data)).obscured;
  const am = rankMods(att, data), tm = rankMods(tgt, data);
  const factors = [
    a.accuracy[b], a.accuracy_scale?.[b] ?? 1,
    coverMods.accuracy ?? 1, moraleMods.accuracy ?? 1,
    c.attacker_morale_accuracy[att.fsm.morale] ?? 1,
    att.budget.moved ? wp.moving?.accuracy ?? 1 : 1,
    tgt.kind === 'squad' && n > 1 ? 1 + (c.lost_men_received_accuracy * lost) / (n - 1) : 1,
    tgt.fsm.morale === 'RETREATING' ? c.retreating_received_accuracy : 1,
    tgt.marks?.repair ? c.repaired_received.accuracy : 1,   // repaired this round (SPEC §7)
    obscured ? data.balance.vision.obscured_accuracy : 1,
    am.weapon_accuracy ?? 1, tm.received_accuracy ?? 1,
    // tighter scatter: only the shells that land by scatter (1 − direct_share) gain, as the landing area ÷ scatter²
    am.scatter && a.direct_share ? a.direct_share[b] + (1 - a.direct_share[b]) / am.scatter ** 2 : 1,
  ];
  const emplaced = tgt.fsm.stance === 'EMPLACED';
  const supp = takesSuppression(tgt) ? (((wp.suppression?.amount ?? 0) + (am.weapon_suppression_add ?? 0)) * (am.weapon_suppression ?? 1) * c.suppression_points) / (a.shot_multiplier ?? 1)
    * (coverMods.suppression ?? 1) * (moraleMods.suppression ?? 1) * (emplaced ? c.emplaced_received.suppression : 1) : 0;
  const shots = Math.max(1, Math.round(a.shots_per_turn[b] / (am.attack_speed ?? 1)));   // faster cycle, more shots
  // veterancy: the attacker's damage × and + (per CoH3 hit, scaled to our shot), penetration ×, splash members +;
  // the target's received damage × and armour + (front and side)
  const dmgAdd = am.weapon_damage_add && wp.damage ? 1 + am.weapon_damage_add / wp.damage : 1;
  return { band: b, cover, shots, factors, damage: a.damage_per_shot[b] * dmgAdd * (coverMods.damage ?? 1) * (emplaced ? c.emplaced_received.damage : 1) * (tgt.marks?.repair ? c.repaired_received.damage : 1)
    * (am.weapon_damage ?? 1) * (tm.received_damage ?? 1),
    penetration: am.weapon_penetration ?? 1, armorAdd: tm.armor_add ?? 0, aoeAdd: am.aoe_member_cap ?? 0,
    suppressionPerShot: supp, indirect: a.fire_mode === 'indirect' };
}

/** Hit chance on one member (target size: CoH3 accuracy × the entity's target size). */
const memberHit = (model, ebps) => hitChance([...model.factors, ebps.target_size ?? 1]);

/** Damage a hit deals to one member, and whether it penetrated (or the chance, with rng absent). */
function hitOn(model, w, ebps, face) {
  const mods = targetMods(w.weapon, ebps);
  const armor = ebps.armor ? ebps.armor[face] + (face === 'rear' ? 0 : model.armorAdd) : 1;   // infantry armour is 1: always penetrated
  const pen = penChance(w.weapon.penetration[model.band] * (mods.penetration ?? 1) * model.penetration, armor);
  const dmg = model.damage * (mods.damage ?? 1) * (ebps.directional_damage?.[face] ?? 1);
  return { pen, dmg, deflect: dmg * (w.weapon.deflection?.damage_ratio ?? 0) };
}

/**
 * Expected numbers for the attack preview (the HP-bar loss): per member expected HP loss and the expected suppression.
 * use: { weapons } to preview an ability's weapon instead of the unit's own (skills.useOf).
 */
export function previewAttack(state, data, attackerId, targetId, use = null) {
  const att = state.units[attackerId], tgt = state.units[targetId], c = data.balance.combat;
  const face = armorFace(tgt, att.pos, c.armor_arcs_deg);
  const loss = tgt.members.map(() => 0);
  let suppression = 0;
  const weapons = [];
  for (const w of use?.weapons ?? firingWeapons(att, data)) {
    if (weaponReach(state, data, att, w, tgt.pos)) continue;
    const m = volleyModel(state, data, att, w, tgt);
    const living = tgt.members.map((x, i) => i).filter(i => alive(tgt.members[i]));
    let expected = 0;
    const blast = blastShare(w, tgt, m.band), cap = w.weapon.aoe ? Math.min(splashCap(w.weapon.aoe) + m.aoeAdd, living.length) : 0;
    const blastHp = blast ? m.damage * splashFactor(w.weapon.aoe, c.aoe.squad_spread_m) * cap / living.length : 0;   // per member, per blast
    for (const i of living) {
      const e = data.units.ebps[tgt.members[i].ebps], h = hitOn(m, w, e, face);
      const hit = memberHit(m, e), nearMiss = blast ? (1 - hit) * blastHp * c.aoe.miss_splash : 0;   // a shell off the hex splashes at half
      const per = m.shots * (hit * ((1 - blast) * (h.pen * h.dmg + (1 - h.pen) * h.deflect) / living.length + blast * blastHp) + nearMiss);
      loss[i] += per; expected += per;
    }
    suppression += m.shots * m.suppressionPerShot;
    weapons.push({ weapon: w.id, band: m.band, cover: m.cover, shots: m.shots, expectedDamage: Math.round(expected) });
  }
  const hpLoss = tgt.members.map((x, i) => Math.min(x.hp, Math.round(loss[i])));
  return { weapons, hpLoss, expectedKills: hpLoss.filter((l, i) => l >= tgt.members[i].hp && tgt.members[i].hp > 0).length, suppression: Math.round(suppression) };
}

/** Pick a living member index at random, or -1. */
const pick = (members, rng) => { const l = members.map((m, i) => i).filter(i => alive(members[i])); return l.length ? l[rng.int(l.length)] : -1; };

function damageMember(unit, i, amount, events) {
  const m = unit.members[i], dmg = Math.min(m.hp, wholeDamage(amount));
  if (dmg <= 0) return unit;
  const members = unit.members.map((x, j) => (j === i ? { ...x, hp: x.hp - dmg } : x));
  events.push(ev('Damaged', { unit: unit.id, member: i, amount: dmg, hp: members[i].hp }));
  if (members[i].hp === 0) events.push(ev('ModelKilled', { unit: unit.id, member: i }));
  return { ...unit, members };
}

/** Blast share of a landed shell: weapons that hit by scatter land most shells among a squad, not on the aimed model
 *  (attack.direct_share, CoH3 accuracy ÷ landing chance); vehicles are struck by whatever lands on their hex. */
const blastShare = (w, unit, b) => (w.weapon.aoe && w.weapon.attack.direct_share && !isVehicle(unit) ? 1 - w.weapon.attack.direct_share[b] : 0);
const blastOnly = (w, unit, b, rng) => { const p = blastShare(w, unit, b); return p > 0 && rng.next() < p; };

/** Members one shell may hit: CoH3 damage_max_members_per_squad; −1 means no limit. */
const splashCap = aoe => (aoe.max_members == null ? 1 : aoe.max_members < 0 ? Infinity : aoe.max_members);

/** Splash to up to `count` other living members (random order). */
function splash(unit, amount, count, skip, rng, events) {
  let u = unit;
  const others = u.members.map((m, i) => i).filter(i => i !== skip && alive(u.members[i]));
  for (let k = 0; k < count && others.length; k++) u = damageMember(u, others.splice(rng.int(others.length), 1)[0], amount, events);
  return u;
}

/** The unit's weapons that may fire at a hex its side does not see: indirect fire without needs_sight (SPEC §10). */
export const blindWeapons = (unit, data) => firingWeapons(unit, data).filter(w => w.weapon.attack.fire_mode === 'indirect' && !(w.weapon.traits || []).includes('needs_sight'));

/** Blind fire at a hex the side does not see (AttackHex { unit, hex }): ammo, a blind weapon in reach. → reason or null.
 *  seen: the side's visible hex keys, when the caller has them (blindTargets checks many hexes). */
export function canAttackHex(state, data, attackerId, hex, seen = null) {
  const att = state.units[attackerId];
  if (!hex || !inside(hex, state.map.cols, state.map.rows)) return 'bad_hex';
  if ((seen ?? visibleHexes(state, data, att.team)).has(key(hex))) return 'hex_seen';
  if (att.ammo <= 0) return 'out_of_ammo';
  const ws = blindWeapons(att, data);
  if (!ws.length) return 'cannot_fire_blind';
  const reasons = ws.map(w => weaponReach(state, data, att, w, hex));
  return reasons.some(r => r === null) ? null : reasons[0];
}

/** Hex keys the unit could fire at blind now (the visible set is computed once). */
export function blindTargets(state, data, attackerId) {
  const att = state.units[attackerId], seen = visibleHexes(state, data, att.team), out = [];
  if (!blindWeapons(att, data).length) return out;
  for (let r = 0; r < state.map.rows; r++) for (let c = 0; c < state.map.cols; c++) if (!canAttackHex(state, data, attackerId, { c, r }, seen)) out.push(key({ c, r }));
  return out;
}

/** Blind fire: accuracy ÷ the CoH3 fog-of-war scatter multipliers (angle × distance) and extra spread (data/balance/indirect.json blind). */
const blindFactor = (w, data) => {
  const b = data.balance.indirect.blind, sc = w.weapon.scatter || {};
  return 1 / ((sc.fow_angle ?? b.default_fow_multiplier) * (sc.fow_distance ?? b.default_fow_multiplier));   // the weapon's CoH3 values (importer)
};

/**
 * Resolve one attack: every firing weapon in reach fires its volley; each shot rolls hit, then penetration; a hit lands on
 * one member and never carries over; AoE splashes squads. Indirect shells may land off target (spread).
 * Map features take the rest (logic/terrain applies them): each indirect shell hits whatever stands on its hex, and direct
 * misses fly into the line on the target's covering edge.
 * use (an ability, logic/skills): { weapons, hex? } — fire these weapons instead, at the hex when given (targetId null): every
 * shell lands there or within the spread and hits whatever stands where it lands; no ammo is spent (the ability's cost is paid).
 * use.own: the unit's own fire at a hex (blind fire): ammo is spent; use.blind: accuracy × blindFactor, spread + extra_spread_hex.
 * use.shooter: fire as this unit (a delayed barrage lands as its unit was when it fired; the unit may be gone since).
 * → { state, events, suppression: { unitId: points }, criticals: [{ unit, critical }], featureHits: [{ hex | edge, amount, pen, weapon }] }
 */
export function resolveAttack(state, data, attackerId, targetId, rng, use = null) {
  const c = data.balance.combat;
  let s = state;
  const att = use?.shooter ?? s.units[attackerId], events = [], suppression = {}, criticals = [], featureHits = [];
  let perShotAmmo = 0;
  for (const w of use?.weapons ?? firingWeapons(att, data)) {
    const tgt0 = targetId ? s.units[targetId] : null, aim = use?.hex ?? tgt0.pos;
    if (weaponReach(s, data, att, w, aim)) continue;
    const m = tgt0 ? volleyModel(s, data, att, w, tgt0) : null;   // at a hex: each shell is modelled against what it hits
    const a = w.weapon.attack, b = m?.band ?? band(distance(att.pos, aim), a.range_hex.max), indirect = m ? m.indirect : true;
    const shots = m?.shots ?? a.shots_per_turn[b];
    let hits = 0, pens = 0, misses = 0;
    const pen = w.weapon.penetration[b] * (rankMods(att, data).weapon_penetration ?? 1);
    const shotEvents = [];
    if (!use || use.own) perShotAmmo = Math.max(perShotAmmo, (w.weapon.ammo?.per_shot ?? 1) * (indirect ? shots : 1));
    for (let shot = 0; shot < shots; shot++) {
      // indirect: the shell lands on the aimed hex or a random hex within the spread; it hits whatever stands there
      let aimed = aim;
      const spread = (w.weapon.indirect?.spread_hex ?? 0) + (use?.blind ? data.balance.indirect.blind.extra_spread_hex : 0);
      if (indirect && spread) {
        const spots = disk(aim, spread).filter(h => inside(h, s.map.cols, s.map.rows));
        aimed = spots[rng.int(spots.length)];
      }
      if (indirect) featureHits.push({ hex: { ...aimed }, amount: m?.damage ?? a.damage_per_shot[b], pen, weapon: w.weapon });
      const victim = indirect ? unitAt(s, aimed) : s.units[targetId];
      if (!victim) continue;
      const mv0 = m ?? volleyModel(s, data, att, w, victim), mv = use?.blind ? { ...mv0, factors: [...mv0.factors, blindFactor(w, data)] } : mv0;
      let v = victim;
      const face = armorFace(v, att.pos, c.armor_arcs_deg);
      const i = pick(v.members, rng);
      if (i < 0) break;
      const e = data.units.ebps[v.members[i].ebps];
      if (takesSuppression(v) && (v.id === targetId || !targetId)) suppression[v.id] = (suppression[v.id] ?? 0) + mv.suppressionPerShot;
      const multi = w.weapon.aoe && v.members.length > 1 && !isVehicle(v);
      const sf = multi ? splashFactor(w.weapon.aoe, c.aoe.squad_spread_m) : 0;
      const landed = rng.next() < memberHit(mv, e);
      if (landed && blastOnly(w, v, mv.band, rng)) {
        hits++;   // the shell lands among the squad, on no one: its blast only (SPEC §10)
        v = splash(v, mv.damage * splashFactor(w.weapon.aoe, c.aoe.squad_spread_m), splashCap(w.weapon.aoe) + mv.aoeAdd, -1, rng, shotEvents);
      } else if (landed) {
        hits++;
        const h = hitOn(mv, w, e, face);
        const penetrated = rng.next() < h.pen;
        if (penetrated) {
          pens++;
          v = damageMember(v, i, h.dmg, shotEvents);
          if (isVehicle(v)) for (const [crit, p] of Object.entries(c.criticals)) if (rng.next() < p) criticals.push({ unit: v.id, critical: crit });
        } else {
          shotEvents.push(ev('PenetrationFailed', { unit: v.id, member: i, weapon: w.id }));
          if (h.deflect > 0) v = damageMember(v, i, h.deflect, shotEvents);
        }
        if (multi && sf > 0) v = splash(v, mv.damage * sf, splashCap(w.weapon.aoe) + mv.aoeAdd - 1, i, rng, shotEvents);
      } else {
        misses++;
        if (multi && sf > 0) v = splash(v, mv.damage * sf * c.aoe.miss_splash, splashCap(w.weapon.aoe) + mv.aoeAdd, -1, rng, shotEvents);
      }
      s = putUnit(s, v);
    }
    if (!indirect && misses && distance(att.pos, tgt0.pos) > 1) featureHits.push({ edge: [coverEntry(s, data, att.pos, tgt0.pos), { ...tgt0.pos }], amount: misses * m.damage, pen, weapon: w.weapon });
    events.push(ev('Fired', { unit: attackerId, target: targetId, ...(use?.hex ? { hex: { ...aim } } : {}), weapon: w.id, band: b, shots, hits, penetrations: pens }), ...shotEvents);
  }
  const a = s.units[attackerId], spent = a ? Math.min(a.ammo, perShotAmmo) : 0;
  if (a) {
    s = putUnit(s, { ...a, ammo: a.ammo - spent });
    events.push(ev('AmmoSpent', { unit: attackerId, amount: spent, left: a.ammo - spent }));
  }
  for (const id of Object.keys(suppression)) suppression[id] = Math.round(suppression[id]);
  return { state: s, events, suppression, criticals, featureHits };
}

/**
 * Fire at a map feature: a building, wreck or hex object on `hex`, or the line on the edge between `hex` and `from`
 * (attack ground). Weapons that cannot hurt it still fire (the terrain decides). → reason or null
 */
export function canAttackFeature(state, data, attackerId, target) {
  const att = state.units[attackerId];
  if (att.ammo <= 0) return 'out_of_ammo';
  const ws = firingWeapons(att, data).filter(w => (w.weapon.traits || []).includes('attack_ground'));
  if (!ws.length) return 'cannot_attack_ground';
  const reasons = ws.map(w => weaponReach(state, data, att, w, target.hex));
  return reasons.some(r => r === null) ? null : reasons[0];
}

/** Shots at a feature: each hit (accuracy of the band) adds its damage. → { state, events, featureHits } */
export function resolveFeatureAttack(state, data, attackerId, target, rng) {
  const att = state.units[attackerId], events = [], featureHits = [];
  let spent = 0;
  for (const w of firingWeapons(att, data)) {
    if (!(w.weapon.traits || []).includes('attack_ground') || weaponReach(state, data, att, w, target.hex)) continue;
    const a = w.weapon.attack, b = band(distance(att.pos, target.hex), a.range_hex.max), shots = a.shots_per_turn[b];
    let hits = 0;
    for (let i = 0; i < shots; i++) if (rng.next() < Math.min(1, a.accuracy[b] * (a.accuracy_scale?.[b] ?? 1) * data.balance.combat.feature_target_size)) hits++;
    spent = Math.max(spent, (w.weapon.ammo?.per_shot ?? 1) * (a.fire_mode === 'indirect' ? shots : 1));
    const hit = { amount: hits * a.damage_per_shot[b] * (rankMods(att, data).weapon_damage ?? 1), pen: w.weapon.penetration[b], weapon: w.weapon };
    featureHits.push(target.from ? { ...hit, edge: [target.from, target.hex] } : { ...hit, hex: target.hex });
    events.push(ev('Fired', { unit: attackerId, target: null, at: target.hex, weapon: w.id, band: b, shots, hits, penetrations: hits }));
  }
  const left = Math.max(0, att.ammo - spent);
  events.push(ev('AmmoSpent', { unit: attackerId, amount: att.ammo - left, left }));
  return { state: putUnit(state, { ...att, ammo: left }), events, featureHits };
}
