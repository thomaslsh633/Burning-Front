// Ground painter (docs/terrain-asset-plan.md T1, art-direction §11): the map's ground as one world-space image, drawn by
// the renderer through its view transform, so it stays seamless at every turn and zoom. Each hex takes its ground look's
// colour (data/art/terrain.json, the map's theatre); borders between grounds are perturbed by 2D noise (≤ 0.2 hex radius)
// and blended with a smoothstep over 15 % of the radius; a macro tint (±5 L*, ~10-hex scale) and a faint material noise
// run over everything. No light, no direction, no grid: those belong to the view.
import { neighbour } from '../../logic/hex/index.js';
import { mapOf } from '../../logic/terrain/index.js';
import { featureNetworks, drawFeatures } from './features.js';
import { decalsOf, decalPainter, drawTracks } from './decals.js';
import { valueNoise } from './noise.js';

const ROOT3 = Math.sqrt(3), APOTHEM = ROOT3 / 2;
const WARP = 0.2, BAND = 0.15, MACRO = 0.06, DETAIL = 0.025;
// edge normals of a pointy-top hex (edge d between corners d and d + 1, as in logic/hex: 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE)
const NORMALS = [0, 1, 2, 3, 4, 5].map(d => [Math.cos((d * Math.PI) / 3), Math.sin((d * Math.PI) / 3)]);

export const hexRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export const rgbCss = ([r, g, b], a = 1) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;

/** The look of a terrain id in the map's theatre (`default_theatre` when the map names none); null if the theatre has none. */
export function lookOf(art, theatre, id) {
  const look = art.theatres[theatre ?? art.default_theatre]?.looks[id];
  return look && look.class !== 'none' ? look : null;
}

/** World point in hex radii (hex (c, r) centred at √3(c + (r & 1)/2), 1.5r) → the odd-r hex that contains it. */
export function hexOfPoint(u, v) {
  const q = (ROOT3 / 3) * u - v / 3, r = (2 / 3) * v, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r); const rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return { c: rq + (rr - (rr & 1)) / 2 || 0, r: rr || 0 };   // || 0: no -0 from Math.round
}

const centreOf = ({ c, r }) => [ROOT3 * (c + (r & 1) / 2), 1.5 * r];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * The ground colour field: (u, v) in hex radii → [r, g, b]. colourAt(c, r) → [r, g, b] for a hex inside the map (hexes
 * outside take the nearest map hex's colour, so the ground runs on under the map's rim).
 */
export function groundField({ cols, rows, colourAt, seed = 1 }) {
  const n1 = valueNoise(seed), n2 = valueNoise(seed + 1), n3 = valueNoise(seed + 2), n4 = valueNoise(seed + 3);
  const at = ({ c, r }) => colourAt(Math.min(cols - 1, Math.max(0, c)), Math.min(rows - 1, Math.max(0, r)));
  return (u, v) => {
    const wu = u + WARP * (0.7 * n1(u * 0.8, v * 0.8) + 0.3 * n1(u * 1.9 + 17, v * 1.9)), wv = v + WARP * (0.7 * n2(u * 0.8, v * 0.8) + 0.3 * n2(u * 1.9, v * 1.9 + 17));
    const h = hexOfPoint(wu, wv), [cx, cy] = centreOf(h), own = at(h);
    let r = own[0], g = own[1], b = own[2], w = 1;
    for (let d = 0; d < 6; d++) {   // the neighbours whose edge is within half the band: smoothstep share, 1/2 on the edge
      const dist = APOTHEM - ((wu - cx) * NORMALS[d][0] + (wv - cy) * NORMALS[d][1]);
      if (dist >= BAND / 2) continue;
      const s = smooth(-BAND / 2, BAND / 2, dist), k = (1 - s) / s, o = at(neighbour(h, d));
      r += o[0] * k; g += o[1] * k; b += o[2] * k; w += k;
    }
    const tone = 1 + MACRO * n3(u / 10, v / 10) + DETAIL * (0.6 * n4(u * 1.3, v * 1.3) + 0.4 * n4(u * 3.1 + 40, v * 3.1));
    return [(r / w) * tone, (g / w) * tone, (b / w) * tone];
  };
}

/**
 * The ground of the shown map as one world image, made once per map and shared by every camera.
 * art: data/art/terrain.json; makeCanvas(w, h) → canvas. → {
 *   imageFor(state, data) → { canvas, k (px per hex radius), u0, v0 (world point of the image's top-left, hex radii) },
 *   lookAt(state, data, id) → look | null, colourOf(state, data, h) → [r, g, b] of the hex's ground (under a road or street:
 *   the commonest ground around it), faceOf(state, data, h) }. The image carries the decals (decals.js, T3) and the linear features (features.js, T2).
 */
export function createGround(art, makeCanvas, { pxPerRadius = 12 } = {}) {
  let cache = null;
  const theatreOf = m => m.theatre ?? art.default_theatre;
  const isGround = (m, id) => lookOf(art, theatreOf(m), id)?.class === 'ground';
  /** The ground id a hex is painted with: its own, or under a feature (road, street) the commonest ground around it. */
  const groundIdOf = (m, rules, h) => {
    const own = m.hexes[`${h.c},${h.r}`]?.ground ?? rules.default_ground;
    if (isGround(m, own)) return own;
    const count = {};
    for (let d = 0; d < 6; d++) { const n = neighbour(h, d), id = m.hexes[`${n.c},${n.r}`]?.ground ?? rules.default_ground; if (isGround(m, id)) count[id] = (count[id] ?? 0) + 1; }
    return Object.entries(count).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? rules.default_ground;
  };
  const rgbOf = (m, id) => hexRgb(lookOf(art, theatreOf(m), id)?.colour ?? '#808080');
  return {
    lookAt: (state, data, id) => lookOf(art, theatreOf(mapOf(state, data)), id),
    colourOf(state, data, h) { const m = mapOf(state, data); return rgbOf(m, groundIdOf(m, data.rules.terrain, h)); },
    /** A terrace's cliff face under hex h: its ground darkened ~30–35 L* and cooled toward the theatre's shadow tint (§11.4). */
    faceOf(state, data, h) {
      const top = this.colourOf(state, data, h), tint = hexRgb(art.theatres[theatreOf(mapOf(state, data))].shadow_tint);
      return top.map((x, i) => Math.round(0.45 * (0.75 * x + 0.25 * tint[i])));
    },
    imageFor(state, data) {
      const m = mapOf(state, data);
      if (cache?.m === m) return cache.image;
      const rules = data.rules.terrain, rgb = {};
      const colourAt = (c, r) => (rgb[`${c},${r}`] ??= rgbOf(m, groundIdOf(m, rules, { c, r })));
      const seed = [...m.id].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) & 0xffff, field = groundField({ cols: m.cols, rows: m.rows, colourAt, seed });
      const lookIn = id => lookOf(art, theatreOf(m), id), groundOf = key => m.hexes[key]?.ground ?? rules.default_ground;
      const landAt = key => { const [c, r] = key.split(',').map(Number); return c >= 0 && r >= 0 && c < m.cols && r < m.rows && rules.ground[groundOf(key)]?.cover !== 'water'; };
      const decals = decalsOf(m, { groundOf, lookAt: lookIn, landAt, decals: art.theatres[theatreOf(m)].decals, seed, rgb: hexRgb }), paint = decalPainter(decals, seed);
      const u0 = -2, v0 = -2, k = pxPerRadius;
      const W = Math.ceil((ROOT3 * (m.cols + 0.5) + 4) * k), H = Math.ceil((1.5 * (m.rows - 1) + 6) * k);
      const canvas = makeCanvas(W, H), g = canvas.getContext('2d'), img = g.createImageData(W, H), px = img.data;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const u = u0 + (i + 0.5) / k, v = v0 + (j + 0.5) / k, [r, gg, b] = paint(u, v, field(u, v)), o = 4 * (j * W + i);
        px[o] = r; px[o + 1] = gg; px[o + 2] = b; px[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      drawTracks(g, decals.tracks, { k, u0, v0 });
      drawFeatures(g, featureNetworks(m, rules, lookIn), { k, u0, v0 }, hexRgb);
      cache = { m, image: { canvas, k, u0, v0 } };
      return cache.image;
    },
  };
}
