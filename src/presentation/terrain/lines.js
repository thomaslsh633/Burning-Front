// Line pieces (docs/terrain-asset-plan.md T5): the map's lines (polylines and single hex edges) and the lines sides placed,
// cut into pieces no longer than a hex edge, each with its look, model and state from the map changes, for the renderer
// to draw as line meshes in the terrain pass. A look's first model is the run; a second one (gate pillars) stands at
// both ends of a map polyline. Reads the state; never changes it.
import { mapOf, featureHp } from '../../logic/terrain/index.js';

const ROOT3 = Math.sqrt(3), EDGE_M = 7 / ROOT3;   // a hex edge (= radius) in metres: a hex is 7 m across the flats
/** Corner i of hex (c, r) in hex radii (the renderer's: corner i at 60i − 30°, edge d from corner d to d + 1). */
const corner = (c, r, i) => { const a = (Math.PI / 3) * i - Math.PI / 6; return { u: ROOT3 * (c + (r & 1) / 2) + Math.cos(a), v: 1.5 * r + Math.sin(a) }; };
const hash = (s, j) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7 + j);

/**
 * → [{ id (the segment: `${line}:${seg}`), kind, look, model, u, v (the piece's middle in hex radii), angle (degrees, the
 * run's direction in the ground plane), length (m; 0 for an end piece), broken (below half the segment's full HP),
 * variant: 0–2 }]. lookAt(kind) → the theatre's look or null; a kind without a look, or a segment gone, gives nothing.
 */
export function linePieces(state, data, lookAt) {
  const m = mapOf(state, data), changes = state.map.changes.segments, rules = data.rules.terrain.lines, out = [];
  const add = (id, kind0, team, a, b, ends = []) => {
    const ch = changes[id], kind = ch ? ch.kind : kind0, look = kind && lookAt(kind);
    if (!look?.models) return;
    const broken = ch?.hp != null && ch.hp < featureHp(state, data, rules[kind], ch.team ?? team ?? null).hp * 0.5;
    const du = b.u - a.u, dv = b.v - a.v, length = Math.hypot(du, dv) * EDGE_M, n = Math.max(1, Math.ceil(length / (EDGE_M + 0.05)));
    const angle = (Math.atan2(dv, du) * 180) / Math.PI;
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      out.push({ id, kind, look, model: look.models[0], u: a.u + du * t, v: a.v + dv * t, angle, length: length / n, broken, variant: hash(id, j) % 3 });
    }
    if (look.models[1]) for (const p of ends) out.push({ id, kind, look, model: look.models[1], u: p.u, v: p.v, angle, length: 0, broken, variant: hash(id, 9) % 3 });
  };
  for (const [lid, l] of Object.entries(m.lines)) {
    if (l.points) {
      const P = l.points.map(([x, row]) => ({ u: ROOT3 * x, v: 1.5 * row })), last = P.length - 2;
      for (let i = 0; i <= last; i++) add(`${lid}:${i}`, l.kind, l.team, P[i], P[i + 1], [...(i === 0 ? [P[0]] : []), ...(i === last ? [P[last + 1]] : [])]);
    } else {   // a single edge: `edge:c,r,d`
      const [c, r, d] = lid.slice(5).split(',').map(Number);
      add(`${lid}:0`, l.kind, l.team, corner(c, r, d), corner(c, r, (d + 1) % 6));
    }
  }
  for (const [k, ch] of Object.entries(changes)) {
    if (!k.startsWith('placed:')) continue;
    const [c, r, d] = k.slice(7).split(',').map(Number);
    add(k, ch.kind, ch.team, corner(c, r, d), corner(c, r, (d + 1) % 6));
  }
  return out;
}
