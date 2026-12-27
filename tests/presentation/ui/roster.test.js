import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rosterModel } from '../../../src/presentation/ui/index.js';
import { createController } from '../../../src/presentation/controller/index.js';
import { createStore } from '../../../src/logic/store/index.js';
import { createRng } from '../../../src/services/rng/index.js';
import { testMatch, tweak } from '../../helpers/match.js';

const H = (c, r) => ({ c, r });
const t = (k, p = {}) => (p.n !== undefined ? `${k}:${p.n}` : k);
const fsm = (s, id, patch) => tweak(s, id, { fsm: { ...s.units[id].fsm, ...patch } });
const budget = (s, id, patch) => tweak(s, id, { budget: { ...s.units[id].budget, ...patch } });
const production = [{ id: 'b1', type: 't1', team: 'blue', hexes: ['2,2'] }, { id: 'r1', type: 't1', team: 'red', hexes: ['9,8'] }];

function scene() {
  const { state: s0, data } = testMatch([
    { team: 'blue', sbps: 'riflemen_us', pos: H(2, 5) }, { team: 'blue', sbps: 'riflemen_us', pos: H(3, 5) },
    { team: 'blue', sbps: 'hmg_30cal_us', pos: H(4, 5) }, { team: 'red', sbps: 'grenadier_ger', pos: H(8, 5) },
    { team: 'blue', sbps: 'engineer_us', pos: H(2, 6) }, { team: 'red', sbps: 'hmg_mg42_ger', pos: H(8, 6) },
    { team: 'blue', sbps: 'riflemen_us', pos: H(5, 6) }], { production });
  let s = budget(s0, 'u2', { moved: true, move: 2 });
  s = fsm(s, 'u3', { action: 'EXHAUSTED', morale: 'SUPPRESSED' });
  s = fsm(s, 'u5', { location: 'LOADED' });
  s = tweak(fsm(s, 'u6', { life: 'DECREWED' }), 'u6', { team: null });   // a dropped MG 42: nobody's
  s = budget(fsm(s, 'u7', { action: 'OVERWATCH' }), 'u7', { fired: true });
  s = { ...s, teams: { ...s.teams, blue: { ...s.teams.blue, research: [{ building: 'b1', id: 'x', left: 2 }] } } };
  return { s, data };
}

test('roster model: the side\'s own units in the order made, with tags from their state; its standing buildings; no enemies, nothing decrewed', () => {
  const { s, data } = scene(), m = rosterModel(s, { roster: true }, data, t);
  assert.deepEqual([m.open, m.count], [true, 5]);
  assert.deepEqual(m.units.map(u => [u.id, u.tags]), [
    ['u1', ['ui.roster.ready']],
    ['u2', ['ui.roster.move:2']],
    ['u3', ['ui.roster.done', 'ui.morale.suppressed']],
    ['u5', ['ui.roster.aboard', 'ui.roster.ready']],
    ['u7', ['ui.roster.overwatch']]]);
  assert.deepEqual(m.units.map(u => u.done), [false, false, true, false, false], 'a unit with nothing left is dimmed');
  assert.deepEqual([m.units[0].alive, m.units[0].total, m.units[0].banner.kind, m.units[2].banner.kind], [6, 6, 'inf', 'sup']);
  assert.deepEqual(m.buildings, [{ id: 'b1', slot: 't1', name: 'ui.slot.t1', tags: ['ui.roster.researching'] }]);
  const moved = budget(s, 'u2', { move: 0, fired: true });
  assert.deepEqual(rosterModel(moved, {}, data, t).units[1].tags, ['ui.roster.moved · ui.roster.fired']);
  assert.equal(rosterModel({ ...s, match: { ...s.match, side: null } }, {}, data, t), null, 'nobody playing: no roster');
  assert.equal(rosterModel({ ...s, match: { ...s.match, over: { winner: 'blue' } } }, {}, data, t), null);
});

test('roster taps: open and close; a row selects an own unit or building and closes; enemies refused; Back and a map tap close it first', () => {
  const { s, data } = scene(), store = createStore(s, data, { rngFrom: x => createRng({ state: x }) });
  const ctl = createController({ store, data, zoom: 1 }), tap = id => ctl.onIntent({ type: 'tapButton', id });
  tap('roster');
  assert.equal(ctl.ui().roster, true);
  tap('select:u4');
  assert.deepEqual([ctl.ui().selected, ctl.ui().roster], [null, true], 'an enemy is not selectable from the roster');
  tap('select:u5');
  assert.deepEqual([ctl.ui().selected, ctl.ui().roster], ['u5', false], 'a unit aboard is selected itself');
  tap('roster'); tap('building:r1');
  assert.deepEqual([ctl.ui().building, ctl.ui().roster], [null, true]);
  tap('building:b1');
  assert.deepEqual([ctl.ui().building, ctl.ui().selected, ctl.ui().roster], ['b1', null, false]);
  tap('select:u1'); tap('roster');
  ctl.onIntent({ type: 'back' });
  assert.deepEqual([ctl.ui().roster, ctl.ui().selected], [false, 'u1'], 'Back closes the roster, the selection stays');
  tap('roster');
  ctl.onIntent({ type: 'tapHex', c: 3, r: 4 });
  assert.deepEqual([ctl.ui().roster, ctl.ui().selected, store.getState().units.u1.pos], [false, 'u1', H(2, 5)], 'a map tap only closes it: no move');
  tap('roster'); tap('next');
  assert.deepEqual([ctl.ui().roster, ctl.ui().selected], [false, 'u2'], 'Next unit closes it too');
});
