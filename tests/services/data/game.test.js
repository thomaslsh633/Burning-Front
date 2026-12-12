import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameFiles, assembleGameData, LOCAL_FIGURES } from '../../../src/services/data/index.js';

const root = new URL('../../../', import.meta.url), files = Object.fromEntries(gameFiles().map(f => [f, JSON.parse(fs.readFileSync(new URL(f, root)))]));

test('assembleGameData: local-only figures ride along by base id, never among the shipped files; gear is fitted against the committed figure', () => {
  const plain = assembleGameData(files, {}), local = { us_m41: { bones: [], meshes: [] } }, withLocal = assembleGameData(files, {}, {}, local);
  assert.deepEqual(plain.art.figures, {});
  assert.equal(withLocal.art.figures.us_m41, local.us_m41);
  assert.equal(withLocal.art.figure, files['data/art/figure/male.json']);
  assert.equal(plain.art.wardrobe.fit_girth, files['data/art/figure/male.json'].girth);
  assert.ok(plain.art.wardrobe.fit_girth.spine_03 && plain.art.wardrobe.fit_girth.Head, 'the committed figure carries its girth');
  assert.ok(!gameFiles().some(f => f.startsWith(LOCAL_FIGURES)));
});
