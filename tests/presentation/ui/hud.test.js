import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hudModel } from '../../../src/presentation/ui/index.js';
import { createController } from '../../../src/presentation/controller/index.js';
import { createStore } from '../../../src/logic/store/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { createI18n } from '../../../src/services/i18n/index.js';
import { testMatch } from '../../helpers/match.js';

const H = (c, r) => ({ c, r });
const { t } = createI18n({ en: { 'ui.turn': 'Turn {n}', 'ui.side.blue': 'Blue', 'ui.res.manpower': 'MP', 'ui.res.munition': 'MUN', 'ui.res.fuel': 'FUEL', 'ui.vp': 'VP', 'unit.riflemen_us.name': 'Riflemen' } }, 'en');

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
  assert.ok(hudModel(store.getState(), ctl.ui(), data, t, ctl.actions()).toast, 'a refusal becomes the toast');
});

test('unit card: collapsed core state; expanded weapons, armour, rank; an enemy card hides budget and ammo', async () => {
  const { unitCardModel } = await import('../../../src/presentation/ui/index.js');
  const { state, data } = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(2, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 5) }]);
  const own = unitCardModel(state, { selected: 'u1' }, data, t);
  assert.deepEqual([own.open, own.move > 0, own.action, typeof own.ammo, own.weapons], [false, true, 1, 'string', undefined]);
  const open = unitCardModel(state, { selected: 'u1', cardOpen: true }, data, t);
  assert.ok(open.weapons.length > 0 && open.weapons[0].range.includes('–'));
  assert.match(open.armour, /^\d+ \/ \d+ \/ \d+$/, 'front / side / rear');
  assert.deepEqual([open.rank, open.xp, typeof open.xpNext], [0, 0, 'number']);
  const enemy = unitCardModel(state, { selected: 'u2', cardOpen: true }, data, t);
  assert.deepEqual([enemy.move, enemy.ammo, enemy.cooldowns, enemy.armour], [undefined, undefined, undefined, null]);
});

test('building panel: units with cost and why not, locked research / doctrine units, research offered and under way', async () => {
  const { buildingModel } = await import('../../../src/presentation/ui/index.js');
  const { apply } = await import('../../../src/logic/commands/index.js');
  const { state: s0, data } = testMatch([], { production: [{ id: 'bx', type: 't1', team: 'blue', hexes: ['2,2'] }] });
  const state = { ...s0, teams: { ...s0.teams, blue: { ...s0.teams.blue, resources: { manpower: 200, munition: 0, fuel: 20 } } } };
  const m = buildingModel(state, { building: 'bx' }, data, t);
  assert.equal(m.name, 'ui.slot.t1', 'text key falls back to the key in this test');
  const rifle = m.produce.find(p => p.id === 'riflemen_us');
  assert.equal(rifle.why, 'reason.cannot_afford', '280 MP; the side has 200');
  assert.ok(m.locked.some(l => l.why.startsWith('ui.building.doctrine')), 'doctrine units shown locked');
  assert.ok(m.research.some(r => r.id === 'grenade_riflemen_us'));
  const s1 = apply(state, { type: 'Research', side: 'blue', building: 'bx', research: 'grenade_riflemen_us' }, data, createRng(1)).state;
  assert.equal(buildingModel(s1, { building: 'bx' }, data, t).underway.length, 1);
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
