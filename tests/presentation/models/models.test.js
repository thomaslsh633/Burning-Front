import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, project, createModels } from '../../../src/presentation/models/index.js';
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

test('bake: true scale (side view as long as the hull, end-on as wide), back faces dropped, far faces first, lit from the upper left', () => {
  const m = build(sherman, OLIVE), s = 10;
  const side = project(m.hull, 0, 35, s), end = project(m.hull, 90, 35, s);
  assert.ok(Math.abs(extent(side).w - sherman.length * s) < 0.5, `side ${extent(side).w}`);
  assert.ok(Math.abs(extent(end).w - sherman.width * s) < 0.5, `end ${extent(end).w}`);
  assert.ok(side.length < m.hull.length, 'back faces culled');
  const top = project(m.hull, 45, 35, s);
  assert.ok(top.every((f, i) => i === 0 || f.depth >= top[i - 1].depth), 'painted back to front');
  const shades = new Set(top.map(f => f.fill));
  assert.ok(shades.size > 3, 'faces shade by their turn to the light');
  assert.deepEqual(m.pivot, [sherman.turret.x, 0, sherman.height - sherman.turret.height]);
});

test('renderer: a unit with a model is drawn as it, facing and turret on screen; the cache bakes each frame once', () => {
  const s0 = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
    units: [{ team: 'blue', sbps: 'sherman_us', pos: { c: 5, r: 5 }, facing: 1 }] }, data);
  const s = { ...s0, units: { ...s0.units, u1: { ...s0.units.u1, turretFacing: 2 } }, match: { ...s0.match, side: 'blue', turn: 1 } };
  globalThis.Path2D ??= class {};   // banner icons (browser API)
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
  const drawn = [];
  const models = { has: sq => sq === 'sherman_us', draw: (c, u, faction, x, y, o) => drawn.push({ id: u.id, faction, angle: o.angle, turret: o.turret }) };
  const view = createRenderer(22, { yaw: 45, models });
  view.fit(s.map.cols, s.map.rows);
  view.draw(ctx, s, { selected: null }, data);
  assert.deepEqual(drawn, [{ id: 'u1', faction: 'american', angle: 105, turret: 165 }]);
  let baked = 0;
  const canvas = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  const real = createModels(art, (w, h) => { baked++; return { ...canvas(), width: w, height: h }; });
  for (let i = 0; i < 3; i++) real.draw(ctx, s.units.u1, 'american', 0, 0, { angle: 105, turret: 165, scale: 5, pitch: 35 });
  assert.equal(baked, 2, 'hull and turret baked once each');
});
