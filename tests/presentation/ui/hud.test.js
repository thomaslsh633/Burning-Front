import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hudModel } from '../../../src/presentation/ui/index.js';
import { createController } from '../../../src/presentation/controller/index.js';
import { createStore } from '../../../src/logic/store/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { createI18n } from '../../../src/services/i18n/index.js';
import { testMatch } from '../../helpers/match.js';

const H = (c, r) => ({ c, r });
const { t } = createI18n({ en: { 'ui.turn': 'Turn {n}', 'ui.tray.fx.hp': '+{v} HP', 'ui.side.blue': 'Blue', 'ui.res.manpower': 'MP', 'ui.res.munition': 'MUN', 'ui.res.fuel': 'FUEL', 'ui.vp': 'VP', 'unit.riflemen_us.name': 'Riflemen' } }, 'en');

test('HUD model: top bar with resources and net income, the selected unit card, units that can still act, the toast', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'blue', sbps: 'riflemen_us', pos: H(2, 7) }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 5) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data, zoom: 28 / 22 });
  let m = hudModel(store.getState(), ctl.ui(), data, t, ctl.actions());
  assert.equal(m.top.turn, 'Turn 1');
  assert.equal(m.top.sideLabel, 'Blue');
  assert.deepEqual(m.top.resources.map(r => [r.label, r.value]), [['MP', 600], ['MUN', 10], ['FUEL', 20]]);
  assert.ok(m.top.resources.every(r => Number.isFinite(r.income)));
  assert.deepEqual([m.card, m.next, m.toast], [null, 2, null]);
  assert.equal(ctl.ui().camera.zoom, 28 / 22, 'phones start zoomed so a hex is 48 dp');
  ctl.onIntent({ type: 'tapButton', id: 'next' });
  m = hudModel(store.getState(), ctl.ui(), data, t, ctl.actions());
  assert.deepEqual([m.card.id, m.card.name, m.card.alive, m.card.total], ['u1', 'Riflemen', 6, 6]);
  ctl.onIntent({ type: 'tapButton', id: 'next' });
  assert.equal(ctl.ui().selected, 'u2', 'next cycles through units that can still act');
  ctl.onIntent({ type: 'tapButton', id: 'hold' });
  ctl.onIntent({ type: 'tapButton', id: 'hold' });
  const { t: tr } = createI18n({ en: { 'reason.not_emplaced': 'Not set up' } }, 'en');
  assert.equal(hudModel(store.getState(), ctl.ui(), data, tr, ctl.actions()).toast, 'Not set up', 'a refusal becomes the toast, in the player\'s language');
});

test('unit card: collapsed core state; expanded a short summary and rank; an enemy card hides budget and ammo', async () => {
  const { unitCardModel } = await import('../../../src/presentation/ui/index.js');
  const { state, data } = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 5) }]);
  const own = unitCardModel(state, { selected: 'u1' }, data, t);
  assert.deepEqual([own.open, own.move > 0, own.action, typeof own.ammo, own.weapons], [false, true, 1, 'string', undefined]);
  const open = unitCardModel(state, { selected: 'u1', cardOpen: true }, data, t);
  assert.equal(open.summary.length, 4, 'role, vs infantry, vs armour, best range — not every weapon number');
  assert.equal(open.weapons, undefined);
  assert.deepEqual([open.rank, open.xp, typeof open.xpNext], [0, 0, 'number']);
  const enemy = unitCardModel(state, { selected: 'u2', cardOpen: true }, data, t);
  assert.deepEqual([enemy.move, enemy.ammo, enemy.cooldowns], [undefined, undefined, undefined]);
});

test('tray: a building\'s units (cost, why not), locked research / doctrine units and research, grouped; the picked tile\'s detail', async () => {
  const { trayModel, buildingModel } = await import('../../../src/presentation/ui/index.js');
  const { state: s0, data } = testMatch([], { production: [{ id: 'bx', type: 't1', team: 'blue', hexes: ['2,2'] }] });
  const state = { ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, resources: { manpower: 200, munition: 0, fuel: 20 } } } };
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(2, 2) });
  const top = trayModel(ctl.ui(), data, t, ctl.actions());
  assert.deepEqual(top.groups.flat().map(x => x.id), ['cat:production', 'cat:research'], 'a building: two category buttons');
  ctl.onIntent({ type: 'pickButton', id: 'cat:production' });
  const tray = trayModel(ctl.ui(), data, t, ctl.actions());
  assert.equal(tray.groups[0][0].id, 'cat:back', 'a secondary tray starts with back');
  const rifle = tray.groups.flat().find(x => x.id === 'produce:riflemen_us');
  assert.deepEqual([rifle.why, rifle.badge, rifle.icon, rifle.sub], ['cannot_afford', '270ui.res_short.manpower', '👥', ''], 'no population count on the tile');
  assert.ok(tray.groups.flat().some(x => x.locked && x.id.startsWith('locked:')), 'doctrine / research units shown locked');
  ctl.onIntent({ type: 'pickButton', id: 'produce:riflemen_us' });
  assert.equal(trayModel(ctl.ui(), data, t, ctl.actions()).detail.lines.length, 4, 'a unit in the detail: the short summary');
  ctl.onIntent({ type: 'pickButton', id: 'cat:back' });
  ctl.onIntent({ type: 'pickButton', id: 'cat:research' });
  ctl.onIntent({ type: 'pickButton', id: 'research:grenade_riflemen_us' });
  const d = trayModel(ctl.ui(), data, t, ctl.actions()).detail;
  assert.ok(d.cost.includes('100') && d.lines.length, 'detail: cost and turns');
  ctl.onIntent({ type: 'pickButton', id: 'research:grenade_riflemen_us' });   // second tap: start
  assert.equal(store.getState().teams.blue.research.length, 1);
  assert.equal(buildingModel(store.getState(), ctl.ui(), data, t).underway.length, 1, 'the building card shows it under way');
});

test('tray two-tap: an order picks first and acts on the second tap; a targeted one shows its tiles at once', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(4, 5) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  assert.deepEqual(ctl.actions().filter(a => a.group === 'act').map(a => a.id), ['attack', 'retreat']);
  ctl.onIntent({ type: 'pickButton', id: 'retreat' });
  assert.deepEqual(store.getState().units.u1.pos, H(2, 5), 'first tap only picks');
  ctl.onIntent({ type: 'pickButton', id: 'attack' });
  assert.deepEqual([ctl.ui().mode?.kind, ctl.highlights().target], ['attack', ['4,5']], 'attack: targets at once');
  ctl.onIntent({ type: 'pickButton', id: 'retreat' });
  ctl.onIntent({ type: 'pickButton', id: 'retreat' });
  assert.notDeepEqual(store.getState().units.u1.pos, H(2, 5), 'second tap: it falls back toward the rally point');
});

test('sheets: income sources add up to the net with upkeep; VP lists points and tickets', async () => {
  const { sheetModel } = await import('../../../src/presentation/ui/index.js');
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }], { structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['1,1'] }],
    points: [{ id: 'v', kind: 'vp', hex: '5,5', radius: 0 }] });
  const inc = sheetModel(state, { sheet: 'income' }, data, t);
  assert.deepEqual(inc.rows.map(r => r.label), ['ui.point.hq', 'ui.sheet.upkeep', 'ui.sheet.net']);
  const vp = sheetModel(state, { sheet: 'vp' }, data, t);
  assert.deepEqual(vp.rows.map(r => r.value), ['ui.point.neutral', `${state.teams.blue.tickets} : ${state.teams.red.tickets}`]);
});

test('unit tray: attack and abilities in the primary tray; weapons, construction, set up / rotate behind buttons; drag to rotate, then confirm; the arc', async () => {
  const { trayModel, unitSummary } = await import('../../../src/presentation/ui/index.js');
  const { state, data } = testMatch([{ team: 'blue', sbps: 'engineer_us', pos: H(2, 5) }, { team: 'blue', sbps: 'at_gun_57mm_us', pos: H(5, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(4, 3) }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  const ids = trayModel(ctl.ui(), data, t, ctl.actions()).groups.flat().map(x => x.id);
  assert.ok(ids.includes('attack') && ids.includes('skill:satchel_charge_engineers_us'), 'direct');
  assert.deepEqual(ids.filter(i => i.startsWith('cat:')), ['cat:weapons', 'cat:build']);
  assert.ok(!ids.some(i => i.startsWith('build:') || i.startsWith('upgrade:')), 'nested');
  assert.equal(ctl.highlights().arc, null, 'infantry fire all round');
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  assert.deepEqual(trayModel(ctl.ui(), data, t, ctl.actions()).groups.flat().filter(x => x.id.startsWith('cat:')).map(x => x.id), ['cat:emplace'], 'a heavy weapon: set up and rotation together');
  assert.deepEqual([ctl.highlights().arc.deg, ctl.highlights().arc.facing], [60, 0], 'an AT gun shows its 60° arc');
  ctl.onIntent({ type: 'pickButton', id: 'cat:emplace' });
  ctl.onIntent({ type: 'pickButton', id: 'turn' });
  assert.deepEqual(trayModel(ctl.ui(), data, t, ctl.actions()).groups.flat().map(x => x.id), ['turn:confirm', 'turn:cancel'], 'the turn stage: confirm or cancel');
  ctl.onIntent({ type: 'dragHex', ...H(2, 5) });   // drag toward the west
  assert.deepEqual([ctl.highlights().move, ctl.highlights().target], [[], []], 'the turn stage shows only the arc, no move or target tiles');
  assert.deepEqual([ctl.ui().mode.facing, ctl.highlights().arc.facing, store.getState().units.u2.facing], [3, 3, 0], 'the arc follows; nothing turned yet');
  ctl.onIntent({ type: 'pickButton', id: 'turn:confirm' });
  assert.deepEqual([store.getState().units.u2.facing, ctl.ui().mode], [3, null], 'confirm turns it');
  assert.ok(ctl.highlights().arc.hexes.includes('3,5') && !ctl.highlights().arc.hexes.includes('6,5'), 'the tiles inside the fan are its range');
  ctl.onIntent({ type: 'pickButton', id: 'turn' });
  ctl.onIntent({ type: 'dragHex', ...H(3, 3) });
  assert.ok(ctl.ui().mode.facing % 1 !== 0, 'aimed straight at the hex, not snapped to 60° steps');
  const { state: s2 } = testMatch([{ team: 'blue', sbps: 'greyhound_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 3) }]);
  const ctl2 = createController({ store: createStore(s2, data, { rngFrom: s => createRng({ state: s }) }), data });
  ctl2.onIntent({ type: 'tapHex', ...H(2, 5) });
  assert.deepEqual(trayModel(ctl2.ui(), data, t, ctl2.actions()).groups.flat().filter(x => x.id.startsWith('cat:')).map(x => x.id), ['cat:weapons', 'cat:upgrades'],
    'a Greyhound: its .50 cal under Weapons, its side skirts under Upgrades');
  ctl2.onIntent({ type: 'pickButton', id: 'cat:upgrades' });
  ctl2.onIntent({ type: 'pickButton', id: 'upgrade:greyhound_side_skirt_us' });
  const skirts = trayModel(ctl2.ui(), data, t, ctl2.actions()).detail;
  assert.deepEqual([skirts.icon, skirts.lines], ['⚙', ['+80 HP']], 'the detail names what the upgrade does');
  const rif = unitSummary('riflemen_us', data), at = unitSummary('at_gun_57mm_us', data);
  assert.deepEqual([rif.role, rif.infantry, rif.armour], ['anti_infantry', 'strong', 'none']);
  assert.deepEqual([at.role, at.armour], ['anti_tank', 'strong']);
});

test('D3-3e: combat preview panel, inspect cards (enemy unit, terrain), undo flag', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(5, 5), facing: 3 }]);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) }), ctl = createController({ store, data });
  const model = () => hudModel(store.getState(), ctl.ui(), data, t, ctl.actions(), { canUndo: ctl.canUndo() });
  assert.equal(model().preview, null);
  ctl.onIntent({ type: 'tapHex', ...H(2, 5) });
  ctl.onIntent({ type: 'tapHex', ...H(5, 5) });
  const p = model().preview;
  assert.match(p.title, /^Riflemen → /);
  assert.ok(p.loss > 0 && p.loss <= 100);
  assert.ok(p.lines.length >= 2);
  ctl.onIntent({ type: 'back' });
  ctl.onIntent({ type: 'longPress', ...H(5, 5) });
  const c = model().card;
  assert.deepEqual([c.id, c.open, c.move, c.cooldowns], ['u2', true, undefined, undefined], 'enemy card: expanded, no budget or cooldowns');
  ctl.onIntent({ type: 'back' });
  ctl.onIntent({ type: 'longPress', ...H(7, 7) });
  const terr = model().card;
  assert.equal(terr.kind, 'terrain');
  assert.equal(terr.rows.length, 4, 'cover, infantry and vehicle move cost, elevation (no smoke)');
  assert.equal(model().undo, false);
});

test('D3-4: turn curtain lists losses, kills and points since the side last ended its turn; playback hides undo / next', async () => {
  const { curtainModel } = await import('../../../src/presentation/ui/index.js');
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }]);
  const events = [{ type: 'UnitDestroyed', unit: 'u7', team: 'red', sbps: 'grenadier_ger' }, { type: 'UnitDestroyed', unit: 'u1', team: 'blue', sbps: 'riflemen_us' },
    { type: 'PointCaptured', point: 'p1', team: 'red', from: null }, { type: 'PointNeutralised', point: 'p2', team: 'red', from: 'blue' }];
  const c = curtainModel(state, 'blue', events, t);
  assert.equal(c.turn, 'Turn 1');
  assert.deepEqual(c.lines, [t('ui.curtain.lost', { list: 'Riflemen' }), t('ui.curtain.killed', { list: 'grenadier ger' }), t('ui.curtain.points_lost', { n: 1 })],
    'red took a neutral point: not ours to lose; red neutralised ours: lost');
  assert.equal(curtainModel(state, 'blue', [], t).lines.length, 1, 'a quiet turn says so');
  const m = hudModel(state, { camera: { yaw: 45, zoom: 1 } }, data, t, [], { canUndo: true, playback: { busy: true, speed: 2 }, curtain: c });
  assert.deepEqual([m.undo, m.playback.speed, m.curtain.side], [false, 2, 'blue']);
});

test('D3-5: result and after-action report from the final state and the logged events', async () => {
  const { resultModel } = await import('../../../src/presentation/ui/index.js');
  const { state: s0, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 5) }]);
  const state = { ...s0, match: { ...s0.match, turn: 7, over: { winner: 'blue', reason: 'annihilation' } }, units: { ...s0.units, u1: { ...s0.units.u1, xp: 200, rank: 1 } } };
  const log = [{ type: 'UnitProduced', team: 'blue' }, { type: 'UnitProduced', team: 'blue' }, { type: 'UnitDestroyed', team: 'red' }, { type: 'UnitDestroyed', team: 'blue' }];
  const r = resultModel(state, log, t);
  assert.deepEqual([r.winner, r.sides.map(x => [x.side, x.produced, x.lost, x.destroyed])], ['blue', [['blue', 2, 1, 1], ['red', 0, 1, 1]]]);
  assert.match(r.sides[0].mvp, /Riflemen/);
  assert.equal(r.sides[1].mvp, '—', 'no experience: no MVP');
  assert.equal(resultModel({ ...state, match: { ...state.match, over: { winner: null, reason: 'round_cap' } } }, [], t).winner, null);
});

test('D3-5: stored settings are read over the defaults; damaged entries cannot break the page', async () => {
  const { withDefaults, DEFAULT_SETTINGS } = await import('../../../src/presentation/ui/index.js');
  assert.deepEqual(withDefaults(null), { ...DEFAULT_SETTINGS });
  assert.deepEqual(withDefaults({ lang: 'ko', speed: 2, reduceMotion: true, volume: 0, colours: { british: '#112233', german: 'red', nope: '#000000' }, junk: 1 }),
    { lang: 'ko', speed: 2, reduceMotion: true, volume: 0, colours: { british: '#112233' } });
  assert.deepEqual(withDefaults({ lang: 'fr', speed: 9, volume: 7 }), { ...DEFAULT_SETTINGS });
});

test('D4-4: briefing, the objectives panel (hidden ones stay hidden), the mission result with stars', async () => {
  const { briefingModel, objectivesModel, resultModel } = await import('../../../src/presentation/ui/index.js');
  const { startMission, missionTick } = await import('../../../src/logic/mission/index.js');
  const { gameData } = await import('../../helpers/game-data.js');
  const data = gameData(), base = data.missions.test_reach;
  const mission = { ...base, objectives: [...base.objectives, { id: 'secret', type: 'eliminate', text: 'x.secret', hidden: true }] };
  const d = { ...data, missions: { ...data.missions, test_reach: mission } };
  const b = briefingModel(mission, t);
  assert.deepEqual(b.objectives.map(o => [o.id, o.primary]), [['reach_ridge', true], ['keep_patrol', true], ['silence_mg', false]], 'primary first; hidden left out');
  assert.ok(b.turns, 'turn limit and par shown');
  const s0 = startMission(mission, d, 1), panel = objectivesModel(s0, d, t);
  assert.deepEqual(panel.lines.map(o => o.mark), ['☐', '☐', '☐']);
  assert.equal(objectivesModel({ ...s0, mission: undefined }, d, t), null);
  const won = missionTick({ ...s0, match: { ...s0.match, turn: 3 }, units: { ...s0.units, patrol: { ...s0.units.patrol, pos: { c: 26, r: 12 } } } }, d).state;
  const r = resultModel(won, [], t, mission);
  assert.deepEqual([r.winner, r.stars, r.objectives[0].mark], ['blue', 2, '✓'], 'the win and par; secondary objectives still open (the hidden one counts)');
  assert.equal(r.objectives.find(o => o.id === 'keep_patrol').mark, '✓', 'a protect objective kept to the end counts as done');
});
