import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRenderer, sideColour, teamColour, FACTION_COLOURS } from '../../../src/presentation/render/index.js';
import { testMatch } from '../../helpers/match.js';
import { neighbour } from '../../../src/logic/hex/index.js';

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

test('the hex grid shows only while an order is being chosen (tiles on the board), over the painted ground', () => {
  const { state, data } = testMatch([]);
  const ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: () => null, propsAt: () => [] };
  const view = createRenderer(22, { ground }), { w, h } = view.fit(state.map.cols, state.map.rows);
  const hl = tiles => ({ move: [], blue: [], target: [], aoe: [], icons: [], arc: null, fog: [], hidden: [], path: [], los: null, cover: null, mines: [], found: [], sound: [], strikes: [], ...tiles });
  const grid = tiles => {
    const strokes = [];
    view.draw(new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : k === 'stroke' ? () => strokes.push(o.strokeStyle) : () => ({})), set: (o, k, v) => { o[k] = v; return true; } }), state, { selected: null }, data, hl(tiles));
    return strokes.filter(c => String(c).startsWith('rgba(20,22,26,')).length;
  };
  assert.equal(grid({}), 0, 'nothing to choose: no grid, so no hex outline on the ground');
  for (const k of ['move', 'blue', 'target', 'aoe']) assert.equal(grid({ [k]: ['4,3'] }), 1, `${k} tiles shown: the grid`);
  // every hex edge once: its segments are the grid's unique edges (6 a hex, less one per pair of neighbours), none twice
  let seg = [], at = null, edges = null;
  const rec = new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : k === 'beginPath' ? () => { seg = []; } : k === 'moveTo' ? (x, y) => { at = [x, y]; }
    : k === 'lineTo' ? (x, y) => { seg.push([at, [x, y]]); at = [x, y]; } : k === 'stroke' ? () => { if (String(o.strokeStyle).startsWith('rgba(20,22,26,')) edges = seg; } : () => ({})), set: (o, k, v) => { o[k] = v; return true; } });
  view.draw(rec, state, { selected: null }, data, hl({ move: ['4,3'] }));
  const { cols, rows } = state.map, keys = new Set(edges.map(e => e.map(p => p.map(v => v.toFixed(2)).join(',')).sort().join('|')));
  let pairs = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let d = 0; d < 6; d++) { const n = neighbour({ c, r }, d); if (n.c >= 0 && n.r >= 0 && n.c < cols && n.r < rows) pairs++; }
  assert.equal(keys.size, edges.length, 'no edge drawn twice');
  assert.equal(edges.length, 6 * cols * rows - pairs / 2, 'no edge missing, the rim included');
});

test('cover bands (three tones, in the cover colour) and the move preview\'s shields (the banner\'s icons, faint when facing no one)', () => {
  globalThis.Path2D ??= class {};   // the banners' icons
  const { state, data } = testMatch([]);
  const view = createRenderer(22), { w, h } = view.fit(state.map.cols, state.map.rows);
  const hl = { move: [], blue: [], target: [], aoe: [], icons: [], arc: null, fog: [], hidden: [], path: [], los: null, mines: [], found: [], sound: [], strikes: [],
    bands: [{ hex: { c: 3, r: 5 }, d: 0, kind: 'heavy' }, { hex: { c: 3, r: 5 }, d: 3, kind: 'light' }],
    cover: { hex: { c: 3, r: 5 }, centre: 'light', edges: [{ d: 0, kind: 'heavy', lit: true }, { d: 3, kind: 'light', lit: false }] } };
  const strokes = [], fills = [];
  view.draw(new Proxy({ canvas: { width: w, height: h }, globalAlpha: 1 }, { get: (o, k) => (k in o ? o[k] : k === 'stroke' ? () => strokes.push([o.strokeStyle, o.lineWidth])
    : k === 'fill' ? () => fills.push([o.fillStyle, o.globalAlpha]) : () => ({})), set: (o, k, v) => { o[k] = v; return true; } }), state, { selected: null }, data, hl);
  const bandWidths = c => strokes.filter(([s]) => s === c).map(([, lw]) => lw);
  assert.deepEqual(bandWidths('#5FD068'), [22 * 0.2], 'the heavy edge: green core');
  assert.deepEqual(bandWidths('#F2C94C'), [22 * 0.2], 'the light edge: yellow core');
  assert.equal(bandWidths('rgba(14,18,24,0.72)').length, 2, 'each with a dark outline');
  assert.deepEqual(fills.filter(([c]) => ['#5FD068', '#F2C94C'].includes(c)), [['#F2C94C', 1], ['#5FD068', 1], ['#F2C94C', 0.45]], 'centre shield, the lit wall, the faint hedge');
});

test('props: an object with a prop look stands as its props in the terrain pass, else as a flat mark', async () => {
  const { propsOf } = await import('../../../src/presentation/terrain/index.js');
  const { state, data } = testMatch([], { terrain: { '4,3': { object: 'forest' } } });
  const look = { class: 'prop', colour: '#5E6B45', models: ['oak'], per_hex: [4, 4] };
  const ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: (s, d, id) => (id === 'forest' ? look : null), propsAt: (s, d, h) => propsOf(h, look, 1) };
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

test('lines: line pieces stand on the ground surface in the terrain pass, sheared along a slope; without a mesh a stroke; no flat edge strokes', async () => {
  const { linePieces } = await import('../../../src/presentation/terrain/index.js');
  const { edgeKey } = await import('../../../src/logic/hex/index.js');
  const looks = { hedge: { class: 'line', colour: '#4A5A36', models: ['hedge'] } };
  const run = (surface, answer) => {
    const { state, data } = testMatch([], { edges: { [edgeKey({ c: 4, r: 4 }, 4)]: 'hedge' } });
    const ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: () => null, propsAt: () => [], linesOf: (s, d) => linePieces(s, d, k => looks[k] ?? null), ...(surface && { surfaceOf: () => surface }) };
    const calls = [], strokes = [], shears = [], view = createRenderer(22, { ground, lines: { draw: (...a) => { calls.push(a); return answer; } } }), { w, h } = view.fit(12, 10);
    const ctx = new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : k === 'stroke' ? () => strokes.push(o.strokeStyle)
      : k === 'transform' ? (...a) => { if (a[0] === 1 && a[2] === 0 && a[3] === 1) shears.push(a[1]); } : k === 'getImageData' ? (x, y, iw, ih) => ({ data: new Uint8ClampedArray(iw * ih * 4) }) : () => ({})), set: (o, k, v) => { o[k] = v; return true; } });
    view.draw(ctx, state, { selected: null }, data);
    return { calls, strokes, shears };
  };
  const lift = Math.cos((35 * Math.PI) / 180) * 22 * 0.6;
  const flat = run(null, true), raised = run({ flat: false, max: 1, at: () => 1 }, true), slope = run({ flat: false, max: 2, at: u => u * 0.1 }, true);
  assert.equal(flat.calls.length, 1);
  const [, id, colour, x, y, o] = flat.calls[0];
  assert.equal(id, 'hedge'); assert.equal(colour, '#4A5A36'); assert.equal(o.bake, true);
  assert.ok(Math.abs(((o.angle - 45 + 360) % 180) - 30) < 1e-6 || Math.abs(((o.angle - 45 + 360) % 180) - 150) < 1e-6, `an edge runs at 30° or 150° on the map, then the view's yaw: ${o.angle}`);
  assert.ok(Math.abs(raised.calls[0][4] - (y - lift)) < 1e-6 && Math.abs(raised.calls[0][3] - x) < 1e-6, 'on ground one level up it stands one lift higher');
  assert.deepEqual([flat.shears, raised.shears], [[], []], 'level ground: no shear');
  assert.equal(slope.shears.length, 1); assert.ok(slope.shears[0] < 0, 'ground rising east (right on screen at 45°): the right end goes up');
  assert.ok([flat, raised].every(r => !r.strokes.includes('#4A5A36') && !r.strokes.includes('#5E6342')), 'a mesh: no stroke, and no flat edge stroke under it');
  assert.ok(run(null, false).strokes.includes('#4A5A36'), 'no mesh for the model: a flat stroke in the look\'s colour');
});

test('structures: a building stands as its mesh from its front hex, on its owner\'s plot; a ruin drops its rubble marks; without a mesh the marks stay', async () => {
  const { structurePieces } = await import('../../../src/presentation/terrain/index.js');
  const looks = { hq: { class: 'structure', colour: '#B0A080', models: ['tent_hq'] }, house: { class: 'structure', colour: '#C8B898', models: ['desert_house'] }, rubble: { class: 'prop', colour: '#8A8070', models: ['rubble'] } };
  const { state: s0, data } = testMatch([], { structures: [{ id: 'hq', kind: 'hq', hexes: ['4,4', '5,4'], team: 'red' }, { id: 'h', kind: 'house', hexes: ['7,6'] }] });
  const state = { ...s0, map: { ...s0.map, changes: { ...s0.map.changes, structures: { ...s0.map.changes.structures, h: { hp: 0, collapsed: true } }, hexes: { ...s0.map.changes.hexes, '7,6': { object: 'rubble' } } } } };
  const ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: (s, d, id) => looks[id] ?? null, propsAt: () => [], structuresOf: (s, d) => structurePieces(s, d, k => looks[k] ?? null) };
  const run = (has, surface) => {
    const calls = [], marks = [], fills = [], view = createRenderer(22, { ground: { ...ground, ...(surface && { surfaceOf: () => surface }) }, structures: { has: () => has, draw: (...a) => { calls.push(a); return true; } } }), { w, h } = view.fit(12, 10);
    const ctx = new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : k === 'ellipse' ? () => marks.push(1) : k === 'fill' ? () => fills.push([o.fillStyle, o.globalAlpha])
      : k === 'createRadialGradient' ? () => ({ stops: [], addColorStop(at, c) { this.stops.push(c); } }) : k === 'getImageData' ? (x, y, iw, ih) => ({ data: new Uint8ClampedArray(iw * ih * 4) }) : () => ({})), set: (o, k, v) => { o[k] = v; return true; } });
    view.draw(ctx, state, { selected: null }, data);
    return { calls, marks, fills };
  };
  const red = teamColour(state, 'red'), meshed = run(true), stand = run(false);
  assert.deepEqual(meshed.calls.map(c => [c[1], c[5].state]).sort(), [['desert_house', 'ruin'], ['tent_hq', 'intact']]);
  const hq = meshed.calls.find(c => c[1] === 'tent_hq');
  assert.equal(hq[2], '#B0A080'); assert.equal(hq[5].cells.length, 2); assert.equal((hq[5].angle - 45 + 360) % 180, 0, 'along its row, then the view\'s yaw');
  assert.ok(meshed.marks.length < stand.marks.length, 'a building and its ruin\'s rubble: no stand-in marks');
  const tint = `rgba(${[1, 3, 5].map(i => parseInt(red.slice(i, i + 2), 16)).join(',')},`;
  const plots = meshed.fills.filter(([c]) => c?.stops?.[0] === `${tint}0.3)`);
  assert.equal(plots.length, 2, 'the owner\'s plot under each of its hexes');
  assert.ok(plots.every(([c]) => c.stops.at(-1) === `${tint}0)`), 'a soft tint fading out, no hex outline');
  assert.equal(meshed.fills.filter(([c, a]) => c === red && a === 0.35).length, 0, 'no team fill over the mesh');
  assert.equal(stand.calls.length, 0);
  assert.equal(stand.fills.filter(([c, a]) => c === red && a === 0.35).length, 2, 'no mesh: the team fill over the marks');
  const lift = Math.cos((35 * Math.PI) / 180) * 22 * 0.6, low = Math.sqrt(3) * 4 - Math.sqrt(3) / 2;   // the HQ's west corners (hex 4,4)
  const sloped = run(true, { flat: false, max: 2, at: u => u * 0.1 }).calls.find(c => c[1] === 'tent_hq');
  assert.ok(Math.abs(hq[4] - sloped[4] - low * 0.1 * lift) < 1e-6, 'on a slope: at the lowest ground under its footprint, no side floats');
});

test('structures: a capture point\'s mast is drawn through the structure sprites on its hex', async () => {
  const { pointPieces } = await import('../../../src/presentation/terrain/index.js');
  const looks = { vp: { class: 'point', colour: '#9C9488', models: ['mast_vp'] } };
  const { state, data } = testMatch([], { points: [{ id: 'vp1', kind: 'vp', hex: '5,4' }] });
  const ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: () => null, propsAt: () => [], structuresOf: () => [], pointsOf: (s, d) => pointPieces(s, d, k => looks[k] ?? null) };
  const calls = [], view = createRenderer(22, { ground, structures: { has: () => true, draw: (...a) => { calls.push(a); return true; } } }), { w, h } = view.fit(12, 10);
  view.draw(new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : () => ({})), set: (o, k, v) => { o[k] = v; return true; } }), state, { selected: null }, data);
  assert.deepEqual(calls.map(c => [c[1], c[2], c[5].cells]), [['mast_vp', '#9C9488', [[0, 0]]]]);
});

test('effects (T7): a landed shot bursts over its hex and scorches it; a driven step leaves dust, a walked one none', () => {
  globalThis.Path2D ??= class {};   // the banners' icons
  const { state, data } = testMatch([{ team: 'red', sbps: 'panzer_iv_ak', pos: { c: 3, r: 4 } }, { team: 'blue', sbps: 'riflemen_us', pos: { c: 6, r: 4 } }]);
  const [tank, rifles] = Object.keys(state.units), ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: () => null, propsAt: () => [], effectAt: () => ({ kind: 'dust', earth: '#8A6C48', dust: '#E2D5BA' }) };
  const run = fx => {
    const fills = [], view = createRenderer(22, { ground }), { w, h } = view.fit(12, 10);
    view.draw(new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : ['arc', 'ellipse'].includes(k) ? () => fills.push(o.fillStyle) : () => ({})), set: (o, k, v) => { o[k] = v; return true; } }), state, { selected: null }, data, undefined, { pos: {}, ghosts: [], fallen: [], ...fx });
    return fills;
  };
  const step = (unit, from, to) => ({ unit, from, to, dur: 170, ms: 200 }), dusty = fills => fills.some(f => /^rgb\(/.test(f));   // a cloud's shaded tones
  assert.ok(dusty(run({ trails: [step(tank, { c: 2, r: 4 }, { c: 3, r: 4 })] })), 'a tank raises dust');
  assert.ok(!dusty(run({ trails: [step(rifles, { c: 5, r: 4 }, { c: 6, r: 4 })] })), 'riflemen do not');
  const blast = ms => run({ impacts: [{ unit: tank, target: null, hex: { c: 8, r: 2 }, weapon: '81mm_mortar_ger', shots: 1, hits: 1, seed: 1, ms }] });
  assert.ok(blast(40).includes('#FFF4D6'), 'the flash');
  assert.ok(blast(1400).includes('#1E1A16') && !blast(1400).includes('#FFF4D6'), 'over: the scorch stays');
});

test('trenches (S7): the cut is drawn on the ground with no stand-in mark; men at rest in a trench stand along it, sunk to its depth', async () => {
  const { trenchLines } = await import('../../../src/presentation/terrain/index.js');
  const { state, data } = testMatch([{ team: 'blue', sbps: 'riflemen_us', pos: { c: 4, r: 3 } }, { team: 'blue', sbps: 'riflemen_us', pos: { c: 7, r: 3 } }], { terrain: { '4,3': { object: 'trench' }, '5,3': { object: 'trench' } } });
  const look = { class: 'feature', colour: '#86715A', width: 0.34, depth: 1 }, lines = trenchLines(data.maps.test, k => k === '4,3' || k === '5,3', 1);
  const ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: (s, d, id) => (id === 'trench' ? look : null), trenchesOf: () => lines };
  const calls = [], marks = [], styles = [];
  const models = { has: () => true, startFrame() {}, draw: (...a) => calls.push(a), drawFallen() {} };
  const view = createRenderer(22, { ground, models }), { w, h } = view.fit(12, 10);
  const ctx = new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : k === 'ellipse' ? () => marks.push(1) : k === 'stroke' ? () => styles.push(o.strokeStyle) : () => ({})), set: (o, k, v) => { o[k] = v; return true; } });
  view.draw(ctx, state, { selected: null }, data);
  assert.ok(styles.filter(s => String(s).startsWith('rgba(')).length >= 2 + 2 * 3, 'spoil, then cut, walls and floor of both trench hexes');
  assert.equal(marks.length, 1, 'one shadow, the squad outside; the squad in the trench has none, and no stand-in mark for a trench');
  const [inTrench, outside] = [4, 7].map(c => calls.find(a => a[1].pos.c === c)[5]);
  assert.equal(inTrench.sink, 1); assert.ok(Math.abs(inTrench.lip - 0.17 * 22 * Math.sin((35 * Math.PI) / 180)) < 1e-9, 'cut at the near lip: half the cut, foreshortened');
  const spots = inTrench.spots(3), [lo, hi] = [spots[0], spots[2]].map(([x, y]) => view.toGround(x, y));
  assert.equal(spots.length, 3); assert.ok(Math.hypot(lo.u - hi.u, lo.v - hi.v) > 0.6, 'spread along the trench');
  assert.equal(outside.spots, undefined); assert.equal(outside.sink, undefined);
});

test('gun pits and trench lips (S7 batch 2): a set-up gun stands in its scrape ringed with bags, those in front drawn over it; the lips in front of a trench over its men', async () => {
  const { trenchLines, trenchLips, pitRing } = await import('../../../src/presentation/terrain/index.js');
  const lip = { class: 'line', colour: '#A89470' }, look = { class: 'feature', colour: '#86715A', width: 0.34, depth: 1, lip: 'sandbag_row' };
  const render = (units, terrain, lines) => {
    const { state, data } = testMatch(units, { terrain }), calls = [], fills = [];
    const lips = trenchLips(lines, look.width).map(p => ({ ...p, model: 'trench_lip', look: lip, broken: false }));
    const ground = { imageFor: () => ({ canvas: {}, k: 10, u0: 0, v0: 0 }), lookAt: (s, d, id) => (id === 'trench' ? look : id === 'sandbag_row' ? lip : null), trenchesOf: () => lines, lipsOf: () => lips, linesOf: () => lips };
    const models = { has: () => true, startFrame() {}, draw: (ctx, u) => calls.push(['unit', u.sbps]), drawFallen() {},
      pitOf: u => (u.kind === 'structure' ? { r: 3, reach: 0, bags: u.sbps !== 'at_gun_88mm_no_sandbags_ger' } : u.fsm.stance === 'EMPLACED' ? { r: 3, reach: 1 } : null) };
    const line = { draw: (ctx, model, colour, x, y) => (calls.push(['line', model, x, y]), true) };
    const view = createRenderer(22, { ground, models, lines: line }), { w, h } = view.fit(12, 10);
    const ctx = new Proxy({ canvas: { width: w, height: h } }, { get: (o, k) => (k in o ? o[k] : k === 'fill' ? () => fills.push(o.fillStyle) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => ({})), set: (o, k, v) => { o[k] = v; return true; } });
    view.draw(ctx, state, { selected: null }, data);
    return { calls, fills, state, lips };
  };
  const [cy, sy] = [Math.cos(Math.PI / 4), Math.sin(Math.PI / 4)], toViewer = p => p.n[0] * sy + p.n[1] * cy > 0;
  // a machine gun set up in the open: its pit's back runs, the gun, its front runs
  const gun = render([{ team: 'blue', sbps: 'hmg_30cal_us', pos: { c: 7, r: 3 }, stance: 'EMPLACED' }], {}, []);
  const ring = pitRing([Math.sqrt(3) * 7.5, 4.5], 3, 0), at = gun.calls.findIndex(c => c[0] === 'unit');
  assert.equal(at, ring.filter(p => !toViewer(p)).length, 'the runs behind it first');
  assert.equal(gun.calls.length - at - 1, ring.filter(toViewer).length, 'the runs in front of it over it');
  assert.ok(gun.calls.every(c => c[0] === 'unit' || c[1] === 'trench_lip'));
  assert.ok(!gun.fills.includes('rgba(0,0,0,0.35)'), 'no shadow blob: it stands in its scrape');
  assert.ok(gun.fills.filter(f => typeof f === 'object').length === 1, 'the scrape\'s bowl');
  // emplacements (S7 batch 3): a fighting position ringed like a gun pit, no token; the 88 without sandbags in a bare scrape
  const fp = render([{ team: 'blue', sbps: 'fighting_position_us', pos: { c: 7, r: 3 } }], {}, []), fpAt = fp.calls.findIndex(c => c[0] === 'unit');
  assert.ok(fpAt === ring.filter(p => !toViewer(p)).length && fp.calls.length - fpAt - 1 === ring.filter(toViewer).length, 'its ring round it, the front over it');
  const bare = render([{ team: 'red', sbps: 'at_gun_88mm_no_sandbags_ger', pos: { c: 7, r: 3 } }], {}, []);
  assert.deepEqual(bare.calls, [['unit', 'at_gun_88mm_no_sandbags_ger']], 'no bags');
  assert.ok(bare.fills.filter(f => typeof f === 'object').length === 1 && !bare.fills.includes('rgba(0,0,0,0.35)'), 'its scrape, no shadow blob');
  // S7 batch 4: set up in a trench hex, the trench holds it: no pit, no bags
  const inTrench = render([{ team: 'blue', sbps: 'hmg_30cal_us', pos: { c: 4, r: 3 }, stance: 'EMPLACED' }], { '4,3': { object: 'trench' }, '5,3': { object: 'trench' } }, trenchLines({ cols: 12, rows: 10 }, k => k === '4,3' || k === '5,3', 1));
  assert.equal(inTrench.calls.filter(c => c[0] === 'unit').length, 1);
  assert.ok(!inTrench.fills.some(f => typeof f === 'object'), 'no scrape');
  assert.ok(inTrench.calls.slice(inTrench.calls.findIndex(c => c[0] === 'unit') + 1).length === 0, 'no pit bags over it');
  const nest = render([{ team: 'blue', sbps: 'fighting_position_us', pos: { c: 4, r: 3 } }], { '4,3': { object: 'trench' }, '5,3': { object: 'trench' } }, trenchLines({ cols: 12, rows: 10 }, k => k === '4,3' || k === '5,3', 1));
  assert.ok(nest.fills.some(f => typeof f === 'object'), 'an emplacement keeps its pit: the trench leads into it');
  // a squad in a trench: the terrain draws every lip, then the men, then again the lips of their hex in front of them
  const lines = trenchLines({ cols: 12, rows: 10 }, k => k === '4,3' || k === '5,3', 1);
  const sq = render([{ team: 'blue', sbps: 'riflemen_us', pos: { c: 4, r: 3 } }], { '4,3': { object: 'trench' }, '5,3': { object: 'trench' } }, lines);
  const men = sq.calls.findIndex(c => c[0] === 'unit'), front = sq.lips.filter(p => p.hex === '4,3' && toViewer(p));
  assert.equal(men, sq.lips.length, 'every lip in the terrain pass');
  assert.ok(front.length > 0 && sq.calls.length - men - 1 === front.length, 'the lips in front of the men drawn over them');
});
