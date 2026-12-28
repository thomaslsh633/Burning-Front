import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../../helpers/game-data.js';
import { createUnit } from '../../../src/logic/state/index.js';
import { MOTION, motionClass } from '../../../src/presentation/animation/index.js';

const data = gameData(), unit = sbps => createUnit({ id: 'u1', team: 'blue', sbps, pos: { c: 0, r: 0 } }, data);

test('every squad that can move gets a weight class; samples from each class', () => {
  for (const sbps of Object.keys(data.units.sbps)) {
    const u = unit(sbps);
    if (u.members.some(m => data.units.ebps[m.ebps]?.move?.hex > 0)) assert.ok(MOTION[motionClass(u, data)], sbps);
  }
  const samples = { riflemen_us: 'infantry', hmg_30cal_us: 'crew_carried', mortar_81mm_us: 'crew_carried', at_gun_57mm_us: 'crew_pushed',
    truck_4x4_us: 'ultra_light', kradschutzen_motorcycle_ak: 'ultra_light', greyhound_us: 'light', sherman_us: 'medium', tiger_ak: 'heavy', churchill_uk: 'heavy' };
  for (const [sbps, cls] of Object.entries(samples)) assert.equal(motionClass(unit(sbps), data), cls, sbps);
  assert.ok(MOTION.heavy.ms > MOTION.medium.ms && MOTION.medium.ms > MOTION.light.ms && MOTION.light.ms > MOTION.ultra_light.ms, 'heavier is slower');
});
