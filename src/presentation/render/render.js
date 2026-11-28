// The renderer (D3-2, from the G greybox view): Canvas 2D, quarter view (45° turn, camera 35° above the ground; SPEC §9).
// Passes: terrain (grey steps by terrain, raised faces) drawn once into an offscreen canvas and redrawn only when the map
// changes (a building falls, a wreck is placed) or the camera does; each frame then blits it and draws smoke, the
// controller's highlights with their shapes (move green solid, deploy / board / exit / supply blue dashed, targets red with
// corner chevrons, area orange hatch), fog of war, structures' owners, points, the move path with pips, the sight line,
// units (enemies the side cannot see are not drawn) with banners (HP segments, status marks, rank; decluttered by zoom)
// and B / S icons, the destination's cover. No art yet (D7). Reads state; never changes it.
import { hexAt, mapOf, isCollapsed, isSmoked } from '../../logic/terrain/index.js';
import { fromKey } from '../../logic/hex/index.js';
import { maxAmmo } from '../../logic/combat/index.js';

const TEAM = { blue: '#3F86D1', red: '#C8553D' },   // art direction §2.4 side colours
  KIND = { squad: 'S', team_weapon: 'W', vehicle: 'V', structure: 'B' };
const ROOT3 = Math.sqrt(3);
/** Cover shown at a move destination: glyph and colour (art direction §3.1: half shield, full shield, house, broken). */
const COVER = { light: ['◐', '#F2F2EE'], heavy: ['●', '#F2F2EE'], garrison: ['⌂', '#F2F2EE'], trench: ['◐', '#F2F2EE'], negative: ['✖', '#FF8A65'] };

/**
 * A unit's banner above its token (art direction §3.3): an HP bar with one segment per member (no numbers, SPEC §8); from
 * zoom 0.8 up to three status marks (morale, ammo, reload / overwatch, inside / passengers); from zoom 1.5 rank chevrons.
 */
function banner(ctx, u, x, y, data, zoom, aboard) {
  const size = 22 * zoom, w = size * 1.3, h = Math.max(3, size * 0.16), n = u.members.length, gap = n > 1 ? 1 : 0, seg = (w - gap * (n - 1)) / n;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  u.members.forEach((m, i) => {
    const max = data.units.ebps[m.ebps]?.hp ?? m.hp, f = max ? m.hp / max : 0;
    ctx.fillStyle = f > 0.5 ? '#7fd07f' : f > 0.25 ? '#F2C94C' : '#ff6a4a'; ctx.fillRect(x - w / 2 + i * (seg + gap), y, seg * f, h);
  });
  if (zoom < 0.8) return;
  const ammoMax = maxAmmo(u, data), marks = [
    { SUPPRESSED: '▾', PINNED: '▾▾', RETREATING: '◀' }[u.fsm.morale],
    u.ammo === 0 && ammoMax ? '○' : ammoMax && u.ammo <= ammoMax * data.balance.ammo.low_ammo_share ? '◔' : null,
    u.timers.reload > 0 ? '↻' : u.fsm.action === 'OVERWATCH' ? '👁' : null,
    u.container ? '⌂' : aboard ? `+${aboard}` : null,
  ].filter(Boolean).slice(0, 3);
  ctx.font = `bold ${size * 0.42}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#F2F2EE';
  if (marks.length) ctx.fillText(marks.join(' '), x, y - size * 0.12);
  if (zoom >= 1.5 && u.rank > 0) { ctx.fillStyle = '#E8C547'; ctx.fillText('^'.repeat(u.rank), x + w / 2 + size * 0.35, y + h); }
}

/**
 * Quarter view (2026-11-28): the map turned `yaw` degrees and seen from `pitch` degrees above the ground, so ground depth
 * shrinks to sin(pitch); hexes rise by their elevation. size: hex radius in px.
 * makeCanvas(w, h): an offscreen canvas for the terrain cache (document.createElement in a browser); without it the
 * terrain is drawn every frame. → { size, centre(h, elev?), toHex(x, y), fit(cols, rows) → { w, h }, draw(ctx, state, ui, data, highlights) }
 */
export function createRenderer(size = 22, { yaw = 45, pitch = 35, elevPx = size * 0.6, makeCanvas = null } = {}) {
  const W = ROOT3 * size, cy = Math.cos((yaw * Math.PI) / 180), sy = Math.sin((yaw * Math.PI) / 180);
  const squash = Math.sin((pitch * Math.PI) / 180), lift = Math.cos((pitch * Math.PI) / 180) * elevPx;
  let off = { x: 0, y: 0 }, dims = { cols: 0, rows: 0 }, elevAt = () => 0, cache = null, fogCache = null;
  const world = h => ({ x: W * (h.c + (h.r & 1) / 2), y: 1.5 * size * h.r });
  const project = (x, y, elev = 0) => ({ x: x * cy - y * sy + off.x, y: (x * sy + y * cy) * squash - elev * lift + off.y });
  const centre = (h, elev = 0) => { const w = world(h); return project(w.x, w.y, elev); };
  const corners = (h, s = size, elev = 0) => {
    const w = world(h);
    return [0, 1, 2, 3, 4, 5].map(i => { const a = (Math.PI / 3) * i - Math.PI / 6; return project(w.x + s * Math.cos(a), w.y + s * Math.sin(a), elev); });
  };
  const hexPath = (ctx, h, s = size, elev = elevAt(h)) => {
    ctx.beginPath();
    corners(h, s, elev).forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y));
    ctx.closePath();
  };
  /** Terrain pass: every hex back to front, raised faces first. */
  function drawTerrain(ctx, state, data, hexes, depth) {
    for (const { c, r } of [...hexes].sort((a, b) => depth(a) - depth(b))) {
      const t = hexAt(state, data, { c, r });
      const cost = t.feature?.cost?.infantry ?? t.ground.cost.infantry, cover = t.feature?.cover;
      const g = t.oob ? 30 : cost == null ? 55 : t.featureKind === 'structure' ? 75 : cover === 'heavy' ? 105 : cover === 'light' ? 125 : 145;
      if (t.elev > 0) {   // the raised hex's front faces
        const top = corners({ c, r }, size, t.elev), base = corners({ c, r }, size, 0);
        ctx.fillStyle = `rgb(${g - 45},${g - 45},${g - 40})`;
        for (let i = 0; i < 6; i++) {
          const j = (i + 1) % 6;
          ctx.beginPath(); ctx.moveTo(top[i].x, top[i].y); ctx.lineTo(top[j].x, top[j].y); ctx.lineTo(base[j].x, base[j].y); ctx.lineTo(base[i].x, base[i].y); ctx.closePath(); ctx.fill();
        }
      }
      hexPath(ctx, { c, r }); ctx.fillStyle = `rgb(${g},${g},${g + 4})`; ctx.fill();
      ctx.strokeStyle = '#2b2e31'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  return {
    size, centre,
    fit(cols, rows, maxElev = 2) {
      dims = { cols, rows };
      off = { x: 0, y: 0 };
      const pts = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) pts.push(...corners({ c, r }), ...corners({ c, r }, size, maxElev));
      const minX = Math.min(...pts.map(p => p.x)), minY = Math.min(...pts.map(p => p.y)) - size, pad = size;
      off = { x: pad - minX, y: pad - minY };
      return { w: Math.ceil(Math.max(...pts.map(p => p.x)) - minX + 2 * pad), h: Math.ceil(Math.max(...pts.map(p => p.y)) - minY + 2 * pad) };
    },
    toHex(x, y) {   // nearest projected centre (maps are small); elevation as last drawn
      let best = null;
      for (let r = 0; r < dims.rows; r++) for (let c = 0; c < dims.cols; c++) {
        const p = centre({ c, r }, elevAt({ c, r })), d = (p.x - x) ** 2 + ((p.y - y) / squash) ** 2;
        if (!best || d < best.d) best = { c, r, d };
      }
      return best && best.d <= size * size ? { c: best.c, r: best.r } : null;
    },
    draw(ctx, state, ui, data, hl = { move: [], blue: [], target: [], aoe: [], icons: [], arc: null, fog: [], hidden: [], path: [], los: null, cover: null }) {
      elevAt = h => hexAt(state, data, h).elev;
      ctx.fillStyle = '#202326'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      const tiles = Object.fromEntries(['move', 'blue', 'target', 'aoe'].map(k => [k, new Set(hl[k])])), icons = Object.fromEntries(hl.icons.map(i => [i.unit, i.icon]));
      const hexes = [];
      for (let r = 0; r < state.map.rows; r++) for (let c = 0; c < state.map.cols; c++) hexes.push({ c, r });
      const depth = h => centre(h).y;
      const changes = state.map.changes, stamp = [changes.hexes, changes.segments, changes.structures, state.map.id];
      if (!makeCanvas) drawTerrain(ctx, state, data, hexes, depth);
      else {
        if (!cache || cache.stamp.some((x, i) => x !== stamp[i]) || cache.canvas.width !== ctx.canvas.width || cache.canvas.height !== ctx.canvas.height) {
          const canvas = cache?.canvas.width === ctx.canvas.width && cache.canvas.height === ctx.canvas.height ? cache.canvas : makeCanvas(ctx.canvas.width, ctx.canvas.height);
          const c2 = canvas.getContext('2d');
          c2.clearRect(0, 0, canvas.width, canvas.height);
          drawTerrain(c2, state, data, hexes, depth);
          cache = { canvas, stamp };
        }
        ctx.drawImage(cache.canvas, 0, 0);
      }
      for (const k of Object.keys(changes.smoke ?? {})) {
        const h = fromKey(k);
        if (isSmoked(state, h)) { hexPath(ctx, h); ctx.fillStyle = 'rgba(225,225,225,0.55)'; ctx.fill(); }
      }
      if (hl.fog.length) {   // fog of war: cool, desaturated; its own cached layer, redrawn when the fogged set changes
        if (!makeCanvas) for (const k of hl.fog) { hexPath(ctx, fromKey(k)); ctx.fillStyle = 'rgba(28,36,54,0.38)'; ctx.fill(); }
        else {
          if (fogCache?.ref !== hl.fog || fogCache.canvas.width !== ctx.canvas.width || fogCache.canvas.height !== ctx.canvas.height) {
            const canvas = fogCache?.canvas.width === ctx.canvas.width && fogCache.canvas.height === ctx.canvas.height ? fogCache.canvas : makeCanvas(ctx.canvas.width, ctx.canvas.height);
            const c2 = canvas.getContext('2d');
            c2.clearRect(0, 0, canvas.width, canvas.height); c2.fillStyle = 'rgba(28,36,54,0.38)';
            for (const k of hl.fog) { hexPath(c2, fromKey(k)); c2.fill(); }
            fogCache = { canvas, ref: hl.fog };
          }
          ctx.drawImage(fogCache.canvas, 0, 0);
        }
      }
      // overlay shapes (art direction §3.1): never colour alone
      for (const k of tiles.aoe) {   // area: diagonal hatch
        const h = fromKey(k);
        ctx.save(); hexPath(ctx, h); ctx.clip(); ctx.fillStyle = 'rgba(255,140,60,0.22)'; ctx.fill();
        const { x, y } = centre(h, elevAt(h)); ctx.beginPath();
        for (let d = -2 * size; d <= 2 * size; d += size / 3) { ctx.moveTo(x + d - size, y + size); ctx.lineTo(x + d + size, y - size); }
        ctx.strokeStyle = 'rgba(255,140,60,0.75)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
      }
      for (const k of tiles.move) { hexPath(ctx, fromKey(k), size * 0.8); ctx.lineWidth = 2; ctx.strokeStyle = '#7fd07f'; ctx.stroke(); }   // move: thin solid
      ctx.setLineDash([size * 0.3, size * 0.2]);   // deploy / board / exit / supply: dashed
      for (const k of tiles.blue) { hexPath(ctx, fromKey(k), size * 0.8); ctx.lineWidth = 2; ctx.strokeStyle = '#4aa8ff'; ctx.stroke(); }
      ctx.setLineDash([]);
      for (const k of tiles.target) {   // targets: outline + corner chevrons pointing inward
        const h = fromKey(k), cs = corners(h, size * 0.85, elevAt(h)), c0 = centre(h, elevAt(h));
        hexPath(ctx, h, size * 0.85); ctx.lineWidth = 2; ctx.strokeStyle = '#ff6a4a'; ctx.stroke();
        ctx.beginPath();
        for (const p of cs) { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (c0.x - p.x) * 0.3, p.y + (c0.y - p.y) * 0.3); }
        ctx.lineWidth = 3; ctx.stroke();
      }
      if (hl.arc) {   // the selected unit's firing arc: a thin yellow line out to its range (2026-11-28)
        const { pos, facing, deg, range } = hl.arc, w0 = world(pos), e = elevAt(pos), R = range * W, mid = (facing * 60 * Math.PI) / 180, half = (deg * Math.PI) / 360;
        ctx.beginPath();
        const p0 = project(w0.x, w0.y, e); ctx.moveTo(p0.x, p0.y);
        for (let i = 0; i <= 24; i++) {
          const a = mid - half + (2 * half * i) / 24, p = project(w0.x + R * Math.cos(a), w0.y + R * Math.sin(a), e);
          ctx.lineTo(p.x, p.y);
        }
        ctx.closePath(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#F2D43C'; ctx.stroke();
      }
      for (const [id, st] of Object.entries(mapOf(state, data).structures)) {
        if (!st.team || isCollapsed(state, id)) continue;
        for (const k of st.hexes) { hexPath(ctx, fromKey(k), size * 0.55); ctx.fillStyle = TEAM[st.team]; ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; }
      }
      const defs = Object.fromEntries(mapOf(state, data).points.map(p => [p.id, p]));
      for (const p of state.points) {
        const h = fromKey(defs[p.id].hex);
        hexPath(ctx, h, size * 0.75); ctx.lineWidth = 3; ctx.strokeStyle = p.owner ? TEAM[p.owner] : '#E6D8A8'; ctx.stroke();   // neutral: bone
        const { x, y } = centre(h, elevAt(h));
        ctx.fillStyle = '#e8e8c0'; ctx.font = `${size * 0.5}px sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(defs[p.id].kind === 'vp' ? '★' : defs[p.id].kind[0].toUpperCase(), x, y - size * 0.3);
      }
      if (hl.path.length > 1) {   // move preview: the path and a pip on each hex it enters (no numbers, SPEC §8)
        const pts = hl.path.map(p => centre(fromKey(p.key), elevAt(fromKey(p.key))));
        ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y)); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(184,255,184,0.85)'; ctx.stroke();
        for (const p of pts.slice(1)) { ctx.beginPath(); ctx.arc(p.x, p.y, size * 0.12, 0, 2 * Math.PI); ctx.fillStyle = '#b8ffb8'; ctx.fill(); }
      }
      if (hl.los) {   // attack preview: sight line — solid clear, dotted obscured, a cross when blocked
        const a = centre(hl.los.from, elevAt(hl.los.from)), b = centre(hl.los.to, elevAt(hl.los.to));
        ctx.setLineDash(hl.los.kind === 'obscured' ? [size * 0.15, size * 0.15] : []);
        ctx.beginPath(); ctx.moveTo(a.x, a.y - size * 0.45); ctx.lineTo(b.x, b.y - size * 0.45); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
        ctx.setLineDash([]);
        if (hl.los.kind === 'blocked') {
          const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - size * 0.45 }, r = size * 0.25;
          ctx.beginPath(); ctx.moveTo(m.x - r, m.y - r); ctx.lineTo(m.x + r, m.y + r); ctx.moveTo(m.x + r, m.y - r); ctx.lineTo(m.x - r, m.y + r); ctx.strokeStyle = '#ff6a4a'; ctx.lineWidth = 3; ctx.stroke();
        }
      }
      const hidden = new Set(hl.hidden), zoom = size / 22;   // banner declutter by zoom (art direction §3.3)
      const units = Object.values(state.units).filter(u => u.fsm.location !== 'LOADED' && !hidden.has(u.id)).sort((a, b) => depth(a.pos) - depth(b.pos));
      for (const u of units) {
        const ground = centre(u.pos, elevAt(u.pos)), x = ground.x, y = ground.y - size * 0.45;   // upright token standing on its hex
        ctx.beginPath(); ctx.ellipse(ground.x, ground.y, size * 0.5, size * 0.5 * squash, 0, 0, 2 * Math.PI); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, size * 0.55, 0, 2 * Math.PI);
        ctx.fillStyle = u.team ? TEAM[u.team] : '#888'; ctx.globalAlpha = u.fsm.life === 'CONSTRUCTING' ? 0.3 : u.fsm.action === 'EXHAUSTED' ? 0.55 : 1; ctx.fill(); ctx.globalAlpha = 1;
        if (u.id === ui.selected) { ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
        if (ui.preview?.cmd?.target === u.id) { ctx.lineWidth = 3; ctx.strokeStyle = '#ffcc33'; ctx.stroke(); }
        const a = (Math.PI / 3) * u.facing, w = world(u.pos), tip = project(w.x + size * 0.9 * Math.cos(a), w.y + size * 0.9 * Math.sin(a), elevAt(u.pos));
        ctx.beginPath(); ctx.moveTo(ground.x, ground.y); ctx.lineTo(tip.x, tip.y); ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.stroke();
        ctx.textAlign = 'center';
        if (zoom >= 0.8) { ctx.fillStyle = '#fff'; ctx.font = `bold ${size * 0.55}px sans-serif`; ctx.fillText(KIND[u.kind] ?? '?', x, y + size * 0.2); }
        banner(ctx, u, x, y - size * 0.95, data, zoom, Object.values(state.units).filter(p => p.container === u.id).length);
        if (icons[u.id]) {   // board / supply badge above the token
          ctx.beginPath(); ctx.arc(x + size * 0.55, y - size * 0.75, size * 0.32, 0, 2 * Math.PI); ctx.fillStyle = '#4aa8ff'; ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = `bold ${size * 0.4}px sans-serif`; ctx.fillText(icons[u.id] === 'supply' ? 'S' : 'B', x + size * 0.55, y - size * 0.62);
        }
      }
      if (ui.preview?.cmd?.type === 'Move') { hexPath(ctx, ui.preview.cmd.to, size * 0.8); ctx.lineWidth = 3; ctx.strokeStyle = '#b8ffb8'; ctx.stroke(); }
      if (hl.cover && COVER[hl.cover.kind]) {   // cover the destination gives against the nearest seen enemy
        const c = centre(hl.cover.hex, elevAt(hl.cover.hex));
        ctx.font = `bold ${size * 0.6}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = COVER[hl.cover.kind][1]; ctx.fillText(COVER[hl.cover.kind][0], c.x, c.y + size * 0.2);
      }
    },
  };
}

