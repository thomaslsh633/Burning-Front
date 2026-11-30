// The greybox's scripted player (stage G), split out of autoplay.js so a browser page can run it too (no Node imports):
// produce what it can afford (paradrop squads land near the nearest point it does not own), attack what it can, garrison /
// dig in / build positions near the enemy, ride own transports to far goals and unload near the enemy, otherwise walk to
// the nearest point it does not own or to the nearest enemy, emplace team weapons. Plays through store.dispatch only.
import { validate } from '../../src/logic/commands/index.js';
import { checkUnit } from '../../src/logic/state/index.js';
import { reachable } from '../../src/logic/movement/index.js';
import { producers, offers, priceOf, canAfford, researchOffers, doctrinesOf } from '../../src/logic/economy/index.js';
import { mapOf } from '../../src/logic/terrain/index.js';
import { passengers } from '../../src/logic/transport/index.js';
import { buildable } from '../../src/logic/build/index.js';
import { abilitiesOf } from '../../src/logic/skills/index.js';
import { distance, fromKey, neighbours } from '../../src/logic/hex/index.js';

/**
 * One side's turn; pick: a seeded rng for the player's own choices (not the game's). targets: hexes to head for instead of
 * points and enemies (a mission's objective areas), or null. → false when its EndTurn was refused
 */
export function playTurn(store, data, pick, stats, targets = null) {
  const s0 = store.getState(), side = s0.match.side, try_ = cmd => { const r = store.dispatch(cmd); stats.commands++; if (r.error) stats.refused[r.error] = (stats.refused[r.error] ?? 0) + 1; return !r.error; };
  if (!s0.teams[side].doctrine) {   // the first turn: a doctrine at random
    const ids = Object.keys(doctrinesOf(s0, data, side));
    if (ids.length && try_({ type: 'ChooseDoctrine', side, doctrine: ids[pick.int(ids.length)] })) stats.used.Doctrine = 1;
  }
  // produce: every own building, one affordable unit each, on a free hex beside it; now and then research there first
  for (const b of producers(s0, data).filter(x => x.team === side)) {
    const res = pick.int(3) ? null : researchOffers(store.getState(), data, b.id).find(id => !validate(store.getState(), { type: 'Research', side, building: b.id, research: id }, data));
    if (res && try_({ type: 'Research', side, building: b.id, research: res })) stats.used.Research = (stats.used.Research ?? 0) + 1;
    const s = store.getState(), list = offers(s, data, b.id).filter(id => canAfford(s, side, priceOf(id, data)));
    if (!list.length) continue;
    const drops = list.filter(x => (data.units.sbps[x].traits || []).includes('paradrop'));   // tried often, to exercise the drop
    const sbps = drops.length && pick.int(2) ? drops[pick.int(drops.length)] : list[pick.int(list.length)], drop = drops.includes(sbps);
    const owned = new Set(s.points.filter(p => p.owner === side).map(p => p.id));
    const near = drop ? mapOf(s, data).points.filter(p => !owned.has(p.id)).flatMap(p => neighbours(fromKey(p.hex))) : [];
    const spot = [...near, ...b.hexes.flatMap(k => neighbours(fromKey(k)))].find(hex => !validate(store.getState(), { type: 'Produce', side, building: b.id, sbps, hex }, data));
    if (spot && try_({ type: 'Produce', side, building: b.id, sbps, hex: spot })) {
      stats.produced[side] = (stats.produced[side] ?? 0) + 1;
      if (drop && distance(spot, fromKey(b.hexes[0])) > 2) stats.used.Paradrop = (stats.used.Paradrop ?? 0) + 1;
    }
  }
  const points = mapOf(store.getState(), data).points;
  for (const id of Object.keys(store.getState().units)) {
    let s = store.getState(), u = s.units[id];
    if (!u || u.team !== side || u.fsm.life !== 'ACTIVE' || u.fsm.action === 'EXHAUSTED') continue;
    if (targets && u.fsm.stance === 'MOBILE' && !u.container) {   // a mission: on toward the objective first, fire afterwards
      const goal = [...targets].sort((a, b) => distance(u.pos, a) - distance(u.pos, b))[0];
      const best = [...reachable(s, data, id)].filter(([, v]) => v.stop).map(([k]) => fromKey(k)).sort((a, b) => distance(a, goal) - distance(b, goal))[0];
      if (best && distance(best, goal) < distance(u.pos, goal) && try_({ type: 'Move', side, unit: id, to: best })) { s = store.getState(); u = s.units[id]; if (!u) continue; }
    }
    const enemies = Object.values(s.units).filter(e => e.team && e.team !== side && e.fsm.life === 'ACTIVE');
    const nearEnemy = enemies.some(e => distance(e.pos, u.pos) <= 6);
    const act = (type, x) => { const ok = try_({ type, side, unit: id, ...x }); if (ok) stats.used[type] = (stats.used[type] ?? 0) + 1; return ok; };
    const can = (type, x) => !validate(s, { type, side, unit: id, ...x }, data);
    // an ability that can hit an enemy now (half the time, so plain fire is played too)
    const aims = a => (data.units.ability[a].target === 'self' ? (nearEnemy ? [{}] : []) : enemies.map(e => (data.units.ability[a].target === 'unit' ? { target: e.id } : { hex: e.pos })));
    const skill = pick.int(2) ? abilitiesOf(u, data).flatMap(a => aims(a).map(x => ({ ability: a, ...x }))).find(x => can('UseSkill', x)) : null;
    if (skill && act('UseSkill', skill)) continue;
    const target = enemies.find(e => !validate(s, { type: 'Attack', side, unit: id, target: e.id }, data));
    if (target) { try_({ type: 'Attack', side, unit: id, target: target.id }); continue; }
    for (const x of Object.values(s.units)) if (x.team === side && can('Resupply', { target: x.id })) act('Resupply', { target: x.id });   // supply trucks: no action spent
    if (u.container) { if (u.fsm.location === 'LOADED' && nearEnemy) act('Exit'); continue; }   // garrisoned: stays and fires
    if (nearEnemy && passengers(s, id).length && act('Unload')) continue;
    const ruin = Object.keys(mapOf(s, data).structures).find(st => can('Rebuild', { structure: st }));   // an own destroyed building: rebuild it
    if (ruin && act('Rebuild', { structure: ruin })) continue;
    if (Object.values(s.units).some(x => x.team === side && x.fsm.life === 'CONSTRUCTING' && distance(x.pos, u.pos) <= 2 && buildable(u, data).includes(x.sbps))) continue;   // stays by its site: the work goes on at turn start
    if (nearEnemy && pick.int(4) === 0) {   // dig in: a position with a hold on the build menu, 1–2 hexes away
      const kinds = buildable(u, data).filter(b => data.units.ebps[data.units.sbps[b].members[0].entity]?.hold);
      const hexes = neighbours(u.pos).flatMap(h => [h, ...neighbours(h)]);
      const spot = kinds.flatMap(sbps => hexes.map(hex => ({ sbps, hex }))).find(x => can('Build', x));
      if (spot && act('Build', spot)) continue;
    }
    const inside = [...Object.keys(mapOf(s, data).structures).map(c => ['Garrison', { building: c }]), ...Object.keys(s.units).map(c => ['Board', { vehicle: c }])];
    if (nearEnemy) { const g = inside.find(([t, x]) => (t === 'Garrison' || s.units[x.vehicle].kind === 'structure') && can(t, x)); if (g && act(...g)) continue; }
    if (u.fsm.stance !== 'MOBILE') continue;   // set up (or setting up): stays and fires
    if (u.kind === 'team_weapon' && nearEnemy && !validate(s, { type: 'Emplace', side, unit: id }, data)) { try_({ type: 'Emplace', side, unit: id }); continue; }
    const owned = new Set(s.points.filter(p => p.owner === side).map(p => p.id));
    const goals = targets ?? [...points.filter(p => !owned.has(p.id)).map(p => fromKey(p.hex)), ...enemies.map(e => e.pos)];
    const goal = goals.sort((a, b) => distance(u.pos, a) - distance(u.pos, b))[0];
    if (!goal) continue;
    if (!nearEnemy && distance(u.pos, goal) > 6) { const ride = inside.find(([t, x]) => t === 'Board' && s.units[x.vehicle].kind === 'vehicle' && can(t, x)); if (ride && act(...ride)) continue; }
    const best = [...reachable(s, data, id)].filter(([, v]) => v.stop).map(([k]) => fromKey(k)).sort((a, b) => distance(a, goal) - distance(b, goal))[0];
    if (best && distance(best, goal) < distance(u.pos, goal)) try_({ type: 'Move', side, unit: id, to: best });
  }
  for (const u of Object.values(store.getState().units)) for (const bad of checkUnit(u)) stats.invariants.push(`turn ${s0.match.turn} ${u.id} ${u.sbps}: ${bad}`);
  return try_({ type: 'EndTurn', side });
}

