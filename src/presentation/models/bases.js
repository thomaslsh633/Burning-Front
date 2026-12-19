// Faction base buildings (docs/terrain-asset-plan.md T6 batch 2, §7): v214's tier buildings (0590 v133) — Wehrmacht
// poured-concrete blockhouses with battered walls, sandbag parapets, camouflage nets, red banners and Balkenkreuze; US
// canvas tents, a Quonset hut and a steel-framed tank shed with white stars — and new British ones (a Nissen hut HQ and
// depot). v214 built each one for a single hex in its own frame (x front, 7–11 m across); `fitted` turns it to face −y
// like every structure here, scales it down (never up) until it sits inside its footprint, moves it to where it fits
// best, and puts a net or a tent with stores on each hex it leaves bare. A builder registers its blocks, tents and nets
// for the damage stages (structures.js) in v214's frame; `fitted` moves them with the mesh.
import { obox, beam, cylZ } from './props.js';
import { inFootprint, RECT, chBox, decal, bags, net, tent, tower, crate, drum, tyre, euro, balken, usStar, banner, onFront, onSide, cylX, cylY, extX } from './structure-parts.js';

const bm = (M, a, b, w, m) => beam(M, a, b, w / 2, m);   // v214's beam takes the full width
const ring = pts => [...pts, pts[0]];

/** A battered concrete block whose roof is ~1.4 m slabs (a hit opens a hole in it), registered for the damage stages. */
function blockhouse(M, K, B, x0, x1, y0, y1, z0, z1, k, m = K.con) {
  const b = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], t = [[x0 + k[0], y0 + k[2], z1], [x1 - k[1], y0 + k[2], z1], [x1 - k[1], y1 - k[3], z1], [x0 + k[0], y1 - k[3], z1]];
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; M.quad(b[i], b[j], t[j], t[i], m, c); }
  const [tx0, ty0] = t[0], [tx1, ty1] = t[2], nx = Math.max(1, Math.round((tx1 - tx0) / 1.4)), ny = Math.max(1, Math.round((ty1 - ty0) / 1.4));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) M.box(tx0 + ((tx1 - tx0) * i) / nx, tx0 + ((tx1 - tx0) * (i + 1)) / nx, ty0 + ((ty1 - ty0) * j) / ny, ty0 + ((ty1 - ty0) * (j + 1)) / ny, z1 - .2, z1, m);
  // mid-height outline (the breach sits on the wall); a hit takes the roof slabs and what lies on them, not the storey above
  B.push({ kind: 'house', x0: x0 + k[0] / 2, x1: x1 - k[1] / 2, y0: y0 + k[2] / 2, y1: y1 - k[3] / 2, z: z1, zMax: z1 + .35, wall: m });
}
/** A Quonset / Nissen hut: a half-round shell along x in segments (a hit opens one), end walls in `endM`. */
function hut(M, K, B, x0, x1, r, shell, endM) {
  const arc = Array.from({ length: 13 }, (_, k) => { const a = (Math.PI * k) / 12; return [-Math.cos(a) * r, Math.sin(a) * r]; }), n = Math.max(1, Math.round((x1 - x0) / 1.6));
  for (let i = 0; i < n; i++) extX(M, arc, x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n, shell, endM);
  B.push({ kind: 'tent', x0, x1, y0: -r, y1: r, z: r });
}
/** Stores on a bare hex of the footprint: a net over crates and drums (Wehrmacht, British) or a small tent (US). */
function annex(M, K, B, rnd, x, y, us) {
  if (us) { tent(M, x, y, 3.2, 2.4, 1.0, 1.4, euro(K), 0, .4); B.push({ kind: 'tent', x0: x - 1.6, x1: x + 1.6, y0: y - 1.2, y1: y + 1.2, z: 2.4 }); crate(M, x + 2.1, y - .9, 0, .2, .45, .35, .5, K); return; }
  net(M, rnd, x - 2.1, x + 2.1, y - 1.6, y + 1.6, 2.6, .4, euro(K)); B.push({ kind: 'net', x0: x - 2.1, x1: x + 2.1, y0: y - 1.6, y1: y + 1.6, z: 2.6 });
  for (let k = 0; k < 4; k++) crate(M, x - 1.1 + (k % 2) * 1.0, y - .5 + ((k / 2) | 0) * .8, 0, (rnd() - .5) * .3, .42, .34, .5, K);
  drum(M, x + 1.3, y + .9, K, true); drum(M, x + 1.4, y + .2, K, false);
}

// convex hull of plan points (monotone chain)
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
  for (const q of p) { while (lo.length > 1 && x(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length > 1 && x(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
const inside = (poly, [x, y]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };

/** v214 builder (M, K, B, rnd) → a structure builder fitted to its footprint; us: a bare hex gets a tent instead of a net. */
function fitted(build, us = false) {
  return (M, K, B, rnd, cells) => {
    const t0 = M.M.length, b0 = B.length;
    build(M, K, B, rnd);
    const pts = []; for (let i = t0 * 9; i < M.P.length; i += 3) pts.push([M.P[i + 1], -M.P[i]]);   // turned: v214's front (+x) to −y
    const H = hull(pts), edge = H.flatMap((a, i) => { const b = H[(i + 1) % H.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .3); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
    // 0.1 m clear of the footprint's outline (a margin per hex would cut gaps along the seams between its own hexes)
    const on = (x, y) => [[0, 0], [.1, 0], [-.1, 0], [0, .1], [0, -.1]].every(([dx, dy]) => inFootprint(cells, x + dx, y + dy));
    const fits = (s, o) => edge.every(([x, y]) => on(o[0] + s * x, o[1] + s * y));
    const at = [[0, 0], ...cells, ...cells.flatMap((a, i) => cells.slice(i + 1).map(b => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]))];
    let s = .35, o = [0, 0];
    for (const c of at) {
      if (!fits(.35, c)) continue;
      let lo = .35, hi = 1;
      if (fits(1, c)) lo = 1; else for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (fits(mid, c)) lo = mid; else hi = mid; }
      if (lo > s + 1e-3) { s = lo; o = c; }
    }
    // shortcut: the plan outline is the convex hull, so a footprint's notches count as covered; fine for v214's compact buildings
    const P = M.P, N = M.N;
    for (let i = t0 * 9; i < P.length; i += 3) { const x = P[i], y = P[i + 1]; P[i] = o[0] + s * y; P[i + 1] = o[1] - s * x; P[i + 2] *= s; const nx = N[i]; N[i] = N[i + 1]; N[i + 1] = -nx; }
    for (const b of B.slice(b0)) {
      if (b.kind === 'tower') { const { x, y } = b; Object.assign(b, { x: o[0] + s * y, y: o[1] - s * x, z: b.z * s }); continue; }
      if (b.x0 === undefined) continue;
      const { x0, x1, y0, y1 } = b; Object.assign(b, { x0: o[0] + s * y0, x1: o[0] + s * y1, y0: o[1] - s * x1, y1: o[1] - s * x0, z: b.z * s, ...(b.zMax ? { zMax: b.zMax * s } : {}) });
    }
    // a hex the building hardly touches gets stores, on its far side
    const placed = H.map(([x, y]) => [o[0] + s * x, o[1] + s * y]), probe = [[0, 0], ...Array.from({ length: 12 }, (_, k) => [Math.cos((k * Math.PI) / 6) * (k % 2 ? 2.8 : 1.6), Math.sin((k * Math.PI) / 6) * (k % 2 ? 2.8 : 1.6)])];
    for (const [x, y] of cells) {
      if (probe.filter(([dx, dy]) => inside(placed, [x + dx, y + dy])).length > 2) continue;
      const d = Math.hypot(x - o[0], y - o[1]), push = d > .1 ? Math.min(1, Math.max(0, 5.2 - d)) / d : 0;
      annex(M, K, B, rnd, x + (x - o[0]) * push, y + (y - o[1]) * push, us);
    }
  };
}

// ================= Wehrmacht (v214 0590 DE) =================
const DE = {
  hq(M, K, B, rnd) {   // a two-storey command blockhouse, round bastion, mast and dish
    M.box(-5.4, 5.0, -4.5, 4.5, 0, .25, K.conD);
    blockhouse(M, K, B, -5, 3.4, -4, 4, .25, 4.2, [.5, .9, .6, .6]);
    M.lathe('z', [2.1, -2.75, .25], [[0, 0], [0, 1.85], [3.5, 1.85], [3.9, 1.45], [3.9, 0]], 18, K.con);   // round bastion, front right
    for (const a of [-.65, -.2, .25]) obox(M, 2.1 + 1.88 * Math.cos(a), -2.75 + 1.88 * Math.sin(a), 2.5, a, .07, .34, .22, 0, K.dark);   // embrasures
    chBox(M, -4.2, 1.2, -2.6, 3.0, 4.2, 6.2, [.25, .35, .25, .25], K.conL);   // upper block
    M.box(-3.1, -2.0, .8, 1.9, 6.15, 6.45, K.steel); M.box(-1.0, -.2, -2.1, -1.4, 6.15, 6.6, K.conD);   // hatch · vent
    const [dc, dn] = onFront(3.4, .25, 4.2, .9, 1.2, 1.6); decal(M, dc, dn, [0, 0, 1], RECT, 1.05, 1.35, K.dark, .03);
    decal(M, [dc[0] + .02, dc[1] + .5, dc[2] - .1], dn, [0, 0, 1], RECT, .45, 1.15, K.steel, .06);
    M.box(2.95, 3.8, 2.25, 2.7, .25, 3.15, K.conL); M.box(2.95, 3.8, -.3, .15, .25, 3.15, K.conL); M.box(2.85, 3.85, -.35, 2.75, 2.95, 3.4, K.conL);   // pilasters, lintel
    for (let k = 0; k < 3; k++) M.box(3.8 + k * .38, 4.2 + k * .38, -.2, 2.6, 0, .25 - k * .08 + .02, K.conD);   // steps
    { const [c, n] = onFront(1.2, 4.2, 6.2, .35, .3, 5.15); banner(M, c, n, 1.3, 1.75, K); }
    for (const sd of [-1, 1]) { const [c, n] = onSide(4, .25, 4.2, .6, -2.3, 2.3, sd); balken(M, c, n, [0, 0, 1], 1.15, K); }
    bags(M, rnd, [[2.4, -.9], [2.4, 3.3], [-.4, 3.3]], 2, K.bag, 4.2);
    bags(M, rnd, [[4.6, -.6], [4.6, -2.0], [4.0, -2.6]], 3, K.bag, .25);
    cylZ(M, -3.4, -2.0, 6.2, 12.0, .07, K.steel, 6); bm(M, [-3.4, -2.75, 10.6], [-3.4, -1.25, 10.6], .06, K.steel); bm(M, [-3.4, -2.5, 9.4], [-3.4, -1.5, 9.4], .06, K.steel);
    cylZ(M, -1.7, 2.2, 6.2, 6.9, .08, K.steel, 6); M.lathe('x', [-1.85, 2.2, 7.1], [[0, 0], [0, .06], [.22, .62], [.27, .66], [.3, .66], [.08, 0]], 16, K.conL);
    crate(M, 4.3, -3.9, .25, .3, .55, .4, .55, K); crate(M, 4.6, -3.2, .25, -.2, .45, .35, .5, K); drum(M, -5.0, -3.9, K, true, .25); drum(M, -4.4, -4.1, K, false, .25);
    B.push({ kind: 'bags' });
  },
  barracks(M, K, B, rnd) {   // infantry company: a blockhouse under a net, an observation cupola, a lean-to store
    M.box(-4.0, 3.6, -3.6, 3.6, 0, .2, K.conD);
    blockhouse(M, K, B, -3.6, 2.8, -3.2, 3.2, .2, 3.1, [.35, .55, .4, .4]);
    bags(M, rnd, ring([[2.15, -2.7], [2.15, 2.7], [-3.15, 2.7], [-3.15, -2.7]]), 2, K.bag, 3.1);
    net(M, rnd, -3.7, -.2, -3.4, 3.4, 4.25, .55, euro(K));
    cylZ(M, 1.0, -1.2, 3.1, 3.85, .8, K.conL, 16); obox(M, 1.82, -1.2, 3.45, 0, .05, .45, .14, 0, K.dark);   // observation cupola
    const [dc, dn] = onFront(2.8, .2, 3.1, .55, .7, 1.25); decal(M, dc, dn, [0, 0, 1], RECT, .85, 1.05, K.dark, .03);
    M.box(2.5, 3.2, 1.6, 1.95, .2, 2.55, K.conL); M.box(2.5, 3.2, -.55, -.2, .2, 2.55, K.conL); M.box(2.45, 3.25, -.6, 2.0, 2.35, 2.75, K.conL);
    for (let k = 0; k < 2; k++) M.box(3.2 + k * .4, 3.6 + k * .4, -.3, 1.7, 0, .2 - k * .08 + .02, K.conD);
    chBox(M, -1.8, 1.2, -4.7, -3.2, .2, 1.8, [.15, .15, .35, 0], K.conD);   // lean-to store
    { const [c, n] = onSide(3.2, .2, 3.1, .4, -1.2, 1.7, 1); balken(M, c, n, [0, 0, 1], 1.0, K); }
    { const [c, n] = onSide(3.2, .2, 3.1, .4, -.3, 2.45, -1); balken(M, c, n, [0, 0, 1], .52, K); }
    { const [c, n] = onFront(2.8, .2, 3.1, .55, -1.9, 1.9); banner(M, c, n, .95, 1.35, K); }
    crate(M, 3.5, -2.6, 0, .4, .5, .38, .5, K); crate(M, 3.1, -3.4, 0, -.3, .45, .32, .45, K); crate(M, 3.4, -2.55, .5, .2, .38, .3, .38, K);
    B.push({ kind: 'bags' });
  },
  motor_pool(M, K, B) {   // Panzergrenadier company: a steel cage gate, a fuel tank on cradles, tyres
    M.box(-4.3, 3.6, -3.4, 3.8, 0, .2, K.conD);
    blockhouse(M, K, B, -4, 3.0, -3.0, 3.4, .2, 3.6, [.4, .42, .5, .5]);
    chBox(M, -3.6, .6, -2.5, 1.4, 3.6, 4.45, [.12, .12, .12, .12], K.conL);
    for (const [x, y] of [[-3.5, -2.4], [.5, -2.4], [.5, 1.3], [-3.5, 1.3]]) bm(M, [x, y, 4.45], [x, y, 5.3], .08, K.steel);
    bm(M, [-3.5, -2.4, 5.3], [.5, -2.4, 5.3], .08, K.steel); bm(M, [.5, -2.4, 5.3], [.5, 1.3, 5.3], .08, K.steel); bm(M, [-3.5, 1.3, 5.3], [.5, 1.3, 5.3], .08, K.steel);
    const z0 = .2, z1 = 3.6, ins = .42, gy = .2, gw = 1.55;
    { const [c, n] = onFront(3.0, z0, z1, ins, gy, 1.55); decal(M, c, n, [0, 0, 1], RECT, gw, 1.35, K.dark, .03); }
    for (let y = gy - gw + .15; y <= gy + gw - .1; y += .32) bm(M, [3.05, y, z0], [3.05 - (ins * 2.75) / 3.4, y, 2.95], .07, K.steel);
    for (const z of [.75, 1.6, 2.45]) bm(M, [3.05 - (ins * (z - z0)) / 3.4 + .02, gy - gw, z], [3.05 - (ins * (z - z0)) / 3.4 + .02, gy + gw, z], .07, K.steel);
    M.box(2.55, 3.25, gy + gw, gy + gw + .45, .2, 3.25, K.conL); M.box(2.55, 3.25, gy - gw - .45, gy - gw, .2, 3.25, K.conL);
    cylX(M, -2.4, .4, -4.0, 1.05, .8, K.rust, 18); M.box(-2.0, -1.7, -4.6, -3.4, 0, .5, K.woodD); M.box(-.3, 0, -4.6, -3.4, 0, .5, K.woodD); cylZ(M, -1.0, -4.0, 1.8, 2.05, .16, K.steel, 8);
    for (let k = 0; k < 4; k++) tyre(M, 2.7, -3.7, k * .27, K); for (let k = 0; k < 2; k++) tyre(M, 3.6, -2.7, k * .27, K); tyre(M, 3.85, -3.55, 0, K);
    crate(M, 3.6, 3.0, 0, .3, .5, .4, .55, K); drum(M, -4.4, 3.2, K, true); drum(M, -4.6, 2.5, K, false);
    for (const sd of [-1, 1]) { const [c, n] = onSide(sd > 0 ? 3.4 : 3.0, .2, 3.6, .5, -1.7, 2.0, sd); balken(M, c, n, [0, 0, 1], .95, K); }
    { const [c, n] = onFront(.6, 3.6, 4.45, .12, -.55, 4.02); balken(M, c, n, [0, 0, 1], .36, K); }
  },
  air_coy(M, K, B, rnd) {   // Luftwaffe company: a rounded wing under a net, a crane with a crate on its hook
    M.box(-4.0, 3.2, -3.6, 3.9, 0, .2, K.conD);
    blockhouse(M, K, B, -3.4, 2.6, -1.0, 3.4, .2, 3.4, [.3, .45, 0, .4]);
    extX(M, [[-1, .2], [-3.1, .2], [-3.3, .9], [-3.2, 1.75], [-2.8, 2.45], [-2.1, 3.0], [-1.25, 3.3], [-1, 3.32]], -3.2, 2.3, K.con);
    net(M, rnd, -3.8, 1.4, -3.4, 3.8, 4.3, .5, euro(K));
    const [dc, dn] = onFront(2.6, .2, 3.4, .45, 1.4, 1.2); decal(M, dc, dn, [0, 0, 1], RECT, .8, 1.0, K.dark, .03);
    M.box(2.3, 3.0, 2.35, 2.7, .2, 2.5, K.conL); M.box(2.3, 3.0, .1, .45, .2, 2.5, K.conL);
    cylZ(M, 2.2, -2.7, .2, 4.8, .14, K.steel, 8); bm(M, [2.2, -2.7, 4.55], [4.3, -1.35, 3.85], .14, K.steel); bm(M, [2.2, -2.7, 2.6], [3.25, -2.02, 4.2], .08, K.steel);
    bm(M, [4.3, -1.35, 3.85], [4.3, -1.35, 1.95], .03, K.black); crate(M, 4.3, -1.35, 1.35, .2, .45, .35, .65, K);
    crate(M, 3.3, 1.7, 0, .1, .55, .45, .6, K); crate(M, 3.25, 1.75, .6, .3, .42, .36, .5, K); crate(M, 3.6, 2.7, 0, -.4, .4, .35, .45, K);
    for (let k = 0; k < 3; k++) tyre(M, -3.9, -3.0, k * .27, K); drum(M, 3.2, -3.3, K, false); drum(M, 3.8, -2.9, K, true);
    { const [c, n] = onSide(3.4, .2, 3.4, .4, -1.0, 1.9, 1); balken(M, c, n, [0, 0, 1], 1.0, K); }
    { const [c, n] = onFront(2.6, .2, 3.4, .45, -.2, 2.2); banner(M, c, n, .85, 1.3, K); }
    balken(M, [-1.0, -3.22, 1.75], [0, -1, .2], [0, 0, 1], .62, K, .07);
  },
  tank_depot(M, K, B) {   // armour company: a loaf-section hall, a big gate, red pipes, roof plant
    M.box(-5.2, 4.6, -4.6, 4.6, 0, .2, K.conD);
    const loaf = [[-4.2, .2], [4.2, .2], [4.2, 3.4], [3.8, 4.4], [2.8, 5.0], [-2.8, 5.0], [-3.8, 4.4], [-4.2, 3.4]];
    for (let i = 0; i < 5; i++) extX(M, loaf, -4.8 + i * 1.68, -4.8 + (i + 1) * 1.68, K.con);   // in bays: a hit opens one
    B.push({ kind: 'house', x0: -4.8, x1: 3.6, y0: -4.2, y1: 4.2, z: 5.0, zMax: 5.4, wall: K.con });
    M.box(3.6, 4.35, -3.75, -2.65, .2, 4.75, K.conL); M.box(3.6, 4.35, 2.65, 3.75, .2, 4.75, K.conL); M.box(3.6, 4.35, -3.75, 3.75, 3.75, 4.75, K.conL);
    decal(M, [3.6, 0, 1.95], [1, 0, 0], [0, 0, 1], RECT, 2.65, 1.78, K.dark, .02);
    M.box(3.62, 3.82, .9, 2.62, .2, 3.72, K.steel); for (let y = 1.1; y < 2.6; y += .42) M.box(3.82, 3.88, y, y + .08, .3, 3.6, K.dark);
    bm(M, [4.4, -3.75, 3.6], [4.4, 3.75, 3.6], .1, K.steel);
    balken(M, [4.35, 0, 4.25], [1, 0, 0], [0, 0, 1], .42, K, .02);
    for (const sd of [-1, 1]) {
      cylX(M, -4.6, 3.3, sd * 4.32, 1.15, .12, K.pipe, 8); cylZ(M, -4.0, sd * 4.32, 1.15, 3.6, .12, K.pipe, 8); cylZ(M, 2.4, sd * 4.32, .2, 1.15, .1, K.pipe, 8);
      balken(M, [-1.1, sd * 4.2, 2.35], [0, sd, 0], [0, 0, 1], 1.15, K);
    }
    M.box(-3.4, -.6, -1.6, 1.6, 5.0, 5.95, K.conL); for (let k = 0; k < 3; k++) M.box(-3.1 + k * .9, -2.5 + k * .9, -1.62, -1.55, 5.2, 5.75, K.dark);
    cylZ(M, .6, 1.2, 5.0, 6.3, .3, K.steel, 10); cylZ(M, .6, 1.2, 6.3, 6.45, .38, K.steel, 10);
    M.box(-5.6, -4.8, -3.0, -1.6, 0, 1.4, K.olive); drum(M, -5.3, 1.8, K, true); drum(M, -5.6, 2.5, K, false); crate(M, 4.9, -4.0, 0, .2, .45, .35, .5, K);
  },
};

// ================= US Army (v214 0590 US) =================
const US = {
  hq(M, K, B, rnd) {   // a hip-roofed command tent with a porch, sandbag walls, a side tent, a watchtower
    const E = euro(K);
    tent(M, -.4, .3, 6.8, 6.4, 1.7, 3.5, E, 2.3, 1.05); B.push({ kind: 'tent', x0: -3.8, x1: 3.0, y0: -2.9, y1: 3.5, z: 5.2 });
    usStar(M, [-.4 + 3.4 + .18 - 2.3 * .5, .3, 1.7 + 3.5 * .5], [3.5, 0, 2.3], [0, 0, 1], .72, K);
    for (const y of [.9, -.3]) M.box(4.1, 4.3, y + .2, y + .4, 0, 2.4, K.wood);
    M.box(3.0, 4.35, -.35, 1.45, 2.35, 2.5, K.ocanvasL); M.box(4.0, 4.4, -.5, 1.5, 0, .18, K.woodD);   // porch
    bags(M, rnd, [[-3.5, -3.6], [4.2, -3.6], [5.0, -2.8], [5.0, -1.0]], 3, K.bag);
    bags(M, rnd, [[5.0, 1.6], [5.0, 3.3], [3.8, 4.2]], 3, K.bag);
    tent(M, -4.6, -2.0, 2.4, 3.0, .9, 1.4, E); B.push({ kind: 'tent', x0: -5.8, x1: -3.4, y0: -3.5, y1: -.5, z: 2.3 });
    tower(M, -4.4, 3.6, 6.2, E); B.push({ kind: 'tower', x: -4.4, y: 3.6, z: 8.8 });
    crate(M, 3.6, -2.7, 0, .2, .5, .38, .5, K); crate(M, 3.0, -2.9, 0, -.3, .42, .34, .45, K);
    B.push({ kind: 'bags' });
  },
  barracks(M, K, B, rnd) {   // two squad tents, sandbags, a washing line
    tent(M, .4, 1.7, 6.2, 3.4, 1.2, 2.0, euro(K), 0, .7); B.push({ kind: 'tent', x0: -2.7, x1: 3.5, y0: 0, y1: 3.4, z: 3.2 });
    tent(M, -.6, -2.1, 5.2, 3.0, 1.1, 1.8, { ...euro(K), canvas: K.ocanvasL, canvasD: K.ocanvas }, 0, .62); B.push({ kind: 'tent', x0: -3.2, x1: 2.0, y0: -3.6, y1: -.6, z: 2.9 });
    bags(M, rnd, [[4.3, -3.8], [4.3, -.4]], 2, K.bag); bags(M, rnd, [[4.3, .6], [4.3, 3.4]], 2, K.bag);
    crate(M, -3.6, -.1, 0, .1, .5, .4, .55, K); crate(M, -3.0, -.25, 0, -.2, .42, .34, .45, K); drum(M, 3.5, -.1, K, false);
    for (const [x, y] of [[-3.4, 3.6], [3.0, 3.8]]) cylZ(M, x, y, 0, 1.65, .04, K.woodD, 5);
    bm(M, [-3.4, 3.6, 1.6], [3.0, 3.8, 1.6], .03, K.black);   // washing line on two posts
    B.push({ kind: 'bags' });
  },
  support_center(M, K, B, rnd) {   // a Quonset canvas hut
    hut(M, K, B, -3.6, 3.0, 2.55, K.ocanvas, K.ocanvasD);
    decal(M, [3.0, 0, .95], [1, 0, 0], [0, 0, 1], RECT, .6, .95, K.dark, .02); usStar(M, [3.0, 0, 2.05], [1, 0, 0], [0, 0, 1], .38, K, .02);
    for (const sd of [-1, 1]) { const a = .9; usStar(M, [-.4, sd * Math.cos(a) * 2.55, Math.sin(a) * 2.55], [0, sd * Math.cos(a), Math.sin(a)], [0, 0, 1], .62, K, .1); }
    bags(M, rnd, [[-3.3, -2.85], [2.8, -2.85]], 2, K.bag); bags(M, rnd, [[-3.3, 2.85], [2.8, 2.85]], 2, K.bag);
    crate(M, 3.65, -.2, 0, 0, .55, .42, .58, K); crate(M, 3.6, .7, 0, .25, .42, .33, .45, K); crate(M, 3.6, .7, .45, .15, .36, .3, .38, K);
    crate(M, -4.1, 1.8, 0, .3, .5, .38, .5, K);
    B.push({ kind: 'bags' });
  },
  motor_pool(M, K, B) {   // a tarp workshop and an A-frame hoist with an engine on the chain
    [[-3.4, -.4], [1.2, -.4], [1.2, 3.6], [-3.4, 3.6]].forEach(([x, y], i) => cylZ(M, x, y, 0, i === 1 || i === 2 ? 2.55 : 2.95, .08, K.woodD, 6));
    M.hex8([[-3.6, -.6, 2.95], [1.4, -.6, 2.5], [1.4, 3.8, 2.5], [-3.6, 3.8, 2.95], [-3.6, -.6, 3.04], [1.4, -.6, 2.59], [1.4, 3.8, 2.59], [-3.6, 3.8, 3.04]], K.ocanvas);
    B.push({ kind: 'net', x0: -3.6, x1: 1.4, y0: -.6, y1: 3.8, z: 3.0 });
    usStar(M, [-1.1, 1.6, 2.82], [-.45, 0, 5], [1, 0, 0], .95, K, .06);
    M.box(-2.8, .2, 2.8, 3.4, 0, .9, K.wood); obox(M, -.6, 1.3, 0, .2, .2, .25, .6, .05, K.steel); M.box(-.85, -.3, 1.15, 1.45, .6, .78, K.steel);   // bench · anvil
    crate(M, -2.9, 1.0, 0, .1, .6, .45, .6, K);
    for (const y of [-3.9, -1.3]) { bm(M, [1.5, y, 0], [2.3, y, 4.1], .14, K.steel); bm(M, [3.1, y, 0], [2.3, y, 4.1], .14, K.steel); bm(M, [1.85, y, 1.6], [2.75, y, 1.6], .08, K.steel); }
    bm(M, [2.3, -4.05, 4.12], [2.3, -1.15, 4.12], .16, K.steel); bm(M, [2.3, -2.6, 4.0], [2.3, -2.6, 2.0], .03, K.black);   // the chain down to the engine
    M.box(1.9, 2.7, -2.95, -2.25, 1.3, 2.05, K.olive); cylY(M, 2.3, -3.05, -2.15, 1.5, .18, K.steel, 8);
    drum(M, 3.6, .4, K, false); drum(M, 3.9, 1.0, K, true); drum(M, 3.3, 1.1, K, false); drum(M, -3.9, -2.6, K, false); drum(M, -3.4, -3.1, K, false);
    chBox(M, -3.6, -1.6, -3.6, -1.4, 0, 1.2, [.25, .25, .25, .25], K.ocanvasD);   // tarp-covered stack
  },
  tank_depot(M, K, B) {   // a steel frame under an arched canvas roof, ramps, a mast
    const prof = [[-3.5, 0], [3.5, 0], [3.5, 2.7], [3.15, 3.6], [2.2, 4.25], [0, 4.55], [-2.2, 4.25], [-3.15, 3.6], [-3.5, 2.7]];
    for (let i = 0; i < 4; i++) extX(M, prof, -4.3 + i * 1.675, -4.3 + (i + 1) * 1.675, K.ocanvas, K.ocanvasD);
    B.push({ kind: 'tent', x0: -4.3, x1: 2.4, y0: -3.5, y1: 3.5, z: 4.55 });
    decal(M, [2.4, 0, 1.3], [1, 0, 0], [0, 0, 1], RECT, 2.85, 1.3, K.dark, .02);
    for (let k = 2; k < prof.length; k++) { const a = prof[k], b = prof[(k + 1) % prof.length]; if (b[1] < .1) continue; bm(M, [2.5, a[0] * 1.03, a[1] + .06], [2.5, b[0] * 1.03, b[1] + .06], .16, K.steel); }
    bm(M, [2.5, -3.6, 0], [2.5, -3.6, 2.75], .16, K.steel); bm(M, [2.5, 3.6, 0], [2.5, 3.6, 2.75], .16, K.steel);
    for (const x of [-3.0, -1.4, .3]) for (const sd of [-1, 1]) bm(M, [x, sd * 3.56, 0], [x, sd * 3.56, 2.75], .12, K.steel);
    for (const y of [-1.3, 1.3]) {
      M.hex8([[2.4, y - .48, 1.0], [4.9, y - .48, 0], [4.9, y + .48, 0], [2.4, y + .48, 1.0], [2.4, y - .48, 1.1], [4.9, y - .48, .1], [4.9, y + .48, .1], [2.4, y + .48, 1.1]], K.steel);
      for (let t = .1; t < 1; t += .16) bm(M, [2.4 + 2.5 * t, y - .48, 1.12 - t], [2.4 + 2.5 * t, y + .48, 1.12 - t], .05, K.dark);
    }
    M.box(1.6, 2.4, -3.3, 3.3, 0, 1.0, K.woodD);
    usStar(M, [-1.0, 0, 4.55], [0, 0, 1], [1, 0, 0], 1.25, K, .06);
    for (const sd of [-1, 1]) usStar(M, [-1.0, sd * 3.5, 1.4], [0, sd, 0], [0, 0, 1], .85, K, .03);
    cylZ(M, -4.5, 3.3, 0, 9.0, .07, K.steel, 6); bm(M, [-4.5, 2.6, 8.2], [-4.5, 4.0, 8.2], .05, K.steel); cylZ(M, -4.5, 3.3, 0, .5, .22, K.steel, 8);
    crate(M, -4.9, -2.6, 0, .2, .5, .4, .55, K); crate(M, -4.85, -1.8, 0, -.1, .45, .35, .5, K); drum(M, -4.9, -3.4, K, false);
  },
};

// ================= British (new, in v214's manner) =================
const UK = {
  hq(M, K, B, rnd) {   // a Nissen hut: corrugated iron, a timber end wall, a sandbag blast wall at the door; a bell tent, an aerial
    hut(M, K, B, -3.4, 2.6, 2.4, K.tin, K.wood);
    decal(M, [2.6, 0, .95], [1, 0, 0], [0, 0, 1], RECT, .55, .95, K.dark, .02); for (const sd of [-1, 1]) decal(M, [2.6, sd * 1.3, 1.5], [1, 0, 0], [0, 0, 1], RECT, .35, .3, K.dark, .02);
    bags(M, rnd, [[3.9, -1.3], [3.9, 1.3]], 4, K.bag); bags(M, rnd, [[-3.2, -3.0], [2.4, -3.0]], 2, K.bag);
    M.lathe('z', [-1.0, 3.6, 0], [[0, 1.7], [.9, 1.7], [.95, 1.65], [2.9, .05], [3.0, 0]], 12, K.ocanvas);   // bell tent
    cylZ(M, -1.0, 3.6, 2.9, 3.2, .04, K.woodD, 4);
    cylZ(M, -4.0, -2.2, 0, 8.5, .06, K.steel, 6); for (const [a, b] of [[-1.1, -.6], [1.1, -.6]]) beam(M, [-4.0, -2.2, 8], [-4.0 + a, -2.2 + b, 0], .015, K.steel);
    crate(M, 3.4, 2.6, 0, .2, .5, .38, .5, K); crate(M, 3.6, 3.3, 0, -.3, .42, .34, .45, K); drum(M, -4.2, 2.4, K, false);
    B.push({ kind: 'bags' });
  },
  depot(M, K, B, rnd) {   // a short Nissen hut, stores stacked under a net, fuel drums
    hut(M, K, B, -3.4, 1.0, 2.1, K.tin, K.wood);
    decal(M, [1.0, 0, .9], [1, 0, 0], [0, 0, 1], RECT, .5, .9, K.dark, .02);
    net(M, rnd, 1.6, 4.4, -3.2, .4, 2.4, .35, euro(K)); B.push({ kind: 'net', x0: 1.6, x1: 4.4, y0: -3.2, y1: .4, z: 2.4 });
    for (let k = 0; k < 6; k++) crate(M, 2.2 + (k % 3) * .9, -2.4 + ((k / 3) | 0) * .9, 0, (rnd() - .5) * .3, .42, .34, .5, K);
    for (let k = 0; k < 5; k++) drum(M, 2.0 + k * .62, 1.6 + (k % 2) * .5, K, k === 2);
    bags(M, rnd, [[-3.3, 2.9], [3.6, 2.9]], 2, K.bag);
    B.push({ kind: 'bags' });
  },
};

export const BASES = {
  de_hq: fitted(DE.hq), de_barracks: fitted(DE.barracks), de_support_center: fitted(DE.barracks), de_motor_pool: fitted(DE.motor_pool), de_air_coy: fitted(DE.air_coy), de_tank_depot: fitted(DE.tank_depot),
  us_hq: fitted(US.hq, true), us_barracks: fitted(US.barracks, true), us_support_center: fitted(US.support_center, true), us_motor_pool: fitted(US.motor_pool, true), us_tank_depot: fitted(US.tank_depot, true),
  uk_hq: fitted(UK.hq), uk_depot: fitted(UK.depot),
};
