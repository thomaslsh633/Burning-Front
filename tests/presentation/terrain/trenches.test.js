import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { trenchLines, drawTrenches, trenchSpots, trenchLips, pitRing, drawPit, midpoint, createGround, hexRgb } from '../../../src/presentation/terrain/index.js';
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

const R_M = 7 / Math.sqrt(3), BAG = 0.27;   // a hex radius in metres; a bag's half depth on the map

test('trench lips (S7 batch 2): a run of bags on the outer lip of each fire bay, facing out of the trench, a little longer than the bay', () => {
  const lines = linesOf([{ c: 2, r: 2 }, { c: 3, r: 2 }, { c: 4, r: 3 }]), lips = trenchLips(lines, 0.34);
  assert.equal(lips.length, 2 * lines.length);
  lines.forEach((l, j) => {
    assert.deepEqual(l.bays.map(b => b.side), [1, -1], 'a bay to the left, then one to the right');
    l.bays.forEach(({ a, b, side }, i) => {
      const p = lips[2 * j + i], du = b[0] - a[0], dv = b[1] - a[1], len = Math.hypot(du, dv), out = [(-dv / len) * side, (du / len) * side], o = 0.17 + BAG / R_M;
      assert.equal(p.hex, l.hex);
      assert.ok(near(p.n, out), 'faces out on the bay\'s side');
      assert.ok(near([p.u, p.v], [(a[0] + b[0]) / 2 + out[0] * o, (a[1] + b[1]) / 2 + out[1] * o]), 'half the cut and half a bag out from the bay\'s middle');
      assert.ok(Math.abs(p.length - len * R_M * 1.3) <= 0.05 && p.length > 1, `${p.length} m: 1.3 times the bay`);
      assert.ok(Math.min(...l.pts.map(q => Math.hypot(q[0] - p.u, q[1] - p.v))) >= 0.17, 'on the lip, outside the cut');
    });
  });
});

test('gun pit ring (S7 batch 2): runs of about 1.1 m round the pit, the one behind left open; a long barrel opens the front too', () => {
  const at = [10, 5], r = 3, n = 16, full = Array.from({ length: n }, (_, i) => ((i + 0.5) * 2 * Math.PI) / n), phi = p => Math.atan2(p.v - at[1], p.u - at[0]);
  const ring = pitRing(at, r, 0), d = (r + BAG) / R_M, gone = full.filter(f => !ring.some(p => Math.abs(Math.cos(phi(p) - f) - 1) < 1e-9));
  assert.equal(ring.length, n - 1);
  assert.equal(gone.length, 1); assert.ok(Math.abs(gone[0] - Math.PI) <= Math.PI / n + 1e-9, 'the run nearest straight behind is the way in');
  for (const p of ring) {
    assert.ok(Math.abs(Math.hypot(p.u - at[0], p.v - at[1]) - d) < 1e-9, 'half a bag outside the pit');
    assert.ok(near(p.n, [Math.cos(phi(p)), Math.sin(phi(p))]), 'facing out');
    assert.ok(Math.abs(Math.cos(((p.angle * Math.PI) / 180) - phi(p))) < 1e-9, 'running round the pit');
    assert.equal(p.length, Math.round(2 * (r + BAG) * Math.sin(Math.PI / n) * 10) / 10);
  }
  const open = pitRing(at, r, Math.PI / 2, { front: true });
  assert.equal(open.length, n - 3);
  assert.ok(open.every(p => Math.abs(phi(p) - Math.PI / 2) > (2 * Math.PI) / n - 1e-9), 'none either side of straight ahead (facing south)');
  assert.equal(pitRing(at, 0.5, 0).length, 5, 'at least six runs round a small pit');
});

test('gun pit ring (S7 batch 4): the runs over the parts or men passing the ring are left out, wherever the gun faces', () => {
  const at = [10, 5], r = 3, n = 16, step = (2 * Math.PI) / n, phi = p => Math.atan2(p.v - at[1], p.u - at[0]);
  const turnOf = (p, facing) => (((phi(p) - facing) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  for (const facing of [0, Math.PI / 3, -2]) {
    const ring = pitRing(at, r, facing, { open: [[4.5 * step, 0.05], [13.5 * step, 0.3]] }), turns = ring.map(p => turnOf(p, facing));
    assert.equal(ring.length, n - 1 - 1 - 3, 'one run over the first; the second, 0.6 wide, over three');
    assert.ok(turns.every(t => Math.abs(t - 4.5 * step) > step / 2 + 0.05 - 1e-9 && Math.abs(t - 13.5 * step) > step / 2 + 0.3 - 1e-9), 'none over either');
  }
  assert.equal(pitRing(at, r, 0, { open: [[0.05, 0.1]] }).length, n - 1 - 2, 'across straight ahead: both runs there');
  assert.equal(pitRing(at, r, 0, { open: [[2 * Math.PI - 0.05, 0.02]] }).length, n - 2, 'a turn just short of a full one: the last run');
});

test('a gun pit\'s scrape: earth thrown up round it, then a bowl darker on the side under the light', () => {
  const fills = [], grads = [], ctx = { save() {}, restore() {}, beginPath() {}, fill() { fills.push(this.e); },
    ellipse(x, y, rx, ry) { this.e = { x, y, rx, ry, style: null }; },
    createLinearGradient(x0, y0, x1, y1) { const g = { from: [x0, y0], to: [x1, y1], stops: [], addColorStop: (k, c) => g.stops.push(c) }; grads.push(g); return g; },
    set fillStyle(v) { this.e.style = v; } };
  drawPit(ctx, { x: 100, y: 50, r: 40, squash: 0.5 }, { colour: '#806040' }, hexRgb);
  assert.deepEqual(fills.map(f => [f.x, f.y, f.rx, f.ry / f.rx].map(v => +v.toFixed(9))), [[100, 50, 52, 0.5], [100, 50, 45.6, 0.5], [100, 50, 38.4, 0.5]]);
  assert.ok(fills[0].style.endsWith(',0.35)') && fills[1].style.endsWith(',0.9)'), 'the spoil\'s soft foot, then the spoil');
  const [g] = grads, lum = c => c.match(/\d+/g).slice(0, 3).reduce((s, v) => s + +v, 0);
  assert.equal(fills[2].style, g);
  assert.ok(g.from[0] < 100 && g.to[0] > 100, 'from the light\'s side (the left) across');
  assert.ok(lum(g.stops[0]) < lum(g.stops[2]), 'the slope under the light is in its own shadow, the far one lit');
});

test('trench lips as line pieces: model trench_lip in the look the trench look\'s lip names, again when the trenches change', () => {
  const { state, data } = testMatch([], { terrain: { '4,3': { object: 'trench' }, '5,3': { object: 'trench' } } });
  const ground = createGround(art, () => ({})), lips = ground.lipsOf(state, data), look = art.theatres[art.default_theatre].looks;
  assert.equal(lips.length, 4);
  for (const p of lips) { assert.equal(p.model, 'trench_lip'); assert.equal(p.look, look[look.trench.lip]); assert.equal(p.broken, false); }
  assert.equal(ground.lipsOf(state, data), lips, 'kept while the trenches stay');
  assert.ok(lips.every(p => ground.linesOf(state, data).includes(p)), 'drawn with the line pieces');
  const dug = { ...state, map: { ...state.map, changes: { ...state.map.changes, hexes: { ...state.map.changes.hexes, '6,3': { object: 'trench' } } } } };
  assert.equal(ground.lipsOf(dug, data).length, 6);
  const plain = createGround({ ...art, theatres: Object.fromEntries(Object.entries(art.theatres).map(([k, t]) => [k, { ...t, looks: { ...t.looks, trench: { ...t.looks.trench, lip: undefined } } }])) }, () => ({}));
  assert.deepEqual(plain.lipsOf(state, data), [], 'no lip look, no bags');
});
