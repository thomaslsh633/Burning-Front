import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiTurn, unitCommand, goalsOf, goalOf } from '../../../src/logic/ai/index.js';
import { createStore } from '../../../src/logic/store/index.js';
import { startMission } from '../../../src/logic/mission/index.js';
import { createMatch } from '../../../src/logic/state/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { distance } from '../../../src/logic/hex/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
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

test('a squad uses its anti-tank grenade on a vehicle its rifles cannot hurt, while it has the munitions', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'grenadier_ger', pos: H(3, 5) }, { team: 'red', sbps: 'stuart_us', pos: H(5, 5), facing: 3 }], { mode: 'annihilation' });
  const rich = { ...state, teams: { ...state.teams, blue: { ...state.teams.blue, resources: { ...state.teams.blue.resources, munition: 100 } } } };
  assert.deepEqual(unitCommand(rich, 'blue', data, 'u1'), { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'panzerfaust_grenadier_ger', target: 'u2' });
  assert.notEqual(unitCommand(state, 'blue', data, 'u1')?.type, 'UseSkill', '10 munitions: no panzerfaust');
});
