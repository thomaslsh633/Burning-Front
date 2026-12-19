import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pointPieces } from '../../../src/presentation/terrain/index.js';
import { testMatch } from '../../helpers/match.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const lookAt = k => art.theatres.north_africa.points[k] ?? null;
const points = [{ id: 'vp1', kind: 'vp', hex: '5,4', twin: '6,5' }, { id: 'f1', kind: 'fuel', hex: '2,2' }, { id: 'm1', kind: 'munition', hex: '9,7' }];

test('point pieces: a mast on every point hex (a twin gets two), the vp mast or the resource pole, turned by 60° steps', () => {
  const { state, data } = testMatch([], { points });
  const ps = pointPieces(state, data, lookAt);
  assert.deepEqual(ps.map(p => `${p.id} ${p.model} ${p.hexes[0].c},${p.hexes[0].r}`), ['vp1 mast_vp 5,4', 'vp1 mast_vp 6,5', 'f1 mast_res 2,2', 'm1 mast_res 9,7']);
  for (const p of ps) {
    assert.equal(p.angle % 60, 0);
    assert.deepEqual(p.cells, [[0, 0]]);
    assert.equal(p.state, 'intact');
  }
  assert.ok(Math.abs(ps[0].u - Math.sqrt(3) * 5) < 1e-9 && ps[0].v === 6, 'hex (5,4) centre in hex radii');
  assert.deepEqual(pointPieces(state, data, lookAt), ps, 'the same every time');
});

test('point pieces: a theatre without a points look draws nothing', () => {
  const { state, data } = testMatch([], { points });
  assert.deepEqual(pointPieces(state, data, () => null), []);
});
