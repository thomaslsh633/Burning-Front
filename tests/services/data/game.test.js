import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameFiles, assembleGameData, LOCAL_FIGURES } from '../../../src/services/data/index.js';

const root = new URL('../../../', import.meta.url), files = Object.fromEntries(gameFiles().map(f => [f, JSON.parse(fs.readFileSync(new URL(f, root)))]));

test('assembleGameData: local-only figures, bases and face pools ride along, never among the shipped files; gear is fitted against the committed figure', () => {
  const plain = assembleGameData(files, {}), local = { figures: { us_1: { bones: [], meshes: [] } }, bases: { us_m41: ['us_1'] }, faces: { american: ['us_1'] } }, withLocal = assembleGameData(files, {}, {}, local);
  assert.deepEqual([plain.art.figures, plain.art.bases, plain.art.faces], [{}, {}, {}]);
  assert.equal(withLocal.art.figures.us_1, local.figures.us_1);
  assert.deepEqual([withLocal.art.bases, withLocal.art.faces], [local.bases, local.faces]);
  assert.equal(withLocal.art.figure, files['data/art/figure/male.json']);
  assert.equal(plain.art.wardrobe.fit_girth, files['data/art/figure/male.json'].girth);
  assert.ok(plain.art.wardrobe.fit_girth.spine_03 && plain.art.wardrobe.fit_girth.Head, 'the committed figure carries its girth');
  assert.ok(!gameFiles().some(f => f.startsWith(LOCAL_FIGURES)));
});
