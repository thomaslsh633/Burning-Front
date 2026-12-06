import test from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../../helpers/game-data.js';
import { createUnit } from '../../../src/logic/state/index.js';
import { TEAM_WEAPONS, paletteOf, build, crewFigures, casualtyFigure, soldierFor, variantsOf } from '../../../src/presentation/models/index.js';

const data = gameData(), models = Object.entries(data.art.models).filter(([, m]) => m.class === 'team_weapon');
const soldiers = sq => data.units.sbps[sq].members.reduce((t, m) => t + (soldierFor(data.art.infantry, 'american', m.entity) ? m.count : 0), 0);

test('team weapons: every builder (ported from v214) builds a set-up and a packed mesh of real size, in its side\'s paint', () => {
  for (const [id, make] of Object.entries(TEAM_WEAPONS)) for (const o of [{}, { spread: 0 }, { crew: 0 }]) {
    const M = make(paletteOf([79, 84, 89]), o), n = M.P.length / 9;
    assert.ok(n > 500 && M.M.length === n && M.P.every(Number.isFinite), `${id} ${JSON.stringify(o)}`);
    const ax = k => M.P.filter((_, i) => i % 3 === k);
    assert.ok(Math.max(...ax(0).map(Math.abs)) < 7 && Math.max(...ax(1).map(Math.abs)) < 3 && Math.min(...ax(2)) > -0.6 && Math.max(...ax(2)) < 4.5, `${id}: within a gun's size`);
  }
  const { hull, packed } = build(data.art.models.g57, [93, 91, 58]);
  assert.ok(hull.mats[0].c.join() === '93,91,58' && packed.P.length === hull.P.length && packed.P.some((v, i) => v !== hull.P[i]), 'packed: the trails closed');
});

test('team weapons: every team-weapon squad has a model whose crew slots seat all its soldiers, in poses they can take', () => {
  const served = models.flatMap(([, m]) => m.squads);
  for (const [sq, s] of Object.entries(data.units.sbps)) if (s.kind === 'team_weapon') assert.ok(served.includes(sq), `${sq} has a model`);
  for (const [id, m] of models) {
    for (const sq of m.squads) {
      assert.equal(data.units.sbps[sq]?.kind, 'team_weapon', `${id}: ${sq}`);
      assert.ok(soldiers(sq) <= m.crew.length, `${id}: a slot for each of ${sq}'s ${soldiers(sq)} men`);
    }
    for (const s of m.crew) {
      const p = data.art.poses.poses[s.pose], hold = p?.hold ?? p?.frames?.[0]?.hold;
      assert.ok(p, `${id}: pose ${s.pose}`);
      assert.ok(s.armed ? hold && Object.keys(hold).some(c => c !== 'U') : !hold || 'U' in hold, `${id}: ${s.pose} ${s.armed ? 'holds a weapon' : 'needs no weapon'}`);
    }
  }
});

test('crewFigures: the living soldiers man the slots in order; a cover man keeps his weapon; they walk along a step', () => {
  const crew = data.art.models.mg42.crew, u = createUnit({ id: 'u3', team: 'red', sbps: 'hmg_mg42_ger', pos: { q: 0, r: 0 } }, data);
  const f = crewFigures(u, data.units, data.art, 'german', crew);
  assert.deepEqual(f.map(x => [x.slot, x.pose, x.turn]), crew.map(s => [[s.at[0], s.at[1]], s.pose, s.turn ?? 0]));
  assert.ok(f[0].model === null && f[0].cls === 'U' && f[2].model && f[2].cls !== 'U', 'gunner unarmed, cover man armed');
  assert.ok(variantsOf(data.art.poses, f[2].pose, f[2].cls).includes(f[2].variant));
  const less = crewFigures({ ...u, members: u.members.map((m, i) => (i === 0 ? { ...m, hp: 0 } : m)) }, data.units, data.art, 'german', crew);
  assert.deepEqual(less.map(x => [x.member, x.slot]), [[1, f[0].slot], [2, f[1].slot], [3, f[2].slot]], 'the next man takes the gun');
  assert.ok(crewFigures(u, data.units, data.art, 'german', crew, { move: 0.5 }).every(x => x.pose === 'walk' && x.frame === 2));
  const flak = createUnit({ id: 'u4', team: 'red', sbps: 'at_gun_88mm_pak43_ger', pos: { q: 0, r: 0 } }, data), on = s => crewFigures({ ...flak, fsm: { ...flak.fsm, stance: s } }, data.units, data.art, 'german', data.art.models.flak36.crew)[0].z;
  assert.deepEqual([on('EMPLACED'), on('MOBILE')], [0.75, 0], 'on the platform only while set up');
  const dead = casualtyFigure(u, 1, data.art, 'german', 1, crew);
  assert.deepEqual([dead.slot, dead.pose], [[crew[1].at[0], crew[1].at[1]], 'dead'], 'a crewman lies at his slot');
});
