// A dressed soldier (D7-2d, docs/character-plan.md §2, §10.1): the figure's body plus the garments an outfit wears.
// Garments are CC0 outfit meshes rigged to the same skeleton (tools/import-figure.js --zones); each colour zone of a
// garment (cloth, leather, metal …) takes the outfit's colour times the vertex's own shade, so the painted folds stay.
// Body skin a worn garment covers is dropped, so it never pokes through.
import { Mesh } from './bake.js';
import { poseBones, skinMesh, partColour } from './skin.js';
import { headgearShell } from './headgear.js';
import { addGear, girthAt } from './gear.js';

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** CIE L*a*b* (D65) of an sRGB hex colour. */
const lab = h => {
  const [r, g, b] = hex(h).map(c => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; }), f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), fy = f(0.2126 * r + 0.7152 * g + 0.0722 * b), fz = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};
const dE = (p, q) => { const a = lab(p), b = lab(q); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
const tiles = new WeakMap();
/** A pattern of data/art/patterns.json as a material texture (bake.js Mesh.mat tex), decoded once. */
const texOf = p => {
  if (!tiles.has(p)) tiles.set(p, { w: p.w, h: p.h, sx: p.tile_m[0], sy: p.tile_m[1], idx: Uint8Array.from(p.rows.join(''), ch => +ch), pal: p.colours.map(hex) });
  return tiles.get(p);
};
/** uv in metres for triangle a, b, c of flat positions P: the coordinates across the axis its face normal is closest to. */
const planeUV = (P, a, b, c) => {
  const q = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = q(a), B = q(b), C = q(c);
  const u = B.map((x, e) => x - A[e]), w = C.map((x, e) => x - A[e]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]].map(Math.abs);
  const [i, j] = n[0] >= n[1] && n[0] >= n[2] ? [1, 2] : n[1] >= n[2] ? [0, 2] : [0, 1];
  return [A[i], A[j], B[i], B[j], C[i], C[j]];
};
/** The mark's shade that stands further (CIE ΔE) from the colour under it: the light one on dark kit, the deep one on light kit. */
export const toneOn = (mark, under) => (dE(mark.light, under) >= dE(mark.deep, under) ? mark.light : mark.deep);
const rot = (R, v) => [0, 1, 2].map(r => R[r * 3] * v[0] + R[r * 3 + 1] * v[1] + R[r * 3 + 2] * v[2]);

/**
 * The figure dressed in outfit `id` of `wardrobe` (data/art/outfits.json: garments { zones, drop }, outfits { wear:
 * { <garment>: [zone colour hex, …] }, drop?: { <garment>: [bone prefix, …] }, headgear?: { shape, colour } }, headgear:
 * { <shape>: headgearShell's shape + { bone, at, pitch, spec, noise } }, outfit.kit: gear every wearer carries (webbing)); look = data/art/body.json; man = manFor(…) or omitted; pose as in poseBones.
 * kit: gear ids of wardrobe.gear to carry (gear.js); cap: a headgear shape worn instead of the outfit's helmet, in the outfit's
 * paint.cap (soldierFor in infantry.js gives both) or in capColour (a squad's own beret or knit cap); mark: the squad type's mark { light, deep, on: 'helmet' | 'band' }
 * (data/art/infantry.json marks and mark_palette): the whole helmet or cap, or the shape's `band` segments of it, and
 * every armband zone of the garments, each in the tone that contrasts more with what it covers (toneOn). A zone colour
 * '@id' prints pattern `id` of wardrobe.patterns (data/art/patterns.json) on that zone, fixed to the cloth in bind space;
 * net: a helmet net (pattern `net`) over the headgear. A zone's cloth (wardrobe.materials: { spec, noise, dirt, fold })
 * is the garment's `materials` entry for the longest zone-name prefix, or the one a colour names after a slash
 * ('#7A7350/twill', '@denison/smock'); fold scales how far the vertex shade S strays from 1. A figure with `webbing`
 * (a base body that models its own belt and pouches, tools/cod/) skips the outfit's kit and keeps the class kit. → Mesh
 */
export function dressedMesh(fig, look, wardrobe, id, { pose, man, kit = [], cap, capColour, mark, net } = {}) {
  const outfit = wardrobe.outfits[id];
  if (!outfit) throw new Error(`no outfit ${id}`);
  const pattern = pid => { const p = wardrobe.patterns?.[pid]; if (!p) throw new Error(`outfit ${id}: no pattern ${pid}`); return p; };
  const M = new Mesh(), girth = man?.girth ?? 1, X = poseBones(fig, pose, look.build, girth), k = (man?.height ?? fig.height) / fig.height;
  const G = X.map(b => ({ ...b, A: b.B }));   // garments fit an average man already: posed and lengthened with the built skeleton, not slimmed
  let worn = 0;
  fig.garments.forEach((g, i) => { if (outfit.wear[g]) worn |= 1 << i; });
  // per garment: the bones whose skin it always hides (covers) and those it never does (drop, e.g. hands under gloves)
  const boneMask = key => fig.bones.map(b => fig.garments.reduce((m, g, i) => m | ((worn & (1 << i)) && (wardrobe.garments[g]?.[key] ?? []).some(p => b.name.startsWith(p)) ? 1 << i : 0), 0));
  const covers = boneMask('covers'), keeps = boneMask('drop');
  for (const m of fig.meshes) {
    const garment = m.zones !== undefined;
    if (garment && !outfit.wear[m.part]) continue;
    const p = look.parts[m.part] ?? look.parts.cloth ?? {}, mat = M.mat([128, 128, 128], { spec: p.spec ?? 0, noise: p.noise ?? 0.3, dirt: p.dirt ?? 0 });
    const { P, N } = skinMesh(fig, m, garment ? G : X), v = i => [P[i * 3] * k, P[i * 3 + 1] * k, P[i * 3 + 2] * k], nv = i => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
    // a zone is a colour or a pattern (its own material; vertices carry only the fold shade, 200 = as printed)
    const gdef = wardrobe.garments[m.part], kinds = Object.keys(gdef?.materials ?? {}).sort((a, b) => b.length - a.length);
    const zc = garment ? outfit.wear[m.part].map((w, z) => {
      const name = gdef?.zones?.[z] ?? '', [c, mn = gdef?.materials?.[kinds.find(k => name.startsWith(k))]] = w.split('/'), mt = mn && wardrobe.materials?.[mn];
      if (mn && !mt) throw new Error(`outfit ${id}: no material ${mn}`);
      const pat = c[0] === '@' ? c.slice(1) : null;
      return { pat, rgb: hex(pat ? pattern(pat).colours[0] : mark && /armband/.test(name) ? toneOn(mark, c) : c), mt: mt || p, key: `${mn ?? ''}|${pat ?? ''}` };
    }) : null;
    const zone = i => zc[Math.min(m.Z[i], zc.length - 1)], mats = {};
    const matOf = (zz, print) => (mats[zz.key + (print ? '' : '|plain')] ??= M.mat([128, 128, 128], { spec: zz.mt.spec ?? 0, noise: zz.mt.noise ?? 0.3, dirt: zz.mt.dirt ?? 0, ...(print ? { tex: texOf(pattern(zz.pat)) } : {}) }));
    const shade = i => 1 + (m.S[i] - 1) * (zone(i).mt.fold ?? 1);
    const col = garment ? (i, print) => (print ? [200, 200, 200] : zone(i).rgb).map(c => Math.min(255, c * shade(i))) : partColour(fig, look, m, man);
    const drop = garment ? dropped(fig, m, [...(wardrobe.garments[m.part]?.drop ?? []), ...(outfit.drop?.[m.part] ?? [])]) : null;
    const hidden = m.K ? skinHidden(m, worn, covers, keeps) : drop ? i => drop[i] : () => false;
    for (let t = 0; t < m.I.length; t += 3) {
      const [a, b, c] = [m.I[t], m.I[t + 1], m.I[t + 2]];
      if (hidden(a) && hidden(b) && hidden(c)) continue;
      const pid = garment && zone(a).pat, print = pid && zone(b).pat === pid && zone(c).pat === pid;   // a triangle across a zone edge takes the plain colour
      if (print) M.tri(v(a), v(b), v(c), nv(a), nv(b), nv(c), matOf(zone(a), true), col(a, 1), col(b, 1), col(c, 1), planeUV(m.P, a, b, c));
      else M.tri(v(a), v(b), v(c), nv(a), nv(b), nv(c), garment ? matOf(zone(a), false) : mat, col(a), col(b), col(c));
    }
  }
  const hat = cap ? { shape: cap, colour: capColour ?? outfit.paint?.cap ?? outfit.headgear?.colour } : outfit.headgear;
  if (hat) addHeadgear(M, fig, wardrobe, hat, G, k, mark, net && texOf(pattern('net')));
  for (const g of [...(fig.webbing ? [] : outfit.kit ?? []), ...kit]) addGear(M, fig, wardrobe, outfit, g, G, k);   // the outfit's own webbing, then the class kit
  return M;
}

/**
 * The outfit's helmet or cap: its shell scaled by `scale` (strategy-game reading, follows the body's head scale) and tilted
 * by `pitch` about the crown, at `at` from its bone's head (bind space); on a figure other than the one headgear is authored
 * on (wardrobe.fit_girth), its crown follows the head's top and its size the head's girth,
 * turned and moved with that bone; a mark paints it whole, or only its outer segments band[0] ≤ s < band[1]; netTex: a
 * net pattern over its outside.
 */
function addHeadgear(M, fig, wardrobe, { shape, colour }, G, k, mark, netTex) {
  const hg = wardrobe.headgear?.[shape];
  if (!hg) throw new Error(`no headgear ${shape}`);
  const b = fig.bones.findIndex(x => x.name === (hg.bone ?? 'Head')), { R, h } = G[b], sh = headgearShell(hg), c = hex(colour), mc = mark && hex(toneOn(mark, colour));
  const band = mark?.on === 'band' ? hg.band ?? [0, 0] : [0, Infinity], marked = t => mark && sh.seg[t / 3] >= band[0] && sh.seg[t / 3] < band[1];
  const mat = M.mat([128, 128, 128], { spec: hg.spec ?? 0.3, noise: hg.noise ?? 0.1, dirt: 0 }), netted = netTex && M.mat([128, 128, 128], { spec: 0.05, noise: 0.3, dirt: 0, tex: netTex });
  const t = -(hg.pitch ?? 0), T = [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)];   // pitch > 0: visor up, back down
  const [sc, at] = headFit(fig.girth?.Head, wardrobe.fit_girth?.Head, hg.scale ?? 1, hg.at);
  const Pv = [], Nv = [];   // each vertex once: a corner is shared by several triangles
  const v = i => (Pv[i] ??= rot(R, rot(T, sh.P.slice(i * 3, i * 3 + 3)).map((x, e) => x * sc[e] + at[e])).map((d, e) => (h[e] + d) * k));
  const nv = i => (Nv[i] ??= rot(R, rot(T, sh.N.slice(i * 3, i * 3 + 3))));
  for (let t = 0; t < sh.I.length; t += 3) {
    const [a, bb, cc] = [sh.I[t], sh.I[t + 1], sh.I[t + 2]], base = marked(t) ? mc : c, col = i => base.map(x => x * sh.shade[i]);
    if (netted && sh.seg[t / 3] >= 0) M.tri(v(a), v(bb), v(cc), nv(a), nv(bb), nv(cc), netted, col(a), col(bb), col(cc), planeUV(sh.P, a, bb, cc));
    else M.tri(v(a), v(bb), v(cc), nv(a), nv(bb), nv(cc), mat, col(a), col(bb), col(cc));
  }
}

/**
 * The figure a soldier figure f wears: his local body (art.figures[f.body]: services/data LOCAL_FIGURES) with the face
 * meshes of another (f.face; meshes flagged face) and that one's head girth, so the helmet fits the face's skull; the
 * committed figure when this copy has no such body.
 */
export function wornFigure(art, f) {
  const body = art.figures?.[f.body], face = art.figures?.[f.face];
  if (!body) return art.figure;
  if (!face || face === body) return body;
  const head = fig => fig.bones.find(b => b.name === 'Head')?.head ?? [0, 0, 0], [bh, fh] = [head(body), head(face)], d = [0, 1, 2].map(e => bh[e] - fh[e]);
  const moved = m => ({ ...m, P: m.P.map((v, q) => v + d[q % 3]) });   // each fit has its own Head bone: the face goes onto the body's
  return { ...body, meshes: [...face.meshes.filter(m => m.face).map(moved), ...body.meshes.filter(m => !m.face)], girth: { ...body.girth, Head: face.girth?.Head ?? body.girth?.Head } };
}

/**
 * Headgear scale [x, y, z] and offset on a head of girth g, authored on a head of girth ref (tools/lib/girth.js): same crown
 * clearance; across and front to back it grows with the mean girth, its height (crown to rim) stays, so the rim stays above the eyes.
 */
export function headFit(g, ref, scale, at) {
  if (!g || !ref || g === ref) return [[scale, scale, scale], at];
  const mean = x => x.r.reduce((a, b) => a + b, 0) / x.r.length, s = mean(g) / mean(ref);
  const c = x => [girthAt(x, 0) - girthAt(x, Math.PI), girthAt(x, Math.PI / 2) - girthAt(x, -Math.PI / 2)].map(d => d / 2);   // the skull's middle off the bone
  const cg = c(g), cr = c(ref);
  return [[scale * s, scale * s, scale], [at[0] + cg[0] - cr[0], at[1] + cg[1] - cr[1], at[2] + (g.top - g.z) - (ref.top - ref.z)]];
}

/** Vertices of garment mesh m that hang mostly (weight > 0.5) on a bone whose name starts with one of `prefixes`. */
function dropped(fig, m, prefixes) {
  if (!prefixes?.length) return null;
  const hit = fig.bones.map(b => prefixes.some(p => b.name.startsWith(p)));
  return Array.from({ length: m.P.length / 3 }, (_, q) => { let w = 0; for (let t = 0; t < 4; t++) if (hit[m.J[q * 4 + t]]) w += m.W[q * 4 + t]; return w > 0.5; });
}

/** Skin vertex i is hidden when a worn garment covers it (by ray at import, or by its main bone) and the garment does not leave that bone bare. */
function skinHidden(m, worn, covers, keeps) {
  return i => {
    let main = 0, best = -1;
    for (let t = 0; t < 4; t++) if (m.W[i * 4 + t] > best) { best = m.W[i * 4 + t]; main = m.J[i * 4 + t]; }
    return ((m.K[i] & worn) | covers[main]) & ~keeps[main] & worn;
  };
}
