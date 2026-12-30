import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBakeBudget, createBakeQueue, createPropSprites, createModels, createStructureSprites, createLineSprites } from '../../../src/presentation/models/index.js';
import { createRenderer } from '../../../src/presentation/render/index.js';
import { createMatch } from '../../../src/logic/state/index.js';
import { gameData } from '../../helpers/game-data.js';

const data = gameData(), art = data.art;
globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
const makeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4), addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) }) });
const clock = ms => { let t = 0; return () => (t += ms); };   // every bake takes `ms`

test('createBakeBudget: the first bake of a frame always runs; past the budget the rest are refused until the next frame', () => {
  const b = createBakeBudget({ ms: 8, now: clock(5) });   // each bake takes 5 ms
  b.startFrame();
  assert.equal(b.bake(() => 'a'), 'a');
  assert.equal(b.bake(() => 'b'), 'b', '5 ms spent: under 8');
  assert.equal(b.pending(), false);
  let ran = false;
  assert.equal(b.bake(() => (ran = true)), undefined, '10 ms spent: refused');
  assert.equal(ran, false, 'a refused bake does not run');
  assert.equal(b.pending(), true);
  b.startFrame();
  assert.equal(b.pending(), false);
  const slow = createBakeBudget({ ms: 8, now: clock(50) });
  slow.startFrame();
  assert.equal(slow.bake(() => 1), 1, 'one bake a frame even when it alone takes longer than the budget');
  const free = createBakeBudget({ ms: Infinity, now: clock(1e6) });
  for (let i = 0; i < 20; i++) assert.equal(free.bake(() => i), i, 'Infinity never refuses');
  assert.equal(free.pending(), false);
});

test('bake budget: props and a tank share it; refused, a prop shows a step already baked (or nothing) and the tank waits, then both finish', () => {
  const bakes = createBakeBudget({ ms: 8, now: clock(50) });   // one bake a frame
  const props = createPropSprites(makeCanvas, { bakes }), models = createModels(art, makeCanvas, data.units, { bakes });
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
    units: [{ team: 'blue', sbps: 'sherman_us', pos: { c: 5, r: 5 } }] }, data);
  let blits = 0;
  const ctx = new Proxy({ drawImage: () => blits++ }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  const prop = angle => props.draw(ctx, 'crate', '#8A7A58', 0, 0, 0, { angle, scale: 8, pitch: 35 });
  const frame = angle => { blits = 0; bakes.startFrame(); prop(angle); models.draw(ctx, s.units.u1, 'american', 0, 0, { angle, scale: 5, pitch: 35 }); return blits; };
  assert.equal(frame(0), 1, 'frame 1: the crate baked, the tank refused (not drawn)');
  assert.equal(bakes.pending(), true);
  let n = 1;
  while (bakes.pending() && n < 10) { frame(0); n++; }
  assert.ok(n <= 4, `crate, tank mesh, hull and turret: one bake a frame (${n} frames)`);
  assert.equal(frame(0), 3, 'crate, hull and turret');
  bakes.startFrame(); bakes.bake(() => 0);   // this frame's budget spent elsewhere
  blits = 0;
  prop(90); models.draw(ctx, s.units.u1, 'american', 0, 0, { angle: 90, scale: 5, pitch: 35 });
  assert.equal(blits, 3, 'turned 90° with no budget left: the crate and the tank at the nearest step already baked');
  assert.equal(bakes.pending(), true);
  const empty = createPropSprites(makeCanvas, { bakes });
  blits = 0;
  assert.equal(empty.draw(ctx, 'boulder', '#8A7A58', 0, 0, 0, { angle: 0, scale: 8, pitch: 35 }), true);
  assert.equal(blits, 0, 'nothing baked yet and refused: nothing drawn, still a prop (no stand-in mark)');
});

test('renderer: a terrain cache drawn while bakes were refused is drawn again next frame, then kept', () => {
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } }, units: [] }, data);
  let refused = true, painted = 0, opened = 0, misses = 0;
  const bakes = { startFrame: () => opened++, missed: () => (refused ? ++misses : misses) };   // each look while refused: one more miss
  const cacheCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({ clearRect: () => painted++ }, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) }) });
  const view = createRenderer(22, { yaw: 45, makeCanvas: cacheCanvas, bakes }), { w, h } = view.fit(s.map.cols, s.map.rows);
  globalThis.Path2D ??= class {};
  const ctx = new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
  view.draw(ctx, s, { selected: null }, data); view.draw(ctx, s, { selected: null }, data);
  assert.equal(painted, 2, 'bakes still refused: the terrain cache drawn again');
  refused = false;
  view.draw(ctx, s, { selected: null }, data); view.draw(ctx, s, { selected: null }, data);
  assert.equal(painted, 3, 'once everything baked: drawn once more, then kept');
  assert.equal(opened, 4, 'each draw opens a bake frame');
});

test('createBakeQueue: a frame\'s misses are posted when it ends, a few at a time, units first; a sprite back wakes the page', () => {
  const posted = [], local = createBakeBudget({ ms: Infinity });
  let woken = 0;
  const q = createBakeQueue({ post: j => posted.push(j.key), wake: () => woken++, local });
  const job = (kind, key) => ({ kind, key });
  const frame = jobs => { q.startFrame(); const got = jobs.map(j => q.bake(() => 'here', j)); q.endFrame(); return got; };
  assert.deepEqual(frame([job('prop', 'p1'), job('prop', 'p2'), job('figure', 'f1'), job('figure', 'f2'), job('figure', 'f3')]), [undefined, undefined, undefined, undefined, undefined]);
  assert.deepEqual(posted, ['f1', 'f2', 'p1'], 'two unit slots, one for the ground\'s things: units first, each in the order asked');
  assert.equal(q.missed(), 5);
  frame([job('figure', 'f1'), job('prop', 'p2')]);
  assert.deepEqual(posted, ['f1', 'f2', 'p1'], 'no slot free: nothing more posted, f1 not posted twice');
  assert.equal(q.terrainNews(), false, 'a prop on its way, none back: drawing the ground\'s things again changes nothing');
  q.receive({ kind: 'figure', key: 'f1', sprite: 'f1 baked there' });
  q.receive({ kind: 'prop', key: 'p1', sprite: 'p1 baked there' });
  assert.equal(woken, 2);
  assert.equal(q.terrainNews(), true, 'a prop came back');
  assert.equal(q.terrainNews(), true, 'and none on its way: its misses must be asked for again');
  assert.deepEqual(frame([job('figure', 'f1'), job('figure', 'f4'), job('prop', 'p1'), job('prop', 'p2')]), ['f1 baked there', undefined, 'p1 baked there', undefined], 'the worker\'s sprites, handed over');
  assert.deepEqual(posted, ['f1', 'f2', 'p1', 'f4', 'p2'], 'f3 is no longer shown: never baked');
  q.receive({ kind: 'prop', key: 'zz', sprite: 'never asked' });
  assert.equal(woken, 2, 'an answer nobody asked for is dropped');
  q.receive({ kind: 'prop', key: 'p2', error: 'Error: no mesh' });
  assert.equal(q.bake(() => 'here', job('prop', 'p2')), 'here', 'a job the worker failed bakes here (its error shows here)');
  assert.equal(q.bake(() => 'no job', undefined), 'no job', 'a bake without a job runs here');
  q.lost();
  assert.equal(q.bake(() => 'here', job('figure', 'f4')), 'here', 'the worker lost: everything bakes here');
  assert.equal(q.bake(() => 'here', job('figure', 'f9')), 'here');
});

test('the bake worker draws what the page would: every job kind through a stand-in worker, the same images in the same places', () => {
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
    units: [{ team: 'blue', sbps: 'sherman_us', pos: { c: 5, r: 5 } }, { team: 'blue', sbps: 'riflemen_us', pos: { c: 6, r: 5 } }, { team: 'red', sbps: 'hmg_mg42_ger', pos: { c: 7, r: 5 } }] }, data);
  const grow = art.infantry.figure_scale;
  // the stand-in worker: its own sprite makers, as bake-worker.js makes them; answers come back through a copy, as postMessage does
  const there = { ...createModels(art, makeCanvas, null, { budget: Infinity }).jobs, ...createPropSprites(makeCanvas).jobs, ...createStructureSprites(makeCanvas, { grow }).jobs, ...createLineSprites(makeCanvas).jobs };
  const inbox = [], q = createBakeQueue({ post: j => inbox.push(structuredClone(j)) });
  const deliver = () => { while (inbox.length) { const j = inbox.shift(), out = there[j.kind](j); q.receive({ kind: j.kind, key: j.key, sprite: out }); } };
  const set = bakes => ({ models: Object.assign(createModels(art, makeCanvas, data.units, { bakes }), { endFrame: bakes.endFrame }), props: createPropSprites(makeCanvas, { grow, grown: art.terrain.human_scale, bakes }),
    structures: createStructureSprites(makeCanvas, { grow, bakes }), lines: createLineSprites(makeCanvas, { grow, bakes }) });
  const scene = (m, ctx) => {
    m.models.startFrame();
    for (const u of Object.values(s.units)) m.models.draw(ctx, u, s.teams[u.team].faction, 100, 100, { angle: 30, scale: 5, pitch: 35 });
    m.props.draw(ctx, 'crate', '#8A7A58', 1, 50, 50, { angle: 40, scale: 8, pitch: 35 });
    m.structures.draw(ctx, 'desert_house_small', '#C8B898', 80, 80, { angle: 30, cells: [[0, 0]], scale: 5.4, pitch: 35 });
    m.lines.draw(ctx, 'sandbags', '#8A7A58', 20, 20, { angle: 10, length: 3, scale: 5.4, pitch: 35 });
  };
  const record = (m, rounds = 1) => {
    let calls = [];
    const ctx = new Proxy({ drawImage: (c, ...a) => calls.push([c.width, c.height, ...a.map(v => Math.round(v * 1000) / 1000)]) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) });
    for (let i = 0; i < rounds; i++) { calls = []; scene(m, ctx); m.models.endFrame?.(); deliver(); }
    return calls;
  };
  const want = record(set(createBakeBudget({ ms: Infinity })));
  assert.ok(want.length >= 10, `the scene draws its sprites (${want.length})`);
  const viaWorker = set(q);
  assert.equal(record(viaWorker).length < want.length, true, 'first frame: sprites still at the worker');
  assert.deepEqual(record(viaWorker, 12), want, 'once they are back (a few jobs out at a time): the same images in the same places');
  assert.equal(inbox.length, 0);
});

test('renderer: with a painted ground, a redraw for props still to bake copies the ground bed instead of painting it again', async () => {
  const { propsOf } = await import('../../../src/presentation/terrain/index.js');
  const { testMatch } = await import('../../helpers/match.js');
  const { state, data: d } = testMatch([], { terrain: { '4,3': { object: 'forest' } } });
  const look = { class: 'prop', colour: '#5E6B45', models: ['oak'], per_hex: [2, 2] };
  let painted = 0, refused = 2, misses = 0;
  const image = {}, ground = { imageFor: () => ({ canvas: image, k: 10, u0: 0, v0: 0 }), lookAt: (s, dd, id) => (id === 'forest' ? look : null), propsAt: (s, dd, h) => propsOf(h, look, 1) };
  const bakes = { startFrame() {}, missed: () => misses };
  const props = { draw: () => { if (refused > 0) misses++; return true; } };   // a prop's bake refused while `refused` > 0
  const drawImage = c => { if (c === image) painted++; };
  const cv = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({ drawImage }, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) }) });
  const view = createRenderer(22, { ground, props, bakes, makeCanvas: cv }), { w, h } = view.fit(12, 10);
  const ctx = new Proxy({ canvas: { width: w, height: h }, drawImage }, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  const frame = () => { view.draw(ctx, state, { selected: null }, d); refused--; };
  frame(); frame(); frame(); frame();
  assert.equal(painted, 1, 'the ground bed painted once, over three terrain passes (two with a prop refused)');
  // the worker's queue: drawn again only when terrainNews() says it could change
  let news = false, passes = 0, ended = 0;
  refused = 99;
  const q = { startFrame() {}, endFrame: () => ended++, missed: () => misses, terrainNews: () => news };
  const v2 = createRenderer(22, { ground, props: { draw: () => { passes++; misses++; return true; } }, bakes: q, makeCanvas: cv });
  v2.fit(12, 10);
  const draw2 = () => v2.draw(ctx, state, { selected: null }, d);
  draw2(); const one = passes;
  draw2(); draw2();
  assert.equal(passes, one, 'nothing came back and a prop is on its way: the props not drawn again');
  news = true; draw2();
  assert.equal(passes, 2 * one, 'a prop came back: drawn again');
  assert.equal(ended, 4, 'each draw ends its frame (the queue posts its misses)');
});

test('bake-worker.js: answers each job as it comes with its sprite as a bitmap, an error as a message', async () => {
  const out = [], ctx2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (o, k, v) => ((o[k] = v), true) });
  globalThis.self = { postMessage: (m, transfer) => out.push({ m, transfer }) };
  globalThis.OffscreenCanvas = class { constructor(w, h) { Object.assign(this, { width: w, height: h }); } getContext() { return ctx2d(); } transferToImageBitmap() { return { bitmap: true, width: this.width, height: this.height }; } };
  try {
    await import('../../../src/presentation/models/bake-worker.js');
    const send = data => self.onmessage({ data });
    send({ init: { art } });
    const f = createModels(art, makeCanvas, data.units, { budget: Infinity }), u = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1,
      teams: { blue: { faction: 'american' }, red: { faction: 'german' } }, units: [{ team: 'blue', sbps: 'riflemen_us', pos: { c: 5, r: 5 } }] }, data).units.u1;
    const { squadFigures } = await import('../../../src/presentation/models/index.js');
    send({ kind: 'prop', key: 'p', id: 'crate', colour: '#8A7A58', v: 0, snow: 0, step: 0, pitch: 35, scale: 8 });
    send({ kind: 'prop', key: 'bad', id: 'no_such_prop', colour: '#8A7A58', v: 0, snow: 0, step: 0, pitch: 35, scale: 8 });
    send({ kind: 'figure', key: 'f', f: squadFigures(u, data.units, art, 'american')[0], dir: 0, pitch: 35 });
    send({ kind: 'shape', key: 's', id: 'm4_sherman', faction: 'american', size: 1 });
    assert.deepEqual(out.map(o => o.m.key), ['p', 'bad', 'f', 's'], 'in the order posted');
    const fig = out[2];
    assert.equal(fig.m.sprite.canvas.bitmap, true);
    assert.equal(fig.transfer[0], fig.m.sprite.canvas, 'the bitmap moved, not copied');
    assert.ok(Number.isFinite(fig.m.sprite.ox) && Number.isFinite(fig.m.sprite.oy));
    assert.equal(out[3].m.sprite.turret, true, 'a shape is plain data: its meshes only as true');
    assert.ok(Array.isArray(out[3].m.sprite.pivot));
    assert.equal(out[0].m.sprite.scale, 8);
    assert.match(out[1].m.error, /\w/, 'a job that throws answers with its error');
    assert.equal(out[1].m.sprite, undefined);
    assert.equal(f.jobs.figure !== undefined, true);
  } finally { delete globalThis.self; delete globalThis.OffscreenCanvas; }
});
