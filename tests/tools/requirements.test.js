import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gateOf } from '../../tools/coh3/requirements.js';

// CoH3 sbps shape: extensions[].squadexts.requirement_table[].required
const upg = (path, present = true) => ({ template_reference: { value: 'requirements\\required_player_upgrade' }, is_present: present ? 'True' : 'False', upgrade_name: { instance_reference: path } });
const list = (k, ...rs) => ({ template_reference: { value: `requirements\\required_${k}_in_list` }, requirements: rs.map(requirement => ({ requirement })) });
const squad = (...required) => ({ extensions: [{ squadexts: { requirement_table: required.map(r => ({ required: r })) } }] });
const BG = n => `upgrade/american/battlegroups/${n}/unlock_us`;

test('gateOf: no requirement or a research upgrade is base', () => {
  assert.deepEqual(gateOf(squad()), { unlock: 'base' });
  assert.deepEqual(gateOf({}), { unlock: 'base' });
  assert.deepEqual(gateOf(squad(upg('upgrade/american/research/tier_2_us'))), { unlock: 'base' });
});

test('gateOf: a battlegroup upgrade gates the squad behind that battlegroup; an excluding branch is avoidable', () => {
  assert.deepEqual(gateOf(squad(upg(BG('armored')))), { unlock: 'doctrine', battlegroups: ['armored'] });
  assert.deepEqual(gateOf(squad(list('any', upg(BG('armored')), upg(BG('airborne'))))), { unlock: 'doctrine', battlegroups: ['airborne', 'armored'] });
  assert.deepEqual(gateOf(squad(upg(BG('armored'), false))), { unlock: 'base' });   // "not this branch": just don't pick it
});

test('gateOf: a campaign company upgrade is never owned in a skirmish', () => {
  assert.deepEqual(gateOf(squad(upg('upgrade/american/campaign/company_unlock_us'))), { unlock: 'campaign' });
  assert.deepEqual(gateOf(squad(list('all', upg(BG('armored')), upg('upgrade/american/campaign/x_us')))), { unlock: 'campaign' });
  assert.deepEqual(gateOf(squad(upg('upgrade/american/campaign/x_us', false))), { unlock: 'base' });
});
