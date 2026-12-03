import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serialize, deserialize, createSaves, SAVE_VERSION } from '../../../src/services/save/index.js';
import { createStorage } from '../../../src/services/storage/index.js';
import { createStore } from '../../../src/logic/store/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch } from '../../helpers/match.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; };

test('save: a match round-trips through a slot and plays on the same (seeded) way', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: { c: 2, r: 2 } }, { team: 'red', sbps: 'grenadier_ger', pos: { c: 4, r: 2 } }]);
  const saves = createSaves(createStorage('bf', memory()));
  assert.equal(saves.save('auto', state, { name: 'test' }), true);
  const loaded = saves.load('auto');
  assert.deepEqual([loaded.version, loaded.meta, loaded.state], [SAVE_VERSION, { name: 'test' }, state]);
  assert.deepEqual(saves.list(), ['auto']);
  const play = s => { const st = createStore(s, data, { rngFrom: x => createRng({ state: x }) }); st.dispatch({ type: 'Attack', side: 'blue', unit: 'u1', target: 'u2' }); return st.getState().units.u2.members; };
  assert.deepEqual(play(loaded.state), play(state), 'same rng state, same result');
});

test('save: refuses text that is not a save or comes from a newer version', () => {
  assert.throws(() => deserialize('{"version":1}'), /not a save/);
  assert.throws(() => deserialize(serialize({ match: {}, units: {} }).replace(`"version":${SAVE_VERSION}`, '"version":99')), /newer/);
});

test('migrate: a version-1 save with British (North Africa) loads as the one British faction', () => {
  const old = JSON.stringify({ version: 1, meta: {}, state: { match: {}, units: {}, teams: { blue: { faction: 'british_africa' }, red: { faction: 'german' } } } });
  const s = deserialize(old);
  assert.deepEqual([s.version, s.state.teams.blue.faction, s.state.teams.red.faction], [SAVE_VERSION, 'british', 'german']);
});
