import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapGroups } from '../../../src/presentation/ui/index.js';
import { createI18n } from '../../../src/services/i18n/index.js';

test('skirmish setup: maps in groups by kind, balanced first, each group labelled; an empty group is left out', () => {
  const { t } = createI18n({ en: { 'ui.menu.map_kind.balanced': 'Balanced', 'ui.menu.map_kind.historical': 'Historical', 'map.a.name': 'Alpha', 'map.f.name': 'Fay' } }, 'en');
  const maps = [{ id: 'f', kind: 'historical', name: 'map.f.name' }, { id: 'a', kind: 'balanced', name: 'map.a.name' }];
  assert.deepEqual(mapGroups(maps, t), [{ kind: 'balanced', label: 'Balanced', maps: [['a', 'Alpha']] }, { kind: 'historical', label: 'Historical', maps: [['f', 'Fay']] }]);
  assert.deepEqual(mapGroups(maps.slice(1), t).map(g => g.kind), ['balanced']);
});
