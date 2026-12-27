import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as terrain from '../../../src/logic/terrain/index.js';
import { apply } from '../../../src/logic/commands/index.js';
import * as mv from '../../../src/logic/movement/index.js';
import { coverAgainst } from '../../../src/logic/vision/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { edgeKey, neighbours, distance } from '../../../src/logic/hex/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { gameData } from '../../helpers/game-data.js';

const H = (c, r) => ({ c, r });
const rules = gameData().rules.terrain;
const weapon = id => gameData().units.weapon[id];

test('geometry: neighbouring centres are 1 apart; crossing segments', () => {
  for (const n of neighbours(H(4, 4))) {
    const a = terrain.hexCentre(H(4, 4)), b = terrain.hexCentre(n);
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 1) < 1e-9);
  }
  const P = (x, y) => ({ x, y });
  assert.equal(terrain.segmentsCross(P(0, 0), P(2, 0), P(1, -1), P(1, 1)), true);
  assert.equal(terrain.segmentsCross(P(0, 0), P(2, 0), P(3, -1), P(3, 1)), false);
});

test('a line takes exactly the edges whose centre-to-centre segment it crosses', () => {
  // a vertical line between columns 4 and 5 over rows 1–3 separates the hexes on either side
  const edges = terrain.lineEdges([[4.75, 0.6], [4.75, 3.4]], 12, 10).map(e => e.edge);
  assert.ok(edges.includes(edgeKey(H(4, 2), 0)), 'row 2: between (4,2) and (5,2)');
  assert.ok(edges.includes(edgeKey(H(4, 1), 0)), 'row 1 (odd): between (4,1) and (5,1)');
  // every derived edge separates two hexes on opposite sides of x = 4.75
  for (const k of edges) {
    const [c, r, d] = k.split(',').map(Number), a = terrain.hexCentre(H(c, r)), b = terrain.hexCentre(neighbours(H(c, r))[d]);
    assert.ok((a.x - 4.75) * (b.x - 4.75) < 0, k);
  }
});

test('a diagonal wall at a natural angle: no step of any path crosses it, and it really separates hexes', () => {
  const wall = [[1.2, 1.1], [7.9, 6.2]];
  const { state, data } = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(2, 5) }], { lines: [{ id: 'w', kind: 'stone_wall', points: wall }] });
  const A = terrain.mapPoint(wall[0]), B = terrain.mapPoint(wall[1]);
  const reach = mv.reachable(state, data, 'u1', { points: 30 });
  let steps = 0;
  for (const [k, v] of reach) {
    if (!v.prev) continue;
    const [c, r] = k.split(',').map(Number), [pc, pr] = v.prev.split(',').map(Number);
    assert.equal(terrain.segmentsCross(terrain.hexCentre(H(pc, pr)), terrain.hexCentre(H(c, r)), A, B), false, `step ${v.prev} → ${k} crosses the wall`);
    steps++;
  }
  assert.ok(steps > 20);
  assert.ok(Object.keys(data.maps.test.edges).length >= 8, 'the wall occupies a run of edges');
});

test('compile: legend rows, elevation, errors for wrong sizes, unknown codes and overlaps', () => {
  const def = { meta: { id: 'm', cols: 4, rows: 2 }, legend: { ground: { '.': 'plains', '=': 'road' }, objects: { '.': null, 'f': 'forest' } },
    ground: ['..==', '....'], objects: ['f...', '...f'], elevation: ['0012', '0000'],
    structures: [{ id: 'a', kind: 'house', hexes: ['1,1'] }, { id: 'b', kind: 'house', hexes: ['1,1'] }] };
  const { map, errors } = terrain.compileMap(def, rules);
  assert.deepEqual(map.hexes['2,0'], { ground: 'road', elev: 1 });
  assert.deepEqual(map.hexes['0,0'], { object: 'forest' });
  assert.deepEqual(errors, ['structure b: hex 1,1 already belongs to a']);
  const bad = terrain.compileMap({ meta: { id: 'm', cols: 4, rows: 2 }, legend: { ground: { '.': 'plains' } }, ground: ['..x.', '...'], lines: [{ id: 'l', kind: 'laser', points: [[0, 0], [1, 1]] }] }, rules);
  assert.deepEqual(bad.errors, ['ground row 0: code "x" is not in legend.ground', 'ground row 1: 3 hexes, the map has 4', 'line l: unknown kind "laser"']);
});

test('who can damage what: small arms never; explosives, fire and AT weapons do', () => {
  const { data } = testMatch([]);
  const sandbag = rules.lines.sandbag_row;
  assert.equal(terrain.canDamage(data, sandbag, weapon('garand_rifleman_us')), false);
  assert.equal(terrain.canDamage(data, sandbag, weapon('81mm_mortar_us')), true);
  assert.equal(terrain.canDamage(data, sandbag, weapon('57mm_at_gun_us')), true);
  assert.equal(terrain.canDamage(data, rules.wrecks.vehicle, weapon('flamethrower_panzerpioneer_ak')), false, 'fire does not burn a wreck');
});

test('a line segment loses HP, then breaks; a stone wall leaves a rubble wall', () => {
  const e = edgeKey(H(4, 4), 0);
  const { state, data } = testMatch([], { edges: { [e]: 'stone_wall' } });
  const hit = amount => ({ amount, pen: 300, weapon: weapon('57mm_at_gun_us') });
  const a = terrain.damageEdge(state, data, H(4, 4), H(5, 4), hit(150));
  assert.equal(a.state.map.changes.segments[`edge:${e}:0`].hp, 250);
  const b = terrain.damageEdge(a.state, data, H(4, 4), H(5, 4), hit(300));
  assert.equal(terrain.edgeAt(b.state, data, H(4, 4), H(5, 4)).kind, 'rubble_wall');
  assert.equal(b.events[0].type, 'FeatureDestroyed');
  const small = terrain.damageEdge(state, data, H(4, 4), H(5, 4), { amount: 999, weapon: weapon('garand_rifleman_us') });
  assert.equal(small.state, state);
});

test('vehicles crush fences, hedges, wire and sandbags as they drive over them; infantry do not', () => {
  const e = edgeKey(H(3, 4), 0);
  const tank = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(3, 4), facing: 0 }], { edges: { [e]: 'wire' } });
  const r = apply(tank.state, { type: 'Move', side: 'blue', unit: 'u1', to: H(4, 4) }, tank.data, null);
  assert.equal(terrain.edgeAt(r.state, tank.data, H(3, 4), H(4, 4)), null);
  assert.ok(r.events.some(x => x.type === 'Crushed'));
  const inf = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 4) }], { edges: { [e]: 'wire' } });
  const s = apply(inf.state, { type: 'Move', side: 'blue', unit: 'u1', to: H(4, 4) }, inf.data, null);
  assert.equal(terrain.edgeAt(s.state, inf.data, H(3, 4), H(4, 4)).kind, 'wire');
});

test('buildings: HP by size, block movement and sight; collapse leaves rubble and kills the garrison', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(8, 8) }, { team: 'red', sbps: 'grenadier_ger', pos: H(5, 5) }],
    { structures: [{ id: 'h1', kind: 'house_small', hexes: ['5,5', '6,5'] }] });
  const inside = tweak(state, 'u2', { container: 'h1', fsm: { ...state.units.u2.fsm, location: 'GARRISONED' } });
  assert.equal(terrain.structureAt(inside, data, H(6, 5)).hp, 625);
  const r = terrain.damageStructure(inside, data, 'h1', { amount: 1100, pen: 200, weapon: weapon('81mm_mortar_us') });   // × CoH3 0.6 vs map buildings
  assert.equal(r.collapsed, true);
  assert.deepEqual(r.garrison, ['u2']);
  assert.equal(terrain.hexAt(r.state, data, H(6, 5)).featureId, 'rubble');
  assert.equal(coverAgainst(r.state, data, { ...r.state.units.u2, fsm: { ...r.state.units.u2.fsm, location: 'ON_MAP' } }, H(2, 5)), 'light');
});

test('every building can be destroyed, the HQ too, in either mode; production buildings are structures', () => {
  const { state, data } = testMatch([], { structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['2,2'] }],
    production: [{ id: 'bx', type: 't1', team: 'blue', hexes: ['5,5'] }] });
  const r = terrain.damageStructure(state, data, 'hq', { amount: 99999, weapon: weapon('81mm_mortar_us') });
  assert.equal(r.collapsed, true);
  assert.equal(terrain.hqDestroyed(r.state, data, 'blue'), true);
  assert.equal(terrain.hqDestroyed(state, data, 'red'), false, 'no HQ on the map: never lost');
  assert.equal(terrain.structureAt(state, data, H(5, 5)).hp, 1000);
  assert.equal(terrain.damageStructure(state, data, 'bx', { amount: 99999, weapon: weapon('81mm_mortar_us') }).collapsed, true);
});

test('rebuildStructure: the HQ stands again after its rebuild turns at half HP', () => {
  const { state, data } = testMatch([], { structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['2,2'] }] });
  const down = terrain.damageStructure(state, data, 'hq', { amount: 99999, weapon: weapon('81mm_mortar_us') }).state;
  const one = terrain.rebuildStructure(down, data, 'hq');
  assert.deepEqual([one.done, terrain.isCollapsed(one.state, 'hq'), one.events[0].type], [false, true, 'StructureRebuilding']);
  const two = terrain.rebuildStructure(one.state, data, 'hq');
  assert.deepEqual([two.done, terrain.structureAt(two.state, data, H(2, 2)).hp], [true, 1000]);
});

test('AttackFeature with explosives brings a house down and kills the garrison', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(1, 5), stance: 'EMPLACED' }, { team: 'red', sbps: 'grenadier_ger', pos: H(5, 5) }],
    { structures: [{ id: 'h1', kind: 'house_small', hexes: ['5,5'] }] });
  let s = tweak(state, 'u2', { container: 'h1', fsm: { ...state.units.u2.fsm, location: 'GARRISONED' } });
  for (let i = 0; i < 12 && s.units.u2; i++) {
    s = tweak(s, 'u1', { budget: { ...s.units.u1.budget, action: 1 }, fsm: { ...s.units.u1.fsm, action: 'IDLE' }, ammo: 12 });
    const r = apply(s, { type: 'AttackFeature', side: 'blue', unit: 'u1', target: { hex: H(5, 5) } }, data, createRng(i));
    assert.equal(r.error, undefined);
    s = r.state;
  }
  assert.equal(s.units.u2, undefined, 'garrison died in the collapse');
  assert.equal(s.map.changes.structures.h1.collapsed, true);
});

test('wrecks can be shot apart by AT weapons', () => {
  const { state, data } = testMatch([]);
  const w = terrain.placeWreck(state, data, H(3, 3), 'vehicle');
  const r = terrain.damageHex(w.state, data, H(3, 3), { amount: 500, pen: 300, weapon: weapon('57mm_at_gun_us') });
  assert.equal(terrain.hexAt(r.state, data, H(3, 3)).featureKind, null);
});

test('defensive lines placed by a side take that faction\'s CoH3 HP and armour; neutral ones the rule values', () => {
  const { state, data } = testMatch([]);
  assert.deepEqual(terrain.featureHp(state, data, rules.lines.sandbag_row, 'blue'), { hp: data.units.ebps.sandbag_wall_us.hp, armor: data.units.ebps.sandbag_wall_us.armor.front });
  assert.deepEqual(terrain.featureHp(state, data, rules.lines.wire, 'red'), { hp: 150, armor: 20 });
  assert.deepEqual(terrain.featureHp(state, data, rules.lines.hedge, null), { hp: 150, armor: 1 });
});

test('clearWreck: one turn of work at a time; a vehicle wreck goes after its clear_turns', () => {
  const { state, data } = testMatch([]);
  const placed = terrain.placeWreck(state, data, H(4, 4), 'vehicle').state;
  const one = terrain.clearWreck(placed, data, H(4, 4));
  assert.deepEqual([one.cleared, one.state.map.changes.hexes['4,4'].wreck.work], [false, 1]);
  assert.equal(one.events[0].type, 'WreckClearing');
  const two = terrain.clearWreck(one.state, data, H(4, 4), 'u1');
  assert.equal(two.cleared, true);
  assert.equal(terrain.hexAt(two.state, data, H(4, 4)).featureKind, null);
  assert.deepEqual(two.events, [{ type: 'WreckCleared', hex: H(4, 4), kind: 'vehicle', by: 'u1' }]);
  assert.equal(terrain.clearWreck(state, data, H(4, 4)).state, state, 'no wreck: nothing');
});

test('a Sherman 75 mm needs at least 8 hits for a tier building (11 for tier 3–4, 16 for an HQ)', () => {
  const { state, data } = testMatch([], { structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['2,2'] }],
    production: [{ id: 't1', type: 't1', team: 'blue', hexes: ['5,5'] }, { id: 't4', type: 't3', team: 'blue', hexes: ['8,5'], kind: 'production_heavy' }] });
  const w = data.units.weapon['75mm_sherman_us'];
  const hits = id => {
    let s = state, n = 0;
    for (const band of ['far', 'mid', 'near']) {   // the weakest band first: every band must hold
      s = state; n = 0;
      while (!terrain.isCollapsed(s, id) && n < 50) { s = terrain.damageStructure(s, data, id, { amount: w.attack.damage_per_shot[band], pen: w.penetration[band], weapon: w }).state; n++; }
      if (band === 'near') return n;
    }
  };
  assert.deepEqual([hits('t1'), hits('t4'), hits('hq')], [8, 11, 16]);
  for (const k of ['production', 'production_heavy', 'hq']) assert.ok(data.rules.terrain.structures[k].armor < w.penetration.far, k);
});

test('explosives ignore a building\'s armour; other damage scales by penetration ÷ armour', () => {
  const { state, data } = testMatch([], { structures: [{ id: 'h', kind: 'house', hexes: ['5,5'] }] });
  const he = terrain.damageStructure(state, data, 'h', { amount: 100, pen: 20, weapon: weapon('81mm_mortar_us') });
  assert.equal(he.state.map.changes.structures.h.hp, 1000 - 60, 'an 81 mm shell: 100 × its CoH3 0.6 against map buildings, armour ignored');
  const ap = terrain.damageStructure(state, data, 'h', { amount: 100, pen: 20, weapon: { damage_type: 'ballistic', category: 'tank_gun' } });
  assert.equal(ap.state.map.changes.structures.h.hp, 1000 - Math.round(100 * 20 / 35));
});

test('CoH3 multipliers by feature kind: grenades break sandbags × 3.75 and wire × 2.5, the AVRE a house × 3; walls take × 1', () => {
  const g = weapon('grenade_panzergrenadier_ak'), avre = weapon('290mm_avre_uk');
  assert.deepEqual([g.vs_target.sandbag.damage, g.vs_target.barbed_wire.damage, avre.vs_target.ambient_building.damage], [3.75, 2.5, 3], 'kept by the import');
  const sb = edgeKey(H(4, 4), 0), wi = edgeKey(H(6, 4), 0), wa = edgeKey(H(8, 4), 0);
  const { state, data } = testMatch([], { edges: { [sb]: 'sandbag_row', [wi]: 'wire', [wa]: 'stone_wall' }, structures: [{ id: 'h', kind: 'house', hexes: ['5,7'] }] });
  const lost = (e, a, b, w, amount, pen) => {
    const full = terrain.featureHp(state, data, terrain.edgeAt(state, data, a, b).def, null).hp;
    return full - terrain.damageEdge(state, data, a, b, { amount, pen, weapon: w }).state.map.changes.segments[`edge:${e}:0`].hp;
  };
  assert.equal(lost(sb, H(4, 4), H(5, 4), g, 20, 5), 75, 'sandbags: 20 × 3.75 (explosive: armour ignored)');
  assert.equal(lost(wi, H(6, 4), H(7, 4), g, 20, 5), 50, 'wire: 20 × 2.5');
  assert.equal(lost(wa, H(8, 4), H(9, 4), g, 20, 5), 20, 'a stone wall has no CoH3 kind: × 1');
  const r = terrain.damageStructure(state, data, 'h', { amount: 100, pen: 400, weapon: avre });
  assert.equal(r.state.map.changes.structures.h.hp, 1000 - 300, 'the AVRE petard: 100 × 3 against map buildings');
});

test('craters (SPEC §10): shells of heavy guns, SPGs and rockets dig one on bare plains, field, hardpan or wadi; none on a road, water, sand or under an object; mortars, light guns and airbursts dig none', () => {
  const { state, data } = testMatch([], { terrain: { '3,2': { ground: 'road' }, '4,2': { ground: 'shallow_water' }, '5,2': { ground: 'desert' }, '6,2': { ground: 'hardpan' }, '7,2': { ground: 'wadi' }, '8,2': { ground: 'field' }, '2,4': { object: 'rock' } } });
  const shell = (id, h) => terrain.damageHex(state, data, h, { amount: 100, pen: 50, weapon: weapon(id) }).state;
  const after = (id, h) => terrain.hexAt(shell(id, h), data, h).featureId;
  for (const id of ['25pdr_base_howitzer_uk', '105mm_howitzer_priest_us', '150mm_nebelwerfer_ger'])
    for (const h of [H(2, 2), H(6, 2), H(7, 2), H(8, 2)]) assert.equal(after(id, h), 'crater', `${id} at ${h.c},${h.r}`);
  for (const h of [H(3, 2), H(4, 2), H(5, 2)]) assert.equal(after('25pdr_base_howitzer_uk', h), null, `none at ${h.c},${h.r}`);
  assert.equal(after('25pdr_base_howitzer_uk', H(2, 4)), 'rock', 'an object stays as it is');
  for (const id of ['81mm_mortar_us', '75mm_pack_howitzer_us', '75mm_sherman_us', 'bl_5_5_airburst_howitzer_uk']) assert.equal(after(id, H(2, 2)), null, id);
  const dug = shell('25pdr_base_howitzer_uk', H(6, 2));
  assert.equal(terrain.hexAt(dug, data, H(6, 2)).feature.cover, 'light');
  assert.deepEqual([mv.stepCost(state, data, H(5, 2), H(6, 2), 'vehicle'), mv.stepCost(dug, data, H(5, 2), H(6, 2), 'vehicle')], [1, 2], 'hardpan: vehicles slow down in the crater');
  const crater = rules.objects[rules.craters.object];
  for (const g of rules.craters.ground) for (const cls of ['infantry', 'vehicle'])
    assert.ok(crater.cost[cls] >= rules.ground[g].cost[cls], `a crater never makes ${g} cheaper for ${cls}`);
});

test('craters: a delayed Priest barrage digs them where its shells land, at the next own turn start', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'priest_africa_uk', pos: H(1, 5), facing: 0 }, { team: 'red', sbps: 'grenadier_ger', pos: H(9, 8) }]);
  const step = (s, cmd) => apply(s, cmd, data, createRng(1)).state, craters = s => Object.keys(s.map.changes.hexes).filter(k => s.map.changes.hexes[k].object === 'crater');
  const ordered = step(state, { type: 'UseSkill', side: 'blue', unit: 'u1', ability: 'barrage_priest_uk', hex: H(9, 5) });
  assert.deepEqual(craters(ordered), [], 'nothing yet: the shells are on their way');
  const landed = step(step(ordered, { type: 'EndTurn', side: 'blue' }), { type: 'EndTurn', side: 'red' }), dug = craters(landed);
  const reach = data.units.ability.barrage_priest_uk.spread_hex + data.balance.indirect.blind.extra_spread_hex;
  assert.ok(dug.length >= 1 && dug.every(k => { const [c, r] = k.split(',').map(Number); return distance(H(c, r), H(9, 5)) <= reach; }), `craters around the aimed hex: ${dug}`);
});

test('compile: a point is one hex; its zone is the disk of its radius around it, cut at the map edge', () => {
  const { map, errors } = terrain.compileMap({ meta: { id: 'm', cols: 4, rows: 4 }, points: [{ id: 'v', kind: 'vp', hex: '0,1', radius: 1 }] }, rules);
  assert.deepEqual(errors, []);
  assert.deepEqual([...map.points[0].zone].sort(), ['0,0', '0,1', '0,2', '1,0', '1,1', '1,2']);
});

test('compile: decor passes through for the renderer; one off the map or turned toward a hex not beside it is an error', () => {
  const decor = [{ kind: 'jetty', hex: '1,1', to: '1,2' }, { kind: 'lamp', hex: '2,1', at: [1.5, -2] }];
  const { map, errors } = terrain.compileMap({ meta: { id: 'm', cols: 4, rows: 4 }, decor }, rules);
  assert.deepEqual(errors, []);
  assert.deepEqual(map.decor, decor);
  assert.equal(terrain.compileMap({ meta: { id: 'm', cols: 4, rows: 4 } }, rules).map.decor, undefined, 'none: no field');
  const bad = terrain.compileMap({ meta: { id: 'm', cols: 4, rows: 4 }, decor: [{ kind: 'jetty', hex: '9,9' }, { kind: 'jetty', hex: '1,1', to: '3,3' }] }, rules);
  assert.deepEqual(bad.map.decor, undefined);
  assert.deepEqual(bad.errors, ['decor jetty at 9,9: outside the map', 'decor jetty at 1,1: 3,3 is not beside it']);
});

test('compile: the map keeps its kind (balanced / historical) for the loader and the menus', () => {
  assert.equal(terrain.compileMap({ meta: { id: 'm', kind: 'historical', cols: 4, rows: 4 } }, rules).map.kind, 'historical');
});

test('new grounds and objects (2026-12-18): cover and move cost come from the rules, impassable where null', () => {
  const t = { '5,5': { ground: 'hardpan' }, '6,5': { ground: 'wadi' }, '7,5': { ground: 'mud' }, '8,5': { ground: 'marsh' },
    '5,6': { object: 'scree' }, '6,6': { object: 'olive_grove' }, '7,6': { object: 'vineyard' } };
  const { state, data } = testMatch([], { terrain: t });
  const cover = k => terrain.hexCover(state, data, H(...k.split(',').map(Number)));
  assert.deepEqual(Object.keys(t).map(cover), ['none', 'light', 'none', 'negative', 'light', 'light', 'light']);
  const cost = (k, cls) => { const b = H(...k.split(',').map(Number)); return mv.stepCost(state, data, neighbours(b)[3], b, cls); };
  assert.deepEqual(Object.keys(t).map(k => [cost(k, 'infantry'), cost(k, 'vehicle')]), [[1, 1], [1, 2], [2, 3], [3, null], [2, null], [1, 2], [1, 3]]);
  assert.equal(terrain.hexAt(state, data, H(6, 6)).feature.sight, 'partial');
});
