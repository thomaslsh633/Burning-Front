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

test('a hex reads as its own ground at its centre, and the border between two grounds has no seam', () => {
  const A = [200, 150, 100], B = [100, 120, 140], field = groundField({ cols: 8, rows: 6, colourAt: c => (c < 4 ? A : B), seed: 3 });
  const near = (p, q, tol) => p.every((x, i) => Math.abs(x - q[i]) <= tol);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {   // warp ≤ 0.2 radius, band 0.15: the middle is never blended
    const [x, y] = centreOf({ c, r });
    assert.ok(near(field(x, y), c < 4 ? A : B, 0.12 * 255), `hex ${c},${r}`);
  }
  for (const y of [0, 1.5, 3, 4.5, 6]) {   // walk across the border: a seam would jump the whole difference (100) at once
    let last = null, worst = 0;
    for (let x = 4; x < 10; x += 0.01) { const p = field(x, y); if (last) worst = Math.max(worst, ...p.map((v, i) => Math.abs(v - last[i]))); last = p; }
    assert.ok(worst < 25, `row y ${y}: step ${worst.toFixed(1)}`);
  }
});

test('one ground everywhere stays within the macro tint and material noise of its colour', () => {
  const C = [160, 133, 96], field = groundField({ cols: 10, rows: 10, colourAt: () => C, seed: 9 });
  for (let i = 0; i < 400; i++) {
    const p = field((i * 7.31) % 18, (i * 3.77) % 15), k = p[0] / C[0];
    assert.ok(k > 0.9 && k < 1.1, `tone ${k}`);
    assert.ok(Math.abs(p[1] / C[1] - k) < 1e-9 && Math.abs(p[2] / C[2] - k) < 1e-9, 'tint keeps the hue');
  }
});

test('looks come from the map theatre (default when it names none); a theatre without the id gives none', () => {
  assert.equal(lookOf(art, undefined, 'desert').colour, art.theatres.north_africa.looks.desert.colour);
  assert.equal(lookOf(art, 'italy', 'desert'), null);
  assert.equal(lookOf(art, 'italy', 'plains').colour, art.theatres.italy.looks.plains.colour);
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
  assert.ok(ground.faceOf(state, data, { c: 4, r: 2 }).every((x, i) => x < ground.colourOf(state, data, { c: 4, r: 2 })[i] * 0.6), 'cliff face darker');
  for (const [yaw, zoom] of [[45, 1], [105, 0.5], [285, 3]]) {   // the image's pixel under a hex centre lands on the view's centre of it
    const view = createRenderer(22 * zoom, { yaw, ground }); view.fit(6, 4);
    let tf = null;
    const ctx = new Proxy({ canvas: { width: 900, height: 600 } }, {
      get: (o, k) => (k in o ? o[k] : k === 'transform' ? (...a) => { tf ??= a; } : () => ({})),
      set: (o, k, v) => { o[k] = v; return true; },
    });
    view.draw(ctx, state, { selected: null }, data);
    const h = { c: 2, r: 1 }, [x, y] = centreOf(h), i = (x - img.u0) * img.k, j = (y - img.v0) * img.k;
    const p = { x: tf[0] * i + tf[2] * j + tf[4], y: tf[1] * i + tf[3] * j + tf[5] }, q = view.centre(h);
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-6, `yaw ${yaw} zoom ${zoom}`);
  }
});
