import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { LINES, lineMesh, createLineSprites } from '../../../src/presentation/models/index.js';
import { BAKES, bakeScale } from '../../../src/presentation/models/props.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const zs = M => M.P.filter((_, i) => i % 3 === 2), xs = M => M.P.filter((_, i) => i % 3 === 0);

test('lines: every model a line look names has a builder', () => {
  for (const [theatre, th] of Object.entries(art.theatres)) for (const [id, look] of Object.entries(th.looks)) {
    if (look.class === 'line') for (const m of look.models) assert.ok(LINES[m], `${theatre} ${id}: no builder for ${m}`);
  }
});

test('line meshes stand on the ground, run their length along x, and are the same every time', () => {
  for (const id of Object.keys(LINES)) for (const length of id === 'gatepost' ? [0] : [0.5, 1.5, 4.04]) for (const broken of [false, true]) for (const v of [0, 2]) {
    const M = lineMesh(id, '#808060', { length, broken, v }), z = zs(M), lo = Math.min(...z), hi = Math.max(...z), x = xs(M);
    const tag = `${id} ${length} m${broken ? ' broken' : ''} v${v}`;
    assert.ok(lo <= 0.05 && lo > -0.6, `${tag}: lowest point ${lo.toFixed(2)} m`);
    assert.ok(hi > 0.05 && hi <= 4, `${tag}: ${hi.toFixed(2)} m tall`);
    assert.ok(Math.max(...x) - Math.min(...x) <= length + 2.6, `${tag}: no further than its length (plus posts and fallen debris)`);
  }
  assert.deepEqual(lineMesh('hedge', '#506040', { length: 3, v: 1 }).P, lineMesh('hedge', '#506040', { length: 3, v: 1 }).P);
  assert.notDeepEqual(lineMesh('stone_wall', '#807060', { length: 3 }).P, lineMesh('stone_wall', '#807060', { length: 3, broken: true }).P, 'broken looks different');
  assert.equal(lineMesh('no_such_line', '#808060', { length: 3 }), null);
});

test('bake scale: the smallest bucket at least 1.4× the zoom\'s scale, the largest past it', () => {
  assert.deepEqual([2.7, 5.4, 5.8, 8.2, 11, 16.3].map(bakeScale), [8, 8, 12, 12, 16, 16]);
  for (let s = 1; s < 20; s += 0.5) assert.ok(BAKES.includes(bakeScale(s)));
});

test('line sprites: baked once per angle and zoom bucket, a run turned 180° reuses its frame, gliding bakes nothing new', () => {
  let made = 0;
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const makeCanvas = (w, h) => { made++; return { width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) }; };
  const S = createLineSprites(makeCanvas), drawn = [], ctx = { drawImage: (...a) => drawn.push(a) }, o = { length: 3, scale: 5.4, pitch: 35 };
  assert.equal(S.draw(ctx, 'no_such_line', '#808060', 0, 0, { ...o, angle: 0 }), false);
  assert.ok(S.draw(ctx, 'sandbags', '#8A7A58', 10, 10, { ...o, angle: 30 }));
  const once = made;
  assert.ok(once > 0);
  S.draw(ctx, 'sandbags', '#8A7A58', 10, 10, { ...o, angle: 210 });
  S.draw(ctx, 'sandbags', '#8A7A58', 10, 10, { ...o, angle: 40, bake: false });   // gliding: the 30° frame within reach
  S.draw(ctx, 'sandbags', '#8A7A58', 10, 10, { ...o, angle: 30, scale: 8, bake: false });   // another zoom: the 8 px/m frame, scaled
  assert.equal(made, once, 'no new bake');
  assert.equal(drawn.length, 4);
  const [img, , , w] = drawn[3], [, , , w0] = drawn[0];
  assert.ok(Math.abs(w / w0 - 8 / 5.4) < 0.01 && img === drawn[0][0], 'the same frame drawn bigger');
  S.draw(ctx, 'sandbags', '#8A7A58', 10, 10, { ...o, angle: 30, scale: 8 });
  assert.ok(made > once, 'baking at the new zoom makes its own frame');
});

test('line sprites at the human scale: a run keeps its length on the map, its bags grow with the men', () => {
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const makeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  const drawn = [], ctx = { drawImage: (...a) => drawn.push(a) };
  const o = { length: 6, scale: 8, pitch: 35, angle: 0 };
  createLineSprites(makeCanvas).draw(ctx, 'sandbags', '#8A7A58', 0, 0, o);
  createLineSprites(makeCanvas, { grow: 1.5 }).draw(ctx, 'sandbags', '#8A7A58', 0, 0, o);
  const [[, , , w1, h1], [, , , w2, h2]] = drawn;
  assert.ok(Math.abs(w2 / w1 - 1) < 0.15, `about as long: ${w1} → ${w2}`);
  assert.ok(h2 / h1 > 1.35, `taller and thicker: ${h1} → ${h2}`);
});

test('trench lip (S7): two courses of bags one deep along its length, about knee high', () => {
  for (const length of [1.2, 1.6, 2.4]) {
    const M = lineMesh('trench_lip', '#A89470', { length }), z = zs(M), x = xs(M), y = M.P.filter((_, i) => i % 3 === 1);
    assert.ok(Math.abs(Math.max(...z) - 0.45) < 0.03, `${length} m: ${Math.max(...z).toFixed(2)} m high (two courses)`);
    assert.ok(Math.max(...x) - Math.min(...x) <= length + 0.25 && Math.max(...x) - Math.min(...x) >= length - 0.4, `${length} m: its length`);
    assert.ok(Math.max(...y) - Math.min(...y) < 0.5, 'one bag deep');
  }
});
