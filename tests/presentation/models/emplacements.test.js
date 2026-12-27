import test from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../../helpers/game-data.js';
import { createMatch } from '../../../src/logic/state/index.js';
import { createRenderer } from '../../../src/presentation/render/index.js';
import { Mesh, build, bakeSprite, createModels, EMPLACEMENTS, WORKS } from '../../../src/presentation/models/index.js';

const data = gameData(), art = data.art, works = Object.entries(art.models).filter(([, m]) => m.class === 'structure');
const verts = M => Array.from({ length: M.P.length / 3 }, (_, i) => [M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]]);
const PITCH = (35 * Math.PI) / 180, APO = 3.5 / art.infantry.figure_scale;   // the map's view; a hex's flat-to-centre in model metres at the human scale
const inHex = ([x, y], m = 0) => [0, 60, 120].every(d => Math.abs(x * Math.cos((d * Math.PI) / 180) + y * Math.sin((d * Math.PI) / 180)) <= APO - m);
const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (o, k, v) => ((o[k] = v), true) }) });

/** Groups of triangles that share corners, joined where their boxes touch (2 cm); → each group's lowest z and whether it reaches the ground through the others. */
function grounded(M) {
  const n = M.M.length, up = Array.from({ length: n }, (_, i) => i), find = i => (up[i] === i ? i : (up[i] = find(up[i]))), join = (a, b) => { up[find(a)] = find(b); };
  const seen = new Map();
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3, key = [0, 1, 2].map(e => Math.round(M.P[i + e] * 1e4)).join(); if (seen.has(key)) join(t, seen.get(key)); else seen.set(key, t); }
  const box = new Map();
  for (let t = 0; t < n; t++) { const r = find(t), b = box.get(r) ?? [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < 3; k++) for (let e = 0; e < 3; e++) { const v = M.P[t * 9 + k * 3 + e]; b[e] = Math.min(b[e], v); b[e + 3] = Math.max(b[e + 3], v); }
    box.set(r, b); }
  const parts = [...box.entries()], on = new Set(parts.filter(([, b]) => b[2] <= 0.01).map(([r]) => r));
  for (let grew = true; grew;) { grew = false;
    for (const [r, b] of parts) if (!on.has(r) && parts.some(([q, c]) => on.has(q) && [0, 1, 2].every(e => b[e] <= c[e + 3] + 0.02 && c[e] <= b[e + 3] + 0.02))) { on.add(r); grew = true; } }
  return parts.filter(([r]) => !on.has(r)).map(([, b]) => b);
}

test('unit structures built in code (structure batch 3): each a builder, its squads unit structures; on the ground, nothing in the air', () => {
  assert.deepEqual(works.map(([, m]) => m.builder).sort(), Object.keys(EMPLACEMENTS).sort(), 'every builder used, none missing');
  for (const [id, m] of works) {
    for (const sq of m.squads) assert.equal(data.units.sbps[sq]?.kind, 'structure', `${id}: ${sq}`);
    const { hull } = build(m, art.paints.german), P = verts(hull);
    assert.ok(P.some(p => Math.abs(p[2]) < 1e-9), `${id}: on the ground`);
    assert.deepEqual(grounded(hull), [], `${id}: no part in the air`);
  }
  const all = Object.values(art.models).flatMap(m => m.squads);
  for (const sq of ['bunker_ger', 'bunker_command_ger', 'hmg_mg42_bunker_ger', 'base_defense_ger', 'anti_tank_bunker_ger', 'mortar_bunker_ger', 'mortar_bunker_autobuild_ger', 'luftwaffe_relay_point_ger'])
    assert.equal(all.filter(s => s === sq).length, 1, `${sq}: drawn by one model`);
});

test('the Tobruks: inside their hex at the human scale; under the ground only their pits, hidden behind the roof from every side at the map\'s 35°', () => {
  for (const [id, m] of works) {
    const P = verts(build(m, art.paints.german).hull);
    if (m.builder === 'pak40_parapet') continue;
    assert.ok(P.every(p => inHex(p)), `${id}: inside its hex`);
    const roof = m.builder === 'tobruk_mortar' ? Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + (k * Math.PI) / 4, r = WORKS.RM.slab / Math.cos(Math.PI / 8); return [r * Math.cos(a), r * Math.sin(a)]; }) : WORKS.R58.outline;
    const under = P.filter(p => p[2] < -1e-9);
    assert.ok(under.length > 0, `${id}: a pit`);
    for (let k = 0; k < 24; k++) {   // the viewer toward −v (v: the way the map recedes), the roof's ground edge the lowest thing on screen in front
      const a = (k * Math.PI) / 12, v = [Math.cos(a), Math.sin(a)], screen = ([x, y], z = 0) => [x * v[1] - y * v[0], -(x * v[0] + y * v[1]) * Math.sin(PITCH) - z * Math.cos(PITCH)];
      const edge = roof.map(p => screen(p)), cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
      const sign = Math.sign(cross(edge[0], edge[1], edge[2]));
      for (const p of under) { const s = screen(p, p[2]);
        assert.ok(edge.every((e, i) => sign * cross(e, edge[(i + 1) % edge.length], s) >= -1e-6), `${id}: (${p.map(c => c.toFixed(2))}) shows past the roof seen from ${k * 15}°`); }
    }
  }
});

test('the PaK 40 parapet: its walls inside the hex, only the gun\'s barrel and trails reach out; under the ground only its spades', () => {
  const { hull } = build(art.models.pak40_parapet, art.paints.german), con = 0;   // the works' first material: concrete
  for (let t = 0; t < hull.M.length; t++) if (hull.M[t] === con) for (let k = 0; k < 3; k++) assert.ok(inHex([hull.P[t * 9 + k * 3], hull.P[t * 9 + k * 3 + 1]]), 'a wall corner outside the hex');
  const P = verts(hull);
  assert.ok(P.every(p => p[2] >= -0.12), 'nothing deeper than the trail spades');
  assert.ok(P.filter(p => !inHex(p)).every(p => p[0] > WORKS.PK.front[1] || p[0] < WORKS.PK.back), 'out of the hex: the barrel ahead, the trails behind');
});

test('the opening and the gun toward the unit\'s facing (+x); the MG on the 58c\'s rail, the mortar in its pit', () => {
  const hull = id => verts(build(art.models[id], art.paints.german).hull), far = P => Math.max(...P.map(p => p[0]));
  assert.ok(WORKS.R58.neck[0] > 0 && WORKS.R58.neck[0] + WORKS.R58.rOut < WORKS.R58.outline[0][0], 'the neck in the roof\'s front half');
  assert.ok(far(hull('tobruk_58c_mg42')) > far(hull('tobruk_58c')) + 0.15, 'the MG\'s muzzle out over the roof\'s front');
  const pak = hull('pak40_parapet');
  assert.ok(far(pak) > WORKS.PK.front[1] + 1.5, 'the PaK\'s barrel through the embrasure');
  const tube = hull('tobruk_mortar').filter(p => Math.hypot(p[0], p[1]) < WORKS.RM.open && p[2] > WORKS.RM.floor + 0.3);
  assert.ok(tube.length > 0 && Math.max(...tube.map(p => p[0])) > WORKS.RM.gun[0] + 0.2, 'the GrW 34\'s tube rising forward out of the floor');
});

test('their men baked in: standing in the pit, cut at its floor; a bunker is its model, the squad garrisoned in it is hidden', () => {
  const models = createModels(art, canvas, data.units), low = P => P.reduce((lo, v, i) => (i % 3 === 2 && v < lo ? v : lo), Infinity);
  for (const [id, m] of works) {
    const bare = build(m, art.paints.german).hull, hull = models.mesh(id, 'german').hull;
    if (!m.riders) { assert.equal(hull.M.length, bare.M.length, `${id}: no one`); continue; }
    assert.ok(hull.M.length > bare.M.length + 1000 * m.riders.length, `${id}: its men in the hull mesh`);
    assert.ok(Math.abs(low(hull.P) - low(bare.P)) < 1e-9, `${id}: no leg below its floor`);
  }
  const s0 = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
    units: [{ team: 'red', sbps: 'bunker_ger', pos: { c: 5, r: 5 } }, { team: 'red', sbps: 'grenadier_ger', pos: { c: 5, r: 5 } }] }, data);
  assert.ok(models.has('bunker_ger') && models.pitOf(s0.units.u1, 'german') === null, 'drawn as its model, no gun pit');
  const s = { ...s0, units: { ...s0.units, u2: { ...s0.units.u2, fsm: { ...s0.units.u2.fsm, location: 'LOADED' }, container: 'u1' } }, match: { ...s0.match, side: 'red', turn: 1 } };
  globalThis.Path2D ??= class {};
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) }), drawn = [];
  const view = createRenderer(22, { yaw: 45, models: { startFrame() {}, has: () => true, pitOf: () => null, draw: (c, u) => drawn.push(u.id) } });
  view.fit(s.map.cols, s.map.rows);
  view.draw(ctx, s, { selected: null }, data);
  assert.deepEqual(drawn, ['u1'], 'the bunker, not the men inside it');
});

test('bakeSprite: what is under the ground casts no shadow (a pit\'s inside): a sunk box bakes no wider than itself', () => {
  globalThis.ImageData ??= class { constructor(d, w, h) { Object.assign(this, { data: d, width: w, height: h }); } };
  const sizes = [], make = (w, h) => { sizes.push([w, h]); return canvas(w, h); };
  const sunk = new Mesh(), m = sunk.mat([120, 120, 120]);
  sunk.box(-1, 1, -1, 1, -1, 0, m);
  const flat = new Mesh();
  flat.box(-1, 1, -1, 1, -1e-3, 0, flat.mat([120, 120, 120]));   // its top alone, where its shadow would start
  bakeSprite(flat, { yaw: 0.3, pitch: 35, scale: 10, makeCanvas: make }); const [w0] = sizes.at(-1);
  bakeSprite(sunk, { yaw: 0.3, pitch: 35, scale: 10, makeCanvas: make }); const [w1] = sizes.at(-1);
  assert.equal(w1, w0, 'no shadow stretched toward the light');
});
