import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { trenchLines, drawTrenches, trenchSpots, midpoint, createGround, hexRgb } from '../../../src/presentation/terrain/index.js';
import { neighbour } from '../../../src/logic/hex/index.js';
import { testMatch } from '../../helpers/match.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const near = (p, q, e = 1e-9) => Math.hypot(p[0] - q[0], p[1] - q[1]) < e;
const centre = ({ c, r }) => [Math.sqrt(3) * (c + (r & 1) / 2), 1.5 * r];
const key = h => `${h.c},${h.r}`;
const linesOf = (hexes, size = [10, 10]) => { const on = new Set(hexes.map(key)); return trenchLines({ cols: size[0], rows: size[1] }, k => on.has(k), 1); };
const turnAt = (a, m, b) => { const u = [m[0] - a[0], m[1] - a[1]], v = [b[0] - m[0], b[1] - m[1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))))) * 180 / Math.PI; };

test('a trench runs through the shared edge midpoints, stepping out and back once in each hex, and meets its neighbour without a kink', () => {
  const a = { c: 3, r: 4 }, b = neighbour(a, 0), c = neighbour(b, 0), lines = linesOf([a, b, c]);
  const of = h => lines.find(l => l.hex === key(h)).pts, mid = midpoint(a, 0), mid2 = midpoint(b, 0);
  const pb = of(b);
  assert.ok((near(pb[0], mid) && near(pb.at(-1), mid2)) || (near(pb[0], mid2) && near(pb.at(-1), mid)), 'the middle hex runs midpoint to midpoint');
  const off = pb.map(p => Math.abs(p[1] - centre(b)[1]));   // a straight east-west run: the step aside is the distance off the row
  assert.ok(Math.abs(Math.max(...off) - 0.16) < 1e-9, 'a bay stands 0.16 radius (≈ 0.65 m) aside');
  assert.ok(off[0] < 1e-9 && off.at(-1) < 1e-9, 'on the line at both ends');
  // across the shared midpoint the bay runs on (a bay flipping sides there would turn ≈ 60°; lines of other lengths differ a little in slope)
  const pa = of(a), inA = near(pa.at(-1), mid) ? pa.at(-2) : pa[1], inB = near(pb[0], mid) ? pb[1] : pb.at(-2);
  assert.ok(turnAt(inA, mid, inB) < 10, `no kink at the midpoint (${turnAt(inA, mid, inB).toFixed(1)}°)`);
});

test('read backwards a trench line is the same line (its bays do not depend on which way the links were listed)', () => {
  const h = { c: 4, r: 4 }, lines = linesOf([neighbour(h, 1), h, neighbour(h, 4)]), pts = lines.find(l => l.hex === key(h)).pts;
  const mid = [(pts[0][0] + pts.at(-1)[0]) / 2, (pts[0][1] + pts.at(-1)[1]) / 2];
  for (let i = 0; i < pts.length; i++) {   // odd about the middle: point i and its mirror lie either side of the middle
    const p = pts[i], q = pts[pts.length - 1 - i];
    assert.ok(near([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], mid, 1e-6), `pair ${i}`);
  }
});

test('topologies: a lone trench is a short fire trench across its hex, a dead end runs on past the centre, a junction meets at the centre', () => {
  const h = { c: 4, r: 4 }, ctr = centre(h);
  const [lone] = linesOf([h]);
  assert.equal(lone.pts.length > 2, true);
  assert.ok(near([(lone.pts[0][0] + lone.pts.at(-1)[0]) / 2, (lone.pts[0][1] + lone.pts.at(-1)[1]) / 2], ctr, 1e-9), 'centred on the hex');
  assert.ok(Math.abs(Math.hypot(lone.pts[0][0] - ctr[0], lone.pts[0][1] - ctr[1]) - 0.8) < 1e-9, '0.8 radius either side (≈ 6.5 m long)');
  const dead = linesOf([h, neighbour(h, 0)]).find(l => l.hex === key(h)).pts;
  assert.ok(near(dead[0], midpoint(h, 0)) && Math.abs(Math.hypot(dead.at(-1)[0] - ctr[0], dead.at(-1)[1] - ctr[1]) - 0.8) < 1e-9, 'from the link on across the hex');
  const rim = linesOf([{ c: 0, r: 4 }, { c: 1, r: 4 }]).find(l => l.hex === '0,4').pts;
  assert.ok(near(rim.at(-1), midpoint({ c: 0, r: 4 }, 3)), 'a dead end on the rim runs off the map');
  const junction = linesOf([h, neighbour(h, 0), neighbour(h, 2), neighbour(h, 4)]).filter(l => l.hex === key(h));
  assert.equal(junction.length, 3); assert.ok(junction.every(l => near(l.pts.at(-1), ctr)));
});

test('trench lines join only trench hexes; the ones the sides dug count, a filled-in map trench does not', () => {
  const { state, data } = testMatch([], { terrain: { '3,3': { object: 'trench' }, '4,3': { object: 'trench' }, '6,3': { object: 'trench' }, '5,3': { ground: 'road' } } });
  const ground = createGround(art, () => ({}));
  const hexes = s => [...new Set(ground.trenchesOf(s, data).map(l => l.hex))].sort();
  assert.deepEqual(hexes(state), ['3,3', '4,3', '6,3']);
  assert.equal(ground.trenchesOf(state, data).find(l => l.hex === '6,3').pts.length, 33, 'the road between does not link 6,3 to the others');
  const dug = { ...state, map: { ...state.map, changes: { ...state.map.changes, hexes: { ...state.map.changes.hexes, '5,3': { object: 'trench' }, '3,3': { object: null } } } } };
  assert.deepEqual(hexes(dug), ['4,3', '5,3', '6,3']);
});

test('men stand evenly along a hex\'s trench, none at its ends', () => {
  const line = [[0, 0], [1, 0], [1, 1]];
  assert.deepEqual(trenchSpots([line], 2).map(p => p.map(x => +x.toFixed(9))), [[0.5, 0], [1, 0.5]]);
  const four = trenchSpots([line, [[5, 5], [5, 6]]], 3);
  assert.equal(four.length, 3); assert.ok(near(four[2], [5, 5.5], 1e-9), 'spread over every line of a junction');
  assert.deepEqual(trenchSpots([line], 0), []);
});

test('drawn through the view: spoil on both lips in one path, then each line\'s cut, the wall facing the light and the floor', () => {
  const strokes = [];
  let path = [];
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'beginPath' ? () => { path = []; } : k === 'moveTo' || k === 'lineTo' ? (x, y) => path.push([x, y]) : k === 'stroke' ? () => strokes.push({ w: o.lineWidth, s: o.strokeStyle, path }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const look = art.theatres.north_africa.looks.trench, h = { c: 4, r: 4 }, lines = linesOf([neighbour(h, 1), h, neighbour(h, 4)]).filter(l => l.hex === key(h));
  lines[0].pts = [[0, -1], [0, 1]];   // one plain north-south line, seen without a turn
  drawTrenches(ctx, lines, { at: (u, v) => ({ x: u * 20, y: v * 20 * 0.6 }), px: 20, squash: 0.6, turn: [1, 0] }, look, hexRgb);
  assert.equal(strokes.length, 2 + 3, 'soft spoil, spoil; cut, one wall, floor');
  assert.equal(strokes[2].w, look.width * 20, 'a cut along the view is not foreshortened');
  const wall = strokes[3];
  assert.ok(wall.path.every(([x]) => x > 0), 'the light comes from the left: the right-hand wall faces it and is lit');
  assert.equal(strokes.filter(s => s.path.length).length, 5);
  drawTrenches(ctx, [{ hex: '0,0', pts: [[-1, 0], [1, 0]] }], { at: (u, v) => ({ x: u * 20, y: v * 20 * 0.6 }), px: 20, squash: 0.6, turn: [1, 0] }, look, hexRgb);
  assert.ok(Math.abs(strokes[7].w - look.width * 20 * 0.6) < 1e-9, 'a cut across the view is foreshortened by the squash');
});
