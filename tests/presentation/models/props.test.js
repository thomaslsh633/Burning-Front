import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PROPS, propMesh, createPropSprites } from '../../../src/presentation/models/index.js';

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

test('props at the human scale: the man-made props of terrain.json human_scale grow with the men, plants and rocks do not', () => {
  assert.ok(art.human_scale.length && art.human_scale.every(id => PROPS[id]), 'every listed prop has a builder');
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const makeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  const drawn = [], ctx = { drawImage: (...a) => drawn.push(a) };
  const o = { scale: 8, pitch: 35, angle: 0 };
  for (const id of ['crate', 'boulder']) {
    createPropSprites(makeCanvas).draw(ctx, id, '#8A7A58', 0, 0, 0, o);
    createPropSprites(makeCanvas, { grow: 1.5, grown: art.human_scale }).draw(ctx, id, '#8A7A58', 0, 0, 0, o);
  }
  const [[, , , c1], [, , , c2], [, , , b1], [, , , b2]] = drawn;
  assert.ok(c2 / c1 > 1.3, `the crate bigger (1.5×, less the sprite's fixed margin): ${c1} → ${c2}`);
  assert.equal(b2, b1, 'the boulder unchanged');
});
