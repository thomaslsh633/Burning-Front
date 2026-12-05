import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../../helpers/game-data.js';
import { createUnit } from '../../../src/logic/state/index.js';
import { wedge, memberWeapons, poseOf, squadFigures, createModels } from '../../../src/presentation/models/index.js';

const data = gameData(), rifles = (id = 'u7') => createUnit({ id, team: 'blue', sbps: 'riflemen_us', pos: { q: 0, r: 0 } }, data);
const kill = (u, i) => ({ ...u, members: u.members.map((m, k) => (k === i ? { ...m, hp: 0 } : m)) });

test('wedge: n slots on the hex, ~1 m apart, the same per unit id and different between units', () => {
  const a = wedge(6, 'u7');
  assert.equal(a.length, 6);
  assert.deepEqual(wedge(6, 'u7'), a);
  assert.notDeepEqual(wedge(6, 'u8'), a);
  for (const [x, y] of a) assert.ok(Math.hypot(x, y) <= 2.6 + 1e-9, 'inside the 7 m hex');
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) assert.ok(Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1]) > 0.7, `slots ${i} and ${j} apart`);
  assert.ok(a[0][0] > Math.max(...a.slice(1).map(p => p[0])), 'the first member leads');
  assert.deepEqual(wedge(1, 'u7').map(p => p.map(Math.abs)), [[0, 0]], 'one man stands on the centre');
});

test('memberWeapons: a kit goes to the first living member, the rest carry their main weapon, the dead none', () => {
  const u = rifles();
  assert.deepEqual(memberWeapons(u, data.units), ['thompson_riflemen_leader_us', ...Array(5).fill('garand_rifleman_us')]);
  const bar = { ...kill(u, 0), upgrades: ['bar_rifleman_squad_us'] };
  assert.deepEqual(memberWeapons(bar, data.units), [null, 'bar_riflemen_us', ...Array(4).fill('garand_rifleman_us')]);
});

test('poseOf: pinned lies in cover, suppressed crouches, otherwise ready', () => {
  const u = rifles();
  assert.equal(poseOf(u), 'ready');
  assert.equal(poseOf({ ...u, fsm: { ...u.fsm, morale: 'SUPPRESSED' } }), 'crouch');
  assert.equal(poseOf({ ...u, fsm: { ...u.fsm, morale: 'PINNED' } }), 'prone-cover');
});

test('squadFigures: a rifle squad that loses a man shows one figure fewer, the others keep their slots', () => {
  const u = rifles(), all = squadFigures(u, data.units, data.art, 'american'), less = squadFigures(kill(u, 2), data.units, data.art, 'american');
  assert.equal(all.length, 6);
  assert.equal(less.length, 5);
  assert.deepEqual(less.map(f => f.slot), all.filter((_, i) => i !== 2).map(f => f.slot));
  assert.deepEqual([all[0].model, all[1].model, all[1].outfit, all[1].pose], ['thompson', 'garand', 'us_m41', 'ready']);
});

test('createModels: a squad draws one baked figure per living member, baked once per look and direction', () => {
  let baked = 0, blits = 0;
  const canvas = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
  const ctx = { drawImage: () => blits++, set globalAlpha(v) {} };
  const models = createModels(data.art, (w, h) => { baked++; return { ...canvas(), width: w, height: h }; }, data.units);
  assert.equal(models.has('riflemen_us'), true);
  const u = rifles(), draw = unit => { blits = 0; models.draw(ctx, unit, 'american', 0, 0, { angle: 100, scale: 5, pitch: 35 }); return blits; };
  assert.equal(draw(u), 6);
  const after = baked;
  assert.equal(draw(kill(u, 2)), 5);
  assert.equal(baked, after, 'nothing re-baked: the same looks at the same direction');
  assert.equal(createModels(data.art, canvas).has('riflemen_us'), false, 'without unit data only vehicle models');
});
