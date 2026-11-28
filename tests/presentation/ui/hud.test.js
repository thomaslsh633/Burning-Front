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
