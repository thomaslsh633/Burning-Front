import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { decorPieces } from '../../../src/presentation/terrain/index.js';
import { testMatch } from '../../helpers/match.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const lookAt = k => art.theatres.italy.decor[k] ?? null, ROOT3 = Math.sqrt(3), R_M = 7 / ROOT3;
const decor = [{ kind: 'jetty', hex: '4,4', to: '4,5' }, { kind: 'lamp', hex: '6,2', at: [1.4, -2.1] }, { kind: 'cart', hex: '2,7', angle: 70 }, { kind: 'no_such', hex: '1,1' }];

test('decor pieces: a jetty turned toward the hex it runs out over, props at their offset and angle, unknown kinds skipped', () => {
  const { state, data } = testMatch([], { decor });
  const [jetty, lamp, cart, ...rest] = decorPieces(state, data, lookAt);
  assert.equal(rest.length, 0, 'a kind with no look draws nothing');
  assert.equal(jetty.model, 'jetty'); assert.equal(jetty.prop, false);
  assert.equal(jetty.angle, 60, '(4,4) → (4,5): south-east');
  assert.deepEqual(jetty.cells, [[0, 0], [7, 0]]); assert.deepEqual(jetty.hexes, [{ c: 4, r: 4 }, { c: 4, r: 5 }]);
  assert.ok(Math.abs(jetty.u - ROOT3 * 4) < 1e-9 && jetty.v === 6, 'anchored on its own hex centre');
  assert.equal(lamp.prop, true); assert.equal(lamp.model, 'lamp'); assert.equal(lamp.angle % 60, 0, 'no angle: a seeded multiple of 60°');
  assert.ok(Math.abs((lamp.u - ROOT3 * 6) * R_M - 1.4) < 1e-9 && Math.abs((lamp.v - 3) * R_M + 2.1) < 1e-9, 'offset in metres east and south');
  assert.equal(cart.angle, 70); assert.deepEqual(cart.cells, [[0, 0]]);
  for (const p of [jetty, lamp, cart]) assert.ok(p.state === 'intact' && [0, 1, 2].includes(p.variant));
  assert.deepEqual(decorPieces(state, data, lookAt), [jetty, lamp, cart], 'the same every time');
});

test('decor pieces: a map without decor, or a theatre without decor looks, draws nothing', () => {
  assert.deepEqual(decorPieces(testMatch([]).state, testMatch([]).data, lookAt), []);
  const { state, data } = testMatch([], { decor });
  assert.deepEqual(decorPieces(state, data, () => null), []);
});

test('every decor kind a map places has a look in its theatre', () => {
  const maps = path.join(import.meta.dirname, '../../../data/maps');
  for (const id of fs.readdirSync(maps).filter(f => fs.existsSync(path.join(maps, f, 'map.json')))) {
    const m = JSON.parse(fs.readFileSync(path.join(maps, id, 'map.json'), 'utf8')), th = art.theatres[m.meta.theatre ?? 'north_africa'];
    for (const d of m.decor ?? []) assert.ok(th.decor?.[d.kind], `${id}: no ${d.kind} decor look in ${m.meta.theatre}`);
  }
});
