import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createController } from '../../src/presentation/controller/index.js';
import { debugText } from '../../src/presentation/greybox/index.js';
import { createRenderer as createView } from '../../src/presentation/render/index.js';
import { createStore } from '../../src/logic/store/index.js';
import { createRng } from '../../src/services/rng/index.js';
import { testMatch } from '../helpers/match.js';

const H = (c, r) => ({ c, r });
const setup = () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(5, 5), facing: 3 }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) });
  return { store, data, ctl: createController({ store, data }) };
};

test('two-tap move: select, preview, confirm; a tap elsewhere cancels', () => {
  const { store, ctl } = setup();
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  assert.equal(ctl.ui().selected, 'u1');
  ctl.onIntent({ type: 'tapHex', ...H(3, 5) });
  assert.deepEqual(ctl.ui().preview.cmd, { type: 'Move', side: 'blue', unit: 'u1', to: H(3, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(2, 6) });
  assert.deepEqual(ctl.ui().preview.cmd.to, H(2, 6), 'another hex: a new preview, nothing moved');
  ctl.onIntent({ type: 'tapHex', ...H(2, 6) });
  assert.deepEqual(store.getState().units.u1.pos, H(2, 6));
  assert.equal(ctl.ui().preview, null);
});

test('two-tap attack with the preview numbers; refusals become a message; end turn', () => {
  const { store, data, ctl } = setup();
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  assert.ok(ctl.ui().preview.attack.weapons.length > 0);
  assert.match(debugText(store.getState(), ctl.ui(), data), /preview → u2: expected kills/);
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  assert.equal(store.getState().units.u1.budget.fired, true);
  ctl.onIntent({ type: 'tapButton', id: 'hold' });
  assert.equal(ctl.ui().message, 'not_emplaced', 'a refusal keeps its reason code');
  ctl.onIntent({ type: 'tapButton', id: 'end' });
  assert.equal(store.getState().match.side, 'red');
  assert.equal(ctl.ui().selected, null);
});

test('view: hex centres and the tap mapping agree', () => {
  const v = createView(20);
  v.fit(10, 8);
  for (const h of [H(0, 0), H(3, 4), H(9, 7)]) { const p = v.centre(h); assert.deepEqual(v.toHex(p.x, p.y), h); }
  assert.equal(v.toHex(-50, -50), null);
});

test('camera: the angle stays fixed; yaw turns in 60° steps, zoom within 0.5–3', () => {
  const { ctl } = setup();
  assert.deepEqual(ctl.ui().camera, { yaw: 45, zoom: 1 });
  ctl.onIntent({ type: 'tapButton', id: 'rotateRight' });
  ctl.onIntent({ type: 'tapButton', id: 'rotateRight' });
  assert.equal(ctl.ui().camera.yaw, 165);
  for (let i = 0; i < 6; i++) ctl.onIntent({ type: 'tapButton', id: 'rotateLeft' });
  assert.equal(ctl.ui().camera.yaw, 165, 'a full turn comes back');
  ctl.onIntent({ type: 'zoom', factor: 10 });
  assert.equal(ctl.ui().camera.zoom, 3);
  ctl.onIntent({ type: 'tapButton', id: 'zoomOut' });
  assert.equal(ctl.ui().camera.zoom, 2.4);
});

test('view: taps map back to hexes at any yaw and zoom', () => {
  for (const [yaw, size] of [[45, 22], [165, 30], [285, 12]]) {
    const v = createView(size, { yaw });
    v.fit(12, 9);
    for (const h of [H(0, 0), H(5, 4), H(11, 8)]) { const p = v.centre(h); assert.deepEqual(v.toHex(p.x, p.y), h, `yaw ${yaw}`); }
  }
});

test('production: tap an own tier building, pick a unit, tap a free hex beside it', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'hmg_30cal_us', pos: H(6, 6) }], { production: [{ id: 'b1', type: 't1', team: 'blue', hexes: ['2,2'] }] });
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(2, 2) });
  assert.equal(ctl.ui().building, 'b1');
  assert.ok(ctl.actions().some(a => a.id === 'produce:riflemen_us'));
  ctl.onIntent({ type: 'tapButton', id: 'produce:riflemen_us' });
  ctl.onIntent({ type: 'tapHex', ...H(3, 2) });
  const made = Object.values(store.getState().units).find(u => u.sbps === 'riflemen_us');
  assert.deepEqual(made?.pos, H(3, 2));
  assert.equal(ctl.ui().mode, null);
});

test('conversions: listed for the selected unit; a research one is shown locked, a former battlegroup one is not', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'hmg_30cal_us', pos: H(6, 6) }, { team: 'blue', sbps: 'sherman_us', pos: H(8, 6) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  const convs = hex => { ctl.onIntent({ type: 'tapHex', ...hex }); return ctl.actions().filter(a => a.id.startsWith('convert:')); };
  const mg = convs(H(6, 6));
  assert.deepEqual(mg.map(a => a.id), ['convert:hmg_50cal_us']);
  assert.doesNotMatch(mg[0].label, /needs_doctrine/);
  const tank = convs(H(8, 6));
  assert.deepEqual(tank.map(a => [a.id, a.disabled]), [['convert:sherman_76mm_us', true]]);
  assert.match(tank[0].label, /needs_research/);
});

test('upgrades: listed for the selected unit, locked without the unlock', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(6, 6) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(6, 6) });
  const bar = ctl.actions().find(a => a.id === 'upgrade:bar_rifleman_squad_us');
  assert.equal(bar.disabled, true);
  assert.match(bar.label, /needs_unlock/);
});

test('transport: Board is offered next to an own half-track; inside, a tap on a hex beside it gets out', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'blue', sbps: 'halftrack_us', pos: H(3, 5) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  assert.ok(ctl.actions().some(a => a.id === 'board:u2'));
  ctl.onIntent({ type: 'tapButton', id: 'board:u2' });
  assert.equal(store.getState().units.u1.container, 'u2');
  ctl.onIntent({ type: 'tapHex', ...H(3, 5) });
  assert.ok(ctl.actions().some(a => a.id === 'unload'), 'the half-track shows its passengers');
  ctl.onIntent({ type: 'tapButton', id: 'unload' });
  assert.equal(store.getState().units.u1.fsm.location, 'ON_MAP');
});

test('build: an engineer picks a position from its build menu and taps a hex; then works on the site', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(3, 3) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(3, 3) });
  assert.ok(ctl.actions().some(a => a.id === 'build:fighting_position_us'));
  ctl.onIntent({ type: 'tapButton', id: 'build:fighting_position_us' });
  ctl.onIntent({ type: 'tapHex', ...H(4, 3) });
  assert.equal(store.getState().units.u2.fsm.life, 'CONSTRUCTING');
  assert.match(debugText(store.getState(), { ...ctl.ui(), selected: 'u2' }, data), /site: 1 turns of work left/);
});

test('abilities: listed with cost and why one is locked; pick one, tap the hex', () => {
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'grenadier_ger', pos: H(3, 5) }, { team: 'red', sbps: 'riflemen_us', pos: H(5, 5) }]);
  const state = { ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, resources: { manpower: 600, munition: 100, fuel: 0 } } } };
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(3, 5) });
  assert.ok(ctl.actions().find(a => a.id === 'skill:grenade_assault_grenadier_ger').disabled, 'needs research');
  ctl.onIntent({ type: 'tapButton', id: 'skill:grenade_m24_stick_grenadier_ger' });
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  assert.equal(store.getState().units.u1.cooldowns.grenade_m24_stick_grenadier_ger, 3);
});

test('research: a selected building lists its research with cost and turns; a tap starts it', () => {
  const { state: s0, data } = testMatch([], { production: [{ id: 'bx', type: 't1', team: 'blue', hexes: ['2,2'] }] });
  const state = { ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, resources: { manpower: 600, munition: 0, fuel: 100 } } } };
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(2, 2) });
  const r = ctl.actions().find(a => a.id === 'research:grenade_riflemen_us');
  assert.deepEqual([r.group, r.cost, r.sub, r.why], ['res', { manpower: 100, fuel: 10 }, { turns: 3 }, null]);
  ctl.onIntent({ type: 'tapButton', id: 'research:grenade_riflemen_us' });
  assert.match(debugText(store.getState(), ctl.ui(), data), /researching: grenade_riflemen_us \(3 turns\)/);
});

test('doctrine: with nothing selected the side is offered its battlegroups once', () => {
  const { state, data } = testMatch([]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  assert.ok(ctl.actions().some(a => a.id === 'doctrine:airborne'));
  ctl.onIntent({ type: 'tapButton', id: 'doctrine:airborne' });
  assert.equal(store.getState().teams.blue.doctrine, 'airborne');
  assert.deepEqual(ctl.actions(), []);
});

test('phases: select shows move tiles; an attack or skill hides them and shows its targets, then the area; an empty tap goes back', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(2, 5), stance: 'EMPLACED' }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 5) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  assert.equal(ctl.highlights().move.length, 0, 'an emplaced mortar does not move');
  ctl.onIntent({ type: 'tapButton', id: 'skill:barrage_81mm_mortar_us' });
  let h = ctl.highlights();
  assert.ok(h.target.includes('8,5') && !h.target.includes('3,5'), 'castable range: 3–12 hexes');
  assert.deepEqual([h.move, h.aoe], [[], []]);
  ctl.onIntent({ type: 'tapHex', ...H(8, 5) });
  assert.deepEqual(ctl.highlights().aoe, ['8,5'], 'the area: spread 0, the aimed hex');
  ctl.onIntent({ type: 'tapHex', ...H(8, 5) });
  assert.ok(store.getState().units.u1.cooldowns.barrage_81mm_mortar_us, 'cast');

  const { state: s2, data: d2 } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(4, 5) }]);
  const st2 = createStore(s2, d2, { rngFrom: s => createRng({ state: s }) }), c2 = createController({ store: st2, data: d2 });
  c2.onIntent({ type: 'tapHex', ...H(2, 5) });
  assert.ok(c2.highlights().move.length > 0);
  c2.onIntent({ type: 'tapButton', id: 'attack' });
  assert.deepEqual([c2.highlights().move, c2.highlights().target], [[], ['4,5']]);
  c2.onIntent({ type: 'tapHex', ...H(2, 8) });
  assert.equal(c2.ui().mode, null, 'an empty hex cancels the attack');
  assert.ok(c2.highlights().move.length > 0);
  assert.deepEqual(c2.highlights().target, ['4,5'], 'enemies it can attack are outlined red with the move tiles (playtest 2026-12-11)');
});

test('a tap off the map or on a hex the unit cannot use drops the mode, then the selection (playtest 2026-12-11)', () => {
  const { ctl } = setup();
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  ctl.onIntent({ type: 'tapButton', id: 'attack' });
  ctl.onIntent({ type: 'tapOutside' });
  assert.deepEqual([ctl.ui().mode, ctl.ui().selected], [null, 'u1'], 'first the mode');
  ctl.onIntent({ type: 'tapOutside' });
  assert.equal(ctl.ui().selected, null, 'then the selection');
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(11, 0) });
  assert.equal(ctl.ui().selected, null, 'a hex out of reach deselects');
});

test('deploy and disembark tiles are blue; a transport marks adjacent units B, a supply truck S; a tap boards or resupplies', () => {
  const map = { production: [{ id: 'bx', type: 't1', team: 'blue', hexes: ['1,1'] }] };
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'halftrack_us', pos: H(5, 5) }, { team: 'blue', sbps: 'riflemen_us', pos: H(6, 5) },
    { team: 'blue', sbps: 'truck_4x4_us', pos: H(8, 8) }, { team: 'blue', sbps: 'riflemen_us', pos: H(9, 8) }], map);
  const state = { ...s0, units: { ...s0.units, u4: { ...s0.units.u4, ammo: 2 } } };
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(1, 1) });
  ctl.onIntent({ type: 'tapButton', id: 'produce:riflemen_us' });
  assert.ok(ctl.highlights().blue.includes('2,1') && !ctl.highlights().blue.includes('5,5'), 'deploy: free hexes beside the building');
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });   // not a blue hex: refused, mode ends
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  assert.deepEqual(ctl.highlights().icons, [{ unit: 'u2', icon: 'board' }]);
  ctl.onIntent({ type: 'tapHex', ...H(6, 5) });
  assert.equal(store.getState().units.u2.container, 'u1', 'the transport boards the marked unit');
  ctl.onIntent({ type: 'tapButton', id: 'end' });
  ctl.onIntent({ type: 'tapButton', id: 'end' });   // the passenger's next turn: move points to get out
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  ctl.onIntent({ type: 'tapButton', id: 'exit:u2' });
  assert.ok(ctl.highlights().blue.includes('5,6') && !ctl.highlights().blue.includes('5,5'));
  ctl.onIntent({ type: 'tapHex', ...H(5, 6) });
  assert.deepEqual(store.getState().units.u2.pos, H(5, 6));
  ctl.onIntent({ type: 'tapHex', ...H(8, 8) });
  assert.deepEqual(ctl.highlights().icons, [{ unit: 'u4', icon: 'supply' }], 'short of ammo: S before B');
  ctl.onIntent({ type: 'tapHex', ...H(9, 8) });
  assert.equal(store.getState().units.u4.ammo, data.units.sbps.riflemen_us.supply.ammo);
});

test('boarding by tapping: a selected squad taps its own transport', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(4, 5) }, { team: 'blue', sbps: 'halftrack_us', pos: H(5, 5) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(4, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  assert.equal(store.getState().units.u1.container, 'u2');
});

test('map UI: fog and hidden enemies; a move preview has its path and the cover at the end; an attack preview its sight line', () => {
  const map = { terrain: { '3,6': { object: 'forest' } } };
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(6, 5) },
    { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }], map);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  let h = ctl.highlights();
  assert.ok(h.fog.includes('11,9') && !h.fog.includes('3,5'), 'far hexes are fogged');
  assert.deepEqual(h.hidden, ['u3'], 'an enemy out of sight is not drawn');
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(3, 6) });
  h = ctl.highlights();
  assert.deepEqual([h.path[0].key, h.path.at(-1).key], ['2,5', '3,6'], 'path from the unit to the destination');
  assert.equal(h.cover.centre, 'light', 'the (light-cover) forest is the destination\'s own cover');
  ctl.onIntent({ type: 'tapHex', ...H(6, 5) });
  assert.deepEqual([ctl.highlights().los.from, ctl.highlights().los.to, typeof ctl.highlights().los.kind], [H(2, 5), H(6, 5), 'string']);
});

test('cover bands while ordering, and the move preview\'s shields (map-presentation-plan §1, §2)', async () => {
  const { edgeKey, neighbours, equals } = await import('../../src/logic/hex/index.js');
  const { coverAgainst, coverEntry } = await import('../../src/logic/vision/index.js');
  const wall = edgeKey(H(3, 5), 0), hedge = edgeKey(H(3, 5), 3), fence = edgeKey(H(3, 5), 1);
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(6, 5) },
    { team: 'blue', sbps: 'sherman_us', pos: H(2, 8) }], { edges: { [wall]: 'stone_wall', [hedge]: 'hedge', [fence]: 'fence' } });
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  assert.deepEqual(ctl.highlights().bands, [], 'nothing selected: no bands');
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  let h = ctl.highlights();
  const bands = h.bands.map(b => [edgeKey(b.hex, b.d), b.kind]);
  assert.deepEqual(bands.sort(), [[wall, 'heavy'], [hedge, 'light']].sort(), 'the wall and the hedge near it, each once; the fence gives no cover');
  assert.equal(ctl.highlights().bands, h.bands, 'worked out once per state and selection');
  ctl.onIntent({ type: 'tapHex', ...H(3, 5) });   // the move preview
  h = ctl.highlights();
  assert.deepEqual(h.cover.edges.map(e => [e.d, e.kind]), [[0, 'heavy'], [3, 'light']]);
  const entry = neighbours(H(3, 5)).findIndex(n => equals(n, coverEntry(state, data, H(6, 5), H(3, 5))));
  assert.deepEqual([entry, h.cover.edges.filter(e => e.lit).map(e => e.d)], [0, [0]], 'the wall faces the enemy: lit; the hedge behind is faint');
  const rank = { none: 0, light: 1, heavy: 2 }, best = [h.cover.centre, ...h.cover.edges.filter(e => e.lit).map(e => e.kind)].sort((a, b) => rank[b] - rank[a])[0];
  assert.equal(best, coverAgainst(state, data, { ...state.units.u1, pos: H(3, 5) }, H(6, 5)), 'centre and lit edge: what the shot would use');
  ctl.onIntent({ type: 'tapHex', ...H(2, 8) });   // a tank: no cover, no bands, no shields
  ctl.onIntent({ type: 'tapHex', ...H(3, 8) });
  h = ctl.highlights();
  assert.equal(h.path.length > 1, true);
  assert.deepEqual([h.bands, h.cover], [[], null]);
});

test('D3-3e: undo takes back a move; back steps out mode → selection; rotate turns the map', () => {
  const { store, ctl } = setup();
  assert.equal(ctl.canUndo(), false);
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(3, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(3, 5) });
  assert.deepEqual(store.getState().units.u1.pos, H(3, 5));
  assert.equal(ctl.canUndo(), true);
  ctl.onIntent({ type: 'tapButton', id: 'undo' });
  assert.deepEqual(store.getState().units.u1.pos, H(2, 5));
  ctl.onIntent({ type: 'tapButton', id: 'attack' });
  assert.equal(ctl.ui().mode.kind, 'attack');
  ctl.onIntent({ type: 'back' });
  assert.deepEqual([ctl.ui().mode, ctl.ui().selected], [null, 'u1'], 'first back leaves the mode');
  ctl.onIntent({ type: 'back' });
  assert.equal(ctl.ui().selected, null, 'second back deselects');
  const yaw = ctl.ui().camera.yaw;
  ctl.onIntent({ type: 'rotate', step: 1 });
  assert.equal(ctl.ui().camera.yaw, (yaw + 60) % 360);
  ctl.onIntent({ type: 'rotate', deg: -12.5 });
  assert.equal(ctl.ui().camera.yaw, (yaw + 60 - 12.5 + 360) % 360, 'a twist turns by its own angle');
});

test('D3-3e: a long press shows a unit or a hex without selecting; the next tap only closes it', () => {
  const { ctl } = setup();
  ctl.onIntent({ type: 'longPress', ...H(5, 5) });
  assert.deepEqual([ctl.ui().inspect, ctl.ui().selected], [{ unit: 'u2' }, null], 'a seen enemy');
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  assert.deepEqual([ctl.ui().inspect, ctl.ui().selected], [null, null], 'the tap closed the card and did nothing else');
  ctl.onIntent({ type: 'longPress', ...H(7, 7) });
  assert.deepEqual(ctl.ui().inspect, { hex: H(7, 7) });
  ctl.onIntent({ type: 'back' });
  assert.equal(ctl.ui().inspect, null);
});

test('D4-3 mission deployment: the allowed units in the tray, blue tiles in the zone, a tap buys and places, End starts', async () => {
  const { startMission } = await import('../../src/logic/mission/index.js');
  const { gameData } = await import('../helpers/game-data.js');
  const data = gameData(), store = createStore(startMission(data.missions.test_reach, data, 1), data, { rngFrom: s => createRng({ state: s }) });
  const ctl = createController({ store, data });
  assert.deepEqual(ctl.actions().map(a => a.id), data.missions.test_reach.sides.blue.allowed.map(id => `deploy:${id}`));
  ctl.onIntent({ type: 'pickButton', id: 'deploy:riflemen_us' });
  const blue = ctl.highlights().blue;
  assert.ok(blue.length > 0 && blue.every(k => data.missions.test_reach.areas.west.includes(k)), 'only free zone hexes');
  const [c, r] = blue[0].split(',').map(Number), before = Object.keys(store.getState().units).length;
  ctl.onIntent({ type: 'tapHex', c, r });
  assert.equal(Object.keys(store.getState().units).length, before + 1);
  ctl.onIntent({ type: 'tapButton', id: 'end' });
  assert.deepEqual([store.getState().mission.deploying, store.getState().match.side], [false, 'blue']);
});

test('engineers: tier sites sit in the Construction tray with their reason; the first pick shows the site, the second starts work', () => {
  const map = { production: [{ id: 'b1', type: 't1', team: 'blue', hexes: ['3,3'] }, { id: 'b2', type: 't2a', team: 'blue', hexes: ['9,8'] }] };
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(4, 4) }, { team: 'blue', sbps: 'riflemen_us', pos: H(6, 4) }], map);
  const site = { hp: 0, collapsed: true, unbuilt: true }, state = { ...s0, map: { ...s0.map, changes: { ...s0.map.changes, structures: { b1: site, b2: site } } } };
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(6, 4) });
  assert.ok(!ctl.actions().some(a => a.id.startsWith('rebuild:')), 'riflemen do not build');
  ctl.onIntent({ type: 'tapHex', ...H(4, 4) });
  const sites = Object.fromEntries(ctl.actions().filter(a => a.id.startsWith('rebuild:')).map(a => [a.id, a]));
  assert.deepEqual([sites['rebuild:b1'].cat, sites['rebuild:b1'].ref, sites['rebuild:b1'].why], ['buildings', { type: 'slot', id: 't1' }, null]);
  assert.equal(sites['rebuild:b2'].why, 'needs_tier');
  ctl.onIntent({ type: 'pickButton', id: 'rebuild:b1' });
  assert.ok(ctl.highlights().blue.includes('3,3'), 'the picked site shows');
  ctl.onIntent({ type: 'pickButton', id: 'rebuild:b1' });
  assert.ok(store.getState().map.changes.structures.b1.work > 0, 'work started');
});

test('repair: an engineer beside a damaged own vehicle gets a wrench tile for it; first pick shows it, second repairs', () => {
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(3, 3) }, { team: 'blue', sbps: 'sherman_us', pos: H(4, 3) }]);
  const state = { ...s0, units: { ...s0.units, u2: { ...s0.units.u2, members: [{ ...s0.units.u2.members[0], hp: 100 }] } } };
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(3, 3) });
  const tile = ctl.actions().find(a => a.id === 'repair:u2');
  assert.deepEqual([tile.kind, tile.ref, tile.why], ['repair', { type: 'unit', id: 'sherman_us' }, null]);
  ctl.onIntent({ type: 'pickButton', id: 'repair:u2' });
  assert.ok(ctl.highlights().blue.includes('4,3'));
  ctl.onIntent({ type: 'pickButton', id: 'repair:u2' });
  assert.ok(store.getState().units.u2.members[0].hp > 100);
});

test('a long press on a unit shows its range: its longest weapon, all round, tiles in reach', () => {
  const { ctl, data, store } = setup();
  ctl.onIntent({ type: 'longPress', ...H(5, 5) });
  const arc = ctl.highlights().arc, u = store.getState().units.u2;
  assert.deepEqual([arc.pos, arc.deg], [u.pos, 360]);
  assert.ok(arc.range >= 1 && arc.hexes.includes('5,4') && !arc.hexes.includes('5,5'), 'the hexes around it, not its own');
  ctl.onIntent({ type: 'tapHex', ...H(0, 0) });
  assert.equal(ctl.highlights().arc, null, 'the next tap closes it');
  assert.ok(data);
});

test('blind fire: attack mode outlines the unseen hexes a mortar can shell; first tap shows the landing area, second tap fires', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(1, 5), stance: 'EMPLACED' }, { team: 'red', sbps: 'grenadier_ger', pos: H(9, 5) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(1, 5) });
  ctl.onIntent({ type: 'tapButton', id: 'attack' });
  assert.ok(ctl.highlights().target.includes('9,5') && !ctl.highlights().target.includes('4,5'));
  ctl.onIntent({ type: 'tapHex', ...H(9, 5) });
  assert.equal(ctl.ui().preview.cmd.type, 'AttackHex');
  assert.equal(ctl.highlights().aoe.length, 7, 'spread 0 + 1 blind: the hex and its six neighbours');
  ctl.onIntent({ type: 'tapHex', ...H(9, 5) });
  assert.equal(store.getState().units.u1.budget.action, 0, 'fired');
});

test('fortify: an engineer\'s build tray lists sandbags, wire, tank traps and mines; picking one shows where, a tap places it', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(3, 4) }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(3, 4) });
  const ids = ctl.actions().filter(a => a.id.startsWith('fortify:')).map(a => a.id).sort();
  assert.deepEqual(ids, ['fortify:mine', 'fortify:sandbag_row', 'fortify:tank_trap', 'fortify:wire']);
  ctl.onIntent({ type: 'tapButton', id: 'fortify:sandbag_row' });
  const blue = ctl.highlights().blue;
  assert.ok(blue.includes('4,4') && blue.includes('5,4') && !blue.includes('3,4') && !blue.includes('6,4'), '1–2 hexes away');
  ctl.onIntent({ type: 'tapHex', ...H(4, 4) });
  assert.ok(Object.keys(store.getState().map.changes.segments).some(k => k.startsWith('placed:')));
  assert.deepEqual(ctl.highlights().mines, []);
});

test('sweep and mend: found enemy mines show, the Clear mine tile clears one; a damaged bridge in reach is mended from the Buildings tray', async () => {
  const { placeFortification } = await import('../../src/logic/terrain/index.js');
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(3, 4) }, { team: 'red', sbps: 'grenadier_ger', pos: H(11, 9) }],
    { terrain: { '5,4': { ground: 'deep_water' } }, structures: [{ id: 'br', kind: 'bridge', hexes: ['5,4'] }] });
  const mined = placeFortification(s0, data, H(4, 4), 'mine', 'red').state;
  const state = { ...mined, map: { ...mined.map, changes: { ...mined.map.changes, structures: { br: { hp: 900 } } } } };
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(3, 4) });
  assert.deepEqual(ctl.highlights().found, ['4,4']);
  const mend = ctl.actions().find(a => a.id === 'mend:br');
  assert.deepEqual([mend.cat, mend.ref], ['buildings', { type: 'slot', id: 'bridge' }]);
  ctl.onIntent({ type: 'tapButton', id: 'sweep' });
  assert.deepEqual(ctl.highlights().blue, ['4,4']);
  ctl.onIntent({ type: 'tapHex', ...H(4, 4) });
  assert.deepEqual(store.getState().map.changes.mines, {});
});
