import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cuesFor, createAudio } from '../../../src/presentation/audio/index.js';

test('cues: one per kind, at most three a batch; silent events and a missing audio context play nothing', () => {
  assert.deepEqual(cuesFor([{ type: 'Fired' }, { type: 'Fired' }, { type: 'Moved' }, { type: 'UnitDestroyed' }]), ['shot', 'boom']);
  assert.equal(cuesFor(['Fired', 'UnitDestroyed', 'MoveInterrupted', 'RankGained', 'TurnStarted'].map(type => ({ type }))).length, 3);
  const a = createAudio({}, 0.5);
  assert.doesNotThrow(() => { a.onEvents([{ type: 'Fired' }]); a.ui('tap'); });
  assert.equal(a.volume(0), 0);
});
