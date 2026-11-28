import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arcOf, firingWeapons } from '../../../src/logic/combat/index.js';
import { testMatch } from '../../helpers/match.js';

test('firing arcs: only MG teams (120°), anti-tank teams (60°) and fixed vehicle guns (60°); infantry and turrets fire all round', () => {
  const { state, data } = testMatch(['riflemen_us', 'hmg_30cal_us', 'at_gun_57mm_us', 'stug_iii_ger', 'sherman_us', 'bofors_towed_uk'].map((sbps, i) => ({ team: 'blue', sbps, pos: { c: i, r: 0 } })));
  const arcs = Object.values(state.units).map(u => Math.min(...firingWeapons(u, data).map(w => arcOf(u, w, data))));
  assert.deepEqual(arcs, [360, 120, 60, 60, 360, 360]);
});

test('indirect fire has no arc, whatever carries it (Stummel, Brummbär, mortar, field gun); minimum range except short-barrelled SPGs', () => {
  const ids = ['halftrack_stummel_ger', 'brummbar_ger', 'mortar_81mm_us', 'pack_howitzer_75mm_us', 'stug_iii_ger'];
  const { state, data } = testMatch(ids.map((sbps, i) => ({ team: 'blue', sbps, pos: { c: i, r: 0 } })));
  const main = u => firingWeapons(u, data).find(w => w.weapon.attack.fire_mode === 'indirect') ?? firingWeapons(u, data)[0];
  const rows = Object.values(state.units).map(u => [arcOf(u, main(u), data), main(u).weapon.attack.fire_mode === 'indirect' ? main(u).weapon.attack.range_hex.min : null]);
  assert.deepEqual(rows.map(r => r[0]), [360, 360, 360, 360, 60], 'the StuG (direct fire, fixed gun) keeps its 60°');
  assert.deepEqual(rows.map(r => r[1]), [0, 0, 3, 2, null], 'short-barrelled SPGs / assault tanks: no minimum range; mortars and field guns keep theirs');
});
