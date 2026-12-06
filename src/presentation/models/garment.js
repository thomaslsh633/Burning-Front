// A dressed soldier (D7-2d, docs/character-plan.md §2, §10.1): the figure's body plus the garments an outfit wears.
// Garments are CC0 outfit meshes rigged to the same skeleton (tools/import-figure.js --zones); each colour zone of a
// garment (cloth, leather, metal …) takes the outfit's colour times the vertex's own shade, so the painted folds stay.
// Body skin a worn garment covers is dropped, so it never pokes through.
import { Mesh } from './bake.js';
import { poseBones, skinMesh, partColour } from './skin.js';
import { headgearShell } from './headgear.js';
import { addGear } from './gear.js';

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** CIE L* of an sRGB hex colour. */
const lightness = h => { const [r, g, b] = hex(h).map(c => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; }), Y = 0.2126 * r + 0.7152 * g + 0.0722 * b; return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; };
/** The mark's tone that stands further in lightness from the colour under it (light tones on dark kit, deep on light). */
export const toneOn = (mark, under) => (Math.abs(lightness(mark.light) - lightness(under)) >= Math.abs(lightness(mark.deep) - lightness(under)) ? mark.light : mark.deep);
const rot = (R, v) => [0, 1, 2].map(r => R[r * 3] * v[0] + R[r * 3 + 1] * v[1] + R[r * 3 + 2] * v[2]);

/**
 * The figure dressed in outfit `id` of `wardrobe` (data/art/outfits.json: garments { zones, drop }, outfits { wear:
 * { <garment>: [zone colour hex, …] }, drop?: { <garment>: [bone prefix, …] }, headgear?: { shape, colour } }, headgear:
 * { <shape>: headgearShell's shape + { bone, at, pitch, spec, noise } }); look = data/art/body.json; man = manFor(…) or omitted; pose as in poseBones.
 * kit: gear ids of wardrobe.gear to carry (gear.js); cap: a headgear shape worn instead of the outfit's helmet, in the outfit's
 * paint.cap (soldierFor in infantry.js gives both); mark: the squad type's mark { light, deep, on: 'helmet' | 'band' }
 * (data/art/infantry.json marks and mark_palette): the whole helmet or cap, or the shape's `band` segments of it, and
 * every armband zone of the garments, each in the tone that contrasts more with what it covers (toneOn). → Mesh
 */
export function dressedMesh(fig, look, wardrobe, id, { pose, man, kit = [], cap, mark } = {}) {
  const outfit = wardrobe.outfits[id];
  if (!outfit) throw new Error(`no outfit ${id}`);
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
    const zc = garment ? outfit.wear[m.part].map((c, z) => hex(mark && /armband/.test(wardrobe.garments[m.part]?.zones?.[z]) ? toneOn(mark, c) : c)) : null;
    const col = garment ? i => zc[Math.min(m.Z[i], zc.length - 1)].map(c => Math.min(255, c * m.S[i])) : partColour(fig, look, m, man);
    const drop = garment ? dropped(fig, m, [...(wardrobe.garments[m.part]?.drop ?? []), ...(outfit.drop?.[m.part] ?? [])]) : null;
    const hidden = m.K ? skinHidden(m, worn, covers, keeps) : drop ? i => drop[i] : () => false;
    for (let t = 0; t < m.I.length; t += 3) {
      const [a, b, c] = [m.I[t], m.I[t + 1], m.I[t + 2]];
      if (hidden(a) && hidden(b) && hidden(c)) continue;
      M.tri(v(a), v(b), v(c), nv(a), nv(b), nv(c), mat, col(a), col(b), col(c));
    }
  }
  const hat = cap ? { shape: cap, colour: outfit.paint?.cap ?? outfit.headgear?.colour } : outfit.headgear;
  if (hat) addHeadgear(M, fig, wardrobe, hat, G, k, mark);
  for (const g of kit) addGear(M, fig, wardrobe, outfit, g, G, k);
  return M;
}

/**
 * The outfit's helmet or cap: its shell tilted by `pitch` about the crown, at `at` from its bone's head (bind space),
 * turned and moved with that bone; a mark paints it whole, or only its outer segments band[0] ≤ s < band[1].
 */
function addHeadgear(M, fig, wardrobe, { shape, colour }, G, k, mark) {
  const hg = wardrobe.headgear?.[shape];
  if (!hg) throw new Error(`no headgear ${shape}`);
  const b = fig.bones.findIndex(x => x.name === (hg.bone ?? 'Head')), { R, h } = G[b], sh = headgearShell(hg), c = hex(colour), mc = mark && hex(toneOn(mark, colour));
  const band = mark?.on === 'band' ? hg.band ?? [0, 0] : [0, Infinity], marked = t => mark && sh.seg[t / 3] >= band[0] && sh.seg[t / 3] < band[1];
  const mat = M.mat([128, 128, 128], { spec: hg.spec ?? 0.3, noise: hg.noise ?? 0.1, dirt: 0 });
  const t = -(hg.pitch ?? 0), T = [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)];   // pitch > 0: visor up, back down
  const v = i => rot(R, rot(T, sh.P.slice(i * 3, i * 3 + 3)).map((x, e) => x + hg.at[e])).map((d, e) => (h[e] + d) * k);
  const nv = i => rot(R, rot(T, sh.N.slice(i * 3, i * 3 + 3)));
  for (let t = 0; t < sh.I.length; t += 3) {
    const [a, bb, cc] = [sh.I[t], sh.I[t + 1], sh.I[t + 2]], base = marked(t) ? mc : c, col = i => base.map(x => x * sh.shade[i]);
    M.tri(v(a), v(bb), v(cc), nv(a), nv(bb), nv(cc), mat, col(a), col(bb), col(cc));
  }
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
