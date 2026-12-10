// Veterancy by class (data/balance/veterancy.json, D6 2026-12-10): every ranked squad has a class, comparable squads share
// one, and each class's measured rank-3 gain (tools/greybox/veterancy.js) stays within power_gain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameData } from '../helpers/game-data.js';
import { vetClass, rankMods } from '../../src/logic/status/index.js';

const d = gameData(), v = d.balance.veterancy;
const json = f => JSON.parse(fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'));
const ranked = Object.keys(d.units.sbps).filter(id => d.units.sbps[id].veterancy?.set);

test('classes: first match wins, a hand placement beats the match, the last class takes the rest', () => {
  assert.deepEqual(['riflemen_us', 'hmg_mg42_ger', 'sherman_us', 'tiger_ak', 'marder_iii_ger', 'sniper_us', 'ssb_sniper_africa_uk', 'engineer_us', 'at_gun_57mm_us']
    .map(id => vetClass(id, d).id), ['infantry', 'machine_gun', 'medium_tank', 'heavy_tank', 'tank_destroyer', 'sniper', 'sniper', 'engineer', 'at_gun']);
  const moved = { ...d, balance: { ...d.balance, veterancy: { ...v, squads: { riflemen_us: 'engineer' } } } };
  assert.equal(vetClass('riflemen_us', moved).id, 'engineer');
  assert.deepEqual(v.classes.at(-1).match, [{}]);
  assert.equal(new Set(v.classes.map(c => c.id)).size, v.classes.length, 'class ids are unique');
  for (const [id, c] of Object.entries(v.squads)) assert.ok(d.units.sbps[id] && v.classes.some(x => x.id === c), `${id} → ${c}`);
});

test('rankMods: the class ranks up to the unit\'s rank, *_add summed, the rest multiplied; rank 0 has none', () => {
  const r = vetClass('riflemen_us', d).ranks, u = { sbps: 'riflemen_us' };
  assert.deepEqual(rankMods({ ...u, rank: 0 }, d), {});
  const m = rankMods({ ...u, rank: 3 }, d);
  for (const k of new Set(r.flatMap(Object.keys))) {
    const vals = r.map(x => x[k]).filter(x => x != null);
    assert.ok(Math.abs(m[k] - (k.endsWith('_add') ? vals.reduce((a, b) => a + b, 0) : vals.reduce((a, b) => a * b, 1))) < 1e-9, k);
  }
});

test('every class with ranked squads has tested squads of its own; squads of one comparable group share a class', () => {
  for (const c of v.classes) {
    const members = ranked.filter(id => vetClass(id, d).id === c.id);
    if (members.length) assert.ok(c.tested.length, `${c.id}: no tested squad`);
    for (const id of c.tested) assert.equal(vetClass(id, d).id, c.id, `${id} is not in ${c.id}`);
  }
  for (const [name, g] of Object.entries(json('data/balance/greybox.json').classes.groups))
    assert.equal(new Set(g.squads.map(id => vetClass(id, d).id)).size, 1, `${name}: ${g.squads.map(id => `${id} ${vetClass(id, d).id}`).join(', ')}`);
});

test('each class\'s rank-3 power gain: mean at least class_min, every tested squad at most squad_max, measured with the current ranks (rerun tools/greybox/veterancy.js)', () => {
  const gains = json('data/generated/veterancy-gain.json').classes, { class_min: lo, squad_max: hi } = v.power_gain;
  for (const c of v.classes.filter(x => x.tested.length)) {
    const g = gains[c.id];
    assert.ok(g, `${c.id}: not measured`);
    assert.deepEqual(g.ranks, c.ranks, `${c.id}: measured with other ranks`);
    assert.deepEqual(Object.keys(g.squads), c.tested, `${c.id}: measured other squads`);
    assert.ok(g.gain >= lo, `${c.id}: mean gain ${g.gain} below ${lo}`);
    for (const [id, x] of Object.entries(g.squads)) assert.ok(x.gain <= hi, `${c.id}: ${id} gains ${x.gain}, above ${hi}`);
  }
});
