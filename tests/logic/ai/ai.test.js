import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiTurn, unitCommand, goalsOf, goalOf, maxRange } from '../../../src/logic/ai/index.js';
import { createStore } from '../../../src/logic/store/index.js';
import { startMission } from '../../../src/logic/mission/index.js';
import { createMatch } from '../../../src/logic/state/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { distance, key, fromKey } from '../../../src/logic/hex/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { apply } from '../../../src/logic/commands/index.js';
import { checkDeaths } from '../../../src/logic/lifecycle/index.js';
import { gameData } from '../../helpers/game-data.js';

const H = (c, r) => ({ c, r });

test('an enemy in range is attacked; one out of sight is neither attacked nor chased', () => {
  const near = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(5, 5), facing: 3 }], { mode: 'annihilation' });
  assert.deepEqual(unitCommand(near.state, 'blue', near.data, 'u1'), { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' });
  const far = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(1, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(28, 5) }], { cols: 30, mode: 'annihilation' });
  const cmd = unitCommand(far.state, 'blue', far.data, 'u1');
  assert.notEqual(cmd?.type, 'Attack');
  assert.ok(!goalsOf(far.state, far.data, 'blue').some(h => h.c === 28), 'the hidden enemy is not a goal');
});

test('capture mode: a unit walks toward the nearest point its side does not own', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(1, 5) }], { cols: 20, points: [{ id: 'p', kind: 'vp', hex: '12,5', radius: 0 }] });
  const cmd = unitCommand(state, 'blue', data, 'u1');
  assert.equal(cmd.type, 'Move');
  assert.ok(distance(cmd.to, H(12, 5)) < distance(H(1, 5), H(12, 5)));
});

test('a badly hurt, pinned squad retreats; a team weapon turns to face an enemy behind it', () => {
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(4, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(7, 5), facing: 3 }], { mode: 'annihilation' });
  const hurt = tweak(s0, 'u1', { members: s0.units.u1.members.map((m, i) => (i < 5 ? { ...m, hp: 0 } : m)), fsm: { ...s0.units.u1.fsm, morale: 'PINNED' } });
  assert.equal(unitCommand(hurt, 'blue', data, 'u1')?.type, 'Retreat');
  const mg = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(5, 5), facing: 0 }, { team: 'red', sbps: 'sherman_us', pos: H(2, 5) }], { mode: 'annihilation' });
  const red = { ...mg.state, units: { ...mg.state.units, u2: { ...mg.state.units.u2, team: 'red' } } };
  assert.deepEqual(unitCommand(red, 'blue', mg.data, 'u1'), { type: 'Turn', side: 'blue', unit: 'u1', facing: 3 });
});

test('a mission defender holds where it stands; the mission player heads for its objective', () => {
  const data = gameData(), s = startMission(data.missions.test_hold, data, 1);
  assert.equal(goalsOf(s, data, 'red'), null);
  assert.ok(goalsOf(s, data, 'blue').every(h => data.missions.test_hold.areas.village.includes(`${h.c},${h.r}`)));
});

test('aiTurn: every command it gives is accepted, and the turn ends with EndTurn', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 4) }, { team: 'blue', sbps: 'hmg_30cal_us', pos: H(2, 6) },
    { team: 'red', sbps: 'grenadier_ger', pos: H(8, 5), facing: 3 }, { team: 'red', sbps: 'hmg_mg42_ger', pos: H(9, 4), facing: 3 }], { mode: 'annihilation' });
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) });
  for (let turn = 0; turn < 4 && !store.getState().match.over; turn++) {
    const side = store.getState().match.side, cmds = [];
    for (const cmd of aiTurn(store.getState, side, data)) { cmds.push(cmd); assert.equal(store.dispatch(cmd).error, undefined, `${side} ${cmd.type}`); }
    assert.equal(cmds.at(-1).type, 'EndTurn');
  }
});

test('capture mode: a unit that cannot capture heads for the seen enemy, not for the point', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'stuart_us', pos: H(8, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(4, 3), facing: 0 }],
    { cols: 20, points: [{ id: 'p', kind: 'vp', hex: '18,8', radius: 0 }] });
  assert.ok(!(data.units.sbps.stuart_us.capture?.rate > 0));
  assert.deepEqual(goalOf(state, data, 'blue', state.units.u1), [H(4, 3)]);
  assert.deepEqual(goalsOf(state, data, 'blue'), [H(18, 8)], 'a capturer would head for the point');
});

test('production buys by combat power, and capturers first in capture mode', () => {
  const data = gameData(), resources = { manpower: 2000, munition: 300, fuel: 400 };
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, units: [],
    teams: { blue: { faction: 'american', resources }, red: { faction: 'german', resources } } }, data);
  const store = createStore(s, data, { rngFrom: x => createRng({ state: x }) });
  store.dispatch({ type: 'StartMatch', side: null });
  const bought = [];
  for (const cmd of aiTurn(store.getState, 'blue', data)) { if (cmd.type === 'Produce') bought.push(cmd.sbps); assert.equal(store.dispatch(cmd).error, undefined); }
  assert.ok(bought.length >= 2);
  assert.ok(data.units.sbps[bought[0]].capture?.rate > 0, `${bought[0]} captures`);
  assert.ok(bought.every(id => data.power[id]), 'every unit bought fights');
});

test('opening (capture mode): the first fighting buy is a line squad — infantry that captures, not an engineer — before team weapons or vehicles', () => {
  const base = gameData(), resources = { manpower: 600, munition: 30, fuel: 40 };
  const first = (faction, opening) => {
    const data = { ...base, balance: { ...base.balance, ai: { ...base.balance.ai, production: { ...base.balance.ai.production, opening_line: opening, randomness: 0 } } } };
    const store = createStore(createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, units: [],
      teams: { blue: { faction, resources }, red: { faction: 'american', resources } } }, data), data, { rngFrom: x => createRng({ state: x }) });
    store.dispatch({ type: 'StartMatch', side: null });
    for (const cmd of aiTurn(store.getState, 'blue', data)) if (cmd.type === 'Produce') return cmd.sbps; else store.dispatch(cmd);
    return null;
  };
  const line = id => base.units.sbps[id].kind === 'squad' && base.units.sbps[id].role !== 'engineer' && base.units.sbps[id].capture?.rate > 0;
  const factions = ['german', 'british', 'american', 'afrika_korps'];
  for (const f of factions) assert.ok(line(first(f, 1)), `${f}: ${first(f, 1)} first`);
  assert.ok(factions.some(f => !line(first(f, 0))), 'without the rule some faction opens with an engineer or support weapon');
});

test('variety: another match seed plays another opening (first three buys); randomness 0 plays one opening for every seed', () => {
  const base = gameData(), resources = { manpower: 600, munition: 30, fuel: 40 };
  const opening = (seed, randomness) => {
    const data = { ...base, balance: { ...base.balance, ai: { ...base.balance.ai, production: { ...base.balance.ai.production, randomness } } } };
    const store = createStore(createMatch({ map: { id: 'test32' }, mode: 'capture', order: ['blue', 'red'], rng: seed, units: [],
      teams: { blue: { faction: 'german', resources }, red: { faction: 'british', resources } } }, data), data, { rngFrom: x => createRng({ state: x }) });
    store.dispatch({ type: 'StartMatch', side: null });
    const bought = [];
    while (bought.length < 3) for (const cmd of aiTurn(store.getState, store.getState().match.side, data)) {
      if (cmd.type === 'Produce' && cmd.side === 'blue') bought.push(cmd.sbps);
      store.dispatch(cmd);
    }
    return bought.slice(0, 3).join();
  };
  const seeds = [1, 2, 3, 4, 5, 6];
  assert.ok(new Set(seeds.map(s => opening(s, base.balance.ai.production.randomness))).size > 1, 'seeds differ');
  assert.equal(new Set(seeds.map(s => opening(s, 0))).size, 1, 'no randomness: one opening');
});

test('close in: rifles that lose accuracy with range walk into their near band before firing; flat-accuracy rifles fire from where they stand', () => {
  const at = (a, b, gain) => {
    const { state, data } = testMatch([{ team: 'blue', sbps: a, pos: H(2, 5), facing: 0 }, { team: 'red', sbps: b, pos: H(8, 5), facing: 3 }], { mode: 'annihilation' });
    const d = gain ? { ...data, balance: { ...data.balance, ai: { ...data.balance.ai, move: { ...data.balance.ai.move, advance_gain: gain } } } } : data;
    return unitCommand(state, 'blue', d, 'u1');
  };
  const rifles = at('riflemen_us', 'grenadier_ger');
  assert.equal(rifles.type, 'Move');
  assert.ok(rifles.to.c > 2, 'toward the Grenadiers');
  assert.equal(at('riflemen_us', 'grenadier_ger', 100).type, 'Attack', 'a high advance_gain: fire from here');
  assert.equal(at('grenadier_ger', 'riflemen_us').type, 'Attack', 'the Kar98k keeps its accuracy at range');
});

test('a squad uses its anti-tank grenade on a vehicle its rifles cannot hurt, while it has the munitions', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'grenadier_ger', pos: H(3, 5) }, { team: 'red', sbps: 'stuart_us', pos: H(5, 5), facing: 3 }], { mode: 'annihilation' });
  const rich = { ...state, teams: { ...state.teams, blue: { ...state.teams.blue, resources: { ...state.teams.blue.resources, munition: 100 } } } };
  assert.deepEqual(unitCommand(rich, 'blue', data, 'u1'), { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'panzerfaust_grenadier_ger', target: 'u2' });
  assert.notEqual(unitCommand(state, 'blue', data, 'u1')?.type, 'UseSkill', '10 munitions: no panzerfaust');
});

test('the AI plays a mirrored position the same way on both halves of a map turned 180° (no compass tie-breaks)', () => {
  // river: its points are all mirror pairs (test32 and skirmish have one VP beside the middle, 2026-12-21)
  const data = gameData(), m = data.maps.river, resources = { manpower: 600, munition: 30, fuel: 40 };
  const mir = h => H(m.cols - 1 - h.c, m.rows - 1 - h.r), mk = k => key(mir(fromKey(k))), sw = t => ({ blue: 'red', red: 'blue' })[t] ?? t;
  const store = createStore(createMatch({ map: { id: 'river' }, mode: 'capture', order: ['blue', 'red'], rng: 1, units: [],
    teams: { blue: { faction: 'american', resources, tickets: 120 }, red: { faction: 'american', resources, tickets: 120 } } }, data), data, { rngFrom: x => createRng({ state: x }) });
  store.dispatch({ type: 'StartMatch', side: null });
  while (store.getState().match.turn < 6) for (const cmd of aiTurn(store.getState, store.getState().match.side, data)) store.dispatch(cmd);
  const s = store.getState(), isHex = v => v && typeof v === 'object' && Object.keys(v).join() === 'c,r';
  const flip = v => (Array.isArray(v) ? v.map(flip) : isHex(v) ? mir(v) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) =>
    [sw(k), ['team', 'owner', 'by', 'side', 'leader'].includes(k) ? sw(x) : ['facing', 'turretFacing'].includes(k) ? (x + 3) % 6 : flip(x)])) : v);
  const twin = id => m.points.find(q => q.kind === m.points.find(p => p.id === id).kind && q.zone.includes(mk(m.points.find(p => p.id === id).hex))).id;
  const t = { ...s, units: flip(s.units), teams: flip(s.teams), victory: flip(s.victory), match: { ...s.match, side: sw(s.match.side), order: s.match.order.map(sw) },
    points: s.points.map(p => { const q = s.points.find(x => x.id === twin(p.id)); return { ...q, id: p.id, owner: sw(q.owner), by: sw(q.by) }; }),
    map: { ...s.map, changes: { ...s.map.changes, hexes: Object.fromEntries(Object.entries(s.map.changes.hexes).map(([k, v]) => [mk(k), v])) } } };
  const a = createStore(s, data, { rngFrom: x => createRng({ state: x }) }), b = createStore(t, data, { rngFrom: x => createRng({ state: x }) });
  const asBlue = c => JSON.parse(JSON.stringify(c, (k, v) => (isHex(v) ? mir(v) : k === 'side' ? sw(v) : k === 'building' ? v.replace(/blue|red/, sw) : k === 'facing' ? (v + 3) % 6 : v)));
  const ga = aiTurn(a.getState, s.match.side, data), gb = aiTurn(b.getState, t.match.side, data);
  for (let x = ga.next(), y = gb.next(), i = 0; !x.done || !y.done; x = ga.next(), y = gb.next(), i++) {
    assert.deepEqual(asBlue(y.value), x.value, `command ${i}`);
    a.dispatch(x.value); b.dispatch(y.value);
  }
});

test('skirmish tier sites: the AI buys an engineer and builds its T1 within a few turns', () => {
  const data = gameData(), resources = { manpower: 600, munition: 30, fuel: 40 };
  const store = createStore(createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, units: [], skirmish: true,
    teams: { blue: { faction: 'american', resources }, red: { faction: 'german', resources } } }, data), data, { rngFrom: x => createRng({ state: x }) });
  store.dispatch({ type: 'StartMatch', side: null });
  while (store.getState().match.turn <= 6) for (const cmd of aiTurn(store.getState, store.getState().match.side, data)) assert.equal(store.dispatch(cmd).error, undefined, cmd.type);
  const st = store.getState().map.changes.structures;
  assert.ok(!st.blue_t1?.unbuilt && !st.red_t1?.unbuilt, 'both T1 built');
  assert.ok(st.blue_t3?.unbuilt && st.red_t3?.unbuilt, 'T3 not yet');
});

test('machine guns: set up facing an enemy before it is in range; one set up facing away packs up; a squad near its HQ reinforces', () => {
  const near = testMatch([{ team: 'blue', sbps: 'hmg_mg42_ger', pos: H(2, 5), facing: 3 }, { team: 'red', sbps: 'riflemen_us', pos: H(9, 5), facing: 3 },
    { team: 'blue', sbps: 'scout_us', pos: H(6, 2) }], { mode: 'annihilation' });   // the scout spots for the gun
  assert.ok(distance(H(2, 5), H(9, 5)) > maxRange(near.state.units.u1, near.data), 'out of range');
  assert.deepEqual(unitCommand(near.state, 'blue', near.data, 'u1'), { type: 'Turn', side: 'blue', unit: 'u1', facing: 0 });
  const set = tweak(near.state, 'u1', { facing: 3, fsm: { ...near.state.units.u1.fsm, stance: 'EMPLACED' } });
  assert.deepEqual(unitCommand(set, 'blue', near.data, 'u1'), { type: 'Pack', side: 'blue', unit: 'u1' });
  const hq = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 3) }], { mode: 'annihilation', structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['2,2'] }] });
  const hurt = tweak(hq.state, 'u1', { members: hq.state.units.u1.members.map((m, i) => (i ? m : { ...m, hp: 0 })) });
  assert.deepEqual(unitCommand(hurt, 'blue', hq.data, 'u1'), { type: 'Reinforce', side: 'blue', unit: 'u1' });
});

test('a squad next to a dropped MG 42 picks it up', () => {
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(4, 4) }, { team: 'red', sbps: 'hmg_mg42_ger', pos: H(5, 4) }], { mode: 'annihilation' });
  const s1 = checkDeaths(tweak(s0, 'u2', { members: s0.units.u2.members.map(m => ({ ...m, hp: 0 })) }), 'u2', data).state;
  assert.deepEqual(unitCommand(s1, 'blue', data, 'u1'), { type: 'Recrew', side: 'blue', unit: 'u1', target: 'u2' });
});

test('a squad walks to a crewless gun it sees close by and captures it', () => {
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 4) }, { team: 'red', sbps: 'at_gun_75mm_ger', pos: H(5, 4) }], { mode: 'annihilation' });
  const s1 = checkDeaths(tweak(s0, 'u2', { members: s0.units.u2.members.map(m => (m.ebps.startsWith('crew_') ? { ...m, hp: 0 } : m)) }), 'u2', data).state;
  const move = unitCommand(s1, 'blue', data, 'u1');
  assert.equal(move.type, 'Move');
  assert.ok(distance(move.to, H(5, 4)) <= 1, 'next to the gun');
  const s2 = apply(s1, move, data, createRng(1)).state;
  assert.deepEqual(unitCommand(s2, 'blue', data, 'u1'), { type: 'Recrew', side: 'blue', unit: 'u1', target: 'u2' });
});

test('towing: a heavy gun packs only for a tow; the half-track fetches it, it boards, and it is unloaded near an enemy', () => {
  const gunOnly = testMatch([{ team: 'blue', sbps: 'at_gun_3in_m5_us', pos: H(2, 4), stance: 'EMPLACED' }]);
  assert.equal(unitCommand(gunOnly.state, 'blue', gunOnly.data, 'u1')?.type ?? null, null, 'no vehicle: it stays set up');
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'at_gun_3in_m5_us', pos: H(2, 4), stance: 'EMPLACED' }, { team: 'blue', sbps: 'halftrack_us', pos: H(6, 4) }]);
  assert.deepEqual(unitCommand(s0, 'blue', data, 'u1'), { type: 'Pack', side: 'blue', unit: 'u1' });
  const s1 = tweak(s0, 'u1', { fsm: { ...s0.units.u1.fsm, stance: 'MOBILE' } });
  const fetch = unitCommand(s1, 'blue', data, 'u2');
  assert.equal(fetch.type, 'Move');
  assert.ok(distance(fetch.to, H(2, 4)) <= 1, 'drives up to the gun');
  const s2 = apply(s1, fetch, data, createRng(1)).state;
  assert.deepEqual(unitCommand(s2, 'blue', data, 'u1'), { type: 'Board', side: 'blue', unit: 'u1', vehicle: 'u2' });
  const s3 = apply(s2, { type: 'Board', side: 'blue', unit: 'u1', vehicle: 'u2' }, data, createRng(1)).state;
  const near = { ...s3, units: { ...s3.units, ...testMatch([{ team: 'red', sbps: 'riflemen_us', pos: { c: fetch.to.c + 4, r: fetch.to.r }, id: 'r1' }]).state.units } };
  assert.deepEqual(unitCommand(near, 'blue', data, 'u2'), { type: 'Unload', side: 'blue', unit: 'u2' });
});

test('AI repair: an engineer next to a badly damaged own vehicle repairs it (a critical first); a light scratch is left', () => {
  const H = (c, r) => ({ c, r });
  const { state, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(3, 3) }, { team: 'blue', sbps: 'sherman_us', pos: H(4, 3) },
    { team: 'blue', sbps: 'sherman_us', pos: H(3, 4) }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }]);
  const at = (s, id, share) => tweak(s, id, { members: s.units[id].members.map(m => ({ ...m, hp: Math.round(m.hp * share) })) });
  const hurt = at(at(state, 'u2', 0.5), 'u3', 0.6);
  assert.deepEqual(unitCommand(hurt, 'blue', data, 'u1'), { type: 'Repair', side: 'blue', unit: 'u1', target: 'u2' }, 'the worse one');
  assert.equal(unitCommand(tweak(hurt, 'u3', { criticals: ['engine_damaged'] }), 'blue', data, 'u1').target, 'u3', 'a critical first');
  assert.notEqual(unitCommand(at(state, 'u2', 0.95), 'blue', data, 'u1')?.type, 'Repair');
});

test('AI field work (2026-12-11): repairers walk to a damaged vehicle, mend structures, sweepers clear found mines', async () => {
  const { placeFortification } = await import('../../../src/logic/terrain/index.js');
  const river = { terrain: { '5,7': { ground: 'deep_water' } }, structures: [{ id: 'br', kind: 'bridge', hexes: ['5,7'] }] };
  const { state, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(1, 4) }, { team: 'blue', sbps: 'sherman_us', pos: H(6, 4) },
    { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }], river);
  const hurt = tweak(state, 'u2', { members: state.units.u2.members.map(m => ({ ...m, hp: Math.round(m.hp * 0.5) })) });
  const walk = unitCommand(hurt, 'blue', data, 'u1');
  assert.equal(walk.type, 'Move');
  assert.ok(distance(walk.to, H(6, 4)) < distance(H(1, 4), H(6, 4)), 'toward the vehicle');
  const near = tweak(state, 'u1', { pos: H(4, 6) });
  const cracked = { ...near, map: { ...near.map, changes: { ...near.map.changes, structures: { br: { hp: 500 } } } } };
  assert.deepEqual(unitCommand(cracked, 'blue', data, 'u1'), { type: 'RepairStructure', side: 'blue', unit: 'u1', structure: 'br' });
  const mined = placeFortification(near, data, H(4, 5), 'mine', 'red').state;
  assert.deepEqual(unitCommand(mined, 'blue', data, 'u1'), { type: 'Sweep', side: 'blue', unit: 'u1', hex: H(4, 5) });
});

test('AI bridges (2026-12-11): builders rebuild a fallen bridge near them; a weakened bridge with an enemy on it is blown', async () => {
  const { damageStructure } = await import('../../../src/logic/terrain/index.js');
  const river = { terrain: Object.fromEntries(Array.from({ length: 10 }, (_, r) => [`5,${r}`, { ground: 'deep_water' }])), structures: [{ id: 'br', kind: 'bridge', hexes: ['5,4'] }] };
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(4, 4) }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }], river);
  const rich = { ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, resources: { manpower: 600, munition: 100, fuel: 20 } } } };
  const down = damageStructure(rich, data, 'br', { amount: 99999, weapon: data.units.weapon['81mm_mortar_us'] }).state;
  assert.deepEqual(unitCommand(down, 'blue', data, 'u1'), { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'br' });
  const { state: s1 } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(1, 4), stance: 'EMPLACED' }, { team: 'red', sbps: 'grenadier_ger', pos: H(5, 4) }], river);
  const weak = { ...s1, map: { ...s1.map, changes: { ...s1.map.changes, structures: { br: { hp: 300 } } } } };
  assert.deepEqual(unitCommand(weak, 'blue', data, 'u1'), { type: 'AttackFeature', side: 'blue', unit: 'u1', target: { hex: H(5, 4) } });
});

test('AI fortifies an own point while no enemy is seen (mine toward the enemy first); mortars fire blind at unseen enemy points', () => {
  const pts = { points: [{ id: 'mine', kind: 'munition', hex: '3,4', radius: 1 }, { id: 'theirs', kind: 'munition', hex: '9,5', radius: 0 }] };
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(2, 4) }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }], pts);
  const own = s => ({ ...s, points: s.points.map(p => ({ ...p, owner: p.id === 'mine' ? 'blue' : 'red' })) });
  const rich = own({ ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, resources: { manpower: 600, munition: 100, fuel: 20 } } } });
  const c = unitCommand(rich, 'blue', data, 'u1');
  assert.deepEqual([c.type, c.kind], ['Fortify', 'mine']);
  assert.ok(distance(c.hex, H(11, 9)) < distance(H(3, 4), H(11, 9)), 'on the enemy side of the point');
  const poor = own(s0);
  assert.deepEqual([unitCommand(poor, 'blue', data, 'u1').type, unitCommand(poor, 'blue', data, 'u1').kind], ['Fortify', 'sandbag_row'], 'no munitions to spare: sandbags');
  const { state: m0 } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(1, 5), stance: 'EMPLACED' }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }], pts);
  assert.deepEqual(unitCommand(own(m0), 'blue', data, 'u1'), { type: 'AttackHex', side: 'blue', unit: 'u1', hex: H(9, 5) });
});

test('delayed barrages (2026-12-18): the AI discounts a target that can walk away before the shells land', () => {
  const { state, data: d0 } = testMatch([{ team: 'blue', sbps: 'priest_us', pos: H(1, 4), facing: 0 }, { team: 'red', sbps: 'riflemen_us', pos: H(5, 1) },
    { team: 'red', sbps: 'at_gun_75mm_ger', pos: H(5, 7), stance: 'EMPLACED' }], { cols: 14, rows: 10 });
  const withFactor = f => ({ ...d0, balance: { ...d0.balance, ai: { ...d0.balance.ai, attack: { ...d0.balance.ai.attack, delayed_factor: f } } } });
  assert.equal(d0.balance.ai.attack.delayed_factor, 0.5);
  assert.deepEqual(unitCommand(state, 'blue', withFactor(1), 'u1')?.hex, H(5, 1), 'undiscounted: the Riflemen are worth more');
  assert.deepEqual(unitCommand(state, 'blue', d0, 'u1')?.hex, H(5, 7), 'discounted: the set-up gun will still be there');
});

// Refits (docs/ai-upgrades-plan.md): fixed power rows, so the tests check the rule, not the generated numbers
const row = (inf, arm = inf) => ({ fire: { infantry: inf, armour: arm }, life: { infantry: inf, armour: arm } });   // power √(fire × life) = the number given
const withPower = (data, upgradePower = {}, power = {}, refit = {}) => ({ ...data, upgradePower: { ...data.upgradePower, ...upgradePower },
  power: { ...data.power, ...power }, balance: { ...data.balance, ai: { ...data.balance.ai, refit: { ...data.balance.ai.refit, ...refit } } } });
const refitsOf = (state, data, side = 'blue') => {
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), out = [];
  for (const cmd of aiTurn(store.getState, side, data)) {
    if (['Upgrade', 'Convert'].includes(cmd.type)) out.push(cmd.upgrade ?? cmd.to);
    assert.equal(store.dispatch(cmd).error, undefined, `${cmd.type}`);
  }
  return out;
};
const munitions = (state, n) => ({ ...state, teams: { ...state.teams, blue: { ...state.teams.blue, resources: { ...state.teams.blue.resources, munition: n } } } });

test('refits: a quiet Sherman takes the .50 cal; with an enemy close by it keeps its shot; the munition reserve holds', () => {
  const sherman = { sherman_us: { base: row(100), upgrades: { hmg_sherman_us: row(130) } } };
  const far = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(1, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(28, 5) }], { cols: 30, mode: 'annihilation' });
  const data = withPower(far.data, sherman);
  assert.deepEqual(refitsOf(munitions(far.state, 100), data), ['hmg_sherman_us']);
  assert.deepEqual(refitsOf(munitions(far.state, 90), data), [], '90 − 50 leaves less than the reserve of 50');
  const near = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(6, 5), facing: 3 }], { mode: 'annihilation' });
  assert.deepEqual(refitsOf(munitions(near.state, 300), withPower(near.data, sherman)), [], 'an enemy within quiet_range: no refit');
  assert.deepEqual(refitsOf(munitions(far.state, 300), withPower(far.data, { sherman_us: { base: row(100), upgrades: { hmg_sherman_us: row(105) } } })), [],
    'less than min_gain (10 %) more power: not worth it');
});

test('refits: bazookas only against armour; the best gain per cost first; one refit a unit a turn', () => {
  const para = { paratrooper_us: { base: row(100, 30), upgrades: { bazooka_paratrooper_us: row(80, 100), m1919a6_paratrooper_us: row(140, 30) } } };
  const m = testMatch([{ team: 'blue', sbps: 'paratrooper_us', pos: H(1, 5) }, { team: 'blue', sbps: 'scout_us', pos: H(8, 5) },
    { team: 'red', sbps: 'grenadier_ger', pos: H(11, 5), facing: 3 }], { cols: 14, mode: 'annihilation' });
  const tank = testMatch([{ team: 'blue', sbps: 'paratrooper_us', pos: H(1, 5) }, { team: 'blue', sbps: 'scout_us', pos: H(8, 5) },
    { team: 'red', sbps: 'panzer_iv_ger', pos: H(11, 5), facing: 3 }], { cols: 14, mode: 'annihilation' });
  const quiet = { quiet_range: 6 };   // the scout sees the enemy; the paratroopers stand back
  assert.deepEqual(refitsOf(munitions(m.state, 500), withPower(m.data, para, {}, quiet)), ['m1919a6_paratrooper_us'], 'against infantry: the machine gun, not the bazookas');
  assert.deepEqual(refitsOf(munitions(tank.state, 500), withPower(tank.data, para, {}, quiet)), ['bazooka_paratrooper_us'], 'against a tank: the bazookas, once');
});

test('refits: a conversion when it adds enough power; a free swap does not flip back; never into an unarmed unit', () => {
  const swap = testMatch([{ team: 'blue', sbps: 'stug_iii_d_ak', pos: H(1, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(28, 5) }], { cols: 30, mode: 'annihilation' });
  const blueAk = s => ({ ...s, teams: { ...s.teams, blue: { ...s.teams.blue, faction: 'afrika_korps' } } });
  assert.deepEqual(refitsOf(blueAk(swap.state), withPower(swap.data, {}, { stug_iii_d_ak: row(100), stug_iii_ak: row(120) })), ['stug_iii_ak']);
  assert.deepEqual(refitsOf(blueAk(swap.state), withPower(swap.data, {}, { stug_iii_d_ak: row(100), stug_iii_ak: row(105) })), [], 'a 5 % gain: it keeps its gun');
  const back = tweak(blueAk(swap.state), 'u1', { sbps: 'stug_iii_ak' });
  assert.deepEqual(refitsOf(back, withPower(swap.data, {}, { stug_iii_d_ak: row(100), stug_iii_ak: row(105) })), [], 'nor back again');
  const ht = testMatch([{ team: 'blue', sbps: 'halftrack_us', pos: H(1, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(28, 5) }], { cols: 30, mode: 'annihilation' });
  const only = withPower(ht.data, {}, { halftrack_us: row(100), halftrack_quad_us: undefined, halftrack_75mm_us: undefined, halftrack_assault_us: undefined });
  assert.deepEqual(refitsOf(munitions(ht.state, 500), only), [], 'the medical half-track has no power: never');
});
