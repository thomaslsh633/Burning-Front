import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTION, freshBudget, refreshUnit, budgetCheck, spend, actionTurnEnd, armCounter, counterCheck, spendCounter, startReload, reloadCheck, nextSide, openTurn, closeTurn } from '../../../src/logic/turn/index.js';
import { permits } from '../../../src/logic/fsm/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';

const H = (c, r) => ({ c, r });

test('a fresh turn: move points and one action (the counter is armed in the enemy turn); shocked crews get no action', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(2, 2) }]);
  assert.deepEqual(freshBudget(state.units.u1, data), { move: 6, action: 1, counter: 0, moved: false, fired: false, shocked: false });
  assert.deepEqual(freshBudget({ ...state.units.u1, criticals: ['crew_shocked'] }, data), { move: 6, action: 0, counter: 0, moved: false, fired: false, shocked: true });
  assert.equal(state.units.u1.fsm.action, 'IDLE');
});

test('inactive units stay exhausted at their turn start', () => {
  const { state, data } = testMatch([{ team: 'red', sbps: 'at_gun_57mm_us', pos: H(2, 2) }]);
  const decrewed = tweak(state, 'u1', { fsm: { ...state.units.u1.fsm, life: 'DECREWED' } });
  assert.equal(refreshUnit(decrewed, 'u1', data).state, decrewed);
});

test('spend: move and action in either order; EXHAUSTED when both are gone', () => {
  const { state } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 2) }]);
  const a = spend(state, 'u1', { action: 1, fired: true });
  assert.equal(a.state.units.u1.fsm.action, 'IDLE');
  assert.equal(a.state.units.u1.budget.fired, true);
  const b = spend(a.state, 'u1', { move: 4 });
  assert.equal(b.state.units.u1.fsm.action, 'EXHAUSTED');
  assert.deepEqual(b.events.map(e => e.to), ['EXHAUSTED']);
  assertOwnsOnly('turn', state, b.state);
  assert.deepEqual(permits([ACTION], b.state.units.u1, 'Move'), { ok: false, axis: 'action', state: 'EXHAUSTED', reason: 'no_actions_left' });
});

test('spend: a unit that left ACTIVE during the command (crew killed on the way) keeps its empty budget', () => {
  const { state } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(2, 2) }]);
  const gone = tweak(state, 'u1', { fsm: { ...state.units.u1.fsm, life: 'DECREWED', action: 'EXHAUSTED' }, budget: { ...state.units.u1.budget, move: 0, action: 0, counter: 0 } });
  assert.equal(spend(gone, 'u1', { move: 2 }).state, gone, 'no negative move points (self-play 2026-12-18)');
});

test('budget check', () => {
  const { state } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 2) }]);
  const u = state.units.u1;
  assert.equal(budgetCheck(u, 'Move', 3), null);
  assert.equal(budgetCheck(u, 'Move', 5), 'no_move_left');
  assert.equal(budgetCheck({ ...u, budget: { ...u.budget, action: 0 } }, 'Attack'), 'no_action_left');
});

test('own turn end: what is left lapses (EXHAUSTED); an MG on overwatch keeps waiting', () => {
  const { state } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 2) }, { team: 'blue', sbps: 'hmg_30cal_us', pos: H(4, 4) }]);
  const watching = tweak(state, 'u2', { fsm: { ...state.units.u2.fsm, action: 'OVERWATCH' }, overwatch: { weapon: 'w', facing: 0, arc_deg: 95 } });
  const r = actionTurnEnd(watching, 'u1');
  assert.deepEqual([r.state.units.u1.fsm.action, r.state.units.u1.budget.move, r.state.units.u1.budget.action], ['EXHAUSTED', 0, 0]);
  assert.deepEqual(actionTurnEnd(watching, 'u2').state, watching);
  assertOwnsOnly('turn', watching, r.state);
});

test('counter fire: armed at the enemy turn start (moved / fired cleared), spent once, permitted while EXHAUSTED', () => {
  const { state, data } = testMatch([{ team: 'red', sbps: 'grenadier_ger', pos: H(2, 2) }]);
  const was = tweak(state, 'u1', { budget: { ...state.units.u1.budget, moved: true, fired: true } });
  const a = armCounter(was, 'u1', data);
  assert.deepEqual(a.state.units.u1.budget, { move: 0, action: 0, counter: 1, moved: false, fired: false });
  assert.equal(counterCheck(a.state.units.u1), null);
  const b = spendCounter(a.state, 'u1');
  assert.equal(counterCheck(b.state.units.u1), 'no_counter_left');
  assert.deepEqual(permits([ACTION], b.state.units.u1, 'Counter'), { ok: true });
  assertOwnsOnly('turn', was, b.state);
});

test('clock: the first side opens turn 1; the turn number grows when the first side moves again', () => {
  const { state } = testMatch([]);
  const fresh = { ...state, match: { ...state.match, side: null, turn: 0 } };
  assert.equal(nextSide(fresh), 'blue');
  const t1 = openTurn(fresh);
  assert.deepEqual([t1.state.match.side, t1.state.match.turn], ['blue', 1]);
  assert.deepEqual(t1.events, [{ type: 'TurnStarted', turn: 1, side: 'blue' }]);
  const t1red = openTurn(t1.state).state, t2 = openTurn(t1red).state;
  assert.deepEqual([t1red.match.side, t1red.match.turn, t2.match.side, t2.match.turn], ['red', 1, 'blue', 2]);
  assert.deepEqual(closeTurn(t2).events, [{ type: 'TurnEnded', turn: 2, side: 'blue' }]);
});

test('reload: N − 1 own turns for a weapon that fires every N turns; counted down by own turns without firing', () => {
  const { state, data: d0 } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(2, 2) }]);
  assert.equal(startReload(state, 'u1', d0).state, state, 'every turn: no reload');
  const w = d0.units.weapon['81mm_mortar_us'];
  const data = { ...d0, units: { ...d0.units, weapon: { ...d0.units.weapon, '81mm_mortar_us': { ...w, indirect: { ...w.indirect, usage_turns: 3 } } } } };
  const r = startReload(state, 'u1', data);
  assert.equal(reloadCheck(r.state.units.u1), 'reloading');
  const firedTurn = tweak(r.state, 'u1', { budget: { ...r.state.units.u1.budget, fired: true } });
  assert.equal(actionTurnEnd(firedTurn, 'u1').state.units.u1.timers.reload, 2, 'not in the turn it fired');
  const quiet = actionTurnEnd(r.state, 'u1').state;
  assert.equal(quiet.units.u1.timers.reload, 1);
  assertOwnsOnly('turn', state, quiet);
});
