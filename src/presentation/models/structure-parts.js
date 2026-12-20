// Shared parts of the structure meshes (docs/terrain-asset-plan.md T6): the footprint (hexes in the model frame), v214's
// helpers (0590: battered block, decal, sandbag rows, camouflage net, ridge tent, lattice tower, crate, drum, tyre,
// Balkenkreuz, US star, banner, extruded profile) and the palette every structure model builds from (same materials in
// the same order, so the damage stages can rebuild a mesh and keep its material indices).
import { obox, beam, cylZ, shade } from './props.js';

// ---------- footprint ----------
export const AP = 3.5, R30 = Math.cos(Math.PI / 6), NORMALS = [0, 1, 2, 3, 4, 5].map(k => [Math.cos((k * Math.PI) / 3), Math.sin((k * Math.PI) / 3)]);
/** Is (x, y) inside cell c's hex shrunk by m? (In the model frame a hex's flats face 0°, 60°, 120°: the footprint's axis is a hex axis.) */
const inHex = (x, y, c, m = 0) => NORMALS.slice(0, 3).every(([a, b]) => Math.abs((x - c[0]) * a + (y - c[1]) * b) <= AP - m);
export const inFootprint = (cells, x, y, m = 0) => cells.some(c => inHex(x, y, c, m));
/** The footprint's rows of hexes along x: [{ y, x0, x1 (end centres), n }], front (−y) first. */
export function rowsOf(cells) {
  const rows = new Map();
  for (const [x, y] of cells) { const k = Math.round(y * 10); const r = rows.get(k) ?? { y, x0: x, x1: x, n: 0 }; r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.n++; rows.set(k, r); }
  return [...rows.values()].sort((a, b) => a.y - b.y);
}
/** The footprint's outer hex edges inset by m, each [a, b] (a shared edge between two cells is no edge). */
export function outerEdges(cells, m) {
  const out = [], rc = (AP - m) / R30;
  for (const c of cells) for (let k = 0; k < 6; k++) {
    const [nx, ny] = NORMALS[k];
    if (cells.some(o => Math.hypot(o[0] - c[0] - 2 * AP * nx, o[1] - c[1] - 2 * AP * ny) < .5)) continue;
    const a0 = (k * Math.PI) / 3 - Math.PI / 6, a1 = a0 + Math.PI / 3;
    out.push([[c[0] + rc * Math.cos(a0), c[1] + rc * Math.sin(a0)], [c[0] + rc * Math.cos(a1), c[1] + rc * Math.sin(a1)]]);
  }
  return out;
}

// ---------- v214 helpers (0590) ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export const RECT = [[1, 1], [-1, 1], [-1, -1], [1, -1]], DISC = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)]);
export const ARCH = [[1, -1], [1, .35], [.7, .75], [0, 1], [-.7, .75], [-1, .35], [-1, -1]];
export const BREACH = Array.from({ length: 11 }, (_, k) => { const a = (k / 11) * 6.283, r = .65 + ((k * 37) % 7) / 14; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** Battered block: bottom rectangle, top inset per side k = [x0, x1, y0, y1]. */
export function chBox(M, x0, x1, y0, y1, z0, z1, k, m) {
  M.hex8([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0 + k[0], y0 + k[2], z1], [x1 - k[1], y0 + k[2], z1], [x1 - k[1], y1 - k[3], z1], [x0 + k[0], y1 - k[3], z1]], m);
}
/** Flat decal (star-shaped about its centre, fan-triangulated): centre c, outward normal, up hint, half sizes. */
export function decal(M, c, out, up, sh, Rr, Ru, m, lift = .035) {
  const n = nrm(out), d = dot(up, n); let u = [up[0] - n[0] * d, up[1] - n[1] * d, up[2] - n[2] * d]; if (Math.hypot(...u) < 1e-3) u = [1, 0, 0]; u = nrm(u);
  const r = cr(u, n), P = ([a, b]) => [0, 1, 2].map(e => c[e] + r[e] * a * Rr + u[e] * b * Ru + n[e] * lift), o = P([0, 0]);
  for (let k = 0; k < sh.length; k++) M.tri(o, P(sh[k]), P(sh[(k + 1) % sh.length]), n, n, n, m);
}
/** Sandbag rows along a polyline. */
export function bags(M, rnd, pts, rows, m, z0 = 0) {
  for (let r = 0; r < rows; r++) for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.max(1, Math.round(len / .62));
    for (let k = 0; k < n; k++) { const t = (k + .5 + (r % 2 ? .5 : 0)) / n; if (t > 1) continue; obox(M, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z0 + r * .21, ang + (rnd() - .5) * .12, .31, .18, .24, .07, m); }
  }
}
/** Camouflage net sagging between four poles at height z. */
export function net(M, rnd, x0, x1, y0, y1, z, sag, K) {
  const nx = 7, ny = 6, Z = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => z - sag * Math.sin((Math.PI * i) / nx) * Math.sin((Math.PI * j) / ny) + (rnd() - .5) * .18));
  const X = i => x0 + ((x1 - x0) * i) / nx, Y = j => y0 + ((y1 - y0) * j) / ny, ms = [K.net1, K.net2, K.net3];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = [X(i), Y(j), Z[i][j]], b = [X(i + 1), Y(j), Z[i + 1][j]], c = [X(i + 1), Y(j + 1), Z[i + 1][j + 1]], d = [X(i), Y(j + 1), Z[i][j + 1]], m = ms[(rnd() * 3) | 0];
    let nn = nrm(cr(sub(b, a), sub(d, a))); if (nn[2] < 0) nn = nn.map(x => -x);
    M.tri(a, b, c, nn, nn, nn, m); M.tri(a, c, d, nn, nn, nn, m);
  }
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) cylZ(M, x, y, 0, z + .05, .07, K.woodD, 6);
}
/** Ridge tent along x (gable or hip ends), a door at its +x end, a white star on both slopes when `star` (its size). */
export function tent(M, cx, cy, L, W, wh, rh, K, hip = 0, star = 0) {
  const ov = .18;
  if (star) for (const sd of [-1, 1]) { const hw = W / 2 + ov; usStar(M, [cx, cy + sd * hw * .5, wh + rh * .5], [0, sd * rh, hw], [1, 0, 0], star, K); }
  chBox(M, cx - L / 2, cx + L / 2, cy - W / 2, cy + W / 2, 0, wh, [.03, .03, .1, .1], K.canvasD);
  chBox(M, cx - L / 2 - ov, cx + L / 2 + ov, cy - W / 2 - ov, cy + W / 2 + ov, wh, wh + rh, [hip, hip, W / 2 + ov - .03, W / 2 + ov - .03], K.canvas);
  decal(M, [cx + L / 2 + .02, cy, wh * .55 + .05], [1, 0, 0], [0, 0, 1], RECT, Math.min(.7, W * .2), wh * .55, K.dark, .02);
}
/** Lattice watchtower (legs splay out), cabin with a pyramid roof. */
export function tower(M, x, y, H, K) {
  const b = 1.05, t = .72;
  for (const [s, u] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(M, [x + s * b, y + u * b, -.05], [x + s * t, y + u * t, H], .08, K.woodD);
  for (let lv = 1; lv <= 3; lv++) { const z = (H * lv) / 4, e = b + ((t - b) * lv) / 4; for (const [s0, u0, s1, u1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) beam(M, [x + s0 * e, y + u0 * e, z], [x + s1 * e, y + u1 * e, z], .05, K.woodD); }
  M.box(x - 1, x + 1, y - 1, y + 1, H, H + .16, K.wood);
  for (const [s, u] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(M, [x + s * .92, y + u * .92, H + .16], [x + s * .92, y + u * .92, H + 1.9], .05, K.woodD);
  chBox(M, x - 1, x + 1, y - 1, y + 1, H + .16, H + .95, [.02, .02, .02, .02], K.canvasD);
  chBox(M, x - 1.25, x + 1.25, y - 1.25, y + 1.25, H + 1.9, H + 2.6, [1.2, 1.2, 1.2, 1.2], K.canvas);
}
export const crate = (M, x, y, z, yaw, L, W, H, K) => { obox(M, x, y, z, yaw, L, W, H, .02, K.wood); obox(M, x, y, z + H * .45, yaw, L + .02, W + .02, H * .1, 0, K.woodD); };
export const drum = (M, x, y, K, red, z = 0) => { cylZ(M, x, y, z, z + .88, .29, red ? K.drumR : K.drumG, 10); cylZ(M, x, y, z + .3, z + .34, .3, K.steel, 10); };
export const tyre = (M, x, y, z, K) => M.lathe('z', [x, y, z], [[0, .2], [0, .44], [.05, .47], [.22, .47], [.27, .44], [.27, .2], [0, .2]], 12, K.tyre);

/** The palette with Europe's olive canvas and green nets in place of the desert's (net, tent, tower take them from K). */
export const euro = K => ({ ...K, canvas: K.ocanvas, canvasD: K.ocanvasD, canvasL: K.ocanvasL, net1: K.gnet1, net2: K.gnet2, net3: K.gnet3 });

// ---------- v214 markings and shapes (0590) ----------
export const PLUS = h => [[h, 1], [h, h], [1, h], [1, -h], [h, -h], [h, -1], [-h, -1], [-h, -h], [-1, -h], [-1, h], [-h, h], [-h, 1]];
const STAR = Array.from({ length: 10 }, (_, k) => { const a = Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? .382 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; });
const RING = (() => {   // the broken ring around the US star, gaps at the star points
  const out = [], r0 = 1.11, r1 = 1.33, g = (7 * Math.PI) / 180;
  for (let k = 0; k < 5; k++) {
    const a0 = Math.PI / 2 + (k * 2 * Math.PI) / 5 + g, a1 = Math.PI / 2 + ((k + 1) * 2 * Math.PI) / 5 - g;
    for (let t = 0; t < 3; t++) { const b0 = a0 + ((a1 - a0) * t) / 3, b1 = a0 + ((a1 - a0) * (t + 1)) / 3; out.push([[Math.cos(b0) * r0, Math.sin(b0) * r0], [Math.cos(b0) * r1, Math.sin(b0) * r1], [Math.cos(b1) * r1, Math.sin(b1) * r1], [Math.cos(b1) * r0, Math.sin(b1) * r0]]); }
  }
  return out;
})();
/** A convex polygon decal off its centre (fan from its first corner). */
function qdecal(M, c, out, up, q, Rr, Ru, m, lift = .035) {
  const n = nrm(out), d = dot(up, n); let u = [up[0] - n[0] * d, up[1] - n[1] * d, up[2] - n[2] * d]; if (Math.hypot(...u) < 1e-3) u = [1, 0, 0]; u = nrm(u);
  const r = cr(u, n), P = q.map(([a, b]) => [0, 1, 2].map(e => c[e] + r[e] * a * Rr + u[e] * b * Ru + n[e] * lift));
  for (let k = 1; k + 1 < P.length; k++) M.tri(P[0], P[k], P[k + 1], n, n, n, m);
}
/** Balkenkreuz: a black straight-armed cross with white edges. */
export function balken(M, c, out, up, R, K, lift = .035) { decal(M, c, out, up, PLUS(.402), R, R, K.mark, lift); decal(M, c, out, up, PLUS(.212), R, R, K.black, lift + .02); }
/** US mark: a white star in a broken ring. */
export function usStar(M, c, out, up, R, K, lift = .035) { const k = .76; decal(M, c, out, up, STAR, R * k, R * k, K.mark, lift); for (const q of RING) qdecal(M, c, out, up, q, R * k, R * k, K.mark, lift); }
/** A red banner hanging on a wall: a white disc and a Balkenkreuz on it. */
export function banner(M, c, out, w, h, K, lift = .05) {
  decal(M, c, out, [0, 0, 1], RECT, w / 2, h / 2, K.red, lift);
  const cc = [c[0], c[1], c[2] + h * .08]; decal(M, cc, out, [0, 0, 1], DISC, w * .36, w * .36, K.mark, lift + .015); balken(M, cc, out, [0, 0, 1], w * .27, K, lift + .03);
}
/** A point on a battered wall's front (x1) or side (±y1) face and its outward normal, for decals. */
export const onFront = (x1, z0, z1, ins, y, z) => [[x1 - (ins * (z - z0)) / (z1 - z0), y, z], [z1 - z0, 0, ins]];
export const onSide = (y1, z0, z1, ins, x, z, sd) => [[x, sd * (Math.abs(y1) - (ins * (z - z0)) / (z1 - z0)), z], [0, sd * (z1 - z0), ins]];
export const cylX = (M, x0, x1, y, z, r, m, seg = 14) => M.lathe('x', [x0, y, z], [[0, 0], [0, r], [x1 - x0, r], [x1 - x0, 0]], seg, m);
export const cylY = (M, x, y0, y1, z, r, m, seg = 14) => M.lathe('y', [x, y0, z], [[0, 0], [0, r], [y1 - y0, r], [y1 - y0, 0]], seg, m);
/** A convex (y, z) profile extruded along x; edges closer than ~37° share smooth normals (arched roofs). */
export function extX(M, prof, x0, x1, m, capM = m) {
  const n = prof.length, cy = prof.reduce((s, p) => s + p[0], 0) / n, cz = prof.reduce((s, p) => s + p[1], 0) / n;
  const fn = prof.map((a, i) => { const b = prof[(i + 1) % n]; let ny = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(ny, nz) || 1; ny /= l; nz /= l; if (ny * ((a[0] + b[0]) / 2 - cy) + nz * ((a[1] + b[1]) / 2 - cz) < 0) { ny = -ny; nz = -nz; } return [ny, nz]; });
  const vn = (i, e) => { const f0 = fn[(i - 1 + n) % n], f1 = fn[i]; if (f0[0] * f1[0] + f0[1] * f1[1] > .8) { const y = f0[0] + f1[0], z = f0[1] + f1[1], l = Math.hypot(y, z); return [0, y / l, z / l]; } return [0, fn[e][0], fn[e][1]]; };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = prof[i], b = prof[j], na = vn(i, i), nb = vn(j, i);
    M.tri([x0, a[0], a[1]], [x1, a[0], a[1]], [x1, b[0], b[1]], na, na, nb, m); M.tri([x0, a[0], a[1]], [x1, b[0], b[1]], [x0, b[0], b[1]], na, nb, nb, m);
    M.tri([x1, cy, cz], [x1, a[0], a[1]], [x1, b[0], b[1]], [1, 0, 0], [1, 0, 0], [1, 0, 0], capM);
    M.tri([x0, cy, cz], [x0, a[0], a[1]], [x0, b[0], b[1]], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], capM);
  }
}

// ---------- materials ----------
export function spal(M, colour) {
  const rgb = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16)), m = (c, o) => M.mat(c, { noise: 1.4, ...o });
  return {
    rgb, wall: m(rgb, { noise: 1.8, dirt: .7 }), wallD: m(shade(rgb, .84), { noise: 1.8 }), wallL: m(shade(rgb, 1.1), { noise: 1.5 }), white: m([224, 218, 204], { noise: 1.5, dirt: .6 }),
    stone: m([160, 146, 120], { noise: 2.6, dirt: .5 }), stoneD: m([124, 114, 98], { noise: 2.4 }), stoneL: m([184, 174, 152], { noise: 1.8 }),
    wood: m([118, 90, 62], { noise: 1.5 }), woodD: m([84, 64, 46], { noise: 1.5 }), shutter: m([78, 108, 120], { noise: 1 }), green: m([82, 106, 84], { noise: 1 }),
    dark: M.mat([30, 28, 26], { noise: .3, dirt: 0 }), steel: M.mat([66, 68, 70], { spec: .25, noise: .6 }), char: M.mat([40, 36, 32], { noise: 1.2 }),
    canvas: m([176, 158, 116], { noise: 1.3 }), canvasD: m([150, 134, 98], { noise: 1.3 }), floor: m(shade(rgb, .72), { noise: 2.4 }),
    net1: m([158, 138, 100], { noise: 2.2 }), net2: m([128, 112, 82], { noise: 2.2 }), net3: m([178, 160, 120], { noise: 2.2 }), bag: m([178, 160, 120], { noise: 2 }),
    drumG: M.mat([86, 92, 70], { spec: .15, noise: .8 }), drumR: M.mat([124, 46, 38], { spec: .15, noise: .8 }), tyre: M.mat([33, 34, 36], { noise: .6, dirt: .3 }),
    dome: m([230, 226, 214], { noise: 1 }), cob: m([126, 120, 110], { noise: 2.6 }),
    // v214 0590: poured concrete, markings, olive-drab canvas, green nets, corrugated iron
    con: M.mat([150, 148, 140], { spec: .04, noise: 1.7, dirt: .8 }), conD: M.mat([118, 117, 111], { spec: .03, noise: 1.7 }), conL: M.mat([164, 162, 154], { spec: .04, noise: 1.5, dirt: .5 }),
    red: M.mat([172, 34, 28], { spec: .05, noise: .5, dirt: .2 }), mark: M.mat([228, 228, 220], { spec: .05, noise: .3, dirt: .1 }), black: M.mat([22, 24, 26], { noise: 0, dirt: 0 }),
    rust: M.mat([112, 70, 46], { spec: .12, noise: 1.6 }), pipe: M.mat([150, 44, 34], { spec: .2, noise: .5 }), olive: M.mat([88, 92, 64], { spec: .12, noise: .9 }),
    ocanvas: M.mat([106, 110, 76], { spec: .03, noise: 1.3 }), ocanvasD: M.mat([86, 90, 62], { spec: .03, noise: 1.3 }), ocanvasL: M.mat([138, 134, 98], { spec: .03, noise: 1.2 }),
    gnet1: M.mat([84, 92, 60], { noise: 2.2 }), gnet2: M.mat([108, 96, 66], { noise: 2.2 }), gnet3: M.mat([70, 74, 52], { noise: 2.2 }), tin: M.mat([104, 108, 100], { spec: .2, noise: 1.2 }),
    // v214 0710 (Italy and Ardennes houses; the look's colour is their roof): plaster, stone, joinery, garden
    plaster: m([150, 164, 176], { noise: 1.8, dirt: .7 }), cream: m([206, 192, 160], { noise: 1.8, dirt: .7 }), dstone: m([92, 92, 96], { noise: 2.8, dirt: .4 }),
    stoneW: m([140, 132, 118], { noise: 2.6, dirt: .5 }), field: m([128, 122, 110], { noise: 3.2, dirt: .3 }), fieldD: m([104, 100, 92], { noise: 3.2, dirt: .3 }),
    pave: m([152, 152, 148], { noise: 3.4, dirt: .3 }), frame: m([206, 202, 192], { noise: .6 }), glass: M.mat([44, 52, 58], { spec: .7, noise: 0, dirt: 0 }),
    door: m([84, 60, 40], { noise: 1.2 }), plank: m([112, 86, 60], { noise: 2.2 }), plankD: m([78, 62, 46], { noise: 2.2 }),
    leaf: m([58, 84, 52], { noise: 3, dirt: .2 }), leafD: m([40, 62, 42], { noise: 3, dirt: .2 }), leafL: m([92, 118, 64], { noise: 3, dirt: .2 }),
    pot: m([170, 98, 64], { noise: 1.2 }), bloomR: m([196, 52, 56], { noise: 1.4 }), bloomV: m([150, 112, 190], { noise: 1.4 }), hay: m([196, 170, 104], { noise: 2.6 }),
    iron: M.mat([40, 42, 44], { spec: .3, noise: .4 }), lampG: M.mat([236, 214, 150], { spec: .6, noise: 0, dirt: 0 }),
    // v214 0640 jetty rowboats
    boatR: M.mat([150, 70, 50], { spec: .05 }), boatB: M.mat([70, 110, 140], { spec: .05 }), boatIn: m([150, 132, 100]),
  };
}
