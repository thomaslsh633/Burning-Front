import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnimator } from '../../../src/presentation/animation/index.js';

const H = (c, r) => ({ c, r });

test('a move plays hex by hex: the unit is shown where it was until each step plays', () => {
  const a = createAnimator();
  a.push([{ type: 'Moved', unit: 'u1', from: H(1, 1), to: H(2, 1), facing: 0 }, { type: 'Moved', unit: 'u1', from: H(2, 1), to: H(3, 1), facing: 0 },
    { type: 'IncomeReceived' }], null);
  assert.ok(a.busy());
  assert.deepEqual(a.frame().pos.u1, { from: H(1, 1), to: H(2, 1), k: 0, facing: 0 });
  assert.deepEqual(a.frame().focus, { hex: H(2, 1) });
  a.step(85);
  assert.equal(a.frame().pos.u1.k, 0.5);
  a.step(170);
  assert.deepEqual([a.frame().pos.u1.from, a.frame().pos.u1.to], [H(2, 1), H(3, 1)]);
  a.step(1000);
  assert.deepEqual([a.busy(), a.frame().pos], [false, {}], 'done: the state position is shown');
});

test('a shot flies, then a destroyed unit fades from where it stood; 2× speed; skip ends everything', () => {
  const a = createAnimator(), before = { units: { u2: { id: 'u2', pos: H(5, 5) } } };
  a.push([{ type: 'Fired', unit: 'u1', target: 'u2', hits: 2 }, { type: 'Damaged', unit: 'u2' }, { type: 'UnitDestroyed', unit: 'u2', team: 'red' }], before);
  assert.deepEqual(a.frame().shot, { unit: 'u1', target: 'u2', at: null, k: 0, hit: true });
  assert.deepEqual(a.frame().ghosts, [{ unit: before.units.u2, alpha: 1 }], 'still shown before the shot lands');
  a.speed(2);
  a.step(190);
  assert.equal(a.frame().shot, null);
  a.step(112.5);
  assert.equal(a.frame().ghosts[0].alpha, 0.5);
  a.skip();
  assert.deepEqual([a.busy(), a.frame().ghosts], [false, []]);
});

test('one volley (a Fired per weapon) is one shot', () => {
  const a = createAnimator();
  a.push([{ type: 'Fired', unit: 'u1', target: 'u2', hits: 0 }, { type: 'Fired', unit: 'u1', target: 'u2', hits: 1 }, { type: 'Fired', unit: 'u3', target: 'u2', hits: 0 }], null);
  assert.equal(a.frame().shot.hit, true);
  a.step(380);
  assert.equal(a.frame().shot.unit, 'u3', 'another shooter: its own shot');
});

test('a killed man stands until his ModelKilled plays, then lies where he fell; a destroyed squad\'s ghost loses him too', () => {
  const a = createAnimator(), m = hp => ({ ebps: 'e', hp });
  const before = { units: { u2: { id: 'u2', team: 'blue', pos: H(5, 5), facing: 2, members: [m(80), m(80)] }, u3: { id: 'u3', team: 'red', pos: H(1, 1), facing: 0, members: [m(80)] } } };
  a.push([{ type: 'Fired', unit: 'u1', target: 'u2', hits: 1 }, { type: 'ModelKilled', unit: 'u2', member: 1 },
    { type: 'Moved', unit: 'u3', from: H(1, 1), to: H(2, 1), facing: 1 }, { type: 'ModelKilled', unit: 'u3', member: 0 }, { type: 'UnitDestroyed', unit: 'u3' }], before);
  assert.deepEqual(a.frame().standing, { u2: [1], u3: [0] });
  assert.deepEqual(a.frame().owner, { u2: 'blue', u3: 'red' }, 'their side as the shot found them (a gun it decrews has no team in the state)');
  assert.deepEqual(a.frame().fallen, []);
  a.step(380);   // the shot lands: u2's man falls on u2's hex
  assert.deepEqual(a.frame().standing, { u3: [0] });
  assert.deepEqual(a.frame().fallen, [{ unit: before.units.u2, member: 1, hex: H(5, 5), facing: 2, k: 0 }]);
  a.step(170);   // u3 steps, then its last man falls on the hex it reached and its ghost shows no one left
  assert.deepEqual(a.frame().fallen.at(-1), { unit: before.units.u3, member: 0, hex: H(2, 1), facing: 1, k: 0 });
  assert.ok(Math.abs(a.frame().fallen[0].k - 170 / 300) < 1e-9, 'u2\'s man is still falling while u3 steps');
  assert.deepEqual(a.frame().ghosts[0].unit.members, [m(0)]);
  a.push([{ type: 'Fired', unit: 'u1', target: 'u2', hits: 1 }, { type: 'ModelKilled', unit: 'u2', member: 0 }], before);
  a.skip();
  assert.equal(a.frame().fallen.length, 3, 'skip lays down the casualties still queued');
  assert.ok(a.frame().fallen.every(f => f.k === 1) && !a.busy(), 'skip ends every fall');
});

test('a fall plays out after the queue empties; work plays for its worker and the camera follows him', () => {
  const a = createAnimator(), before = { units: { u2: { id: 'u2', pos: H(5, 5), facing: 2, members: [{ ebps: 'e', hp: 80 }] } } };
  a.push([{ type: 'ModelKilled', unit: 'u2', member: 0 }], before);
  a.step(0);
  assert.ok(a.busy(), 'still falling');
  a.step(300);
  assert.ok(!a.busy() && a.frame().fallen[0].k === 1, 'lying');
  a.push([{ type: 'WreckClearing', hex: H(4, 4), kind: 'vehicle', work: 1, of: 2, by: 'u1' }]);
  a.step(300);
  assert.deepEqual([a.frame().work, a.frame().focus], [{ unit: 'u1', k: 0.5 }, { unit: 'u1' }]);
  a.step(300);
  assert.equal(a.frame().work, null);
  a.push([{ type: 'MineCleared', unit: 'u1', hex: H(4, 4) }]);   // clearing a mine: the clearer sweeps
  a.step(300);
  assert.deepEqual(a.frame().work, { unit: 'u1', k: 0.5, sweep: true });
});

test('started events (for sound): instant ones at push, queued ones as they begin, the rest from skip', () => {
  const a = createAnimator(), type = l => l.map(e => e.type);
  assert.deepEqual(type(a.push([{ type: 'Fired', unit: 'u1', target: 'u2', hits: 1 }, { type: 'TurnStarted' }, { type: 'UnitDestroyed', unit: 'u2' }, { type: 'Moved', unit: 'u3', from: H(1, 1), to: H(2, 1) }], null)), ['TurnStarted', 'Fired']);
  a.step(-50);
  assert.equal(a.frame().shot.k, 0, 'a negative step does not run time back');
  assert.deepEqual(type(a.step(100)), [], 'the shot is still flying');
  assert.deepEqual(type(a.step(300)), ['UnitDestroyed']);
  assert.deepEqual(type(a.skip()), ['Moved'], 'the destroyed unit had started; the move had not');
});

test('effects: a shot lands where its target stood (each weapon of a volley its own impact), and the impact stays for its scorch', () => {
  const a = createAnimator(), before = { units: { u2: { id: 'u2', pos: H(5, 5) } } };
  a.push([{ type: 'Fired', unit: 'u1', target: 'u2', weapon: 'rifle', shots: 6, hits: 2 }, { type: 'Fired', unit: 'u1', target: 'u2', weapon: 'lmg', shots: 20, hits: 0 },
    { type: 'Fired', unit: 'u3', target: null, at: H(1, 2), weapon: 'mortar', shots: 1, hits: 1 }], before);
  assert.deepEqual(a.frame().impacts, [], 'nothing lands while the shot flies');
  a.step(380);
  assert.deepEqual(a.frame().impacts.map(i => [i.hex, i.weapon, i.shots, i.hits, i.ms]), [[H(5, 5), 'rifle', 6, 2, 0], [H(5, 5), 'lmg', 20, 0, 0]]);
  a.step(380);
  assert.deepEqual(a.frame().impacts.map(i => [i.hex, i.weapon]).at(-1), [H(1, 2), 'mortar'], 'attack ground: on its hex');
  const b = createAnimator();
  b.push([{ type: 'Fired', unit: 'u1', target: null, at: H(1, 2), weapon: 'mortar', shots: 1, hits: 0 }], null);
  b.step(500);
  assert.equal(b.frame().impacts[0].ms, 120, 'a long frame: it landed 120 ms before its end');
  assert.equal(a.busy(), false);
  assert.equal(a.live(), true, 'the dust is still settling');
  a.step(5000);
  assert.equal(a.live(), false);
  assert.equal(a.frame().impacts.length, 3, 'kept for their scorch');
  assert.ok(a.frame().impacts.every(i => i.ms === 1400));
});

test('effects: a step leaves a trail from when it starts; skip ends every burst and trail at once', () => {
  const a = createAnimator();
  a.push([{ type: 'Moved', unit: 'u1', from: H(1, 1), to: H(2, 1) }, { type: 'Moved', unit: 'u1', from: H(2, 1), to: H(3, 1) }, { type: 'Fired', unit: 'u2', target: null, at: H(6, 6), weapon: 'gun', shots: 1, hits: 0 }], null);
  assert.deepEqual(a.frame().trails.map(t => [t.from, t.to, t.ms]), [[H(1, 1), H(2, 1), 0]]);
  a.step(170);
  assert.deepEqual(a.frame().trails.map(t => [t.to, t.ms]), [[H(2, 1), 170], [H(3, 1), 0]]);
  a.skip();
  assert.deepEqual([a.frame().trails, a.live()], [[], false]);
  assert.deepEqual(a.frame().impacts.map(i => [i.hex, i.ms]), [[H(6, 6), 1400]], 'the shot still lands: its scorch stays');
});

test('weight classes (with game data): a heavy tank steps slower than a jeep, turns first at its rate, a long move fits its cap', async () => {
  const { gameData } = await import('../../helpers/game-data.js');
  const { createUnit } = await import('../../../src/logic/state/index.js');
  const { MOTION } = await import('../../../src/presentation/animation/index.js');
  const data = gameData(), mk = (id, sbps) => ({ ...createUnit({ id, team: 'blue', sbps, pos: H(1, 1) }, data), facing: 0 });
  const before = { units: { t: mk('t', 'tiger_ak'), j: mk('j', 'truck_4x4_us'), r: mk('r', 'riflemen_us') } };
  const step = (u, facing = 0, from = H(1, 1), to = H(2, 1)) => ({ type: 'Moved', unit: u, from, to, facing });
  const a = createAnimator({ data });
  a.push([step('j')], before);
  a.step(MOTION.ultra_light.ms - 1);
  assert.ok(a.busy(), 'the jeep is still driving');
  a.step(1);
  assert.equal(a.busy(), false);
  a.push([step('t', 1)], before);   // the Tiger turns 60° first, then drives
  const turn = (60 * 1000) / MOTION.heavy.dps;
  assert.deepEqual(a.frame().pos.t, { from: H(1, 1), to: H(2, 1), k: 0, facing: 0 });
  a.step(turn / 2);
  assert.deepEqual([a.frame().pos.t.k, a.frame().pos.t.facing], [0, 0.5], 'half way round, not moved yet');
  a.step(turn / 2 + MOTION.heavy.ms / 2);
  assert.deepEqual([a.frame().pos.t.k, a.frame().pos.t.facing], [0.5, 1]);
  assert.equal(a.frame().trails.at(-1).dur, MOTION.heavy.ms, 'the dust follows the driving part');
  a.step(MOTION.heavy.ms / 2);
  assert.equal(a.busy(), false, 'turn and step: one heavy step later');
  a.push([{ type: 'Turned', unit: 't', from: 0, to: 4 }], before);   // the short way: two steps back round
  assert.deepEqual(a.frame().pos.t, { from: H(1, 1), to: H(1, 1), k: 0, facing: 0 });
  a.step(turn);
  assert.equal(a.frame().pos.t.facing, 5);
  a.step(turn);
  assert.equal(a.busy(), false);
  const long = Array.from({ length: 12 }, (_, i) => step('r', i % 2 ? 1 : 0, H(1 + i, 1), H(2 + i, 1)));   // zig-zags: a turn every step
  a.push(long, before);
  assert.deepEqual(a.frame().pos.r.facing, 0);
  a.step(MOTION.infantry.cap - 1);
  assert.ok(a.busy());
  a.step(1);
  assert.equal(a.busy(), false, 'twelve steps and eleven turns within the infantry cap');
  const b = createAnimator({ data });
  b.push([{ type: 'Turned', unit: 'r', from: 0, to: 0 }, step('r', 0)], before);
  assert.deepEqual(b.frame().pos.r.k, 0);
  b.step(MOTION.infantry.ms);
  assert.equal(b.busy(), false, 'a turn to where it already faces takes no time');
});
