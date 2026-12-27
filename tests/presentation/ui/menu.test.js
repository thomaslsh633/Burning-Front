import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapGroups, setupRows } from '../../../src/presentation/ui/index.js';
import { skirmishChoices } from '../../../src/logic/state/index.js';
import { createI18n } from '../../../src/services/i18n/index.js';
import { gameData } from '../../helpers/game-data.js';

test('skirmish setup: maps in groups by kind, balanced first, each group labelled; an empty group is left out', () => {
  const { t } = createI18n({ en: { 'ui.menu.map_kind.balanced': 'Balanced', 'ui.menu.map_kind.historical': 'Historical', 'map.a.name': 'Alpha', 'map.f.name': 'Fay' } }, 'en');
  const maps = [{ id: 'f', kind: 'historical', name: 'map.f.name' }, { id: 'a', kind: 'balanced', name: 'map.a.name' }];
  assert.deepEqual(mapGroups(maps, t), [{ kind: 'balanced', label: 'Balanced', maps: [['a', 'Alpha']] }, { kind: 'historical', label: 'Historical', maps: [['f', 'Fay']] }]);
  assert.deepEqual(mapGroups(maps.slice(1), t).map(g => g.kind), ['balanced']);
});

test('skirmish setup rows: choices from data/balance; the defaults read back as today\'s game; the second side\'s bonus as steppers', () => {
  const data = gameData(), t = (k, p = {}) => (p.n !== undefined ? `${k}:${p.n}` : k), rows = setupRows(data.balance, t);
  assert.deepEqual(skirmishChoices({ mode: 'capture', ...rows.pick }, data), skirmishChoices({}, data));
  assert.deepEqual(rows.funds.map(([id]) => id), ['standard', 'reinforced', 'heavy', 'total_war']);
  assert.equal(rows.funds[0][1], 'ui.menu.funds.standard — 600 ui.res.manpower · 10 ui.res.munition · 20 ui.res.fuel');
  assert.deepEqual(rows.tickets, [['250', '250'], ['350', 'ui.menu.tickets_default:350'], ['500', '500']]);
  assert.deepEqual(rows.cap, [['0', 'ui.menu.round_cap.none'], ['20', 'ui.menu.rounds:20'], ['30', 'ui.menu.rounds:30']]);
  assert.deepEqual(rows.bonus.map(b => [b.key, b.step, b.max]), [['bonus_manpower', 10, 200], ['bonus_munition', 5, 100], ['bonus_fuel', 5, 100]]);
  assert.deepEqual([rows.pick.bonus_manpower, rows.pick.bonus_munition, rows.pick.bonus_fuel], ['40', '10', '0']);
});
