import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { creditsModel } from '../../../src/presentation/ui/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../${f}`, import.meta.url)));
const credits = read('data/art/credits.json'), patterns = read('data/art/patterns.json').patterns;
const t = (k, p) => (p ? `${k}:${Object.values(p).join(',')}` : k);

test('credits: the figure, the licensed prints and the unit data, by part; own and unknown-source prints left out', () => {
  const m = creditsModel({ credits, patterns }, t), lines = m.parts.flatMap(p => p.lines);
  assert.deepEqual(m.parts.map(p => p.head), ['credits.part.figure', 'credits.part.pattern', 'credits.part.data']);
  const prints = m.parts[1].lines.map(l => l.title);
  for (const p of Object.values(patterns)) {
    const shown = prints.includes(p.name);
    assert.equal(shown, !p.source.startsWith('own work') && !p.licence.startsWith('unknown'), p.name);
  }
  assert.ok(m.parts[1].lines.every(l => /^https:\/\/\S+$/.test(l.source)), 'a print\'s source is its link alone');
  assert.ok(lines.every(l => l.title && l.by && l.licence.startsWith('credits.licence:') && l.source), 'every line names the work, its author, licence and source');
  assert.ok(lines.filter(l => l.changed).length >= 2, 'changed works say so (CC BY-SA)');
});

test('credits: every attribution the licences require is in assets/LICENSES.md too', () => {
  const doc = fs.readFileSync(new URL('../../../assets/LICENSES.md', import.meta.url), 'utf8');
  for (const w of credits.works) assert.ok(doc.includes(w.source), w.id);
  for (const p of Object.values(patterns)) if (!p.source.startsWith('own work')) assert.ok(doc.includes(p.name), p.name);
});
