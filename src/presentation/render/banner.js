// Unit banners (2026-11-28, CoH3-style, after the v105–v107 legacy shield): what a unit is and its state at a glance, as
// shapes, not text. Layout (user spec): veterancy stars on top with a row of round status icons above them; the class
// icon in the centre; men left at the top-left, weapon set up / packed at the top-right, cover at the bottom-left, fired /
// overwatch / retreating at the bottom-right; move points left at the bottom; extra weapons (kits) just below. The HP bar
// is one continuous line. Three styles to choose from: A shield (legacy / CoH3), B plate, C medallion.
// bannerModel reads state (no rules decided here); drawBanner only draws.
import { maxAmmo } from '../../logic/combat/index.js';
import { hexCover } from '../../logic/vision/index.js';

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
  shield_half: 'M12 3l7 3v5c0 5-3 8-7 10zM12 5 7 7v4c0 4 2 6.5 5 8z',
  shield_full: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  house: 'M12 3l9 8h-3v9H6v-9H3z',
  broken: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zm1 3-3 6h3l-2 6 5-8h-3l2-4z',
  fire: 'M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-1 3-3 3-3 6-1-1-2-2-2-4-2 2-3 5-3 8a6 6 0 0 0 6 6z',
  crosshair: 'M11 3h2v5h-2zm0 13h2v5h-2zM3 11h5v2H3zm13 0h5v2h-5zm-4-3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  retreat: 'M10 5 3 12l7 7v-4h10V9H10z',
  eye: 'M12 6c5 0 9 6 9 6s-4 6-9 6-9-6-9-6 4-6 9-6zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  tripod: 'M11 3h2v7l6 10h-2.5L12 13l-4.5 7H5l6-10z',
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zm8-1.8L7 8.6l5 2.4 5-2.4z',
  reload: 'M12 4a8 8 0 1 1-7.4 5h2.2A6 6 0 1 0 12 6v3L8 5l4-4z',
  stealth: 'M3 4l17 17-1.4 1.4-3.1-3.1A9.6 9.6 0 0 1 12 20c-5 0-9-6-9-6a17 17 0 0 1 3.7-4.3L1.6 5.4zM12 6c5 0 9 6 9 6a17 17 0 0 1-2.4 3.2L8.8 6.4A8.6 8.6 0 0 1 12 6z',
  wrench: 'M15 3a6 6 0 0 0-5.6 8.2L3 17.6 6.4 21l6.4-6.4A6 6 0 0 0 21 9l-3.5 3.5-3-3L18 6a6 6 0 0 0-3-3z',
  chevron: 'M4 8l8 6 8-6v4l-8 6-8-6z',
  chevron2: 'M4 4l8 6 8-6v4l-8 6-8-6zm0 8 8 6 8-6v4l-8 6-8-6z',
  ammo: 'M8 9h3v12H8zm5 0h3v12h-3zM8 9l1.5-5L11 9zm5 0 1.5-5L16 9z',
  gear: 'M10 2h4l.6 3 2.4 1.4 2.9-1 2 3.5-2.3 2V13l2.3 2-2 3.5-2.9-1L14.6 19l-.6 3h-4l-.6-3L7 17.5l-2.9 1-2-3.5 2.3-2V11L2.1 9l2-3.5 2.9 1L9.4 5zm2 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  kit: 'M2 10h14l2-2h3v3h-2v2h-5l-1 4h-3l1-4H2z',
  star: 'M12 2l2.9 6.9L22 9.3l-5.5 4.8 1.7 7.2L12 17.6l-6.2 3.7 1.7-7.2L2 9.3l7.1-.4z',
};
const P = {};
const path = k => (P[k] ??= new Path2D(ICON[k]));

const TEAM = { blue: '#3F86D1', red: '#C8553D' }, NEUTRAL = '#B8BEC4';
const STATUS = { reload: ['reload', '#9FB4C8'], stealth: ['stealth', '#8FD3B0'], suppressed: ['chevron', '#F2C94C'], pinned: ['chevron2', '#FF6A4A'],
  ammo_low: ['ammo', '#F2C94C'], ammo_out: ['ammo', '#FF6A4A'], burning: ['fire', '#FF8A3C'], repair: ['wrench', '#9FB4C8'], damaged: ['gear', '#FF8A3C'], building: ['wrench', '#E0A040'] };
const COVER = { light: 'shield_half', heavy: 'shield_full', garrison: 'house', trench: 'shield_half', negative: 'broken' };
const ACTION = { fired: ['crosshair', '#FF8A65'], overwatch: ['eye', '#F2C94C'], retreat: ['retreat', '#F2F2EE'] };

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
 * → { team, kind: inf | sup | veh | str, icon, hp (0–1), men, rank, move, cover, action, deploy, status: [key], kits: n, dim }
 */
export function bannerModel(u, state, data, own) {
  const hp = u.members.reduce((n, m) => n + m.hp, 0), hpMax = u.members.reduce((n, m) => n + (data.units.ebps[m.ebps]?.hp ?? m.hp), 0);
  const ammoMax = maxAmmo(u, data), status = [];
  if (u.fsm.life === 'CONSTRUCTING') status.push('building');
  if (u.fsm.morale === 'PINNED') status.push('pinned'); else if (u.fsm.morale === 'SUPPRESSED') status.push('suppressed');
  if (u.timers.reload > 0) status.push('reload');
  if (u.fsm.visibility && u.fsm.visibility !== 'REVEALED') status.push('stealth');
  if (u.criticals.length) status.push('damaged');
  if (own && ammoMax) { if (u.ammo === 0) status.push('ammo_out'); else if (u.ammo <= ammoMax * data.balance.ammo.low_ammo_share) status.push('ammo_low'); }
  const kind = u.kind === 'vehicle' ? 'veh' : u.kind === 'team_weapon' ? 'sup' : u.kind === 'structure' ? 'str' : 'inf';
  return {
    team: u.team, kind, icon: iconOf(u, data), hp: hpMax ? hp / hpMax : 0,
    men: ['inf', 'sup'].includes(kind) ? u.members.filter(m => m.hp > 0).length : null,
    rank: u.rank, move: own && u.fsm.life === 'ACTIVE' ? u.budget.move : null,
    cover: u.kind === 'vehicle' ? null : u.fsm.location === 'GARRISONED' ? 'garrison' : hexCover(state, data, u.pos),
    action: u.fsm.morale === 'RETREATING' ? 'retreat' : u.fsm.action === 'OVERWATCH' ? 'overwatch' : u.budget.fired ? 'fired' : null,
    deploy: u.kind === 'team_weapon' ? { EMPLACED: 'set', SETTING_UP: 'setting', PACKING_UP: 'setting' }[u.fsm.stance] ?? 'packed' : null,
    status, kits: u.upgrades.filter(id => (data.units.upgrade[id]?.effects || []).some(e => e.type === 'add_weapon')).length,
    dim: u.fsm.action === 'EXHAUSTED' || u.fsm.life === 'CONSTRUCTING',
  };
}

// ---- drawing helpers (s = 1 unit of banner size; icons are scaled from their 24 grid) ----
function icon(ctx, key, x, y, size, colour) {
  ctx.save(); ctx.translate(x - size / 2, y - size / 2); ctx.scale(size / 24, size / 24);
  ctx.fillStyle = colour; ctx.fill(path(key), 'evenodd'); ctx.restore();
}
function disc(ctx, x, y, r, fill, edge) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = fill; ctx.fill();
  if (edge) { ctx.lineWidth = Math.max(1, r * 0.18); ctx.strokeStyle = edge; ctx.stroke(); }
}
function badge(ctx, key, x, y, r, colour) { disc(ctx, x, y, r, 'rgba(14,18,24,0.92)', 'rgba(232,223,196,0.85)'); icon(ctx, key, x, y, r * 1.35, colour); }
function num(ctx, n, x, y, r, colour = '#F2F2EE') {
  disc(ctx, x, y, r, 'rgba(14,18,24,0.92)', 'rgba(232,223,196,0.85)');
  ctx.fillStyle = colour; ctx.font = `800 ${r * 1.3}px 'Barlow Condensed', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + r * 0.05);
}
function hpColour(f) { return f > 0.5 ? '#7FD07F' : f > 0.25 ? '#F2C94C' : '#FF6A4A'; }

/** The parts every style shares, around the body: status circles and stars on top, the four corner badges, move, kits. */
function common(ctx, m, x, top, bottom, half, s, opts) {
  const r = s * 0.2;
  // corners: men (top-left), deploy (top-right), cover (bottom-left), action (bottom-right)
  if (m.men != null) num(ctx, m.men, x - half, top + r * 0.4, r);
  if (m.deploy) badge(ctx, m.deploy === 'packed' ? 'box' : 'tripod', x + half, top + r * 0.4, r, m.deploy === 'set' ? '#7FD07F' : m.deploy === 'setting' ? '#F2C94C' : '#B8BEC4');
  if (m.cover && COVER[m.cover]) badge(ctx, COVER[m.cover], x - half, bottom - r * 0.4, r, m.cover === 'negative' ? '#FF8A65' : '#F2F2EE');
  if (m.action) badge(ctx, ACTION[m.action][0], x + half, bottom - r * 0.4, r, ACTION[m.action][1]);
  // move points left: a small number below the body (own units)
  if (m.move != null && opts.move) num(ctx, m.move, x, bottom + r * 0.9, r * 0.9, m.move > 0 ? '#9FE09F' : '#8A9096');
  // stars, then the status circles above them
  let y = top - s * 0.18;
  if (m.rank > 0) { for (let i = 0; i < m.rank; i++) icon(ctx, 'star', x + (i - (m.rank - 1) / 2) * s * 0.26, y, s * 0.24, '#E8C547'); y -= s * 0.26; }
  if (m.status.length) {
    const sr = s * 0.15, n = Math.min(m.status.length, 4);
    m.status.slice(0, 4).forEach((k, i) => { const [ic, col] = STATUS[k]; const cx = x + (i - (n - 1) / 2) * sr * 2.3; disc(ctx, cx, y - sr * 0.4, sr, 'rgba(14,18,24,0.92)', col); icon(ctx, ic, cx, y - sr * 0.4, sr * 1.3, col); });
  }
  // kits: small gun marks just below
  for (let i = 0; i < m.kits; i++) icon(ctx, 'kit', x + (i - (m.kits - 1) / 2) * s * 0.3, bottom + r * (m.move != null && opts.move ? 2.3 : 1), s * 0.26, '#E8DFC4');
}

/** A: the shield (legacy v105 / CoH3): a dark pointed shield by kind, HP line along its top edge, move points in the tip. */
function shield(ctx, m, x, y, s) {
  const w = s * 1.15, h = s * 1.05, tip = h * 0.32, hw = w / 2, top = y - h, c = h * 0.12;
  ctx.beginPath();
  if (m.kind === 'veh' || m.kind === 'str') { ctx.moveTo(x - hw + c, top); ctx.lineTo(x + hw - c, top); ctx.lineTo(x + hw, top + c); ctx.lineTo(x + hw, y - tip); ctx.lineTo(x, y); ctx.lineTo(x - hw, y - tip); ctx.lineTo(x - hw, top + c); }
  else if (m.kind === 'sup') { ctx.moveTo(x - hw, top); ctx.lineTo(x + hw, top); ctx.lineTo(x + hw, y - tip); ctx.lineTo(x + hw * 0.3, y); ctx.lineTo(x - hw * 0.3, y); ctx.lineTo(x - hw, y - tip); }
  else { ctx.moveTo(x - hw, top); ctx.lineTo(x + hw, top); ctx.lineTo(x + hw, y - tip); ctx.lineTo(x, y); ctx.lineTo(x - hw, y - tip); }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, top, 0, y); g.addColorStop(0, '#2d343c'); g.addColorStop(1, '#151a1f');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(1, s * 0.05); ctx.strokeStyle = TEAM[m.team] ?? NEUTRAL; ctx.stroke();
  const bar = s * 0.11;   // HP: one continuous line inside the top edge, in the side colour over a dark track
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - hw + 2, top + 2, w - 4, bar);
  ctx.fillStyle = m.hp > 0.25 ? TEAM[m.team] ?? NEUTRAL : '#FF6A4A'; ctx.fillRect(x - hw + 2, top + 2, (w - 4) * m.hp, bar);
  icon(ctx, m.icon, x, top + h * 0.48, s * 0.62, '#FFFFFF');
  if (m.move != null) { ctx.fillStyle = m.move > 0 ? '#9FE09F' : '#8A9096'; ctx.font = `800 ${s * 0.26}px 'Barlow Condensed', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(m.move), x, y - tip * 0.55); }
  common(ctx, m, x, top, y, hw, s, { move: false });
}

/** B: the plate: a dark square plate with a side-colour frame; the HP line runs full width under it; move below. */
function plate(ctx, m, x, y, s) {
  const w = s * 1.1, h = s * 0.95, hw = w / 2, top = y - h - s * 0.2;
  ctx.fillStyle = 'rgba(16,20,26,0.94)'; ctx.fillRect(x - hw, top, w, h);
  ctx.lineWidth = Math.max(1.5, s * 0.08); ctx.strokeStyle = TEAM[m.team] ?? NEUTRAL; ctx.strokeRect(x - hw, top, w, h);
  icon(ctx, m.icon, x, top + h / 2, s * 0.66, '#FFFFFF');
  const by = top + h + s * 0.06, bar = s * 0.12;
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - hw, by, w, bar);
  ctx.fillStyle = hpColour(m.hp); ctx.fillRect(x - hw, by, w * m.hp, bar);
  common(ctx, m, x, top, by + bar, hw, s, { move: true });
}

/** C: the medallion: a round badge, the HP line as an arc around it in the side colour; move below. */
function medallion(ctx, m, x, y, s) {
  const r = s * 0.5, cy = y - r - s * 0.25;
  disc(ctx, x, cy, r, 'rgba(16,20,26,0.94)');
  ctx.lineWidth = s * 0.1; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(x, cy, r + s * 0.04, -Math.PI / 2, 1.5 * Math.PI); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, cy, r + s * 0.04, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * m.hp); ctx.strokeStyle = m.hp > 0.25 ? TEAM[m.team] ?? NEUTRAL : '#FF6A4A'; ctx.stroke();
  icon(ctx, m.icon, x, cy, s * 0.6, '#FFFFFF');
  common(ctx, m, x, cy - r, cy + r, r * 0.95, s, { move: true });
}

export const BANNER_STYLES = { A: shield, B: plate, C: medallion };

/**
 * Draw a banner standing on (x, y) (the unit's ground point; the banner floats above it). s: banner size in px. zoom
 * below 0.8: the body and HP line only (art direction §3.3 declutter).
 */
export function drawBanner(ctx, m, x, y, s, style = 'A', zoom = 1) {
  ctx.save();
  ctx.globalAlpha = m.dim ? 0.7 : 1;
  const draw = BANNER_STYLES[style] ?? shield;
  if (zoom < 0.8) { const lite = { ...m, men: null, deploy: null, cover: null, action: null, status: [], rank: 0, kits: 0, move: null }; draw(ctx, lite, x, y, s); }
  else draw(ctx, m, x, y, s);
  ctx.restore();
}
