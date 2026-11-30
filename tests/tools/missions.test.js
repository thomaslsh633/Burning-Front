import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playMission } from '../../tools/greybox/missions.js';
import { gameData } from '../helpers/game-data.js';

test('D4-5: every mission plays to the end through commands (deployment, the greybox player, a passing enemy); the test missions are won', () => {
  const data = gameData();
  for (const id of Object.keys(data.missions)) {
    const r = playMission(data, id);
    assert.equal(r.error, null, id);
    assert.deepEqual(r.invariants, [], id);
    assert.equal(r.winner, data.missions[id].player, `${id}: ${r.reason}`);
    assert.ok(r.stars >= 1 && r.deployed >= 1, id);
  }
});
