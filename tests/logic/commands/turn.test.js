import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply } from '../../../src/logic/commands/index.js';
import { UNIT_TURN_START, UNIT_TURN_END, SIDE_TURN_START } from '../../../src/logic/commands/phases.js';
import { MACHINES } from '../../../src/logic/commands/steps.js';
import { permits } from '../../../src/logic/fsm/index.js';
import * as combat from '../../../src/logic/combat/index.js';
import { checkDeaths } from '../../../src/logic/lifecycle/index.js';
import { AXES, checkUnit } from '../../../src/logic/state/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';

const H = (c, r) => ({ c, r });
const blue = (sbps, pos, x = {}) => ({ team: 'blue', sbps, pos, ...x });
const red = (sbps, pos, x = {}) => ({ team: 'red', sbps, pos, ...x });
const run = (state, data, cmd, seed = 1) => {
  const r = apply(state, cmd, data, createRng(seed));
  if (r.error) throw new Error(`${cmd.type}: ${r.error}`);
  for (const u of Object.values(r.state.units)) assert.deepEqual(checkUnit(u), [], `${cmd.type}: unit ${u.id}`);
  return r;
};
const endTurn = (state, data, seed) => run(state, data, { type: 'EndTurn', side: state.match.side }, seed);
const types = events => events.map(e => e.type);

test('phase order: hooks follow the axis order at turn start and its reverse at turn end; SPEC §2 side phases', () => {
  assert.deepEqual(UNIT_TURN_START.slice(0, AXES.length).map(h => h.axis), AXES);   // then non-axis hooks (cooldowns)
  assert.deepEqual(UNIT_TURN_END.slice(0, AXES.length).map(h => h.axis), [...AXES].reverse());
  assert.deepEqual(SIDE_TURN_START.map(p => p.phase), ['strikes', 'status', 'capture', 'mission', 'victory', 'income']);
});

test('StartMatch opens turn 1 for the first side: its units get a turn, the other side a counter', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(1, 1)), red('grenadier_ger', H(8, 8))]);
  const fresh = { ...s0, match: { ...s0.match, side: null, turn: 0 }, units: { ...s0.units, u1: { ...s0.units.u1, fsm: { ...s0.units.u1.fsm, action: 'EXHAUSTED' }, budget: { move: 0, action: 0, counter: 0, moved: false, fired: false } } } };
  const r = run(fresh, data, { type: 'StartMatch', side: null });
  assert.deepEqual([r.state.match.turn, r.state.match.side], [1, 'blue']);
  assert.equal(r.events[0].type, 'TurnStarted');
  assert.deepEqual([r.state.units.u1.fsm.action, r.state.units.u1.budget.action], ['IDLE', 1]);
  assert.equal(r.state.units.u2.budget.counter, 1);
  assert.equal(apply(r.state, { type: 'StartMatch', side: 'blue' }, data, createRng(1)).error, 'already_started');
});

test('EndTurn: the side\'s units are spent, the other side moves, the turn number follows the first side', () => {
  const { state, data } = testMatch([blue('riflemen_us', H(1, 1)), red('grenadier_ger', H(8, 8))]);
  const r = endTurn(state, data);
  assert.deepEqual(types(r.events).filter(t => t.startsWith('Turn')), ['TurnEnded', 'TurnStarted']);
  assert.deepEqual([r.state.match.side, r.state.match.turn], ['red', 1]);
  assert.deepEqual([r.state.units.u1.fsm.action, r.state.units.u1.budget.counter], ['EXHAUSTED', 1]);
  assert.equal(r.state.units.u2.fsm.action, 'IDLE');
  assert.equal(apply(r.state, { type: 'Move', side: 'blue', unit: 'u1', to: H(2, 1) }, data, createRng(1)).error, 'not_your_turn');
  const back = endTurn(r.state, data);
  assert.deepEqual([back.state.match.side, back.state.match.turn], ['blue', 2]);
});

test('counter fire: the attacked unit fires back once per enemy turn', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(2, 5)), blue('riflemen_us', H(2, 6)), red('grenadier_ger', H(5, 5), { facing: 3 })]);
  const state = endTurn(endTurn(s0, data).state, data).state;   // red's counter is armed in blue's turn
  const a = run(state, data, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u3' }, 4);
  if (!a.state.units.u3) return;   // destroyed outright: nothing to counter with
  assert.ok(types(a.events).includes('CounterFired'));
  const cf = a.events.findIndex(e => e.type === 'CounterFired');
  assert.deepEqual(a.events[cf], { type: 'CounterFired', unit: 'u3', target: 'u1' });
  assert.equal(a.events[cf + 1].unit, 'u3', 'the counter volley follows');
  assert.equal(a.state.units.u3.budget.counter, 0);
  assert.equal(a.state.units.u3.engaged, true, 'counter fire is attacking');
  const b = run(a.state, data, { type: 'Attack', side: 'blue', unit: 'u2', target: 'u3' }, 5);
  assert.ok(!types(b.events).includes('CounterFired'), 'one counter per enemy turn');
});

test('no counter fire against an attack from outside the weapon arc (flank: an MG team faces away; infantry fire all round)', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(2, 5)), red('hmg_mg42_ger', H(5, 5), { facing: 0, stance: 'EMPLACED' })]);
  const state = endTurn(endTurn(s0, data).state, data).state;
  const a = run(state, data, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, 4);
  assert.ok(!types(a.events).includes('CounterFired'));
});

test('no counter fire from retreating units or crews still setting up', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(2, 5)), red('grenadier_ger', H(5, 5), { facing: 3 }), blue('riflemen_us', H(2, 7)), red('hmg_mg42_ger', H(4, 7), { facing: 3 })]);
  let state = endTurn(endTurn(s0, data).state, data).state;
  state = tweak(state, 'u2', { fsm: { ...state.units.u2.fsm, morale: 'RETREATING' }, retreatTo: H(11, 9) });
  state = tweak(state, 'u4', { fsm: { ...state.units.u4.fsm, stance: 'SETTING_UP' }, timers: { ...state.units.u4.timers, stance: 1 } });
  for (const [att, tgt] of [['u1', 'u2'], ['u3', 'u4']]) {
    const r = run(state, data, { type: 'Attack', side: 'blue', unit: att, target: tgt }, 2);
    assert.ok(!types(r.events).includes('CounterFired'), tgt);
  }
});

test('MG overwatch: Hold, then the first enemy step into arc and sight draws one burst; the move cannot be undone', () => {
  const { state, data } = testMatch([blue('hmg_30cal_us', H(1, 5), { stance: 'EMPLACED', facing: 0 }), red('grenadier_ger', H(7, 3))]);
  const held = run(state, data, { type: 'Hold', side: 'blue', unit: 'u1' });
  assert.equal(held.state.units.u1.fsm.action, 'OVERWATCH');
  const redTurn = endTurn(held.state, data);
  assert.equal(redTurn.state.units.u1.fsm.action, 'OVERWATCH', 'still watching in the enemy turn');
  const mv = run(redTurn.state, data, { type: 'Move', side: 'red', unit: 'u2', to: H(5, 5) }, 3);
  const at = types(mv.events);
  assert.ok(at.includes('OverwatchFired'));
  assert.ok(at.indexOf('Fired') < at.indexOf('OverwatchFired'));
  assert.equal(mv.state.units.u1.fsm.action, 'EXHAUSTED');
  assert.equal(mv.undoable, false);
  assert.ok(!at.includes('CounterFired'), 'overwatch fire draws no counter fire');
  assert.equal(at.filter(t => t === 'OverwatchFired').length, 1);
  const own = endTurn(mv.state, data);
  assert.deepEqual([own.state.units.u1.fsm.action, own.state.units.u1.overwatch], ['IDLE', null], 'overwatch ends at the own turn start');
});

test('a move with no reaction stays undoable', () => {
  const { state, data } = testMatch([blue('riflemen_us', H(1, 1))]);
  assert.equal(run(state, data, { type: 'Move', side: 'blue', unit: 'u1', to: H(2, 1) }).undoable, true);
});

test('a mover that spots a new enemy stops on that hex and keeps the rest of its move; no undo (playtest 2026-12-11)', () => {
  const { state, data } = testMatch([blue('riflemen_us', H(1, 5)), red('grenadier_ger', H(10, 5))]);
  const r = run(state, data, { type: 'Move', side: 'blue', unit: 'u1', to: H(5, 5) });
  assert.deepEqual([r.state.units.u1.pos, r.state.units.u1.budget.move, r.undoable], [H(4, 5), 1, false], 'sight 6: it sees the grenadiers from 4,5');
  assert.deepEqual(types(r.events), ['Moved', 'Moved', 'Moved', 'MoveInterrupted']);
  const again = run(r.state, data, { type: 'Move', side: 'blue', unit: 'u1', to: H(5, 5) });
  assert.deepEqual([again.state.units.u1.pos, again.undoable], [H(5, 5), true], 'an enemy already seen does not stop it');
});

test('an overwatch burst that pins the mover stops it on that hex', () => {
  const { state, data } = testMatch([blue('hmg_30cal_us', H(1, 5), { stance: 'EMPLACED', facing: 0 }), red('grenadier_ger', H(7, 5))]);
  let s = endTurn(run(state, data, { type: 'Hold', side: 'blue', unit: 'u1' }).state, data).state;
  s = tweak(s, 'u2', { suppression: 79, fsm: { ...s.units.u2.fsm, morale: 'SUPPRESSED' }, budget: { ...s.units.u2.budget, move: 4 } });
  const r = run(s, data, { type: 'Move', side: 'red', unit: 'u2', to: H(4, 5) }, 1);
  const u = r.state.units.u2;
  assert.deepEqual([u.fsm.morale, u.pos], ['PINNED', H(6, 5)], 'the first hex inside range');
  assert.deepEqual(types(r.events).filter(t => /Move|Overwatch/.test(t)), ['Moved', 'OverwatchFired', 'MoveInterrupted']);
  assert.equal(u.budget.move, 3, 'only the step taken is paid');
});

test('pinned units do not counter fire; suppressed units do', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(2, 5)), red('grenadier_ger', H(5, 5), { facing: 3 })]);
  const state = endTurn(endTurn(s0, data).state, data).state;
  const pinned = tweak(state, 'u2', { suppression: 85, fsm: { ...state.units.u2.fsm, morale: 'PINNED' } });
  assert.ok(!types(run(pinned, data, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, 4).events).includes('CounterFired'));
  const supp = { ...state.units.u2, fsm: { ...state.units.u2.fsm, morale: 'SUPPRESSED' } };
  assert.deepEqual(permits(MACHINES, supp, 'Counter'), { ok: true });
  assert.equal(permits(MACHINES, pinned.units.u2, 'Counter').reason, 'pinned');
});

test('a retreating unit that reaches its rally point at its turn start may still act (its move is spent)', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(1, 1)), red('grenadier_ger', H(10, 6))]);
  const state = tweak(s0, 'u2', { fsm: { ...s0.units.u2.fsm, morale: 'RETREATING' }, retreatTo: H(11, 9) });
  const u = endTurn(state, data).state.units.u2;
  assert.deepEqual([u.fsm.morale, u.fsm.action, u.budget.action, u.budget.move], ['NORMAL', 'IDLE', 1, 0]);
});

test('retreating units walk on by themselves at their turn start and spend that turn', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(1, 1)), red('grenadier_ger', H(2, 2))]);
  const state = tweak(s0, 'u2', { fsm: { ...s0.units.u2.fsm, morale: 'RETREATING' }, retreatTo: H(11, 9) });
  const r = endTurn(state, data);
  const u = r.state.units.u2;
  assert.ok(types(r.events).includes('Moved'));
  assert.ok(Math.abs(u.pos.c - 11) + Math.abs(u.pos.r - 9) < 18);
  assert.equal(u.fsm.action, 'EXHAUSTED');
});

test('setup finishes at the own turn start; a packed MG stays packed at its turn end (playtest 2026-12-11)', () => {
  const { state, data } = testMatch([blue('hmg_30cal_us', H(3, 3))]);
  assert.equal(endTurn(state, data).state.units.u1.fsm.stance, 'MOBILE', 'no auto-emplace');
  const t1 = endTurn(run(state, data, { type: 'Emplace', side: 'blue', unit: 'u1' }).state, data);
  assert.equal(t1.state.units.u1.fsm.stance, 'SETTING_UP');
  const t2 = endTurn(t1.state, data);
  assert.equal(t2.state.units.u1.fsm.stance, 'EMPLACED');
});

test('engaged and the turret: an attack keeps the unit engaged through its turn end; a quiet turn clears it and the turret swings back', () => {
  const { state, data } = testMatch([blue('sherman_us', H(2, 5), { facing: 0 }), red('grenadier_ger', H(5, 5))]);
  const aimed = tweak(state, 'u1', { turretFacing: 1 });
  const a = run(aimed, data, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, 2);
  const t1 = endTurn(a.state, data);
  assert.deepEqual([t1.state.units.u1.engaged, t1.state.units.u1.turretFacing], [true, 1]);
  const t2 = endTurn(endTurn(t1.state, data).state, data);
  assert.deepEqual([t2.state.units.u1.engaged, t2.state.units.u1.turretFacing], [false, 0]);
  assert.ok(types(t2.events).includes('TurretTurned'));
});

test('a crew shock costs the next turn\'s action, then clears', () => {
  const { state: s0, data } = testMatch([blue('sherman_us', H(2, 5)), red('grenadier_ger', H(9, 9))]);
  const state = tweak(s0, 'u1', { criticals: ['crew_shocked'] });
  const own = endTurn(endTurn(state, data).state, data);
  assert.equal(own.state.units.u1.budget.action, 0);
  const next = endTurn(endTurn(own.state, data).state, data);
  assert.deepEqual([next.state.units.u1.criticals, next.state.units.u1.budget.action], [[], 1]);
});

test('Recrew: two men of a five-man squad take over an enemy gun; it is ours, packed, green; the squad keeps three and is spent', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(3, 4)), red('at_gun_75mm_ger', H(4, 4), { stance: 'EMPLACED' })]);
  let state = tweak(s0, 'u2', { members: s0.units.u2.members.map(m => (m.ebps.startsWith('crew_') ? { ...m, hp: 0 } : m)), xp: 300, rank: 1 });
  state = tweak(state, 'u1', { members: state.units.u1.members.map((m, i) => (i === 0 ? { ...m, hp: 0 } : m)) });
  state = { ...state, units: { ...state.units, u2: { ...state.units.u2, team: null, fsm: { ...state.units.u2.fsm, life: 'DECREWED', action: 'EXHAUSTED' }, budget: { move: 0, action: 0, counter: 0 } } } };
  const r = run(state, data, { type: 'Recrew', side: 'blue', unit: 'u1', target: 'u2' });
  const gun = r.state.units.u2, squad = r.state.units.u1;
  assert.deepEqual([squad.members.filter(m => m.hp > 0).length, squad.budget.action], [3, 0]);
  assert.deepEqual([gun.team, gun.fsm.life, gun.fsm.stance, gun.xp, gun.rank, gun.fsm.action], ['blue', 'ACTIVE', 'MOBILE', 0, 0, 'EXHAUSTED']);
  assert.equal(gun.members.filter(m => m.hp > 0).length, 3, 'gun + two crew');
  const next = endTurn(endTurn(r.state, data).state, data);
  assert.equal(next.state.units.u2.fsm.action, 'IDLE', 'it acts from the next own turn');
});

test('Recrew a dropped MG 42: one rifleman takes it, packed; it fires for its new side; a Vickers taken by Germans is its recrew blueprint', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(3, 4)), red('hmg_mg42_ger', H(4, 4))]);
  const state = checkDeaths(tweak(s0, 'u2', { members: s0.units.u2.members.map(m => ({ ...m, hp: 0 })) }), 'u2', data).state;
  const r = run(state, data, { type: 'Recrew', side: 'blue', unit: 'u1', target: 'u2' });
  const team = r.state.units.u2;
  assert.deepEqual([team.team, team.sbps, team.fsm.life, team.fsm.stance, team.members.map(m => m.ebps)], ['blue', 'hmg_mg42_ger', 'ACTIVE', 'MOBILE', ['crew_hmg_ger']]);
  assert.ok(team.members[0].hp > 0);
  assert.deepEqual(combat.firingWeapons(team, data).map(w => w.id), ['mg42_hmg_ger']);
  const { state: v0 } = testMatch([blue('grenadier_ger', H(3, 4)), red('hmg_vickers_uk', H(4, 4))]);
  const german = { ...v0, teams: { ...v0.teams, blue: { ...v0.teams.blue, faction: 'german' } } };
  const v = checkDeaths(tweak(german, 'u2', { members: german.units.u2.members.map(m => ({ ...m, hp: 0 })) }), 'u2', data).state;
  assert.equal(run(v, data, { type: 'Recrew', side: 'blue', unit: 'u1', target: 'u2' }).state.units.u2.sbps, 'hmg_vickers_recrew_uk');
});

test('Recrew as the capturer\'s variant goes through the route: the British take a US pack howitzer as their own', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(3, 4)), red('pack_howitzer_75mm_us', H(4, 4))]);
  const brit = { ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, faction: 'british' } } };
  const state = checkDeaths(tweak(brit, 'u2', { members: brit.units.u2.members.map(m => (m.ebps.startsWith('crew_') ? { ...m, hp: 0 } : m)) }), 'u2', data).state;
  const gun = run(state, data, { type: 'Recrew', side: 'blue', unit: 'u1', target: 'u2' }).state.units.u2;
  assert.deepEqual([gun.sbps, gun.members[0].ebps], ['pack_howitzer_75mm_africa_uk', 'tw_pack_howitzer_75mm_africa_uk']);
});

test('Abandon: the crew steps beside its gun as its own unit; the gun is left decrewed; the crew can take it back', () => {
  const { state, data } = testMatch([blue('at_gun_57mm_us', H(4, 4)), red('grenadier_ger', H(10, 9))]);
  const r = run(state, data, { type: 'Abandon', side: 'blue', unit: 'u1' });
  const gun = r.state.units.u1, crew = r.state.units.u3;
  assert.deepEqual([gun.fsm.life, gun.team, gun.members.length], ['DECREWED', null, 1]);
  assert.deepEqual([crew.team, crew.sbps, crew.members.length, crew.fsm.action], ['blue', 'at_gun_57mm_us', 5, 'EXHAUSTED']);
  assert.equal(types(r.events)[0], 'UnitCreated');
  const own = endTurn(endTurn(r.state, data).state, data).state;
  const back = run(own, data, { type: 'Recrew', side: 'blue', unit: 'u3', target: 'u1' });
  assert.deepEqual([back.state.units.u1.team, back.state.units.u1.fsm.life, back.state.units.u3], ['blue', 'ACTIVE', undefined]);
});

test('ClearWreck: an engineer clears a vehicle wreck in two turns of work', () => {
  const { state: s0, data: d0 } = testMatch([blue('riflemen_us', H(3, 4)), red('grenadier_ger', H(10, 9))]);
  const data = { ...d0, units: { ...d0.units, sbps: { ...d0.units.sbps, riflemen_us: { ...d0.units.sbps.riflemen_us, role: 'engineer' } } } };
  const state = { ...s0, map: { ...s0.map, changes: { ...s0.map.changes, hexes: { '4,4': { wreck: { kind: 'vehicle', hp: 400 } } } } } };
  const one = run(state, data, { type: 'ClearWreck', side: 'blue', unit: 'u1', hex: H(4, 4) });
  assert.equal(one.state.units.u1.budget.action, 0);
  assert.equal(apply(one.state, { type: 'ClearWreck', side: 'blue', unit: 'u1', hex: H(4, 4) }, data, createRng(1)).error, 'no_action_left');
  const own = endTurn(endTurn(one.state, data).state, data).state;
  const two = run(own, data, { type: 'ClearWreck', side: 'blue', unit: 'u1', hex: H(4, 4) });
  assert.ok(types(two.events).includes('WreckCleared'));
  assert.deepEqual([...one.events, ...two.events].filter(e => e.type.startsWith('Wreck')).map(e => e.by), ['u1', 'u1'], 'the worker (the map shows him working)');
  assert.equal(two.state.map.changes.hexes['4,4'].wreck, undefined);
});

test('a crewless gun is a target for every side, its old owner too; destroyed, it leaves a wreck and gives no XP', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(2, 4)), blue('at_gun_57mm_us', H(4, 4))]);
  let state = tweak(s0, 'u2', { members: s0.units.u2.members.map(m => (m.ebps.startsWith('crew_') ? { ...m, hp: 0 } : { ...m, hp: 5 })),
    team: null, fsm: { ...s0.units.u2.fsm, life: 'DECREWED', action: 'EXHAUSTED' }, budget: { move: 0, action: 0, counter: 0 } });
  let r;
  for (let seed = 1; seed < 20 && state.units.u2; seed++) {
    r = run(state, data, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, seed);
    assert.ok(!types(r.events).includes('CounterFired'));
    state = endTurn(endTurn(r.state, data).state, data).state;
  }
  assert.equal(state.units.u2, undefined);
  assert.equal(state.map.changes.hexes['4,4'].wreck.kind, 'emplacement');
  assert.equal(state.units.u1.xp, 0);
});

test('reload: a weapon firing every 2 turns skips the next own turn and cannot counter fire meanwhile', () => {
  const { state: s0, data: d0 } = testMatch([blue('mortar_81mm_us', H(1, 5), { stance: 'EMPLACED' }), red('grenadier_ger', H(5, 5), { facing: 3 })]);
  const w = d0.units.weapon['81mm_mortar_us'];
  const data = { ...d0, units: { ...d0.units, weapon: { ...d0.units.weapon, '81mm_mortar_us': { ...w, indirect: { ...w.indirect, usage_turns: 2 } } } } };
  const fired = run(s0, data, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, 1);
  assert.equal(fired.state.units.u1.timers.reload, 1);
  const redTurn = endTurn(fired.state, data);
  if (redTurn.state.units.u2) {
    const shot = tweak(redTurn.state, 'u2', { pos: H(4, 5) });
    const a = run(shot, data, { type: 'Attack', side: 'red', unit: 'u2', target: 'u1' }, 2);
    assert.ok(!types(a.events).includes('CounterFired'), 'reloading: no counter fire');
  }
  const own = endTurn(redTurn.state, data).state;
  assert.equal(apply(own, { type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }, data, createRng(1)).error ?? 'none', own.units.u2 ? 'reloading' : 'no_such_target');
  const next = endTurn(endTurn(own, data).state, data).state;
  assert.equal(next.units.u1.timers.reload, 0, 'ready again two own turns after firing');
});

test('Produce: paid, placed beside the building, acts in the same turn', () => {
  const map = { production: [{ id: 'bx', type: 't1', team: 'blue', hexes: ['2,2'] }] };
  const { state, data } = testMatch([], map);
  const r = run(state, data, { type: 'Produce', side: 'blue', building: 'bx', sbps: 'riflemen_us', hex: H(3, 2) });
  const id = r.events[0].unit, u = r.state.units[id];
  assert.deepEqual([u.team, u.pos, u.fsm.action], ['blue', H(3, 2), 'IDLE']);
  assert.ok(u.budget.move > 0 && u.budget.action === 1, 'a fresh budget at once');
  assert.equal(r.state.teams.blue.resources.manpower, 600 - 270);
  const moved = run(r.state, data, { type: 'Move', side: 'blue', unit: id, to: H(4, 2) });
  assert.deepEqual(moved.state.units[id].pos, H(4, 2), 'it moves in the turn it was produced');
});

test('Produce: a new unit faces the enemy, the same on both sides of a mirrored map', () => {
  const map = { production: [{ id: 'bx', type: 't1', team: 'blue', hexes: ['2,2'] }, { id: 'rx', type: 't1', team: 'red', hexes: ['9,7'] }] };
  const { state, data } = testMatch([], map);   // rallies 0,0 and 11,9: the 12 × 10 map turned 180° swaps them
  const b = run(state, data, { type: 'Produce', side: 'blue', building: 'bx', sbps: 'riflemen_us', hex: H(3, 2) });
  const redTurn = endTurn(b.state, data).state;
  const r = run(redTurn, data, { type: 'Produce', side: 'red', building: 'rx', sbps: 'grenadier_ger', hex: H(8, 7) });
  const fb = b.state.units[b.events[0].unit].facing, fr = r.state.units[r.events[0].unit].facing;
  assert.ok([0, 1].includes(fb), `blue faces east / south-east, not ${fb}`);
  assert.equal(fr, (fb + 3) % 6, 'red faces the opposite way');
});

test('turn start: capture tick, then income for the side to move', () => {
  const map = { points: [{ id: 'f', kind: 'fuel', hex: '5,5', radius: 1 }] };
  const { state, data } = testMatch([blue('riflemen_us', H(5, 5)), blue('riflemen_us', H(5, 4)), red('grenadier_ger', H(10, 9))], map);
  const own = endTurn(endTurn(state, data).state, data);
  const at = types(own.events);
  assert.ok(at.indexOf('PointNeutralised') < 0 && at.indexOf('PointCaptured') < at.indexOf('IncomeReceived'));
  assert.equal(own.state.points[0].owner, 'blue');
  const fuelIncome = own.events.find(e => e.type === 'IncomeReceived' && e.team === 'blue').gross.fuel;
  assert.equal(fuelIncome, 5 + 12, 'the point pays in the same turn start it is taken');
});

test('Convert: paid in the field, same id and hex, HP share and veterancy kept; research-locked ones refused', () => {
  const { state: s0, data: d0 } = testMatch([blue('hmg_30cal_us', H(3, 3), { facing: 2 }), blue('riflemen_us', H(5, 5)), red('grenadier_ger', H(10, 9))]);
  const data = { ...d0, rules: { ...d0.rules, conversions: { conversions: [{ from: 'hmg_30cal_us', to: 'mortar_81mm_us', cost: { munition: 5 } }] } } };
  const hurt = tweak(s0, 'u1', { xp: 120, members: s0.units.u1.members.map((m, i) => (i === 0 ? { ...m, hp: 0 } : i === 1 ? { ...m, hp: Math.round(m.hp / 2) } : m)) });
  const r = run(hurt, data, { type: 'Convert', side: 'blue', unit: 'u1', to: 'mortar_81mm_us' });
  const u = r.state.units.u1, crewHp = data.units.ebps.crew_mortar_us.hp;
  assert.deepEqual([u.sbps, u.pos, u.facing, u.xp, u.budget.action], ['mortar_81mm_us', H(3, 3), 2, 120, 0]);
  assert.deepEqual(u.members.map(m => m.ebps), Array(4).fill('crew_mortar_us'));
  assert.equal(u.members[0].hp, 0, 'the dead stay dead');
  assert.equal(u.members[1].hp, Math.round(crewHp / 2));
  assert.equal(r.state.teams.blue.resources.munition, 10 - 5);
  assert.ok(types(r.events).includes('Converted'));
  assert.equal(apply(s0, { type: 'Convert', side: 'blue', unit: 'u2', to: 'ranger_us' }, d0, createRng(1)).error, 'cannot_convert', 'Rangers: US Infantry doctrine only (2026-12-11)');
  const locked = { ...d0, rules: { ...d0.rules, conversions: { conversions: [{ from: 'riflemen_us', to: 'ranger_us', cost: {}, unlock: 'research' }] } } };
  assert.equal(apply(s0, { type: 'Convert', side: 'blue', unit: 'u2', to: 'ranger_us' }, locked, createRng(1)).error, 'needs_research');
  assert.equal(apply(s0, { type: 'Convert', side: 'blue', unit: 'u2', to: 'sherman_us' }, d0, createRng(1)).error, 'cannot_convert');
  const engaged = tweak(hurt, 'u1', { engaged: true });
  assert.equal(apply(engaged, { type: 'Convert', side: 'blue', unit: 'u1', to: 'mortar_81mm_us' }, data, createRng(1)).error, 'engaged');
});

test('Rebuild: an engineer rebuilds its destroyed HQ on the footprint (paid once, 2 turns of work); not while standing', () => {
  const map = { structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['3,3'] }] };
  const { state: s0, data: d0 } = testMatch([blue('riflemen_us', H(5, 3)), red('grenadier_ger', H(10, 9))], map);
  const data = { ...d0, units: { ...d0.units, sbps: { ...d0.units.sbps, riflemen_us: { ...d0.units.sbps.riflemen_us, role: 'engineer' } } } };
  assert.equal(apply(s0, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'hq' }, data, createRng(1)).error, 'not_destroyed');
  const down = { ...s0, map: { ...s0.map, changes: { ...s0.map.changes, structures: { hq: { hp: 0, collapsed: true } } } } };
  assert.equal(apply(down, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'hq' }, d0, createRng(1)).error, 'cannot_build', 'riflemen are not engineers');
  const one = run(down, data, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'hq' });
  assert.equal(one.state.teams.blue.resources.manpower, 600 - 500);
  const own = endTurn(endTurn(one.state, data).state, data).state;
  assert.equal(own.teams.blue.resources.manpower >= 100, true);
  const two = run(own, data, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'hq' });
  assert.equal(two.state.teams.blue.resources.manpower, own.teams.blue.resources.manpower, 'paid only when work starts');
  assert.ok(types(two.events).includes('StructureRebuilt'));
  assert.equal(two.events.find(e => e.type === 'StructureRebuilt').by, 'u1', 'the worker');
  assert.equal(two.state.map.changes.structures.hq.hp, 1000);
});

test('Rebuild: a destroyed tier building is rebuilt by an engineer and produces again (recommended 200 MP / 20 fuel, 2 turns)', () => {
  const map = { production: [{ id: 'bx', type: 't1', team: 'blue', hexes: ['3,3'] }] };
  const { state: s0, data } = testMatch([blue('engineer_us', H(5, 3)), red('grenadier_ger', H(10, 9))], map);
  const down = { ...s0, map: { ...s0.map, changes: { ...s0.map.changes, structures: { bx: { hp: 0, collapsed: true } } } } };
  const one = run(down, data, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'bx' });
  assert.deepEqual([one.state.teams.blue.resources.manpower, one.state.teams.blue.resources.fuel], [400, 0]);
  const own = endTurn(endTurn(one.state, data).state, data).state;
  const two = run(own, data, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'bx' });
  assert.ok(types(two.events).includes('StructureRebuilt'));
  assert.equal(two.state.map.changes.structures.bx.hp, 500);
});

test('Reinforce: a squad near its HQ buys back one lost man at the CoH3 price; not far away, not in combat, not at full strength', () => {
  const map = { structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['2,2'] }] };
  const { state: s0, data } = testMatch([blue('riflemen_us', H(4, 3)), blue('riflemen_us', H(9, 8)), red('grenadier_ger', H(11, 0))], map);
  const hurt = (s, id) => tweak(s, id, { members: s.units[id].members.map((m, i) => (i >= 4 ? { ...m, hp: 0 } : m)) });
  const s = hurt(hurt(s0, 'u1'), 'u2');
  assert.equal(apply(s0, { type: 'Reinforce', side: 'blue', unit: 'u1' }, data, createRng(1)).error, 'full_strength');
  assert.equal(apply(s, { type: 'Reinforce', side: 'blue', unit: 'u2' }, data, createRng(1)).error, 'too_far');
  assert.equal(apply(tweak(s, 'u1', { engaged: true }), { type: 'Reinforce', side: 'blue', unit: 'u1' }, data, createRng(1)).error, 'engaged');
  const r = run(s, data, { type: 'Reinforce', side: 'blue', unit: 'u1' });   // Riflemen 270 MP ÷ 6 men × 0.67 = 30 MP a man
  assert.equal(r.state.teams.blue.resources.manpower, 600 - 30);
  assert.equal(r.state.units.u1.members.filter(m => m.hp > 0).length, 5);
  assert.equal(r.state.units.u1.budget.action, 0);
});

test('Tier sites (skirmish): engineers build T1 at its CoH3 price and turns, at full HP; T2 waits for a standing T1', () => {
  const map = { production: [{ id: 'b1', type: 't1', team: 'blue', hexes: ['3,3'] }, { id: 'b2', type: 't2a', team: 'blue', hexes: ['3,6'] }] };
  const { state: s0, data } = testMatch([blue('engineer_us', H(4, 4)), red('grenadier_ger', H(10, 9))], map);
  const site = { hp: 0, collapsed: true, unbuilt: true }, s = { ...s0, map: { ...s0.map, changes: { ...s0.map.changes, structures: { b1: site, b2: site } } } };
  assert.ok(apply(s, { type: 'Produce', side: 'blue', building: 'b1', sbps: 'riflemen_us', hex: H(4, 3) }, data, createRng(1)).error, 'an empty site produces nothing');
  assert.equal(apply(s, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'b2' }, data, createRng(1)).error, 'needs_tier');
  const one = run(s, data, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'b1' });   // US Barracks: CoH3 price, 15 s = 2 turns
  const price = data.rules.production.factions.american.buildings.barracks_us.build.cost, before = s.teams.blue.resources;
  assert.deepEqual([one.state.teams.blue.resources.manpower, one.state.teams.blue.resources.fuel], [before.manpower - price.manpower, before.fuel - price.fuel]);
  const two = run(endTurn(endTurn(one.state, data).state, data).state, data, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'b1' });
  assert.ok(types(two.events).includes('StructureRebuilt'));
  assert.deepEqual(two.state.map.changes.structures.b1, { hp: 1000 });
  assert.notEqual(apply(two.state, { type: 'Rebuild', side: 'blue', unit: 'u1', structure: 'b2' }, data, createRng(1)).error, 'needs_tier');
});

test('Upgrade: a weapon kit swaps one model\'s main weapon; requirements, limit and cost are checked', () => {
  const { state: s0, data } = testMatch([blue('riflemen_us', H(3, 3)), red('grenadier_ger', H(10, 9))]);
  const cmd = { type: 'Upgrade', side: 'blue', unit: 'u1', upgrade: 'bar_rifleman_squad_us' };
  assert.equal(apply(s0, cmd, data, createRng(1)).error, 'needs_unlock', 'BAR needs its research and a support center');
  const rich = { ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, unlocks: ['all'], resources: { ...s0.teams.blue.resources, munition: 100 } } } };
  const r = run(rich, data, cmd);
  const u = r.state.units.u1, fired = combat.firingWeapons(u, data).map(w => w.id);
  assert.deepEqual([u.upgrades, r.state.teams.blue.resources.munition, u.budget.action], [['bar_rifleman_squad_us'], 40, 0]);
  assert.equal(fired.filter(w => w === 'bar_riflemen_us').length, 1);
  assert.equal(fired.length, 6, 'still six weapons: one Garand became a BAR');
  const next = endTurn(endTurn(r.state, data).state, data).state;
  assert.equal(apply(next, cmd, data, createRng(1)).error, 'already_upgraded');
  const engaged = tweak(rich, 'u1', { engaged: true });
  assert.equal(apply(engaged, cmd, data, createRng(1)).error, undefined, 'a kit can be bought in combat (2026-12-11)');
});
