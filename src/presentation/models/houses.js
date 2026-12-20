// Italy and Ardennes houses (docs/terrain-asset-plan.md T8, §7): v214's Faymonville set (0710 v146) — plastered cottage
// and farmhouses, a two-storey farmhouse with its outside stair, a plank shed and boathouse, an open barn on stone pillars,
// a stone mill with a lean-to, a town house with quoins and a hip roof, the villa on a balustraded terrace — and a new
// village church (nave, apse, bell tower). The look's colour is the roof: terracotta in Italy, slate in the Ardennes.
// v214 built each at one fixed size; here each builds to fit its hexes (blocksOf) with v214's heights, its door on a hex's
// middle so what stands before it stays on the footprint. Roofs are laid in ~1.3 m tiles so a hit opens a hole in them
// (structures.js damage stages); every block is registered for those stages.
import { Mesh } from './bake.js';
import { obox, cylZ, beam, propMesh } from './props.js';
import { inFootprint, rowsOf, RECT, ARCH, DISC, decal, chBox } from './structure-parts.js';

const D = 1.95, ROW = 6.062;   // a block's half depth across its row (two hexes meet over a 4.04 m edge); rows of hexes 6.06 m apart
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const area = b => (b.x1 - b.x0) * (b.y1 - b.y0);

/**
 * A footprint (hex centres, model frame) as house blocks: `bands`, the solid band two neighbouring rows of hexes share
 * (offset rows tile it: up to ~10 m deep), and `strips`, each row's 3.9 m deep run along x that no band covers.
 */
export function blocksOf(cells) {
  const rows = rowsOf(cells), bands = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    const f = rows[i], b = rows[i + 1], x0 = Math.max(f.x0, b.x0) - 3.45, x1 = Math.min(f.x1, b.x1) + 3.45;
    if (Math.abs(b.y - f.y - ROW) < .2 && x1 - x0 > 3) bands.push({ x0, x1, y0: f.y - D, y1: b.y + D });
  }
  const strips = rows.flatMap(r => {
    let segs = [[r.x0 - 2.6, r.x1 + 2.6]];
    for (const b of bands) if (r.y > b.y0 && r.y < b.y1) segs = segs.flatMap(([a, c]) => [[a, Math.min(c, b.x0)], [Math.max(a, b.x1), c]]).filter(([a, c]) => c - a > 1.2);
    return segs.map(([x0, x1]) => ({ x0, x1, y0: r.y - D, y1: r.y + D }));
  });
  return { bands, strips };
}
/** The blocks, biggest first (the main house, then its wings). */
const pieces = cells => { const { bands, strips } = blocksOf(cells); return [...bands, ...strips].sort((p, q) => area(q) - area(p)); };
/** Where a block's front door goes: the middle of a hex on its front, nearest the block's middle. */
function doorAt(cells, b) {
  const front = cells.filter(c => c[1] > b.y0 - .5 && c[1] < b.y0 + 4.2 && c[0] > b.x0 + .6 && c[0] < b.x1 - .6);
  return front.length ? front.reduce((p, c) => (Math.abs(c[0] - (b.x0 + b.x1) / 2) < Math.abs(p[0] - (b.x0 + b.x1) / 2) ? c : p))[0] : (b.x0 + b.x1) / 2;
}

// ---------- v214 parts ----------
/**
 * A roof over walls x0…x1 × y0…y1 from eave z, rising `rise` to a ridge along the longer side (gable ends in `gable`) or
 * hipped all round, `ov` overhang: a height field laid in tiles (~1.3 m; a hip's creases run along tile diagonals), a
 * fascia under its edges and ridge tiles.
 */
function roof(M, x0, x1, y0, y1, z, rise, m, { hip = false, gable = null, ov = .35, along = x1 - x0 >= y1 - y0 ? 'x' : 'y' } = {}) {
  const sw = along === 'y', A = sw ? [y0, y1] : [x0, x1], Bc = sw ? [x0, x1] : [y0, y1], P = (a, b, h) => (sw ? [b, a, h] : [a, b, h]);
  const W2 = (Bc[1] - Bc[0]) / 2, mid = (Bc[0] + Bc[1]) / 2, run = W2 + ov, k = rise / W2, nb = run > 3.2 ? 3 : 2, s = run / nb;
  const H = (a, b) => z + k * Math.min(b - Bc[0], Bc[1] - b, hip ? Math.min(a - A[0], A[1] - a) : Infinity);
  const bs = Array.from({ length: 2 * nb + 1 }, (_, j) => Bc[0] - ov + j * s), a0 = A[0] - ov, a1 = A[1] + ov, len = a1 - a0;
  let as;
  if (hip && len > 2 * run + .5) {
    const m0 = a0 + run, m1 = a1 - run, n = Math.max(1, Math.round((m1 - m0) / 1.3));
    as = [...Array.from({ length: nb }, (_, i) => a0 + i * s), ...Array.from({ length: n + 1 }, (_, i) => m0 + (i * (m1 - m0)) / n), ...Array.from({ length: nb }, (_, i) => m1 + (i + 1) * s)];
  } else { const n = Math.max(2, Math.round(len / 1.3)); as = Array.from({ length: n + 1 }, (_, i) => a0 + (i * len) / n); }
  const tri = (p, q, r) => { let n = nrm(cross(sub(q, p), sub(r, p))); if (n[2] < 0) n = n.map(x => -x); M.tri(p, q, r, n, n, n, m); };
  const pt = (a, b) => P(a, b, H(a, b));
  for (let i = 0; i + 1 < as.length; i++) for (let j = 0; j + 1 < bs.length; j++) {
    const p00 = pt(as[i], bs[j]), p10 = pt(as[i + 1], bs[j]), p11 = pt(as[i + 1], bs[j + 1]), p01 = pt(as[i], bs[j + 1]);
    if (p00[2] + p11[2] >= p10[2] + p01[2]) { tri(p00, p10, p11); tri(p00, p11, p01); } else { tri(p00, p10, p01); tri(p10, p11, p01); }   // the diagonal along a crease
  }
  const inside = P((a0 + a1) / 2, mid, z - 1), edge = (p, q) => M.quad(p, q, [q[0], q[1], q[2] - .16], [p[0], p[1], p[2] - .16], m, inside);
  for (let i = 0; i + 1 < as.length; i++) { edge(pt(as[i], bs[0]), pt(as[i + 1], bs[0])); edge(pt(as[i], bs[2 * nb]), pt(as[i + 1], bs[2 * nb])); }
  for (let j = 0; j + 1 < bs.length; j++) { edge(pt(a0, bs[j]), pt(a0, bs[j + 1])); edge(pt(a1, bs[j]), pt(a1, bs[j + 1])); }
  const r0 = hip ? Math.min(a0 + run, (a0 + a1) / 2) : a0, r1 = hip ? Math.max(a1 - run, (a0 + a1) / 2) : a1;
  if (r1 - r0 > .3) { const p = P(r0, mid - .11, 0), q = P(r1, mid + .11, 0); M.box(Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1]), z + rise - .04, z + rise + .1, m); }   // ridge tiles
  if (gable != null && !hip) for (const [a, sg] of [[A[0], -1], [A[1], 1]]) { const n = P(sg, 0, 0); M.tri(P(a, Bc[0], z), P(a, Bc[1], z), P(a, mid, z + rise), n, n, n, gable); }
}
/** A one-sided lean-to roof over x0…x1 × y0…y1, high (zh) along x0 and low (zl) along x1, in tiles across y. */
function leanTo(M, x0, x1, y0, y1, zh, zl, m) {
  const n = Math.max(1, Math.round((y1 - y0) / 1.3));
  for (let j = 0; j < n; j++) { const a = y0 + ((y1 - y0) * j) / n, b = y0 + ((y1 - y0) * (j + 1)) / n; M.hex8([[x0, a, zh], [x1, a, zl], [x1, b, zl], [x0, b, zh], [x0, a, zh + .18], [x1, a, zl + .18], [x1, b, zl + .18], [x0, b, zh + .18]], m); }
}
/** v214's windows (frame, glass, shutters, stone sill) along a block's four faces, `floors` of fh from z0; the front (−y) door at x = door. */
function openings(M, K, b, { floors = 1, fh = 3, z0 = .3, step = 2.6, edge = 1.2, shutters = true, sill = false, door = null, arch = false } = {}) {
  const { x0, x1, y0, y1 } = b, F = { S: [[x0, y0], [x1, y0], [0, -1, 0]], N: [[x1, y1], [x0, y1], [0, 1, 0]], E: [[x1, y0], [x1, y1], [1, 0, 0]], W: [[x0, y1], [x0, y0], [-1, 0, 0]] };
  for (const [f, [a, c, n]] of Object.entries(F)) {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]), at = s => [a[0] + ((c[0] - a[0]) * s) / len, a[1] + ((c[1] - a[1]) * s) / len], along = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    if (len < 3) continue;
    const cnt = Math.max(1, Math.floor((len - 2 * edge) / step) + 1);
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < cnt; i++) {
      const s = cnt === 1 ? len / 2 : edge + (i * (len - 2 * edge)) / (cnt - 1), [x, y] = at(s), z = z0 + fl * fh + fh * .56;
      if (fl === 0 && f === 'S' && door != null && Math.abs(x - door) < 1.5) continue;
      decal(M, [x, y, z], n, [0, 0, 1], arch ? ARCH : RECT, .5, .78, K.frame, .03); decal(M, [x, y, z], n, [0, 0, 1], arch ? ARCH : RECT, .38, .64, K.glass, .05);
      if (shutters) for (const sd of [-1, 1]) decal(M, [x + along[0] * sd * .82, y + along[1] * sd * .82, z], n, [0, 0, 1], RECT, .3, .7, K.green, .04);
      if (sill) decal(M, [x, y, z - .78], n, [0, 0, 1], RECT, .58, .08, K.stoneL, .06);
    }
  }
  if (door != null) { decal(M, [door, y0, z0 + 1.15], [0, -1, 0], [0, 0, 1], arch ? ARCH : RECT, .62, 1.15, K.frame, .03); decal(M, [door, y0, z0 + 1.1], [0, -1, 0], [0, 0, 1], arch ? ARCH : RECT, .52, 1.08, K.door, .05); }
}
/** v214's quoins: alternating long and short dressed stones up the four corners to z1. */
function quoins(M, b, z1, m) {
  for (let z = .3, k = 0; z < z1 - .2; z += .55, k++) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const lx = k % 2 ? .75 : .45, ly = k % 2 ? .45 : .75;
    M.box(sx > 0 ? b.x1 - lx : b.x0 - .06, sx > 0 ? b.x1 + .06 : b.x0 + lx, sy > 0 ? b.y1 - ly : b.y0 - .06, sy > 0 ? b.y1 + .06 : b.y0 + ly, z, Math.min(z + .5, z1), m);
  }
}
const blob = (M, x, y, z, r, m, seg = 8) => M.lathe('z', [x, y, z], [[0, 0], [0, r * .55], [r * .45, r], [r * 1.05, r * .85], [r * 1.45, r * .35], [r * 1.55, 0]], seg, m);
/** Flower pots (terracotta, a shrub, red or violet blooms) and v214's iron-hooped barrels, each only where it stays on the footprint. */
function pots(M, K, rnd, cells, list) {
  for (const [x, y, fl] of list) {
    if (!inFootprint(cells, x, y, .1)) continue;
    cylZ(M, x, y, 0, .42, .24, K.pot, 10); blob(M, x, y, .38, .3, K.leaf, 7);
    if (fl) for (let k = 0; k < 3; k++) blob(M, x + (rnd() - .5) * .3, y + (rnd() - .5) * .3, .62, .1, fl === 1 ? K.bloomR : K.bloomV, 5);
  }
}
function barrel(M, K, cells, x, y) {
  if (!inFootprint(cells, x, y, .1)) return;
  M.lathe('z', [x, y, 0], [[0, 0], [0, .27], [.45, .33], [.9, .27], [.9, 0]], 10, K.plank); cylZ(M, x, y, .2, .25, .3, K.iron, 10); cylZ(M, x, y, .66, .71, .3, K.iron, 10);
}
const shrubs = (M, K, rnd, cells, x0, x1, y, n) => { for (let k = 0; k < n; k++) { const x = x0 + rnd() * (x1 - x0), r = .5 + rnd() * .3; if (inFootprint(cells, x, y, .45)) blob(M, x, y, 0, r, rnd() < .5 ? K.leaf : K.leafL, 7); } };
const lamp = (M, K, x, y, z = 0) => { cylZ(M, x, y, z, z + .45, .14, K.iron, 8); cylZ(M, x, y, z + .45, z + 3.2, .05, K.iron, 6); M.box(x - .17, x + .17, y - .17, y + .17, z + 3.2, z + 3.6, K.lampG); M.box(x - .22, x + .22, y - .22, y + .22, z + 3.6, z + 3.72, K.iron); };
/** A balustrade from a to b on a terrace at z (v214's turned balusters every 0.36 m under a rail), a gap of half-width g around x = 0 of the run. */
function balustrade(M, K, a, b, z, gap = 0, gx = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / .36)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i <= n; i++) { const [x, y] = at(i / n); if (gap && Math.abs(x - gx) < gap && Math.abs(b[1] - a[1]) < .1) continue; M.lathe('z', [x, y, z], [[0, 0], [0, .07], [.12, .09], [.3, .05], [.48, .1], [.62, .05], [.68, .07], [.68, 0]], 6, K.stoneL); }
  const rail = (p, q) => M.box(Math.min(p[0], q[0]) - .14, Math.max(p[0], q[0]) + .14, Math.min(p[1], q[1]) - .14, Math.max(p[1], q[1]) + .14, z + .68, z + .8, K.stoneL);
  if (gap && Math.abs(b[1] - a[1]) < .1) { rail(a, [gx - gap, a[1]]); rail([gx + gap, b[1]], b); } else rail(a, b);
}

// ---------- houses on one block b ----------
/** v214's plastered house (plasterHouse): plinth, walls, a tiled roof, shuttered windows on each floor, the door, a chimney, pots by the door, barrels, shrubs at the back. */
function house(M, K, B, rnd, cells, b, { eave, floors = 1, wall, hip = false, chim = true, decor = true, door = doorAt(cells, b) }) {
  const { x0, x1, y0, y1 } = b, L = x1 - x0, W = y1 - y0, W2 = Math.min(L, W) / 2, rise = W2 * (hip ? .62 : .72), xd = door;
  M.box(x0 - .08, x1 + .08, y0 - .08, y1 + .08, 0, .32, K.stoneW);
  M.box(x0, x1, y0, y1, .3, eave, wall);
  roof(M, x0, x1, y0, y1, eave, rise, K.wall, { hip, gable: wall });
  B.push({ kind: 'house', floor: K.fieldD, x0, x1, y0, y1, z: eave, wall });
  openings(M, K, b, { floors, fh: (eave - .3) / floors, door: xd });
  if (chim) { const cx = x0 + L * (xd > (x0 + x1) / 2 ? .25 : .75), cy = y0 + W * .6; M.box(cx - .4, cx + .4, cy - .4, cy + .4, eave + rise * .3, eave + rise + .9, K.stoneW); }
  if (!decor) return;
  pots(M, K, rnd, cells, [[xd - 1.1, y0 - .45, 1], [xd + 1.1, y0 - .45, 2]]);
  const xb = xd > (x0 + x1) / 2 ? x0 + .55 : x1 - .55; barrel(M, K, cells, xb, y0 - .5); barrel(M, K, cells, xb + (xb < xd ? .75 : -.75), y0 - .45);
  shrubs(M, K, rnd, cells, x0 + .8, x1 - .8, y1 + .55, Math.round(L / 3));
}
/** v214's plank shed: vertical battens on the front, a plank roof, the door; a woodpile at the far end when there is room. */
function shed(M, K, B, rnd, cells, b) {
  const pile = b.x1 - b.x0 > 4.2, s = { x0: b.x0 + .1, x1: b.x1 - (pile ? 1.4 : .1), y0: b.y0 + .25, y1: b.y1 - .25 }, eave = 2.5;
  M.box(s.x0, s.x1, s.y0, s.y1, 0, eave, K.plank);
  for (let x = s.x0 + .12; x < s.x1 - .05; x += .45) M.box(x - .03, x + .03, s.y0 - .03, s.y0, 0, eave, K.plankD);
  roof(M, s.x0, s.x1, s.y0, s.y1, eave, (Math.min(s.x1 - s.x0, s.y1 - s.y0) / 2) * .6, K.plankD, { gable: K.plank, ov: .3 });
  decal(M, [s.x0 + (s.x1 - s.x0) * .62, s.y0, 1.0], [0, -1, 0], [0, 0, 1], RECT, .5, 1.0, K.door, .05);
  B.push({ kind: 'house', floor: K.fieldD, ...s, z: eave, wall: K.plank });
  if (pile) for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - r; k++) M.lathe('y', [s.x1 + .45 + k * .3 + r * .15, s.y0 + .5, .15 + r * .26], [[0, 0], [0, .14], [1.5, .14], [1.5, 0]], 7, k % 2 ? K.woodD : K.wood);
}
/** v214's open barn: stone pillars, eave beams, a tiled roof with plank gables, hay bales and a cart under it. */
function barn(M, K, B, rnd, cells, b, v) {
  const { x0, x1, y0, y1 } = b, L = x1 - x0, W = y1 - y0, eave = 3.6, ax = L >= W, pillars = [];
  M.box(x0, x1, y0, y1, 0, .12, K.fieldD);
  const n = Math.max(1, Math.round(((ax ? L : W) - .6) / 3.8));
  for (let i = 0; i <= n; i++) for (const sd of [0, 1]) pillars.push(ax ? [x0 + .3 + (i * (L - .6)) / n, sd ? y1 - .3 : y0 + .3] : [sd ? x1 - .3 : x0 + .3, y0 + .3 + (i * (W - .6)) / n]);
  for (const [x, y] of pillars) M.box(x - .3, x + .3, y - .3, y + .3, 0, eave, K.stoneW);
  if (ax) for (const y of [y0 + .3, y1 - .3]) M.box(x0, x1, y - .25, y + .25, eave - .35, eave, K.plankD); else for (const x of [x0 + .3, x1 - .3]) M.box(x - .25, x + .25, y0, y1, eave - .35, eave, K.plankD);
  roof(M, x0, x1, y0, y1, eave, (Math.min(L, W) / 2) * .68, K.wall, { gable: K.plank });
  B.push({ kind: 'house', floor: K.fieldD, x0, x1, y0, y1, z: eave, wall: K.stoneW, open: true, pillars });
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (let k = 0; k < 6; k++) obox(M, x0 + 1.0 + (k % 3) * 1.25, cy - .65 + ((k / 3) | 0) * 1.25, 0, 0, .6, .55, .8, .06, K.hay);
  obox(M, x0 + 1.6, cy - .1, .8, 0, .6, .55, .8, .06, K.hay);
  if (L >= 7) M.add(propMesh('cart', '#7A6650', v), [1, 0, 0, 0, 1, 0, 0, 0, 1], [Math.min(cx + 1.2, x1 - 2.8), cy, 0]);
}
/** v214's stone mill: two floors of dark stone with quoins, sills, loading doors, a chimney, a lean-to on the far end. */
function mill(M, K, B, rnd, cells, b) {
  const lean = b.x1 - b.x0 >= 9 ? 3.2 : 0, m = { ...b, x1: b.x1 - lean }, eave = 6.2, L = m.x1 - m.x0, W2 = Math.min(L, b.y1 - b.y0) / 2, xd = doorAt(cells, m);
  M.box(b.x0 - .12, m.x1 + .12, b.y0 - .12, b.y1 + .12, 0, .5, K.fieldD);
  M.box(m.x0, m.x1, m.y0, m.y1, .45, eave, K.dstone);
  quoins(M, m, eave, K.field);
  roof(M, m.x0, m.x1, m.y0, m.y1, eave, W2 * .78, K.wall, { gable: K.dstone });
  B.push({ kind: 'house', floor: K.fieldD, ...m, z: eave, wall: K.dstone });
  openings(M, K, m, { floors: 2, fh: 2.8, z0: .45, step: 3, edge: 1.4, shutters: false, sill: true, door: xd });
  const xl = xd > (m.x0 + m.x1) / 2 ? xd - 2.1 : xd + 2.1; if (xl > m.x0 + 1.1 && xl < m.x1 - 1.1) decal(M, [xl, m.y0, 1.6], [0, -1, 0], [0, 0, 1], RECT, .9, 1.3, K.plankD, .06);   // loading doors
  const cx = m.x0 + L * .3; M.box(cx - .45, cx + .45, -.45 + (m.y0 + m.y1) / 2, .45 + (m.y0 + m.y1) / 2, eave + 1, eave + W2 * .78 + 1.2, K.dstone);
  if (lean) { const l = { x0: m.x1, x1: b.x1, y0: b.y0 + .45, y1: b.y1 - .45 }; M.box(l.x0, l.x1, l.y0, l.y1, 0, 3.0, K.dstone); leanTo(M, l.x0, l.x1 + .3, l.y0 - .3, l.y1 + .3, 4.0, 2.9, K.wallD); B.push({ kind: 'house', floor: K.fieldD, ...l, z: 3.0, wall: K.dstone }); }
  shrubs(M, K, rnd, cells, b.x0 + .8, b.x1 - .8, b.y1 + .6, 3);
}
/** v214's boathouse: a plank shed with a wide boat door on a deck, mooring posts. */
function boathouse(M, K, B, rnd, cells, b) {
  const { x0, x1, y0, y1 } = b, s = { x0: x0 + .3, x1: x1 - .3, y0: y0 + 1.0, y1: y1 - .2 }, eave = 2.7;
  M.box(x0, x1, y0, y1, 0, .14, K.plankD);
  for (let x = x0 + .1; x < x1; x += .3) M.box(x, x + .02, y0, y1, .14, .145, K.dark);   // gaps between the deck boards
  M.box(s.x0, s.x1, s.y0, s.y1, .14, eave, K.plank);
  for (let x = s.x0 + .12; x < s.x1 - .05; x += .45) M.box(x - .03, x + .03, s.y0 - .03, s.y0, .14, eave, K.plankD);
  roof(M, s.x0, s.x1, s.y0, s.y1, eave, ((s.y1 - s.y0) / 2) * .62, K.plankD, { gable: K.plank, ov: .3 });
  B.push({ kind: 'house', floor: K.fieldD, ...s, z: eave, wall: K.plank });
  const xd = doorAt(cells, s); decal(M, [xd, s.y0, 1.2], [0, -1, 0], [0, 0, 1], RECT, Math.min(1.6, (s.x1 - s.x0) * .3), 1.05, K.dark, .05);
  for (const x of [x0 + .25, x1 - .25]) cylZ(M, x, y0 + .25, 0, 1.0, .1, K.plankD, 6);
}
/** v214's town house (townHouse): dressed stone, a cornice, quoins, sills and shutters, a hip roof; the main block two floors with a porch canopy, chimneys and pots. */
function townHouse(M, K, B, rnd, cells, b, main) {
  const { x0, x1, y0, y1 } = b, L = x1 - x0, W = y1 - y0, eave = main ? 6.2 : 3.4, floors = main ? 2 : 1, rise = (Math.min(L, W) / 2) * .62, xd = main ? doorAt(cells, b) : null;
  M.box(x0 - .1, x1 + .1, y0 - .1, y1 + .1, 0, .45, K.stoneL);
  M.box(x0, x1, y0, y1, .4, eave, K.stoneW);
  M.box(x0 - .12, x1 + .12, y0 - .12, y1 + .12, eave - .3, eave, K.stoneL);   // cornice
  if (main) M.box(x0 - .07, x1 + .07, y0 - .07, y1 + .07, 3.3, 3.46, K.stoneL);   // string course
  quoins(M, b, eave - .3, K.stoneL);
  roof(M, x0, x1, y0, y1, eave, rise, K.wall, { hip: true });
  B.push({ kind: 'house', floor: K.fieldD, x0, x1, y0, y1, z: eave, wall: K.stoneW });
  openings(M, K, b, { floors, fh: (eave - .4) / floors, z0: .4, step: 2.4, edge: 1.3, sill: true, door: xd });
  if (!main) return;
  for (const f of [.25, .75]) { const cx = x0 + L * f, cy = (y0 + y1) / 2; M.box(cx - .4, cx + .4, cy - .4, cy + .4, eave + rise * .4, eave + rise + 1.0, K.stoneW); }
  M.box(xd - 1.5, xd + 1.5, y0 - 1.1, y0, 2.75, 2.9, K.wallD); for (const x of [xd - 1.35, xd + 1.35]) beam(M, [x, y0 - 1.0, 0], [x, y0 - 1.0, 2.75], .035, K.plankD);   // porch canopy
  pots(M, K, rnd, cells, [[xd - 2.2, y0 - .45, 1], [xd + 2.2, y0 - .45, 2]]);
}
/** v214's villa: dark stone, two floors, string course, cornice, quoins, a hip roof, chimneys; on a deep block a paved terrace in front with balustrades, steps and lamps. */
function villa(M, K, B, rnd, cells, b) {
  const { x0, x1, y0, y1 } = b, Dp = y1 - y0, L = x1 - x0, deep = Dp >= 8, z0 = deep ? .3 : 0;
  const h = deep ? { x0: x0 + Math.min(1.6, L * .12), x1: x1 - Math.min(1.6, L * .12), y0: y0 + Dp * .4, y1: y1 - .3 } : b, xd = doorAt(cells, b);   // the steps and the door on one hex's middle
  if (deep) {
    M.box(x0, x1, y0, y1, 0, .3, K.pave);
    B.push({ kind: 'terrace', x0, x1, y0, y1 });
    balustrade(M, K, [x0 + .2, y0 + .2], [x1 - .2, y0 + .2], .3, 1.6, xd);
    for (const x of [x0 + .2, x1 - .2]) balustrade(M, K, [x, y0 + .2], [x, h.y0 - .3], .3);
    for (let k = 0; k < 2; k++) M.box(xd - 1.5, xd + 1.5, y0 - .4 * (k + 1), y0 - .4 * k, 0, .2 - k * .1, K.pave);   // steps
    for (const x of [xd - 2.2, xd + 2.2]) lamp(M, K, x, y0 + .8, .3);
  }
  const eave = 7.3, W2 = Math.min(h.x1 - h.x0, h.y1 - h.y0) / 2, rise = W2 * .62;
  M.box(h.x0 - .12, h.x1 + .12, h.y0 - .12, h.y1 + .12, z0, z0 + .6, K.fieldD);
  M.box(h.x0, h.x1, h.y0, h.y1, z0 + .55, eave, K.dstone);
  M.box(h.x0 - .08, h.x1 + .08, h.y0 - .08, h.y1 + .08, 3.9, 4.08, K.stoneL);   // string course
  M.box(h.x0 - .16, h.x1 + .16, h.y0 - .16, h.y1 + .16, eave - .4, eave, K.stoneL);   // cornice
  quoins(M, h, eave - .4, K.stoneL);
  roof(M, h.x0, h.x1, h.y0, h.y1, eave, rise, K.wall, { hip: true, ov: .4 });
  B.push({ kind: 'house', floor: K.fieldD, ...h, z: eave, wall: K.dstone });
  openings(M, K, h, { floors: 2, fh: 3.3, z0: z0 + .6, step: 2.35, edge: 1.3, shutters: false, sill: true, door: xd });
  for (const f of [.2, .8]) { const cx = h.x0 + (h.x1 - h.x0) * f, cy = (h.y0 + h.y1) / 2; M.box(cx - .45, cx + .45, cy - .45, cy + .45, eave + rise * .4, eave + rise + 1.6, K.dstone); }
  pots(M, K, rnd, cells, [[xd - 1.6, h.y0 - .5, 2], [xd + 1.6, h.y0 - .5, 1], [h.x0 + .6, h.y0 - .5, 1], [h.x1 - .6, h.y0 - .5, 2]]);
}
/** A garden on a wing of the villa: cypresses (props.js) and potted shrubs. */
function garden(M, K, rnd, cells, b, v) {
  const n = Math.max(1, Math.round((b.x1 - b.x0) / 2.6));
  for (let i = 0; i < n; i++) { const x = b.x0 + ((i + .5) * (b.x1 - b.x0)) / n, y = (b.y0 + b.y1) / 2 + (i % 2 ? .6 : -.6); if (inFootprint(cells, x, y, .6)) M.add(propMesh('cypress', '#4A5A40', v + i), [1, 0, 0, 0, 1, 0, 0, 0, 1], [x, y, 0]); }
  pots(M, K, rnd, cells, [[b.x0 + .5, b.y0 + .5, 1], [b.x1 - .5, b.y0 + .5, 2]]);
}

// ---------- the church (new) ----------
/** Copy mesh S (built on M's materials) into M turned by `turn` quarter turns about z and moved by t. */
function put(M, S, turn, t) {
  const c = Math.round(Math.cos((turn * Math.PI) / 2)), s = Math.round(Math.sin((turn * Math.PI) / 2)), r = (v, i, o) => [c * v[i] - s * v[i + 1] + o[0], s * v[i] + c * v[i + 1] + o[1], v[i + 2] + o[2]];
  for (let j = 0; j < S.M.length; j++) { const i = j * 9; M.tri(r(S.P, i, t), r(S.P, i + 3, t), r(S.P, i + 6, t), r(S.N, i, [0, 0, 0]), r(S.N, i + 3, [0, 0, 0]), r(S.N, i + 6, [0, 0, 0]), S.M[j]); }
}
/** A village church: a stone nave under a tiled roof, its facade (arched door, rose window) on one end and a round apse on the other, tall arched side windows; a bell tower beside it (a wing of the footprint, else the back of the apse end's hex). */
function church(M, K, B, rnd, cells, b, wings) {
  const ax = b.x1 - b.x0 >= b.y1 - b.y0, L = ax ? b.x1 - b.x0 : b.y1 - b.y0, W = ax ? b.y1 - b.y0 : b.x1 - b.x0, c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0];
  const S = new Mesh(); S.mats = M.mats;
  const r = Math.min(1.3, W * .3), n0 = -L / 2 + r, n1 = L / 2, w = W / 2 - .3, eave = 4.6;   // local frame: the nave along x, its facade at +x
  S.box(n0 - .06, n1 + .06, -w - .06, w + .06, 0, .35, K.stoneL);
  S.box(n0, n1, -w, w, .3, eave, K.stoneW);
  roof(S, n0, n1, -w, w, eave, w * .55, K.wall, { gable: K.stoneW, along: 'x' });
  cylZ(S, n0, 0, 0, eave * .62, r, K.stoneW, 14); S.lathe('z', [n0, 0, eave * .62], [[0, r + .12], [.75, 0]], 14, K.wall);   // the apse, half in the nave
  S.box(n1 - .02, n1 + .12, -w - .1, w + .1, eave - .2, eave, K.stoneL);   // the facade's cornice
  decal(S, [n1, 0, 1.4], [1, 0, 0], [0, 0, 1], ARCH, .72, 1.4, K.stoneL, .03); decal(S, [n1, 0, 1.3], [1, 0, 0], [0, 0, 1], ARCH, .56, 1.25, K.door, .05);
  decal(S, [n1, 0, eave + .45], [1, 0, 0], [0, 0, 1], DISC, .55, .55, K.stoneL, .03); decal(S, [n1, 0, eave + .45], [1, 0, 0], [0, 0, 1], DISC, .4, .4, K.glass, .05);
  for (let x = n0 + 1.1; x < n1 - .7; x += 1.9) for (const sd of [-1, 1]) decal(S, [x, sd * w, 2.7], [0, sd, 0], [0, 0, 1], ARCH, .26, .75, K.glass, .04);
  const turn = ax ? 0 : -1, from = (x0, x1, y0, y1) => (ax ? { x0: x0 + c[0], x1: x1 + c[0], y0: y0 + c[1], y1: y1 + c[1] } : { x0: y0 + c[0], x1: y1 + c[0], y0: -x1 + c[1], y1: -x0 + c[1] });
  put(M, S, turn, c);
  B.push({ kind: 'house', floor: K.fieldD, ...from(n0, n1, -w, w), z: eave, wall: K.stoneW });
  // the bell tower: on the biggest wing, else at the back of the hex at the apse end
  const tw = 1.8, wing = wings[0], ap = ax ? [c[0] + n0, c[1]] : [c[0], c[1] - n0], cell = cells.reduce((p, q) => (Math.hypot(q[0] - ap[0], q[1] - ap[1]) < Math.hypot(p[0] - ap[0], p[1] - ap[1]) ? q : p));
  const [tx, ty] = wing ? [(wing.x0 + wing.x1) / 2, (wing.y0 + wing.y1) / 2] : [cell[0] - .4, cell[1] + 2.35], t = { x0: tx - tw / 2, x1: tx + tw / 2, y0: ty - tw / 2, y1: ty + tw / 2 }, top = 9.6;
  M.box(t.x0 - .08, t.x1 + .08, t.y0 - .08, t.y1 + .08, 0, .4, K.stoneL);
  M.box(t.x0, t.x1, t.y0, t.y1, .3, top, K.stoneW);
  for (const z of [3.6, 6.8]) M.box(t.x0 - .06, t.x1 + .06, t.y0 - .06, t.y1 + .06, z, z + .16, K.stoneL);
  M.box(t.x0 - .12, t.x1 + .12, t.y0 - .12, t.y1 + .12, top - .25, top, K.stoneL);
  for (const [n, p] of [[[0, -1, 0], [tx, t.y0]], [[0, 1, 0], [tx, t.y1]], [[1, 0, 0], [t.x1, ty]], [[-1, 0, 0], [t.x0, ty]]]) decal(M, [p[0], p[1], 8.4], n, [0, 0, 1], ARCH, .42, .75, K.dark, .03);   // the belfry
  chBox(M, t.x0 - .2, t.x1 + .2, t.y0 - .2, t.y1 + .2, top, top + 1.9, [tw / 2 + .12, tw / 2 + .12, tw / 2 + .12, tw / 2 + .12], K.wall);
  B.push({ kind: 'house', floor: K.fieldD, ...t, z: top, wall: K.stoneW, tower: true });
}

// ---------- builders (M, K, B, rnd, cells, v): the main house on the biggest block, wings on the rest ----------
const each = fn => (M, K, B, rnd, cells, v) => pieces(cells).forEach((b, i) => fn(M, K, B, rnd, cells, b, v, i));
export const HOUSES = {
  cottage: each((M, K, B, rnd, cells, b, v, i) => house(M, K, B, rnd, cells, b, { eave: 3.3, wall: (v + i) % 3 === 1 ? K.cream : K.plaster, decor: !i })),
  shed: each((M, K, B, rnd, cells, b) => shed(M, K, B, rnd, cells, b)),
  farm: each((M, K, B, rnd, cells, b, v, i) => house(M, K, B, rnd, cells, b, { eave: i ? 3.2 : 3.9, wall: (v + i) % 2 ? K.cream : K.plaster, chim: !i, decor: !i })),
  farm2: each((M, K, B, rnd, cells, b, v, i) => {   // two floors, whitewashed, the outside stair up to the upper door
    const sx = doorAt(cells, b);   // the stair climbs to a landing over this hex's middle; the ground-floor door beside it
    house(M, K, B, rnd, cells, b, { eave: i ? 3.4 : 6.4, floors: i ? 1 : 2, wall: i ? K.cream : K.white, chim: !i, decor: !i, ...(i ? {} : { door: sx + 1.7 }) });
    if (i) return;
    for (let k = 0; k < 8; k++) M.box(sx - 2.4 + k * .32, sx - 2.06 + k * .32, b.y0 - .95, b.y0, 0, .4 * (k + 1), K.stoneW);
    M.box(sx + .16, sx + .96, b.y0 - .95, b.y0, 2.9, 3.2, K.stoneW); decal(M, [sx + .56, b.y0, 4.4], [0, -1, 0], [0, 0, 1], RECT, .5, 1.05, K.door, .06);   // the landing and upper door
  }),
  barn: each((M, K, B, rnd, cells, b, v, i) => (i ? shed(M, K, B, rnd, cells, b) : barn(M, K, B, rnd, cells, b, v))),
  mill: each((M, K, B, rnd, cells, b, v, i) => (i ? shed(M, K, B, rnd, cells, b) : mill(M, K, B, rnd, cells, b))),
  boathouse: each((M, K, B, rnd, cells, b) => boathouse(M, K, B, rnd, cells, b)),
  town: each((M, K, B, rnd, cells, b, v, i) => townHouse(M, K, B, rnd, cells, b, !i)),
  villa: each((M, K, B, rnd, cells, b, v, i) => (i ? garden(M, K, rnd, cells, b, v) : villa(M, K, B, rnd, cells, b))),
  church(M, K, B, rnd, cells) { const [main, ...wings] = pieces(cells); church(M, K, B, rnd, cells, main, wings); },
};
