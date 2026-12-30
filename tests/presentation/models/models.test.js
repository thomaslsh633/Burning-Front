import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, createModels, Mesh, renderMesh, viewFor, lightFor, VEHICLES, BLUEPRINT_VEHICLES, crewFigures, crewSlots, emplacementCrew, soldierFor } from '../../../src/presentation/models/index.js';
import { createRenderer } from '../../../src/presentation/render/index.js';
import { createMatch } from '../../../src/logic/state/index.js';
import { checkDeaths } from '../../../src/logic/lifecycle/index.js';
import { gameData } from '../../helpers/game-data.js';

const data = gameData(), art = data.art, sherman = art.models.m4_sherman, OLIVE = art.paints.american;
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
  const ext = k => { let a = Infinity, b = -Infinity; for (let i = k; i < m.hull.P.length; i += 3) { a = Math.min(a, m.hull.P[i]); b = Math.max(b, m.hull.P[i]); } return b - a; };
  assert.ok(Math.abs(span(0) - ext(0) * S) <= 2, `side ${span(0)}`);
  assert.ok(Math.abs(span(Math.PI / 2) - ext(1) * S) <= 2, `end ${span(Math.PI / 2)}`);
  const box = new Mesh(), red = box.mat([200, 0, 0], { noise: 0, dirt: 0 }), blue = box.mat([0, 0, 200], { noise: 0, dirt: 0 });
  box.box(-1, 1, -1, 1, 0, 1, red); box.box(-0.5, 0.5, -0.5, 0.5, 1, 3, blue);   // a tall blue block on a red slab
  const r = renderMesh(box, { yaw: 0, S: 10, ss: 1, W: 60, H: 60, px: 30, py: 45, view, L }), at = (x, y) => [...r.img.slice((y * r.BW + x) * 4, (y * r.BW + x) * 4 + 3)];
  const top = at(30, 45 - Math.round(2.5 * 10 * Math.cos((35 * Math.PI) / 180)));
  assert.ok(top[2] > top[0], `the column's top shows blue, not the slab behind: ${top}`);
  const left = at(23, 40), right = at(37, 40);
  assert.ok(left[2] + left[0] >= right[2] + right[0], 'the face toward the upper-left light is not darker');
});

test('Mesh.above: a copy cut at a height keeps only what is above it, edges cut on the plane', () => {
  const m = new Mesh(), red = m.mat([200, 0, 0]);
  m.box(-1, 1, -1, 1, 0, 2, red);
  const zs = c => c.P.filter((_, i) => i % 3 === 2), cut = m.above(0.5);
  assert.equal(Math.min(...zs(cut)), 0.5, 'the side walls end on the cut');
  assert.equal(Math.max(...zs(cut)), 2);
  assert.equal(cut.M.length, 2 + 4 * 3, 'the top, and each side wall\'s two triangles cut into a triangle and a quad');
  assert.equal(m.above(3).M.length, 0, 'nothing above the top');
  assert.equal(m.above(-1).M.length, m.M.length, 'all of it above the bottom');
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
  const real = createModels(art, (w, h) => { baked++; return { ...canvas(), width: w, height: h }; }, undefined, { budget: Infinity });
  real.draw(ctx, s.units.u1, 'american', 0, 0, { angle: 105, turret: 165, scale: 5, pitch: 35 });
  const bakedAfterFirst = baked;
  for (let i = 0; i < 3; i++) real.draw(ctx, s.units.u1, 'american', 0, 0, { angle: 105, turret: 165, scale: 5, pitch: 35 });
  assert.equal(baked > 0 && baked === bakedAfterFirst, true, 'nothing re-baked after the first draw');
});

test('figures: a packed machine-gun team draws its carrier with the gun on his shoulder (no tool model for his load frame)', () => {
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'afrika_korps' }, red: { faction: 'german' } },
    units: [{ team: 'blue', sbps: 'hmg_mg34_ak', pos: { c: 5, r: 5 } }] }, data);
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
  const models = createModels(art, canvas, data.units, { budget: Infinity });
  assert.equal(s.units.u1.fsm.stance, 'MOBILE');
  assert.doesNotThrow(() => models.draw(ctx, s.units.u1, 'afrika_korps', 0, 0, { angle: 0, scale: 5, pitch: 35 }));
});

test('figures: a packed machine gun its crew left lies on the ground: the gun itself is drawn, no man, in the ownerless paint', () => {
  const s0 = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'afrika_korps' }, red: { faction: 'german' } },
    units: [{ team: 'blue', sbps: 'hmg_mg34_ak', pos: { c: 5, r: 5 } }] }, data);
  const dead = { ...s0, units: { ...s0.units, u1: { ...s0.units.u1, members: s0.units.u1.members.map(m => ({ ...m, hp: 0 })) } } };
  const left = checkDeaths(dead, 'u1', data).state.units.u1;
  assert.deepEqual([left.fsm.life, left.fsm.stance, left.team], ['DECREWED', 'MOBILE', null]);
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
  const blits = (unit, faction) => {
    let n = 0;
    const ctx = new Proxy({ drawImage: () => n++ }, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
    createModels(art, canvas, data.units, { budget: Infinity }).draw(ctx, unit, faction, 0, 0, { angle: 0, scale: 5, pitch: 35 });
    return n;
  };
  assert.equal(blits(left, undefined), 1, 'the packed gun, nobody carrying it');
});

test('vehicles (ported from v214): every builder builds in its side\'s paint, of a vehicle\'s size, the turret on its pivot inside the hull', () => {
  const vehicles = Object.entries(art.models).filter(([, m]) => m.class === 'vehicle');
  assert.deepEqual(Object.keys({ ...VEHICLES, ...BLUEPRINT_VEHICLES }).sort(), [...new Set(vehicles.map(([, m]) => m.builder))].sort(), 'every builder has a model');
  const ax = (M, k) => { let a = Infinity, b = -Infinity; for (let i = k; i < M.P.length; i += 3) { a = Math.min(a, M.P[i]); b = Math.max(b, M.P[i]); } return [a, b]; };
  for (const [id, m] of vehicles) {
    const v = build(m, OLIVE), [x, y, z] = [0, 1, 2].map(k => ax(v.hull, k));
    assert.ok(v.hull.M.length > 1500 && v.hull.P.every(Number.isFinite) && v.hull.mats[0].c.join() === OLIVE.join(), `${id}: a full mesh in the paint`);   // 1500: the R75 motorcycle is the smallest
    assert.ok(x[0] > -5 && x[1] < 5 && y[0] > -1.8 && y[1] < 1.8 && z[0] > -0.1 && z[1] < 4.6, `${id}: a vehicle's size ${JSON.stringify([x, y, z])}`);
    const tx = v.turret ? ax(v.turret, 0).map(t => t + v.pivot[0]) : x;   // the whole vehicle, gun included
    assert.ok(Math.abs(Math.min(x[0], tx[0]) + Math.max(x[1], tx[1])) < 1.4, `${id}: centred on x (x0)`);
    if (m.size) {   // the published length, width, height, the whole vehicle with its turret facing ahead
      const tw = v.turret ? [0, 1, 2].map(k => ax(v.turret, k).map(t => t + v.pivot[k])) : [x, y, z];
      const got = [0, 1, 2].map(k => Math.max([x, y, z][k][1], tw[k][1]) - (k === 2 ? 0 : Math.min([x, y, z][k][0], tw[k][0])));
      got.forEach((g, k) => assert.ok(Math.abs(g / m.size[k] - 1) <= 0.02, `${id}: ${['length', 'width', 'height'][k]} ${g.toFixed(3)} m, published ${m.size[k]} m`));
    }
    for (const sq of m.squads) assert.equal(data.units.sbps[sq].kind, 'vehicle', `${id}: ${sq}`);
    for (const sq of Object.keys(m.stands_in ?? {})) assert.ok(m.squads.includes(sq), `${id}: stands in for its own squad ${sq}`);
    assert.equal(!!v.turret, !!m.pivot, `${id}: a turret exactly with a pivot`);
    if (!v.turret) continue;
    const [px, py, pz] = v.pivot, tz = ax(v.turret, 2);
    assert.ok(px > x[0] && px < x[1] && py > y[0] && py < y[1] && pz > 0.8 && pz < z[1] + 0.15, `${id}: pivot over the hull, at its deck`);
    assert.ok(v.turret.M.length > 500 && tz[0] > -1.1 && [0, 1].every(k => { const [a, b] = ax(v.turret, k); return a < 0 && b > 0; }), `${id}: the turret around its pivot`);
  }
});

test('one human scale: a vehicle, a gun and its crew are drawn figure_scale times as large as at life size, as squad soldiers are', () => {
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'afrika_korps' }, red: { faction: 'british' } },
    units: [{ team: 'blue', sbps: 'at_gun_50mm_pak_38_ak', pos: { c: 5, r: 5 } }, { team: 'red', sbps: 'matilda_africa_uk', pos: { c: 8, r: 5 } }] }, data);
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
  const blits = (grow, unit, faction) => {
    const out = [], ctx = new Proxy({ drawImage: (img, x, y, w) => out.push({ x, w }) }, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
    createModels({ ...art, infantry: { ...art.infantry, figure_scale: grow } }, canvas, data.units, { budget: Infinity }).draw(ctx, unit, faction, 0, 0, { angle: 30, scale: 5, pitch: 35 });
    return out;
  };
  for (const [unit, faction] of [[s.units.u1, 'afrika_korps'], [s.units.u2, 'british']]) {
    const one = blits(1, unit, faction), big = blits(1.5, unit, faction);
    assert.ok(one.length > 0 && one.length === big.length, unit.sbps);
    one.forEach((b, i) => { assert.ok(Math.abs(big[i].w - 1.5 * b.w) < 1e-9, `${unit.sbps} image ${i}: 1.5 times as wide`); assert.ok(Math.abs(big[i].x - 1.5 * b.x) < 1e-6, `${unit.sbps} image ${i}: 1.5 times as far out`); });
  }
});

test('Mesh.taller: stretched upward in place, normals tilted to the new faces and kept unit long', () => {
  const m = new Mesh(), red = m.mat([200, 0, 0]);
  m.box(-1, 1, -1, 1, 0, 2, red);
  assert.equal(m.taller(1.5), m);
  assert.equal(Math.max(...m.P.filter((_, i) => i % 3 === 2)), 3);
  for (let i = 0; i < m.N.length; i += 3) assert.ok(Math.abs(Math.hypot(m.N[i], m.N[i + 1], m.N[i + 2]) - 1) < 1e-9);
  const s = new Mesh(); s.tri([0, 0, 0], [1, 0, 1], [0, 1, 1], ...Array(3).fill([-Math.SQRT1_2, 0, Math.SQRT1_2]), red);
  s.taller(2);
  assert.ok(Math.abs(s.N[0] / s.N[2] + 2) < 1e-9, 'a 45° slope made steeper leans its normal toward the side');
});

test('pitOf (S7 batch 2): a set-up team weapon\'s pit and muzzle reach at the human scale; none on the move or for a squad', () => {
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'afrika_korps' }, red: { faction: 'british' } },
    units: [{ team: 'blue', sbps: 'at_gun_50mm_pak_38_ak', pos: { c: 5, r: 5 }, stance: 'EMPLACED' }, { team: 'blue', sbps: 'at_gun_50mm_pak_38_ak', pos: { c: 6, r: 5 } }, { team: 'red', sbps: 'guards_africa_uk', pos: { c: 8, r: 5 } }] }, data);
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (o, k, v) => ((o[k] = v), true) }) });
  const models = createModels(art, canvas, data.units), g = build(art.models.pak38, art.paints.afrika_korps ?? art.paints.default), grow = art.infantry.figure_scale;
  const p = models.pitOf(s.units.u1, 'afrika_korps');
  assert.ok(Math.abs(p.r - g.pit * grow) < 1e-9 && Math.abs(p.reach - g.reach * grow) < 1e-9, 'the model\'s pit and reach, figure_scale times');
  assert.equal(models.pitOf(s.units.u2, 'afrika_korps'), null, 'packed: no pit');
  assert.equal(models.pitOf(s.units.u3, 'british'), null, 'a squad: no pit');
});

test('pitOf (S7 batch 4): a pit cut down to its hex opens where the gun\'s low parts or its men pass it; a gun that fits opens nowhere', () => {
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'german' }, red: { faction: 'german' } },
    units: [{ team: 'blue', sbps: 'at_gun_75mm_ger', pos: { c: 3, r: 5 }, stance: 'EMPLACED' }, { team: 'blue', sbps: 'mortar_81mm_ger', pos: { c: 5, r: 5 }, stance: 'EMPLACED' },
      { team: 'red', sbps: 'at_gun_88mm_emplacement_ger', pos: { c: 7, r: 5 } }] }, data);
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (o, k, v) => ((o[k] = v), true) }) });
  const models = createModels(art, canvas, data.units, { budget: Infinity }), cap = 7 / Math.sqrt(3), deg = a => (a * 180) / Math.PI;
  const pak = models.pitOf(s.units.u1, 'german', cap), mortar = models.pitOf(s.units.u2, 'german', cap), flak = models.pitOf(s.units.u3, 'german', cap);
  assert.ok(pak.r === cap && models.pitOf(s.units.u1, 'german').r > cap, 'the PaK 40 needs more than its hex: cut down');
  const near = (o, t) => o.some(([a, w]) => Math.abs(deg(a) - t) <= deg(w) + 8);
  assert.ok(near(pak.open, 150) && near(pak.open, 210), 'its split trails pass the ring behind, either side');
  assert.ok(near(pak.open, 90) && near(pak.open, 270), 'and its cover men, one either side');
  assert.ok(pak.open.every(([a]) => deg(a) > 60 && deg(a) < 300), 'its front stays closed');
  assert.ok(mortar.r < cap && mortar.open.length === 0, 'the mortar fits: a whole ring');
  assert.ok(flak.r === cap && near(flak.open, 0) && near(flak.open, 180), 'the 88\'s arms pass the ring, ahead and behind');
  const g = build(art.models.flak36, art.paints.german), arm = a => deg(a) < 10 || deg(a) > 350 || Math.abs(deg(a) - 180) < 10;
  assert.ok(flak.open.every(([a, w]) => w === Math.PI / g.rim.length && arm(a)), 'only its arms: its men stand inside the ring');
});

test('emplacements (S7 batch 3): each names a unit structure; a gun emplacement a team weapon model and a crew entity that dresses as a soldier', () => {
  for (const [sq, e] of Object.entries(art.emplacements)) {
    assert.equal(data.units.sbps[sq]?.kind, 'structure', sq);
    if (e.pit) continue;
    assert.equal(art.models[e.model]?.class, 'team_weapon', `${sq}: ${e.model}`);
    assert.ok(data.units.ebps[e.crew], `${sq}: ${e.crew} is a unit data entity`);
    assert.ok(soldierFor(art.infantry, 'german', e.crew)?.kit, `${sq}: ${e.crew} dresses as a soldier`);
  }
  const mg = sq => data.units.sbps[sq].members.flatMap(m => (data.units.ebps[m.entity].weapons ?? []).map(w => w.weapon ?? w.id ?? w)).join();
  for (const [sq, model] of [['base_defense_uk', 'vickers'], ['base_defense_africa_uk', 'vickers'], ['base_defense_ak', 'mg34'], ['hmg_bunker_ak', 'mg34']]) {
    assert.equal(art.emplacements[sq]?.model, model, `${sq}: an MG nest (structure batch 1)`);
    assert.ok(new RegExp(model === 'vickers' ? 'vickers' : 'mg34').test(mg(sq)), `${sq}: the gun it fires (${mg(sq)})`);
  }
});

test('emplacements: always set up in a pit, the gun\'s working slots manned; a fighting position a pit alone; a bunker its own model, no pit', () => {
  const s = createMatch({ map: { id: 'greybox' }, mode: 'capture', order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
    units: [{ team: 'blue', sbps: 'mortar_pit_81mm_us', pos: { c: 3, r: 3 } }, { team: 'blue', sbps: 'fighting_position_us', pos: { c: 5, r: 3 } },
      { team: 'red', sbps: 'at_gun_88mm_no_sandbags_ger', pos: { c: 7, r: 3 } }, { team: 'red', sbps: 'bunker_ger', pos: { c: 9, r: 3 } }] }, data);
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (o, k, v) => ((o[k] = v), true) }) });
  const models = createModels(art, canvas, data.units, { budget: Infinity }), grow = art.infantry.figure_scale, m81 = build(art.models.m81, art.paints.american);
  assert.equal(s.units.u1.fsm.stance, 'MOBILE', 'the rules keep a structure\'s stance at MOBILE');
  const mortar = models.pitOf(s.units.u1, 'american');
  assert.ok(Math.abs(mortar.r - m81.pit * grow) < 1e-9 && Math.abs(mortar.reach - m81.reach * grow) < 1e-9 && mortar.bags, 'the mortar pit: its gun\'s pit, ringed');
  assert.deepEqual(models.pitOf(s.units.u2, 'american'), { r: art.emplacements.fighting_position_us.pit * grow, reach: 0, bags: true, open: [] }, 'a fighting position: its pit');
  assert.equal(models.pitOf(s.units.u3, 'german').bags, false, 'the 88 without sandbags: a scrape, no ring');
  assert.equal(models.pitOf(s.units.u4, 'german'), null);
  assert.ok(models.has('mortar_pit_81mm_us') && models.has('fighting_position_us') && models.has('bunker_ger'), 'a bunker is drawn as its Tobruk (structure batch 3), with no gun pit');
  assert.deepEqual(crewSlots(art.models.m81, s.units.u1), art.models.m81.crew, 'set up: the gun\'s crew slots, not its packed ones');
  const crew = crewFigures(emplacementCrew(s.units.u1, art.models.m81, 'crew_mortar_us'), data.units, art, 'american', art.models.m81);
  assert.deepEqual(crew.map(f => f.pose), ['gun-layer', 'mortar-loader'], 'the layer and the loader man it, no guards');
  assert.equal(emplacementCrew(s.units.u3, art.models.flak36, 'crew_at_gun_88mm_mobile_ak').members.length, 4, 'the 88: four at work');
});
