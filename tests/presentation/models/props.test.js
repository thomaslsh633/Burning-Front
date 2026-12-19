import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PROPS, propMesh } from '../../../src/presentation/models/index.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));

test('props: every model a prop look names has a builder', () => {
  for (const [theatre, th] of Object.entries(art.theatres)) for (const [id, look] of Object.entries(th.looks)) {
    if (look.class === 'prop') for (const m of look.models) assert.ok(PROPS[m], `${theatre} ${id}: no builder for ${m}`);
  }
});

test('props stand on the ground (no mesh in the air) at a sane height, the same every time', () => {
  for (const id of Object.keys(PROPS)) for (const v of [0, 1, 2]) {
    const M = propMesh(id, '#808060', v), z = M.P.filter((_, i) => i % 3 === 2), lo = Math.min(...z), hi = Math.max(...z);
    assert.ok(lo <= 0.05 && lo > -0.6, `${id} v${v}: lowest point ${lo.toFixed(2)} m`);
    assert.ok(hi > 0.05 && hi <= 20, `${id} v${v}: ${hi.toFixed(2)} m tall`);
  }
  assert.deepEqual(propMesh('palm', '#808060', 1).P, propMesh('palm', '#808060', 1).P);
  assert.equal(propMesh('no_such_prop', '#808060'), null);
});

test('props: snow whitens the faces that look up and leaves the sides', () => {
  const plain = propMesh('crate', '#605850', 0), snowy = propMesh('crate', '#605850', 0, 1), { N, C } = snowy;
  assert.deepEqual(snowy.P, plain.P);
  assert.ok(plain.C.every(c => c === -1), 'no snow: material colours');
  const tri = up => snowy.M.findIndex((_, t) => [0, 3, 6].every(o => up(N[t * 9 + o + 2] / Math.hypot(N[t * 9 + o], N[t * 9 + o + 1], N[t * 9 + o + 2]))));
  assert.ok(C[tri(z => z > 0.95) * 9] > 220, 'a top face is white');
  assert.equal(C[tri(z => Math.abs(z) < 0.05) * 9], -1, 'a side face keeps its colour');
});
