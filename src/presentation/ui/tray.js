// The action tray (D3-3c, legacy v214 tile tray, docs/ui-ux-plan.md §4.4): every order, ability, kit, conversion, build,
// production and research as one strip of square tiles, grouped (act, mun, wpn, bld | rec, res), each with an icon, a cost
// badge, a small line (cooldown, turns, pop) and a lock / dim when refused. The picked tile's detail shows above the tray.
// Input: the controller's actions() items; output: plain data. Text from i18n.
import { nameOf } from './card.js';

/** shortcut: glyphs until the SVG icon set (art direction §6.2, D7). */
const ICON = { attack: '⚔', emplace: '⛺', pack: '🎒', hold: '👁', retreat: '🏳', garrison: '🏠', board: '🚚', exit: '⬆', unload: '⬇', build: '🔨',
  doctrine: '★', research: '⚗', upgrade: '🔫', convert: '⇪', skill: '💥', skill_unit: '🎯', smoke: '🌫', structure: '🏗',
  squad: '👥', team_weapon: '⚙', vehicle: '🚙' };
const GROUPS = ['act', 'mun', 'wpn', 'bld', 'rec', 'res'];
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
  : sub.left != null ? t('ui.building.left', { n: sub.left }) : sub.pop != null ? t('ui.building.pop', { n: sub.pop }) : sub.units != null ? t('ui.tray.doctrine_units', { n: sub.units }) : '');

/** Detail lines for the picked item (what it is, what it costs, why not). */
function detailOf(item, data, t) {
  const lines = [], { ref } = item;
  if (ref.type === 'unit' && data.units.sbps[ref.id]) {
    const def = data.units.sbps[ref.id], ebps = def.members.map(m => data.units.ebps[m.entity]).filter(Boolean);
    lines.push(t('ui.tray.members', { n: def.members.reduce((n, m) => n + m.count, 0) }),
      t('ui.tray.hp', { n: def.members.reduce((n, m) => n + (data.units.ebps[m.entity]?.hp ?? 0) * m.count, 0) }));
    const weapons = [...new Set([def.team_weapon?.weapon, ...ebps.flatMap(e => (e.weapons || []).map(w => w.weapon)), ...(def.loadout_weapons || []).map(w => w.weapon)].filter(Boolean))];
    if (weapons.length) lines.push(weapons.slice(0, 3).map(w => nameOf(t, `weapon.${w}.name`, w)).join(' · '));
    if (def.build_turns && def.source === 'built') lines.push(t('ui.tray.build_turns', { n: def.build_turns }));
  }
  if (ref.type === 'ability') {
    const ab = data.units.ability[ref.id];
    lines.push(ab.category === 'smoke' ? t('ui.tray.smoke', { n: ab.radius_hex }) : t('ui.tray.shells', { n: ab.shells, weapon: nameOf(t, `weapon.${ab.weapon}.name`, ab.weapon) }));
    if (ab.target !== 'self') lines.push(t('ui.tray.range', { min: ab.range_hex.min, max: ab.range_hex.max }));
    lines.push(t('ui.card.turns', { n: ab.cooldown_turns }));
  }
  if (ref.type === 'upgrade' && data.units.upgrade[ref.id]) {
    for (const e of data.units.upgrade[ref.id].effects || []) if (e.weapon) lines.push(t('ui.tray.gives', { weapon: nameOf(t, `weapon.${e.weapon}.name`, e.weapon) }));
  }
  const sub = subText(t, item.sub);
  if (sub) lines.push(sub);
  return lines;
}

/** → { groups: [[tile]], detail: { icon, name, cost, lines, why } | null }. tile: { id, group, icon, name, badge, sub, why, locked, picked } */
export function trayModel(ui, data, t, actions) {
  const costText = c => Object.entries(c ?? {}).filter(([, v]) => v > 0).map(([r, v]) => `${v} ${t(`ui.res.${r}`)}`).join(' · ') || t('ui.tray.free');
  const tiles = actions.map(a => ({ id: a.id, group: a.group, icon: ICON[a.kind] ?? '▣', name: itemName(t, a.ref), badge: badge(t, a.cost),
    sub: subText(t, a.sub), why: a.why, locked: a.locked || LOCKS.includes(a.why), picked: ui.pick === a.id }));
  const groups = GROUPS.map(g => tiles.filter(x => x.group === g)).filter(g => g.length);
  const a = actions.find(x => x.id === ui.pick);
  const detail = a ? { icon: ICON[a.kind] ?? '▣', name: itemName(t, a.ref), cost: a.cost ? costText(a.cost) : null, lines: detailOf(a, data, t),
    why: a.why ? nameOf(t, `reason.${a.why}`, a.why) : null } : null;
  return { groups, detail };
}
