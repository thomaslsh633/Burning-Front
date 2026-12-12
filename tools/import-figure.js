// Imports a rigged CC0 human (glTF 2.0, Quaternius Universal Base Characters) into data/art/figure/<name>.json
// (docs/character-plan.md §6 D7-2b, §9): bind-pose positions and normals in model space (x forward, y left, z up,
// metres, feet on z = 0, scaled to --height), 4 bone weights per vertex, the bone tree with rest heads and rotations,
// and vertex colours sampled from each material's base-colour texture (the game ships no textures).
//
// node tools/import-figure.js <body.gltf> --out data/art/figure/male.json [--height 1.75]
//   [--add <part>=<extra.gltf>]… (hair and other meshes skinned to the same skeleton, matched by bone name)
//   [--tex <material>=<texture.png>]… (use this texture instead of the one the glTF names)
//   [--colour <material>=r,g,b]… (a flat vertex colour for a material with no texture: the MPFB body, tools/mpfb/)
//   [--part <material>=<part>]… (part names: skin, eyes, hair; default skin)
//   [--skip <material>]… (leave out meshes of this material, e.g. the hands an outfit part carries)
//   [--zones <part>=<k>]… (a garment: its vertex colours split into k colour zones by k-means, lightest first, each
//     vertex keeping its shade against its zone, so an outfit can recolour cloth, leather and metal apart; the skin
//     vertices each garment covers are marked so the hidden body can be dropped)
//   [--split <part>=<z>[,<z>…]]… (a garment's vertices above each height z m get their own k zones after the ones
//     below: boot shaft vs foot, so the shaft can be a legging, a puttee or the boot itself; boots, trousers, jacket)
//   [--fit <part>=<static.gltf>]… (an unrigged outfit, e.g. a whole soldier made for another body, in T-pose: stretched
//     to the body's height and arm span, centred on it, sleeves centred on the arms, each vertex taking the weights
//     of the nearest body skin vertex)
//   [--centre <part>] (centre the figure in plan on this part instead of skin: a fitted CoD soldier, tools/cod/)
//   [--kit <text>] [--licence <text>] (the source written into the figure; default the Quaternius CC0 kit)
// Every figure gets its girth (tools/lib/girth.js), so gear and headgear authored on another figure can be fitted to it.
import fs from 'node:fs';
import path from 'node:path';
import { decodePng } from './lib/png.js';
import { measureGirth } from './lib/girth.js';

const args = process.argv.slice(2), opt = { add: [], fit: [], tex: {}, colour: {}, part: {}, zones: {}, split: {}, skip: [], height: 1.75, centre: 'skin', kit: 'Quaternius Universal Base Characters (Standard, free)', licence: 'CC0 1.0' };
for (let i = 1; i < args.length; i += 2) {
  const k = args[i].slice(2), v = args[i + 1];
  if (k === 'add' || k === 'fit') opt[k].push(v.split('='));
  else if (k === 'tex' || k === 'colour' || k === 'part' || k === 'zones' || k === 'split') { const [a, b] = v.split('='); opt[k][a] = b; }
  else if (k === 'skip') opt.skip.push(v);
  else opt[k] = k === 'height' ? +v : v;
}
if (!args[0] || !opt.out) { console.error('usage: node tools/import-figure.js <body.gltf> --out <file.json> [--height m] [--add part=file.gltf] [--tex material=file.png] [--part material=part]'); process.exit(1); }

function loadGltf(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8')), bin = fs.readFileSync(path.join(path.dirname(file), j.buffers[0].uri));
  const acc = i => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const [rd, sz] = { 5126: ['readFloatLE', 4], 5125: ['readUInt32LE', 4], 5123: ['readUInt16LE', 2], 5121: ['readUInt8', 1] }[a.componentType];
    const o = (v.byteOffset || 0) + (a.byteOffset || 0), st = v.byteStride || n * sz, div = a.normalized ? (sz === 1 ? 255 : 65535) : 1, out = [];
    for (let k = 0; k < a.count; k++) { const e = []; for (let c = 0; c < n; c++) e.push(bin[rd](o + k * st + c * sz) / div); out.push(n === 1 ? e[0] : e); }
    return out;
  };
  return { j, acc, dir: path.dirname(file) };
}

// 4×4 column-major matrices
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = n => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
};
const xf = (m, v, w = 1) => [0, 1, 2].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * w);
const worlds = j => { const W = []; const walk = (i, p) => { W[i] = mul(p, trs(j.nodes[i])); (j.nodes[i].children || []).forEach(c => walk(c, W[i])); }; j.scenes[j.scene || 0].nodes.forEach(r => walk(r, trs({}))); return W; };
// glTF (y up, +z forward, +x the figure's left) → ours (x forward, y left, z up): an even permutation, handedness kept
const toOurs = v => [v[2], v[0], v[1]];

const body = loadGltf(args[0]), skin0 = body.j.skins[0], W0 = worlds(body.j);
const boneName = skin0.joints.map(i => body.j.nodes[i].name), boneIx = new Map(boneName.map((n, k) => [n, k]));
const parentOf = new Map(); body.j.nodes.forEach((n, i) => (n.children || []).forEach(c => parentOf.set(c, i)));
const textures = new Map();
const texture = (g, matName) => {
  const m = g.j.materials.find(x => x.name === matName), t = m?.pbrMetallicRoughness?.baseColorTexture;
  const file = opt.tex[matName] ?? (t && path.join(g.dir, decodeURIComponent(g.j.images[g.j.textures[t.index].source].uri)));   // glTF uris are percent-encoded
  if (!file) return null;
  if (!textures.has(file)) textures.set(file, decodePng(fs.readFileSync(file)));
  return textures.get(file);
};
// box-filtered sample (≈ 0.4 % of the texture wide) so a vertex takes the colour of its neighbourhood, not one texel
const sample = (T, [u, v]) => {
  const r = Math.max(1, Math.round(T.w * 0.004)), cx = Math.floor(((u % 1) + 1) % 1 * T.w), cy = Math.floor(((v % 1) + 1) % 1 * T.h), s = [0, 0, 0];
  let n = 0;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    const i = ((Math.min(T.h - 1, Math.max(0, y)) * T.w) + Math.min(T.w - 1, Math.max(0, x))) * T.ch;
    if (T.ch === 4 && T.px[i + 3] < 128) continue;
    for (let c = 0; c < 3; c++) s[c] += T.px[i + (T.ch < 3 ? 0 : c)];
    n++;
  }
  return n ? s.map(x => Math.round(x / n)) : [128, 128, 128];
};

const flat = matName => opt.colour[matName]?.split(',').map(Number) ?? [128, 128, 128];
const meshes = [];
const importFrom = (g, partOverride, fromBody = false) => {
  const W = g === body ? W0 : worlds(g.j);
  for (const [ni, node] of g.j.nodes.entries()) {
    if (node.mesh === undefined) continue;
    if (node.skin === undefined) { importStatic(g, node, W[ni], partOverride); continue; }
    const sk = g.j.skins[node.skin], ibm = g.acc(sk.inverseBindMatrices), jm = sk.joints.map((jn, k) => mul(W[jn], ibm[k]));
    const remap = sk.joints.map(jn => { const k = boneIx.get(g.j.nodes[jn].name); if (k === undefined) throw new Error(`bone ${g.j.nodes[jn].name} not in the body`); return k; });
    for (const p of g.j.meshes[node.mesh].primitives) {
      const matName = g.j.materials[p.material].name;
      if (opt.skip.includes(matName)) continue;
      const P = g.acc(p.attributes.POSITION), N = g.acc(p.attributes.NORMAL), UV = g.acc(p.attributes.TEXCOORD_0);
      const J = g.acc(p.attributes.JOINTS_0), Wt = g.acc(p.attributes.WEIGHTS_0), T = texture(g, matName);
      const out = { part: partOverride ?? opt.part[matName] ?? 'skin', material: matName, fromBody, P: [], N: [], C: [], J: [], W: [], I: g.acc(p.indices) };
      P.forEach((v, q) => {   // the skinned bind pose (joint world × inverse bind), so extra meshes land where the body is
        const s = Wt[q].reduce((a, b) => a + b, 0), pos = [0, 0, 0], nor = [0, 0, 0];
        for (let t = 0; t < 4; t++) { const w = Wt[q][t] / s; if (!w) continue; const m = jm[J[q][t]], a = xf(m, v), b = xf(m, N[q], 0); for (let c = 0; c < 3; c++) { pos[c] += w * a[c]; nor[c] += w * b[c]; } }
        out.P.push(...toOurs(pos)); out.N.push(...toOurs(nor));
        out.C.push(...(T ? sample(T, UV[q]) : flat(matName)));
        const ws = [0, 1, 2, 3].map(t => Math.round((Wt[q][t] / s) * 1000)); ws[ws.indexOf(Math.max(...ws))] += 1000 - ws.reduce((a, b) => a + b, 0);
        for (let t = 0; t < 4; t++) { out.J.push(ws[t] ? remap[J[q][t]] : 0); out.W.push(ws[t] / 1000); }
      });
      meshes.push(out);
    }
  }
};
// an unrigged mesh: world positions now, weights from the body once it is fitted (fitToBody)
const importStatic = (g, node, m, part) => {
  for (const p of g.j.meshes[node.mesh].primitives) {
    const matName = g.j.materials[p.material].name, UV = g.acc(p.attributes.TEXCOORD_0), T = texture(g, matName);
    const out = { part, material: matName, fit: true, P: [], N: [], C: [], J: [], W: [], I: g.acc(p.indices) };
    g.acc(p.attributes.POSITION).forEach(v => out.P.push(...toOurs(xf(m, v))));
    g.acc(p.attributes.NORMAL).forEach(v => out.N.push(...toOurs(xf(m, v, 0))));
    UV.forEach(uv => out.C.push(...(T ? sample(T, uv) : flat(matName))));
    meshes.push(out);
  }
};
const box = (ms, c) => { let lo = Infinity, hi = -Infinity; for (const m of ms) for (let i = c; i < m.P.length; i += 3) { lo = Math.min(lo, m.P[i]); hi = Math.max(hi, m.P[i]); } return [lo, hi]; };
// The bind pose is a T-pose (arms along ±y). A scaled garment's sleeves need not sit on the body's arms (the CC0 uniform's
// wrists were 4-5 cm off the forearm, so the hand came out of the cuff's side). Every 4 cm along the arm, the sleeve's
// box centre (x, z) in a 6 cm window is moved onto the bone line shoulder → elbow → wrist, eased in over 8 cm from the
// shoulder joint. Only cloth within 12 cm of the bone line moves, so the jacket's sides below the armpit stay put.
const armChain = s => ['upperarm_', 'lowerarm_', 'hand_'].map(n => n + s).every(n => boneIx.has(n))
  ? ['upperarm_', 'lowerarm_', 'hand_'].map(n => toOurs(xf(W0[skin0.joints[boneIx.get(n + s)]], [0, 0, 0]))) : null;
function centreSleeves(ms, REACH = 0.12) {
  for (const s of ['l', 'r']) {
    const J = armChain(s); if (!J) continue;
    const side = Math.sign(J[2][1]), Y = J.map(p => p[1] * side);
    const axis = y => { const i = y < Y[1] ? 0 : 1, t = Math.min(1, Math.max(0, (y - Y[i]) / (Y[i + 1] - Y[i]))); return [0, 2].map(c => J[i][c] + (J[i + 1][c] - J[i][c]) * t); };
    const near = (y, x, z) => { const a = axis(y); return y > Y[0] && Math.abs(x - a[0]) < REACH && Math.abs(z - a[1]) < REACH; };
    const ctl = [];
    for (let yc = Y[0] + 0.04; yc <= Y[2]; yc += 0.04) {
      const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
      for (const m of ms) for (let q = 0; q < m.P.length / 3; q++) { const y = m.P[q * 3 + 1] * side, v = [m.P[q * 3], m.P[q * 3 + 2]];
        if (Math.abs(y - yc) > 0.03 || !near(y, v[0], v[1])) continue; for (const c of [0, 1]) { lo[c] = Math.min(lo[c], v[c]); hi[c] = Math.max(hi[c], v[c]); } }
      if (lo[0] < Infinity) { const a = axis(yc), f = Math.min(1, (yc - Y[0]) / 0.08); ctl.push([yc, [0, 1].map(c => (a[c] - (lo[c] + hi[c]) / 2) * f)]); }
    }
    if (!ctl.length) continue;
    const off = y => { if (y <= ctl[0][0]) return ctl[0][1].map(d => d * Math.max(0, (y - Y[0]) / (ctl[0][0] - Y[0]))); const i = ctl.findIndex(c => c[0] > y);
      if (i < 0) return ctl.at(-1)[1]; const [y0, a] = ctl[i - 1], [y1, b] = ctl[i], t = (y - y0) / (y1 - y0); return a.map((d, c) => d + (b[c] - d) * t); };
    for (const m of ms) for (let q = 0; q < m.P.length / 3; q++) {
      const y = m.P[q * 3 + 1] * side; if (!near(y, m.P[q * 3], m.P[q * 3 + 2])) continue;
      const d = off(y); m.P[q * 3] += d[0]; m.P[q * 3 + 2] += d[1];
    }
  }
}

// The CC0 sleeves stop 2-3 cm short of the wrist joint, and the forearm skin there is hidden with the rest under the
// sleeve, so one looked into an empty cuff: stretch each sleeve's forearm so the cuff reaches 5 mm past the wrist, then
// flare its last 5 cm to clear the hand base (hand skin up to 3 cm past the wrist) by 6 mm. The garment's own hand,
// further out, is left alone (outfits drop it). → v => where to look v's weights up: the cuff, now over the wrist where
// the skin is all hand's, takes the forearm's 3 cm back, so it follows the forearm and is not dropped with the hands.
function fitCuffs(skin, ms) {
  const cuffs = [];
  for (const s of ['l', 'r']) {
    const J = armChain(s); if (!J) continue;
    const side = Math.sign(J[2][1]), yw = J[2][1] * side, ye = J[1][1] * side, hand = boneIx.get('hand_' + s), Y = (m, q) => m.P[q * 3 + 1] * side;
    let end = -Infinity; for (const m of ms) for (let q = 0; q < m.P.length / 3; q++) { const y = Y(m, q); if (y > ye && y <= yw + 0.01) end = Math.max(end, y); }
    const to = yw + 0.005;
    cuffs.push([side, yw]);
    if (end > ye && end < to) for (const m of ms) for (let q = 0; q < m.P.length / 3; q++) { const y = Y(m, q); if (y >= ye && y <= end) m.P[q * 3 + 1] = (ye + ((y - ye) * (to - ye)) / (end - ye)) * side; }
    const P = [];
    for (const m of skin) for (let q = 0; q < m.P.length / 3; q++) { const y = Y(m, q);
      if (y >= yw - 0.01 && y <= yw + 0.03 && m.J.slice(q * 4, q * 4 + 4).some((j, t) => j === hand && m.W[q * 4 + t] > 0.5)) P.push([m.P[q * 3], m.P[q * 3 + 2]]); }
    if (!P.length) continue;
    const c = [0, 1].map(i => P.reduce((a, v) => a + v[i], 0) / P.length), need = Math.max(...P.map(v => Math.hypot(v[0] - c[0], v[1] - c[1]))) + 0.006;
    for (const m of ms) for (let q = 0; q < m.P.length / 3; q++) {
      const y = Y(m, q), f = Math.min(1, (y - (to - 0.05)) / 0.04); if (f <= 0 || y > to) continue;
      const d = [m.P[q * 3] - c[0], m.P[q * 3 + 2] - c[1]], r = Math.hypot(...d); if (r >= need || r < 1e-6) continue;
      const k = (r + (need - r) * f) / r; m.P[q * 3] = c[0] + d[0] * k; m.P[q * 3 + 2] = c[1] + d[1] * k;
    }
  }
  return v => { for (const [side, yw] of cuffs) { const y = v[1] * side; if (y > yw - 0.03 && y <= yw + 0.006) return [v[0], (yw - 0.03) * side, v[2]]; } return v; };
}

function fitToBody(ms) {
  if (!ms.length) return;
  const skin = meshes.filter(m => m.fromBody && m.part === 'skin'), B = [0, 1, 2].map(c => box(skin, c)), F = [0, 1, 2].map(c => box(ms, c));
  const sz = (B[2][1] - B[2][0]) / (F[2][1] - F[2][0]), sy = (B[1][1] - B[1][0]) / (F[1][1] - F[1][0]);
  const mid = (b, c) => (b[c][0] + b[c][1]) / 2, S = [sz, sy, sz], O = [mid(B, 0) - mid(F, 0) * sz, mid(B, 1) - mid(F, 1) * sy, B[2][0] - F[2][0] * sz];
  // nearest body skin vertex, through a 5 cm grid searched outward ring by ring
  const CELL = 0.05, grid = new Map(), cell = v => v.map(x => Math.floor(x / CELL)), SP = [];
  skin.forEach(m => { for (let q = 0; q < m.P.length / 3; q++) { const v = m.P.slice(q * 3, q * 3 + 3), k = cell(v).join(); SP.push([v, m, q]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(SP.length - 1); } });
  const nearest = v => {
    const c = cell(v); let best = -1, bd = Infinity;
    for (let r = 0; r < 40 && (best < 0 || (r - 1) * CELL < Math.sqrt(bd)); r++)
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) {
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== r) continue;
        for (const i of grid.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []) { const d = (SP[i][0][0] - v[0]) ** 2 + (SP[i][0][1] - v[1]) ** 2 + (SP[i][0][2] - v[2]) ** 2; if (d < bd) { bd = d; best = i; } }
      }
    return SP[best];
  };
  for (const m of ms) for (let q = 0; q < m.P.length / 3; q++) {
    m.P.splice(q * 3, 3, ...[0, 1, 2].map(c => m.P[q * 3 + c] * S[c] + O[c])); m.N.splice(q * 3, 3, m.N[q * 3] / S[0], m.N[q * 3 + 1] / S[1], m.N[q * 3 + 2] / S[2]);
  }
  centreSleeves(ms);
  const look = fitCuffs(skin, ms);
  for (const m of ms) for (let q = 0; q < m.P.length / 3; q++) {
    const [, sm, sq] = nearest(look(m.P.slice(q * 3, q * 3 + 3)));
    m.J.push(...sm.J.slice(sq * 4, sq * 4 + 4)); m.W.push(...sm.W.slice(sq * 4, sq * 4 + 4));
  }
}

importFrom(body, undefined, true);
for (const [part, file] of opt.add) importFrom(loadGltf(file), part);
for (const [part, file] of opt.fit) importFrom(loadGltf(file), part);
fitToBody(meshes.filter(m => m.fit));
meshes.forEach(m => delete m.fit);

// scale to the height, feet on the ground, centred over the origin in plan
let lo = Infinity, hi = -Infinity, cx = 0, cy = 0, n = 0;
for (const m of meshes.filter(x => x.fromBody)) for (let i = 0; i < m.P.length; i += 3) { lo = Math.min(lo, m.P[i + 2]); hi = Math.max(hi, m.P[i + 2]); if (m.part === opt.centre) { cx += m.P[i]; cy += m.P[i + 1]; n++; } }
const sc = opt.height / (hi - lo), r4 = x => Math.round(x * 1e4) / 1e4, r3 = x => Math.round(x * 1e3) / 1e3;
if (!n) throw new Error(`no part ${opt.centre} to centre on (--centre)`);
cx /= n; cy /= n;
const place = v => [r4((v[0] - cx) * sc), r4((v[1] - cy) * sc), r4((v[2] - lo) * sc)];
for (const m of meshes) {
  for (let i = 0; i < m.P.length; i += 3) {
    m.P.splice(i, 3, ...place(m.P.slice(i, i + 3)));
    const l = Math.hypot(m.N[i], m.N[i + 1], m.N[i + 2]) || 1;
    m.N.splice(i, 3, r3(m.N[i] / l), r3(m.N[i + 1] / l), r3(m.N[i + 2] / l));
  }
}
// garments: colour zones (k-means on the vertex colours, lightest zone first) and the shade of each vertex in its zone
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
for (const [part, k] of Object.entries(opt.zones)) {
  const ms = meshes.filter(m => m.part === part), cols = ms.flatMap(m => Array.from({ length: m.C.length / 3 }, (_, q) => m.C.slice(q * 3, q * 3 + 3)));
  if (!cols.length) throw new Error(`--zones: no part ${part}`);
  const sorted = [...cols].sort((a, b) => lum(a) - lum(b));
  let cen = Array.from({ length: +k }, (_, i) => sorted[Math.floor(((i + 0.5) / +k) * sorted.length)]);
  const near = c => { let b = 0, bd = Infinity; cen.forEach((e, i) => { const d = (c[0] - e[0]) ** 2 + (c[1] - e[1]) ** 2 + (c[2] - e[2]) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
  for (let it = 0; it < 20; it++) {
    const sum = cen.map(() => [0, 0, 0, 0]);
    for (const c of cols) { const s = sum[near(c)]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++; }
    cen = sum.map((s, i) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cen[i]));
  }
  const order = cen.map((c, i) => [lum(c), i]).sort((a, b) => b[0] - a[0]).map(e => e[1]), rank = order.map((_, r) => order.indexOf(r));
  const cuts = (opt.split[part] ?? '').split(',').filter(Boolean).map(Number);
  for (const m of ms) {
    m.zones = order.map(i => cen[i].map(Math.round)); m.Z = []; m.S = [];
    for (let q = 0; q < m.C.length / 3; q++) { const c = m.C.slice(q * 3, q * 3 + 3), z = near(c); m.Z.push(rank[z] + +k * cuts.filter(h => m.P[q * 3 + 2] > h).length); m.S.push(r3(Math.min(2, (lum(c) + 4) / (lum(cen[z]) + 4)))); }
  }
}
// which garments cover each skin vertex: a ray from 3 cm inside the skin out along its normal to 8 cm outside meets
// the garment (garments are made for a slimmer body, so they may sit just under the kit's heroic skin)
const garments = Object.keys(opt.zones), CELL = 0.04;
if (garments.length) {
  const grid = new Map(), key = (x, y, z) => `${x},${y},${z}`, tris = [];
  meshes.forEach(m => { const gi = garments.indexOf(m.part); if (gi < 0) return; for (let t = 0; t < m.I.length; t += 3) {
    const v = [0, 1, 2].map(e => m.P.slice(m.I[t + e] * 3, m.I[t + e] * 3 + 3)), id = tris.push([v, gi]) - 1, lo3 = [0, 1, 2].map(c => Math.floor(Math.min(...v.map(p => p[c])) / CELL)), hi3 = [0, 1, 2].map(c => Math.floor(Math.max(...v.map(p => p[c])) / CELL));
    for (let x = lo3[0]; x <= hi3[0]; x++) for (let y = lo3[1]; y <= hi3[1]; y++) for (let z = lo3[2]; z <= hi3[2]; z++) { const kk = key(x, y, z); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(id); }
  } });
  const hit = (o, d, len, [v, _gi]) => {   // Möller–Trumbore, either face
    const e1 = [0, 1, 2].map(c => v[1][c] - v[0][c]), e2 = [0, 1, 2].map(c => v[2][c] - v[0][c]), p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
    if (Math.abs(det) < 1e-12) return false;
    const tv = [0, 1, 2].map(c => o[c] - v[0][c]), u = (tv[0] * p[0] + tv[1] * p[1] + tv[2] * p[2]) / det; if (u < 0 || u > 1) return false;
    const qv = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]], w = (d[0] * qv[0] + d[1] * qv[1] + d[2] * qv[2]) / det; if (w < 0 || u + w > 1) return false;
    const t = (e2[0] * qv[0] + e2[1] * qv[1] + e2[2] * qv[2]) / det; return t >= 0 && t <= len;
  };
  for (const m of meshes.filter(x => x.fromBody && x.part === 'skin')) {
    m.K = [];
    for (let q = 0; q < m.P.length / 3; q++) {
      const n = m.N.slice(q * 3, q * 3 + 3), o = [0, 1, 2].map(c => m.P[q * 3 + c] - n[c] * 0.03), seen = new Set();
      let mask = 0;
      for (let s = 0; s <= 11; s++) { const p = [0, 1, 2].map(c => Math.floor((o[c] + n[c] * s * 0.01) / CELL)); for (const id of grid.get(key(...p)) ?? []) { if (seen.has(id)) continue; seen.add(id); if (!(mask & (1 << tris[id][1])) && hit(o, n, 0.11, tris[id])) mask |= 1 << tris[id][1]; } }
      m.K.push(mask);
    }
  }
}
meshes.forEach(m => delete m.fromBody);

const bones = skin0.joints.map((jn, k) => {
  const m = W0[jn], R = [0, 1, 2].map(c => toOurs(m.slice(c * 4, c * 4 + 3)));   // world rest rotation: columns are the bone's axes
  const cols = [R[2], R[0], R[1]].map(c => { const l = Math.hypot(...c); return c.map(x => r4(x / l)); });   // re-order columns with the same permutation
  let p = parentOf.get(jn); while (p !== undefined && !boneIx.has(body.j.nodes[p].name)) p = parentOf.get(p);
  return { name: boneName[k], parent: p === undefined ? -1 : boneIx.get(body.j.nodes[p].name), head: place(toOurs(xf(m, [0, 0, 0]))), rest: cols.flat() };
});

const out = { source: { kit: opt.kit, licence: opt.licence, files: [args[0], ...opt.add.map(a => a[1]), ...opt.fit.map(a => a[1])].map(f => path.basename(f)) },
  height: opt.height, garments, bones, meshes };
out.girth = measureGirth(out);
fs.mkdirSync(path.dirname(opt.out), { recursive: true });
fs.writeFileSync(opt.out, JSON.stringify(out));
console.log(`${opt.out}: ${bones.length} bones, ${meshes.map(m => `${m.part}/${m.material} ${m.P.length / 3} v ${m.I.length / 3} t`).join(', ')}, ${(fs.statSync(opt.out).size / 1e6).toFixed(2)} MB`);
