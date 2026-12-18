import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileMap } from '../../src/logic/terrain/index.js';
import { svgOf, reportOf } from '../../tools/maps/preview.js';
import { gameData } from '../helpers/game-data.js';

test('map preview: ground, objects, a line on its hex edges, structures; the report counts them', () => {
  const rules = gameData().rules.terrain;
  const def = { meta: { id: 'tiny', kind: 'historical', cols: 6, rows: 4, name: 'x' }, sectors: [],
    hexes: { '1,1': { ground: 'desert', object: 'dune', elev: 1 }, '2,2': { object: 'forest' } },
    lines: [{ id: 'sangar', kind: 'stone_wall', points: [[2.5, 0], [2.5, 3]] }],
    structures: [{ id: 'hut', kind: 'house_small', hexes: ['4,1'] }] };
  const { map, errors } = compileMap(def, rules);
  assert.deepEqual(errors, []);
  const svg = svgOf(map, rules), edges = Object.keys(map.edges).length;
  assert.ok(edges > 0);
  assert.equal((svg.match(/<line [^>]*stroke-width="4"/g) || []).length, edges, 'one stroke per occupied edge');
  assert.equal((svg.match(/<polygon /g) || []).length >= 24, true, 'every hex drawn');
  const md = reportOf(map, rules);
  assert.match(md, /desert 1/);
  assert.match(md, new RegExp(`sangar \\(stone_wall, ${edges} edges\\)`));
  assert.match(md, /hut house_small/);
});
