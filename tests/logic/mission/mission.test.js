import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileMission, startMission, missionTick, missionStars } from '../../../src/logic/mission/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { gameData } from '../../helpers/game-data.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const data = gameData(), mission = data.missions.test_reach;
const squads = new Set(Object.keys(data.units.sbps));
const place = (s, id, hex) => ({ ...s, units: { ...s.units, [id]: { ...s.units[id], pos: hex } } });
const without = (s, id) => { const units = { ...s.units }; delete units[id]; return { ...s, units }; };
const atTurn = (s, turn) => ({ ...s, match: { ...s.match, turn } });

test('compile: areas become hex lists; unknown squads, areas, units and missing fields are reported', () => {
  const { mission: m, errors } = compileMission({ ...mission, areas: { west: { hex: '5,11', radius: 2 }, ridge: { hex: '26,12', radius: 1 } } }, data.maps.test32, squads);
  assert.deepEqual(errors, []);
  assert.equal(m.areas.ridge.length, 7);
  const bad = compileMission({ ...mission, sides: { ...mission.sides, red: { faction: 'german', units: [{ sbps: 'nope_ger', hex: '99,1' }] } },
    objectives: [{ id: 'a', type: 'escort', area: 'nowhere', text: 'x', primary: true }, { id: 'b', type: 'destroy', targets: ['ghost'], text: 'x' }],
    triggers: [{ id: 't', when: { area: 'ridge' }, do: [{ spawn: [{ sbps: 'grenadier_ger', hex: '1,1' }] }] }] }, data.maps.test32, squads).errors;
  for (const e of ['unknown squad "nope_ger"', 'off the map', 'escort needs unit', 'unknown area "nowhere"', 'unknown unit "ghost"', 'area / point needs a team', 'spawn / resources need a team'])
    assert.ok(bad.some(x => x.includes(e)), e);
});

test('start: mission mode, the player first, budgets as resources, named units keep their ids', () => {
  const s = startMission(mission, data, 1);
  assert.deepEqual([s.match.mode, s.match.order, s.teams.blue.faction, s.teams.blue.resources.manpower], ['mission', ['blue', 'red'], 'american', 600]);
  assert.equal(s.units.patrol.sbps, 'riflemen_us');
  assert.equal(s.units.screen_mg.fsm.stance, 'EMPLACED');
  assert.deepEqual(s.mission, { id: 'test_reach', objectives: { reach_ridge: 'active', silence_mg: 'active', keep_patrol: 'active' }, fired: [], deploying: true,
    groups: { screen: { order: 'hold' }, reserve: { order: 'defend', area: 'ridge' } }, members: { screen_mg: 'screen', u5: 'screen' } });
});

test('reaching the ridge wins; stars for the secondary objective and par turns', () => {
  const s0 = atTurn(startMission(mission, data, 1), 3), there = place(s0, 'patrol', { c: 26, r: 12 });
  const won = missionTick(there, data);
  assert.deepEqual(won.state.match.over, { winner: 'blue', reason: 'objectives' });
  assert.ok(won.events.some(e => e.type === 'ObjectiveChanged' && e.objective === 'reach_ridge' && e.status === 'done'));
  assert.equal(missionStars(won.state, mission), 2, 'the win and par turns; the machine gun still stands');
  const all = missionTick(without(place(s0, 'patrol', { c: 26, r: 12 }), 'screen_mg'), data);
  assert.equal(missionStars(all.state, mission), 3);
  assertOwnsOnly('mission', there, won.state);
});

test('losing: the protected patrol gone, the turn limit, no units left', () => {
  const s0 = startMission(mission, data, 1);
  assert.deepEqual(missionTick(without(s0, 'patrol'), data).state.match.over, { winner: 'red', reason: 'objective_failed' });
  assert.deepEqual(missionTick(atTurn(s0, 13), data).state.match.over, { winner: 'red', reason: 'turn_limit' });
  assert.equal(missionStars(missionTick(atTurn(s0, 13), data).state, mission), 0);
  assert.equal(missionTick(atTurn(s0, 12), data).state.match.over, null, 'turn 12 is still in time');
});

test('triggers: a reserve at turn 4 (spawn, message), once; a destroyed target fires a gift of munitions', () => {
  const s0 = startMission(mission, data, 1);
  const t4 = missionTick(atTurn(s0, 4), data);
  const spawned = Object.values(t4.state.units).filter(u => u.team === 'red').length - Object.values(s0.units).filter(u => u.team === 'red').length;
  assert.equal(spawned, 1);
  assert.ok(t4.events.some(e => e.type === 'MissionMessage' && e.key === 'mission.test_reach.msg.reserve'));
  assert.equal(missionTick(t4.state, data).events.filter(e => e.type === 'UnitCreated').length, 0, 'fired once');
  const gift = missionTick(without(s0, 'screen_mg'), data);
  assert.equal(gift.state.mission.objectives.silence_mg, 'done');
  assert.equal(gift.state.teams.blue.resources.munition, 70);
});

test('trigger spawns: the side to move acts with them at once; the other side waits for its turn (playtest 2026-12-11)', () => {
  const s0 = atTurn(startMission(mission, data, 1), 4), born = r => Object.values(r.state.units).find(u => !s0.units[u.id]);
  const redTurn = born(missionTick({ ...s0, match: { ...s0.match, side: 'red' } }, data)), blueTurn = born(missionTick({ ...s0, match: { ...s0.match, side: 'blue' } }, data));
  assert.deepEqual([redTurn.team, redTurn.fsm.action, redTurn.budget.action > 0, redTurn.budget.move > 0], ['red', 'IDLE', true, true]);
  assert.deepEqual([blueTurn.fsm.action, blueTurn.budget.action], ['EXHAUSTED', 0]);
});

test('the mission phase runs at each turn start through EndTurn', () => {
  const s0 = place(startMission(mission, data, 1), 'patrol', { c: 26, r: 12 });
  let r = apply(s0, { type: 'StartMatch', side: null }, data, createRng(1));
  assert.deepEqual(r.state.match.over, { winner: 'blue', reason: 'objectives' });
});

test('deployment: buy allowed units into the zone with the budget; undo takes one back; StartMatch ends it', async () => {
  const { createStore } = await import('../../../src/logic/store/index.js');
  const s0 = startMission(mission, data, 1), store = createStore(s0, data, { rngFrom: x => createRng({ state: x }) });
  const cmd = x => ({ type: 'Deploy', side: null, sbps: 'riflemen_us', hex: { c: 4, r: 11 }, ...x });
  assert.equal(store.dispatch(cmd({ sbps: 'sherman_us' })).error, 'not_allowed');
  assert.equal(store.dispatch(cmd({ hex: { c: 12, r: 11 } })).error, 'outside_zone');
  assert.equal(store.dispatch(cmd({ hex: { c: 6, r: 11 } })).error, 'hex_occupied', 'the patrol stands there');
  const r = store.dispatch(cmd());
  assert.equal(r.error, undefined);
  const id = r.events[0].unit, mp = store.getState().teams.blue.resources.manpower;
  assert.deepEqual([store.getState().units[id].team, mp < 600], ['blue', true]);
  assertOwnsOnly('mission', s0, store.getState());
  store.undo();
  assert.deepEqual([store.getState().units[id], store.getState().teams.blue.resources.manpower], [undefined, 600]);
  store.dispatch(cmd());
  assert.equal(store.dispatch({ type: 'StartMatch', side: null }).error, undefined);
  const s = store.getState();
  assert.deepEqual([s.mission.deploying, s.match.side, s.units[id].budget.action], [false, 'blue', 1], 'deployed units act in the first turn');
  assert.equal(store.dispatch(cmd({ side: 'blue', hex: { c: 4, r: 12 } })).error, 'not_deploying');
});

test('mission money: the budget, supply points and triggers; no HQ base income, no upkeep', async () => {
  const { incomeSources, upkeep } = await import('../../../src/logic/economy/index.js');
  const s = startMission(mission, data, 1);
  assert.deepEqual(incomeSources(s, data, 'blue'), []);
  assert.deepEqual(upkeep(s, data, 'blue'), { manpower: 0, fuel: 0 });
  const owned = { ...s, points: s.points.map(p => (p.id === 'fuel_w' ? { ...p, owner: 'blue' } : p)) };
  assert.deepEqual(incomeSources(owned, data, 'blue').map(x => x.source), ['fuel_w']);
});

test('group orders (D5-2): units join their group, spawned ones too; a trigger changes a group\'s order', async () => {
  const { orderOf } = await import('../../../src/logic/mission/index.js');
  const hold = data.missions.test_hold, s0 = startMission(hold, data, 1);
  assert.deepEqual(orderOf(s0, data, 'forward_mg'), { order: 'defend', area: hold.areas.line });
  assert.equal(orderOf(s0, data, 'u1'), null, 'the player\'s units have no orders');
  const t3 = missionTick({ ...s0, match: { ...s0.match, turn: 3 } }, data).state;
  const wave = Object.keys(t3.units).filter(id => !s0.units[id]);
  assert.deepEqual(wave.map(id => orderOf(t3, data, id).order), ['attack', 'attack']);
  const esc = data.missions.test_escort, e0 = startMission(esc, data, 1), guard = Object.keys(e0.mission.members).find(id => e0.mission.members[id] === 'road');
  const there = { ...e0, units: { ...e0.units, sappers: { ...e0.units.sappers, pos: { c: 16, r: 14 } } } };
  assert.deepEqual(orderOf(missionTick(there, data).state, data, guard), { order: 'attack', area: esc.areas.bridge });
});

test('hold: an enemy in the area fails it only when none of the player\'s units are there; done at the turn given', () => {
  const hold = data.missions.test_hold, s0 = startMission(hold, data, 1), village = hold.areas.village.map(k => { const [c, r] = k.split(',').map(Number); return { c, r }; });
  const blue = Object.values(s0.units).filter(u => u.team === 'blue').map(u => u.id);
  const inside = place(s0, 'forward_mg', village.find(h => !Object.values(s0.units).some(u => u.pos && u.pos.c === h.c && u.pos.r === h.r)));
  assert.ok(blue.some(id => hold.areas.village.includes(`${inside.units[id].pos.c},${inside.units[id].pos.r}`)), 'the defenders start in the village');
  assert.equal(missionTick(inside, data).state.mission.objectives.hold_village, 'active', 'contested: still held');
  const left = blue.reduce((s, id, i) => place(s, id, { c: 2 + i, r: 2 }), inside);
  assert.deepEqual(missionTick(left, data).state.match.over, { winner: 'red', reason: 'objective_failed' });
  assert.equal(missionTick(atTurn(s0, 8), data).state.mission.objectives.hold_village, 'done');
});

test('unseen (1-1-1): failed once the enemy sees a player unit, not lost for it; kept to a win it counts for the stars', () => {
  const recon = data.missions.c1_1_1, s0 = atTurn(startMission(recon, data, 1), 2);
  assert.equal(missionTick(s0, data).state.mission.objectives.stay_unseen, 'active', 'the start positions are out of sight');
  const spotted = missionTick(place(s0, 'recon_north', { c: 11, r: 6 }), data).state;   // on the open track before the gate
  assert.deepEqual([spotted.mission.objectives.stay_unseen, spotted.match.over], ['failed', null]);
  const ops = place(place(place(s0, 'recon_north', { c: 8, r: 2 }), 'recon_south', { c: 9, r: 8 }), 'despatch', { c: 8, r: 10 });
  const won = missionTick(ops, data).state;   // scouts in the scrub of the three observation points: unseen
  assert.deepEqual(won.match.over, { winner: 'blue', reason: 'objectives' });
  assert.equal(won.mission.objectives.stay_unseen, 'active');
  assert.equal(missionStars(won, recon), 3, 'the win, the kept secondary, within par turns');
  assert.equal(missionStars(missionTick(place(ops, 'despatch', { c: 11, r: 6 }), data).state, recon), 0, 'not won: the dunes are left');
  assert.ok(compileMission({ ...recon, objectives: [{ id: 'u', type: 'unseen', primary: true, text: 'x' }] }, data.maps.tobruk_perimeter, squads).errors
    .includes('at least one primary objective that can be done'));
});

test('hold and protect (1-1-3): the line held to turn 8 wins, a lost anti-tank gun costs a star, a trench taken loses', () => {
  const siege = data.missions.c1_1_3, s0 = startMission(siege, data, 1);
  const reds = s => Object.values(s.units).filter(u => u.team === 'red').length;
  assert.equal(reds(missionTick(atTurn(s0, 2), data).state), 5, 'the first wave joins the probe on turn 2');
  const held = missionTick(atTurn(s0, 8), data).state;
  assert.deepEqual(held.match.over, { winner: 'blue', reason: 'objectives' });
  assert.equal(missionStars(held, siege), 3);
  const gunLost = missionTick(atTurn(without(s0, 'at_gun_south'), 8), data).state;
  assert.deepEqual([gunLost.match.over?.winner, gunLost.mission.objectives.guns_intact, missionStars(gunLost, siege)], ['blue', 'failed', 2]);
  const left = ['mg_team', 'grenadiers_north', 'grenadiers_south'].reduce((s, id, i) => place(s, id, { c: 2 + i, r: 1 }), atTurn(s0, 3));
  assert.equal(missionTick(left, data).state.match.over, null, 'an empty line is not lost yet');
  const red = Object.values(s0.units).find(u => u.team === 'red').id;
  assert.deepEqual(missionTick(place(left, red, { c: 9, r: 3 }), data).state.match.over, { winner: 'red', reason: 'objective_failed' }, 'an Australian in the trench, none of ours');
});

test('capture an area (1-1-2): done when a player unit stands in it and no enemy does; a lost squad fails the secondary, the mission goes on', () => {
  const posts = data.missions.c1_1_2, s0 = atTurn(startMission(posts, data, 1), 3);
  const contested = missionTick(place(s0, 'assault_south', { c: 14, r: 10 }), data).state;   // beside the section still in R6
  assert.equal(contested.mission.objectives.take_r6, 'active');
  const r6 = missionTick(place(without(s0, 'r6_section'), 'assault_south', { c: 14, r: 10 }), data).state;
  assert.deepEqual([r6.mission.objectives.take_r6, r6.mission.objectives.take_r7, r6.match.over], ['done', 'active', null]);
  const lost = missionTick(without(s0, 'mg_team'), data).state;
  assert.deepEqual([lost.mission.objectives.keep_squads, lost.match.over], ['failed', null]);
  const both = place(place(without(without(s0, 'r6_section'), 'r7_section'), 'assault_south', { c: 13, r: 10 }), 'assault_north', { c: 13, r: 4 });
  const won = missionTick(both, data).state;
  assert.deepEqual(won.match.over, { winner: 'blue', reason: 'objectives' });
  assert.equal(missionStars(won, posts), 3, 'no squad lost, within par turns');
});
