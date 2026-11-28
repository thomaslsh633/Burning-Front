import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../../../src/services/storage/index.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; };

test('storage: namespaced JSON values; keys lists only its namespace', () => {
  const be = memory(), s = createStorage('bf', be);
  assert.equal(s.set('opts', { lang: 'ko' }), true);
  be.setItem('other.x', '1');
  assert.deepEqual(s.get('opts'), { lang: 'ko' });
  assert.equal(s.get('none', 7), 7);
  assert.deepEqual(s.keys(), ['opts']);
  s.remove('opts');
  assert.equal(s.get('opts'), null);
});

test('storage: a missing or throwing backend (private mode, quota) never throws', () => {
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('x'); }, key() { throw new Error('x'); }, get length() { throw new Error('x'); } };
  for (const be of [broken, undefined]) {
    const s = createStorage('bf', be);
    assert.deepEqual([s.get('a', 1), s.set('a', 2), s.remove('a'), s.keys()], [1, false, false, []]);
  }
});
