import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createGround, groundField, hexOfPoint, lookOf, hexRgb } from '../../../src/presentation/terrain/index.js';
import { createRenderer } from '../../../src/presentation/render/index.js';
import { neighbour } from '../../../src/logic/hex/index.js';
import { testMatch } from '../../helpers/match.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const ROOT3 = Math.sqrt(3), centreOf = ({ c, r }) => [ROOT3 * (c + (r & 1) / 2), 1.5 * r];
const fakeCanvas = (width, height) => {
  const g = { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), putImageData: img => { c.image = img; c.puts++; }, strokes: [] };
  const c = { width, height, puts: 0, getContext: () => new Proxy(g, { get: (o, k) => (k in o ? o[k] : k === 'stroke' ? () => o.strokes.push(o.strokeStyle) : () => {}), set: (o, k, v) => { o[k] = v; return true; } }) };
  return c;
};

/** A canvas whose 2D context keeps real pixels (getImageData / putImageData of a rect); strokes draw nothing. */
const pixelCanvas = (width, height) => {
  const buf = new Uint8ClampedArray(width * height * 4), row = (x, y) => 4 * (y * width + x);
  const g = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getImageData: (x, y, w, h) => { const data = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) data.set(buf.subarray(row(x, y + j), row(x + w, y + j)), 4 * j * w); return { data, width: w, height: h }; },
    putImageData: (img, x, y) => { for (let j = 0; j < img.height; j++) buf.set(img.data.subarray(4 * j * img.width, 4 * (j + 1) * img.width), row(x, y + j)); },
  };
  return { width, height, buf, getContext: () => new Proxy(g, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }) };
};

test('a crater a shell digs in play is shaded into the painted ground in place, as the map\'s own would look; another match on the map repaints without it', () => {
  const { state, data } = testMatch([], { cols: 8, rows: 6 });
  const ground = createGround(art, pixelCanvas, { pxPerRadius: 8 }), img = ground.imageFor(state, data), before = img.canvas.buf.slice();
  const dug = { ...state, map: { ...state.map, changes: { ...state.map.changes, hexes: { '3,2': { object: 'crater' } } } } };
  assert.equal(ground.imageFor(dug, data), img, 'the same image, shaded in place');
  const W = img.canvas.width, [x, y] = centreOf({ c: 3, r: 2 }), changed = [];
  for (let p = 0; p < W * img.canvas.height; p++) if ([0, 1, 2].some(i => before[4 * p + i] !== img.canvas.buf[4 * p + i])) changed.push(p);
  assert.ok(changed.length > 20, 'the bowls darken the ground');
  assert.ok(changed.every(p => Math.hypot(img.u0 + ((p % W) + 0.5) / img.k - x, img.v0 + (Math.floor(p / W) + 0.5) / img.k - y) < 1), 'only inside its hex');
  const fresh = createGround(art, pixelCanvas, { pxPerRadius: 8 }).imageFor(dug, data);
  assert.ok(img.canvas.buf.every((v, i) => Math.abs(v - fresh.canvas.buf[i]) <= 2), 'as a crater the map placed there would look');
  assert.deepEqual([...ground.imageFor(state, data).canvas.buf], [...before], 'a match without it: painted clean');
});

test('a world point resolves to the odd-r hex around it, and across edge d to neighbour d', () => {
  for (const h of [{ c: 0, r: 0 }, { c: 3, r: 1 }, { c: 4, r: 2 }, { c: 7, r: 5 }]) {
    const [x, y] = centreOf(h);
    assert.deepEqual(hexOfPoint(x, y), h);
    for (let d = 0; d < 6; d++) {
      const a = (d * Math.PI) / 3, inside = 0.8, past = 0.95;   // edge d's normal; the apothem is √3/2 ≈ 0.866
      assert.deepEqual(hexOfPoint(x + inside * Math.cos(a), y + inside * Math.sin(a)), h, `inside edge ${d}`);
      assert.deepEqual(hexOfPoint(x + past * Math.cos(a), y + past * Math.sin(a)), neighbour(h, d), `past edge ${d}`);
    }
  }
});

test('a dune (S8) is ground: the dune look painted on its hex, its mound in the surface, no props; none in Italy', () => {
  const { state, data } = testMatch([], { cols: 8, rows: 6, terrain: { '3,2': { ground: 'desert', object: 'dune' }, '6,4': { ground: 'desert' } } });
  const ground = createGround(art, fakeCanvas, { pxPerRadius: 6 }), img = ground.imageFor(state, data), look = lookOf(art, 'north_africa', 'dune');
  assert.equal(look.class, 'ground'); assert.equal(look.models, undefined, 'no dune meshes');
  const [x, y] = centreOf({ c: 3, r: 2 }), i = Math.floor((x - img.u0) * img.k), j = Math.floor((y - img.v0) * img.k), o = 4 * (j * img.canvas.width + i);
  assert.ok([...img.canvas.image.data.slice(o, o + 3)].every((p, k) => Math.abs(p - hexRgb(look.colour)[k]) <= 0.12 * 255), 'the dune look\'s sand');
  const surface = ground.surfaceOf(state, data);
  assert.ok(surface.at(x, y) > 0.8 * look.rise && surface.at(...centreOf({ c: 6, r: 4 })) === 0, 'the mound: about the look\'s rise, level ground elsewhere');
  assert.deepEqual(ground.propsAt(state, data, { c: 3, r: 2 }, 'dune'), []);
  const italy = { ...data, maps: { ...data.maps, test: { ...data.maps.test, theatre: 'italy' } } };
  assert.equal(createGround(art, fakeCanvas, { pxPerRadius: 6 }).surfaceOf(state, italy).flat, true, 'Italy has no dunes: no mound');
});

const TONES = { dry: [200, 190, 140], soil: [100, 80, 60], leaf: [50, 80, 40] };

test('a hex reads as its own ground at its centre, and the border between two grounds is blended, never one jump', () => {
  const A = [200, 150, 100], B = [100, 120, 140], hexAt = c => ({ rgb: c < 4 ? A : B, surface: 'plain' });
  const field = groundField({ cols: 8, rows: 6, hexAt, tones: TONES, seed: 3 });
  for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {   // warp ≤ 0.5 radius and jitter 0.35 stay inside the 0.87 apothem
    const [x, y] = centreOf({ c, r }), p = field(x, y), own = c < 4 ? A : B, k = p[0] / own[0];
    assert.ok(k > 0.8 && k < 1.2 && p.every((v, i) => Math.abs(v / own[i] - k) < 1e-9), `hex ${c},${r}: tone ${k}`);
  }
  for (const y of [0, 1.5, 3, 4.5, 6]) {   // walk across the border: a hard edge would jump the whole difference (100) at once
    let last = null, worst = 0, mixed = 0;
    for (let x = 4; x < 10; x += 0.01) {
      const p = field(x, y), t = (p[2] - A[2]) / (B[2] - A[2]);
      if (t > 0.15 && t < 0.85) mixed++;
      if (last) worst = Math.max(worst, Math.abs(p[2] - last[2])); last = p;
    }
    assert.ok(worst < 70 && mixed > 5, `row y ${y}: step ${worst.toFixed(1)}, ${mixed} mixed points`);
  }
});

test('one plain ground everywhere stays within the macro tone and grain of its colour', () => {
  const C = [160, 133, 96], field = groundField({ cols: 10, rows: 10, hexAt: () => ({ rgb: C, surface: 'plain' }), tones: TONES, seed: 9 });
  for (let i = 0; i < 400; i++) {
    const p = field((i * 7.31) % 18, (i * 3.77) % 15), k = p[0] / C[0];
    assert.ok(k > 0.8 && k < 1.2, `tone ${k}`);
    assert.ok(Math.abs(p[1] / C[1] - k) < 1e-9 && Math.abs(p[2] / C[2] - k) < 1e-9, 'tone keeps the hue');
  }
});

test('surfaces (v214): meadow mixes in dry patches, vine rows leaf and soil, a bank facing the light over water is lit', () => {
  const C = [130, 140, 90], sample = surface => { const f = groundField({ cols: 12, rows: 12, hexAt: () => ({ rgb: C, surface }), tones: TONES, seed: 5 }); return Array.from({ length: 900 }, (_, i) => f(2 + (i % 30) * 0.6, 2 + Math.floor(i / 30) * 0.5)); };
  const toward = (p, q) => { const d = C.map((x, i) => q[i] - x), t = p.reduce((s, x, i) => s + (x - C[i]) * d[i], 0) / d.reduce((s, x) => s + x * x, 0); return t; };
  assert.ok(sample('meadow').some(p => toward(p, TONES.dry) > 0.5) && sample('plain').every(p => toward(p, TONES.dry) < 0.4), 'dry patches only on meadow (tone alone moves ≤ 0.3)');
  const vine = sample('vine_rows');
  assert.ok(vine.some(p => toward(p, TONES.leaf) > 0.5) && vine.some(p => toward(p, TONES.soil) > 0.5), 'leaf rows over soil');
  const W = [60, 90, 110], land = { rgb: C, surface: 'plain' }, opts = { cols: 10, rows: 6, tones: TONES, seed: 2 };
  const dry = groundField({ ...opts, hexAt: () => land }), lake = groundField({ ...opts, hexAt: c => (c < 4 ? { rgb: W, surface: 'deep_water' } : land) });
  const ratios = [];   // pure land points: the same pixel with and without the lake to the west (toward the light)
  for (let y = 1.5; y < 7.5; y += 0.05) for (let x = 6; x < 12; x += 0.05) { const p = lake(x, y), q = dry(x, y); if (Math.abs(p[2] / p[0] - C[2] / C[0]) < 1e-9) ratios.push(p[0] / q[0]); }
  assert.ok(Math.min(...ratios) > 1 - 1e-9 && Math.max(...ratios) > 1.08, `relief: the bank facing the light is lit, ${Math.max(...ratios).toFixed(3)}`);
});

test('looks come from the map theatre (default when it names none); a theatre without the id gives none', () => {
  assert.equal(lookOf(art, undefined, 'desert').colour, art.theatres.north_africa.looks.desert.colour);
  assert.equal(lookOf(art, 'italy', 'desert'), null);
  assert.equal(lookOf(art, 'italy', 'plains').colour, art.theatres.italy.looks.plains.colour);
});

test('effects by ground (T7): the theatre kind, its water and mud, winter snow and slush roads, with the theatre colours', () => {
  const { state, data } = testMatch([], { cols: 6, rows: 4, terrain: { '1,1': { ground: 'deep_water' }, '2,1': { ground: 'mud' }, '3,1': { ground: 'road' } } });
  const ground = createGround(art, fakeCanvas), inTheatre = theatre => ({ ...data, maps: { ...data.maps, test: { ...data.maps.test, theatre } } });
  const kinds = theatre => ['0,0', '1,1', '2,1', '3,1'].map(k => { const [c, r] = k.split(',').map(Number); return ground.effectAt(state, inTheatre(theatre), { c, r }).kind; });
  assert.deepEqual(kinds('north_africa'), ['dust', 'water', 'dust', 'dust']);
  assert.deepEqual(kinds('italy'), ['dust', 'water', 'mud', 'dust']);
  assert.deepEqual(kinds('winter'), ['snow', 'water', 'mud', 'mud']);
  const fx = ground.effectAt(state, inTheatre('winter'), { c: 0, r: 0 });
  assert.deepEqual([fx.earth, fx.dust], [art.theatres.winter.effects.earth, art.theatres.winter.effects.dust]);
});

test('the ground image: one per map, shared by every camera, and lined up with the view at any turn and zoom', () => {
  const { state, data } = testMatch([], { cols: 6, rows: 4, terrain: { '2,1': { ground: 'desert' }, '3,2': { ground: 'road' }, '4,2': { elev: 1 } } });
  const ground = createGround(art, fakeCanvas, { pxPerRadius: 6 }), img = ground.imageFor(state, data);
  assert.equal(ground.imageFor(state, data), img, 'cached per map');
  assert.equal(img.canvas.puts, 1);
  const pixelOf = ([x, y]) => [Math.floor((x - img.u0) * img.k), Math.floor((y - img.v0) * img.k)];
  const rgbAt = h => { const [i, j] = pixelOf(centreOf(h)), o = 4 * (j * img.canvas.width + i); return [...img.canvas.image.data.slice(o, o + 3)]; };
  const close = (p, hex) => p.every((x, i) => Math.abs(x - hexRgb(hex)[i]) <= 0.12 * 255);
  assert.ok(close(rgbAt({ c: 2, r: 1 }), art.theatres.north_africa.looks.desert.colour), 'desert');
  assert.ok(close(rgbAt({ c: 3, r: 2 }), art.theatres.north_africa.looks.plains.colour), 'a road lies on the default ground until T2');
  const surface = ground.surfaceOf(state, data);
  assert.equal(ground.surfaceOf(state, data), surface, 'surface cached per map');
  assert.ok(surface.at(...centreOf({ c: 4, r: 2 })) > surface.at(...centreOf({ c: 1, r: 1 })) && surface.max === 1, 'the raised hex: a rise in the surface');
  for (const [yaw, zoom] of [[45, 1], [105, 0.5], [285, 3]]) {   // the image's pixel under a hex centre lands on the view's centre of it
    const view = createRenderer(22 * zoom, { yaw, ground }); view.fit(6, 4);
    let tf = null;
    const ctx = new Proxy({ canvas: { width: 900, height: 600 } }, {
      get: (o, k) => (k in o ? o[k] : k === 'transform' ? (...a) => { tf ??= a; } : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({})),
      set: (o, k, v) => { o[k] = v; return true; },
    });
    view.draw(ctx, state, { selected: null }, data);
    const h = { c: 2, r: 1 }, [x, y] = centreOf(h), i = (x - img.u0) * img.k, j = (y - img.v0) * img.k;
    const p = { x: tf[0] * i + tf[2] * j + tf[4], y: tf[1] * i + tf[3] * j + tf[5] }, q = view.centre(h);
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-6, `yaw ${yaw} zoom ${zoom}`);
  }
});

test('an object look with a surface paints its hex: a forest is forest floor in the forest colour, a bush stays the ground', () => {
  const { state, data } = testMatch([], { cols: 8, rows: 6, terrain: { '3,2': { object: 'forest' }, '5,3': { object: 'bush' } } });
  const ground = createGround(art, fakeCanvas, { pxPerRadius: 6 }), img = ground.imageFor(state, data), looks = art.theatres.north_africa.looks;
  const rgbAt = h => { const [x, y] = centreOf(h), o = 4 * (Math.floor((y - img.v0) * img.k) * img.canvas.width + Math.floor((x - img.u0) * img.k)); return [...img.canvas.image.data.slice(o, o + 3)]; };
  const near = (p, hex) => { const q = hexRgb(hex), k = p[0] / q[0]; return k > 0.75 && k < 1.25 && p.every((x, i) => Math.abs(x / q[i] - k) < 0.08); };
  assert.equal(looks.forest.surface, 'forest');
  assert.ok(near(rgbAt({ c: 3, r: 2 }), looks.forest.colour), 'forest floor');
  assert.ok(near(rgbAt({ c: 5, r: 3 }), looks.plains.colour), 'a bush has no surface: its ground shows');
});
