import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Mesh, weaponFor, addWeapon } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/${f}`, import.meta.url)));
const arms = read('art/small-arms.json'), I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// anchors each handling class's poses put hands, shoulder and cheek on (docs/character-plan.md §3.1)
const NEEDS = { L: ['grip', 'fore', 'stock', 'cheek', 'muzzle'], T: ['grip', 'fore', 'rest', 'sight', 'muzzle'], P: ['grip', 'muzzle'], F: ['grip', 'fore', 'muzzle'], U: ['grip'] };   // U: a held tool

test('weaponFor: the first matching rule wins; an unknown weapon or a rule to a missing model fails', () => {
  const t = { models: { a: {}, b: {} }, weapons: [{ match: '^x_scoped', model: 'b' }, { match: '^x', model: 'a' }, { match: '^y', model: 'z' }] };
  assert.equal(weaponFor(t, 'x_scoped_1'), 'b');
  assert.equal(weaponFor(t, 'x_1'), 'a');
  assert.throws(() => weaponFor(t, 'q'), /no small-arms model for q/);
  assert.throws(() => weaponFor(t, 'y_1'), /no small-arms model for y_1/);
});

test('every weapon any squad\'s soldier carries, is given at spawn or by an upgrade maps to a model (a squad on the map never fails to draw)', () => {
  const units = read('generated/units.json'), skip = new RegExp(read('art/infantry.json').skip), seen = new Set();
  for (const fac of Object.values(units.factions)) {
    const ebps = { ...fac.ebps.infantry, ...fac.ebps.team_weapons }, ups = Object.assign({}, ...Object.values(fac.upgrade ?? {}));
    for (const sq of Object.values(fac.sbps.infantry ?? {})) {
      for (const { entity } of sq.members ?? []) if (!skip.test(entity)) for (const w of ebps[entity]?.weapons ?? []) if (w.slot === 'main') seen.add(w.weapon);
      for (const lw of sq.loadout_weapons ?? []) seen.add(lw.weapon);
      for (const up of sq.upgrades?.list ?? []) for (const e of ups[up]?.effects ?? []) if (e.type === 'add_weapon') seen.add(e.weapon);
    }
  }
  assert.ok(seen.size > 50, `${seen.size} weapons`);
  for (const id of seen) assert.ok(arms.models[weaponFor(arms, id)], id);
});

test('every tool a pose holds (binoculars, detector, the thrown grenade) has a model of class U (sprites build it in the man\'s hand)', () => {
  const poses = read('art/poses.json'), tools = new Set();
  for (const def of Object.values(poses.poses)) for (const h of [def.hold, ...(def.frames ?? []).map(f => f.hold)]) for (const c of Object.values(h ?? {})) if (c.tool) tools.add(c.tool);
  assert.ok(tools.has('grenade') && tools.size >= 3, [...tools].join(' '));
  tools.delete('load');   // carry-heavy's frame: the carried gun's own mesh is drawn on it (sprites.js), never a small-arms model
  for (const id of tools) assert.equal(arms.models[id]?.class, 'U', id);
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

test('no part floats: seen side-on, every model\'s shapes and parts join into one piece (gaps under 3 mm)', () => {
  const G = 0.0015, cellsOf = one => {   // the side silhouette (x, z) of one shape or part, as grid cells
    const M = new Mesh(), cells = new Set();
    addWeapon(M, { ...arms, models: { x: one } }, 'x', { R: I3, h: [0, 0, 0] });
    for (let t = 0; t < M.P.length; t += 9) {
      const v = [0, 3, 6].map(k => [M.P[t + k] / G, M.P[t + k + 2] / G]), cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), A = cr(...v);
      if (Math.abs(A) < 1e-9) continue;   // a face seen edge-on
      for (let x = Math.floor(Math.min(...v.map(p => p[0]))); x <= Math.ceil(Math.max(...v.map(p => p[0]))); x++)
        for (let z = Math.floor(Math.min(...v.map(p => p[1]))); z <= Math.ceil(Math.max(...v.map(p => p[1]))); z++)
          if ([cr(v[1], v[2], [x, z]), cr(v[2], v[0], [x, z]), cr(v[0], v[1], [x, z])].every(q => q * A >= -Math.abs(A) * 0.05)) cells.add(`${x},${z}`);
    }
    return cells;
  };
  const near = (a, b) => [...a].some(c => { const [x, z] = c.split(',').map(Number); for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (b.has(`${x + dx},${z + dz}`)) return true; return false; });
  for (const [id, m] of Object.entries(arms.models)) {
    const items = [...m.shapes.map((sh, i) => ({ name: `shape ${i}`, one: { ...m, parts: [], shapes: [sh] } })), ...(m.parts ?? []).map(p => ({ name: p.part, one: { ...m, parts: [p], shapes: [] } }))];
    const cells = items.map(it => cellsOf(it.one)), joined = new Set([0]);
    for (let grew = true; grew;) { grew = false; cells.forEach((c, i) => { if (!joined.has(i) && [...joined].some(j => near(cells[j].size < c.size ? cells[j] : c, cells[j].size < c.size ? c : cells[j]))) { joined.add(i); grew = true; } }); }
    assert.deepEqual(items.filter((_, i) => !joined.has(i)).map(it => it.name), [], `${id}: parts apart from the gun`);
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
