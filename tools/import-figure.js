// Imports a rigged CC0 human (glTF 2.0, Quaternius Universal Base Characters) into data/art/figure/<name>.json
// (docs/character-plan.md §6 D7-2b, §9): bind-pose positions and normals in model space (x forward, y left, z up,
// metres, feet on z = 0, scaled to --height), 4 bone weights per vertex, the bone tree with rest heads and rotations,
// and vertex colours sampled from each material's base-colour texture (the game ships no textures).
//
// node tools/import-figure.js <body.gltf> --out data/art/figure/male.json [--height 1.75]
//   [--add <part>=<extra.gltf>]… (hair and other meshes skinned to the same skeleton, matched by bone name)
//   [--tex <material>=<texture.png>]… (use this texture instead of the one the glTF names)
//   [--part <material>=<part>]… (part names: skin, eyes, hair; default skin)
import fs from 'node:fs';
import path from 'node:path';
import { decodePng } from './lib/png.js';

const args = process.argv.slice(2), opt = { add: [], tex: {}, part: {}, height: 1.75 };
for (let i = 1; i < args.length; i += 2) {
  const k = args[i].slice(2), v = args[i + 1];
  if (k === 'add') opt.add.push(v.split('='));
  else if (k === 'tex' || k === 'part') { const [a, b] = v.split('='); opt[k][a] = b; }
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
  const file = opt.tex[matName] ?? (t && path.join(g.dir, g.j.images[g.j.textures[t.index].source].uri));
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

const meshes = [];
const importFrom = (g, partOverride) => {
  const W = g === body ? W0 : worlds(g.j);
  for (const [ni, node] of g.j.nodes.entries()) {
    if (node.mesh === undefined) continue;
    const sk = g.j.skins[node.skin], ibm = g.acc(sk.inverseBindMatrices), jm = sk.joints.map((jn, k) => mul(W[jn], ibm[k]));
    const remap = sk.joints.map(jn => { const k = boneIx.get(g.j.nodes[jn].name); if (k === undefined) throw new Error(`bone ${g.j.nodes[jn].name} not in the body`); return k; });
    for (const p of g.j.meshes[node.mesh].primitives) {
      const matName = g.j.materials[p.material].name, P = g.acc(p.attributes.POSITION), N = g.acc(p.attributes.NORMAL), UV = g.acc(p.attributes.TEXCOORD_0);
      const J = g.acc(p.attributes.JOINTS_0), Wt = g.acc(p.attributes.WEIGHTS_0), T = texture(g, matName);
      const out = { part: partOverride ?? opt.part[matName] ?? 'skin', material: matName, P: [], N: [], C: [], J: [], W: [], I: g.acc(p.indices) };
      P.forEach((v, q) => {   // the skinned bind pose (joint world × inverse bind), so extra meshes land where the body is
        const s = Wt[q].reduce((a, b) => a + b, 0), pos = [0, 0, 0], nor = [0, 0, 0];
        for (let t = 0; t < 4; t++) { const w = Wt[q][t] / s; if (!w) continue; const m = jm[J[q][t]], a = xf(m, v), b = xf(m, N[q], 0); for (let c = 0; c < 3; c++) { pos[c] += w * a[c]; nor[c] += w * b[c]; } }
        out.P.push(...toOurs(pos)); out.N.push(...toOurs(nor));
        out.C.push(...(T ? sample(T, UV[q]) : [128, 128, 128]));
        const ws = [0, 1, 2, 3].map(t => Math.round((Wt[q][t] / s) * 1000)); ws[ws.indexOf(Math.max(...ws))] += 1000 - ws.reduce((a, b) => a + b, 0);
        for (let t = 0; t < 4; t++) { out.J.push(ws[t] ? remap[J[q][t]] : 0); out.W.push(ws[t] / 1000); }
      });
      meshes.push(out);
    }
  }
};
importFrom(body);
for (const [part, file] of opt.add) importFrom(loadGltf(file), part);

// scale to the height, feet on the ground, centred over the origin in plan
let lo = Infinity, hi = -Infinity, cx = 0, cy = 0, n = 0;
for (const m of meshes) for (let i = 0; i < m.P.length; i += 3) { lo = Math.min(lo, m.P[i + 2]); hi = Math.max(hi, m.P[i + 2]); if (m.part === 'skin') { cx += m.P[i]; cy += m.P[i + 1]; n++; } }
const sc = opt.height / (hi - lo), r4 = x => Math.round(x * 1e4) / 1e4, r3 = x => Math.round(x * 1e3) / 1e3;
cx /= n; cy /= n;
const place = v => [r4((v[0] - cx) * sc), r4((v[1] - cy) * sc), r4((v[2] - lo) * sc)];
for (const m of meshes) {
  for (let i = 0; i < m.P.length; i += 3) {
    m.P.splice(i, 3, ...place(m.P.slice(i, i + 3)));
    const l = Math.hypot(m.N[i], m.N[i + 1], m.N[i + 2]) || 1;
    m.N.splice(i, 3, r3(m.N[i] / l), r3(m.N[i + 1] / l), r3(m.N[i + 2] / l));
  }
}
const bones = skin0.joints.map((jn, k) => {
  const m = W0[jn], R = [0, 1, 2].map(c => toOurs(m.slice(c * 4, c * 4 + 3)));   // world rest rotation: columns are the bone's axes
  const cols = [R[2], R[0], R[1]].map(c => { const l = Math.hypot(...c); return c.map(x => r4(x / l)); });   // re-order columns with the same permutation
  let p = parentOf.get(jn); while (p !== undefined && !boneIx.has(body.j.nodes[p].name)) p = parentOf.get(p);
  return { name: boneName[k], parent: p === undefined ? -1 : boneIx.get(body.j.nodes[p].name), head: place(toOurs(xf(m, [0, 0, 0]))), rest: cols.flat() };
});

const out = { source: { kit: 'Quaternius Universal Base Characters (Standard, free)', licence: 'CC0 1.0', files: [args[0], ...opt.add.map(a => a[1])].map(f => path.basename(f)) },
  height: opt.height, bones, meshes };
fs.mkdirSync(path.dirname(opt.out), { recursive: true });
fs.writeFileSync(opt.out, JSON.stringify(out));
console.log(`${opt.out}: ${bones.length} bones, ${meshes.map(m => `${m.part}/${m.material} ${m.P.length / 3} v ${m.I.length / 3} t`).join(', ')}, ${(fs.statSync(opt.out).size / 1e6).toFixed(2)} MB`);
