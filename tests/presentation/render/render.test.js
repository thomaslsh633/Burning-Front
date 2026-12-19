import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRenderer, sideColour, teamColour, FACTION_COLOURS } from '../../../src/presentation/render/index.js';
import { testMatch } from '../../helpers/match.js';

test('ground points survive any turn and zoom (the board keeps the screen middle on the same spot)', () => {
  const a = createRenderer(22, { yaw: 45 }); a.fit(12, 10);
  const g = a.toGround(300, 180), back = a.fromGround(g);
  assert.ok(Math.abs(back.x - 300) < 1e-9 && Math.abs(back.y - 180) < 1e-9);
  const hex = a.centre({ c: 5, r: 4 }), on = a.toGround(hex.x, hex.y);
  for (const [yaw, zoom] of [[87.3, 1], [200, 2.4], [45, 0.5]]) {
    const b = createRenderer(22 * zoom, { yaw }); b.fit(12, 10);
    const p = b.fromGround(on), q = b.centre({ c: 5, r: 4 });
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-6, `yaw ${yaw} zoom ${zoom}`);
  }
});

test('side colours: blue for the side that moves first, red for the other, whatever the factions; faction colours stay for banners', () => {
  const s = { match: { order: ['red', 'blue'] }, teams: { red: { faction: 'afrika_korps' }, blue: { faction: 'british' } } };
  assert.equal(sideColour(s, 'red'), '#3F86D1'); assert.equal(sideColour(s, 'blue'), '#C8553D'); assert.equal(sideColour(s, 'nobody'), '#B8BEC4');
  assert.equal(teamColour(s, 'red'), FACTION_COLOURS.afrika_korps);
});

test('sector borders: a held sector is outlined in its side colour, a neutral one only in the thin light line', () => {
  const { state, data } = testMatch([], {
    cols: 12, rows: 4, structures: [{ id: 'hq', kind: 'hq', team: 'blue', hexes: ['0,1'] }],
    points: [{ id: 'a', kind: 'fuel', hex: '5,1', radius: 0 }, { id: 'b', kind: 'fuel', hex: '9,1', radius: 0 }],
    sectors: [0, 1, 2].map(i => ({ id: `s${i}`, hexes: [0, 1, 2, 3].flatMap(c => [0, 1, 2, 3].map(r => `${i * 4 + c},${r}`)) })),
  });
  const strokes = [], ctx = new Proxy({ canvas: { width: 600, height: 300 } }, {
    get: (o, k) => (k in o ? o[k] : k === 'stroke' ? () => strokes.push(o.strokeStyle) : () => ({})),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  const view = createRenderer(22); view.fit(12, 4);
  const draw = points => { strokes.length = 0; view.draw(ctx, { ...state, points }, { selected: null }, data); return strokes; };
  assert.ok(!draw([{ id: 'a', owner: null }, { id: 'b', owner: null }]).includes('#C8553D'));
  assert.ok(draw([{ id: 'a', owner: 'red' }, { id: 'b', owner: null }]).includes('#C8553D'), 'red holds a sector: its border and point in red');
});

test('props: an object with a prop look stands as its props in the terrain pass, else as a flat mark', async () => {
  const { propsOf } = await import('../../../src/presentation/terrain/index.js');
  const { state, data } = testMatch([], { terrain: { '4,3': { object: 'forest' } } });
  const look = { class: 'prop', colour: '#5E6B45', models: ['oak'], per_hex: [4, 4] };
  const ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: (s, d, id) => (id === 'forest' ? look : null), propsAt: (s, d, h) => propsOf(h, look, 1), faceOf: () => [1, 2, 3] };
  const run = (answer, opts = {}) => {
    const calls = [], marks = [], view = createRenderer(22, { ground, props: { draw: (...a) => { calls.push(a); return answer; } }, ...opts }), { w, h } = view.fit(12, 10);
    const ctx = new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : k === 'ellipse' ? () => marks.push(1) : () => ({})), set: (o, k, v) => { o[k] = v; return true; } });
    view.draw(ctx, state, { selected: null }, data);
    return { calls, marks };
  };
  const drawn = run(true);
  assert.equal(drawn.calls.length, 4); assert.equal(drawn.marks.length, 0);
  for (const [, id, colour, , , , o] of drawn.calls) { assert.equal(id, 'oak'); assert.equal(colour, '#5E6B45'); assert.equal((o.angle - 45) % 60, 0); assert.equal(o.bake, true); assert.equal(o.snow, undefined); }
  assert.equal(run(false).marks.length, 1, 'no mesh for the model: the stand-in mark');
  assert.ok(run(true, { cull: () => null }).calls.every(c => c[6].bake === false), 'a gliding camera bakes nothing');
});
