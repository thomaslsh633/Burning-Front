// Battle HUD shell (D3-3a, docs/ui-ux-plan.md §4.1): zones over the map — top bar, unit card (bottom-left), action tray and
// End turn / Next unit (bottom-right), combat preview (top centre), message toast. hudModel computes what to show as plain
// data (tested in Node); mountHud draws it into DOM nodes with textContent only and turns taps into tapButton intents.
// Holds no game state; asks logic for rules (economy.netIncome) and the controller for actions.
import { netIncome } from '../../logic/economy/index.js';

const RES = ['manpower', 'munition', 'fuel'];
const alive = u => u.members.filter(m => m.hp > 0).length;

/** → { top, card, tray, toast, next } for the current side's view. t: services/i18n t. actions: controller.actions(). */
export function hudModel(state, ui, data, t, actions = []) {
  const side = state.match.side, team = side && state.teams[side], income = side ? netIncome(state, data, side) : {};
  const sel = state.units[ui.selected];
  return {
    top: {
      turn: t('ui.turn', { n: state.match.turn }), side, sideLabel: side ? t(`ui.side.${side}`) : '',
      resources: RES.map(r => ({ id: r, label: t(`ui.res.${r}`), value: team?.resources[r] ?? 0, income: income[r] ?? 0 })),
      vp: { label: t('ui.vp'), blue: state.teams.blue?.tickets ?? 0, red: state.teams.red?.tickets ?? 0 },
    },
    card: sel ? { id: sel.id, team: sel.team, name: t(`unit.${sel.sbps}.name`), alive: alive(sel), total: sel.members.length,
      hp: sel.members.reduce((n, m) => n + m.hp, 0), hpMax: sel.members.reduce((n, m) => n + (data.units.ebps[m.ebps]?.hp ?? m.hp), 0) } : null,
    tray: actions,   // shortcut: the controller's full list until the D3-3c tray (icons, 4 + more)
    toast: ui.message ?? null,
    next: side ? Object.values(state.units).filter(u => u.team === side && u.fsm.life === 'ACTIVE' && u.fsm.action !== 'EXHAUSTED').length : 0,
  };
}

const el = (doc, tag, cls, attrs = {}) => Object.assign(doc.createElement(tag), { className: cls }, attrs);

/** root: the HUD layer element; onIntent(intent). → { update(model) } */
export function mountHud(root, { onIntent, t }) {
  const doc = root.ownerDocument, tap = id => () => onIntent({ type: 'tapButton', id });
  const top = el(doc, 'div', 'hud-top plate'), card = el(doc, 'div', 'hud-card plate'), tray = el(doc, 'div', 'hud-tray');
  const corner = el(doc, 'div', 'hud-corner'), toast = el(doc, 'div', 'hud-toast plate'), rotate = el(doc, 'div', 'hud-rotate', { textContent: t('ui.rotate') });
  const next = el(doc, 'button', 'btn btn-next', { onclick: tap('next'), ariaLabel: t('ui.next_unit') });
  const end = el(doc, 'button', 'btn btn-end', { onclick: tap('end'), ariaLabel: t('ui.end_turn'), textContent: '⏭' });
  corner.append(next, end);
  root.append(top, card, tray, corner, toast, rotate);
  return {
    update(m) {
      const res = m.top.resources.map(r => el(doc, 'span', 'res', { textContent: `${r.label} ${r.value} ${r.income >= 0 ? '+' : ''}${r.income}` }));
      top.replaceChildren(el(doc, 'span', `turn side-${m.top.side}`, { textContent: `${m.top.turn} · ${m.top.sideLabel}` }), ...res,
        el(doc, 'span', 'vp', { textContent: `${m.top.vp.label} ${m.top.vp.blue} : ${m.top.vp.red}` }));
      card.hidden = !m.card;
      if (m.card) card.replaceChildren(el(doc, 'div', `card-name side-${m.card.team}`, { textContent: m.card.name }),
        el(doc, 'div', 'card-hp', { textContent: `${m.card.alive}/${m.card.total} · ${m.card.hp}/${m.card.hpMax}` }));
      tray.replaceChildren(...m.tray.map(a => el(doc, 'button', 'btn', { textContent: a.label, disabled: !!a.disabled, onclick: tap(a.id) })));
      next.textContent = `▶ ${m.next}`;
      toast.hidden = !m.toast;
      toast.textContent = m.toast ?? '';
    },
  };
}
