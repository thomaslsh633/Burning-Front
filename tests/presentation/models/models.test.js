import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, createModels, Mesh, renderMesh, viewFor, lightFor } from '../../../src/presentation/models/index.js';
import { createRenderer } from '../../../src/presentation/render/index.js';
import { createMatch } from '../../../src/logic/state/index.js';
import { gameData } from '../../helpers/game-data.js';

const data = gameData(), art = data.art, sherman = art.models.m4a1_sherman, OLIVE = art.paints.american;
const extent = polys => { const xs = polys.flatMap(p => p.pts.map(q => q[0])), ys = polys.flatMap(p => p.pts.map(q => q[1])); return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };

test('models: every squad a model names exists; every model has a source and fits its blueprint', () => {
  for (const [id, m] of Object.entries(art.models)) {
    assert.ok(m.source, id);
    for (const sq of m.squads) assert.ok(data.units.sbps[sq], `${id}: ${sq}`);
  }
});

test('bake engine: true scale (side view as long as the hull, end-on as wide), the nearer face wins, lit from the upper left', () => {
  const m = build(sherman, OLIVE), S = 10, view = viewFor(0, (35 * Math.PI) / 180), L = lightFor(0);
  const span = yaw => { const r = renderMesh(m.hull, { yaw, S, ss: 1, W: 120, H: 80, px: 60, py: 50, view, L }); let a = 1e9, b = -1e9;
    for (let k = 0; k < r.BW * r.BH; k++) if (r.img[k * 4 + 3]) { const x = k % r.BW; a = Math.min(a, x); b = Math.max(b, x); } return b - a + 1; };
  assert.ok(Math.abs(span(0) - sherman.length * S) <= 2, `side ${span(0)}`);
  assert.ok(Math.abs(span(Math.PI / 2) - sherman.width * S) <= 2, `end ${span(Math.PI / 2)}`);
  const box = new Mesh(), red = box.mat([200, 0, 0], { noise: 0, dirt: 0 }), blue = box.mat([0, 0, 200], { noise: 0, dirt: 0 });
  box.box(-1, 1, -1, 1, 0, 1, red); box.box(-0.5, 0.5, -0.5, 0.5, 1, 3, blue);   // a tall blue block on a red slab
  const r = renderMesh(box, { yaw: 0, S: 10, ss: 1, W: 60, H: 60, px: 30, py: 45, view, L }), at = (x, y) => [...r.img.slice((y * r.BW + x) * 4, (y * r.BW + x) * 4 + 3)];
  const top = at(30, 45 - Math.round(2.5 * 10 * Math.cos((35 * Math.PI) / 180)));
  assert.ok(top[2] > top[0], `the column's top shows blue, not the slab behind: ${top}`);
  const left = at(23, 40), right = at(37, 40);
  assert.ok(left[2] + left[0] >= right[2] + right[0], 'the face toward the upper-left light is not darker');
  assert.deepEqual(m.pivot, [sherman.turret.x, 0, sherman.height - sherman.turret.height]);
});

test('renderer: a unit with a model is drawn as it, facing and turret on screen; the cache bakes each frame once', () => {
  const s0 = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
    units: [{ team: 'blue', sbps: 'sherman_us', pos: { c: 5, r: 5 }, facing: 1 }] }, data);
  const s = { ...s0, units: { ...s0.units, u1: { ...s0.units.u1, turretFacing: 2 } }, match: { ...s0.match, side: 'blue', turn: 1 } };
  globalThis.Path2D ??= class {};   // banner icons (browser API)
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
  const drawn = [];
  const models = { startFrame() {}, has: sq => sq === 'sherman_us', draw: (c, u, faction, x, y, o) => drawn.push({ id: u.id, faction, angle: o.angle, turret: o.turret }) };
  const view = createRenderer(22, { yaw: 45, models });
  view.fit(s.map.cols, s.map.rows);
  view.draw(ctx, s, { selected: null }, data);
  assert.deepEqual(drawn, [{ id: 'u1', faction: 'american', angle: 105, turret: 165 }]);
  let baked = 0;
  const canvas = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const real = createModels(art, (w, h) => { baked++; return { ...canvas(), width: w, height: h }; });
  real.draw(ctx, s.units.u1, 'american', 0, 0, { angle: 105, turret: 165, scale: 5, pitch: 35 });
  const bakedAfterFirst = baked;
  for (let i = 0; i < 3; i++) real.draw(ctx, s.units.u1, 'american', 0, 0, { angle: 105, turret: 165, scale: 5, pitch: 35 });
  assert.equal(baked > 0 && baked === bakedAfterFirst, true, 'nothing re-baked after the first draw');
});
