import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as life from '../../../src/logic/lifecycle/index.js';
import { checkUnit } from '../../../src/logic/state/index.js';
import { hexAt } from '../../../src/logic/terrain/index.js';
import { testMatch, tweak } from '../../helpers/match.js';
import { assertOwnsOnly } from '../../helpers/ownership.js';
import { setMembers, previewAttack } from '../../../src/logic/combat/index.js';
import { exhaust } from '../../../src/logic/turn/index.js';

const H = (c, r) => ({ c, r });
const kill = (state, id, which = () => true) => tweak(state, id, { members: state.units[id].members.map((m, i) => (which(m, i) ? { ...m, hp: 0 } : m)) });

test('a squad with no men is removed', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 3) }]);
  const r = life.checkDeaths(kill(state, 'u1'), 'u1', data);
  assert.equal(r.state.units.u1, undefined);
  assert.deepEqual(r.events.map(e => e.type), ['UnitDestroyed', 'UnitRemoved']);
  assert.equal(life.checkDeaths(state, 'u1', data).state, state, 'alive: nothing happens');
});

test('a towed gun whose crew dies is DECREWED, ownerless, with no budget', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'at_gun_57mm_us', pos: H(3, 3) }]);
  const r = life.checkDeaths(kill(state, 'u1', m => m.ebps === 'crew_at_gun_57mm_us'), 'u1', data);
  const u = r.state.units.u1;
  assert.deepEqual([u.fsm.life, u.team, u.fsm.action, u.budget.move], ['DECREWED', null, 'EXHAUSTED', 0]);
  assert.deepEqual(checkUnit(u), []);
  assert.equal(r.events[0].type, 'CrewWiped');
});

test('a carried HMG whose crew dies on the map leaves its weapon there: DECREWED, ownerless, 180 HP; shot up, no wreck (CoH3)', () => {
  const { state, data } = testMatch([{ team: 'red', sbps: 'hmg_mg42_ger', pos: H(3, 3) }]);
  const r = life.checkDeaths(kill(state, 'u1'), 'u1', data);
  const u = r.state.units.u1;
  assert.deepEqual([u.fsm.life, u.team, u.fsm.action, u.members.length], ['DECREWED', null, 'EXHAUSTED', 5], 'the four dead crewmen stay listed');
  assert.deepEqual(u.members.filter(m => m.hp > 0), [{ ebps: 'w_mg42_hmg_ger', hp: 180 }]);
  assert.deepEqual(checkUnit(u), []);
  assert.deepEqual(r.events.map(e => e.type).filter(t => /Crew|Wreck|Removed/.test(t)), ['CrewWiped']);
  const gone = life.checkDeaths(kill(r.state, 'u1'), 'u1', data);
  assert.equal(gone.state.units.u1, undefined);
  assert.deepEqual(gone.events.map(e => e.type), ['UnitDestroyed', 'UnitRemoved']);
  assert.equal(gone.state.map.changes.hexes['3,3']?.wreck, undefined, 'no wreck either way');
  const theirs = exhaust(setMembers(kill(state, 'u1'), 'u1', u.members).state, 'u1').state;   // members are combat's, the budget turn's
  assertOwnsOnly('lifecycle', theirs, r.state);
});

test('a dropped weapon takes CoH3 armour 60: six rifles barely scratch it, an AT gun destroys it', () => {
  const lossFrom = (sbps, stance) => {
    const { state, data } = testMatch([{ team: 'blue', sbps, pos: H(4, 4), stance }, { team: 'red', sbps: 'hmg_mg42_ger', pos: H(6, 4) }]);
    const s = life.checkDeaths(kill(state, 'u2'), 'u2', data).state;
    return previewAttack(s, data, 'u1', 'u2').hpLoss.at(-1);
  };
  assert.ok(lossFrom('riflemen_us') < 20, 'expected HP lost to one rifle volley, of 180');
  assert.equal(lossFrom('at_gun_57mm_us', 'EMPLACED'), 180);
});

test('a mortar team leaves its mortar; a carried weapon whose crew dies inside a building is lost with it', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'mortar_81mm_us', pos: H(3, 3) }]);
  assert.deepEqual(life.checkDeaths(kill(state, 'u1'), 'u1', data).state.units.u1.members.at(-1), { ebps: 'w_81mm_mortar_us', hp: 180 });
  const inside = tweak(kill(state, 'u1'), 'u1', { fsm: { ...state.units.u1.fsm, location: 'GARRISONED' } });
  const r = life.checkDeaths(inside, 'u1', data);
  assert.deepEqual([r.state.units.u1, r.events.map(e => e.type)], [undefined, ['UnitDestroyed', 'UnitRemoved']]);
});

test('a destroyed vehicle is removed and leaves a wreck object: heavy cover for infantry, blocks vehicles', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(3, 3) }]);
  const r = life.checkDeaths(kill(state, 'u1'), 'u1', data);
  assert.equal(r.state.units.u1, undefined);
  assert.deepEqual(r.state.map.changes.hexes['3,3'].wreck, { kind: 'vehicle', hp: 400 });
  assert.deepEqual(r.events.map(e => e.type), ['UnitDestroyed', 'UnitRemoved', 'Wrecked', 'WreckPlaced']);
  const t = hexAt(r.state, data, H(3, 3));
  assert.deepEqual([t.featureKind, t.feature.cover, t.feature.cost.vehicle], ['wreck', 'heavy', null]);
});

test('a collapsing building kills everyone inside, team weapons included, with no wreck', () => {
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: H(3, 3) }, { team: 'blue', sbps: 'hmg_30cal_us', pos: H(4, 3) }]);
  const r = life.killGarrison(state, data, ['u1', 'u2']);
  assert.deepEqual(Object.keys(r.state.units), []);
  assert.deepEqual(r.state.map.changes.hexes, {});
});

test('criticals are a set', () => {
  const { state } = testMatch([{ team: 'blue', sbps: 'sherman_us', pos: H(3, 3) }]);
  const r = life.applyCriticals(state, [{ unit: 'u1', critical: 'engine_damaged' }, { unit: 'u1', critical: 'engine_damaged' }, { unit: 'u1', critical: 'crew_shocked' }]);
  assert.deepEqual(r.state.units.u1.criticals, ['engine_damaged', 'crew_shocked']);
  assert.equal(r.events.length, 2);
});
