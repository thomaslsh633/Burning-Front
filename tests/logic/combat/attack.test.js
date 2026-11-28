import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arcOf, firingWeapons } from '../../../src/logic/combat/index.js';
import { testMatch } from '../../helpers/match.js';

test('firing arcs: only MG teams (120°), anti-tank teams (60°) and fixed vehicle guns (60°); infantry and turrets fire all round', () => {
  const { state, data } = testMatch(['riflemen_us', 'hmg_30cal_us', 'at_gun_57mm_us', 'stug_iii_ger', 'sherman_us', 'bofors_towed_uk'].map((sbps, i) => ({ team: 'blue', sbps, pos: { c: i, r: 0 } })));
  const arcs = Object.values(state.units).map(u => Math.min(...firingWeapons(u, data).map(w => arcOf(u, w, data))));
  assert.deepEqual(arcs, [360, 120, 60, 60, 360, 360]);
});

test('indirect fire has no arc, whatever carries it (Stummel, Brummbär, mortar, field gun), and always a minimum range', () => {
  const ids = ['halftrack_stummel_ger', 'brummbar_ger', 'mortar_81mm_us', 'pack_howitzer_75mm_us', 'stug_iii_ger'];
  const { state, data } = testMatch(ids.map((sbps, i) => ({ team: 'blue', sbps, pos: { c: i, r: 0 } })));
  const main = u => firingWeapons(u, data).find(w => w.weapon.attack.fire_mode === 'indirect') ?? firingWeapons(u, data)[0];
  const rows = Object.values(state.units).map(u => [arcOf(u, main(u), data), main(u).weapon.attack.fire_mode === 'indirect' ? main(u).weapon.attack.range_hex.min >= 2 : null]);
  assert.deepEqual(rows, [[360, true], [360, true], [360, true], [360, true], [60, null]], 'the StuG (direct fire, fixed gun) keeps its 60°');
});
