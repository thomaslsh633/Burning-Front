import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { soldierFor, dressedMesh } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/${f}`, import.meta.url)));
const table = read('art/infantry.json'), wardrobe = read('art/outfits.json'), look = read('art/body.json'), fig = read(`art/figure/${look.figure}.json`);

test('soldierFor: guns are skipped, outfit rules and classes take the first match, a cap only where the class gives one, an unknown faction fails', () => {
  const t = { outfits: { a: 'o1' }, skip: '^tw_', outfit_rules: [{ match: '_x$', outfit: 'o2' }],
    classes: [{ match: 'radio', kit: ['radio'] }, { match: 'officer', kit: [], cap: 'cap' }, { match: '', kit: ['pack'] }] };
  assert.equal(soldierFor(t, 'a', 'tw_gun'), null);
  assert.deepEqual(soldierFor(t, 'a', 'rifle'), { outfit: 'o1', kit: ['pack'] });
  assert.deepEqual(soldierFor(t, 'a', 'officer_radio_x'), { outfit: 'o2', kit: ['radio'] });
  assert.deepEqual(soldierFor(t, 'a', 'officer'), { outfit: 'o1', kit: [], cap: 'cap' });
  assert.throws(() => soldierFor(t, 'b', 'rifle'), /no outfit/);
  assert.throws(() => soldierFor({ ...t, classes: [] }, 'a', 'rifle'), /no class/);
});

test('every produced soldier entity is dressed: its outfit, kit and cap exist and its mesh builds', () => {
  const units = read('generated/units.json'), seen = new Set();
  for (const [f, fac] of Object.entries(units.factions))
    for (const kind of ['infantry', 'team_weapons'])
      for (const sq of Object.values(fac.sbps?.[kind] ?? {}))
        for (const { entity } of sq.members ?? []) {
          const s = soldierFor(table, f, entity), key = `${f}:${entity}`;
          if (!s || seen.has(key)) continue;
          seen.add(key);
          assert.ok(wardrobe.outfits[s.outfit], `${key}: outfit ${s.outfit}`);
          for (const g of s.kit) assert.ok(wardrobe.gear[g], `${key}: gear ${g}`);
          if (s.cap) assert.ok(wardrobe.headgear[s.cap], `${key}: cap ${s.cap}`);
          assert.ok(dressedMesh(fig, look, wardrobe, s.outfit, s).P.length > 0, key);
        }
  assert.ok(seen.size > 40, `${seen.size} soldiers`);
});

test('marks: each names a produced infantry squad with a colour and where it came from; the line squads stay plain', () => {
  const units = read('generated/units.json'), infantry = new Set(Object.values(units.factions).flatMap(f => Object.keys(f.sbps?.infantry ?? {})));
  for (const [id, m] of Object.entries(table.marks)) { assert.ok(infantry.has(id), id); assert.match(m.colour, /^#[0-9A-F]{6}$/); assert.ok(m.from, id); }
  for (const id of ['riflemen_us', 'grenadier_ger', 'panzergrenadier_ak', 'tommy_uk', 'tommy_africa_uk']) assert.equal(table.marks[id], undefined, id);
});
