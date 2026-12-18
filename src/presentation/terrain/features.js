// Linear features (docs/terrain-asset-plan.md T2, art-direction §11.2): roads, streets and trenches drawn from each hex and
// its neighbours by the edge-midpoint rule. A feature enters and leaves a hex at the exact midpoint of each edge it shares
// with a neighbour of the same network, leaving along the edge's normal (so the curve runs on smoothly into the next hex),
// at its fixed width (`data/art/terrain.json` width, a share of the edge length = hex radius). Two connections make one
// curve (straight, gentle or sharp), three or more meet at the centre, one runs to the centre and fades. A dead end on the
// map's rim runs on out of the map. Bridges carry the road network across (their models come in T6).
import { neighbour } from '../../logic/hex/index.js';

const ROOT3 = Math.sqrt(3), APOTHEM = ROOT3 / 2, PULL = 0.5;   // PULL: the curve's control points this far in along the normals
const NORMALS = [0, 1, 2, 3, 4, 5].map(d => [Math.cos((d * Math.PI) / 3), Math.sin((d * Math.PI) / 3)]);
const centreOf = ({ c, r }) => [ROOT3 * (c + (r & 1) / 2), 1.5 * r];
/** The midpoint of edge d of hex h, in hex radii. */
export const midpoint = (h, d) => { const [x, y] = centreOf(h); return [x + APOTHEM * NORMALS[d][0], y + APOTHEM * NORMALS[d][1]]; };

/**
 * The feature networks of a compiled map: [{ id, look, width, pieces }], in drawing order (roads, then streets, then trenches).
 * A piece is { hex, from: [u, v], c1, c2, to } (a cubic in hex radii) or { hex, from, to, fade: true } (a dead end to the centre).
 * lookAt(id) → the theatre's look; only looks of class `feature` are drawn.
 */
export function featureNetworks(m, rules, lookAt) {
  const inside = ({ c, r }) => c >= 0 && r >= 0 && c < m.cols && r < m.rows, keyOf = h => `${h.c},${h.r}`;
  const bridges = new Set(Object.values(m.structures ?? {}).filter(s => s.kind === 'bridge').flatMap(s => s.hexes));
  const idOf = k => { const h = m.hexes[k] ?? {}; return lookAt(h.object)?.class === 'feature' ? h.object : h.ground ?? rules.default_ground; };
  const FAMILIES = [{ joins: ['road', 'cobblestone'], bridges: true, nets: ['road', 'cobblestone'] }, { joins: ['trench'], bridges: false, nets: ['trench'] }];
  const out = [];
  for (const fam of FAMILIES) {
    const on = k => fam.joins.includes(idOf(k)) || (fam.bridges && bridges.has(k));
    const links = linksOf(m, on, inside, keyOf);
    for (const id of fam.nets) {
      const look = lookAt(id);
      if (look?.class !== 'feature') continue;
      const own = k => idOf(k) === id || (id === 'road' && bridges.has(k));
      const pieces = [];
      for (const [k, ds0] of links) {
        if (!own(k)) continue;
        const h = fromKeyOf(k);
        let ds = [...ds0].sort((a, b) => a - b);
        if (ds.length === 1 && !inside(neighbour(h, (ds[0] + 3) % 6))) ds = [ds[0], (ds[0] + 3) % 6];   // runs on off the map
        const ctr = centreOf(h), inward = (d, t) => { const p = midpoint(h, d); return [p[0] - NORMALS[d][0] * t, p[1] - NORMALS[d][1] * t]; };
        if (ds.length === 2) pieces.push({ hex: k, from: midpoint(h, ds[0]), c1: inward(ds[0], PULL), c2: inward(ds[1], PULL), to: midpoint(h, ds[1]) });
        else if (ds.length === 1) pieces.push({ hex: k, from: midpoint(h, ds[0]), to: ctr, fade: true });
        else for (const d of ds) pieces.push({ hex: k, from: midpoint(h, d), c1: inward(d, APOTHEM / 3), c2: inward(d, (2 * APOTHEM) / 3), to: ctr });   // junction (a lone hex: none)
      }
      if (pieces.length) out.push({ id, look, width: look.width, pieces });
    }
  }
  return out;
}

const fromKeyOf = k => { const [c, r] = k.split(',').map(Number); return { c, r }; };

/**
 * Which neighbours each hex of a network links to: every neighbour on the network, except that three hexes touching each
 * other (a branch meeting a road, a road two hexes wide) would draw a triangle: the hex with the fewest links there drops
 * the link that bends it most (the one it keeps runs on straightest from its other links). → Map(key → Set of directions).
 */
export function linksOf(m, on, inside, keyOf) {
  const links = new Map();
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
    const h = { c, r }, k = keyOf(h);
    if (on(k)) links.set(k, new Set([0, 1, 2, 3, 4, 5].filter(d => { const n = neighbour(h, d); return inside(n) && on(keyOf(n)); })));
  }
  const drop = (k, d) => { links.get(k).delete(d); links.get(keyOf(neighbour(fromKeyOf(k), d))).delete((d + 3) % 6); };
  for (const [k, ds] of links) for (let d = 0; d < 6; d++) {
    const e = (d + 1) % 6, h = fromKeyOf(k);
    if (!ds.has(d) || !ds.has(e)) continue;
    const b = keyOf(neighbour(h, d)), c = keyOf(neighbour(h, e)), bc = (d + 2) % 6;   // b → c is direction d + 2
    if (!links.get(b).has(bc)) continue;
    // the triangle k, b, c: each corner with its two links in it (directions from that corner)
    const corners = [[k, d, e], [b, bc, (d + 3) % 6], [c, (e + 3) % 6, (bc + 3) % 6]];
    const [x, p, q] = corners.sort((u, v) => links.get(u[0]).size - links.get(v[0]).size || (u[0] < v[0] ? -1 : 1))[0];
    const others = [...links.get(x)].filter(t => t !== p && t !== q);
    const straight = t => Math.max(-1, ...others.map(o => Math.min(Math.abs(t - o), 6 - Math.abs(t - o))));   // 3 = straight through
    drop(x, straight(p) >= straight(q) ? q : p);
  }
  return links;
}

/**
 * Draws the networks into the world image's 2D context (k px per hex radius, image top-left at world u0, v0).
 * Edges are soft (a wide faint stroke under the core, art-direction §11.2 rule 6); a track shows two ruts, a trench a dark
 * cut inside its spoil. Each layer is one path stroked once, so pieces meet without seams. rgb(hex) → [r, g, b].
 */
export function drawFeatures(g, networks, { k, u0, v0 }, rgb) {
  const P = ([u, v]) => [(u - u0) * k, (v - v0) * k];
  const css = (c, a) => `rgba(${c.map(Math.round).join(',')},${a})`;
  const layer = (net, widthShare, colour, alpha, fades = true) => {
    g.beginPath();
    for (const p of net.pieces) {
      if (p.fade && !fades) continue;
      const a = P(p.from), b = P(p.to);
      g.moveTo(...a);
      if (p.c1) g.bezierCurveTo(...P(p.c1), ...P(p.c2), ...b); else g.lineTo(...b);
    }
    g.lineWidth = net.width * widthShare * k; g.strokeStyle = css(colour, alpha); g.stroke();
  };
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const net of networks) {
    const c = rgb(net.look.colour), dark = c.map(x => x * 0.62);
    if (net.id === 'trench') { layer(net, 1.6, c, 0.45); layer(net, 1, dark, 0.95); layer(net, 0.45, dark.map(x => x * 0.7), 0.9); continue; }
    layer(net, 1.5, dark, 0.5);   // dark berms: the edge reads on sand and hardpan alike (the surface itself stays in T1)
    layer(net, 1, c, 0.95);
    if (net.id === 'road') { layer(net, 0.62, dark, 0.22, false); layer(net, 0.38, c, 0.6, false); }   // two ruts: a dark band with the middle painted back
  }
  g.restore();
}
