import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Mesh, weaponFor, addWeapon } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/${f}`, import.meta.url)));
const arms = read('art/small-arms.json'), I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// anchors each handling class's poses put hands, shoulder and cheek on (docs/character-plan.md §3.1)
const NEEDS = { L: ['grip', 'fore', 'stock', 'cheek', 'muzzle'], T: ['grip', 'fore', 'rest', 'sight', 'muzzle'], P: ['grip', 'muzzle'], F: ['grip', 'fore', 'muzzle'] };

test('weaponFor: the first matching rule wins; an unknown weapon or a rule to a missing model fails', () => {
  const t = { models: { a: {}, b: {} }, weapons: [{ match: '^x_scoped', model: 'b' }, { match: '^x', model: 'a' }, { match: '^y', model: 'z' }] };
  assert.equal(weaponFor(t, 'x_scoped_1'), 'b');
  assert.equal(weaponFor(t, 'x_1'), 'a');
  assert.throws(() => weaponFor(t, 'q'), /no small-arms model for q/);
  assert.throws(() => weaponFor(t, 'y_1'), /no small-arms model for y_1/);
});

test('every weapon a produced soldier carries or an upgrade gives him maps to a model', () => {
  const units = read('generated/units.json'), skip = new RegExp(read('art/infantry.json').skip), seen = new Set();
  for (const fac of Object.values(units.factions)) {
    const ebps = { ...fac.ebps.infantry, ...fac.ebps.team_weapons }, ups = Object.assign({}, ...Object.values(fac.upgrade ?? {}));
    for (const sq of Object.values(fac.sbps.infantry ?? {})) {
      if (sq.source !== 'produced') continue;
      for (const { entity } of sq.members ?? []) if (!skip.test(entity)) for (const w of ebps[entity]?.weapons ?? []) seen.add(w.weapon);
      for (const up of sq.upgrades?.list ?? []) for (const e of ups[up]?.effects ?? []) if (e.type === 'add_weapon') seen.add(e.weapon);
    }
  }
  assert.ok(seen.size > 50, `${seen.size} weapons`);
  for (const id of seen) assert.ok(arms.models[weaponFor(arms, id)], id);
});

test('every model builds, its length is the real weapon\'s (±1 cm) and it has the anchors its class\'s poses use', () => {
  for (const [id, m] of Object.entries(arms.models)) {
    const M = new Mesh();
    addWeapon(M, arms, id, { R: I3, h: [0, 0, 0] });
    assert.ok(M.P.length / 9 > 100, `${id}: ${M.P.length / 9} triangles`);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < M.P.length; i += 3) { lo = Math.min(lo, M.P[i]); hi = Math.max(hi, M.P[i]); }
    assert.ok(Math.abs(lo - m.length[0]) < 0.01 && Math.abs(hi - m.length[1]) < 0.01, `${id}: built ${lo.toFixed(3)} … ${hi.toFixed(3)}, real ${m.length}`);
    for (const a of NEEDS[m.class]) assert.ok(m.anchors[a], `${id}: no anchor ${a}`);
  }
});

test('addWeapon places the model in the weapon frame and scales it; unknown models, parts and paints fail', () => {
  const one = (R, h, k) => { const M = new Mesh(); addWeapon(M, arms, 'garand', { R, h }, k); return M.P; };
  const a = one(I3, [0, 0, 0], 1), b = one([0, -1, 0, 1, 0, 0, 0, 0, 1], [1, 2, 3], 2);   // turned 90° about z, moved, doubled
  for (let i = 0; i < a.length; i += 3) assert.ok(Math.hypot(b[i] - (1 - a[i + 1]) * 2, b[i + 1] - (2 + a[i]) * 2, b[i + 2] - (3 + a[i + 2]) * 2) < 1e-6);
  const t = { paint: { m: '#000000' }, parts: {}, models: { x: { parts: [{ part: 'nope' }] }, y: { shapes: [{ box: [1, 1, 1], paint: 'q' }] } } };
  assert.throws(() => addWeapon(new Mesh(), t, 'z', { R: I3, h: [0, 0, 0] }), /no small-arms model z/);
  assert.throws(() => addWeapon(new Mesh(), t, 'x', { R: I3, h: [0, 0, 0] }), /no part nope/);
  assert.throws(() => addWeapon(new Mesh(), t, 'y', { R: I3, h: [0, 0, 0] }), /no paint q/);
});
