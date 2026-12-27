// Ground painter (docs/terrain-asset-plan.md T1, art-direction §11): the map's ground as one world-space image, drawn by
// the renderer through its view transform, so it stays seamless at every turn and zoom. The per-pixel painter is v214's
// (legacy/js/chains/v99Paint.js), fixed for this game: painted in world space instead of for one camera, colours from the
// theatre's looks (data/art/terrain.json) instead of two built-in palettes, the surface named per look instead of per
// terrain id in code. Borders are domain-warped (≤ 0.5 radius) and softened by three jittered samples; each look's
// surface adds its grain and pattern (meadow dry patches, field furrows, sand ripples, water, ruts, vine rows, forest
// floor, snow drifts, cracked ice); water and forest banks shade by relief; a slow macro tone and per-pixel grain run over everything.
import { neighbour, fromKey } from '../../logic/hex/index.js';
import { mapOf, hexAt } from '../../logic/terrain/index.js';
import { featureNetworks, drawFeatures } from './features.js';
import { trenchLines, trenchLips } from './trenches.js';
import { decalsOf, decalPainter, drawTracks, hash01, craterBowls, shadeCraters } from './decals.js';
import { valueNoise } from './noise.js';
import { propsOf } from './props.js';
import { linePieces } from './lines.js';
import { structurePieces } from './structures.js';
import { pointPieces } from './points.js';
import { decorPieces } from './decor.js';
import { heightField } from './height.js';

const ROOT3 = Math.sqrt(3), TAU = 2 * Math.PI;
const UNIT = 20;   // v214 world units per hex radius: the ported constants below are in those units
const MAX_PX = 3e6;   // the image's pixel budget (v214: 6.8e6 for its screen-space canvas); small maps get more px per radius
/** v214's surfaces (V99TEX, V99TXA, V99REL): grain amplitude, and relief (a bank shades by the difference toward the light). */
export const SURFACES = {
  plain: { grain: 0.1 }, meadow: { grain: 0.16 }, furrows: { grain: 0.1 }, sand: { grain: 0.08 }, ruts: { grain: 0.12 },
  vine_rows: { grain: 0.1 }, forest: { grain: 0.16, relief: 0.18 }, dune: { grain: 0.07 },
  shallow_water: { grain: 0.07, relief: -1.05 }, deep_water: { grain: 0.05, relief: -1.7 },
  snow: { grain: 0.06 }, ice: { grain: 0.04, relief: -0.5 },
};
const LIGHT = [-0.92 * 2.6, -0.38 * 2.6];   // toward the light, world-fixed (v214's was fixed to its one camera)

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

const mixTo = (p, q, t) => { p[0] += (q[0] - p[0]) * t; p[1] += (q[1] - p[1]) * t; p[2] += (q[2] - p[2]) * t; };

/**
 * The ground colour field: (u, v) in hex radii → [r, g, b]. hexAt(c, r) → { rgb, surface } for a hex inside the map (hexes
 * outside take the nearest map hex's, so the ground runs on under the map's rim). tones: the theatre's dry, soil and leaf
 * colours ([r, g, b]) that meadow patches and vine rows mix toward.
 */
export function groundField({ cols, rows, hexAt, tones, seed = 1 }) {
  const n = valueNoise(seed), N = (x, y) => 0.5 + 0.5 * n(x, y), hexes = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) hexes.push(hexAt(c, r));
  const clampHex = h => hexes[Math.min(rows - 1, Math.max(0, h.r)) * cols + Math.min(cols - 1, Math.max(0, h.c))];
  // a hex whose neighbours all paint the same: every sample within a radius of its points paints the same, so skip them
  const alike = hexes.map((h, i) => [0, 1, 2, 3, 4, 5].every(d => { const o = clampHex(neighbour({ c: i % cols, r: Math.floor(i / cols) }, d)); return o.rgb.every((x, k) => x === h.rgb[k]) && o.surface === h.surface; }));
  let atIndex = 0;
  const at = (x, y) => {   // hexOfPoint inlined, clamped to the map: this runs up to five times a pixel
    const u = x / UNIT, v = y / UNIT, q = (ROOT3 / 3) * u - v / 3, rf = (2 / 3) * v, s = -q - rf;
    let rq = Math.round(q), rr = Math.round(rf); const rs = Math.round(s), dq = Math.abs(rq - q), dr = Math.abs(rr - rf), ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    const r = Math.min(rows - 1, Math.max(0, rr)), c = Math.min(cols - 1, Math.max(0, rq + (rr - (rr & 1)) / 2));
    return hexes[(atIndex = r * cols + c)];
  };
  // the slow fields on a 4-unit lattice over the map and its rim, read bilinearly (v214 kept them on a 4 px grid)
  const SLOW = [(x, y) => N(x * 0.045, y * 0.045), (x, y) => N(x * 0.045 + 37.1, y * 0.045 + 11.7), (x, y) => N(x * 0.013 + 71, y * 0.013 + 3),
    (x, y) => N(x * 0.021 + 9, y * 0.021 + 4), (x, y) => N(x * 0.0025 + 7, y * 0.0025)];
  const STEP = 4, X0 = -4 * UNIT, Y0 = -4 * UNIT, GW = Math.ceil((ROOT3 * (cols + 0.5) + 8) * UNIT / STEP) + 2, GH = Math.ceil((1.5 * rows + 8) * UNIT / STEP) + 2;
  const grid = new Float32Array(GW * GH * SLOW.length);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) SLOW.forEach((f, k) => { grid[(j * GW + i) * SLOW.length + k] = f(X0 + i * STEP, Y0 + j * STEP); });
  const slow = new Float64Array(SLOW.length);
  const readSlow = (x, y) => {
    const gx = (x - X0) / STEP, gy = (y - Y0) / STEP, i = Math.floor(gx), j = Math.floor(gy);
    if (i < 0 || j < 0 || i >= GW - 1 || j >= GH - 1) { SLOW.forEach((f, k) => { slow[k] = f(x, y); }); return; }
    const fx = gx - i, fy = gy - j, a = (j * GW + i) * SLOW.length, b = a + SLOW.length, c = a + GW * SLOW.length, d = c + SLOW.length;
    for (let k = 0; k < SLOW.length; k++) slow[k] = grid[a + k] * (1 - fx) * (1 - fy) + grid[b + k] * fx * (1 - fy) + grid[c + k] * (1 - fx) * fy + grid[d + k] * fx * fy;
  };
  const C120 = Math.cos(TAU / 3), S120 = Math.sin(TAU / 3);
  return (u, v) => {
    const x = u * UNIT, y = v * UNIT;
    readSlow(x, y);
    const n1 = slow[0], n2 = slow[1], big = slow[2], m1 = N(x * 0.17 + 5.3, y * 0.17), m2 = N(x * 0.17, y * 0.17 + 9.1);
    const wx = x + (n1 - 0.5) * 15 + (m1 - 0.5) * 5, wy = y + (n2 - 0.5) * 15 + (m2 - 0.5) * 5;
    const own = at(wx, wy), inside = alike[atIndex], sf = SURFACES[own.surface] ?? SURFACES.plain, det = N(x * 0.42, y * 0.42 + 51);
    const c = [own.rgb[0], own.rgb[1], own.rgb[2]];
    if (!inside) {   // soft edges: own 0.4 and three jittered samples 120° apart, 0.2 each
      c[0] *= 0.4; c[1] *= 0.4; c[2] *= 0.4;
      let ca = Math.cos(det * TAU) * 7, sa = Math.sin(det * TAU) * 7;
      for (let t = 0; t < 3; t++) {
        const o = at(wx + ca, wy + sa).rgb, cb = ca; c[0] += o[0] * 0.2; c[1] += o[1] * 0.2; c[2] += o[2] * 0.2;
        ca = ca * C120 - sa * S120; sa = cb * S120 + sa * C120;
      }
    }
    let k = 1 + (big - 0.5) * 0.2 + (det - 0.5) * sf.grain;
    switch (own.surface) {
      case 'meadow': { const p = slow[3]; if (p > 0.55) mixTo(c, tones.dry, Math.min(1, (p - 0.55) * 3) * 0.45); break; }   // dry, trampled patches
      case 'furrows': { const th = 0.78 + (slow[4] - 0.5) * 0.5; k *= 1 + Math.sin((x * Math.cos(th) + y * Math.sin(th)) * 1.35 + (m2 - 0.5) * 0.35) * 0.06; break; }
      case 'deep_water': k += Math.sin(x * 0.32 + n1 * 9) * 0.025 + (N(x * 0.07, y * 0.45) > 0.8 ? 0.07 : 0); break;
      case 'shallow_water': k += (det - 0.5) * 0.05 + (N(x * 0.09, y * 0.5) > 0.82 ? 0.06 : 0); break;
      case 'forest': k *= 0.9 + det * 0.14; break;
      case 'sand': k += Math.sin(x * 0.5 + y * 0.2 + n1 * 6) * 0.04; break;   // ripples
      case 'dune': k += Math.sin(x * 0.62 + y * 0.24 + n1 * 5) * 0.055 + (N(x * 0.06, y * 0.3 + 3) > 0.7 ? 0.035 : 0); break;   // sharper ripples, wind-scoured streaks
      case 'ruts': k *= 1 + Math.sin((x * 0.72 + y * 0.69) * 1.1 + (m1 - 0.5) * 5) * 0.035; if (N(x * 0.08 + 4, y * 0.08) > 0.74) k *= 0.86; break;   // + puddles
      case 'snow': { const p = slow[3]; k += Math.sin(x * 0.21 + y * 0.08 + (m1 - 0.5) * 4) * 0.022; if (p > 0.6) mixTo(c, tones.dry, Math.min(1, (p - 0.6) * 3) * 0.4); break; }   // wind drifts, trodden patches
      case 'ice': { if (Math.abs(Math.sin(x * 0.13 + (m1 - 0.5) * 7) + Math.sin(y * 0.11 + (m2 - 0.5) * 7)) < 0.04) k *= 0.93; if (N(x * 0.05, y * 0.35 + 7) > 0.68) k += 0.05; break; }   // cracks, snow dusting streaks
      case 'vine_rows': { const sn = Math.sin((x * 0.5 + y * 0.866) * 0.52 + (m2 - 0.5) * 0.6); if (sn > 0.25) { mixTo(c, tones.leaf, Math.min(1, (sn - 0.25) * 2.2) * 0.6); k *= 0.94 + det * 0.1; } else mixTo(c, tones.soil, 0.38); break; }   // rows at 330° (v214: 322°), the vineyard look's prop turn
    }
    if (!inside) k -= ((SURFACES[at(wx + LIGHT[0], wy + LIGHT[1]).surface]?.relief ?? 0) - (sf.relief ?? 0)) * 0.07;   // relief: banks shade toward the light
    k += (hash01(Math.floor(x * 4), Math.floor(y * 4), 3, seed) - 0.5) * 0.035;   // grain
    return [c[0] * k, c[1] * k, c[2] * k];
  };
}

/**
 * The ground of the shown map as one world image, made once per map and shared by every camera.
 * art: data/art/terrain.json; makeCanvas(w, h) → canvas. → {
 *   imageFor(state, data) → { canvas, k (px per hex radius), u0, v0 (world point of the image's top-left, hex radii) },
 *   lookAt(state, data, id) → look | null, propsAt(state, data, h, id) → props.js propsOf, linesOf(state, data) → lines.js
 *   linePieces and the trench lips (lipsOf), structuresOf(state, data) → structures.js structurePieces, pointsOf(state, data) → points.js pointPieces, colourOf(state, data, h) → [r, g, b] of the hex's ground (under a road or street:
 *   the commonest ground around it), surfaceOf(state, data) → height.js heightField (S4), effectAt(state, data, h) → { kind: dust | snow | mud | water,
 *   earth, dust } (what a hit or a vehicle throws up there, T7) }. The image carries the decals (decals.js, T3) and the linear features (features.js, T2).
 */
export function createGround(art, makeCanvas, { pxPerRadius } = {}) {
  let cache = null, surface = null, trenches = null;
  const theatreOf = m => m.theatre ?? art.default_theatre, seedOf = m => [...m.id].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) & 0xffff;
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
  /** What the painter puts on a hex: its ground look's colour and surface, or an object's that has a surface (a forest floor, vine rows). */
  const paintOf = (m, rules, h) => {
    const obj = m.hexes[`${h.c},${h.r}`]?.object, objLook = obj && lookOf(art, theatreOf(m), obj);
    if (objLook?.surface) return { rgb: hexRgb(objLook.colour), surface: objLook.surface };
    const id = groundIdOf(m, rules, h);
    return { rgb: rgbOf(m, id), surface: lookOf(art, theatreOf(m), id)?.surface ?? 'plain' };
  };
  return {
    lookAt: (state, data, id) => lookOf(art, theatreOf(mapOf(state, data)), id),
    /** The props standing on hex h for object id (props.js propsOf, seeded by the map). */
    propsAt(state, data, h, id) { const m = mapOf(state, data); return propsOf(h, lookOf(art, theatreOf(m), id), seedOf(m)); },
    /** The map's line pieces in its theatre's looks (lines.js linePieces), and the sandbags on the trench lips (lipsOf). */
    linesOf(state, data) { const m = mapOf(state, data); return [...linePieces(state, data, id => lookOf(art, theatreOf(m), id)), ...this.lipsOf(state, data)]; },
    /** The map's buildings in its theatre's looks (structures.js structurePieces). */
    structuresOf(state, data) { const m = mapOf(state, data); return structurePieces(state, data, id => lookOf(art, theatreOf(m), id)); },
    /** The map's capture point masts in its theatre's `points` looks (points.js pointPieces). */
    pointsOf(state, data) { const m = mapOf(state, data); return pointPieces(state, data, kind => art.theatres[theatreOf(m)].points?.[kind] ?? null); },
    /** The map's set dressing in its theatre's `decor` looks (decor.js decorPieces). */
    decorOf(state, data) { const m = mapOf(state, data); return decorPieces(state, data, kind => art.theatres[theatreOf(m)].decor?.[kind] ?? null); },
    colourOf(state, data, h) { const m = mapOf(state, data); return rgbOf(m, groundIdOf(m, data.rules.terrain, h)); },
    /** What a hit or a vehicle throws up on hex h: the theatre's effect kind for its ground now, with its earth and dust colours. */
    effectAt(state, data, h) {
      const m = mapOf(state, data), fx = art.theatres[theatreOf(m)].effects, id = m.hexes[`${h.c},${h.r}`]?.ground ?? data.rules.terrain.default_ground;
      return { kind: fx.by_ground?.[id] ?? fx.ground, earth: fx.earth, dust: fx.dust };
    },
    /** The trench lines now (trenches.js trenchLines): the map's trenches and the ones the sides dug, again when the hexes change. */
    trenchesOf(state, data) {
      const m = mapOf(state, data), ch = state.map.changes.hexes;
      if (trenches?.m !== m || trenches.ch !== ch) {
        const isTrench = k => { const t = hexAt(state, data, fromKey(k)); return t.featureKind === 'object' && t.featureId === 'trench'; };
        trenches = { m, ch, lines: trenchLines(m, isTrench, seedOf(m)) };
      }
      return trenches.lines;
    },
    /** The sandbag runs on the trench lips now (trenches.js trenchLips) as line pieces: model `trench_lip` in the look the
     *  trench look's `lip` names (S7 batch 2); none without one. */
    lipsOf(state, data) {
      const lines = this.trenchesOf(state, data);
      if (trenches.lips?.lines !== lines) {
        const m = mapOf(state, data), look = lookOf(art, theatreOf(m), 'trench'), lip = look?.lip && lookOf(art, theatreOf(m), look.lip);
        trenches.lips = { lines, pieces: lip ? trenchLips(lines, look.width).map(p => ({ ...p, id: `lip:${p.hex}`, kind: 'trench_lip', look: lip, model: 'trench_lip', broken: false })) : [] };
      }
      return trenches.lips.pieces;
    },
    /** The map's continuous ground height (height.js heightField from the hexes' elevation levels), made once per map. */
    surfaceOf(state, data) {
      const m = mapOf(state, data);
      const riseAt = (c, r) => { const id = m.hexes[`${c},${r}`]?.object, look = id && lookOf(art, theatreOf(m), id); return look?.class === 'ground' ? look.rise ?? 0 : 0; };   // a dune's mound (S8)
      if (surface?.m !== m) surface = { m, field: heightField({ cols: m.cols, rows: m.rows, levelAt: (c, r) => m.hexes[`${c},${r}`]?.elev ?? 0, riseAt }) };
      return surface.field;
    },
    imageFor(state, data) {
      const m = mapOf(state, data), changed = state.map.changes.hexes;
      if (cache?.m === m && cache.changed === changed) return cache.image;
      const lookIn = id => lookOf(art, theatreOf(m), id), seed = seedOf(m);
      const objectOf = k => (changed[k] && 'object' in changed[k] ? changed[k].object : m.hexes[k]?.object);
      const dug = Object.keys(changed).filter(k => objectOf(k) !== m.hexes[k]?.object && lookIn(objectOf(k))?.class === 'decal');   // shells' craters
      if (cache?.m === m && cache.dug.every(k => dug.includes(k))) {   // new craters only: shade their bowls into the image
        shadeCraters(cache.image, dug.filter(k => !cache.dug.includes(k)).flatMap(k => craterBowls(fromKey(k), hexRgb(lookIn(objectOf(k)).colour), seed)));
        cache = { ...cache, changed, dug };
        return cache.image;
      }   // else a new map, or a crater gone (another match on this map): paint it all
      const rules = data.rules.terrain, rgb = {};
      const hexAt = (c, r) => (rgb[`${c},${r}`] ??= paintOf(m, rules, { c, r }));
      const tones = Object.fromEntries(Object.entries(art.theatres[theatreOf(m)].tones).map(([k, v]) => [k, hexRgb(v)]));
      const field = groundField({ cols: m.cols, rows: m.rows, hexAt, tones, seed });
      const groundOf = key => m.hexes[key]?.ground ?? rules.default_ground;
      const landAt = key => { const [c, r] = key.split(',').map(Number); return c >= 0 && r >= 0 && c < m.cols && r < m.rows && rules.ground[groundOf(key)]?.cover !== 'water'; };
      const decals = decalsOf(m, { groundOf, lookAt: lookIn, landAt, decals: art.theatres[theatreOf(m)].decals, seed, rgb: hexRgb, objectOf }), paint = decalPainter(decals, seed);
      const u0 = -2, v0 = -2, wr = ROOT3 * (m.cols + 0.5) + 4, hr = 1.5 * (m.rows - 1) + 6;
      const k = pxPerRadius ?? Math.max(12, Math.min(32, Math.floor(Math.sqrt(MAX_PX / (wr * hr)))));   // v214: 30–60 px per radius
      const W = Math.ceil(wr * k), H = Math.ceil(hr * k);
      const canvas = makeCanvas(W, H), g = canvas.getContext('2d'), img = g.createImageData(W, H), px = img.data;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const u = u0 + (i + 0.5) / k, v = v0 + (j + 0.5) / k, [r, gg, b] = paint(u, v, field(u, v)), o = 4 * (j * W + i);
        px[o] = r; px[o + 1] = gg; px[o + 2] = b; px[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      drawTracks(g, decals.tracks, { k, u0, v0 });
      drawFeatures(g, featureNetworks(m, rules, lookIn), { k, u0, v0, soil: tones.soil, makeCanvas }, hexRgb);
      cache = { m, changed, dug, image: { canvas, k, u0, v0 } };
      return cache.image;
    },
  };
}
