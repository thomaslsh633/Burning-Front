// Trenches with depth (S7, docs/scale-terrain-plan.md): a trench is a cut in the ground, drawn through the view in the
// terrain pass (not into the world ground image), so a trench a side digs shows at once and its walls take the view's light
// (relief.js: from the left, a little toward the viewer). Trench hexes link to trench neighbours as roads do (features.js
// linksOf); the line runs through the shared edge midpoints, a dead end runs on across its hex, and a lone trench is a short
// fire trench across its hex, turned by its key. Along each hex's line the trench steps out and back once (a fire bay each
// side, ≈ 7 m on a straight run, the traverses between): a trapezoid wave across it, zero at both ends and the same
// whichever way the line is read, so neighbours meet without a kink. Each bay's outer lip carries a short run of sandbags
// (`trench_lip`), and a set-up gun stands in a round pit ringed with the same bags (batch 2).
import { neighbour } from '../../logic/hex/index.js';
import { linksOf, midpoint, centreOf, NORMALS, PULL } from './features.js';
import { hash01 } from './decals.js';

const STEP = 0.16, SAMPLES = 32, END = 0.8;   // a bay stands 0.16 radius (≈ 0.65 m) aside; a dead end stops 0.8 radius past the centre (a lone trench ≈ 6.5 m)
const LIGHT = [-0.62, 0.26];   // toward the light in the view's ground axes (relief.js L): from the left, a little toward the viewer
const R_M = 7 / Math.sqrt(3), BAG = 0.27;   // a hex radius in metres; a bag's half depth on the map (0.18 m × the human scale)

/** Points along a line (at(t), t 0–1) with its bays and traverses: one wave of a clipped triangle across it, so it is zero
 *  at both ends and odd about the middle (read backwards it is the same line). bays: [{ a, b, side }] the samples where it
 *  stands fully aside (side +1: to the line's left), first and last. */
function traverse(at) {
  const pts = [], bays = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES, p = at(t), a = at(Math.max(0, t - 0.01)), b = at(Math.min(1, t + 0.01)), du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
    const tri = t < 0.25 ? 4 * t : t < 0.75 ? 2 - 4 * t : 4 * t - 4, k = 1.6 * tri, off = STEP * Math.max(-1, Math.min(1, k));
    pts.push([p[0] - (dv / l) * off, p[1] + (du / l) * off]);
    const side = Math.abs(k) >= 1 - 1e-9 ? Math.sign(k) : 0, bay = bays.at(-1);
    if (side && bay?.side === side && bay.last === i - 1) { bay.b = pts[i]; bay.last = i; } else if (side) bays.push({ a: pts[i], b: pts[i], side, last: i });
  }
  return { pts, bays: bays.map(({ a, b, side }) => ({ a, b, side })) };
}

const straight = (p, q) => t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const cubic = (p, c1, c2, q) => t => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t; return [a * p[0] + b * c1[0] + c * c2[0] + d * q[0], a * p[1] + b * c1[1] + c * c2[1] + d * q[1]]; };

/**
 * The trench lines now: [{ hex, pts, bays }], pts the line through hex `hex` (its key) in hex radii, bays and traverses included;
 * a junction hex gives one line per link, from its edge midpoint to the centre. isTrench(key) → whether that hex holds a
 * trench now (the map's and the ones the sides dug); seed: the map's (turns a lone trench).
 */
export function trenchLines({ cols, rows }, isTrench, seed = 1) {
  const inside = ({ c, r }) => c >= 0 && r >= 0 && c < cols && r < rows, keyOf = h => `${h.c},${h.r}`, out = [];
  for (const [k, links] of linksOf({ cols, rows }, isTrench, inside, keyOf)) {
    const [c, r] = k.split(',').map(Number), h = { c, r }, ctr = centreOf(h), ds = [...links].sort((a, b) => a - b);
    const across = d => [ctr[0] + NORMALS[d][0] * END, ctr[1] + NORMALS[d][1] * END];
    const inward = d => { const p = midpoint(h, d); return [p[0] - NORMALS[d][0] * PULL, p[1] - NORMALS[d][1] * PULL]; };
    let lines;
    if (ds.length === 2) lines = [cubic(midpoint(h, ds[0]), inward(ds[0]), inward(ds[1]), midpoint(h, ds[1]))];
    else if (ds.length === 1) {   // on across the hex: to the far edge where it leaves the map, else a bay's end past the centre
      const back = (ds[0] + 3) % 6;
      lines = [straight(midpoint(h, ds[0]), inside(neighbour(h, back)) ? across(back) : midpoint(h, back))];
    } else if (!ds.length) { const d = Math.floor(hash01(c, r, 31, seed) * 3); lines = [straight(across(d + 3), across(d))]; }
    else lines = ds.map(d => straight(midpoint(h, d), ctr));
    for (const at of lines) out.push({ hex: k, ...traverse(at) });
  }
  return out;
}

/**
 * Draws trench lines through the view. at(u, v) → the canvas point of world point (u, v) (hex radii) on the ground; px: canvas
 * px per hex radius; squash: sin(pitch); turn: [cos, sin] of the view's yaw (the lit wall follows the view); look: the trench
 * look (colour: its earth; width: the cut at the top, hex radii). Spoil on both lips (one path, so lines meet without doubled
 * alpha), then per line the cut (walls in shadow), the wall facing the light segment by segment (a traverse turns it) and the
 * floor. rgb(hex) → [r, g, b].
 */
export function drawTrenches(ctx, lines, { at, px, squash, turn: [cy, sy] }, look, rgb) {
  if (!lines.length) return;
  const c = rgb(look.colour), css = (k, a = 1) => `rgba(${c.map(x => Math.round(Math.min(255, x * k))).join(',')},${a})`, w = look.width;
  const lit = ([u, v]) => Math.max(0, (u * cy - v * sy) * LIGHT[0] + (u * sy + v * cy) * LIGHT[1]);
  /** The cut's width on the canvas along a line from p to q: a cut across the view is foreshortened by squash. */
  const across = (p, q) => { const du = q[0] - p[0], dv = q[1] - p[1], l = Math.hypot(du, dv) || 1; return (w * px * squash) / (Math.hypot((du * cy - dv * sy) / l, ((du * sy + dv * cy) / l) * squash) || 1); };
  const P = lines.map(l => l.pts.map(([u, v]) => at(u, v))), mean = (w * px * (1 + squash)) / 2;
  const trace = q => q.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y));
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [width, k, a] of [[3.4, 1.15, 0.35], [2.4, 1.3, 0.9]]) {   // the spoil's soft foot, then the spoil: dug earth, lighter than the cut
    ctx.beginPath(); P.forEach(trace); ctx.lineWidth = mean * width; ctx.strokeStyle = css(k, a); ctx.stroke();
  }
  lines.forEach(({ pts }, j) => {
    const cut = across(pts[0], pts[pts.length - 1]);
    ctx.beginPath(); trace(P[j]); ctx.lineWidth = cut; ctx.strokeStyle = css(0.42); ctx.stroke();
    for (let i = 1; i < pts.length; i++) {
      const [u0, v0] = pts[i - 1], [u1, v1] = pts[i], l = Math.hypot(u1 - u0, v1 - v0);
      if (l < 1e-6) continue;
      const nu = -(v1 - v0) / l, nv = (u1 - u0) / l, kl = lit([-nu, -nv]), kr = lit([nu, nv]), o = (kl >= kr ? 1 : -1) * w * 0.34;   // the left wall faces right, the right wall left
      const a = at(u0 + nu * o, v0 + nv * o), b = at(u1 + nu * o, v1 + nv * o);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineWidth = cut * 0.3; ctx.strokeStyle = css(0.62 + 0.75 * Math.max(kl, kr)); ctx.stroke();
    }
    ctx.beginPath(); trace(P[j]); ctx.lineWidth = cut * 0.36; ctx.strokeStyle = css(0.28); ctx.stroke();
  });
  ctx.restore();
}

/**
 * The sandbag runs on the trench lips (`trench_lip`, S7 batch 2): one on the outer lip of each fire bay, a little longer than
 * the bay. → [{ hex, u, v, angle, length, n, variant }]: the run's middle (hex radii), its direction (degrees, world), its
 * length in metres on the map, n the way it faces out of the trench (unit, world), variant its seed (0–2). width: the cut.
 */
export function trenchLips(lines, width) {
  return lines.flatMap(({ hex, bays }, j) => bays.map(({ a, b, side }, i) => {
    const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1, n = [(-dv / l) * side, (du / l) * side], o = width / 2 + BAG / R_M;
    return { hex, u: (a[0] + b[0]) / 2 + n[0] * o, v: (a[1] + b[1]) / 2 + n[1] * o, angle: (Math.atan2(dv, du) * 180) / Math.PI, length: Math.round(l * R_M * 1.3 * 10) / 10, n, variant: (j + i) % 3 };
  }));
}

/**
 * A gun pit's ring of sandbags (S7 batch 2): runs on a circle of radius r metres round the pit's centre [u, v] (hex radii),
 * their middles a bag's half depth further out, one run in about every 1.1 m, the one behind the gun left open (its way in)
 * and, for a muzzle reaching near the bags (front), the two either side of straight ahead (the barrel's way out); open:
 * [turn, half-width] (radians from the facing) where the gun's parts or its men pass the ring: the runs over them left out
 * too (S7 batch 4: a big gun's pit, cut down to its hex, becomes a horseshoe open behind). facing: the gun's direction
 * (radians, world). → runs as trenchLips gives them ({ u, v, angle, length, n, variant }).
 */
export function pitRing([u, v], r, facing, { front = false, open = [] } = {}) {
  const n = Math.max(6, Math.min(16, Math.round((2 * Math.PI * r) / 1.1))), length = Math.round(2 * (r + BAG) * Math.sin(Math.PI / n) * 10) / 10, d = (r + BAG) / R_M;
  const step = (2 * Math.PI) / n, back = Math.round(n / 2 - 0.5);   // the run whose middle is nearest straight behind
  const off = a => Math.abs((((a % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);   // |a| folded into 0 … π
  const crossed = i => open.some(([a, w]) => off((i + 0.5) * step - a) < step / 2 + w);
  return Array.from({ length: n }, (_, i) => i).filter(i => i !== back && !(front && (i === 0 || i === n - 1)) && !crossed(i))
    .map((i, j) => { const phi = facing + (i + 0.5) * step; return { u: u + Math.cos(phi) * d, v: v + Math.sin(phi) * d, angle: (phi * 180) / Math.PI + 90, length, n: [Math.cos(phi), Math.sin(phi)], variant: j % 3 }; });
}

/**
 * A gun pit's scrape on the canvas (S7 batch 2) round (x, y): a shallow bowl r px across on the ground, earth thrown up round it,
 * its slope facing the light (relief.js L) lit and the one under the light in shadow. squash: sin(pitch); look: the trench look
 * (colour: its earth); rgb(hex) → [r, g, b].
 */
export function drawPit(ctx, { x, y, r, squash }, look, rgb) {
  const c = rgb(look.colour), css = (k, a = 1) => `rgba(${c.map(v => Math.round(Math.min(255, v * k))).join(',')},${a})`, ell = k => { ctx.beginPath(); ctx.ellipse(x, y, r * k, r * k * squash, 0, 0, 2 * Math.PI); };
  ctx.save();
  ell(1.3); ctx.fillStyle = css(1.15, 0.35); ctx.fill();   // the spoil's soft foot, then the spoil
  ell(1.14); ctx.fillStyle = css(1.3, 0.9); ctx.fill();
  const g = ctx.createLinearGradient(x + LIGHT[0] * r, y + LIGHT[1] * r * squash, x - LIGHT[0] * r, y - LIGHT[1] * r * squash);   // the slope under the light faces away from it
  g.addColorStop(0, css(0.5)); g.addColorStop(0.45, css(0.72)); g.addColorStop(1, css(1.02));
  ell(0.96); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
}

/** Where n men stand along a hex's trench lines (pts lists): evenly spaced by length, none at the very ends. → [[u, v]]. */
export function trenchSpots(lines, n) {
  const segs = lines.flatMap(pts => pts.slice(1).map((q, i) => [pts[i], q, Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])]));
  const total = segs.reduce((s, x) => s + x[2], 0), out = [];
  for (let i = 0, j = 0, run = 0; i < n && segs.length; i++) {
    const want = ((i + 0.5) / n) * total;
    while (j < segs.length - 1 && run + segs[j][2] < want) run += segs[j++][2];
    const [p, q, l] = segs[j], t = l ? Math.min(1, (want - run) / l) : 0;
    out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
  }
  return out;
}
