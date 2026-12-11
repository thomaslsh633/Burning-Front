import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply } from '../../../src/logic/commands/index.js';
import { isSoundRanged, soundHexes } from '../../../src/logic/vision/index.js';
import { unitCommand } from '../../../src/logic/ai/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch } from '../../helpers/match.js';

const H = (c, r) => ({ c, r });
const end = (s, data) => apply(s, { type: 'EndTurn', side: s.match.side }, data, createRng(1)).state;

test('counter-battery: a mortar\'s firing hex is marked for the opponent\'s next turn only; fire there has no blind penalty', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(1, 5), stance: 'EMPLACED' }, { team: 'red', sbps: 'mortar_81mm_us', pos: H(9, 5), stance: 'EMPLACED' }]);
  const r = apply(state, { type: 'AttackHex', side: 'blue', unit: 'u1', hex: H(9, 5) }, data, createRng(1));
  assert.equal(r.error, undefined);
  assert.equal(isSoundRanged(r.state, data, 'red', H(1, 5)), false, 'not during blue\'s own turn');
  const redTurn = end(r.state, data);
  assert.deepEqual(soundHexes(redTurn, data, 'red'), ['1,5']);
  assert.equal(isSoundRanged(redTurn, data, 'blue', H(1, 5)), false, 'never for the side that fired');
  assert.deepEqual(unitCommand(redTurn, 'red', data, 'u2'), { type: 'AttackHex', side: 'red', unit: 'u2', hex: H(1, 5) }, 'the AI fires back there');
  const back = apply(redTurn, { type: 'AttackHex', side: 'red', unit: 'u2', hex: H(1, 5) }, data, createRng(2));
  const aimed = back.events.filter(e => e.type === 'Fired').length;
  assert.ok(aimed > 0);
  assert.deepEqual(soundHexes(end(end(redTurn, data), data), data, 'red'), [], 'gone by red\'s following turn');
});
