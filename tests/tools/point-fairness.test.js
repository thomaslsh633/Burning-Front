import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointFairness } from '../../tools/build-data.js';

test('point fairness: a point one hex nearer one HQ is reported; mirrored points pass', () => {
  const def = p => ({ structures: [{ kind: 'hq', team: 'blue', hexes: ['1,5'] }, { kind: 'hq', team: 'red', hexes: ['18,5'] }], points: p });
  assert.deepEqual(pointFairness('m', def([{ kind: 'vp', hex: '9,5', radius: 0 }])), ['map m: vp points are not as near to both HQs (blue 8; red 9)']);
  assert.deepEqual(pointFairness('m', def([{ kind: 'fuel', hex: '4,5', radius: 1 }, { kind: 'fuel', hex: '15,5', radius: 1 }])), []);
});
