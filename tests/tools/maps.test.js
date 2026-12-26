// Map definitions: legacy conversion, schema and compile through the build step, and a match on a real map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { convert } from '../../tools/maps/import-legacy.js';
import { buildData, mapSymmetry } from '../../tools/build-data.js';
import { createMatch } from '../../src/logic/state/index.js';
import { hexAt, structureAt } from '../../src/logic/terrain/index.js';
import { reachable } from '../../src/logic/movement/index.js';
import { refreshUnit } from '../../src/logic/turn/index.js';
import { slotBuilding } from '../../src/logic/economy/index.js';
import { gameData } from '../helpers/game-data.js';
import { repo, tempRoot, writeJson } from '../helpers/temp-root.js';

const legacy = id => JSON.parse(fs.readFileSync(new URL(`../../data/legacy-snapshot/maps/${id}.json`, import.meta.url), 'utf8'));

test('legacy conversion: rows per layer, buildings grouped into structures, text out of the map', () => {
  const { def, text } = convert(legacy('skirmish'), (t, k) => ({ infantry: t === 'blue' ? 'riflemen_us' : 'grenadier_ger' })[k] ?? null, new Set(['riflemen_us', 'grenadier_ger']));
  assert.equal(def.ground.length, 14);
  assert.ok(def.ground.every(r => r.length === 22));
  assert.ok(def.structures.some(s => s.kind === 'hq' && s.team === 'blue'));
  assert.ok(def.structures.filter(s => s.kind.startsWith('house')).every(s => s.hexes.length >= 1));
  assert.equal(def.points[0].name, 'map.skirmish.point.cp_0');
  assert.equal(text.ko['map.skirmish.point.cp_0'], '중앙 교차로');
  assert.ok(!JSON.stringify(def).match(/[가-힣]/), 'no Korean text in the map file');
  assert.deepEqual([...new Set(def.placements.map(p => p.sbps))].sort(), ['grenadier_ger', 'riflemen_us']);
  assert.deepEqual([...new Set(def.production.map(b => b.type))].sort(), ['t1', 't2a', 't2b', 't3'], 'v214 buildings become tier sites; doctrine buildings are dropped');
});

test('every map\'s tier sites give every faction a real building to build (no v214 building types left)', () => {
  const data = gameData();
  for (const [id, m] of Object.entries(data.maps)) {
    if (m.kind !== 'mission') assert.ok(m.production.some(b => b.team === 'blue') && m.production.some(b => b.team === 'red'), `${id}: tier sites on both sides`);   // a mission map has none
    for (const b of m.production) for (const f of Object.keys(data.rules.production.factions)) {
      const building = slotBuilding(data, f, b.type);
      assert.ok(building && data.rules.production.factions[f].buildings[building]?.build, `${id} ${b.id} (${b.type}): ${f} has a building to build`);
    }
  }
});

test('the repo maps compile through the build step with no errors', () => {
  const { maps, errors } = buildData(repo);
  assert.deepEqual(errors, []);
  assert.deepEqual(Object.keys(maps).sort(), ['faymonville', 'greybox', 'ras_el_medauar', 'river', 'skirmish', 'test32', 'tobruk_perimeter', 'tobruk_salient']);
  assert.equal(maps.faymonville.cols, 48);
  assert.ok(Object.values(maps.faymonville.hexes).some(h => h.oob), 'out-of-bounds border kept');
});

test('a broken map is rejected: schema, unknown kinds, unknown squads, wrong folder', () => {
  const root = tempRoot();
  writeJson(root, 'data/maps/bad/map.json', { meta: { id: 'other', cols: 6, rows: 4 }, lines: [{ id: 'l', kind: 'laser', points: [[0, 0], [2, 2]] }],
    placements: [{ team: 'blue', sbps: 'nope_us', hex: '1,1' }] });
  const { errors } = buildData(root);
  assert.ok(errors.includes('map bad: meta.id "other" must match the folder name'));
  writeJson(root, 'data/maps/bad/map.json', { meta: { id: 'bad', kind: 'historical', cols: 6, rows: 4 }, lines: [{ id: 'l', kind: 'laser', points: [[0, 0], [2, 2]] }],
    placements: [{ team: 'blue', sbps: 'nope_us', hex: '1,1' }] });
  const second = buildData(root).errors;
  assert.ok(second.includes('map bad: line l: unknown kind "laser"'));
  assert.ok(second.includes('map bad: placement at 1,1 names unknown squad "nope_us"'));
});

test('a match on the converted Skirmish map: placements become units, buildings block, rally from the map', () => {
  const data = gameData();
  let s = createMatch({ map: { id: 'skirmish' }, order: ['blue', 'red'], rng: 1,
    teams: { blue: { faction: 'american', resources: {} }, red: { faction: 'german', resources: {} } } }, data);
  assert.ok(Object.keys(s.units).length >= 10);
  assert.ok(s.teams.blue.rally && s.teams.red.rally);
  const hq = data.maps.skirmish.structures.base_blue;
  assert.equal(structureAt(s, data, { c: +hq.hexes[0].split(',')[0], r: +hq.hexes[0].split(',')[1] }).kind, 'hq');
  s = { ...s, match: { ...s.match, turn: 1, side: 'blue' } };
  const rifle = Object.values(s.units).find(u => u.sbps === 'riflemen_us');
  s = refreshUnit(s, rifle.id, data).state;
  const reach = reachable(s, data, rifle.id);
  assert.ok(reach.size > 10);
  for (const k of reach.keys()) assert.equal(hexAt(s, data, { c: +k.split(',')[0], r: +k.split(',')[1] }).featureKind === 'structure', false);
});

test('a VP has one hex: beside the middle of an even-sized balanced map it needs no mirror when it is as near both HQs; a building covers 2+ hexes', () => {
  const m = hex => ({ cols: 6, rows: 4, hexes: {}, production: [], structures: { b: { kind: 'hq', team: 'blue', hexes: ['0,1', '0,2'] }, r: { kind: 'hq', team: 'red', hexes: ['5,2', '5,1'] } },
    points: [{ id: 'v', kind: 'vp', hex, zone: [hex] }], deploy: { blue: { zone: ['1,1'], rally: '1,1' }, red: { zone: ['4,2'], rally: '4,2' } } });
  assert.deepEqual(mapSymmetry(m('3,0')), [], '3 hexes from each HQ');
  assert.deepEqual(mapSymmetry(m('2,1')), ['point v has no mirror'], 'one hex nearer blue');
  const root = tempRoot();
  writeJson(root, 'data/maps/lop/map.json', { meta: { id: 'lop', kind: 'historical', cols: 6, rows: 4 }, structures: [{ id: 'h', kind: 'house', hexes: ['2,2'] }],
    deploy: { blue: { zone: ['1,1'], rally: '1,1' }, red: { zone: ['4,2'], rally: '4,2' } } });
  assert.ok(buildData(root).errors.some(e => /lop/.test(e) && /hexes/.test(e)), buildData(root).errors.join('\n'));
});

test('map kinds: balanced maps are the same turned 180° (a build error otherwise), historical ones need not be; the map list carries the kind', () => {
  const data = gameData();
  for (const id of ['greybox', 'test32', 'skirmish']) assert.deepEqual([data.maps[id].kind, mapSymmetry(data.maps[id])], ['balanced', []], id);
  assert.equal(data.maps.faymonville.kind, 'historical');
  assert.ok(mapSymmetry(data.maps.faymonville).length, 'faymonville is uneven: allowed, it is historical');
  const list = JSON.parse(fs.readFileSync(new URL('../../data/generated/maps/index.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.fromEntries(list.map(m => [m.id, m.kind])), { faymonville: 'historical', greybox: 'balanced', ras_el_medauar: 'mission', river: 'balanced', skirmish: 'balanced', test32: 'balanced', tobruk_perimeter: 'mission', tobruk_salient: 'mission' });
  const root = tempRoot(), map = kind => ({ meta: { id: 'lop', kind, cols: 6, rows: 4 }, hexes: { '0,0': { ground: 'road' } },
    deploy: { blue: { zone: ['1,1'], rally: '1,1' }, red: { zone: ['4,2'], rally: '4,2' } } });
  writeJson(root, 'data/maps/lop/map.json', map('balanced'));
  assert.ok(buildData(root).errors.includes('map lop (balanced): hex 0,0 differs from 5,3'));
  writeJson(root, 'data/maps/lop/map.json', map('historical'));
  assert.deepEqual(buildData(root).errors.filter(e => e.startsWith('map lop')), []);
  writeJson(root, 'data/maps/lop/map.json', { ...map(), meta: { id: 'lop', cols: 6, rows: 4 } });
  assert.ok(buildData(root).errors.some(e => e.startsWith('map lop') && e.includes('kind')), 'every map names its kind');
});
