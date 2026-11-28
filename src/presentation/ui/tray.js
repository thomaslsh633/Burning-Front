// The action tray (D3-3c, legacy v214 tile tray, docs/ui-ux-plan.md §4.4): one strip of square tiles, each with an icon, a
// cost badge, a small line (cooldown, turns) and a lock / dim when refused. Two levels (2026-11-28): the primary tray holds
// what a unit does directly (attack, abilities, retreat, overwatch, board / exit …) and a button per category with many
// items — Construction, Weapons, Rotate, Set up / rotate (heavy weapons), Production, Research; a category button switches
// the tray to its items, with a back tile. The picked tile's detail (a unit: a short summary) shows above the tray.
// Input: the controller's actions() items; output: plain data. Text from i18n.
import { nameOf } from './card.js';
import { unitSummary, summaryLines } from './summary.js';

/** shortcut: glyphs until the SVG icon set (art direction §6.2, D7). */
const ICON = { attack: '⚔', emplace: '⛺', pack: '🎒', hold: '👁', retreat: '🏳', garrison: '🏠', board: '🚚', exit: '⬆', unload: '⬇', build: '🔨',
  doctrine: '★', research: '⚗', upgrade: '🔫', convert: '⇪', skill: '💥', skill_unit: '🎯', smoke: '🌫', structure: '🏗',
  squad: '👥', team_weapon: '⚙', vehicle: '🚙', turn: '➤', back: '↩' };
const GROUPS = ['act', 'tgl', 'mun', 'wpn', 'bld', 'rec', 'res', 'cat'];
/** Category buttons: order and icon. */
const CATS = { weapons: '🔫', build: '🏗', emplace: '⛺', rotate: '⟳', production: '👥', research: '⚗' };
const LOCKS = ['needs_unlock', 'needs_research', 'needs_doctrine', 'needs_rank'];

/** An item's display name. */
export function itemName(t, ref) {
  if (ref.type === 'action') return t(`ui.act.${ref.id}`);
  const key = { unit: `unit.${ref.id}.name`, ability: `ability.${ref.id}.name`, upgrade: `upgrade.${ref.id}.name`, doctrine: `doctrine.${ref.id}.name` }[ref.type];
  return nameOf(t, key, ref.id);
}

const badge = (t, cost) => {
  if (!cost) return null;
  const [r, v] = Object.entries(cost).find(([, x]) => x > 0) ?? [];
  return r ? `${v}${t(`ui.res_short.${r}`)}` : t('ui.tray.free');
};
const subText = (t, sub = {}) => (sub.cooldown ? t('ui.tray.cooldown', { n: sub.cooldown }) : sub.turns ? t('ui.card.turns', { n: sub.turns })
  : sub.left != null ? t('ui.building.left', { n: sub.left }) : '');

/** Detail lines for the picked item: a unit as a short summary (role, vs infantry / armour, best range), an ability by
 * what it fires and how far, a kit by the weapon it gives, plus turns or cooldown. */
function detailOf(item, data, t) {
  const lines = [], { ref } = item;
  if (ref.type === 'unit' && data.units.sbps[ref.id]) lines.push(...summaryLines(unitSummary(ref.id, data), t));
  if (ref.type === 'ability') {
    const ab = data.units.ability[ref.id];
    lines.push(ab.category === 'smoke' ? t('ui.tray.smoke', { n: ab.radius_hex }) : t('ui.tray.shells', { n: ab.shells, weapon: nameOf(t, `weapon.${ab.weapon}.name`, ab.weapon) }));
    if (ab.target !== 'self') lines.push(t('ui.tray.range', { min: ab.range_hex.min, max: ab.range_hex.max }));
  }
  if (ref.type === 'upgrade' && data.units.upgrade[ref.id]) {
    for (const e of data.units.upgrade[ref.id].effects || []) if (e.weapon) lines.push(t('ui.tray.gives', { weapon: nameOf(t, `weapon.${e.weapon}.name`, e.weapon) }));
  }
  const sub = subText(t, item.sub);
  if (sub) lines.push(sub);
  return lines;
}

/** Screen angle of a facing (world 60° steps) seen through the camera (yaw, 35° pitch, SPEC §9): the rotation tile's arrow. */
const screenAngle = (facing, yaw) => { const a = ((facing * 60 + yaw) * Math.PI) / 180; return Math.round((Math.atan2(Math.sin(a) * Math.sin((35 * Math.PI) / 180), Math.cos(a)) * 180) / Math.PI); };

/** → { groups: [[tile]], detail: { icon, name, cost, lines, why } | null, cat }. tile: { id, group, icon, name, badge, sub, why,
 * locked, picked, rotate? (degrees, the arrow of a rotation tile) }. ui.trayCat: the open category, or null (primary tray). */
export function trayModel(ui, data, t, actions) {
  const costText = c => Object.entries(c ?? {}).filter(([, v]) => v > 0).map(([r, v]) => `${v} ${t(`ui.res.${r}`)}`).join(' · ') || t('ui.tray.free');
  const toTile = a => ({ id: a.id, group: a.group, icon: ICON[a.kind] ?? '▣', name: a.kind === 'turn' ? t('ui.act.turn') : itemName(t, a.ref), badge: badge(t, a.cost),
    sub: subText(t, a.sub), why: a.why, locked: a.locked || LOCKS.includes(a.why), picked: ui.pick === a.id,
    ...(a.kind === 'turn' ? { rotate: screenAngle(a.facing, ui.camera?.yaw ?? 45) } : {}) });
  const cat = ui.trayCat && actions.some(a => a.cat === ui.trayCat) ? ui.trayCat : null;
  const shown = actions.filter(a => (a.cat ?? null) === cat).map(toTile);
  const extra = cat ? [{ id: 'cat:back', group: 'cat', icon: ICON.back, name: t('ui.cat.back'), badge: null, sub: '', why: null, locked: false, picked: false }]
    : Object.keys(CATS).filter(c => actions.some(a => a.cat === c))
      .map(c => ({ id: `cat:${c}`, group: 'cat', icon: CATS[c], name: t(`ui.cat.${c}`), badge: null, sub: '', why: null, locked: false, picked: false }));
  const tiles = cat ? [...extra, ...shown] : [...shown, ...extra];   // back first in a secondary tray
  const groups = GROUPS.map(g => tiles.filter(x => x.group === g)).filter(g => g.length);
  if (cat) groups.sort((x, y) => (x[0].group === 'cat' ? -1 : y[0].group === 'cat' ? 1 : 0));
  const a = actions.find(x => x.id === ui.pick);
  const detail = a && !a.instant ? { icon: ICON[a.kind] ?? '▣', name: itemName(t, a.ref), cost: a.cost ? costText(a.cost) : null, lines: detailOf(a, data, t),
    why: a.why ? nameOf(t, `reason.${a.why}`, a.why) : null } : null;
  return { groups, detail, cat };
}
