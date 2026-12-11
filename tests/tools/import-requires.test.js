// Battlegroup upgrades never gate a weapon kit or a unit ability (2026-12-11, user): the importer drops them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertUpgrade, convertAbility } from '../../tools/import-coh3/convert.js';

const scale = { seconds_per_turn: 30, metres_per_hex: 7 };
const up = (path, present = true) => ({ template_reference: { value: 'requirements\\required_player_upgrade' }, is_present: present ? 'True' : 'False', upgrade_name: { instance_reference: path } });
const any = (...rs) => ({ template_reference: { value: 'requirements\\required_any_in_list' }, requirements: rs.map(requirement => ({ requirement })) });
const BG = 'upgrade/american/battlegroups/infantry/infantry_left_1_us', RES = 'upgrade/american/research/weapon_support_center/grenades_us';
const kit = requirements => convertUpgrade({ requirements, requirements_to_complete: ['ebps/races/american/weapons/m1919a6_item_us'] },
  { ref: 'x', weaponOfItem: () => 'm1919a6_us', scale }).record.requires;

test('a weapon kit: battlegroup requirements dropped, research kept; a battlegroup alternative meets its any-list', () => {
  assert.equal(kit([up(BG)]), undefined);
  assert.deepEqual(kit([up(BG), up(RES)]), { upgrades: ['grenades_us'] });
  assert.equal(kit([any(up(BG), up(RES))]), undefined);
  assert.deepEqual(kit([any(up(RES), up('upgrade/american/research/x_us'))]), { any_upgrades: ['grenades_us', 'x_us'] });
});

test('a unit ability: battlegroup requirements dropped, research kept', () => {
  const ab = reqs => convertAbility({ target: 'tp_position', requirements: reqs.map(required => ({ required })) },
    { id: 'smoke_grenade_us', ref: 'x', weapon: null, props: {}, scale, indirect: { classes: {}, scale } }).record.requires;
  assert.equal(ab([up(BG)]), undefined);
  assert.deepEqual(ab([up(BG), up(RES)]), { upgrades: ['grenades_us'] });
});
