import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impactOf, landings, drawImpacts, drawScorches, drawTrails } from '../../../src/presentation/render/effects.js';
import { gameData } from '../../helpers/game-data.js';

const W = gameData().units.weapon;
const H = (c, r) => ({ c, r });
const GROUND = { dust: { kind: 'dust', earth: '#8A6C48', dust: '#E2D5BA' }, water: { kind: 'water', earth: '#5E4C38', dust: '#C9BEA6' }, snow: { kind: 'snow', earth: '#4A4036', dust: '#C9C5BC' }, mud: { kind: 'mud', earth: '#4A4036', dust: '#C9C5BC' } };
/** A canvas that records each filled or stroked shape as [method, fillStyle / strokeStyle, alpha]. */
const recorder = () => {
  const calls = [], ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : ['arc', 'ellipse'].includes(k) ? () => calls.push([k, o.fillStyle, o.strokeStyle, o.globalAlpha]) : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  return { ctx, calls };
};
const env = (kind = 'dust', left = 200) => ({ at: () => ({ x: 100, y: 100 }), px: 16, up: 13, squash: 0.57, budget: { left }, effectAt: () => GROUND[kind], weaponOf: id => W[id] });
const shot = (weapon, ms, extra = {}) => ({ unit: 'u1', target: 'u2', hex: H(4, 4), weapon, shots: 1, hits: 1, seed: 7, ms, ...extra });

test('effects: how rounds land, by the weapon: explosive blasts sized by their area, cannon shells, small-arms spurts, flames, no smoke', () => {
  const mortar = impactOf(W['81mm_mortar_ger']), howitzer = impactOf(W['105mm_howitzer_cannone_barrage_ak']);
  assert.equal(mortar.kind, 'blast'); assert.equal(mortar.size, 4.5); assert.ok(mortar.scorch > 0);
  assert.ok(howitzer.size > mortar.size && howitzer.scorch >= mortar.scorch);
  assert.deepEqual([impactOf(W['88mm_at_gun_ak']).kind, impactOf(W['mg34_hmg_ak']).kind, impactOf(W.flamethrower_l6_40_ak).kind], ['shell', 'spurt', 'flame']);
  assert.equal(impactOf(W.tank_smoke_ak), null);
  assert.equal(impactOf(undefined).kind, 'spurt');
});

test('effects: hits land near the middle, misses further out; few bursts per volley; the same every time', () => {
  const mg = landings(shot('mg34_hmg_ak', 0, { shots: 60, hits: 4 }), impactOf(W.mg34_hmg_ak));
  assert.equal(mg.length, 10, 'a long burst shows ten spurts');
  for (const l of mg) { const d = Math.hypot(l.dx, l.dy); assert.ok(l.i < 4 ? d <= 1.2 : d >= 1.5 && d <= 3.5, `${l.i}: ${d.toFixed(2)} m`); }
  assert.equal(landings(shot('81mm_mortar_ger', 0, { shots: 6 }), impactOf(W['81mm_mortar_ger'])).length, 3);
  assert.deepEqual(landings(shot('mg34_hmg_ak', 0, { shots: 60 }), impactOf(W.mg34_hmg_ak)), landings(shot('mg34_hmg_ak', 0, { shots: 60 }), impactOf(W.mg34_hmg_ak)));
});

test('effects: a blast flashes, throws earth up and rolls a cloud within its particle budget, then is gone; the same every frame', () => {
  const run = (ms, kind = 'dust', weapon = '81mm_mortar_ger', e = env(kind)) => { const r = recorder(); drawImpacts(r.ctx, [shot(weapon, ms)], e); return r.calls; };
  const early = run(40), mid = run(400);
  assert.ok(early.some(c => c[1] === '#FFF4D6'), 'the flash');
  assert.ok(!mid.some(c => c[1] === '#FFF4D6'), 'the flash is over');
  assert.ok(mid.some(c => c[1] === GROUND.dust.earth), 'earth in the air');
  const e = env(); run(400, 'dust', '81mm_mortar_ger', e);
  assert.ok(200 - e.budget.left <= 60, `${200 - e.budget.left} particles in one burst`);
  assert.deepEqual(run(400), mid);
  assert.deepEqual(run(1300), [], 'over');
  assert.ok(run(400, 'water').some(c => c[0] === 'ellipse' && c[2] === '#E6EEF2'), 'a ring on water');
  assert.ok(!run(400, 'water').some(c => c[1] === GROUND.water.earth), 'no earth from water');
  assert.ok(run(400, 'snow').some(c => c[1] === GROUND.snow.earth) && run(400, 'snow').some(c => c[1] === '#F4F6F8'), 'snow over a dark core');
  assert.deepEqual(run(400, 'dust', 'flamethrower_l6_40_ak'), [], 'a flame leaves only its scorch');
});

test('effects: the screen budget caps every burst together', () => {
  const r = recorder(), e = env(), many = Array.from({ length: 12 }, (_, i) => shot('105mm_howitzer_cannone_barrage_ak', 400, { seed: i, shots: 3 }));
  drawImpacts(r.ctx, many, e);
  assert.equal(e.budget.left, 0);
  assert.ok(r.calls.length <= 200 * 3 + 12 * 3, 'no more drawn once the budget is spent');
});

test('effects: explosions and flames scorch the ground (not water) and the scorch stays; bullets do not', () => {
  const run = (weapon, kind, ms = 1400) => { const r = recorder(); drawScorches(r.ctx, [shot(weapon, ms)], env(kind)); return r.calls.filter(c => c[0] === 'ellipse'); };
  assert.ok(run('81mm_mortar_ger', 'dust').length > 0 && run('81mm_mortar_ger', 'snow').length > 0);
  assert.ok(run('flamethrower_l6_40_ak', 'dust').length > 0);
  assert.deepEqual(run('81mm_mortar_ger', 'water'), []);
  assert.deepEqual(run('mg34_hmg_ak', 'dust'), []);
  assert.ok(run('81mm_mortar_ger', 'dust', 50).every(c => c[3] < run('81mm_mortar_ger', 'dust')[0][3] + 1e-9), 'fading in');
});

test('effects: a driven step leaves dust (snow spray in snow) along it; men on foot, mud and water leave none', () => {
  const step = ms => ({ unit: 'u1', from: H(2, 4), to: H(3, 4), dur: 170, ms });
  const run = (fx, ms = 300, vehicle = true) => { const r = recorder(); drawTrails(r.ctx, [step(ms)], env(), () => (vehicle ? { a: { x: 0, y: 0 }, b: { x: 110, y: 0 }, fx } : null)); return r.calls; };
  assert.ok(run(GROUND.dust).length > 0);
  assert.ok(run(GROUND.snow).length > 0);
  assert.notDeepEqual(run(GROUND.dust).map(c => c[1]), run(GROUND.snow).map(c => c[1]));
  assert.deepEqual([run(GROUND.mud), run(GROUND.water), run(GROUND.dust, 300, false), run(GROUND.dust, 1100)], [[], [], [], []]);
});
