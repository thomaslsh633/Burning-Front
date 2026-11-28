import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createI18n } from '../../../src/services/i18n/index.js';

test('i18n: the language, then English, then the key; {params} filled; numbers formatted', () => {
  const i = createI18n({ en: { a: 'Hello {name}', b: 'Only English' }, ko: { a: '안녕 {name}' } }, 'ko');
  assert.equal(i.t('a', { name: 'X' }), '안녕 X');
  assert.equal(i.t('b'), 'Only English');
  assert.equal(i.t('missing.key'), 'missing.key');
  assert.equal(createI18n({ en: {} }, 'en').num(1500), '1,500');
});
