// Flat decals (docs/terrain-asset-plan.md T3): marks painted into the ground image that break the honeycomb and dress the
// ground without changing what a hex is. Patches: noise-edged blobs of a neighbouring ground's colour, 1–3 hexes across,
// only where every hex they could touch is land (the theatre's `decals`, data/art/terrain.json). Craters: round bowls with
// a raised rim at the crater hexes, the map's and those shells dig in play (no light direction, so they read the same at
// every turn; shadeCraters adds a new one to a painted image in place). Tyre tracks: a few
// faint vehicle trails wandering over open land, through the hex edge midpoints like the roads. All seeded by the map, so
// the same map always looks the same.
import { neighbour } from '../../logic/hex/index.js';
import { valueNoise } from './noise.js';

const ROOT3 = Math.sqrt(3), APOTHEM = ROOT3 / 2;
const NORMALS = [0, 1, 2, 3, 4, 5].map(d => [Math.cos((d * Math.PI) / 3), Math.sin((d * Math.PI) / 3)]);
const centreOf = ({ c, r }) => [ROOT3 * (c + (r & 1) / 2), 1.5 * r];
const midpoint = (h, d) => { const [x, y] = centreOf(h); return [x + APOTHEM * NORMALS[d][0], y + APOTHEM * NORMALS[d][1]]; };
/** A seeded hash of a hex and a salt in [0, 1). */
export const hash01 = (c, r, salt, seed) => { let h = Math.imul(c * 374761393 + r * 668265263 + salt * 2246822519 + seed * 3266489917, 1274126177); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const CRATER_SIZES = [0.18, 0.28, 0.4];   // bowl radius in hex radii (7 m hex: about 1.1, 1.7 and 2.4 m)

/** A crater hex's 1–3 bowls, sized and placed by the hex (seeded): [{ u, v, rad, rgb }]. */
export function craterBowls({ c, r }, rgb, seed) {
  const [x, y] = centreOf({ c, r }), n = 1 + Math.floor(hash01(c, r, 7, seed) * 3);
  return Array.from({ length: n }, (_, i) => {
    const size = CRATER_SIZES[Math.floor(hash01(c, r, 11 + i, seed) * 3)], a = hash01(c, r, 13 + i, seed) * 2 * Math.PI, d = (i === 0 ? 0.1 : 0.45) * hash01(c, r, 17 + i, seed);
    return { u: x + d * Math.cos(a), v: y + d * Math.sin(a), rad: size, rgb };
  });
}

/**
 * The decals of a compiled map: { patches: [{ u, v, rad, rgb, alpha }], craters: [{ u, v, rad, rgb }], tracks: [[[u, v], …]] }.
 * groundOf(k) → the hex's ground id (default when none); lookAt(id) → the theatre's look; landAt(k) → false on water or off the map.
 * decals: the theatre's `decals` (or none); rgb(hex colour) → [r, g, b]; objectOf(k) → the hex object now (default: the map's).
 */
export function decalsOf(m, { groundOf, lookAt, landAt, decals, seed, rgb, objectOf = k => m.hexes[k]?.object }) {
  const out = { patches: [], craters: [], tracks: [] }, keyOf = h => `${h.c},${h.r}`;
  const ring = (h, n) => { const all = [h]; for (let i = 0; i < n; i++) for (const x of [...all]) for (let d = 0; d < 6; d++) { const y = neighbour(x, d); if (!all.some(z => z.c === y.c && z.r === y.r)) all.push(y); } return all; };
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
    const h = { c, r }, k = keyOf(h), [x, y] = centreOf(h);
    const obj = objectOf(k);
    if (obj && lookAt(obj)?.class === 'decal') out.craters.push(...craterBowls(h, rgb(lookAt(obj).colour), seed));
    if (!decals || hash01(c, r, 1, seed) >= decals.patch_density || lookAt(groundOf(k))?.class !== 'ground' || !landAt(k)) continue;
    const rad = 0.7 + 1.1 * hash01(c, r, 2, seed), reach = Math.ceil(rad + 0.6);
    if (!ring(h, reach).every(z => landAt(keyOf(z)))) continue;   // a patch never reaches water or the map's rim
    const ids = decals.patch_looks.filter(id => id !== groundOf(k) && lookAt(id)?.colour);
    if (!ids.length) continue;
    const id = ids[Math.floor(hash01(c, r, 3, seed) * ids.length)], a = hash01(c, r, 4, seed) * 2 * Math.PI, j = 0.5 * hash01(c, r, 5, seed);
    out.patches.push({ u: x + j * Math.cos(a), v: y + j * Math.sin(a), rad, rgb: rgb(lookAt(id).colour), alpha: decals.patch_alpha });
  }
  // tyre tracks: walks over open land (no water, no structure), mostly straight, 3–6 hexes, through the edge midpoints
  const land = []; for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) if (landAt(`${c},${r}`)) land.push({ c, r });
  const count = decals ? Math.round((decals.tracks_per_100_hexes * land.length) / 100) : 0;
  const open = h => h.c >= 0 && h.r >= 0 && h.c < m.cols && h.r < m.rows && landAt(keyOf(h)) && !Object.values(m.structures ?? {}).some(s => s.hexes.includes(keyOf(h)));
  for (let t = 0; t < count; t++) {
    let h = land[Math.floor(hash01(t, 0, 21, seed) * land.length)], dir = Math.floor(hash01(t, 0, 22, seed) * 6);
    if (!open(h)) continue;
    const path = [h], steps = 3 + Math.floor(hash01(t, 0, 23, seed) * 4);
    for (let i = 0; i < steps; i++) {
      const turn = hash01(t, i, 24, seed), nd = (dir + (turn < 0.6 ? 0 : turn < 0.8 ? 1 : 5)) % 6, n = neighbour(h, nd);
      if (!open(n)) break;
      path.push(n); h = n; dir = nd;
    }
    if (path.length >= 3) out.tracks.push(trackLine(path));
  }
  return out;
}

/** A centre line through a hex path: from the first hex's centre, through each shared edge midpoint, to the last centre. */
export function trackLine(path) {
  const dirTo = (a, b) => [0, 1, 2, 3, 4, 5].find(d => { const n = neighbour(a, d); return n.c === b.c && n.r === b.r; });
  const pts = [centreOf(path[0])], bez = (p0, p1, p2, p3, t) => p0.map((_, i) => (1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * p1[i] + 3 * (1 - t) * t * t * p2[i] + t ** 3 * p3[i]);
  for (let i = 0; i + 1 < path.length; i++) {   // per hex: entry midpoint (or centre) → exit midpoint, leaving along the normals
    const h = path[i], out = dirTo(h, path[i + 1]), from = i === 0 ? centreOf(h) : midpoint(h, dirTo(h, path[i - 1]));
    const din = i === 0 ? null : dirTo(h, path[i - 1]), to = midpoint(h, out);
    const c1 = din === null ? from : [from[0] - NORMALS[din][0] * 0.5, from[1] - NORMALS[din][1] * 0.5], c2 = [to[0] - NORMALS[out][0] * 0.5, to[1] - NORMALS[out][1] * 0.5];
    for (let s = 1; s <= 8; s++) pts.push(bez(from, c1, c2, to, s / 8));
  }
  const last = path[path.length - 1], from = pts[pts.length - 1];
  for (let s = 1; s <= 4; s++) pts.push([from[0] + (centreOf(last)[0] - from[0]) * (s / 4), from[1] + (centreOf(last)[1] - from[1]) * (s / 4)]);
  return pts;
}

/**
 * Per-pixel decal paint: (u, v, [r, g, b]) → [r, g, b] with the patches and craters over the ground colour. Patches have a
 * noisy, lobed edge (their radius ±45 %) and fade from 20 % of it outward; a crater is a bowl darkened toward its colour with a
 * slightly lighter rim. Looked up through a 2-radius grid, so each pixel tests only the decals near it.
 */
export function decalPainter({ patches, craters }, seed = 1) {
  const CELL = 2, grid = new Map(), noise = valueNoise(seed + 5), cell = (i, j) => i * 65536 + j;   // a number, not a string: looked up every pixel (|j| < 32768 cells)
  const add = (item, reach) => {
    for (let i = Math.floor((item.u - reach) / CELL); i <= Math.floor((item.u + reach) / CELL); i++)
      for (let j = Math.floor((item.v - reach) / CELL); j <= Math.floor((item.v + reach) / CELL); j++) { const k = cell(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(item); }
  };
  for (const p of patches) add({ ...p, kind: 'patch' }, p.rad * 1.3);
  for (const c of craters) add({ ...c, kind: 'crater' }, c.rad * 1.25);
  return (u, v, base) => {
    const here = grid.get(cell(Math.floor(u / CELL), Math.floor(v / CELL)));
    if (!here) return base;
    let [r, g, b] = base;
    for (const it of here) {
      const d = Math.hypot(u - it.u, v - it.v);
      if (it.kind === 'patch') {
        const t = d / (it.rad * (1 + 0.3 * noise(u * 2.2, v * 2.2) + 0.15 * noise(u * 5, v * 5))), w = it.alpha * (1 - smooth(0.2, 1, t));
        if (w > 0) { r += (it.rgb[0] - r) * w; g += (it.rgb[1] - g) * w; b += (it.rgb[2] - b) * w; }
      } else {
        const t = d / it.rad;
        if (t >= 1.25) continue;
        const bowl = 0.8 * (1 - smooth(0.5, 0.8, t)), rim = 0.07 * Math.max(0, 1 - Math.abs(t - 0.95) / 0.3);
        r = (r + (it.rgb[0] * 0.85 - r) * bowl) * (1 + rim); g = (g + (it.rgb[1] * 0.85 - g) * bowl) * (1 + rim); b = (b + (it.rgb[2] * 0.85 - b) * bowl) * (1 + rim);
      }
    }
    return [r, g, b];
  };
}

/** Shades crater bowls into a painted ground image in place ({ canvas, k, u0, v0 }, ground.js imageFor): only the pixels
 *  under each bowl change, so the tracks and roads drawn over the image stay around it. */
export function shadeCraters({ canvas, k, u0, v0 }, bowls) {
  const g = canvas.getContext('2d');
  for (const b of bowls) {
    const shade = decalPainter({ patches: [], craters: [b] }), reach = b.rad * 1.25;   // one bowl a pass: overlaps darken once
    const i0 = Math.max(0, Math.floor((b.u - reach - u0) * k)), j0 = Math.max(0, Math.floor((b.v - reach - v0) * k));
    const w = Math.min(canvas.width, Math.ceil((b.u + reach - u0) * k)) - i0, h = Math.min(canvas.height, Math.ceil((b.v + reach - v0) * k)) - j0;
    if (w <= 0 || h <= 0) continue;
    const img = g.getImageData(i0, j0, w, h), px = img.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = 4 * (j * w + i), [r, gg, bb] = shade(u0 + (i0 + i + 0.5) / k, v0 + (j0 + j + 0.5) / k, [px[o], px[o + 1], px[o + 2]]);
      px[o] = r; px[o + 1] = gg; px[o + 2] = bb;
    }
    g.putImageData(img, i0, j0);
  }
}

/**
 * Draws the tyre tracks into the ground image as one faint band each, one path. Two ruts would sit under 2 px apart at the
 * image's 12 px per hex radius and bead into a zipper when zoomed in, so a track is a single trail.
 */
export function drawTracks(g, tracks, { k, u0, v0 }) {
  if (!tracks.length) return;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, 0.14 * k); g.strokeStyle = 'rgba(58,48,38,0.17)';
  g.beginPath();
  for (const line of tracks) line.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo']((u - u0) * k, (v - v0) * k));
  g.stroke(); g.restore();
}
