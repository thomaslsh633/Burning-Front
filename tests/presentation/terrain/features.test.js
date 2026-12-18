import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { featureNetworks, drawFeatures, midpoint, linksOf, lookOf, hexRgb, createGround } from '../../../src/presentation/terrain/index.js';
import { neighbour } from '../../../src/logic/hex/index.js';
import { testMatch } from '../../helpers/match.js';

const art = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../data/art/terrain.json'), 'utf8'));
const rules = { default_ground: 'plains' }, lookAt = id => lookOf(art, 'north_africa', id);
const mapOf = (cols, rows, hexes, structures = {}) => ({ cols, rows, hexes, structures });
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9;
const NORMAL = d => [Math.cos((d * Math.PI) / 3), Math.sin((d * Math.PI) / 3)];
const piecesOf = (nets, id) => nets.find(n => n.id === id)?.pieces ?? [];

test('a road meets its neighbour at the shared edge midpoint, leaving along the edge normal, at its look width', () => {
  const m = mapOf(6, 3, { '1,1': { ground: 'road' }, '2,1': { ground: 'road' }, '3,1': { ground: 'road' } });
  const [net] = featureNetworks(m, rules, lookAt), [a, b] = net.pieces;
  assert.equal(net.width, art.theatres.north_africa.looks.road.width);
  assert.ok(near(midpoint({ c: 1, r: 1 }, 0), midpoint({ c: 2, r: 1 }, 3)), 'east midpoint of one is the west midpoint of the next');
  const ends = [a.from, a.to, b.from, b.to];
  assert.ok(ends.some(p => near(p, midpoint({ c: 2, r: 1 }, 3))) && ends.filter(p => near(p, midpoint({ c: 2, r: 1 }, 3))).length === 2, 'both pieces end there');
  for (const p of net.pieces.filter(q => q.c1)) {   // tangents along the inward normal at both ends: no kink across the edge
    const [c, r] = p.hex.split(',').map(Number);
    for (const [end, ctrl] of [[p.from, p.c1], [p.to, p.c2]]) {
      const d = [0, 1, 2, 3, 4, 5].find(i => near(end, midpoint({ c, r }, i))), n = NORMAL(d), t = [ctrl[0] - end[0], ctrl[1] - end[1]];
      assert.ok(Math.abs(t[0] * n[1] - t[1] * n[0]) < 1e-9 && t[0] * n[0] + t[1] * n[1] < 0, `${p.hex} edge ${d}`);
    }
  }
});

test('topologies: a bend is one curve, a junction meets at the centre, a dead end runs to the centre, a rim dead end runs off the map', () => {
  const h = { c: 3, r: 2 }, n0 = neighbour(h, 0), n2 = neighbour(h, 2), n4 = neighbour(h, 4);
  const at = hs => Object.fromEntries(hs.map(x => [`${x.c},${x.r}`, { ground: 'road' }]));
  const pieceOf = (nets, hex) => piecesOf(nets, 'road').filter(p => p.hex === `${hex.c},${hex.r}`);
  const bend = featureNetworks(mapOf(8, 6, at([h, n0, n2])), rules, lookAt);
  const bp = pieceOf(bend, h);
  assert.equal(bp.length, 1); assert.ok(bp[0].c1 && near(bp[0].from, midpoint(h, 0)) && near(bp[0].to, midpoint(h, 2)));
  const junction = featureNetworks(mapOf(8, 6, at([h, n0, n2, n4])), rules, lookAt), jp = pieceOf(junction, h);
  assert.equal(jp.length, 3); assert.ok(jp.every(p => near(p.to, [Math.sqrt(3) * (h.c + (h.r & 1) / 2), 1.5 * h.r])));
  const dead = featureNetworks(mapOf(8, 6, at([h, n0])), rules, lookAt), dp = pieceOf(dead, h);
  assert.equal(dp.length, 1); assert.ok(dp[0].fade);
  const rim = featureNetworks(mapOf(8, 6, at([{ c: 0, r: 2 }, { c: 1, r: 2 }])), rules, lookAt), rp = pieceOf(rim, { c: 0, r: 2 });
  assert.ok(rp.length === 1 && !rp[0].fade && near(rp[0].to, midpoint({ c: 0, r: 2 }, 3)), 'out through the west edge');
});

test('networks: roads join streets, bridges carry the road, trenches join only trenches', () => {
  const m = mapOf(8, 3, { '1,1': { ground: 'road' }, '2,1': { ground: 'deep_water' }, '3,1': { ground: 'road' }, '4,1': { ground: 'cobblestone' }, '6,1': { object: 'trench' }, '6,2': { object: 'trench' } },
    { b: { kind: 'bridge', hexes: ['2,1'] } });
  const nets = featureNetworks(m, rules, lookAt);
  assert.deepEqual(nets.map(n => n.id), ['road', 'cobblestone', 'trench']);
  assert.ok(piecesOf(nets, 'road').some(p => near(p.from, midpoint({ c: 2, r: 1 }, 3)) || near(p.to, midpoint({ c: 2, r: 1 }, 3))), 'the road crosses the bridge hex');
  assert.ok(piecesOf(nets, 'road').some(p => near(p.from, midpoint({ c: 3, r: 1 }, 0)) || near(p.to, midpoint({ c: 3, r: 1 }, 0))), 'and runs on into the street');
  assert.equal(piecesOf(nets, 'trench').length, 2);
});

test('each layer of a network is one path stroked once (no seams where pieces meet)', () => {
  const m = mapOf(6, 3, { '1,1': { ground: 'road' }, '2,1': { ground: 'road' }, '3,1': { object: 'trench' }, '4,1': { object: 'trench' } });
  const strokes = [], g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'stroke' ? () => strokes.push(o.lineWidth) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  drawFeatures(g, featureNetworks(m, rules, lookAt), { k: 10, u0: 0, v0: 0 }, hexRgb);
  assert.equal(strokes.length, 4 + 3, 'road: shoulder, surface, two rut layers; trench: spoil, cut, bottom');
  assert.ok(Math.abs(strokes[1] - art.theatres.north_africa.looks.road.width * 10) < 1e-9, 'the surface at the look width');
});

test('a road is painted on the commonest ground around it', () => {
  const { state, data } = testMatch([], { cols: 6, rows: 4, terrain: { '2,1': { ground: 'road' }, '1,1': { ground: 'desert' }, '3,1': { ground: 'desert' }, '2,0': { ground: 'desert' } } });
  const ground = createGround(art, () => ({}));
  assert.deepEqual(ground.colourOf(state, data, { c: 2, r: 1 }), hexRgb(art.theatres.north_africa.looks.desert.colour));
});

test('no triangles: a branch meeting a straight road links to one hex of it, and the road keeps its run', () => {
  const hexes = {};
  for (let c = 1; c <= 5; c++) hexes[`${c},7`] = { ground: 'road' };
  hexes['3,8'] = { ground: 'road' }; hexes['3,9'] = { ground: 'road' };   // (3,8) touches (2,7) and (3,7)
  for (let c = 1; c <= 4; c++) { hexes[`${c},2`] = { ground: 'road' }; hexes[`${c},3`] = { ground: 'road' }; }   // a road two hexes wide
  const m = mapOf(8, 11, hexes), inside = ({ c, r }) => c >= 0 && r >= 0 && c < 8 && r < 11, keyOf = h => `${h.c},${h.r}`;
  const links = linksOf(m, k => hexes[k]?.ground === 'road', inside, keyOf);
  for (const [k, ds] of links) for (const d of ds) {   // links are mutual, and no two linked neighbours of a hex link each other
    const [c, r] = k.split(',').map(Number), n = keyOf(neighbour({ c, r }, d));
    assert.ok(links.get(n).has((d + 3) % 6), `${k} ↔ ${n}`);
    if (ds.has((d + 1) % 6)) assert.ok(!links.get(n).has((d + 2) % 6), `triangle at ${k}`);
  }
  for (let c = 1; c < 5; c++) assert.ok(links.get(`${c},7`).has(0), `the road runs on from ${c},7`);
  assert.equal(links.get('3,8').size, 2, 'the branch: one link up, one down');
});
