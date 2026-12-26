import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { propsOf } from '../../../src/presentation/terrain/index.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const ROOT3 = Math.sqrt(3), hexes = Array.from({ length: 60 }, (_, i) => ({ c: i % 10, r: Math.floor(i / 10) }));

test('prop placement: per_hex instances of the look\'s models, spread over the hex, turned by 60° (or the look\'s turn), variant 0–2', () => {
  for (const [theatre, th] of Object.entries(art.theatres)) for (const [id, look] of Object.entries(th.looks)) {
    if (look.class !== 'prop' || look.rows) continue;   // a grove: next test
    for (const h of hexes) {
      const ps = propsOf(h, look, 7), x0 = ROOT3 * (h.c + (h.r & 1) / 2), y0 = 1.5 * h.r;
      assert.ok(ps.length >= look.per_hex[0] && ps.length <= look.per_hex[1], `${theatre} ${id}: ${ps.length} props`);
      if (ps.length >= 4) assert.ok(Math.max(...ps.map(p => Math.hypot(p.u - x0, p.v - y0))) > 0.6, `${theatre} ${id}: out toward the edge, no clump in the middle`);
      if (ps.length === 1) assert.ok(Math.hypot(ps[0].u - x0, ps[0].v - y0) > 0.4, `${theatre} ${id}: a lone prop stands off the middle`);
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) assert.ok(Math.hypot(ps[i].u - ps[j].u, ps[i].v - ps[j].v) > 0.2, `${theatre} ${id}: spaced`);
      for (const p of ps) {
        assert.ok(look.models.includes(p.model), `${theatre} ${id}: ${p.model}`);
        assert.ok(Math.hypot(p.u - x0, p.v - y0) <= 0.83, `${theatre} ${id}: inside the hex (edge 0.87)`);
        assert.ok((look.turn != null ? p.turn === look.turn : p.turn % 60 === 0) && p.turn >= 0 && p.turn < 360 && [0, 1, 2].includes(p.variant));
      }
    }
  }
});

test('a grove (look.rows): one lattice across the map, every tree in exactly the hex its spot falls in, rows unbroken', () => {
  const look = art.theatres.italy.looks.olive_grove, R_M = 7 / ROOT3, all = hexes.flatMap(h => propsOf(h, look, 7).map(p => ({ ...p, h })));
  const n = all.length / hexes.length, density = (2.598 * R_M * R_M) / (look.rows[0] * look.rows[1]);
  assert.ok(Math.abs(n - density) < 0.25, `${n.toFixed(2)} trees a hex, the spacing gives ${density.toFixed(2)}`);
  for (const p of all) {
    const x0 = ROOT3 * (p.h.c + (p.h.r & 1) / 2), y0 = 1.5 * p.h.r;
    assert.ok(Math.hypot(p.u - x0, p.v - y0) <= 1.0001, 'inside its hex');
    assert.ok(look.models.includes(p.model) && p.turn % 60 === 0 && [0, 1, 2].includes(p.variant));
  }
  // no tree twice: neighbouring hexes never share a spot, and two trees stand at least most of a step apart
  const near = (a, b) => Math.hypot(a.u - b.u, a.v - b.v) * R_M;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(near(all[i], all[j]) > look.rows[0] * 0.6, 'spaced');
  // along the rows (turn 30°) the trees line up: each one's offset across its row is near a multiple of the row gap
  const t = (look.turn * Math.PI) / 180;
  for (const p of all) { const across = (-p.u * Math.sin(t) + p.v * Math.cos(t)) * R_M / look.rows[1]; assert.ok(Math.abs(across - Math.round(across)) <= 0.05, 'on a row'); }
  assert.deepEqual(propsOf(hexes[5], look, 7), propsOf(hexes[5], look, 7), 'seeded');
});

test('prop placement is seeded: the same hex and map give the same props, another map others', () => {
  const look = art.theatres.italy.looks.forest, h = { c: 4, r: 5 };
  assert.deepEqual(propsOf(h, look, 7), propsOf(h, look, 7));
  assert.notDeepEqual(hexes.map(x => propsOf(x, look, 7)), hexes.map(x => propsOf(x, look, 8)));
  assert.deepEqual(propsOf(h, null, 7), []);
  assert.deepEqual(propsOf(h, art.theatres.italy.looks.house, 7), [], 'a structure look has no props');
});
