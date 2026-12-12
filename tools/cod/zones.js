// Turns an imported fitted capture (tools/cod/fit.py → tools/import-figure.js) into a figure the outfits can dress
// (docs/infantry-art-plan.md §3 steps 3-4): the committed figure's garment layout, so every outfit in data/art/outfits.json
// works on it unchanged.
//   uniform: 24 zones, kind × band as garments.uniform.zones (kinds skin, leather strap, armband, cloth, cloth detail,
//            black; bands boot, trouser, skirt, jacket), feet included (the boot band is the jackboot or the legging);
//   boots:   the feet again, foot light, mid, dark (zones 0-2): outfits that wear it drop the uniform's feet.
//   skin:    the capture's face (flagged face: the game can put another figure's on this body; its colours scaled so their
//            skin mean is the body's texture base, so a man's skin tone tints it as it does the committed body) and the
//            reference body's hands (the capture's are curled; same skeleton, moved onto this figure's wrists).
//   Bare skin of the body (part 'bare': rolled sleeves, knees between shorts and hose tops) is the uniform's skin kind.
//   S:       each cloth vertex's texture brightness against its zone's mean: the capture's folds, seams and wear, in our colours.
// node tools/cod/zones.js <imported.json> --rules tools/cod/bases/<base>.json --hands <reference figure.json> --out <figure.json>
// The output is a non-free derivative: write it to data/art/local/ (git-ignored) or scratch, never anywhere committed.
// Rules (heights in m of the imported figure): boot_top, jacket_hem, legging_top? (boot band of the uniform up to
// here, e.g. canvas leggings over trousers), belt [z0, z1] (on torso bones), armband { bone, from, to } (fraction along
// the bone), islands [{ at: [x, y, z], r, as: 'drop' | 'belt' | 'strap' | 'detail' | 'cloth' }] (small separate pieces:
// holsters, scabbards, canteens; run once without to list them; unlisted ones at belt height are belt), webbing (the
// capture models its own belt and pouches). tools/cod/build-local.js runs it for every variant of tools/cod/bases.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureGirth } from '../lib/girth.js';

const KIND = { skin: 0, strap: 1, armband: 2, cloth: 3, detail: 4, belt: 5 }, BAND = { boot: 0, trouser: 1, skirt: 2, jacket: 3 };
const HANDS = /^(hand_|thumb_|index_|middle_|ring_|pinky_)/, TORSO = /^(pelvis|spine_)/, FEET = /^(foot_|ball_)/;
const lum = (C, q) => 0.2126 * C[q * 3] + 0.7152 * C[q * 3 + 1] + 0.0722 * C[q * 3 + 2];
const r3 = x => Math.round(x * 1e3) / 1e3;

/** The bone a vertex hangs on most, and the summed weight of bones matching re. */
const mainBone = (fig, m, q) => { let k = 0, w = -1; for (let t = 0; t < 4; t++) if (m.W[q * 4 + t] > w) { w = m.W[q * 4 + t]; k = m.J[q * 4 + t]; } return fig.bones[k].name; };
const weightOn = (fig, m, q, re) => { let w = 0; for (let t = 0; t < 4; t++) if (re.test(fig.bones[m.J[q * 4 + t]].name)) w += m.W[q * 4 + t]; return w; };

/** A new mesh of the triangles of m that keep(t) says, vertices re-indexed; extra per-vertex arrays (Z, S) carried. */
function subMesh(m, keep, part) {
  const map = new Map(), out = { part, material: m.material, P: [], N: [], C: [], J: [], W: [], I: [] }, extra = ['Z', 'S'].filter(k => m[k]);
  for (const k of extra) out[k] = [];
  for (let t = 0; t < m.I.length; t += 3) {
    if (!keep(t)) continue;
    for (let e = 0; e < 3; e++) {
      const q = m.I[t + e];
      if (!map.has(q)) {
        map.set(q, out.P.length / 3);
        for (const [k, n] of [['P', 3], ['N', 3], ['C', 3], ['J', 4], ['W', 4]]) out[k].push(...m[k].slice(q * n, q * n + n));
        for (const k of extra) out[k].push(m[k][q]);
      }
      out.I.push(map.get(q));
    }
  }
  return out;
}

/** Connected pieces of m (vertices welded by position): [{ tris: [t], at: centroid }]. */
function islands(m) {
  const id = new Map(), par = [], root = a => (par[a] === a ? a : (par[a] = root(par[a])));
  const node = q => { const k = [0, 1, 2].map(e => Math.round(m.P[q * 3 + e] * 1e4)).join(); if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } return id.get(k); };
  for (let t = 0; t < m.I.length; t += 3) { const [a, b, c] = [0, 1, 2].map(e => node(m.I[t + e])); par[root(b)] = root(a); par[root(c)] = root(a); }
  const by = new Map();
  for (let t = 0; t < m.I.length; t += 3) {
    const r = root(node(m.I[t])), s = by.get(r) ?? { tris: [], sum: [0, 0, 0], n: 0 };
    s.tris.push(t); for (let e = 0; e < 3; e++) { const q = m.I[t + e]; for (let c = 0; c < 3; c++) s.sum[c] += m.P[q * 3 + c]; s.n++; }
    by.set(r, s);
  }
  return [...by.values()].map(s => ({ tris: s.tris, at: s.sum.map(v => v / s.n) })).sort((a, b) => b.tris.length - a.tris.length);
}

export function zoneCapture(fig, rules, ref, look) {
  const head = fig.meshes.filter(m => m.part === 'head'), cloth = fig.meshes.filter(m => m.part !== 'head');
  if (!head.length || !cloth.length) throw new Error('expected head and cloth meshes (import with --part fit_head=head)');
  // one cloth mesh: the capture's textures are separate materials, but zones span them
  const all = { part: 'cloth', material: cloth.map(m => m.material).join('+'), P: [], N: [], C: [], J: [], W: [], I: [] }, bare = new Set(), bareAll = new Set();
  for (const m of cloth) {
    const o = all.P.length / 3; for (const k of ['P', 'N', 'C', 'J', 'W']) all[k].push(...m[k]); all.I.push(...m.I.map(i => i + o));
    if (m.part === 'bare') for (let q = 0; q < m.P.length / 3; q++) { const [r, g, b] = m.C.slice(q * 3, q * 3 + 3); bareAll.add(o + q); if (r > g && g > b && r > 90) bare.add(o + q); }
  }

  // pieces: listed, and some dropped or given a kind
  const tag = new Map(), pieces = islands(all).slice(1);   // the first is the body itself
  for (const p of pieces) {
    const rule = (rules.islands ?? []).find(r => Math.hypot(...p.at.map((v, e) => v - r.at[e])) < r.r);
    const as = rule?.as ?? (rules.belt && p.at[2] >= rules.belt[0] - 0.08 && p.at[2] <= rules.belt[1] + 0.08 ? 'belt' : undefined);
    if (rules.verbose) console.log(`  piece ${p.tris.length} tris at [${p.at.map(r3)}]${as ? ` → ${as}` : ''}`);
    if (as) for (const t of p.tris) tag.set(t, as);
  }

  // zones per vertex (a triangle across zones keeps each vertex's own: the renderer blends them)
  const n = all.P.length / 3;
  const bone = q => mainBone(fig, all, q), z = q => all.P[q * 3 + 2];
  const arm = rules.armband && (() => { const b = fig.bones.find(x => x.name === rules.armband.bone), c = fig.bones.find(x => x.parent === fig.bones.indexOf(b));
    return { a: b.head, d: c.head.map((v, e) => v - b.head[e]) }; })();
  const along = q => { const v = [0, 1, 2].map(e => all.P[q * 3 + e] - arm.a[e]); return (v[0] * arm.d[0] + v[1] * arm.d[1] + v[2] * arm.d[2]) / (arm.d[0] ** 2 + arm.d[1] ** 2 + arm.d[2] ** 2); };
  // bare skin: skin-coloured texels on arms, neck, or legs near the bone (a knee); the rest of a bare piece (a strap hanging off
  // the hip on the same texture) is dropped: our kit draws straps
  const ARMS = /^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|neck|Head)/, LEGS = /^(thigh|calf)/;
  const offBone = (q, name) => { const i = fig.bones.findIndex(b => b.name === name), a = fig.bones[i].head, c = fig.bones.find(b => b.parent === i)?.head ?? a;
    const d = c.map((v, e) => v - a[e]), p = [0, 1, 2].map(e => all.P[q * 3 + e] - a[e]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
    const t = Math.max(0, Math.min(1, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / L)); return Math.hypot(...p.map((v, e) => v - t * d[e])); };
  const bareSkin = q => bare.has(q) && (ARMS.test(bone(q)) || (LEGS.test(bone(q)) && offBone(q, bone(q)) < 0.1));
  const vtag = new Map(); for (const [t, as] of tag) for (let e = 0; e < 3; e++) vtag.set(all.I[t + e], as);
  const third = sel => { const v = sel.map(q => lum(all.C, q)).sort((a, b) => a - b); const c = [v[Math.floor(v.length / 3)], v[Math.floor((2 * v.length) / 3)]]; return q => (lum(all.C, q) >= c[1] ? 0 : lum(all.C, q) >= c[0] ? 1 : 2); };
  const footV = q => weightOn(fig, all, q, FEET) > 0.5, legQ = [...Array(n).keys()].filter(q => z(q) < rules.boot_top), legThird = third(legQ), footThird = third(legQ.filter(footV));
  // the uniform has it all: below boot_top its boot band (lightest, middle, darkest third as cloth, detail, black), which is
  // the jackboot or the legging; an outfit that wears the boots garment drops the uniform's feet (outfit drop: foot, ball)
  const uZ = new Array(n), bZ = new Array(n);
  for (let q = 0; q < n; q++) {
    const band = z(q) >= rules.jacket_hem ? BAND.jacket : z(q) < rules.boot_top || (rules.legging_top && z(q) < rules.legging_top) ? BAND.boot : BAND.trouser;
    let kind = KIND[vtag.get(q)] ?? KIND.cloth;
    if (!vtag.has(q) && z(q) < rules.boot_top) kind = [KIND.cloth, KIND.detail, KIND.belt][legThird(q)];
    if (!vtag.has(q) && rules.belt && z(q) >= rules.belt[0] && z(q) <= rules.belt[1] && TORSO.test(bone(q))) kind = KIND.belt;
    if (arm && bone(q) === rules.armband.bone) { const f = along(q); if (f >= rules.armband.from && f <= rules.armband.to) kind = KIND.armband; }
    if (bareSkin(q)) kind = KIND.skin;
    uZ[q] = (vtag.get(q) === 'belt' ? BAND.jacket : band) * 6 + kind;
    bZ[q] = footV(q) ? footThird(q) : 3;   // boots garment: the foot's light, mid, dark (its shaft zones stay unused: the uniform's boot band is the shaft)
  }
  // fold shade: brightness against its zone's mean
  const shadeOf = Z => { const mean = new Map(); for (let q = 0; q < n; q++) { const m = mean.get(Z[q]) ?? [0, 0]; m[0] += lum(all.C, q); m[1]++; mean.set(Z[q], m); }
    return Z.map((zz, q) => { const m = mean.get(zz); return r3(Math.min(1.25, Math.max(0.55, (lum(all.C, q) + 4) / (m[0] / m[1] + 4)))); }); };

  const handTri = (m, t) => [0, 1, 2].every(e => weightOn(fig, m, m.I[t + e], HANDS) > 0.5);
  const strap = t => [0, 1, 2].every(e => bareAll.has(all.I[t + e]) && !bareSkin(all.I[t + e]));
  // a sleeve past the wrist joint would cover the reference hands like a mitten: the cuff ends at the wrist
  const wrists = ['l', 'r'].flatMap(sd => { const lo = fig.bones.find(b => b.name === 'lowerarm_' + sd), hd = fig.bones.find(b => b.name === 'hand_' + sd);
    if (!lo || !hd) return []; const a = lo.head, d = hd.head.map((v, e) => v - a[e]); return [{ a, d, L: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 }]; });
  const pastWrist = q => wrists.some(({ a, d, L }) => { const p = [0, 1, 2].map(e => all.P[q * 3 + e] - a[e]), t = (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / L; return t > 1 && Math.hypot(...p.map((v, e) => v - t * d[e])) < 0.08; });
  const cuff = t => [0, 1, 2].some(e => pastWrist(all.I[t + e]));
  const keep = t => tag.get(t) !== 'drop' && !handTri(all, t) && !strap(t) && !cuff(t);
  all.Z = uZ; all.S = shadeOf(uZ); const uniform = subMesh(all, keep, 'uniform');
  all.Z = bZ; all.S = shadeOf(bZ); const boots = subMesh(all, t => keep(t) && [0, 1, 2].every(e => footV(all.I[t + e])), 'boots');
  const zonesOf = (m, k) => Array.from({ length: k }, (_, zz) => { const s = [0, 0, 0]; let c = 0; m.Z.forEach((v, q) => { if (v === zz) { for (let e = 0; e < 3; e++) s[e] += m.C[q * 3 + e]; c++; } }); return c ? s.map(v => Math.round(v / c)) : [128, 128, 128]; });
  uniform.zones = zonesOf(uniform, 24); boots.zones = zonesOf(boots, 6);

  // skin: the face, its skin colours brought to the body texture's base; the reference body's hands on this figure's wrists
  const face = head.map(m => ({ ...m, part: 'skin', face: true })), skinLike = [];
  for (const m of face) for (let q = 0; q < m.P.length / 3; q++) { const [r, g, b] = m.C.slice(q * 3, q * 3 + 3); if (r > g && g > b && r > 90) skinLike.push([r, g, b]); }
  const avg = [0, 1, 2].map(c => skinLike.map(v => v[c]).sort((a, b) => a - b)[skinLike.length >> 1]), base = look.parts.skin.base;   // the median: highlights and stubble do not pull it
  if (skinLike.length > 20) for (const m of face) m.C = m.C.map((v, i) => Math.min(255, Math.round((v * base[i % 3]) / avg[i % 3])));   // else: no skin read, left as it is
  // the renderer scales skin channels by tone / base (blue about twice), so a texel off the base hue comes out with its cast
  // grown: grey stubble pale blue, blond hair yellow, a red decal redder. Each texel takes most of its hue from the base (blue
  // irises keep theirs), and its brightness against the base is squeezed toward it, into 0.5–1.3: the capture's baked
  // highlights (up to 1.8 times) clip to white under the key light.
  const lumOf = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], lb = lumOf(base), PULL = 0.65;
  for (const m of face) for (let q = 0; q < m.C.length / 3; q++) {
    const c = m.C.slice(q * 3, q * 3 + 3); if (c[2] > c[0] * 1.15) continue;
    const s = Math.max(0.05, lumOf(c) / lb), k = Math.min(1.3, Math.max(0.5, 1 + (s - 1) * 0.6)) / s;
    for (let e = 0; e < 3; e++) m.C[q * 3 + e] = Math.min(255, Math.round((c[e] * (1 - PULL) + base[e] * s * PULL) * k));
  }
  const rs = ref.meshes.find(m => m.part === 'skin');
  const hands = subMesh(rs, t => [0, 1, 2].every(e => weightOn(ref, rs, rs.I[t + e], HANDS) > 0.5), 'skin');
  const at = name => fig.bones.find(b => b.name === name).head, refAt = name => ref.bones.find(b => b.name === name).head;
  for (let q = 0; q < hands.P.length / 3; q++) {
    const s = hands.P[q * 3 + 1] > 0 ? 'l' : 'r', d = at(`hand_${s}`).map((v, e) => v - refAt(`hand_${s}`)[e]);
    for (let e = 0; e < 3; e++) hands.P[q * 3 + e] = r3(hands.P[q * 3 + e] + d[e]);
  }
  hands.material = 'reference hands';

  // the Head bone under this face's skull: a capture's head sits a few cm off our rig's (he leans), and headgear, girth and
  // nodding all go by the bone; poses are rotations, so a figure's own bone positions are fine
  const fv = face.filter(m => m.material === 'fit_head').flatMap(m => Array.from({ length: m.P.length / 3 }, (_, q) => m.P.slice(q * 3, q * 3 + 3)));
  const mid = e => (Math.min(...fv.map(v => v[e])) + Math.max(...fv.map(v => v[e]))) / 2;
  const bones = fig.bones.map(b => (b.name === 'Head' && fv.length ? { ...b, head: [r3(mid(0)), r3(mid(1)), b.head[2]] } : b));
  const out = { source: { ...fig.source, rules: rules.about ?? '' }, height: fig.height, garments: ['uniform', 'boots'], ...(rules.webbing ? { webbing: true } : {}),
    bones, meshes: [...face, hands, uniform, boots] };
  out.girth = measureGirth(out);
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = {};
  for (let i = 1; i < args.length; i += 2) opt[args[i].slice(2)] = args[i + 1];
  if (!args[0] || !opt.rules || !opt.hands || !opt.out) { console.error('usage: node tools/cod/zones.js <imported.json> --rules <base rules.json> --hands <reference figure.json> --out <figure.json>'); process.exit(1); }
  const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const out = zoneCapture(read(args[0]), read(opt.rules), read(opt.hands), read(path.join(root, 'data/art/body.json')));
  fs.mkdirSync(path.dirname(opt.out), { recursive: true });
  fs.writeFileSync(opt.out, JSON.stringify(out));
  console.log(`${opt.out}: ${out.meshes.map(m => `${m.part} ${m.I.length / 3} t`).join(', ')}, webbing ${!!out.webbing}`);
}
