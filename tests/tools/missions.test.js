import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playMission } from '../../tools/greybox/missions.js';
import { gameData } from '../helpers/game-data.js';

test('every mission plays to a result through commands, the player side by the greybox player or by the AI, against the AI', () => {
  const data = gameData();
  for (const id of Object.keys(data.missions)) for (const player of ['greybox', 'ai']) {
    const r = playMission(data, id, { player });
    assert.equal(r.error, null, `${id} ${player}`);
    assert.deepEqual(r.invariants, [], `${id} ${player}`);
    assert.ok(r.reason !== 'unfinished' && r.deployed >= 1, `${id} ${player}: ${r.reason}`);
    if (player === 'ai') assert.equal(r.winner, data.missions[id].player, `the AI completes ${id} (it spends its budget: a mission does not wait)`);
  }
});
