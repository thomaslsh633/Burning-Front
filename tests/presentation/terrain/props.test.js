import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { propsOf } from '../../../src/presentation/terrain/index.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const ROOT3 = Math.sqrt(3), hexes = Array.from({ length: 60 }, (_, i) => ({ c: i % 10, r: Math.floor(i / 10) }));

test('prop placement: per_hex instances of the look\'s models, near the hex, turned by 60° (or the look\'s turn), variant 0–2', () => {
  for (const [theatre, th] of Object.entries(art.theatres)) for (const [id, look] of Object.entries(th.looks)) {
    if (look.class !== 'prop') continue;
    for (const h of hexes) {
      const ps = propsOf(h, look, 7), x0 = ROOT3 * (h.c + (h.r & 1) / 2), y0 = 1.5 * h.r;
      assert.ok(ps.length >= look.per_hex[0] && ps.length <= look.per_hex[1], `${theatre} ${id}: ${ps.length} props`);
      for (const p of ps) {
        assert.ok(look.models.includes(p.model), `${theatre} ${id}: ${p.model}`);
        assert.ok(Math.hypot(p.u - x0, p.v - y0) <= 0.6, `${theatre} ${id}: within reach of the hex centre`);
        assert.ok((look.turn != null ? p.turn === look.turn : p.turn % 60 === 0) && p.turn >= 0 && p.turn < 360 && [0, 1, 2].includes(p.variant));
      }
    }
  }
});

test('prop placement is seeded: the same hex and map give the same props, another map others', () => {
  const look = art.theatres.italy.looks.forest, h = { c: 4, r: 5 };
  assert.deepEqual(propsOf(h, look, 7), propsOf(h, look, 7));
  assert.notDeepEqual(hexes.map(x => propsOf(x, look, 7)), hexes.map(x => propsOf(x, look, 8)));
  assert.deepEqual(propsOf(h, null, 7), []);
  assert.deepEqual(propsOf(h, art.theatres.italy.looks.house, 7), [], 'a structure look has no props');
});
