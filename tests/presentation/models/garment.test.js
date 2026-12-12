import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dressedMesh, figureMesh, toneOn, headFit, headgearShell, Mesh, renderMesh, viewFor, lightFor, lathe, euler, wornFigure } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/art/${f}`, import.meta.url)));
const look = read('body.json'), fig = read(`figure/${look.figure}.json`), patterns = read('patterns.json').patterns, wardrobe = { ...read('outfits.json'), patterns };
const zoneCount = g => Math.max(...fig.meshes.filter(m => m.part === g).flatMap(m => m.Z)) + 1;

test('outfits: every garment is in the figure with one named zone per imported zone; every outfit gives each worn garment a colour per zone', () => {
  assert.deepEqual(Object.keys(wardrobe.garments).sort(), [...fig.garments].sort());
  for (const [g, def] of Object.entries(wardrobe.garments)) assert.equal(def.zones.length, zoneCount(g), g);
  for (const [id, o] of Object.entries(wardrobe.outfits))
    for (const [g, cols] of Object.entries(o.wear)) {
      assert.ok(wardrobe.garments[g], `${id}: ${g}`);
      assert.equal(cols.length, zoneCount(g), `${id}: ${g} colours`);
    }
});

test('dressed: covered skin is gone, the head and hands stay, the fitted uniform leaves out its own head and hands, unknown outfits fail', () => {
  const flat = { ...look, build: {} }, bare = figureMesh(fig, flat), M = dressedMesh(fig, flat, wardrobe, 'us_m41');   // no build: drawn = imported positions
  const sk = fig.meshes.find(m => m.part === 'skin'), skinMat = fig.meshes.indexOf(sk), skinTris = mesh => mesh.M.filter(i => i === skinMat).length;
  assert.ok(skinTris(M) < skinTris(bare) * 0.6, `skin ${skinTris(M)} of ${skinTris(bare)}`);
  const at = (P, i) => [0, 1, 2].map(c => Math.round(P[i + c] * 1e4)).join(), drawn = new Set();
  for (let t = 0; t < M.M.length; t++) if (M.M[t] === skinMat) for (let e = 0; e < 3; e++) drawn.add(at(M.P, t * 9 + e * 3));
  const main = q => { let b = 0; for (let t = 1; t < 4; t++) if (sk.W[q * 4 + t] > sk.W[q * 4 + b]) b = t; return fig.bones[sk.J[q * 4 + b]].name; };
  let total = 0, kept = 0;
  for (let q = 0; q < sk.P.length / 3; q++) if (/^(hand|Head|thumb|index|middle|ring|pinky)/.test(main(q))) { total++; if (drawn.has(at(sk.P, q * 3))) kept++; }
  assert.ok(total > 300 && kept > total * 0.99, `head and hands kept ${kept} of ${total}`);
  const uniform = fig.meshes.find(m => m.part === 'uniform'), own = fig.bones.map(b => /^(Head|hand|thumb|index|middle|ring|pinky)/.test(b.name));
  let onOwn = 0; for (let q = 0; q < uniform.P.length / 3; q++) { let w = 0; for (let t = 0; t < 4; t++) if (own[uniform.J[q * 4 + t]]) w += uniform.W[q * 4 + t]; if (w > 0.5) onOwn++; }
  const uniformMat = fig.meshes.filter(m => !m.zones || wardrobe.outfits.us_m41.wear[m.part]).indexOf(uniform);
  assert.ok(onOwn > 100 && M.M.filter(i => i === uniformMat).length < uniform.I.length / 3, 'the CC0 soldier carries a head and hands, which the outfit drops');
  assert.throws(() => dressedMesh(fig, look, wardrobe, 'no_such_outfit'), /no outfit/);
});

test('dressed: each garment vertex takes its zone colour from the outfit times its own shade, its strays from flat scaled by the cloth\'s fold', () => {
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), g = wardrobe.garments.uniform;
  const fold = z => wardrobe.materials[g.materials[Object.keys(g.materials).sort((a, b) => b.length - a.length).find(k => g.zones[z].startsWith(k))]].fold;
  for (const id of ['us_m41', 'wh_m40']) {
    const tunic = fig.meshes.find(m => m.part === 'uniform'), M = dressedMesh({ ...fig, meshes: [tunic] }, look, wardrobe, id);   // the tunic alone: its first kept triangle is the mesh's first
    const zc = wardrobe.outfits[id].wear.uniform.map(c => hex(c.split('/')[0])), t0 = 0;
    // the first source triangle the outfit keeps (not all three vertices mostly on a dropped bone)
    const pre = [...wardrobe.garments.uniform.drop, ...(wardrobe.outfits[id].drop?.uniform ?? [])], hit = fig.bones.map(b => pre.some(p => b.name.startsWith(p)));
    const gone = v => [0, 1, 2, 3].reduce((w, t) => w + (hit[tunic.J[v * 4 + t]] ? tunic.W[v * 4 + t] : 0), 0) > 0.5;
    let f = 0; while ([0, 1, 2].every(e => gone(tunic.I[f + e]))) f += 3;
    const q = tunic.I[f];
    const want = zc[tunic.Z[q]].map(c => Math.min(255, c * (1 + (tunic.S[q] - 1) * fold(tunic.Z[q]))));
    assert.ok(want.every((c, i) => Math.abs(M.C[t0 * 9 + i] - c) < 1e-9), `${id}: ${M.C.slice(t0 * 9, t0 * 9 + 3)} vs ${want}`);
  }
});

test('fitted uniform: every vertex took four weights summing to 1 from the body', () => {
  const u = fig.meshes.find(m => m.part === 'uniform');
  for (let q = 0; q < u.P.length / 3; q++) assert.ok(Math.abs(u.W[q * 4] + u.W[q * 4 + 1] + u.W[q * 4 + 2] + u.W[q * 4 + 3] - 1) < 1e-6, `vertex ${q}`);
});

test('uniform sleeves (import --fit): each cuff reaches the wrist joint, is centred on the wrist (< 1.5 cm) and follows the forearm, so the hand comes out of it', () => {
  const u = fig.meshes.find(m => m.part === 'uniform'), sk = fig.meshes.find(m => m.part === 'skin');
  const centre = (m, ok) => { const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
    for (let q = 0; q < m.P.length / 3; q++) if (ok(q)) [m.P[q * 3], m.P[q * 3 + 2]].forEach((v, c) => { lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); });
    return [0, 1].map(c => (lo[c] + hi[c]) / 2); };
  for (const s of ['l', 'r']) {
    const yw = fig.bones.find(b => b.name === `hand_${s}`).head[1], side = Math.sign(yw), fore = fig.bones.findIndex(b => b.name === `lowerarm_${s}`);
    const y = (m, q) => (m.P[q * 3 + 1] - yw) * side, cuff = q => y(u, q) > -0.03 && y(u, q) <= 0.006;
    const main = q => { let b = 0; for (let t = 1; t < 4; t++) if (u.W[q * 4 + t] > u.W[q * 4 + b]) b = t; return u.J[q * 4 + b]; };
    const qs = Array.from({ length: u.P.length / 3 }, (_, q) => q).filter(cuff);
    assert.ok(qs.length > 10 && qs.every(q => main(q) === fore), `${s}: the cuff hangs on the forearm`);
    assert.ok(Math.max(...qs.map(q => y(u, q))) >= 0, `${s}: the sleeve reaches the wrist`);
    const a = centre(u, cuff), b = centre(sk, q => Math.abs(y(sk, q)) < 0.01);
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.015, `${s}: cuff ${a} vs wrist ${b}`);
  }
});

test('gear: a kit adds its parts, an outfit adds its webbing, back loads sit on the uniform\'s back, an unknown item fails', () => {
  const flat = { ...look, build: {} }, bare = dressedMesh(fig, flat, wardrobe, 'us_m41'), tris = M => M.P.length / 9;
  assert.ok(tris(dressedMesh(fig, flat, wardrobe, 'us_m41', { kit: ['pack', 'satchel'] })) - tris(bare) > 500);
  assert.throws(() => dressedMesh(fig, flat, wardrobe, 'us_m41', { kit: ['nope'] }), /no gear nope/);
  const noWeb = { ...wardrobe, outfits: { ...wardrobe.outfits, us_m41: { ...wardrobe.outfits.us_m41, kit: [] } } };
  assert.ok(tris(dressedMesh(fig, flat, wardrobe, 'us_m41')) - tris(dressedMesh(fig, flat, noWeb, 'us_m41')) > 300, 'the outfit\'s own webbing is worn without a class kit');
  for (const [id, o] of Object.entries(wardrobe.outfits)) for (const g of o.kit ?? []) assert.ok(wardrobe.gear[g], `${id}: ${g}`);
  const uni = fig.meshes.filter(m => m.zones !== undefined), sp = fig.bones.find(b => b.name === 'spine_03');
  for (const id of ['pack', 'radio', 'rocket_bag']) {
    const pl = wardrobe.gear[id][0], sh = wardrobe.parts[pl.part].shapes[0];
    const half = sh.box ? sh.box[0] / 2 : Math.max(...sh.lathe.map(p => p[0])) * (sh.squash?.[0] ?? 1);
    const front = sp.head[0] + pl.at[0] + (sh.at?.[0] ?? 0) + half, z = sp.head[2] + pl.at[2];
    let back = 0;
    for (const m of uni) for (let i = 0; i < m.P.length; i += 3) if (Math.abs(m.P[i + 2] - z) < 0.03 && Math.abs(m.P[i + 1]) < 0.05) back = Math.min(back, m.P[i]);
    assert.ok(front > back - 0.02 && front < back + 0.01, `${id}: front ${front.toFixed(3)} vs back ${back.toFixed(3)}`);
  }
});

test('dressed: a mark paints the whole helmet or only its band, a cap worn instead and every armband zone; without one nothing is in it', () => {
  const magenta = M => { let n = 0; for (let i = 0; i < M.C.length; i += 3) if (M.C[i] > 20 && M.C[i + 1] === 0 && Math.abs(M.C[i] - M.C[i + 2]) < 1e-6) n++; return n; };
  const mark = on => ({ light: '#FF00FF', deep: '#200020', on });
  const plain = dressedMesh(fig, look, wardrobe, 'us_m41'), whole = magenta(dressedMesh(fig, look, wardrobe, 'us_m41', { mark: mark('helmet') }));
  const band = magenta(dressedMesh(fig, look, wardrobe, 'us_m41', { mark: mark('band') })), cap = magenta(dressedMesh(fig, look, wardrobe, 'us_m41', { mark: mark('helmet'), cap: 'cap' }));
  assert.equal(magenta(plain), 0);
  assert.ok(whole > 300 && cap > 300, `${whole} / ${cap} marked vertices`);
  assert.ok(band > 100 && band < whole - 300, `the band (${band}) is a part of the whole helmet (${whole})`);
  const armband = wardrobe.garments.uniform.zones.flatMap((z, i) => (/armband/.test(z) ? [i] : []));
  assert.ok(fig.meshes.filter(m => m.part === 'uniform').some(m => m.Z.some(z => armband.includes(z))), 'the uniform has armband zones to colour');
});

test('toneOn: the light shade on dark kit, the deep shade on light kit', () => {
  const m = { light: '#B49A44', deep: '#574408' };
  assert.equal(toneOn(m, '#545A3A'), '#B49A44', 'US M1 olive');
  assert.equal(toneOn(m, '#A8915E'), '#574408', 'DAK sand');
});

test('patterns: each tile is w × h indices into its colours, with a source, author and licence; every printed zone names one', () => {
  for (const [id, p] of Object.entries(patterns)) {
    assert.ok(p.source && p.author && p.licence, id);
    assert.equal(p.rows.length, p.h, `${id}: rows`);
    assert.ok(p.rows.every(r => r.length === p.w && [...r].every(ch => +ch < p.colours.length)), `${id}: row width and indices`);
  }
  for (const [id, o] of Object.entries(wardrobe.outfits))
    for (const c of Object.values(o.wear).flat()) if (c[0] === '@') assert.ok(patterns[c.slice(1).split('/')[0]], `${id}: ${c}`);
  assert.throws(() => dressedMesh(fig, look, { ...wardrobe, patterns: {} }, 'wh_splinter'), /no pattern splinter_31/);
});

test('dressed: a printed zone becomes textured triangles with uv, shaded #C8C8C8 × fold; a net textures the helmet outside only', () => {
  const textured = M => M.M.reduce((n, m, t) => n + (M.mats[m].tex ? 1 : 0), 0), withUV = M => M.UV.filter(Boolean).length;
  const plain = dressedMesh(fig, look, wardrobe, 'wh_m40'), camo = dressedMesh(fig, look, wardrobe, 'wh_splinter');
  assert.equal(textured(plain), 0);
  assert.ok(textured(camo) > 1000 && withUV(camo) === textured(camo), `${textured(camo)} printed triangles`);
  const t = camo.M.findIndex(m => camo.mats[m].tex), grey = camo.C.slice(t * 9, t * 9 + 3);
  assert.ok(grey[0] === grey[1] && grey[1] === grey[2] && grey[0] > 50, `printed vertex ${grey}`);
  assert.equal(camo.mats[camo.M[t]].tex.pal.length, patterns.splinter_31.colours.length);
  const net = dressedMesh(fig, look, wardrobe, 'wh_m40', { net: true }), seg = headgearShell(wardrobe.headgear[wardrobe.outfits.wh_m40.headgear.shape]).seg;
  assert.equal(textured(net), seg.filter(s => s >= 0).length, 'the outer shell is netted');
  assert.ok(seg.some(s => s < 0), 'the inside is not');
  assert.equal(net.M.length, plain.M.length, 'the net retextures the shell, it adds no triangles');
});

test('renderMesh: a textured face shows its pattern colours, repeated across the face', () => {
  const box = new Mesh(), tex = { w: 2, h: 1, sx: 0.5, sy: 1, idx: Uint8Array.from([0, 1]), pal: [[200, 0, 0], [0, 0, 200]] };
  const m = box.mat([128, 128, 128], { noise: 0, dirt: 0, shadow: false, tex });
  box.tri([0, -2, 0], [0, 2, 0], [0, 2, 2], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], m, [200, 200, 200], [200, 200, 200], [200, 200, 200], [-2, 0, 2, 0, 2, 2]);
  const view = viewFor(0, (35 * Math.PI) / 180), r = renderMesh(box, { yaw: Math.PI / 2, S: 10, ss: 1, W: 60, H: 60, px: 30, py: 45, view, L: lightFor(0) });
  let red = 0, blue = 0;
  for (let k = 0; k < r.BW * r.BH; k++) if (r.img[k * 4 + 3]) { const [R, , B] = r.img.slice(k * 4, k * 4 + 3); if (R > 2 * B) red++; else if (B > 2 * R) blue++; }
  assert.ok(red > 20 && blue > 20, `red ${red}, blue ${blue}`);
});

test('goggles: the glass keeps its own colour on every outfit; each helmet\'s strap lies just outside its shell (≤ 8 mm off)', () => {
  const glass = wardrobe.parts.goggles.shapes.find(sh => sh.colour), want = [1, 3, 5].map(i => parseInt(glass.colour.slice(i, i + 2), 16));
  for (const id of ['wh_m40', 'dak_tropical']) {
    const M = dressedMesh(fig, look, wardrobe, id, { kit: ['goggles_m40'] });
    let n = 0; for (let i = 0; i < M.C.length; i += 3) if (want.every((c, e) => Math.abs(M.C[i + e] - c) < 1e-6)) n++;
    assert.ok(n > 50, `${id}: ${n} glass vertices`);
  }
  const mul = (R, v) => [0, 1, 2].map(r => R[r * 3] * v[0] + R[r * 3 + 1] * v[1] + R[r * 3 + 2] * v[2]);
  for (const shape of ['m1', 'm40']) {
    const hg = wardrobe.headgear[shape], pl = wardrobe.gear[`goggles_${shape}`].find(p => p.part.startsWith('goggle_strap')), sh = wardrobe.parts[pl.part].shapes[0];
    const g = lathe(sh.lathe, sh.squash), t = hg.pitch ?? 0, Ti = [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)];   // the inverse of the shell's tilt
    const shell = (c, s, z) => { const e = c >= 0 ? hg.front : hg.back, p = e.map((q, i) => [q[0] * c * c + hg.side[i][0] * s * s, q[1] * c * c + hg.side[i][1] * s * s]);
      for (let i = 0; i + 1 < p.length; i++) if (z <= p[i][1] && z >= p[i + 1][1]) return p[i][0] + ((p[i + 1][0] - p[i][0]) * (z - p[i][1])) / (p[i + 1][1] - p[i][1]); return NaN; };
    for (let i = 0; i < g.P.length; i += 3) {
      const v = mul(euler(pl.rot), [g.P[i], g.P[i + 1], g.P[i + 2]]).map((x, e) => x + pl.at[e] - hg.at[e]), [x, y, z] = mul(Ti, v), r = Math.hypot(x, y), R = shell(x / r, y / r, z);
      assert.ok(r >= R - 0.001 && r <= R + 0.008, `${shape}: strap at ${r.toFixed(3)} m, shell ${R.toFixed(3)} m`);
    }
  }
});

test('dressed: a headgear scale grows the helmet about its crown by that factor', () => {
  const pink = { light: '#FF00FF', deep: '#200020', on: 'helmet' }, size = w => {   // marked points above the shoulders: the helmet, not the armband
    const M = dressedMesh(fig, look, w, 'us_m41', { mark: pink }), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < M.C.length; i += 3) if (M.C[i] > 20 && M.C[i + 1] === 0 && M.P[i + 2] > 1.5) for (let e = 0; e < 3; e++) { lo[e] = Math.min(lo[e], M.P[i + e]); hi[e] = Math.max(hi[e], M.P[i + e]); }
    return hi.map((h, e) => h - lo[e]);
  };
  const shape = wardrobe.outfits.us_m41.headgear.shape, big = { ...wardrobe, headgear: { ...wardrobe.headgear, [shape]: { ...wardrobe.headgear[shape], scale: 1.2 } } };
  const a = size(wardrobe), b = size(big);
  a.forEach((d, e) => assert.ok(Math.abs(b[e] / d - 1.2) < 1e-6, `axis ${e}: ${b[e]} / ${d}`));
});

test('headFit: headgear keeps its fit on the head it was authored on; on another it grows across with the girth, keeps its height and its crown clearance', () => {
  const ref = { z: 1.65, top: 1.75, r: Array(16).fill(0.1) }, big = { z: 1.6, top: 1.75, r: Array(16).fill(0.11) };
  assert.deepEqual(headFit(ref, ref, 1.1, [0, 0, 0.2]), [[1.1, 1.1, 1.1], [0, 0, 0.2]]);
  const [s, at] = headFit(big, ref, 1.1, [0, 0, 0.2]);
  assert.ok(Math.abs(s[0] - 1.21) < 1e-9 && Math.abs(s[1] - 1.21) < 1e-9 && s[2] === 1.1 && Math.abs(at[2] - 0.25) < 1e-9 && Math.abs(at[0]) < 1e-12 && Math.abs(at[1]) < 1e-12, `${s} ${at}`);
});

test('dressed: a colour naming /<material> wears that cloth, an unknown one throws; a figure that models its own webbing leaves out the outfit kit only', () => {
  const us = wardrobe.outfits.us_m41, knit = { ...us, wear: { ...us.wear, uniform: us.wear.uniform.map((c, z) => (z === 21 ? c + '/knit' : c)) } };
  const has = (M, n) => M.mats.some(m => m.noise === n);
  assert.ok(!has(dressedMesh(fig, look, wardrobe, 'us_m41'), wardrobe.materials.knit.noise));
  assert.ok(has(dressedMesh(fig, look, { ...wardrobe, outfits: { ...wardrobe.outfits, k: knit } }, 'k'), wardrobe.materials.knit.noise));
  const silk = { ...us, wear: { ...us.wear, uniform: us.wear.uniform.map(c => c + '/silk') } };
  assert.throws(() => dressedMesh(fig, look, { ...wardrobe, outfits: { ...wardrobe.outfits, s: silk } }, 's'), /no material silk/);
  const bare = { ...wardrobe, outfits: { ...wardrobe.outfits, bare: { ...us, kit: [] } } }, tris = M => M.M.length;
  assert.equal(tris(dressedMesh({ ...fig, webbing: true }, look, wardrobe, 'us_m41')), tris(dressedMesh(fig, look, bare, 'bare')));
  assert.ok(tris(dressedMesh({ ...fig, webbing: true }, look, wardrobe, 'us_m41', { kit: ['pack'] })) > tris(dressedMesh(fig, look, bare, 'bare')), 'the class kit stays');
});

test('wornFigure: the committed figure without a body; a body with its own face; another man\'s face and head girth on it, where its head is', () => {
  const head = id => ({ part: 'skin', face: true, id, P: [0, 0, 1.6, 0.1, 0, 1.7] }), cloth = id => ({ part: 'uniform', id });
  const bones = z => [{ name: 'pelvis', head: [0, 0, 0.9] }, { name: 'Head', head: [0.01, 0, z] }];
  const a = { bones: bones(1.6), meshes: [head('a face'), cloth('a coat')], girth: { Head: 'a head', spine_03: 'a chest' } }, b = { bones: bones(1.65), meshes: [head('b face'), cloth('b coat')], girth: { Head: 'b head' } };
  const art = { figure: fig, figures: { a, b } };
  assert.equal(wornFigure(art, {}), fig);
  assert.equal(wornFigure(art, { body: 'gone' }), fig, 'a body this copy lacks: the committed figure');
  assert.equal(wornFigure(art, { body: 'a' }), a);
  assert.equal(wornFigure(art, { body: 'a', face: 'a' }), a);
  const w = wornFigure(art, { body: 'a', face: 'b' });
  assert.deepEqual([w.bones, w.meshes.map(m => m.id), w.girth], [a.bones, ['b face', 'a coat'], { Head: 'b head', spine_03: 'a chest' }]);
  assert.deepEqual(w.meshes[0].P.map(v => +v.toFixed(6)), [0, 0, 1.55, 0.1, 0, 1.65], 'his face moved by the difference of the Head bones, onto this body');
});
