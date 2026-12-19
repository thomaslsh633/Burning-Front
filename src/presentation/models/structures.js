// Structure meshes (docs/terrain-asset-plan.md T6, §4, §7): buildings in metres (x along the footprint, y across, z up,
// origin on the ground at the footprint's middle), one builder per model id of data/art/terrain.json. A builder gets its
// footprint's hex centres (`cells`, model frame) and builds to fit them: rows of hexes along x take one block, a lone hex
// a block inside its flats. v214's helpers are ported (0590 battered block, decal, sandbag rows, camouflage net, ridge
// tent, lattice tower; 0640 the stone arch bridge; 0710 the damaged and ruined stages: a hole in the roof, a breach in
// the front wall and rubble, then wall stumps, rubble heaps and charred beams). New: the North African set — flat-roofed
// mud-brick and whitewashed houses, a colonial town house, a small mosque, a command post of tents behind sandbags, a
// sangar-walled depot, a vehicle park under nets — and the one-arch wadi bridge.
import { Mesh, bakeSprite } from './bake.js';
import { obox, beam, cylZ, shade, snowOn, propMesh, palette, BAKES, bakeScale } from './props.js';
import { LINES } from './lines.js';

// ---------- footprint ----------
const AP = 3.5, R30 = Math.cos(Math.PI / 6), NORMALS = [0, 1, 2, 3, 4, 5].map(k => [Math.cos((k * Math.PI) / 3), Math.sin((k * Math.PI) / 3)]);
/** Is (x, y) inside cell c's hex shrunk by m? (In the model frame a hex's flats face 0°, 60°, 120°: the footprint's axis is a hex axis.) */
const inHex = (x, y, c, m = 0) => NORMALS.slice(0, 3).every(([a, b]) => Math.abs((x - c[0]) * a + (y - c[1]) * b) <= AP - m);
export const inFootprint = (cells, x, y, m = 0) => cells.some(c => inHex(x, y, c, m));
/** The footprint's rows of hexes along x: [{ y, x0, x1 (end centres), n }], front (−y) first. */
function rowsOf(cells) {
  const rows = new Map();
  for (const [x, y] of cells) { const k = Math.round(y * 10); const r = rows.get(k) ?? { y, x0: x, x1: x, n: 0 }; r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.n++; rows.set(k, r); }
  return [...rows.values()].sort((a, b) => a.y - b.y);
}
/** The footprint's outer hex edges inset by m, each [a, b] (a shared edge between two cells is no edge). */
function outerEdges(cells, m) {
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
const RECT = [[1, 1], [-1, 1], [-1, -1], [1, -1]], DISC = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)]);
const ARCH = [[1, -1], [1, .35], [.7, .75], [0, 1], [-.7, .75], [-1, .35], [-1, -1]];
const BREACH = Array.from({ length: 11 }, (_, k) => { const a = (k / 11) * 6.283, r = .65 + ((k * 37) % 7) / 14; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** Battered block: bottom rectangle, top inset per side k = [x0, x1, y0, y1]. */
function chBox(M, x0, x1, y0, y1, z0, z1, k, m) {
  M.hex8([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0 + k[0], y0 + k[2], z1], [x1 - k[1], y0 + k[2], z1], [x1 - k[1], y1 - k[3], z1], [x0 + k[0], y1 - k[3], z1]], m);
}
/** Flat decal (star-shaped about its centre, fan-triangulated): centre c, outward normal, up hint, half sizes. */
function decal(M, c, out, up, sh, Rr, Ru, m, lift = .035) {
  const n = nrm(out), d = dot(up, n); let u = [up[0] - n[0] * d, up[1] - n[1] * d, up[2] - n[2] * d]; if (Math.hypot(...u) < 1e-3) u = [1, 0, 0]; u = nrm(u);
  const r = cr(u, n), P = ([a, b]) => [0, 1, 2].map(e => c[e] + r[e] * a * Rr + u[e] * b * Ru + n[e] * lift), o = P([0, 0]);
  for (let k = 0; k < sh.length; k++) M.tri(o, P(sh[k]), P(sh[(k + 1) % sh.length]), n, n, n, m);
}
/** Sandbag rows along a polyline. */
function bags(M, rnd, pts, rows, m, z0 = 0) {
  for (let r = 0; r < rows; r++) for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.max(1, Math.round(len / .62));
    for (let k = 0; k < n; k++) { const t = (k + .5 + (r % 2 ? .5 : 0)) / n; if (t > 1) continue; obox(M, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z0 + r * .21, ang + (rnd() - .5) * .12, .31, .18, .24, .07, m); }
  }
}
/** Camouflage net sagging between four poles at height z. */
function net(M, rnd, x0, x1, y0, y1, z, sag, K) {
  const nx = 7, ny = 6, Z = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => z - sag * Math.sin((Math.PI * i) / nx) * Math.sin((Math.PI * j) / ny) + (rnd() - .5) * .18));
  const X = i => x0 + ((x1 - x0) * i) / nx, Y = j => y0 + ((y1 - y0) * j) / ny, ms = [K.net1, K.net2, K.net3];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = [X(i), Y(j), Z[i][j]], b = [X(i + 1), Y(j), Z[i + 1][j]], c = [X(i + 1), Y(j + 1), Z[i + 1][j + 1]], d = [X(i), Y(j + 1), Z[i][j + 1]], m = ms[(rnd() * 3) | 0];
    let nn = nrm(cr(sub(b, a), sub(d, a))); if (nn[2] < 0) nn = nn.map(x => -x);
    M.tri(a, b, c, nn, nn, nn, m); M.tri(a, c, d, nn, nn, nn, m);
  }
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) cylZ(M, x, y, 0, z + .05, .07, K.woodD, 6);
}
/** Ridge tent along x (gable or hip ends). */
function tent(M, cx, cy, L, W, wh, rh, K, hip = 0) {
  const ov = .18;
  chBox(M, cx - L / 2, cx + L / 2, cy - W / 2, cy + W / 2, 0, wh, [.03, .03, .1, .1], K.canvasD);
  chBox(M, cx - L / 2 - ov, cx + L / 2 + ov, cy - W / 2 - ov, cy + W / 2 + ov, wh, wh + rh, [hip, hip, W / 2 + ov - .03, W / 2 + ov - .03], K.canvas);
  decal(M, [cx + L / 2 + .02, cy, wh * .55 + .05], [1, 0, 0], [0, 0, 1], RECT, Math.min(.7, W * .2), wh * .55, K.dark, .02);
}
/** Lattice watchtower (legs splay out), cabin with a pyramid roof. */
function tower(M, x, y, H, K) {
  const b = 1.05, t = .72;
  for (const [s, u] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(M, [x + s * b, y + u * b, -.05], [x + s * t, y + u * t, H], .08, K.woodD);
  for (let lv = 1; lv <= 3; lv++) { const z = (H * lv) / 4, e = b + ((t - b) * lv) / 4; for (const [s0, u0, s1, u1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) beam(M, [x + s0 * e, y + u0 * e, z], [x + s1 * e, y + u1 * e, z], .05, K.woodD); }
  M.box(x - 1, x + 1, y - 1, y + 1, H, H + .16, K.wood);
  for (const [s, u] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(M, [x + s * .92, y + u * .92, H + .16], [x + s * .92, y + u * .92, H + 1.9], .05, K.woodD);
  chBox(M, x - 1, x + 1, y - 1, y + 1, H + .16, H + .95, [.02, .02, .02, .02], K.canvasD);
  chBox(M, x - 1.25, x + 1.25, y - 1.25, y + 1.25, H + 1.9, H + 2.6, [1.2, 1.2, 1.2, 1.2], K.canvas);
}
const crate = (M, x, y, z, yaw, L, W, H, K) => { obox(M, x, y, z, yaw, L, W, H, .02, K.wood); obox(M, x, y, z + H * .45, yaw, L + .02, W + .02, H * .1, 0, K.woodD); };
const drum = (M, x, y, K, red, z = 0) => { cylZ(M, x, y, z, z + .88, .29, red ? K.drumR : K.drumG, 10); cylZ(M, x, y, z + .3, z + .34, .3, K.steel, 10); };
const tyre = (M, x, y, z, K) => M.lathe('z', [x, y, z], [[0, .2], [0, .44], [.05, .47], [.22, .47], [.27, .44], [.27, .2], [0, .2]], 12, K.tyre);

// ---------- materials ----------
function spal(M, colour) {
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
  };
}

// ---------- house parts ----------
/** A flat roof of ~1.4 m slabs (damage opens a hole in it) and a parapet of short pieces, on walls x0…x1 × y0…y1 up to z. */
function flatRoof(M, K, x0, x1, y0, y1, z, wall, par = .45) {
  const nx = Math.max(1, Math.round((x1 - x0) / 1.4)), ny = Math.max(1, Math.round((y1 - y0) / 1.4));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) M.box(x0 + ((x1 - x0) * i) / nx, x0 + ((x1 - x0) * (i + 1)) / nx, y0 + ((y1 - y0) * j) / ny, y0 + ((y1 - y0) * (j + 1)) / ny, z - .2, z, wall);
  if (par > 0) for (const [a, b] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]]) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 1.4));
    for (let k = 0; k < n; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], q = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
      M.box(Math.min(p[0], q[0]) - .11, Math.max(p[0], q[0]) + .11, Math.min(p[1], q[1]) - .11, Math.max(p[1], q[1]) + .11, z, z + par, K.wallL);
    }
  }
}
/** Openings on a wall face y = yf (out: −1 front, +1 back): door at xd (null: none), windows along x0…x1 every `step` at height z. */
function openings(M, K, rnd, x0, x1, yf, out, { door = null, z = 1.5, step = 2.2, shut = K.shutter, arch = false } = {}) {
  const n = [0, out, 0];
  if (door != null) { decal(M, [door, yf, 1.05], n, [0, 0, 1], arch ? ARCH : RECT, .55, 1.05, K.dark, .03); decal(M, [door, yf, 1.0], n, [0, 0, 1], RECT, .46, .98, K.wood, .05); }
  for (let x = x0 + step * .6; x <= x1 - step * .4; x += step) {
    if (door != null && Math.abs(x - door) < 1) continue;
    decal(M, [x, yf, z], n, [0, 0, 1], arch ? ARCH : RECT, .3, .42, K.dark, .03);
    if (shut && rnd() < .7) for (const s of [-1, 1]) decal(M, [x + s * .48, yf, z], n, [0, 0, 1], RECT, .17, .42, shut, .04);
  }
}
/** Roof beams (vigas) poking out under the parapet along both long faces. */
const vigas = (M, K, x0, x1, y0, y1, z) => { for (let x = x0 + .4; x < x1 - .2; x += .75) for (const [y, s] of [[y0, -1], [y1, 1]]) M.box(x - .07, x + .07, y + (s < 0 ? -.32 : 0), y + (s < 0 ? 0 : .32), z - .5, z - .36, K.woodD); };
/** A flat-roofed block (plinth, walls, roof slabs, parapet, vigas), registered for the damage stages. */
function block(M, K, B, x0, x1, y0, y1, h, wall = K.wall, { par = .45, beams = true } = {}) {
  M.box(x0 - .06, x1 + .06, y0 - .06, y1 + .06, 0, .35, K.wallD);
  M.box(x0, x1, y0, y1, .3, h - .2, wall);
  flatRoof(M, K, x0, x1, y0, y1, h, wall, par);
  if (beams) vigas(M, K, x0, x1, y0, y1, h);
  B.push({ kind: 'house', x0, x1, y0, y1, z: h, wall });
}
/** A free-standing yard wall from a to b, h high, with a gate gap of width g at its middle (g 0: none). */
function yardWall(M, K, B, a, b, h, g = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), piece = (t0, t1) => {
    if (t1 - t0 < .2) return;
    const c = [a[0] + ((b[0] - a[0]) * (t0 + t1)) / 2 / len, a[1] + ((b[1] - a[1]) * (t0 + t1)) / 2 / len];
    obox(M, c[0], c[1], 0, ang, (t1 - t0) / 2, .16, h, 0, K.wall); obox(M, c[0], c[1], h, ang, (t1 - t0) / 2 + .03, .2, .08, 0, K.wallL);
  };
  if (g > 0) { piece(0, len / 2 - g / 2); piece(len / 2 + g / 2, len); } else piece(0, len);
  B.push({ kind: 'wall', a, b, h });
}
/** A palm (props.js) standing at (x, y). */
const palmAt = (M, v, x, y) => M.add(propMesh('palm', '#6A6A45', v), [1, 0, 0, 0, 1, 0, 0, 0, 1], [x, y, 0]);

// ---------- builders (M, K, B, rnd, cells, v): B collects the parts the damage stages work on ----------
export const STRUCTURES = {
  desert_house_small(M, K, B, rnd, cells, v) {   // a cube of mud brick, 3 m, door and a shuttered window, a palm-frond shade
    rowsOf(cells).forEach((r, i) => {
      const x0 = r.x0 - 2.6, x1 = r.x1 + 2.6, y0 = r.y - 2.05, y1 = r.y + 1.9, h = 2.9 + rnd() * .5;
      const xd = r.x0 + 7 * ((r.n - 1) >> 1) + (rnd() - .5) * .8;   // the door at a hex's middle, so its shade stays on the footprint
      block(M, K, B, x0, x1, y0, y1, h);
      openings(M, K, rnd, x0, x1, y0, -1, { door: xd, z: 1.7, step: 2.4 });
      openings(M, K, rnd, x0, x1, y1, 1, { z: 1.9, step: 3 });
      if (v !== 1 || i) { for (const x of [xd - .9, xd + .9]) cylZ(M, x, y0 - .9, 0, 2.2, .05, K.woodD, 5); M.box(xd - 1.05, xd + 1.05, y0 - 1.0, y0, 2.15, 2.25, K.net3); }   // a palm-frond shade over the door
      if (v === 2) block(M, K, B, x1 - 2.2, x1 - .3, y0 + .3, y0 + 2.1, h + 1.9, K.wall, { beams: false });   // a roof room
      for (let k = 0; k < 2; k++) M.lathe('z', [x1 - .5 - k * .7, y0 - .45, 0], [[0, 0], [0, .16], [.35, .26], [.6, .16], [.66, .1], [.66, 0]], 8, K.floor);   // water jars
    });
  },
  desert_house(M, K, B, rnd, cells, v) {   // a whitewashed courtyard house: rooms at the back, a walled yard in front with a palm
    const rows = rowsOf(cells), back = rows[rows.length - 1];
    const hx0 = back.x0 - 2.7, hx1 = back.x1 + 2.7, h = 3.4 + rnd() * .4, wall = v === 1 ? K.wall : K.white;
    if (rows.length === 1) {
      block(M, K, B, hx0, hx1, back.y - .2, back.y + 2.0, h, wall);
      block(M, K, B, hx0, hx0 + 2.2, back.y - 2.0, back.y - .2, h - .5, wall, { beams: false });
      openings(M, K, rnd, hx0 + 2.2, hx1, back.y - .2, -1, { door: hx0 + 3.8, z: 1.8, arch: true });
      yardWall(M, K, B, [hx0 + 2.2, back.y - 2.05], [hx1, back.y - 2.05], 1.9, 1.3); yardWall(M, K, B, [hx1, back.y - 2.05], [hx1, back.y - .2], 1.9);
      if (v !== 2) palmAt(M, v, hx1 - 1.2, back.y - 1.1);
      M.box(hx0 + 2.4, hx0 + 3.0, back.y - 1.95, back.y - 1.4, 0, .85, K.floor);   // a bread oven in the yard
    } else {
      block(M, K, B, hx0, hx1, back.y - 2.0, back.y + 2.0, h, wall);
      openings(M, K, rnd, hx0, hx1, back.y - 2.0, -1, { door: (hx0 + hx1) / 2, z: 1.8, arch: true });
      const front = rows[0], yf = front.y - 2.1, fx0 = front.x0 - 2.7, fx1 = front.x1 + 2.7;
      yardWall(M, K, B, [fx0, yf], [fx1, yf], 2.0, 1.4); yardWall(M, K, B, [fx0, yf], [fx0, back.y - 2.0], 2.0); yardWall(M, K, B, [fx1, yf], [fx1, back.y - 2.0], 2.0);
      palmAt(M, v, front.x0 + .4, front.y - .2);
      M.box(fx0 + .4, fx0 + 1.1, front.y + .8, front.y + 1.4, 0, .85, K.floor);   // a bread oven in the yard
      if (front.n > 1 || rows.length > 2) block(M, K, B, fx1 - 2.4, fx1, yf + .1, yf + 2.4, h - .6, wall, { beams: false });
    }
  },
  desert_house_large(M, K, B, rnd, cells, v) {   // a two-storey colonial town house: shaded arcade, shuttered windows, a balcony
    rowsOf(cells).forEach((r, i) => {
      const x0 = r.x0 - 2.8, x1 = r.x1 + 2.8, y0 = r.y - 2.15, y1 = r.y + 2.1, h1 = 3.6, h = i ? 3.8 : 7.2, arc = i ? 0 : 1.5, wall = v === 2 ? K.white : K.wall;
      if (!i) {
        M.box(x0, x1, y0 + arc, y1, .3, h1, wall); M.box(x0 - .06, x1 + .06, y0 - .06, y1 + .06, 0, .3, K.wallD);
        decal(M, [(x0 + x1) / 2, y0 + arc, 1.6], [0, -1, 0], [0, 0, 1], RECT, (x1 - x0) / 2 - .4, 1.2, K.floor, .02);   // the shaded back wall of the arcade
        for (let x = x0 + .25; x <= x1 - .2; x += (x1 - x0 - .5) / Math.max(2, Math.round((x1 - x0) / 2.4))) M.box(x - .25, x + .25, y0, y0 + .5, .3, h1, K.wallL);   // pillars
        M.box(x0, x1, y0, y0 + arc, h1 - .5, h1, wall);
        M.box(x0, x1, y0, y1, h1, h - .2, wall); M.box(x0 - .1, x1 + .1, y0 - .1, y1 + .1, h1, h1 + .18, K.wallL);   // upper floor, string course
        flatRoof(M, K, x0, x1, y0, y1, h, wall, .7);
        openings(M, K, rnd, x0, x1, y0, -1, { z: 5.3, step: 2.2, shut: K.green });
        openings(M, K, rnd, x0, x1, y1, 1, { z: 5.3, step: 2.6, shut: K.green });
        const xb = (x0 + x1) / 2; M.box(xb - 1.1, xb + 1.1, y0 - .7, y0, h1 + .1, h1 + .22, K.wallL); M.box(xb - 1.1, xb + 1.1, y0 - .72, y0 - .62, h1 + .22, h1 + 1.15, K.steel);   // balcony
        B.push({ kind: 'house', x0, x1, y0, y1, z: h, wall });
      } else { block(M, K, B, x0, x1, y0, y1, h, wall); openings(M, K, rnd, x0, x1, y0, -1, { door: x0 + 1.4, z: 1.8 }); }
    });
  },
  mosque(M, K, B, rnd, cells) {   // a whitewashed prayer hall under a dome, a square minaret with a balcony, a walled yard on more hexes
    const [c0, ...more] = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]), [x, y] = c0, h = 4.2;
    block(M, K, B, x - 2.5, x + 2.5, y - 2.3, y + 2.3, h, K.white, { beams: false });
    openings(M, K, rnd, x - 2.5, x + 2.5, y - 2.3, -1, { door: x, z: 2.2, step: 1.7, shut: null, arch: true });
    cylZ(M, x, y, h - .2, h + .5, 1.75, K.white, 16);
    M.lathe('z', [x, y, h + .5], [[0, 1.8], [.5, 1.74], [1.0, 1.5], [1.45, 1.1], [1.75, .6], [1.9, .2], [2.15, 0]], 16, K.dome);
    const mx = x + 1.9, my = y + 1.7;   // the minaret at the back corner
    M.box(mx - .7, mx + .7, my - .7, my + .7, 0, 8.4, K.white); M.box(mx - .95, mx + .95, my - .95, my + .95, 8.4, 8.65, K.wallL);
    M.box(mx - .5, mx + .5, my - .5, my + .5, 8.65, 10.3, K.white); M.lathe('z', [mx, my, 10.3], [[0, .6], [.4, .5], [.75, .2], [1.0, 0]], 10, K.dome);
    decal(M, [mx - .7, my, 6.6], [-1, 0, 0], [0, 0, 1], ARCH, .2, .45, K.dark, .03);
    B.push({ kind: 'house', x0: mx - .7, x1: mx + .7, y0: my - .7, y1: my + .7, z: 8.4, wall: K.white, tower: true });
    for (const c of more) { yardWall(M, K, B, [c[0] - 2.6, c[1] - 1.9], [c[0] + 2.6, c[1] - 1.9], 2.1, 1.2); yardWall(M, K, B, [c[0] - 2.6, c[1] - 1.9], [c[0] - 2.6, c[1] + 1.9], 2.1); yardWall(M, K, B, [c[0] + 2.6, c[1] - 1.9], [c[0] + 2.6, c[1] + 1.9], 2.1); palmAt(M, 1, c[0] + 1.2, c[1] + .4); }
  },
  tent_hq(M, K, B, rnd, cells) {   // command tents behind two rows of sandbags, an aerial mast, a map table under a fly
    cells.forEach(([x, y], i) => {
      if (i === 0) { tent(M, x, y + .4, 4.8, 3.4, 1.0, 1.5, K, .9); B.push({ kind: 'tent', x0: x - 2.4, x1: x + 2.4, y0: y - 1.3, y1: y + 2.1, z: 2.5 }); }
      else if (i === 1) { tent(M, x - .3, y + .6, 3.6, 2.6, .8, 1.2, K); B.push({ kind: 'tent', x0: x - 2.1, x1: x + 1.5, y0: y - .7, y1: y + 1.9, z: 2 }); M.box(x + 1.4, x + 2.4, y - 1.4, y - .5, .7, .78, K.wood); for (const [a, b] of [[1.5, -1.3], [2.3, -1.3], [1.5, -.6], [2.3, -.6]]) cylZ(M, x + a, y + b, 0, .7, .03, K.woodD, 4); }
      else { net(M, rnd, x - 2.1, x + 2.1, y - 1.6, y + 1.6, 2.6, .4, K); B.push({ kind: 'net', x0: x - 2.1, x1: x + 2.1, y0: y - 1.6, y1: y + 1.6, z: 2.6 }); crate(M, x - .8, y, 0, .2, .45, .35, .5, K); drum(M, x + .7, y + .4, K, true); }
    });
    const [mx, my] = cells[0];
    cylZ(M, mx - 1.7, my - 1.55, 0, 8.5, .06, K.steel, 6); for (const a of [-1.1, 1.1]) beam(M, [mx - 1.7, my - 1.55, 8], [mx - 1.7 + a, my - 2.15, 0], .015, K.steel);   // guys pegged inside the hex
    M.box(mx + .4, mx + 2.3, my - 2.2, my - 1.2, 2.0, 2.05, K.canvas); for (const [a, b] of [[.45, -2.15], [2.25, -2.15], [.45, -1.25], [2.25, -1.25]]) cylZ(M, mx + a, my + b, 0, 2.0, .04, K.woodD, 4);
    for (const [a, b] of outerEdges(cells, .45)) if (!(Math.abs(a[1] - b[1]) < .3 && a[1] < Math.min(...cells.map(c => c[1])) - 1)) bags(M, rnd, [a, b], 2, K.bag);   // the front edge stays open
    B.push({ kind: 'bags' });
  },
  depot_sangar(M, K, B, rnd, cells) {   // a supply depot behind dry-stone sangars: a store tent, crates under a net, fuel drums
    for (const [a, b] of outerEdges(cells, .55)) {
      if (Math.abs(a[1] - b[1]) < .3 && a[1] < Math.min(...cells.map(c => c[1])) - 1) continue;   // the gateway: the front edge
      const S = new Mesh(), len = Math.hypot(b[0] - a[0], b[1] - a[1]) + .4, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(ang), s = Math.sin(ang);
      LINES.sangar(S, palette(S, '#A89470'), rnd, len, false, 0);
      M.add(S, [c, -s, 0, s, c, 0, 0, 0, 1], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]);
      B.push({ kind: 'wall', a, b, h: 1.1 });
    }
    cells.forEach(([x, y], i) => {
      if (i % 2 === 0) { tent(M, x - .4, y + .5, 3.8, 2.6, .9, 1.2, K); B.push({ kind: 'tent', x0: x - 2.3, x1: x + 1.5, y0: y - .8, y1: y + 1.8, z: 2.1 }); for (let k = 0; k < 4; k++) drum(M, x + 1.9, y - 1.2 + k * .62, K, k % 2 === 0); }
      else { net(M, rnd, x - 2, x + 2, y - 1.5, y + 1.5, 2.3, .35, K); B.push({ kind: 'net', x0: x - 2, x1: x + 2, y0: y - 1.5, y1: y + 1.5, z: 2.3 }); for (let k = 0; k < 5; k++) crate(M, x - 1.2 + (k % 3) * .9, y - .4 + ((k / 3) | 0) * .8, 0, (rnd() - .5) * .3, .4, .32, .55, K); crate(M, x - .7, y - .3, .55, .1, .38, .3, .45, K); }
    });
  },
  vehicle_park(M, K, B, rnd, cells) {   // workshop bays under camouflage nets: a hoist over an engine, tyres and drums, a watchtower
    cells.forEach(([x, y], i) => {
      net(M, rnd, x - 2.6, x + 2.6, y - 1.9, y + 1.9, 3.4, .45, K); B.push({ kind: 'net', x0: x - 2.6, x1: x + 2.6, y0: y - 1.9, y1: y + 1.9, z: 3.4 });
      if (i === 0) {
        for (const s of [-1, 1]) { beam(M, [x + s * 1.2, y - 1, -.05], [x + s * 1.2, y, 2.8], .07, K.steel); beam(M, [x + s * 1.2, y + 1, -.05], [x + s * 1.2, y, 2.8], .07, K.steel); }
        beam(M, [x - 1.3, y, 2.8], [x + 1.3, y, 2.8], .08, K.steel); cylZ(M, x, y, 1.1, 2.75, .02, K.steel, 4);
        M.box(x - .55, x + .55, y - .4, y + .4, .5, 1.1, K.steel); for (const s of [-1, 1]) M.box(x + s * .45 - .1, x + s * .45 + .1, y - .35, y + .35, 0, .5, K.wood);   // an engine on trestles
      } else if (i === 1) { for (let k = 0; k < 6; k++) drum(M, x - 1.2 + (k % 3) * .62, y + .6 + ((k / 3) | 0) * .62, K, k === 4); for (let k = 0; k < 3; k++) tyre(M, x + 1.4, y - .9, k * .27, K); }
      else { for (let k = 0; k < 4; k++) crate(M, x - 1 + (k % 2) * 1.0, y - .3 + ((k / 2) | 0) * .8, 0, (rnd() - .5) * .3, .42, .34, .5, K); }
      if (i === cells.length - 1) { const tx = x + 2.0, ty = y + 1.0; tower(M, tx, ty, 5.5, K); B.push({ kind: 'tower', x: tx, y: ty, z: 8 }); }
    });
    for (const [a, b] of outerEdges(cells, .45)) if (a[1] + b[1] > 2 * Math.max(...cells.map(c => c[1])) + 2) bags(M, rnd, [a, b], 3, K.bag);   // sandbags on the back side
  },
  bridge_wadi(M, K, B, rnd, cells) { stoneBridge(M, K, B, cells, 1); },
  bridge(M, K, B, rnd, cells) { stoneBridge(M, K, B, cells, 0); },
};

/** v214's stone arch bridge (0640) along x over the footprint and half a metre into the banks; arches: n, 0 = by length. */
function stoneBridge(M, K, B, cells, arches) {
  const xs = cells.map(c => c[0]), len = Math.max(...xs) - Math.min(...xs) + 2 * AP + 1, L2 = len / 2, W = 2.6, top = 1.3, wet = -.35, spring = -.2;
  const n = arches || Math.max(1, Math.round((len - 4) / 9.2)), pier = 1.8, span = Math.min(9, (len - 4 - (n - 1) * pier) / n), total = n * span + (n - 1) * pier, rise = Math.min(1.4, span * .3);
  const centres = Array.from({ length: n }, (_, i) => -total / 2 + i * (span + pier) + span / 2), flat = total / 2 + .8;
  const zTop = x => { const a = Math.abs(x); return a <= flat ? top : Math.max(.12, top - ((a - flat) / (L2 - flat)) * (top - .12)); };
  const zBot = x => { for (const c of centres) { const u = (x - c) / (span / 2); if (Math.abs(u) < 1) return spring + rise * Math.sqrt(1 - u * u); } return Math.abs(x) <= total / 2 ? wet : -.05; };
  const dx = .4;
  for (let x = -L2; x < L2 - 1e-6; x += dx) {
    const xm = x + dx / 2, zt = zTop(xm), zb = Math.min(zBot(xm), zt - .5), inArch = centres.some(c => Math.abs(xm - c) < span / 2);
    if (inArch) { M.box(x, x + dx + .01, -W, W, zb, zb + .32, K.stoneD); M.box(x, x + dx + .01, -W, W, zb + .32, zt - .3, K.stone); }
    else M.box(x, x + dx + .01, -W, W, zb, zt - .3, K.stone);
    M.box(x, x + dx + .01, -W - .1, W + .1, zt - .3, zt - .14, K.stoneL);
    M.box(x, x + dx + .01, -W + .5, W - .5, zt - .14, zt, K.cob);
    for (const sd of [-1, 1]) { M.box(x, x + dx + .01, sd > 0 ? W - .5 : -W, sd > 0 ? W : -W + .5, zt - .14, zt + .55, K.stone); M.box(x, x + dx + .01, sd > 0 ? W - .56 : -W - .06, sd > 0 ? W + .06 : -W + .56, zt + .55, zt + .66, K.stoneL); }
  }
  for (let i = 0; i + 1 < n; i++) { const xc = centres[i] + span / 2 + pier / 2; for (const sd of [-1, 1]) M.hex8([[xc - pier / 2, sd * W, wet], [xc + pier / 2, sd * W, wet], [xc, sd * (W + 1.2), wet], [xc, sd * (W + 1.2), wet], [xc - pier / 2, sd * W, spring + .3], [xc + pier / 2, sd * W, spring + .3], [xc, sd * (W + .2), spring + .8], [xc, sd * (W + .2), spring + .8]], K.stoneD); }
  for (const e of [-1, 1]) for (const sd of [-1, 1]) { const x = e * (L2 - .4); M.box(x - .35, x + .35, sd > 0 ? W - .6 : -W - .1, sd > 0 ? W + .1 : -W + .6, zTop(x) - .1, zTop(x) + .9, K.stoneL); }
  B.push({ kind: 'bridge', L2, W, top, total, centres, span });
}

// ---------- damage stages (v214 0710 damaged / ruin, for any footprint) ----------
const area = b => (b.x1 - b.x0) * (b.y1 - b.y0);
/** Stage 1: a hole in the roof of the biggest block, a breach in its front wall, charred rafters, rubble at its foot; tents torn; a bridge loses a parapet run. */
function damaged(M, K, B, rnd, cells) {
  const house = B.filter(b => b.kind === 'house' && !b.tower).sort((a, b) => area(b) - area(a))[0], soft = B.find(b => b.kind === 'tent' || b.kind === 'net'), br = B.find(b => b.kind === 'bridge');
  const hole = (C, R, zMin) => {   // drop the triangles around C above zMin
    const P = [], N = [], CC = [], MM = [], G = [];
    for (let t = 0; t < M.M.length; t++) {
      const i = t * 9, cx = (M.P[i] + M.P[i + 3] + M.P[i + 6]) / 3, cy = (M.P[i + 1] + M.P[i + 4] + M.P[i + 7]) / 3, cz = (M.P[i + 2] + M.P[i + 5] + M.P[i + 8]) / 3;
      if (cz > zMin && Math.hypot(cx - C[0], cy - C[1]) < R) continue;
      P.push(...M.P.slice(i, i + 9)); N.push(...M.N.slice(i, i + 9)); CC.push(...M.C.slice(i, i + 9)); MM.push(M.M[t]); G.push(M.G[t]);
    }
    Object.assign(M, { P, N, C: CC, M: MM, G });
  };
  if (house) {
    const b = house, C = [b.x0 + (b.x1 - b.x0) * (.3 + rnd() * .4), b.y0 + (b.y1 - b.y0) * (.35 + rnd() * .3)], R = Math.min(2.4, .45 * Math.max(b.x1 - b.x0, b.y1 - b.y0));
    hole(C, R, b.z - .45);
    M.box(b.x0 + .15, b.x1 - .15, b.y0 + .15, b.y1 - .15, .32, b.z - .5, K.dark);   // the dark inside, seen through the hole
    decal(M, [C[0], b.y0, Math.min(1.6, b.z * .38)], [0, -1, 0], [0, 0, 1], BREACH, .95, Math.min(1.1, b.z * .3), K.dark, .07);
    for (let k = 0; k < 3; k++) beam(M, [C[0] - 1.2 + k * 1.1, C[1] - R * .6, b.z - .3], [C[0] - .8 + k * 1.2 + rnd() * .5, C[1] + R * .3, b.z - 1.4 - rnd()], .08, K.char);
    for (let k = 0; k < 12; k++) { const x = C[0] + (rnd() - .5) * 2.6, y = b.y0 - .3 - rnd() * 1.1; if (inFootprint(cells, x, y, .2)) obox(M, x, y, -.02, rnd() * 3, .14 + rnd() * .22, .12 + rnd() * .18, .1 + rnd() * .28, .04, rnd() < .6 ? b.wall : K.wallD); }
  } else if (soft) {
    const b = soft, C = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    hole(C, Math.min(1.6, (b.x1 - b.x0) * .35), .8);
    for (let k = 0; k < 3; k++) M.hex8([[b.x0 + .3 + k, b.y0 + .2, 0], [b.x0 + 1.4 + k, b.y0 + .3, 0], [b.x0 + 1.2 + k, b.y1 - .4, .02], [b.x0 + .2 + k, b.y1 - .3, .02], [b.x0 + .3 + k, b.y0 + .2, .1], [b.x0 + 1.4 + k, b.y0 + .3, .12], [b.x0 + 1.2 + k, b.y1 - .4, .3 + rnd() * .4], [b.x0 + .2 + k, b.y1 - .3, .25]], k % 2 ? K.canvasD : K.char);   // slumped, scorched canvas
  } else if (br) {
    hole([br.centres[0], -br.W], 1.6, br.top - .2);   // a parapet run blown off
    for (let k = 0; k < 6; k++) obox(M, br.centres[0] + (rnd() - .5) * 2.4, -br.W + .7 + rnd() * .8, br.top - .14, rnd() * 3, .14 + rnd() * .16, .12, .12 + rnd() * .1, .03, K.stoneL);
  }
  const [sx, sy] = cells[(rnd() * cells.length) | 0];
  decal(M, [sx + (rnd() - .5) * 1.6, sy - 1.5 + (rnd() - .5), .02], [0, 0, 1], [1, 0, 0], BREACH, 1.4, 1.2, K.char, .01);   // scorched ground, in one of its hexes
}
/** Stage 2: no roof — jagged wall stumps, rubble heaps, charred beams; tents burnt to frames; a bridge's spans in the water. */
function ruin(M, K, B, rnd, cells) {
  for (const b of B) {
    if (b.kind === 'house') {
      const top = Math.min(b.z * .55, 2.6), t = .4, gap = (rnd() * 4) | 0;
      M.box(b.x0 - .05, b.x1 + .05, b.y0 - .05, b.y1 + .05, 0, .25, K.floor);
      [[b.x0, b.y0, b.x1, b.y0], [b.x1, b.y0, b.x1, b.y1], [b.x1, b.y1, b.x0, b.y1], [b.x0, b.y1, b.x0, b.y0]].forEach(([x0, y0, x1, y1], k) => {
        const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / .8)), hor = Math.abs(y1 - y0) < 1e-6;
        for (let i = 0; i < n; i++) {
          const u = (i + .5) / n, h = (k === gap ? .1 : .2) + top * Math.max(0, Math.sin(u * 3.1 + k) * .45 + .4 + (rnd() - .5) * .5);
          if (h < .3) continue;
          const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
          M.box(x - (hor ? len / n / 2 : t / 2), x + (hor ? len / n / 2 : t / 2), y - (hor ? t / 2 : len / n / 2), y + (hor ? t / 2 : len / n / 2), .2, .2 + h, b.wall);
        }
      });
      for (let k = 0, nk = Math.round(area(b) / 2.5); k < nk; k++) {
        const x = b.x0 + rnd() * (b.x1 - b.x0), y = b.y0 + rnd() * (b.y1 - b.y0), hp = (1 - Math.abs((x - (b.x0 + b.x1) / 2) / (b.x1 - b.x0)) * 1.6) * .5;
        obox(M, x, y, -.02, rnd() * 3, .18 + rnd() * .32, .15 + rnd() * .28, .15 + Math.max(0, hp) * rnd() + rnd() * .3, .05, rnd() < .55 ? b.wall : rnd() < .6 ? K.wallD : K.floor);
      }
      for (let k = 0; k < 3; k++) beam(M, [b.x0 + rnd() * (b.x1 - b.x0), b.y0 + rnd() * (b.y1 - b.y0), .2], [b.x0 + rnd() * (b.x1 - b.x0), b.y0 + rnd() * (b.y1 - b.y0), .5 + rnd() * 1.2], .09, K.char);
    } else if (b.kind === 'wall') {
      const len = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]), n = Math.max(1, Math.round(len / .7)), ang = Math.atan2(b.b[1] - b.a[1], b.b[0] - b.a[0]);
      for (let i = 0; i < n; i++) { const u = (i + .5) / n, h = b.h * (.15 + .5 * rnd()); obox(M, b.a[0] + (b.b[0] - b.a[0]) * u, b.a[1] + (b.b[1] - b.a[1]) * u, -.02, ang + (rnd() - .5) * .3, len / n / 2, .2 + rnd() * .15, h, .04, rnd() < .6 ? K.wall : K.stoneD); }
    } else if (b.kind === 'tent' || b.kind === 'net') {   // burnt down to a few poles and scorched cloth on the ground
      for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y1], [b.x1, b.y0]]) if (rnd() < .7) beam(M, [x, y, -.05], [x + (rnd() - .5) * .8, y + (rnd() - .5) * .8, .8 + rnd() * 1.4], .05, K.char);
      M.hex8([[b.x0, b.y0, 0], [b.x1, b.y0, 0], [b.x1, b.y1, 0], [b.x0, b.y1, 0], [b.x0 + .2, b.y0 + .2, .06], [b.x1 - .3, b.y0 + .1, .1], [b.x1 - .2, b.y1 - .3, .14], [b.x0 + .1, b.y1 - .2, .08]], K.char);
      for (let k = 0; k < 4; k++) crate(M, b.x0 + rnd() * (b.x1 - b.x0), b.y0 + rnd() * (b.y1 - b.y0), 0, rnd() * 3, .35, .28, .3 + rnd() * .2, K);
    } else if (b.kind === 'tower') {
      for (let k = 0; k < 3; k++) beam(M, [b.x - 1 + k, b.y - .5, .1], [b.x - 2.4 + k * .8, b.y + 2.2, .15], .08, K.char);
    } else if (b.kind === 'bridge') {   // the abutments stand; the spans lie broken in the riverbed
      for (const e of [-1, 1]) { const x0 = e * b.total / 2; M.box(Math.min(x0, e * b.L2), Math.max(x0, e * b.L2), -b.W, b.W, -.05, .5, K.stone); M.box(x0 - .6 * e - .3, x0 - .6 * e + .3, -b.W, b.W, -.05, b.top * .8, K.stoneD); }
      for (let k = 0; k < 9; k++) obox(M, (rnd() - .5) * b.total * .9, (rnd() - .5) * b.W * 1.6, -.3, rnd() * 3, .5 + rnd() * .7, .4 + rnd() * .5, .3 + rnd() * .5, .06, rnd() < .5 ? K.stone : K.stoneD);
    }
  }
  if (B.some(b => b.kind === 'bags')) for (const [a, c] of outerEdges(cells, .45)) for (let k = 0; k < 3; k++) { const u = rnd(); obox(M, a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, -.02, rnd() * 3, .31, .18, .24, .07, K.bag); }
}

/** A structure's mesh in the look's colour (`'#RRGGBB'`) on its footprint cells, in a state ('intact' | 'damaged' | 'ruin'), seeded by variant; null without a builder. */
export function structureMesh(id, colour, { cells = [[0, 0]], state = 'intact', v = 0, snow = 0 } = {}) {
  if (!STRUCTURES[id]) return null;
  let seed = 41 + v * 7919 + id.length * 131 + cells.length * 17;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let M = new Mesh(), K = spal(M, colour); const B = [];
  STRUCTURES[id](M, K, B, rnd, cells, v);
  if (state === 'damaged') damaged(M, K, B, rnd, cells);
  if (state === 'ruin') { M = new Mesh(); K = spal(M, colour); ruin(M, K, B, rnd, cells); }   // spal makes the same materials in the same order: B's indices hold
  if (snow > 0) snowOn(M, snow);
  return M;
}

// frame cache cap (oldest dropped first)
const FRAMES = 600;

/**
 * Structure sprites: a building (id, colour, footprint cells, state, v, snow) baked at its angle to 1°, the view's pitch and
 * the zoom's bake scale (props.js bakeScale), once, then scaled to the zoom. → { has(id), draw(ctx, id, colour, x, y,
 * { angle, cells, state, v, snow, scale, pitch, bake = true }) → false when there is no builder } (angle: degrees on screen,
 * the footprint's axis plus the view's yaw; (x, y): the footprint's middle on the ground; bake false: the nearest angle
 * already baked within 30° at any bake scale, or nothing).
 */
export function createStructureSprites(makeCanvas) {
  const meshes = new Map(), frames = new Map();
  return {
    has: id => !!STRUCTURES[id],
    draw(ctx, id, colour, x, y, { angle, cells = [[0, 0]], state = 'intact', v = 0, snow = 0, scale, pitch, bake = true }) {
      if (!STRUCTURES[id]) return false;
      const mk = `${id}|${colour}|${cells.flat().join(',')}|${state}|${v}|${snow}`, a = ((Math.round(angle) % 360) + 360) % 360;
      const want = bakeScale(scale), fk = (b, s) => `${mk}|${s}|${pitch}|${b}`;
      let f = frames.get(fk(want, a));
      for (const b of bake ? [] : [want, ...BAKES]) for (let d = 0; !f && d <= 30; d++) f = frames.get(fk(b, (a + d) % 360)) ?? frames.get(fk(b, (a + 360 - d) % 360));
      if (!f && !bake) return true;
      if (!f) {
        if (!meshes.has(mk)) meshes.set(mk, structureMesh(id, colour, { cells, state, v, snow }));
        f = Object.assign(bakeSprite(meshes.get(mk), { yaw: (a * Math.PI) / 180, pitch, scale: want, makeCanvas }), { scale: want });
        if (frames.size >= FRAMES) frames.delete(frames.keys().next().value);
        frames.set(fk(want, a), f);
      }
      const k = scale / f.scale;
      ctx.drawImage(f.canvas, x - f.ox * k, y - f.oy * k, f.canvas.width * k, f.canvas.height * k);
      return true;
    },
  };
}
