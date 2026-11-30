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
