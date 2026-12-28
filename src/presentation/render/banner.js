// Unit banners (2026-11-28, CoH3-style, after the v105–v107 legacy shield): what a unit is and its state at a glance, as
// shapes, not text. Layout (user spec): veterancy stars on top with a row of round status icons above them; the class
// icon in the centre; men left at the top-left, weapon set up / packed at the top-right, cover at the bottom-left, fired /
// overwatch / retreating at the bottom-right; move points left at the bottom; extra weapons (kits) just below. The HP bar
// is one continuous line in the faction colour (colours.js). The body is a 3:4 shield with a pointed bottom, no outlines,
// dark parts slightly see-through. bannerModel reads state (no rules decided here); drawBanner only draws.
import { fullHp } from '../../logic/status/index.js';
import { maxAmmo } from '../../logic/combat/index.js';
import { hexCover } from '../../logic/terrain/index.js';
import { teamColour } from './colours.js';

/** Vector icons on a 24 × 24 grid, centred on (12, 12): white fill, two values at most (art direction §6.2). */
const ICON = {
  infantry: 'M12 3a4 4 0 0 1 4 4c0 1-.3 1.8-.8 2.5H17l-1 3h-2l-.5 8h-3l-.5-8H8l-1-3h1.8A4 4 0 0 1 8 7a4 4 0 0 1 4-4z',
  at_infantry: 'M9 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm-2 7h4l1 9H9.5l-.5-5-1 5H6zm6.5-1 7-4 1 2-7 4z',
  sniper: 'M12 3v4m0 10v4M3 12h4m10 0h4M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  engineer: 'M15 3l2 2-6 6 2 2-2 2-2-2-4 4-2-2 4-4-2-2 2-2 2 2 6-6z',
  hmg: 'M3 9h12l1-2h2v2h3v2h-3v1h-4v-1H7v2H3zm5 4h2l3 8h-2l-2-5-2 5H5z',
  mortar: 'M14 3l3 1-5 13h-2zm-6 14h10v2H8zm-3 3h14v1H5z',
  at_gun: 'M3 9l13-3 .5 2L3.5 11zm9 1h6v7h-6zm-1 7a3 3 0 1 1 0 .1zM8 20a2 2 0 1 0 4 0 2 2 0 0 0-4 0z',
  artillery: 'M3 13l15-7 1 2-14 7zm8 0h7v5h-7zm-1 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0z',
  tank: 'M3 15h18l-2 4H5zm3-4h11v4H6zm4-3h5v3h-5zm5 1h7v1.5h-7z',
  spg: 'M3 15h18l-2 4H5zm3-5h12v5H6zm6 1 9-3 .5 1.5-9 3z',
  light_vehicle: 'M3 14h18v3H3zm2-4h12l2 4H5zM6 17a2 2 0 1 0 4 0zm8 0a2 2 0 1 0 4 0z',
  truck: 'M3 8h11v8H3zm11 3h4l3 3v2h-7zM6 17a2 2 0 1 0 4 0zm9 0a2 2 0 1 0 4 0z',
  structure: 'M3 18h18v2H3zm2-6h14l-2 6H7zm3-5h8l1 5H7z',
  // small marks (badges and status circles)
  shield_full: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  house: 'M12 3l9 8h-3v9H6v-9H3z',
  broken: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zm1 3-3 6h3l-2 6 5-8h-3l2-4z',
  fire: 'M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-1 3-3 3-3 6-1-1-2-2-2-4-2 2-3 5-3 8a6 6 0 0 0 6 6z',
  crosshair: 'M11 3h2v5h-2zm0 13h2v5h-2zM3 11h5v2H3zm13 0h5v2h-5zm-4-3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  // CoH3 morale signs: an inverted triangle (suppressed / pinned) and a down arrow (retreat), each with an exclamation mark
  warn_triangle: 'M3 5h18l-9 16z',
  warn_arrow: 'M8 2h8v10h5l-9 10-9-10h5z',
  bang_triangle: 'M10.7 7.5h2.6l-.5 6.5h-1.6zm.1 7.8h2.4v2.3h-2.4z',
  bang_arrow: 'M10.8 4h2.4l-.4 9h-1.6zm.1 10.4h2.2v2.2h-2.2z',
  eye: 'M12 6c5 0 9 6 9 6s-4 6-9 6-9-6-9-6 4-6 9-6zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  tripod: 'M11 3h2v7l6 10h-2.5L12 13l-4.5 7H5l6-10z',
  reload: 'M12 4a8 8 0 1 1-7.4 5h2.2A6 6 0 1 0 12 6v3L8 5l4-4z',
  stealth: 'M3 4l17 17-1.4 1.4-3.1-3.1A9.6 9.6 0 0 1 12 20c-5 0-9-6-9-6a17 17 0 0 1 3.7-4.3L1.6 5.4zM12 6c5 0 9 6 9 6a17 17 0 0 1-2.4 3.2L8.8 6.4A8.6 8.6 0 0 1 12 6z',
  wrench: 'M15 3a6 6 0 0 0-5.6 8.2L3 17.6 6.4 21l6.4-6.4A6 6 0 0 0 21 9l-3.5 3.5-3-3L18 6a6 6 0 0 0-3-3z',
  ammo: 'M8 9h3v12H8zm5 0h3v12h-3zM8 9l1.5-5L11 9zm5 0 1.5-5L16 9z',
  gear: 'M10 2h4l.6 3 2.4 1.4 2.9-1 2 3.5-2.3 2V13l2.3 2-2 3.5-2.9-1L14.6 19l-.6 3h-4l-.6-3L7 17.5l-2.9 1-2-3.5 2.3-2V11L2.1 9l2-3.5 2.9 1L9.4 5zm2 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  kit: 'M2 10h14l2-2h3v3h-2v2h-5l-1 4h-3l1-4H2z',
  star: 'M12 2l2.9 6.9L22 9.3l-5.5 4.8 1.7 7.2L12 17.6l-6.2 3.7 1.7-7.2L2 9.3l7.1-.4z',
};
const P = {};
const path = k => (P[k] ??= new Path2D(ICON[k]));

// The shield body is slightly see-through; everything drawn on it is opaque, so no two see-through layers stack into mud.
const BODY = 'rgba(14,18,24,0.78)', INK = '#0E1218', TRACK = '#05070A';
const STATUS = { set: ['tripod', '#7FD07F'], setting: ['tripod', '#F2C94C'], stealth: ['stealth', '#8FD3B0'],
  ammo_low: ['ammo', '#F2C94C'], ammo_out: ['ammo', '#FF6A4A'], burning: ['fire', '#FF8A3C'], repair: ['wrench', '#9FB4C8'], damaged: ['gear', '#FF8A3C'], building: ['wrench', '#E0A040'] };
// cover: one shield, its colour says how good (CoH3): green heavy, yellow light, red negative; no cover, no shield
const COVER = { heavy: ['shield_full', '#5FD068'], trench: ['shield_full', '#5FD068'], garrison: ['house', '#5FD068'], light: ['shield_full', '#F2C94C'], negative: ['broken', '#FF5A4A'] };
// engagement (bottom-right), the most urgent one: retreating, pinned, suppressed, reloading, fired, overwatch
const SIGN = { suppressed: ['warn_triangle', '#F2C230', INK], pinned: ['warn_triangle', '#F0542E', INK], retreat: ['warn_arrow', '#E0402E', '#FFFFFF'] };
const ACTION = { reload: ['reload', '#9FB4C8'],
  fired: ['crosshair', '#FF8A65'], overwatch: ['eye', '#F2C94C'] };

/** Which class icon a unit shows, from its squad's role and CoH3 tags. */
function iconOf(u, data) {
  const s = data.units.sbps[u.sbps], tags = new Set(s.tags || []), any = (...t) => t.some(x => tags.has(x));
  if (u.kind === 'structure') return 'structure';
  if (u.kind === 'team_weapon') return tags.has('mortar') ? 'mortar' : any('teamweapon_anti_tank', 'stationary_anti_tank_weapon') ? 'at_gun' : tags.has('artillery') ? 'artillery' : 'hmg';
  if (u.kind === 'vehicle') return s.role === 'logistics' ? 'truck' : any('vehicle_casemate', 'vehicle_casemate_anti_tank', 'vehicle_artillery') ? 'spg'
    : any('medium_armor', 'heavy_armor', 'apex_armor') ? 'tank' : 'light_vehicle';
  return s.role === 'engineer' ? 'engineer' : tags.has('sniper') ? 'sniper' : s.role === 'anti_tank' ? 'at_infantry' : 'infantry';
}

/**
 * What a banner shows for a unit, from state. own: the unit is the viewing side's (move points and ammo are shown only then).
 * → { colour, kind: inf | sup | veh | str, icon, hp (0–1), men, rank, move, cover, action, deploy, status: [key], kits: n, dim }
 */
export function bannerModel(u, state, data, own) {
  const hp = u.members.reduce((n, m) => n + m.hp, 0), hpMax = fullHp(u, data);
  const ammoMax = maxAmmo(u, data), status = [];
  if (u.fsm.life === 'CONSTRUCTING') status.push('building');
  if (u.fsm.visibility && u.fsm.visibility !== 'REVEALED') status.push('stealth');
  if (u.criticals.length) status.push('damaged');
  if (own && ammoMax) { if (u.ammo === 0) status.push('ammo_out'); else if (u.ammo <= ammoMax * data.balance.ammo.low_ammo_share) status.push('ammo_low'); }
  const kind = u.kind === 'vehicle' ? 'veh' : u.kind === 'team_weapon' ? 'sup' : u.kind === 'structure' ? 'str' : 'inf';
  return {
    colour: teamColour(state, u.team), kind, icon: iconOf(u, data), hp: hpMax ? hp / hpMax : 0,
    men: ['inf', 'sup'].includes(kind) ? u.members.filter(m => m.hp > 0).length : null,
    rank: u.rank, move: own && u.fsm.life === 'ACTIVE' ? u.budget.move : null,
    cover: u.kind === 'vehicle' ? null : u.fsm.location === 'GARRISONED' ? 'garrison' : hexCover(state, data, u.pos),
    action: { RETREATING: 'retreat', PINNED: 'pinned', SUPPRESSED: 'suppressed' }[u.fsm.morale] ?? (u.timers.reload > 0 ? 'reload' : u.budget.fired ? 'fired' : u.fsm.action === 'OVERWATCH' ? 'overwatch' : null),
    deploy: u.kind === 'team_weapon' ? { EMPLACED: 'set', SETTING_UP: 'setting', PACKING_UP: 'setting' }[u.fsm.stance] ?? 'packed' : null,
    status, kits: u.upgrades.filter(id => (data.units.upgrade[id]?.effects || []).some(e => ['add_weapon', 'replace_weapon'].includes(e.type))).length,
    dim: u.fsm.action === 'EXHAUSTED' || u.fsm.life === 'CONSTRUCTING',
  };
}

// ---- drawing (s = banner size in px; icons are scaled from their 24 grid) ----
/** edge: a solid black outline so an icon standing on the ground (no circle behind it) stays readable. */
function icon(ctx, key, x, y, size, colour, edge = false) {
  ctx.save(); ctx.translate(x - size / 2, y - size / 2); ctx.scale(size / 24, size / 24);
  if (edge) { ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke(path(key)); }
  ctx.fillStyle = colour; ctx.fill(path(key), 'evenodd'); ctx.restore();
}
/** The colour of a cover kind (the banner's), or undefined for none. */
export const coverColour = kind => COVER[kind]?.[1];
/** The banner's cover icon for a kind standing on the map at x, y (size px; alpha: a faint one). → false when the kind has none. */
export function drawCover(ctx, kind, x, y, size, alpha = 1) {
  if (!COVER[kind]) return false;
  ctx.save(); ctx.globalAlpha *= alpha; icon(ctx, COVER[kind][0], x, y, size, COVER[kind][1], true); ctx.restore();
  return true;
}
/** A morale sign: a coloured shape with a black rim and an exclamation mark. */
function sign(ctx, [shape, fill, mark], x, y, size) {
  ctx.save(); ctx.translate(x - size / 2, y - size / 2); ctx.scale(size / 24, size / 24);
  ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke(path(shape));
  ctx.fillStyle = fill; ctx.fill(path(shape));
  ctx.fillStyle = mark; ctx.fill(path(shape === 'warn_arrow' ? 'bang_arrow' : 'bang_triangle'));
  ctx.restore();
}
function disc(ctx, x, y, r, fill = INK) { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = fill; ctx.fill(); }
function text(ctx, n, x, y, px, colour) {
  ctx.fillStyle = colour; ctx.font = `800 ${px}px 'Barlow Condensed', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y);
}

/**
 * Draw a banner standing on (x, y) (its point; the banner floats above the unit). s: banner size in px — the renderer
 * passes the same size at every zoom, so a banner keeps its size, shape and every mark (2026-11-28, user).
 */
export function drawBanner(ctx, m, x, y, s) {
  const w = s * 0.78, h = w * 4 / 3, hw = w / 2, top = y - h, tip = hw * Math.tan((25 * Math.PI) / 180);   // 3:4, a 130° point (sides 65° off vertical), the same point for every unit
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x - hw, top); ctx.lineTo(x + hw, top); ctx.lineTo(x + hw, y - tip); ctx.lineTo(x, y); ctx.lineTo(x - hw, y - tip); ctx.closePath();
  ctx.fillStyle = BODY; ctx.fill();
  const bar = s * 0.1;   // HP: one continuous line along the top, over a darker track
  ctx.fillStyle = TRACK; ctx.fillRect(x - hw, top, w, bar);
  ctx.fillStyle = m.colour; ctx.fillRect(x - hw, top, w * m.hp, bar);
  icon(ctx, m.icon, x, top + (bar + h - s * 0.2) / 2, w * 0.9, m.dim ? '#8A9096' : '#FFFFFF');   // centred between the HP line and the move number; spent / being built: grey
  const r = s * 0.2, low = y - tip, num = r * 1.3, out = hw + r * 0.75;   // the men circle sits out to the side, its ring touching the shield
  if (m.move != null) text(ctx, m.move, x, y - num * 0.45, num, m.move > 0 ? '#9FE09F' : '#8A9096');   // the same size as the men count
  const upper = top + bar + r * 1.05, big = s * 0.46, side = hw + big * 0.3;   // below the HP line; the cover icon overlaps the shield edge so it joins it
  // men (top-left): black on a white circle, ringed in the shield's black so it joins the banner
  if (m.men != null) { disc(ctx, x - out, upper, r * 1.2); disc(ctx, x - out, upper, r, '#F2F2EE'); text(ctx, m.men, x - out, upper + r * 0.05, num, '#111418'); }
  // cover (bottom-left), action (bottom-right, nearer the middle): bigger icons with no circle, outlined
  if (COVER[m.cover]) icon(ctx, COVER[m.cover][0], x - side, low, big, COVER[m.cover][1], true);
  if (SIGN[m.action]) sign(ctx, SIGN[m.action], x + hw + big * 0.05, low, big);
  else if (m.action) icon(ctx, ACTION[m.action][0], x + hw + big * 0.05, low, big, ACTION[m.action][1], true);
  // kits: gun marks below the banner, outside it (outlined: they stand on the ground)
  for (let i = 0; i < m.kits; i++) icon(ctx, 'kit', x + (i - (m.kits - 1) / 2) * s * 0.3, y + s * 0.2, s * 0.32, '#E8DFC4', true);
  // stars above the shield, the status circles above them
  let sy = top - s * 0.16;
  if (m.rank > 0) { for (let i = 0; i < m.rank; i++) icon(ctx, 'star', x + (i - (m.rank - 1) / 2) * s * 0.26, sy, s * 0.24, '#E8C547'); sy -= s * 0.2; }
  const status = [...(['set', 'setting'].includes(m.deploy) ? [m.deploy] : []), ...m.status], sr = s * 0.225, n = Math.min(status.length, 4);   // a set-up weapon joins the top row
  status.slice(0, 4).forEach((k, i) => { const [ic, col] = STATUS[k], cx = x + (i - (n - 1) / 2) * sr * 2.2; disc(ctx, cx, sy - sr, sr); icon(ctx, ic, cx, sy - sr, sr * 1.35, col); });
  ctx.restore();
}
