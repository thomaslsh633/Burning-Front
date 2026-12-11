import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDoctrines } from '../../tools/coh3/doctrines.js';

const upgrade = { battlegroups: { armored: { right: { tank_unlock_us: { upgrade_bag: {} } } }, airborne: { left: { pathfinder_drop_us: { upgrade_bag: {} } } } } };
const readRace = kind => (kind === 'upgrade' ? upgrade : { battlegroups: {} });
const prod = { factions: { american: { buildings: { depot: { doctrine: ['easy8_us', 'pathfinder_us', 'mystery_us'] } } } } };
const hand = { assign: {}, aliases: {} };

test('buildDoctrines: the unlocking battlegroup from CoH3 requirements first, then a name match; the rest unplaced', () => {
  const gate = id => (id === 'easy8_us' ? { unlock: 'doctrine', battlegroups: ['armored'] } : null);
  const { factions, unplaced } = buildDoctrines(readRace, prod, [], hand, gate);
  assert.deepEqual(factions.american.armored, { units: ['easy8_us'], upgrades: ['tank_unlock_us'] });
  assert.deepEqual(factions.american.airborne.units, ['pathfinder_us']);
  assert.deepEqual(unplaced, { american: ['mystery_us'] });
  assert.deepEqual(buildDoctrines(readRace, prod, [], { ...hand, assign: { easy8_us: 'airborne' } }, gate).factions.american.airborne.units, ['easy8_us', 'pathfinder_us'], 'assign wins');
});

test('buildDoctrines merge: offered doctrines take their CoH3 battlegroups together; others drop, their units unplaced', () => {
  const gate = id => (id === 'easy8_us' ? { unlock: 'doctrine', battlegroups: ['armored'] } : null);
  const merged = buildDoctrines(readRace, prod, [], { ...hand, merge: { american: { mechanized: ['armored'] } } }, gate);
  assert.deepEqual(merged.factions.american, { mechanized: { units: ['easy8_us'], upgrades: ['tank_unlock_us'] } });
  assert.deepEqual(merged.unplaced, { american: ['pathfinder_us', 'mystery_us'] });
  const both = buildDoctrines(readRace, prod, [], { ...hand, merge: { american: { all: ['armored', 'airborne'] } } }, gate);
  assert.deepEqual(both.factions.american.all, { units: ['easy8_us', 'pathfinder_us'], upgrades: ['pathfinder_drop_us', 'tank_unlock_us'] });
});
