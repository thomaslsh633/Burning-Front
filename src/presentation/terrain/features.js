// Linear features (docs/terrain-asset-plan.md T2, art-direction §11.2): roads, streets and trenches drawn from each hex and
// its neighbours by the edge-midpoint rule. A feature enters and leaves a hex at the exact midpoint of each edge it shares
// with a neighbour of the same network, leaving along the edge's normal (so the curve runs on smoothly into the next hex),
// at its look's width (`data/art/terrain.json`: the full width in hex radii, S6: a road ≈ 4.5 m). Two connections make one
// curve (straight, gentle or sharp), three or more meet at the centre, one runs to the centre and fades. A dead end on the
// map's rim runs on out of the map. Bridges carry the road network across (their models come in T6).
import { neighbour } from '../../logic/hex/index.js';
import { hash01 } from './decals.js';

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
 * the link that bends it most (the one it keeps runs on straightest from its other links). Then no loop that goes
 * round network hexes only (doubled road hexes, a road two hexes deep, would draw a ladder or two roads side by side,
 * S6): of the links on such loops one goes, first one that leaves no new dead end, then the one that bends most at its
 * two ends, until none is left. A loop round ground off the network (a ring road round a block) stays; nothing is cut
 * off. → Map(key → Set of directions).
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
  const straightAt = (k, t) => Math.max(-1, ...[...links.get(k)].filter(o => o !== t).map(o => Math.min(Math.abs(t - o), 6 - Math.abs(t - o))));
  /** The hexes left once dead ends are peeled off one by one: only links among them can be on a loop. */
  const core = () => {
    const deg = new Map([...links].map(([k, ds]) => [k, ds.size])), left = new Set(deg.keys()), todo = [...left].filter(k => deg.get(k) < 2);
    while (todo.length) {
      const k = todo.pop();
      if (!left.delete(k)) continue;
      for (const d of links.get(k)) { const n = keyOf(neighbour(fromKeyOf(k), d)); deg.set(n, deg.get(n) - 1); if (deg.get(n) < 2) todo.push(n); }
    }
    return left;
  };
  /** The shortest other way from a to b over the core (not over the link a → b itself): its hexes from b back to a, or null. */
  const around = (a, b, inCore) => {
    const from = new Map([[a, null]]);
    for (let front = [a]; front.length && !from.has(b);) {
      const next = [];
      for (const k of front) for (const d of links.get(k)) {
        const n = keyOf(neighbour(fromKeyOf(k), d));
        if ((k === a && n === b) || from.has(n) || !inCore.has(n)) continue;
        from.set(n, k); next.push(n);
      }
      front = next;
    }
    if (!from.has(b)) return null;
    const loop = []; for (let k = b; k !== null; k = from.get(k)) loop.push(k);
    return loop;
  };
  const at = k => { const { c, r } = fromKeyOf(k); return [c + (r & 1) / 2, r * 0.866]; };   // hex centres, a hex width = 1
  /** Whether a loop goes round ground off the network (a ring road round a block), not only round network hexes. */
  const ringsGround = loop => {
    const pts = loop.map(at), hs = loop.map(fromKeyOf), rs = hs.map(h => h.r), cs = hs.map(h => h.c);
    for (let r = Math.min(...rs) + 1; r < Math.max(...rs); r++) for (let c = Math.min(...cs); c <= Math.max(...cs); c++) {
      const k = keyOf({ c, r });
      if (on(k)) continue;
      const [x, y] = at(k); let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < xi + (xj - xi) * (y - yi) / (yj - yi)) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  };
  for (;;) {
    let worst = null;
    const inCore = core();
    for (const k of inCore) for (const d of links.get(k)) {
      const n = keyOf(neighbour(fromKeyOf(k), d));
      if (n < k || !inCore.has(n)) continue;   // each link once
      const loop = around(k, n, inCore);
      if (!loop || ringsGround(loop)) continue;   // on no loop, or on a ring road: it stays
      const ends = (links.get(k).size === 2) + (links.get(n).size === 2), bend = straightAt(k, d) + straightAt(n, (d + 3) % 6);
      if (!worst || ends < worst.ends || (ends === worst.ends && bend < worst.bend)) worst = { k, d, ends, bend };
    }
    if (!worst) break;
    drop(worst.k, worst.d);
  }
  return links;
}

/** Each look style's layers, bottom to top (S6, v214 v99Flats / V149 at Faymonville's road width): [width as a share of
 *  the look's `width`, colour (the look's colour × this, or 'soil': the theatre's soil tone, or 'grain': the speckle tile),
 *  alpha, drawn on a dead end too]. */
const LAYERS = {
  gravel: [[1.25, 'soil', 0.16, true], [1, 0.72, 0.24, true], [0.75, 0.96, 1, true], [0.55, 0.75, 0.28, false], [0.37, 1.02, 1, false], [0.75, 'grain', 1, true], [0.12, 1.12, 0.3, false]],   // dirt shoulder, edge, surface, two ruts (a dark band painted back in the middle), grain, pale crown
  track: [[1.3, 0.8, 0.14, true], [0.9, 1, 0.5, true], [0.62, 0.74, 0.34, false], [0.36, 1.1, 0.42, false]],   // soft edge, a thin surface the ground shows through, two dark ruts, a lighter hump between
  street: [[1.1, 0.62, 0.5, true], [0.88, 1, 0.95, true], [0.88, 'grain', 1, true]],   // kerb, setts, grain
  trench: [[1.6, 1, 0.45, true], [1, 0.62, 0.95, true], [0.45, 0.434, 0.9, true]],   // spoil, cut, bottom
};

/** A speckle tile of light and dark grains, mostly see-through (generated, no texture file), for gravel and setts. */
function grainTile(makeCanvas) {
  const N = 48, tile = makeCanvas(N, N), t = tile.getContext('2d');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = hash01(x, y, 17, 5);
    if (h < 0.16) { t.fillStyle = `rgba(36,28,18,${(0.12 + h).toFixed(2)})`; t.fillRect(x, y, 1, 1); }
    else if (h > 0.84) { t.fillStyle = `rgba(255,250,236,${(h - 0.7).toFixed(2)})`; t.fillRect(x, y, 1, 1); }
  }
  return tile;
}

/**
 * Draws the networks into the world image's 2D context (k px per hex radius, image top-left at world u0, v0) in their
 * look's `style` (LAYERS): a gravel road, a desert track, a town street, a trench. The look's `width` is the feature's full
 * width (edge to edge) in hex radii. Each layer is one path stroked once, so pieces meet without seams or doubled alpha.
 * rgb(hex) → [r, g, b]; soil: the theatre's soil tone [r, g, b] (a gravel road's shoulder); makeCanvas(w, h): for the grain
 * tile (without it, no grain).
 */
export function drawFeatures(g, networks, { k, u0, v0, soil = [112, 96, 70], makeCanvas = null }, rgb) {
  const P = ([u, v]) => [(u - u0) * k, (v - v0) * k];
  const css = (c, a) => `rgba(${c.map(x => Math.round(Math.min(255, x))).join(',')},${a})`;
  const grain = makeCanvas && g.createPattern ? g.createPattern(grainTile(makeCanvas), 'repeat') : null;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const net of networks) {
    const c = rgb(net.look.colour);
    for (const [share, tone, alpha, fades] of LAYERS[net.look.style] ?? LAYERS.street) {
      if (tone === 'grain' && !grain) continue;
      g.beginPath();
      for (const p of net.pieces) {
        if (p.fade && !fades) continue;
        const a = P(p.from), b = P(p.to);
        g.moveTo(...a);
        if (p.c1) g.bezierCurveTo(...P(p.c1), ...P(p.c2), ...b); else g.lineTo(...b);
      }
      g.lineWidth = net.width * share * k;
      g.strokeStyle = tone === 'grain' ? grain : css(tone === 'soil' ? soil : c.map(x => x * tone), alpha);
      g.stroke();
    }
  }
  g.restore();
}
