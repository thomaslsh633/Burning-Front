import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { STRUCTURES, PROPS, structureMesh, createStructureSprites } from '../../../src/presentation/models/index.js';
import { inFootprint } from '../../../src/presentation/models/structure-parts.js';
import { blocksOf } from '../../../src/presentation/models/houses.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
// footprints in the model frame (x along the hex axis): one hex, two and three in a row, three in a triangle
const FP = { one: [[0, 0]], two: [[-3.5, 0], [3.5, 0]], row3: [[-7, 0], [0, 0], [7, 0]], tri: [[0, -4.041], [3.5, 2.021], [-3.5, 2.021]] };
const BRIDGES = new Set(['bridge', 'bridge_wadi', 'bailey']);
// map decor drawn as a structure (a jetty): its hex and the one it runs out over, never damaged
const DECOR = new Set(Object.values(art.theatres).flatMap(th => Object.values(th.decor ?? {}).filter(l => l.class === 'structure').flatMap(l => l.models)));
// capture-point masts: one per point hex, never a multi-hex footprint or a ruin
const MASTS = new Set(Object.values(art.theatres).flatMap(th => Object.values(th.points ?? {}).flatMap(l => l.models)));
const verts = M => Array.from({ length: M.P.length / 3 }, (_, i) => [M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]]);

test('structures: every model a structure look names has a builder, in every theatre', () => {
  for (const [theatre, th] of Object.entries(art.theatres)) for (const [kind, look] of Object.entries(th.looks)) {
    if (look.class !== 'structure') continue;
    for (const m of look.models ?? Object.values(look.by_faction).flat()) assert.ok(STRUCTURES[m], `${theatre} ${kind}: no builder for ${m}`);
  }
  for (const [theatre, th] of Object.entries(art.theatres)) for (const [kind, look] of Object.entries(th.decor ?? {}))
    for (const m of look.models) assert.ok((look.class === 'prop' ? PROPS : STRUCTURES)[m], `${theatre} decor ${kind}: no ${look.class} builder for ${m}`);
  assert.equal(structureMesh('no_such_building', '#C8B898'), null);
});

test('structures: a jetty runs from its hex out over the next (+x), at the water line, posts into the water', () => {
  assert.ok(DECOR.has('jetty'));
  const cells = [[0, 0], [7, 0]];
  for (const id of DECOR) {
    const P = verts(structureMesh(id, '#80684C', { cells })), z = P.map(p => p[2]);
    assert.ok(Math.min(...z) >= -0.45 && Math.min(...z) <= 0.05 && Math.max(...z) <= 3, `${id}: z ${Math.min(...z).toFixed(2)}…${Math.max(...z).toFixed(2)}`);
    for (const [x, y] of P) assert.ok(inFootprint(cells, x, y, -0.45), `${id}: (${x.toFixed(2)}, ${y.toFixed(2)}) outside its two hexes`);
    assert.ok(Math.max(...P.map(p => p[0])) > 9, `${id}: reaches out over the water hex`);
  }
});

test('structures: every capture-point mast has a builder, stands on the ground and stays within its hex', () => {
  assert.ok(MASTS.size > 0);
  for (const id of MASTS) for (const v of [0, 1, 2]) {
    assert.ok(STRUCTURES[id], `no builder for ${id}`);
    const P = verts(structureMesh(id, '#9C9488', { cells: FP.one, state: 'intact', v })), z = P.map(p => p[2]);
    assert.ok(Math.min(...z) <= 0.05 && Math.min(...z) >= -0.1, `${id}: lowest point ${Math.min(...z).toFixed(2)} m`);
    assert.ok(Math.max(...z) <= 14, `${id}: ${Math.max(...z).toFixed(2)} m tall`);
    for (const [x, y] of P) assert.ok(inFootprint(FP.one, x, y, -0.45), `${id}: (${x.toFixed(2)}, ${y.toFixed(2)}) outside its hex`);
  }
});

test('structure meshes stand on the ground and fill their footprint; a ruin is low rubble; a bridge reaches its banks', () => {
  for (const id of Object.keys(STRUCTURES)) for (const [fn, cells] of Object.entries(FP)) for (const state of ['intact', 'damaged', 'ruin']) for (const v of [0, 1, 2]) {
    if (MASTS.has(id) || DECOR.has(id) || BRIDGES.has(id) && fn === 'tri') continue;   // a bridge's footprint is a line
    const P = verts(structureMesh(id, '#C8B898', { cells, state, v })), z = P.map(p => p[2]), lo = Math.min(...z), hi = Math.max(...z), tag = `${id} ${fn} ${state} v${v}`;
    assert.ok(lo <= 0.05 && lo >= (BRIDGES.has(id) ? -0.45 : -0.1), `${tag}: lowest point ${lo.toFixed(2)} m`);
    assert.ok(hi <= (state === 'ruin' ? 3.3 : 12), `${tag}: ${hi.toFixed(2)} m tall`);
    if (BRIDGES.has(id)) { assert.ok(P.every(([x, y]) => inFootprint(cells, x, y, -1) || Math.abs(y) <= 3.5 && Math.abs(x) <= Math.max(...cells.map(c => Math.abs(c[0]))) + 4.6), `${tag}: no further than the banks`); continue; }
    // a straight wall over the zigzag where two hexes meet, a beam end: 0.45 m; a palm's crown overhangs
    for (const [x, y, zz] of P) assert.ok(inFootprint(cells, x, y, zz < 4 ? -0.45 : -1.8), `${tag}: (${x.toFixed(2)}, ${y.toFixed(2)}, ${zz.toFixed(2)}) outside its hexes`);
  }
});

test('houses: a footprint splits into the band two offset rows share and the row ends it leaves, all on the hexes', () => {
  const one = blocksOf(FP.one), tri = blocksOf(FP.tri), two = blocksOf(FP.two);
  assert.deepEqual(one, { bands: [], strips: [{ x0: -2.6, x1: 2.6, y0: -1.95, y1: 1.95 }] });
  assert.equal(two.bands.length, 0); assert.equal(two.strips.length, 1); assert.ok(Math.abs(two.strips[0].x1 - two.strips[0].x0 - 12.2) < 1e-9);
  assert.equal(tri.bands.length, 1); assert.equal(tri.strips.length, 2);
  const [b] = tri.bands; assert.ok(b.x1 - b.x0 > 6.8 && b.y1 - b.y0 > 9.9, 'a 7 × 10 m block over the triangle');
  for (const r of [...tri.bands, ...tri.strips]) for (const x of [r.x0, r.x1]) for (const y of [r.y0, r.y1]) assert.ok(inFootprint(FP.tri, x, y, -0.01), `corner (${x}, ${y}) on the hexes`);
  const barn = structureMesh('barn', '#A8664A', { cells: FP.two, state: 'ruin' }), z = barn.P.filter((_, i) => i % 3 === 2);
  assert.ok(Math.max(...z) < 3.3, 'an open barn falls to pillar stumps');
});

test('structure meshes: the same every time, a variant and each stage look different', () => {
  const o = { cells: FP.two, v: 1 }, P = s => structureMesh('desert_house', '#C8B898', { ...o, state: s }).P;
  assert.deepEqual(P('intact'), P('intact'));
  assert.notDeepEqual(P('intact'), P('damaged'));
  assert.notDeepEqual(P('damaged'), P('ruin'));
  assert.notDeepEqual(structureMesh('desert_house_small', '#C8B898', { v: 0 }).P, structureMesh('desert_house_small', '#C8B898', { v: 2 }).P);
  for (const id of Object.keys(STRUCTURES)) { const M = structureMesh(id, '#C8B898', { cells: FP.two, state: 'ruin', v: 2 }); assert.ok(M.M.every(i => M.mats[i]), `${id}: a triangle without its material`); }
});

test('structure sprites: baked once per angle, footprint and stage; gliding bakes nothing new', () => {
  let made = 0;
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const makeCanvas = (w, h) => { made++; return { width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) }; };
  const S = createStructureSprites(makeCanvas), drawn = [], ctx = { drawImage: (...a) => drawn.push(a) }, o = { cells: FP.one, scale: 5.4, pitch: 35 };
  assert.equal(S.has('tent_hq'), true); assert.equal(S.has('no_such_building'), false);
  assert.equal(S.draw(ctx, 'no_such_building', '#C8B898', 0, 0, { ...o, angle: 0 }), false);
  assert.ok(S.draw(ctx, 'desert_house_small', '#C8B898', 10, 10, { ...o, angle: 30 }));
  const once = made;
  assert.ok(once > 0);
  S.draw(ctx, 'desert_house_small', '#C8B898', 10, 10, { ...o, angle: 30.3 });
  S.draw(ctx, 'desert_house_small', '#C8B898', 10, 10, { ...o, angle: 40, bake: false });   // gliding: the 30° frame within reach
  assert.equal(made, once, 'no new bake');
  assert.equal(drawn.length, 3);
  S.draw(ctx, 'desert_house_small', '#C8B898', 10, 10, { ...o, angle: 30, state: 'ruin' });
  assert.ok(made > once, 'a ruin is its own frame');
});

test('structure sprites at the human scale: a building keeps its footprint and grows upward; bridges keep their decks level with the banks', () => {
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const makeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  const drawn = [], ctx = { drawImage: (...a) => drawn.push(a) };
  const o = { cells: FP.one, scale: 8, pitch: 35, angle: 0 };
  for (const id of ['desert_house_small', 'bridge']) {
    createStructureSprites(makeCanvas).draw(ctx, id, '#C8B898', 0, 0, o);
    createStructureSprites(makeCanvas, { grow: 1.5 }).draw(ctx, id, '#C8B898', 0, 0, o);
  }
  const [[, , , w1, h1], [, , , w2, h2], [, , , bw1, bh1], [, , , bw2, bh2]] = drawn;
  assert.ok(w2 / w1 < 1.2, `the house about as wide (its longer shadow aside): ${w1} → ${w2}`);
  assert.ok(h2 / h1 > 1.2, `and taller: ${h1} → ${h2}`);
  assert.deepEqual([bw2, bh2], [bw1, bh1], 'the bridge unchanged');
});
