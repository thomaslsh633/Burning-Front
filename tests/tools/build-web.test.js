import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webFiles } from '../../tools/build-web.js';
import { gameFiles } from '../../src/services/data/index.js';

test('web build: the page, PWA files, browser code and every data file the game fetches; no tools, tests or sources', () => {
  const files = webFiles();
  for (const f of ['game.html', 'manifest.webmanifest', 'sw.js', 'icons/icon-192.png', 'src/app/game.js', 'src/app/menu.js', 'data/generated/i18n.json', 'data/art/credits.json', 'data/generated/maps/index.json', 'data/generated/maps/test32.json', ...gameFiles()])
    assert.ok(files.includes(f), f);
  assert.ok(files.every(f => fs.existsSync(f)));
  assert.ok(!files.some(f => /^(tools|tests|legacy|data\/units|data\/base)\//.test(f) || f.endsWith('.md')));
});
