import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logModel } from '../../../src/presentation/ui/index.js';

const names = { 'ui.point.vp': 'Victory point' };
const t = (k, p) => (p ? `${k}:${Object.values(p).join(',')}` : names[k] ?? k);   // a key with its values; unit names fall back to the id

test('battle log: own losses, gains and points; enemies only once destroyed; turns newest first, quiet turns left out', () => {
  const events = [
    { type: 'TurnStarted', turn: 1, side: 'blue' },
    { type: 'UnitProduced', team: 'blue', sbps: 'riflemen_us' },
    { type: 'Moved', unit: 'u1', path: [] },                                  // moves never
    { type: 'TurnStarted', turn: 1, side: 'red' },
    { type: 'UnitProduced', team: 'red', sbps: 'panzer_iv_ger' },             // enemy production: hidden
    { type: 'UnitDestroyed', unit: 'u2', team: 'blue', sbps: 'jeep_us' },
    { type: 'PointCaptured', point: 'vp1', team: 'red', from: 'blue' },
    { type: 'TurnStarted', turn: 2, side: 'blue' },                           // quiet: left out
    { type: 'TurnStarted', turn: 2, side: 'red' },
    { type: 'UnitDestroyed', unit: 'r1', team: 'red', sbps: 'grenadier_ger' },
    { type: 'UnitDestroyed', unit: 'w1', team: null, sbps: 'mg42_ger' },     // an empty gun belongs to nobody
    { type: 'RankGained', unit: 'u3', rank: 1, team: 'blue', sbps: 'riflemen_us' },
    { type: 'RankGained', unit: 'r2', rank: 1, team: 'red', sbps: 'grenadier_ger' },
    { type: 'PointNeutralised', point: 'vp2', team: 'blue', from: 'red' },   // blue neutralising red's point: not a loss for blue
    { type: 'CrewWiped', unit: 'u4', team: 'blue', sbps: 'hmg_30cal_us' },
    { type: 'MatchEnded', winner: 'blue', reason: 'tickets' },
  ];
  const m = logModel(events, 'blue', t, { kinds: { vp1: 'vp', vp2: 'vp' } });
  assert.deepEqual(m.groups, [
    { head: 'ui.log.turn:2,ui.side.red', lines: ['ui.log.destroyed:grenadier ger', 'ui.log.rank:riflemen us,1', 'ui.log.crew_lost:hmg 30cal us',
      'ui.result.won:ui.side.blue — tickets'] },   // nameOf: no text → the code
    { head: 'ui.log.turn:1,ui.side.red', lines: ['ui.log.lost:jeep us', 'ui.log.point_lost:Victory point'] },
    { head: 'ui.log.turn:1,ui.side.blue', lines: ['ui.log.produced:riflemen us'] },
  ]);
  assert.equal(m.text.split('\n').slice(0, 4).join('|'), 'ui.log.title||ui.log.turn:1,ui.side.blue|- ui.log.produced:riflemen us', 'copied text: oldest first');
  const red = logModel(events, 'red', t);
  assert.ok(red.groups.flatMap(g => g.lines).includes('ui.log.point_taken:ui.log.point') && !red.groups.flatMap(g => g.lines).some(l => l.includes('riflemen')), 'the other side reads its own log (no point kinds given: the point is named "Point")');
});

test('battle log: a continued game\'s first events sit under the turn it was continued on; mission news reads its text', () => {
  const mission = { objectives: [{ id: 'o1', text: 'mission.x.o1' }] };
  const events = [{ type: 'ObjectiveChanged', objective: 'o1', status: 'done' }, { type: 'MissionMessage', key: 'mission.x.msg' }];
  assert.deepEqual(logModel(events, 'blue', t, { mission, start: { turn: 4, side: 'blue' } }).groups,
    [{ head: 'ui.log.turn:4,ui.side.blue', lines: ['ui.mission.objective_done:mission.x.o1', 'mission.x.msg'] }]);
  assert.deepEqual(logModel([], 'blue', t).groups, []);
});
