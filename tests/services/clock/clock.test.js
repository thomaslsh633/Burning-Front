import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../../../src/services/clock/index.js';

test('clock: now from performance; onFrame runs until stopped; after can be cancelled', () => {
  const frames = [], timers = [];
  const env = { performance: { now: () => 42 }, requestAnimationFrame: cb => frames.push(cb), setTimeout: (f, ms) => timers.push({ f, ms }) - 1, clearTimeout: id => { timers[id] = null; } };
  const clock = createClock(env), seen = [];
  assert.equal(clock.now(), 42);
  const stop = clock.onFrame(t => seen.push(t));
  frames.shift()(1); frames.shift()(2);
  stop();
  frames.shift()?.(3);
  assert.deepEqual(seen, [1, 2]);
  const cancel = clock.after(100, () => {});
  assert.equal(timers[0].ms, 100);
  cancel();
  assert.equal(timers[0], null);
});
