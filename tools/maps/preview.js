// Map preview and report (D8 map tools, 2026-12-18): draws a compiled map — and a mission on it — to an SVG anyone can open,
// and writes a short report, so a map or mission can be checked without the game page (which needs the art assets).
// Draws ground, hex objects, elevation, out-of-bounds scenery, lines on their hex edges, structures, tier sites, capture
// points, deployment zones, placements and mines; with a mission also its areas (labelled), objectives' units and both
// sides' units. Reads data/generated (run `npm run build:data` first).
// usage: node tools/maps/preview.js <map id | mission id> … → reports/maps/<id>.svg, reports/maps/<id>.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromKey, neighbour } from '../../src/logic/hex/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));

// preview palette only (the game draws its own): desert tones first, North Africa is the first campaign
const GROUND = { plains: '#B9B07A', road: '#C9B48C', cobblestone: '#9E968A', field: '#A7A562', snow: '#EDEDEA', ice: '#CFE3EA',
  desert: '#D9C08A', hardpan: '#BBA98A', wadi: '#CFC2A4', mud: '#7C6A52', marsh: '#7E8F6E', shallow_water: '#7FA8B8', deep_water: '#3F6E86' };
const OBJECT = { crater: ['○', '#5A4A38'], trench: ['≡', '#4A3B2A'], bush: ['❀', '#55642F'], dune: ['∩', '#9C7B45'], rubble: ['⁙', '#6A635A'],
  forest_light: ['♣', '#4F6B35'], forest: ['♣', '#3B5528'], forest_dense: ['♣', '#253A18'], rock: ['▲', '#6E675E'], debris: ['⁘', '#6A5C4C'], tank_trap: ['✕', '#3A3631'],
  scree: ['∴', '#7A6E5E'], olive_grove: ['♠', '#5E6B3A'], vineyard: ['⦀', '#5F6A34'] };
const LINE = { hedge: '#4E5A2E', fence: '#7A6040', stone_wall: '#8A857C', low_wall: '#7F7A70', balustrade: '#A8A39A', rubble_wall: '#6D675E', sandbag_row: '#B08F55', wire: '#3A3A38' };
const TEAM = { blue: '#3E6FB0', red: '#B0443E' };
const S = 20, W = Math.sqrt(3) * S;   // hex radius and width in SVG units (pointy-top, odd rows shifted half a hex right)

const centre = ({ c, r }) => ({ x: W * (c + (r & 1) / 2) + W, y: 1.5 * S * r + S * 1.5 });
const corner = (p, i, k = 1) => ({ x: p.x + S * k * Math.cos(Math.PI / 180 * (60 * i - 30)), y: p.y + S * k * Math.sin(Math.PI / 180 * (60 * i - 30)) });
const poly = (h, k = 1) => { const p = centre(h); return [0, 1, 2, 3, 4, 5].map(i => corner(p, i, k)).map(q => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' '); };
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
// edge d of hex h (0 E, 1 SE, 2 SW, as edgeKey): the two corners it joins (corners at -30°, 30°, 90° … from the centre)
const EDGE_CORNERS = [[0, 1], [1, 2], [2, 3]];

/** The compiled map (and mission) as SVG text. */
export function svgOf(map, rules, mission = null) {
  const out = [], put = s => out.push(s), wpx = W * (map.cols + 1.5), hpx = 1.5 * S * map.rows + S * 2;
  put(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(wpx)}" height="${Math.round(hpx) + 40}" font-family="sans-serif">`);
  put(`<rect width="100%" height="100%" fill="#202326"/>`);
  for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
    const h = { c, r }, k = `${c},${r}`, x = map.hexes[k] ?? {}, g = x.ground ?? rules.default_ground;
    put(`<polygon points="${poly(h)}" fill="${GROUND[g] ?? '#999'}" stroke="#00000033" stroke-width="0.6"${x.oob ? ' fill-opacity="0.35"' : ''}/>`);
    const p = centre(h);
    if (x.elev) put(`<text x="${p.x + S * 0.45}" y="${p.y - S * 0.35}" font-size="8" fill="#000a" text-anchor="middle">${x.elev}</text>`);
    if (x.object && OBJECT[x.object]) put(`<text x="${p.x}" y="${p.y + 5}" font-size="14" fill="${OBJECT[x.object][1]}" text-anchor="middle">${OBJECT[x.object][0]}</text>`);
  }
  for (const [ek, entries] of Object.entries(map.edges)) {   // lines on their hex edges
    const [c, r, d] = ek.split(',').map(Number), p = centre({ c, r }), [i, j] = EDGE_CORNERS[d], a = corner(p, i), b = corner(p, j);
    const kind = map.lines[entries[0].line]?.kind;
    put(`<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${LINE[kind] ?? '#000'}" stroke-width="4"${kind === 'wire' ? ' stroke-dasharray="3 2"' : ''}/>`);
  }
  for (const [id, s] of Object.entries(map.structures)) {
    for (const k of s.hexes) put(`<polygon points="${poly(fromKey(k), 0.8)}" fill="${s.team ? TEAM[s.team] : '#6B5E50'}" fill-opacity="0.8" stroke="#111" stroke-width="1"/>`);
    const p = centre(fromKey(s.hexes[0]));
    put(`<text x="${p.x}" y="${p.y + 3}" font-size="7" fill="#fff" text-anchor="middle">${esc(s.kind === 'production' || s.kind === 'production_heavy' ? (map.production.find(x => x.id === id)?.type ?? id) : s.kind)}</text>`);
  }
  for (const pt of map.points) {
    for (const k of pt.zone) put(`<polygon points="${poly(fromKey(k), 0.92)}" fill="none" stroke="#E6D8A8" stroke-width="1.5" stroke-dasharray="2 2"/>`);
    const p = centre(fromKey(pt.hex));
    put(`<circle cx="${p.x}" cy="${p.y}" r="${S * 0.45}" fill="#E6D8A8" stroke="#222"/><text x="${p.x}" y="${p.y + 3}" font-size="8" text-anchor="middle">${esc(pt.kind)}</text>`);
  }
  for (const [team, dz] of Object.entries(map.deploy ?? {})) for (const k of dz.zone ?? []) put(`<polygon points="${poly(fromKey(k), 0.7)}" fill="none" stroke="${TEAM[team]}" stroke-width="1.5"/>`);
  for (const m of map.mines ?? []) { const p = centre(fromKey(m.hex)); put(`<text x="${p.x}" y="${p.y + 4}" font-size="11" fill="${TEAM[m.team]}" text-anchor="middle">✸</text>`); }
  const unit = (team, u, label) => {
    const p = centre(fromKey(u.hex)), f = u.facing ?? (team === 'blue' ? 0 : 3), q = centre(neighbour(fromKey(u.hex), f));
    put(`<line x1="${p.x}" y1="${p.y}" x2="${(p.x + (q.x - p.x) * 0.55).toFixed(1)}" y2="${(p.y + (q.y - p.y) * 0.55).toFixed(1)}" stroke="#fff" stroke-width="2"/>`);
    put(`<circle cx="${p.x}" cy="${p.y}" r="${S * 0.42}" fill="${TEAM[team]}" stroke="#fff" stroke-width="1.2"${u.stance === 'EMPLACED' ? ' stroke-dasharray="2 1.5"' : ''}/>`);
    put(`<text x="${p.x}" y="${p.y + 3}" font-size="7" fill="#fff" text-anchor="middle">${esc(label)}</text>`);
  };
  const short = sbps => sbps.replace(/_(us|uk|ger|ak|torch)$/, '').split('_').map(w => w[0]).join('').slice(0, 4);
  if (!mission) for (const u of map.placements ?? []) unit(u.team, u, short(u.sbps));
  if (mission) {
    for (const [id, hexes] of Object.entries(mission.areas)) {
      for (const k of hexes) put(`<polygon points="${poly(fromKey(k), 0.55)}" fill="#F2D43C" fill-opacity="0.25" stroke="#F2D43C" stroke-width="1"/>`);
      const p = centre(fromKey(hexes[0]));
      put(`<text x="${p.x}" y="${p.y - S * 0.6}" font-size="9" fill="#F2D43C" stroke="#000" stroke-width="0.4" text-anchor="middle">${esc(id)}</text>`);
    }
    for (const [team, side] of Object.entries(mission.sides)) for (const u of side.units ?? []) unit(team, u, u.id ? u.id.slice(0, 5) : short(u.sbps));
    for (const t of mission.triggers ?? []) for (const a of t.do ?? []) for (const u of a.spawn ?? []) {   // reinforcements: hollow, with the trigger's id
      const p = centre(fromKey(u.hex));
      put(`<circle cx="${p.x}" cy="${p.y}" r="${S * 0.42}" fill="none" stroke="${TEAM[a.team]}" stroke-width="2"/><text x="${p.x}" y="${p.y + 3}" font-size="6" fill="${TEAM[a.team]}" text-anchor="middle">${esc(t.id.slice(0, 6))}</text>`);
    }
  }
  put(`<text x="8" y="${Math.round(hpx) + 24}" font-size="12" fill="#ddd">${esc(mission ? `${mission.id} on ${map.id}` : map.id)} · ${map.cols}×${map.rows} · ${map.kind}</text>`);
  put('</svg>');
  return out.join('\n');
}

/** A short report: hexes per ground and object, lines and the edges they take, structures, points, sectors; with a mission, its sides and objectives. */
export function reportOf(map, rules, mission = null) {
  const count = {}, objects = {}, n = map.cols * map.rows;
  let oob = 0, high = 0;
  for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
    const x = map.hexes[`${c},${r}`] ?? {};
    count[x.ground ?? rules.default_ground] = (count[x.ground ?? rules.default_ground] ?? 0) + 1;
    if (x.object) objects[x.object] = (objects[x.object] ?? 0) + 1;
    if (x.oob) oob++;
    if (x.elev) high++;
  }
  const lineEdges = {};
  for (const entries of Object.values(map.edges)) for (const e of entries) lineEdges[e.line] = (lineEdges[e.line] ?? 0) + 1;
  const list = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || '—';
  const L = [`# ${mission ? `Mission ${mission.id} on map ${map.id}` : `Map ${map.id}`}`, '',
    `Generated by \`node tools/maps/preview.js ${mission?.id ?? map.id}\` (picture: \`${mission?.id ?? map.id}.svg\`).`, '',
    `- Size ${map.cols} × ${map.rows} (${n} hexes), ${map.kind}; out of bounds ${oob}, raised ${high}.`,
    `- Ground: ${list(count)}.`, `- Objects: ${list(objects)}.`,
    `- Lines: ${Object.entries(map.lines).map(([id, l]) => `${id} (${l.kind}, ${lineEdges[id] ?? 0} edges)`).join(', ') || '—'}.`,
    `- Structures: ${Object.entries(map.structures).map(([id, s]) => `${id} ${s.kind}${s.team ? ` (${s.team})` : ''}`).join(', ') || '—'}.`,
    `- Points: ${map.points.map(p => `${p.id} ${p.kind} at ${p.hex} (${p.zone.length} hexes)`).join(', ') || '—'}.`,
    `- Sectors: ${map.sectors.map(s => `${s.id} ${s.hexes.length}`).join(', ') || '—'}.`];
  if (mission) {
    L.push('', `## Mission`, '', `- Player ${mission.player}; turn limit ${mission.turn_limit ?? '—'}, par ${mission.par_turns ?? '—'}.`);
    for (const [team, s] of Object.entries(mission.sides)) L.push(`- ${team} (${s.faction}): ${(s.units ?? []).map(u => `${u.id ? `${u.id} = ` : ''}${u.sbps} @${u.hex}`).join(', ') || 'no units'}${s.allowed ? `; buys ${s.allowed.join(', ')} with ${JSON.stringify(s.budget)}` : ''}.`);
    L.push(`- Areas: ${Object.entries(mission.areas).map(([id, h]) => `${id} ${h.length}`).join(', ')}.`);
    L.push(`- Objectives: ${mission.objectives.map(o => `${o.id} ${o.type}${o.primary ? ' (primary)' : ''}${o.hidden ? ' (hidden)' : ''}`).join(', ')}.`);
    L.push(`- Triggers: ${(mission.triggers ?? []).map(t => `${t.id} when ${JSON.stringify(t.when)}`).join('; ') || '—'}.`);
  }
  return L.join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ids = process.argv.slice(2);
  if (!ids.length) { console.log('usage: node tools/maps/preview.js <map id | mission id> …'); process.exit(1); }
  const rules = read('data/rules/terrain.json'), dir = path.join(root, 'reports/maps');
  fs.mkdirSync(dir, { recursive: true });
  for (const id of ids) {
    const isMission = fs.existsSync(path.join(root, `data/generated/missions/${id}.json`));
    const mission = isMission ? read(`data/generated/missions/${id}.json`) : null, map = read(`data/generated/maps/${mission?.map ?? id}.json`);
    fs.writeFileSync(path.join(dir, `${id}.svg`), svgOf(map, rules, mission));
    fs.writeFileSync(path.join(dir, `${id}.md`), reportOf(map, rules, mission));
    console.log(`reports/maps/${id}.svg, reports/maps/${id}.md`);
  }
}
