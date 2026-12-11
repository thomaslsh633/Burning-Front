// Sector border geometry (legacy v135; 2026-12-11, user: no hex outline). A border runs through the middle of each
// centre-to-centre step from one sector into the next (the midpoint of the hex edge between them); each run between two
// corners where three regions meet is straightened (Douglas–Peucker, tolerance one hex radius), so a staircase of hex
// edges reads as one line. Both sides of a border get the same points. Units: hex radius 1, x = √3 (c + (r & 1) / 2),
// y = 1.5 r (the renderer's world ÷ size); e: ground elevation steps, the mean of the hexes the point touches.
import { neighbours, key } from '../../logic/hex/index.js';

const ROOT3 = Math.sqrt(3), OUT = '#out', NONE = '#none';
const centre = h => ({ x: ROOT3 * (h.c + (h.r & 1) / 2), y: 1.5 * h.r });
const corner = (h, i) => { const p = centre(h), a = (Math.PI / 3) * i - Math.PI / 6; return { x: p.x + Math.cos(a), y: p.y + Math.sin(a) }; };
const tag = p => `${Math.round(p.x * 1000)},${Math.round(p.y * 1000)}`;

/** Douglas–Peucker on { x, y } points, both ends kept. */
function straighten(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const A = pts[0], B = pts[pts.length - 1], dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1;
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((pts[i].x - A.x) * dy - (pts[i].y - A.y) * dx) / L; if (d > far) { far = d; at = i; } }
  if (far <= tol) return [A, B];
  return [...straighten(pts.slice(0, at + 1), tol).slice(0, -1), ...straighten(pts.slice(at), tol)];
}
/** The same result whichever way a shared run is walked: straightened in the order of its end tags. */
const canonical = (pts, tol) => (tag(pts[0]) <= tag(pts[pts.length - 1]) ? straighten(pts, tol) : straighten([...pts].reverse(), tol).reverse());

/**
 * map: a compiled map (sectors, hexes for elev and oob, cols, rows). → { runs: { sectorId: [{ nb, pts }] }, loops: { sectorId: [pts] } }
 * nb: the region across the run (a sector id, '#out' past the map edge, '#none' a hex in no sector); pts: [{ x, y, e }]
 * along the sector's own boundary loop; loops: each closed boundary of the sector, for fills and clips.
 */
export function sectorBorders(map, tol = 1) {
  const of = {};
  for (const s of map.sectors) for (const k of s.hexes) of[k] = s.id;
  const inMap = h => h.c >= 0 && h.r >= 0 && h.c < map.cols && h.r < map.rows;
  const region = h => (!inMap(h) ? OUT : of[key(h)] ?? NONE);
  const elev = h => (inMap(h) ? map.hexes[key(h)]?.elev ?? 0 : null);
  const mean = hs => { const es = hs.map(elev).filter(e => e != null); return es.reduce((a, e) => a + e, 0) / (es.length || 1); };
  const runs = {}, loops = {};
  for (const s of map.sectors) {
    const edges = [];
    for (const k of s.hexes) {
      const [c, r] = k.split(',').map(Number), h = { c, r }, ns = neighbours(h);
      ns.forEach((n, d) => {
        if (region(n) === s.id) return;
        const a = { ...corner(h, d), e: mean([h, ns[(d + 5) % 6], n]) }, b = { ...corner(h, d + 1), e: mean([h, n, ns[(d + 1) % 6]]) };
        const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, e: mean([h, n]) };
        edges.push({ a, b, m, nb: region(n) });
      });
    }
    const from = new Map();
    edges.forEach((e, i) => from.set(tag(e.a), [...(from.get(tag(e.a)) ?? []), i]));
    const used = new Uint8Array(edges.length);
    runs[s.id] = []; loops[s.id] = [];
    for (let start = 0; start < edges.length; start++) {
      if (used[start]) continue;
      const loop = [];
      for (let i = start; i !== undefined && !used[i]; i = (from.get(tag(edges[i].b)) ?? []).find(j => !used[j])) { used[i] = 1; loop.push(edges[i]); }
      const cut = loop.findIndex((e, i) => e.nb !== loop[(i + loop.length - 1) % loop.length].nb);
      if (cut < 0) {   // one neighbour all round: a ring of midpoints, split at its two farthest-apart points
        const ring = loop.map(e => e.m), far = ring.reduce((best, p, i) => (Math.hypot(p.x - ring[0].x, p.y - ring[0].y) > Math.hypot(ring[best].x - ring[0].x, ring[best].y - ring[0].y) ? i : best), 0);
        const pts = [...canonical(ring.slice(0, far + 1), tol).slice(0, -1), ...canonical([...ring.slice(far), ring[0]], tol)];
        runs[s.id].push({ nb: loop[0].nb, pts }); loops[s.id].push(pts.slice(0, -1));
        continue;
      }
      const turned = [...loop.slice(cut), ...loop.slice(0, cut)], outline = [];
      for (let i = 0; i < turned.length;) {
        let j = i;
        while (j + 1 < turned.length && turned[j + 1].nb === turned[i].nb) j++;
        const pts = canonical([turned[i].a, ...turned.slice(i, j + 1).map(e => e.m), turned[j].b], tol);
        runs[s.id].push({ nb: turned[i].nb, pts });
        outline.push(...pts.slice(0, -1));
        i = j + 1;
      }
      loops[s.id].push(outline);
    }
  }
  return { runs, loops };
}
