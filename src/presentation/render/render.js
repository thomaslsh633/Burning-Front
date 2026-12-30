// The renderer (D3-2, from the G greybox view): Canvas 2D, quarter view (45° turn, camera 35° above the ground; SPEC §9).
// Passes: terrain (grey steps by terrain, raised faces) drawn once into an offscreen canvas and redrawn only when the map
// changes (a building falls, a wreck is placed) or the camera does; each frame then blits it and draws the hex grid while
// an order is being chosen (S5: only then, so the ground shows no hex outline otherwise), smoke, the
// controller's highlights with their shapes (move green solid, deploy / board / exit / supply blue dashed, targets red with
// corner chevrons, area orange hatch; while ordering a unit that takes cover, its nearby cover edges as three-tone bands), fog of war, sector borders (borders.js: straight lines through the midpoints between
// tile centres; a side's territory outlined just inside it in its blue / red), structures' owners, points (side-coloured rings), the move path with pips, the sight line,
// units (enemies the side cannot see are not drawn) with banners (banner.js; faction colours from colours.js)
// and B / S icons, the move preview's cover shields (the banner's icons); the player's effects (effects.js, T7): scorch and vehicle dust under the units,
// the bursts of landed shots over them. Reads state; never changes it.
import { hexAt, mapOf, isCollapsed, isUnbuilt, isSmoked, edgeAt } from '../../logic/terrain/index.js';
import { fromKey, neighbour } from '../../logic/hex/index.js';
import { sectorOwners } from '../../logic/capture/index.js';
import { moveClass } from '../../logic/movement/index.js';
import { bannerModel, drawBanner, drawCover, coverColour } from './banner.js';
import { sectorBorders } from './borders.js';
import { hexOfPoint, hexRgb, rgbCss, drawTrenches, trenchSpots, pitRing, drawPit } from '../terrain/index.js';
import { teamColour, sideColour } from './colours.js';
import { drawImpacts, drawScorches, drawTrails } from './effects.js';
import { liftGround } from './relief.js';

const ROOT3 = Math.sqrt(3), FOG = [28, 36, 54, 0.38];   // fog of war: cool, desaturated
const PLAIN_FX = { kind: 'dust', earth: '#5E4C38', dust: '#B8AA8C' };   // without a ground: dry earth
// hex-edge lines (map and placed): earth and stone tones, wire dashed (BS 381C-like, no neon)
const LINE = { hedge: '#5E6342', fence: '#8A7350', stone_wall: '#9A958C', low_wall: '#8F8A80', balustrade: '#A8A39A', rubble_wall: '#7D776E', sandbag_row: '#C2A878', wire: '#5B5B58' };

/**
 * Quarter view (2026-11-28): the map turned `yaw` degrees and seen from `pitch` degrees above the ground, so ground depth
 * shrinks to sin(pitch); hexes rise by their elevation (with a ground: onto its continuous surface, S4, else as terraces).
 * size: hex radius in px.
 * makeCanvas(w, h): an offscreen canvas for the terrain cache (document.createElement in a browser); without it the
 * terrain is drawn every frame. bannerPx: the banners' size in px, the same at every zoom. cull() → { x, y, w, h } | null:
 * the part of the canvas on screen; terrain outside it is skipped (the board passes it while the camera glides).
 * models: presentation/models createModels(); a unit whose squad has a model is drawn as it (D7-1; infantry squads as their soldiers, D7-2h), others as a disc.
 * ground: presentation/terrain createGround(); with it the ground is the painted world image (T1), else grey steps by cover.
 * props: presentation/models createPropSprites(); with it (and ground) objects stand as their props (T4), else as flat marks.
 * lines: presentation/models createLineSprites(); with it (and ground) walls, hedges, fences, sandbags and wire stand as their
 * line meshes (T5), else as flat strokes on the hex edges.
 * structures: presentation/models createStructureSprites(); with it (and ground) buildings stand as their meshes, intact,
 * damaged or in ruins, and capture points carry their masts (T6), else as flat footprint marks.
 * bakes: presentation/models createBakeBudget() or createBakeQueue(), the one the sprite makers share; each draw opens and
 * ends its frame, and a terrain cache drawn while a bake was refused (missed()) is drawn again (with the worker's queue
 * only when terrainNews() says it could change) (performance-plan steps 1–2).
 * → { size, centre(h, elev?), toHex(x, y), toGround(x, y), fromGround(p), fit(cols, rows) → { w, h }, draw(ctx, state, ui, data, highlights) }
 */
export function createRenderer(size = 22, { yaw = 45, pitch = 35, elevPx = size * 0.6, makeCanvas = null, bannerPx = 29, cull = null, models = null, ground = null, props = null, lines = null, structures = null, bakes = null } = {}) {
  const W = ROOT3 * size, cy = Math.cos((yaw * Math.PI) / 180), sy = Math.sin((yaw * Math.PI) / 180);
  const squash = Math.sin((pitch * Math.PI) / 180), lift = Math.cos((pitch * Math.PI) / 180) * elevPx;
  let off = { x: 0, y: 0 }, dims = { cols: 0, rows: 0 }, elevAt = () => 0, surface = null, cache = null, bed = null, fogCache = null, borders = { m: null }, meshed = new Set();
  const world = h => ({ x: W * (h.c + (h.r & 1) / 2), y: 1.5 * size * h.r });
  const project = (x, y, elev = 0) => ({ x: x * cy - y * sy + off.x, y: (x * sy + y * cy) * squash - elev * lift + off.y });
  const centre = (h, elev = 0) => { const w = world(h); return project(w.x, w.y, elev); };
  /** A hex's corners at radius s: at elev, else each on the ground surface (a terrace hex: all at its elevation). */
  const corners = (h, s = size, elev) => {
    const w = world(h);
    return [0, 1, 2, 3, 4, 5].map(i => {
      const a = (Math.PI / 3) * i - Math.PI / 6, x = w.x + s * Math.cos(a), y = w.y + s * Math.sin(a);
      return project(x, y, elev ?? (surface ? surface.at(x / size, y / size) : elevAt(h)));
    });
  };
  const hexPath = (ctx, h, s = size, elev) => {
    ctx.beginPath();
    corners(h, s, elev).forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y));
    ctx.closePath();
  };
  /** Canvas point → ground point in hex radii (elevation 0), the same at every turn and zoom. */
  const toGround = (x, y) => { const X = x - off.x, Y = (y - off.y) / squash; return { u: (X * cy + Y * sy) / size, v: (Y * cy - X * sy) / size }; };
  /** The map's sector border lines (borders.js), worked out once per map. */
  const bordersOf = m => (borders.m === m ? borders : (borders = { m, ...sectorBorders(m) }));
  /** Border points (hex radius units) into the current path. */
  const trace = (ctx, pts) => pts.forEach((p, i) => { const q = project(p.x * size, p.y * size, surface ? surface.at(p.x, p.y) : p.e); ctx[i ? 'lineTo' : 'moveTo'](q.x, q.y); });
  /** The fogged hexes as one path and one fill. */
  function fogFill(ctx, keys) {
    ctx.beginPath();
    for (const k of keys) { corners(fromKey(k)).forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q.x, q.y)); ctx.closePath(); }
    ctx.fill();
  }
  /** A line piece across a slope: the vertical shear (screen dy per dx) that puts both its ends on the ground. */
  const tiltOf = p => {
    if (!surface || !p.length) return 0;
    const a = (p.angle * Math.PI) / 180, d = ((p.length / 2) * (W / 7)) / size, du = Math.cos(a) * d, dv = Math.sin(a) * d, dx = 2 * (du * cy - dv * sy) * size;
    return Math.abs(dx) < 2 ? 0 : Math.max(-1, Math.min(1, (-(surface.at(p.u + du, p.v + dv) - surface.at(p.u - du, p.v - dv)) * lift) / dx));
  };
  /** A line piece (terrain linesOf: its middle u, v in hex radii, angle in degrees on the map, length in m) standing at canvas
   *  point q: its mesh, sheared to lie on a slope, else a flat stroke in its look's colour. */
  function drawPiece(ctx, p, q) {
    const tilt = tiltOf(p);
    if (tilt) { ctx.save(); ctx.transform(1, tilt, 0, 1, 0, -tilt * q.x); }
    if (!lines.draw(ctx, p.model, p.look.colour, q.x, q.y, { angle: p.angle + yaw, length: p.length, broken: p.broken, v: p.variant, snow: p.look.snow, scale: W / 7, pitch, bake: !cull })) {
      const s = (p.length / 2) * (W / 7), a = ((p.angle + yaw) * Math.PI) / 180;   // no mesh for the model: a flat stroke
      ctx.strokeStyle = p.look.colour; ctx.lineWidth = Math.max(2, size * 0.16); ctx.beginPath();
      ctx.moveTo(q.x - Math.cos(a) * s, q.y - Math.sin(a) * s * squash); ctx.lineTo(q.x + Math.cos(a) * s, q.y + Math.sin(a) * s * squash); ctx.stroke();
    }
    if (tilt) ctx.restore();
    return true;
  }
  /** The painted ground (presentation/terrain) through the view: the world image drawn flat and lifted onto the map's
   *  continuous height surface (relief.js, S4: slopes and hillshade, no cliff faces), then every hex back
   *  to front: what stands on it, on the surface: its props (T4, seeded by the hex), else a flat stand-in mark in its
   *  look's colour (a look whose model has no mesh yet). Props are part of the cached terrain: units are drawn over them.
   *  While the camera glides (cull given) props use the frames already baked and only the box on screen is lifted.
   *  parts: the bed (the painted ground lifted onto its surface, its trenches) and what stands on it, either alone. */
  function drawGround(ctx, state, data, hexes, depth, box, { bed = true, standing = true } = {}) {
    const img = ground.imageFor(state, data), s = size / img.k, m = mapOf(state, data);
    const paint = elev => {
      const o = project(img.u0 * size, img.v0 * size, elev);
      ctx.save(); ctx.transform(cy * s, sy * squash * s, -sy * s, cy * squash * s, o.x, o.y); ctx.imageSmoothingEnabled = true; ctx.drawImage(img.canvas, 0, 0); ctx.restore();
    };
    const mark = (h, t, look) => {   // shortcut: flat marks stand in for buildings and wrecks, until T6 draws their models
      const colour = t.featureKind === 'wreck' ? '#4E4A44' : look?.colour;
      if (t.featureKind === 'structure') hexPath(ctx, h, size * 0.86);   // a building: its footprint; anything else a soft round clump
      else {   // jittered and sized by the hex key, so a forest is no dot lattice
        const j = k => (((h.c * 92821 + h.r * 68917 + k * 7919) % 1009) + 1009) % 1009 / 1009, w = world(h), x = w.x + (j(1) - 0.5) * 0.4 * size, y = w.y + (j(2) - 0.5) * 0.4 * size;
        const p = project(x, y, lev(x / size, y / size)), rad = size * (0.45 + 0.2 * j(3));
        ctx.beginPath(); ctx.ellipse(p.x, p.y, rad, rad * squash, 0, 0, 2 * Math.PI);
      }
      ctx.fillStyle = colour; ctx.globalAlpha = t.featureKind === 'structure' ? 0.85 : 0.5; ctx.fill(); ctx.globalAlpha = 1;
    };
    const lev = (u, v) => (surface ? surface.at(u, v) : 0);   // the ground's height at world point (u, v), hex radii
    /** A building's base: the lowest ground under its footprint's corners, so no side floats over a slope. */
    const footOf = hs => {
      if (!surface) return 0;
      let lo = Infinity;
      for (const x of hs) { const w = world(x); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 6; lo = Math.min(lo, surface.at(w.x / size + Math.cos(a), w.y / size + Math.sin(a))); } }
      return lo;
    };
    const reach = 2 * size, tall = 15 * (W / 7);   // a prop's base this far off the canvas can still show (a 15 m tree below its bottom edge)
    const off = q => q.x < -reach || q.x > ctx.canvas.width + reach || q.y < -reach || q.y > ctx.canvas.height + tall;
    // line pieces by the hex that draws them: an edge piece goes with the one behind of its two hexes, so the hex in front
    // (its props) draws over it
    const inMap = h => h.c >= 0 && h.r >= 0 && h.c < m.cols && h.r < m.rows, linesBy = new Map();
    for (const p of lines ? ground.linesOf?.(state, data) ?? [] : []) {
      const a = (p.angle * Math.PI) / 180, nu = -Math.sin(a) * 0.08, nv = Math.cos(a) * 0.08;
      const h = p.length ? [hexOfPoint(p.u + nu, p.v + nv), hexOfPoint(p.u - nu, p.v - nv)].filter(inMap).sort((x, y) => depth(x) - depth(y))[0] : hexOfPoint(p.u, p.v);
      if (h && inMap(h)) { const k = `${h.c},${h.r}`; if (!linesBy.has(k)) linesBy.set(k, []); linesBy.get(k).push(p); }
    }
    // buildings by the front hex of their footprint (it draws last of them); the hexes a mesh covers get no stand-in mark,
    // and a ruin's hexes not the rubble props its collapse left (the ruin mesh is that rubble)
    const structsBy = new Map(), built = new Set(), ruinOf = new Map(), rulesS = data.rules.terrain.structures;
    meshed = built;
    for (const p of structures ? [...(ground.structuresOf?.(state, data) ?? []), ...(ground.pointsOf?.(state, data) ?? []), ...(ground.decorOf?.(state, data) ?? [])] : []) {   // buildings, point masts, decor
      if (p.prop ? !props : !structures.has(p.model)) continue;
      const front = p.hexes.filter(inMap).sort((a, b) => depth(b) - depth(a))[0];
      if (!front) continue;
      const k = `${front.c},${front.r}`; if (!structsBy.has(k)) structsBy.set(k, []); structsBy.get(k).push(p);
      if (p.state === 'ruin') for (const x of p.hexes) ruinOf.set(`${x.c},${x.r}`, rulesS[p.kind].leaves ?? null); else built.add(p.id);
    }
    /** What stands on hex h, back to front: its props (else a stand-in mark), the line pieces and the buildings it draws. */
    const standOn = (h, t) => {
      const items = (structsBy.get(`${h.c},${h.r}`) ?? []).map(p => ({ q: project(p.u * size, p.v * size, p.prop ? lev(p.u, p.v) : footOf(p.hexes)), draw: q => p.prop
        ? props.draw(ctx, p.model, p.look.colour, p.variant, q.x, q.y, { angle: p.angle + yaw, scale: W / 7, pitch, snow: p.look.snow, bake: !cull })
        : structures.draw(ctx, p.model, p.look.colour, q.x, q.y, { angle: p.angle + yaw, cells: p.cells, state: p.state, v: p.variant, snow: p.look.snow, scale: W / 7, pitch, bake: !cull }) }));
      items.push(...(linesBy.get(`${h.c},${h.r}`) ?? []).map(p => ({ q: project(p.u * size, p.v * size, lev(p.u, p.v)), draw: q => drawPiece(ctx, p, q) })));
      const id = t.featureKind === 'structure' ? m.structures[t.featureId]?.kind : t.featureKind === 'object' ? t.featureId : null;
      const look = id && ground.lookAt(state, data, id);
      let stand = t.featureKind === 'wreck' || (!!look?.colour && !['feature', 'ground', 'decal'].includes(look.class));   // a trench: its cut (S7); a crater (the map's or a shell's) or a dune (S8): in the ground image (T3)
      if ((t.featureKind === 'structure' && built.has(t.featureId)) || (t.featureKind === 'object' && ruinOf.get(`${h.c},${h.r}`) === t.featureId)) stand = false;   // drawn as the building or its ruin
      const owner = t.featureKind === 'structure' && built.has(t.featureId) && m.structures[t.featureId].team;
      if (owner) {   // the owner's plot under the building: a soft round tint per hex, no hex outline (S5)
        const w = world(h), q = project(w.x, w.y, lev(w.x / size, w.y / size)), rgb = hexRgb(teamColour(state, owner));
        ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, squash);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.1); g.addColorStop(0, rgbCss(rgb, 0.3)); g.addColorStop(0.6, rgbCss(rgb, 0.22)); g.addColorStop(1, rgbCss(rgb, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size * 1.1, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
      }
      if (stand && props && t.featureKind === 'object' && look.class === 'prop') {
        for (const p of ground.propsAt(state, data, h, id)) items.push({ q: project(p.u * size, p.v * size, lev(p.u, p.v)), draw: q => props.draw(ctx, p.model, look.colour, p.variant, q.x, q.y, { angle: p.turn + yaw, scale: W / 7, pitch, snow: look.snow, bake: !cull }) });
        stand = false;
      }
      let drawn = true;
      for (const it of items.sort((a, b) => a.q.y - b.q.y)) if (!off(it.q)) drawn = it.draw(it.q) && drawn;
      if (stand || !drawn) mark(h, t, look);
    };
    if (bed) {
      paint(0);
      if (surface) liftGround(ctx, box ?? { x: 0, y: 0, w: ctx.canvas.width, h: ctx.canvas.height }, (x, y) => { const g = toGround(x, y); return surface.at(g.u, g.v); }, { lift, elevPx, squash, peak: surface.max });
      const trenchLook = ground.trenchesOf && ground.lookAt(state, data, 'trench');   // trenches: cuts on the lifted ground, lit by the view (S7)
      if (trenchLook) drawTrenches(ctx, ground.trenchesOf(state, data), { at: (u, v) => project(u * size, v * size, lev(u, v)), px: size, squash, turn: [cy, sy] }, trenchLook, hexRgb);
    }
    if (standing) for (const [h, t] of hexes.map(h => [h, hexAt(state, data, h)]).sort((a, b) => depth(a[0]) - depth(b[0]))) standOn(h, t);
  }
  /** Terrain pass: the painted ground when there is one (parts: drawGround's), else grey steps: every hex back to front, raised faces first. */
  function drawTerrain(ctx, state, data, hexes, depth, parts) {
    const box = cull?.(), m = 2 * size, seen = h => { const p = centre(h); return p.x > box.x - m && p.x < box.x + box.w + m && p.y > box.y - m && p.y < box.y + box.h + m; };
    if (ground) drawGround(ctx, state, data, box ? hexes.filter(seen) : hexes, depth, box, parts);
    else for (const { c, r } of [...(box ? hexes.filter(seen) : hexes)].sort((a, b) => depth(a) - depth(b))) {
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
      if (t.featureKind === 'object' && t.feature.group === 'defensive') {   // tank traps: a dark cross
        const p = corners({ c, r }, size * 0.45, t.elev);
        ctx.strokeStyle = '#3A3631'; ctx.lineWidth = Math.max(2, size * 0.12);
        ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[3].x, p[3].y); ctx.moveTo(p[1].x, p[1].y); ctx.lineTo(p[4].x, p[4].y); ctx.stroke();
      }
    }
    // hex-edge lines (hedges, walls, sandbags, wire; map and placed) as flat strokes, without line meshes: edge d of a hex runs from its corner d to corner d + 1
    const edgeKeys = ground && lines ? [] : [...Object.keys(mapOf(state, data).edges), ...Object.keys(state.map.changes.segments).filter(k => k.startsWith('placed:')).map(k => k.slice(7))];
    for (const ek of new Set(edgeKeys)) {
      const [c, r, d] = ek.split(',').map(Number), h = { c, r }, e = edgeAt(state, data, h, neighbour(h, d));
      if (!e || !LINE[e.kind]) continue;
      const p = corners(h, size, hexAt(state, data, h).elev);
      ctx.strokeStyle = LINE[e.kind]; ctx.lineWidth = Math.max(2, size * (e.kind === 'wire' ? 0.08 : 0.16)); ctx.setLineDash(e.kind === 'wire' ? [size * 0.12, size * 0.08] : []);
      ctx.beginPath(); ctx.moveTo(p[d].x, p[d].y); ctx.lineTo(p[(d + 1) % 6].x, p[(d + 1) % 6].y); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  return {
    size, centre,
    /** toGround(x, y): canvas point → ground point in hex radii (elevation 0); fromGround maps it back. */
    toGround,
    fromGround(p) { return project(p.u * size, p.v * size); },
    fit(cols, rows, maxElev = 2) {
      dims = { cols, rows };
      off = { x: 0, y: 0 };
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c += r === 0 || r === rows - 1 ? 1 : cols - 1) {   // the rim holds the extremes
        for (const p of [...corners({ c, r }, size, 0), ...corners({ c, r }, size, maxElev)]) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
      }
      const pad = size;
      minY -= size;
      off = { x: pad - minX, y: pad - minY };
      return { w: Math.ceil(maxX - minX + 2 * pad), h: Math.ceil(maxY - minY + 2 * pad) };
    },
    toHex(x, y) {   // nearest projected centre (maps are small); elevation as last drawn
      let best = null;
      for (let r = 0; r < dims.rows; r++) for (let c = 0; c < dims.cols; c++) {
        const p = centre({ c, r }, elevAt({ c, r })), d = (p.x - x) ** 2 + ((p.y - y) / squash) ** 2;
        if (!best || d < best.d) best = { c, r, d };
      }
      return best && best.d <= size * size ? { c: best.c, r: best.r } : null;
    },
    /** fx: the event player's frame (presentation/animation) — units shown mid-move, units fading out, a shot in flight. */
    draw(ctx, state, ui, data, hl = { move: [], blue: [], target: [], aoe: [], icons: [], arc: null, fog: [], hidden: [], path: [], los: null, cover: null, mines: [], found: [], sound: [], strikes: [] }, fx = null) {
      const surf = ground?.surfaceOf?.(state, data);
      surface = surf && !surf.flat ? surf : null;   // with a ground: hexes stand on its surface (S4), else on their terrace
      elevAt = surface ? h => { const w = world(h); return surface.at(w.x / size, w.y / size); } : h => hexAt(state, data, h).elev;
      bakes?.startFrame();
      ctx.fillStyle = '#202326'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      const tiles = Object.fromEntries(['move', 'blue', 'target', 'aoe'].map(k => [k, new Set(hl[k])])), icons = Object.fromEntries(hl.icons.map(i => [i.unit, i.icon]));
      const hexes = [];
      for (let r = 0; r < state.map.rows; r++) for (let c = 0; c < state.map.cols; c++) hexes.push({ c, r });
      const depth = h => centre(h).y;
      const changes = state.map.changes, stamp = [changes.hexes, changes.segments, changes.structures, state.map.id];
      if (!makeCanvas) drawTerrain(ctx, state, data, hexes, depth);
      else {
        const fits = c => c?.width === ctx.canvas.width && c.height === ctx.canvas.height, stale = !cache || cache.stamp.some((x, i) => x !== stamp[i]) || !fits(cache.canvas);
        if (stale || (!cache.done && (!bakes?.terrainNews || bakes.terrainNews()))) {   // not done: props or buildings were still to bake; the ground bed kept meanwhile, so only they are drawn again
          const canvas = fits(cache?.canvas) ? cache.canvas : makeCanvas(ctx.canvas.width, ctx.canvas.height), c2 = canvas.getContext('2d');
          if (ground && (stale || !bed)) {
            bed = fits(bed) ? bed : makeCanvas(ctx.canvas.width, ctx.canvas.height);
            const b = bed.getContext('2d'); b.clearRect(0, 0, bed.width, bed.height); drawTerrain(b, state, data, hexes, depth, { standing: false });
          }
          const missed = bakes?.missed();
          c2.clearRect(0, 0, canvas.width, canvas.height);
          if (ground) { c2.drawImage(bed, 0, 0); drawTerrain(c2, state, data, hexes, depth, { bed: false }); } else drawTerrain(c2, state, data, hexes, depth);
          cache = { canvas, stamp, done: bakes?.missed() === missed };
          if (cache.done) bed = null;   // a full map's canvas: kept only while needed
        }
        ctx.drawImage(cache.canvas, 0, 0);
      }
      if (ground && (tiles.move.size || tiles.blue.size || tiles.target.size || tiles.aoe.size)) {   // the grid only while an order is chosen (S5), faint (art-direction §11.1: ≤ 15 %), fainter zoomed out
        ctx.beginPath();
        for (const h of hexes) {   // each edge once: a hex draws its west and north edges (corners 3-4-5-0), the rim hexes the rest
          const p = corners(h), odd = h.r & 1, out = (c, r) => c < 0 || r < 0 || c >= state.map.cols || r >= state.map.rows;
          ctx.moveTo(p[3].x, p[3].y); ctx.lineTo(p[4].x, p[4].y); ctx.lineTo(p[5].x, p[5].y); ctx.lineTo(p[0].x, p[0].y);
          [[h.c + 1, h.r], [h.c + odd, h.r + 1], [h.c - 1 + odd, h.r + 1]].forEach(([c, r], i) => { if (out(c, r)) { ctx.moveTo(p[i].x, p[i].y); ctx.lineTo(p[i + 1].x, p[i + 1].y); } });   // east, south-east, south-west
        }
        ctx.strokeStyle = `rgba(20,22,26,${(0.1 * Math.min(1, size / 22)).toFixed(3)})`; ctx.lineWidth = 1; ctx.stroke();
      }
      for (const [list, stroke] of [[hl.mines, '#C8553D'], [hl.found, '#D9A62E']]) for (const k of list ?? []) {   // own mines; enemy mines its detectors found (amber, crossed)
        const p = centre(fromKey(k), elevAt(fromKey(k))), r = size * 0.18;
        ctx.fillStyle = '#3A3631'; ctx.strokeStyle = stroke; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        if (list === hl.found) { ctx.beginPath(); ctx.moveTo(p.x - r, p.y - r); ctx.lineTo(p.x + r, p.y + r); ctx.moveTo(p.x + r, p.y - r); ctx.lineTo(p.x - r, p.y + r); ctx.stroke(); }
      }
      for (const st of hl.strikes ?? []) {   // a delayed barrage on its way: red hatched hexes, seen by both sides (SPEC §10)
        const h = fromKey(st.hex), c = centre(h, elevAt(h));
        hexPath(ctx, h, size * 0.92); ctx.fillStyle = 'rgba(200,60,50,0.22)'; ctx.fill();
        ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(248,113,113,0.9)'; ctx.stroke(); ctx.setLineDash([]);
        ctx.save(); hexPath(ctx, h, size * 0.92); ctx.clip(); ctx.beginPath();
        for (let i = -2; i <= 2; i++) { ctx.moveTo(c.x + i * size * 0.4 - size, c.y + size); ctx.lineTo(c.x + i * size * 0.4 + size, c.y - size); }
        ctx.strokeStyle = 'rgba(248,113,113,0.5)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
      }
      for (const k of hl.sound ?? []) {   // counter-battery: where enemy guns fired from (amber dashed ring)
        hexPath(ctx, fromKey(k), size * 0.6); ctx.setLineDash([3, 3]); ctx.lineWidth = 2; ctx.strokeStyle = '#D9A62E'; ctx.stroke(); ctx.setLineDash([]);
      }
      for (const k of Object.keys(changes.smoke ?? {})) {
        const h = fromKey(k);
        if (isSmoked(state, h)) { hexPath(ctx, h); ctx.fillStyle = 'rgba(225,225,225,0.55)'; ctx.fill(); }
      }
      if (hl.fog.length) {   // fog of war: cool, desaturated; its own cached layer, redrawn when the fogged set changes
        if (makeCanvas) {
          if (fogCache?.ref !== hl.fog || fogCache.canvas.width !== ctx.canvas.width || fogCache.canvas.height !== ctx.canvas.height) {
            const canvas = fogCache?.canvas.width === ctx.canvas.width && fogCache.canvas.height === ctx.canvas.height ? fogCache.canvas : makeCanvas(ctx.canvas.width, ctx.canvas.height);
            const c2 = canvas.getContext('2d');
            c2.clearRect(0, 0, canvas.width, canvas.height); c2.fillStyle = `rgba(${FOG.join(',')})`;
            fogFill(c2, hl.fog);
            fogCache = { canvas, ref: hl.fog };
          }
          ctx.drawImage(fogCache.canvas, 0, 0);
        } else { ctx.fillStyle = `rgba(${FOG.join(',')})`; fogFill(ctx, hl.fog); }
      }
      const m = mapOf(state, data);
      if (m.sectors.length) {   // sector borders (legacy v132 / v135): straight lines between sectors; a side's territory outlined inside it in its colour
        const owners = sectorOwners(state, data), { runs, loops } = bordersOf(m);
        ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath();
        for (const [id, rs] of Object.entries(runs)) for (const r of rs) if (r.nb in runs && id < r.nb) trace(ctx, r.pts);   // each shared border once
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(236,240,244,0.55)'; ctx.stroke();
        for (const [id, team] of Object.entries(owners)) {
          const edge = team ? runs[id].filter(r => owners[r.nb] !== team) : [];   // not between two sectors of the same side
          if (!edge.length) continue;
          ctx.save(); ctx.beginPath();
          for (const l of loops[id]) { trace(ctx, l); ctx.closePath(); }
          ctx.clip('evenodd');   // the wide stroke shows only on the sector's own side
          ctx.beginPath(); for (const r of edge) trace(ctx, r.pts);
          ctx.lineWidth = 6; ctx.strokeStyle = sideColour(state, team); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
      // overlay shapes (art direction §3.1): never colour alone
      for (const k of tiles.aoe) {   // area: diagonal hatch
        const h = fromKey(k);
        ctx.save(); hexPath(ctx, h); ctx.clip(); ctx.fillStyle = 'rgba(255,140,60,0.22)'; ctx.fill();
        const { x, y } = centre(h, elevAt(h)); ctx.beginPath();
        for (let d = -2 * size; d <= 2 * size; d += size / 3) { ctx.moveTo(x + d - size, y + size); ctx.lineTo(x + d + size, y - size); }
        ctx.strokeStyle = 'rgba(255,140,60,0.75)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
      }
      if (hl.bands?.length) {   // cover edges while ordering (map-presentation-plan §1): three tones, under the line meshes
        ctx.save(); ctx.lineCap = 'round';
        for (const [w, tone] of [[0.32, 'rgba(14,18,24,0.72)'], [0.2, null], [0.05, 'rgba(242,242,238,0.9)']]) for (const b of hl.bands) {
          const p = corners(b.hex), a = p[b.d], z = p[(b.d + 1) % 6];
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.lineWidth = Math.max(1, size * w); ctx.strokeStyle = tone ?? coverColour(b.kind); ctx.stroke();
        }
        ctx.restore();
      }
      for (const k of tiles.move) { hexPath(ctx, fromKey(k), size * 0.8); ctx.lineWidth = 2; ctx.strokeStyle = '#7fd07f'; ctx.stroke(); }   // move: thin solid
      ctx.setLineDash([size * 0.3, size * 0.2]);   // deploy / board / exit / supply: dashed
      for (const k of tiles.blue) { hexPath(ctx, fromKey(k), size * 0.8); ctx.lineWidth = 2; ctx.strokeStyle = '#4aa8ff'; ctx.stroke(); }
      ctx.setLineDash([]);
      for (const k of tiles.target) {   // targets: outline + corner chevrons pointing inward
        const h = fromKey(k), cs = corners(h, size * 0.85), c0 = centre(h, elevAt(h));
        hexPath(ctx, h, size * 0.85); ctx.lineWidth = 2; ctx.strokeStyle = '#ff6a4a'; ctx.stroke();
        ctx.beginPath();
        for (const p of cs) { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (c0.x - p.x) * 0.3, p.y + (c0.y - p.y) * 0.3); }
        ctx.lineWidth = 3; ctx.stroke();
      }
      if (hl.arc) {   // the selected unit's firing arc: its tiles tinted, a thin yellow line out to its range (2026-11-28, 2026-12-11)
        ctx.fillStyle = 'rgba(242,212,60,0.16)';
        for (const k of hl.arc.hexes ?? []) { hexPath(ctx, fromKey(k), size * 0.92); ctx.fill(); }
        const { pos, facing, deg, range } = hl.arc, w0 = world(pos), e = elevAt(pos), R = range * W, mid = (facing * 60 * Math.PI) / 180, half = (deg * Math.PI) / 360;
        ctx.beginPath();
        const ring = deg >= 360, p0 = project(w0.x, w0.y, e);   // all round: a circle, no spoke to the centre
        if (!ring) ctx.moveTo(p0.x, p0.y);
        for (let i = 0; i <= 48; i++) {
          const a = mid - half + (2 * half * i) / 48, p = project(w0.x + R * Math.cos(a), w0.y + R * Math.sin(a), e);
          ctx[ring && !i ? 'moveTo' : 'lineTo'](p.x, p.y);
        }
        ctx.closePath(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#F2D43C'; ctx.stroke();
      }
      for (const [id, st] of Object.entries(m.structures)) {
        if (st.team && isUnbuilt(state, id)) {   // a tier site to build: a dashed team outline
          for (const k of st.hexes) { hexPath(ctx, fromKey(k), size * 0.7); ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.strokeStyle = teamColour(state, st.team); ctx.stroke(); ctx.setLineDash([]); }
          continue;
        }
        if (!st.team || isCollapsed(state, id) || meshed.has(id)) continue;   // a building mesh stands on its owner's plot (terrain pass)
        for (const k of st.hexes) { hexPath(ctx, fromKey(k), size * 0.55); ctx.fillStyle = teamColour(state, st.team); ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; }
      }
      const defs = Object.fromEntries(m.points.map(p => [p.id, p]));
      for (const p of state.points) {
        const h = fromKey(defs[p.id].hex), { x, y } = centre(h, elevAt(h));
        ctx.beginPath(); ctx.ellipse(x, y, size * 0.7, size * 0.7 * squash, 0, 0, 2 * Math.PI);   // a ring on the ground, no hex outline (S5)
        ctx.lineWidth = 3; ctx.strokeStyle = p.owner ? sideColour(state, p.owner) : '#E6D8A8'; ctx.stroke();   // neutral: bone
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
      const hidden = new Set(hl.hidden), fade = Object.fromEntries((fx?.ghosts ?? []).map(g => [g.unit.id, g.alpha]));
      /** Where a unit is shown: its hex, or part way along the step the player is showing. → { ground, wx, wy, elev, facing } */
      const place = u => {
        const p = fx?.pos[u.id] ?? { from: u.pos, to: u.pos, k: 0 }, a = world(p.from), b = world(p.to), e0 = elevAt(p.from), e1 = elevAt(p.to);
        const wx = a.x + (b.x - a.x) * p.k, wy = a.y + (b.y - a.y) * p.k, elev = surface ? surface.at(wx / size, wy / size) : e0 + (e1 - e0) * p.k;
        return { ground: project(wx, wy, elev), wx, wy, elev, facing: p.facing ?? u.facing };
      };
      const ghostUnits = (fx?.ghosts ?? []).map(g => g.unit).filter(g => !state.units[g.id]);
      const units = [...Object.values(state.units), ...ghostUnits].filter(u => u.fsm.location !== 'LOADED' && !hidden.has(u.id))
        .map(u => ({ u, at: place(u) })).sort((a, b) => a.at.ground.y - b.at.ground.y);
      const fxEnv = { at: h => centre(h, elevAt(h)), px: W / 7, up: (W / 7) * Math.cos((pitch * Math.PI) / 180), squash, budget: { left: 200 },
        effectAt: h => ground?.effectAt?.(state, data, h) ?? PLAIN_FX, weaponOf: id => data.units.weapon[id] };
      drawScorches(ctx, fx?.impacts ?? [], fxEnv);
      drawTrails(ctx, fx?.trails ?? [], fxEnv, t => {   // vehicles raise dust; men on foot do not
        const u = state.units[t.unit] ?? ghostUnits.find(g => g.id === t.unit);
        return u && moveClass(u, data) === 'vehicle' ? { a: fxEnv.at(t.from), b: fxEnv.at(t.to), fx: fxEnv.effectAt(t.to) } : null;
      });
      for (const f of fx?.fallen ?? []) {   // casualties lie where they fell, under the living (D7-2h)
        const w = world(f.hex), g = project(w.x, w.y, elevAt(f.hex));
        models?.drawFallen(ctx, f.unit, f.member, state.teams[f.unit.team]?.faction, g.x, g.y, { angle: f.facing * 60 + yaw, scale: W / 7, pitch, fall: f.k });
      }
      const trenchLook = ground?.trenchesOf && ground.lookAt(state, data, 'trench'), trenchBy = new Map(), lipsBy = new Map();   // men at rest in a trench stand along it, sunk to the waist (S7)
      for (const l of trenchLook ? ground.trenchesOf(state, data) : []) { if (!trenchBy.has(l.hex)) trenchBy.set(l.hex, []); trenchBy.get(l.hex).push(l.pts); }
      const toViewer = p => p.n[0] * sy + p.n[1] * cy > 0;   // a run facing the viewer stands in front of what it rings
      for (const p of trenchLook && lines ? ground.lipsOf(state, data) : []) if (toViewer(p)) { if (!lipsBy.has(p.hex)) lipsBy.set(p.hex, []); lipsBy.get(p.hex).push(p); }   // drawn again over the men behind them
      const ringLook = lines && trenchLook?.lip && ground.lookAt(state, data, trenchLook.lip);   // a set-up gun's pit is ringed with the trench lip's bags (S7 batch 2)
      const runs = (ps, elev) => ps.forEach(p => drawPiece(ctx, p, project(p.u * size, p.v * size, surface ? surface.at(p.u, p.v) : elev)));
      for (const { u, at } of units) {
        const ground = at.ground, x = ground.x, y = ground.y - size * 0.45, alpha = fade[u.id] ?? 1;   // upright token standing on its hex
        const still = !(fx?.pos[u.id]?.k > 0), dug = still && data.units.sbps[u.sbps]?.kind === 'squad' && trenchBy.get(`${u.pos.c},${u.pos.r}`);   // men in a trench: no shadow blob, the trench shows them
        const held = data.units.sbps[u.sbps]?.kind === 'team_weapon' && trenchBy.has(`${u.pos.c},${u.pos.r}`);   // a team weapon in a trench: the trench holds it (S7 batch 4; an emplacement is its own pit, a trench may lead into it)
        const dig = still && trenchLook && !held && models?.pitOf?.(u, state.teams[u.team]?.faction, 7 / ROOT3), pit = dig ? dig.r : 0;   // a set-up gun in its pit, no wider than its hex; a muzzle near the bags gets a way out, so do the parts and men past them
        const bags = pit && ringLook && dig.bags !== false ? pitRing([at.wx / size, at.wy / size], pit, (Math.PI / 3) * at.facing, { front: dig.reach > 0.75 * pit, open: dig.open }).map(p => ({ ...p, model: 'trench_lip', look: ringLook, broken: false })) : [];   // an emplacement or fighting position too (S7 batch 3)
        ctx.globalAlpha = alpha;
        if (pit) { drawPit(ctx, { x: ground.x, y: ground.y, r: pit * (W / 7), squash }, trenchLook, hexRgb); runs(bags.filter(p => !toViewer(p)), at.elev); }
        else if (!dug && !(models?.has(u.sbps) && data.units.sbps[u.sbps]?.kind === 'structure')) { ctx.beginPath(); ctx.ellipse(ground.x, ground.y, size * 0.5, size * 0.5 * squash, 0, 0, 2 * Math.PI); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); }   // a unit structure's model lies on the ground: no shadow blob (its bake casts its own)
        if (models?.has(u.sbps)) {   // a baked model on its hex (D7-1); selection and target as a ring on the ground
          // men killed by a shot still in flight stand until it lands; a squad aims while its shot flies (throws a grenade),
          // flinches as a hit lands on it, walks along a step, kneels at work while it builds or clears and sweeps for a mine it clears
          const standing = fx?.standing?.[u.id], step = fx?.pos[u.id], shot = fx?.shot, grenade = data.units.weapon[shot?.weapon]?.category === 'grenade';
          const shown = standing ? { ...u, team: fx.owner?.[u.id] ?? u.team, members: u.members.map((m, i) => (standing.includes(i) ? { ...m, hp: Math.max(m.hp, 1) } : m)) } : u;   // as before the shot, its side too
          const act = shot?.unit === u.id ? (grenade ? { throw: shot.k } : { fire: true }) : shot?.target === u.id && shot.hit && shot.k > 0.75 ? { flinch: true }
            : step?.k > 0 ? { move: step.k } : fx?.work?.unit === u.id ? { work: fx.work.k, sweep: fx.work.sweep } : undefined;
          const inTrench = dug ? { spots: n => trenchSpots(dug, n).map(([wu, wv]) => { const q = project(wu * size, wv * size, surface ? surface.at(wu, wv) : at.elev); return [q.x, q.y]; }), sink: trenchLook.depth ?? 1, lip: (trenchLook.width / 2) * size * squash } : {};
          models.draw(ctx, shown, state.teams[shown.team]?.faction, ground.x, ground.y, { act, angle: at.facing * 60 + yaw, turret: (u.turretFacing == null || u.turretFacing === u.facing ? at.facing : u.turretFacing) * 60 + yaw, scale: W / 7, pitch,
            alpha: alpha * (u.fsm.life === 'CONSTRUCTING' ? 0.3 : u.fsm.action === 'EXHAUSTED' ? 0.7 : 1), ...inTrench });
          ctx.globalAlpha = alpha;
          runs([...(dug ? lipsBy.get(`${u.pos.c},${u.pos.r}`) ?? [] : []), ...bags.filter(toViewer)], at.elev);   // the bags in front hide the men's and the gun's lower parts
          const ring = c => { ctx.beginPath(); ctx.ellipse(ground.x, ground.y, size * 0.8, size * 0.8 * squash, 0, 0, 2 * Math.PI); ctx.lineWidth = 3; ctx.strokeStyle = c; ctx.stroke(); };
          if (u.id === ui.selected) ring('#fff');
          if (ui.preview?.cmd?.target === u.id) ring('#ffcc33');
        } else {
          ctx.beginPath(); ctx.arc(x, y, size * 0.55, 0, 2 * Math.PI);
          ctx.fillStyle = u.team ? teamColour(state, u.team) : '#888'; ctx.globalAlpha = alpha * (u.fsm.life === 'CONSTRUCTING' ? 0.3 : u.fsm.action === 'EXHAUSTED' ? 0.55 : 1); ctx.fill(); ctx.globalAlpha = alpha;
          if (u.id === ui.selected) { ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
          if (ui.preview?.cmd?.target === u.id) { ctx.lineWidth = 3; ctx.strokeStyle = '#ffcc33'; ctx.stroke(); }
          const a = (Math.PI / 3) * at.facing, tip = project(at.wx + size * 0.9 * Math.cos(a), at.wy + size * 0.9 * Math.sin(a), at.elev);
          ctx.beginPath(); ctx.moveTo(ground.x, ground.y); ctx.lineTo(tip.x, tip.y); ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.stroke();
        }
        ctx.textAlign = 'center';
        drawBanner(ctx, bannerModel(u, state, data, u.team === state.match.side), x, y - size * 0.5, bannerPx);
        if (icons[u.id]) {   // board / supply badge above the token
          ctx.beginPath(); ctx.arc(x + size * 0.55, y - size * 0.75, size * 0.32, 0, 2 * Math.PI); ctx.fillStyle = '#4aa8ff'; ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = `bold ${size * 0.4}px sans-serif`; ctx.fillText(icons[u.id] === 'supply' ? 'S' : 'B', x + size * 0.55, y - size * 0.62);
        }
        ctx.globalAlpha = 1;
      }
      if (fx?.shot) {   // a shot in flight: a bright streak from the shooter to the target, a burst when it hits
        const spot = id => units.find(x => x.u.id === id)?.at.ground ?? (state.units[id] ? centre(state.units[id].pos, elevAt(state.units[id].pos)) : null);
        const A = spot(fx.shot.unit), B = fx.shot.target ? spot(fx.shot.target) : fx.shot.at && centre(fx.shot.at, elevAt(fx.shot.at)), k = fx.shot.k;
        if (A && B) {
          const lift = size * 0.45, head = { x: A.x + (B.x - A.x) * k, y: A.y - lift + (B.y - A.y) * k }, tail = Math.max(0, k - 0.25);
          ctx.beginPath(); ctx.moveTo(A.x + (B.x - A.x) * tail, A.y - lift + (B.y - A.y) * tail); ctx.lineTo(head.x, head.y);
          ctx.strokeStyle = '#FFE08A'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
          if (fx.shot.hit && k > 0.8) { ctx.beginPath(); ctx.arc(B.x, B.y - lift, size * (0.2 + (k - 0.8) * 2.5), 0, 2 * Math.PI); ctx.fillStyle = 'rgba(255,170,60,0.85)'; ctx.fill(); }
        }
      }
      drawImpacts(ctx, fx?.impacts ?? [], fxEnv);
      if (ui.preview?.cmd?.type === 'Move') { hexPath(ctx, ui.preview.cmd.to, size * 0.8); ctx.lineWidth = 3; ctx.strokeStyle = '#b8ffb8'; ctx.stroke(); }
      if (hl.cover) {   // move preview shields (§2): the ground's own cover at the centre, a shield inside each covering edge, lit toward the enemy
        const h = hl.cover.hex, c = centre(h, elevAt(h)), p = corners(h), px = bannerPx * 0.62;
        drawCover(ctx, hl.cover.centre, c.x, c.y - px * 0.2, px);
        for (const e of hl.cover.edges) {
          const a = p[e.d], z = p[(e.d + 1) % 6], mx = (a.x + z.x) / 2, my = (a.y + z.y) / 2;
          drawCover(ctx, e.kind, mx + (c.x - mx) * 0.3, my + (c.y - my) * 0.3 - px * 0.2, e.lit ? px * 1.15 : px, e.lit ? 1 : 0.45);
        }
      }
      bakes?.endFrame?.();   // the worker's queue posts what this frame still missed
    },
  };
}

