// Battle HUD (D3-3a–c, docs/ui-ux-plan.md §4.1): zones over the map — top bar, unit card (bottom-left), the tile tray along
// the bottom with the picked tile's detail above it (tray.js), End turn / Next unit (bottom-right), combat preview (top centre), message toast. hudModel computes what to show as plain
// data (tested in Node); mountHud draws it into DOM nodes with textContent only and turns taps into tapButton intents.
// Holds no game state; asks logic for rules (economy.netIncome) and the controller for actions.
import { netIncome } from '../../logic/economy/index.js';
import { unitCardModel, buildingModel, sheetModel } from './card.js';
import { trayModel } from './tray.js';

const RES = ['manpower', 'munition', 'fuel'];

/** → { top, card (unit card or building card), sheet, tray ({ groups, detail }), toast, next } for the current side's view. t: services/i18n t. actions: controller.actions(). */
export function hudModel(state, ui, data, t, actions = []) {
  const side = state.match.side, team = side && state.teams[side], income = side ? netIncome(state, data, side) : {};
  return {
    top: {
      turn: t('ui.turn', { n: state.match.turn }), side, sideLabel: side ? t(`ui.side.${side}`) : '',
      resources: RES.map(r => ({ id: r, label: t(`ui.res.${r}`), value: team?.resources[r] ?? 0, income: income[r] ?? 0 })),
      vp: { label: t('ui.vp'), blue: state.teams.blue?.tickets ?? 0, red: state.teams.red?.tickets ?? 0 },
    },
    card: ui.building ? buildingModel(state, ui, data, t) : unitCardModel(state, ui, data, t),
    sheet: sheetModel(state, ui, data, t),
    tray: trayModel(ui, data, t, actions),
    toast: ui.message ?? null,
    next: side ? Object.values(state.units).filter(u => u.team === side && u.fsm.life === 'ACTIVE' && u.fsm.action !== 'EXHAUSTED').length : 0,
  };
}

const el = (doc, tag, cls, attrs = {}) => Object.assign(doc.createElement(tag), { className: cls }, attrs);

/** root: the HUD layer element; onIntent(intent). → { update(model) } */
export function mountHud(root, { onIntent, t }) {
  const doc = root.ownerDocument, tap = id => () => onIntent({ type: 'tapButton', id });
  const top = el(doc, 'div', 'hud-top plate'), card = el(doc, 'div', 'hud-card plate'), tray = el(doc, 'div', 'hud-tray');
  const detail = el(doc, 'div', 'hud-detail plate'), sheet = el(doc, 'div', 'hud-sheet plate'), corner = el(doc, 'div', 'hud-corner'), toast = el(doc, 'div', 'hud-toast plate');
  const rotate = el(doc, 'div', 'hud-rotate', { textContent: t('ui.rotate') });
  const next = el(doc, 'button', 'btn btn-next', { onclick: tap('next'), ariaLabel: t('ui.next_unit') });
  const end = el(doc, 'button', 'btn btn-end', { onclick: tap('end'), ariaLabel: t('ui.end_turn'), textContent: '⏭' });
  corner.append(next, end);
  root.append(top, sheet, card, detail, tray, corner, toast, rotate);
  const row = (label, value, cls = '') => {
    const d = el(doc, 'div', `row ${cls}`);
    d.append(el(doc, 'span', 'k', { textContent: label }), el(doc, 'span', 'v', { textContent: value }));
    return d;
  };
  const head = text => el(doc, 'div', 'head', { textContent: text });
  function unitCard(m) {
    const parts = [el(doc, 'div', `card-name side-${m.team}`, { textContent: m.name }),
      row(`${m.alive}/${m.total}`, `${m.hp}/${m.hpMax}`, 'num'), row(m.morale, `${t('ui.card.cover')} ${m.cover}`)];
    if (m.move != null) parts.push(row(`${t('ui.card.move')} ${m.move}`, `${t('ui.card.action')} ${m.action}`, 'num'), row(t('ui.card.ammo'), m.ammo, 'num'));
    if (m.open) {
      parts.push(row(t('ui.card.rank', { n: m.rank }), `${t('ui.card.xp')} ${m.xp}${m.xpNext != null ? ` / ${m.xpNext}` : ''}`, 'num'),
        row(t('ui.card.sight'), String(m.sight), 'num'), row(t('ui.card.suppression'), String(m.suppression), 'num'));
      if (m.armour) parts.push(row(t('ui.card.armour'), m.armour, 'num'));
      if (m.weapons.length) parts.push(head(t('ui.card.weapons')), ...m.weapons.map(w => el(doc, 'div', 'weapon', {
        textContent: `${w.count > 1 ? `${w.count}× ` : ''}${w.name} · ${t('ui.card.range')} ${w.range} · ${t('ui.card.shots')} ${w.shots} · ${t('ui.card.damage')} ${w.damage} · ${t('ui.card.pen')} ${w.pen} · ${t('ui.card.acc')} ${w.acc}` })));
      for (const [key, list] of [['criticals', m.criticals], ['upgrades', m.upgrades], ['inside', m.inside]]) if (list.length) parts.push(row(t(`ui.card.${key}`), list.join(', ')));
      if (m.cooldowns?.length) parts.push(head(t('ui.card.cooldowns')), ...m.cooldowns.map(c => row(c.name, t('ui.card.turns', { n: c.turns }))));
    }
    card.onclick = tap('card');
    return parts;
  }
  function buildingPanel(m) {
    card.onclick = null;
    return [el(doc, 'div', `card-name side-${m.team}`, { textContent: m.name }),
      ...(m.underway.length ? [head(t('ui.building.research')), ...m.underway.map(r => row(r.name, r.left, 'num'))] : [])];
  }
  /** One tray tile: icon, cost badge, small line; dimmed when refused, a lock when it needs an unlock; a tap picks it. */
  function tile(x) {
    const b = el(doc, 'button', `tile g-${x.group}${x.why ? ' lack' : ''}${x.locked ? ' locked' : ''}${x.picked ? ' sel' : ''}`,
      { onclick: () => onIntent({ type: 'pickButton', id: x.id }), ariaLabel: x.name, title: x.name });
    b.append(el(doc, 'i', '', { textContent: x.locked ? '🔒' : x.icon }));
    if (x.badge) b.append(el(doc, 'b', 'tc', { textContent: x.badge }));
    b.append(el(doc, 'small', '', { textContent: x.sub || x.name }));
    return b;
  }
  return {
    update(m) {
      const res = el(doc, 'button', 'btn-text', { onclick: tap('sheet:income') });
      res.append(...m.top.resources.map(r => el(doc, 'span', 'res', { textContent: `${r.label} ${r.value} ${r.income >= 0 ? '+' : ''}${r.income}` })));
      top.replaceChildren(el(doc, 'span', `turn side-${m.top.side}`, { textContent: `${m.top.turn} · ${m.top.sideLabel}` }), res,
        el(doc, 'button', 'btn-text vp', { onclick: tap('sheet:vp'), textContent: `${m.top.vp.label} ${m.top.vp.blue} : ${m.top.vp.red}` }));
      sheet.hidden = !m.sheet;
      if (m.sheet) { sheet.replaceChildren(head(m.sheet.title), ...m.sheet.rows.map(r => row(r.label, r.value, r.team ? `side-${r.team}` : ''))); sheet.onclick = tap(`sheet:${m.sheet.kind}`); }
      card.hidden = !m.card;
      card.classList.toggle('open', !!m.card && m.card.kind === 'unit' && m.card.open);
      if (m.card) card.replaceChildren(...(m.card.kind === 'building' ? buildingPanel(m.card) : unitCard(m.card)));
      tray.replaceChildren(...m.tray.groups.flatMap((g, i) => [...(i ? [el(doc, 'b', 'tile-sep')] : []), ...g.map(tile)]));
      tray.hidden = !m.tray.groups.length;
      const d = m.tray.detail;
      detail.hidden = !d;
      if (d) detail.replaceChildren(el(doc, 'div', 'card-name', { textContent: `${d.icon} ${d.name}` }), ...(d.cost ? [row(d.cost, '', 'num')] : []),
        ...d.lines.map(l => el(doc, 'div', 'line', { textContent: l })), ...(d.why ? [el(doc, 'div', 'why', { textContent: d.why })] : []));
      next.textContent = `▶ ${m.next}`;
      toast.hidden = !m.toast;
      toast.textContent = m.toast ?? '';
    },
  };
}
