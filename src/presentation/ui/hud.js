// Battle HUD (D3-3a–c, docs/ui-ux-plan.md §4.1): zones over the map — top bar, unit card (bottom-left), the tile tray along
// the bottom with the picked tile's detail above it (tray.js), Undo / Next unit / End turn (bottom-right), combat preview (top centre, preview.js), message toast. hudModel computes what to show as plain
// data (tested in Node); mountHud draws it into DOM nodes with textContent only and turns taps into tapButton intents.
// Holds no game state; asks logic for rules (economy.netIncome) and the controller for actions.
import { netIncome } from '../../logic/economy/index.js';
import { unitCardModel, buildingModel, sheetModel, terrainModel, nameOf } from './card.js';
import { previewModel } from './preview.js';
import { mountSettings } from './settings.js';
import { objectivesModel } from './mission.js';
import { trayModel } from './tray.js';
import { rosterModel } from './roster.js';
import { drawBanner } from '../render/index.js';

const RES = ['manpower', 'munition', 'fuel'];

/**
 * → { top, card (unit / building / terrain card), sheet, tray ({ groups, detail }), preview, objectives, toast, next, undo, playback, curtain, roster }
 * for the current side's view. t: services/i18n t. actions: controller.actions(). canUndo: the store has a move to take back.
 * playback: { busy, speed } of the event player; curtain: curtain.js model or null; pause: { settings } while the pause
 * menu is open, else null; result: result.js model once the match is over; notice: a page message for the toast.
 * A long press (ui.inspect) puts that unit (expanded, read-only for an enemy) or hex in the card. computer: the computer
 * plays the side whose turn it is (no roster then: it would list that side's units); none during playback either.
 */
export function hudModel(state, ui, data, t, actions = [], { canUndo = false, playback = { busy: false, speed: 1 }, curtain = null, pause = null, result = null, notice = null, computer = false } = {}) {
  const side = state.match.side, own = side ?? (state.mission?.deploying ? data.missions[state.mission.id].player : null);   // deploying: the player's budget
  const team = own && state.teams[own], income = side ? netIncome(state, data, side) : {};
  return {
    top: {
      turn: state.mission?.deploying ? t('ui.deployment') : t('ui.turn', { n: state.match.turn }), side, sideLabel: side ? t(`ui.side.${side}`) : '',
      resources: RES.map(r => ({ id: r, label: t(`ui.res.${r}`), value: team?.resources[r] ?? 0, income: income[r] ?? 0 })),
      vp: { label: t('ui.vp'), blue: state.teams.blue?.tickets ?? 0, red: state.teams.red?.tickets ?? 0 },
    },
    card: ui.inspect?.hex ? terrainModel(state, data, t, ui.inspect.hex)
      : ui.inspect?.unit ? unitCardModel(state, { ...ui, selected: ui.inspect.unit, cardOpen: true }, data, t)
      : ui.building ? buildingModel(state, ui, data, t) : unitCardModel(state, ui, data, t),
    preview: previewModel(state, ui, data, t),
    objectives: objectivesModel(state, data, t),
    sheet: sheetModel(state, ui, data, t),
    tray: trayModel(ui, data, t, actions),
    toast: notice ?? (ui.message ? nameOf(t, `reason.${ui.message}`, ui.message) : null),   // ui.message: a refusal's reason code
    undo: canUndo && !playback.busy, playback, curtain, pause, result,
    next: side ? Object.values(state.units).filter(u => u.team === side && u.fsm.life === 'ACTIVE' && u.fsm.action !== 'EXHAUSTED').length : 0,
    roster: computer || playback.busy ? null : rosterModel(state, ui, data, t),
  };
}

const el = (doc, tag, cls, attrs = {}) => Object.assign(doc.createElement(tag), { className: cls }, attrs);

/** root: the HUD layer element; onIntent(intent); portrait(unit id) → a canvas or null (the open unit card's bust). → { update(model) } */
export function mountHud(root, { onIntent, t, portrait = () => null }) {
  const doc = root.ownerDocument, tap = id => () => onIntent({ type: 'tapButton', id });
  const top = el(doc, 'div', 'hud-top plate'), card = el(doc, 'div', 'hud-card plate'), tray = el(doc, 'div', 'hud-tray');
  const detail = el(doc, 'div', 'hud-detail plate'), preview = el(doc, 'div', 'hud-preview plate'), sheet = el(doc, 'div', 'hud-sheet plate'), corner = el(doc, 'div', 'hud-corner'), toast = el(doc, 'div', 'hud-toast plate');
  const rotate = el(doc, 'div', 'hud-rotate', { textContent: t('ui.rotate') });
  const next = el(doc, 'button', 'btn btn-next', { onclick: tap('next'), ariaLabel: t('ui.next_unit') });
  const undo = el(doc, 'button', 'btn btn-undo', { onclick: tap('undo'), ariaLabel: t('ui.undo'), title: t('ui.undo'), textContent: '↶' });
  const play = id => () => onIntent({ type: 'playback', id });   // the page's event player, not the controller
  const speed = el(doc, 'button', 'btn btn-undo', { onclick: play('speed'), ariaLabel: t('ui.playback.speed'), title: t('ui.playback.speed') });
  const skip = el(doc, 'button', 'btn btn-undo', { onclick: play('skip'), ariaLabel: t('ui.playback.skip'), title: t('ui.playback.skip'), textContent: '»' });
  const curtain = el(doc, 'div', 'hud-curtain', { onclick: play('curtain') });
  const page = (id, extra = {}) => () => onIntent({ type: 'page', id, ...extra });   // pause menu and result: the page's own
  const menu = el(doc, 'button', 'btn btn-menu', { onclick: page('pause'), ariaLabel: t('ui.menu'), title: t('ui.menu'), textContent: '≡' });
  const full = doc.fullscreenEnabled ? el(doc, 'button', 'btn btn-menu', { onclick: page('fullscreen'), ariaLabel: t('ui.fullscreen'), title: t('ui.fullscreen'), textContent: '⛶' }) : null;   // none on iPhone Safari
  const pause = el(doc, 'div', 'hud-curtain hud-pause'), result = el(doc, 'div', 'hud-curtain hud-result');
  const pageSheet = el(doc, 'div', 'hud-curtain hud-page-sheet');   // the battle log or field manual, over the pause menu
  let sheetSig = '';
  let pauseOpen = false, restart = null;   // restart: the pause menu's Restart button, relabelled when armed
  const goals = el(doc, 'div', 'hud-objectives plate', { onclick: () => goals.classList.toggle('closed') });   // a tap folds it to its head
  const end = el(doc, 'button', 'btn btn-end', { onclick: tap('end'), ariaLabel: t('ui.end_turn'), textContent: '⏭' });
  corner.append(speed, skip, undo, next, end);
  const rosterTab = el(doc, 'button', 'btn hud-roster-tab', { onclick: tap('roster'), ariaLabel: t('ui.roster.title') });
  const roster = el(doc, 'div', 'hud-roster plate', { role: 'dialog', ariaLabel: t('ui.roster.title') });
  let rosterSig = null;   // the rows are rebuilt only when what they show changes (the list keeps its scroll)
  root.append(top, goals, preview, sheet, card, detail, tray, corner, rosterTab, roster, toast, curtain, pause, pageSheet, result, rotate);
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
      const p = portrait(m.id);
      if (p) { p.className = `portrait plate side-${m.team}`; parts.splice(1, 0, p); }   // floats beside the name and first rows
      parts.push(...m.summary.map(l => el(doc, 'div', 'line', { textContent: l })),
        row(t('ui.card.rank', { n: m.rank }), `${t('ui.card.xp')} ${m.xp}${m.xpNext != null ? ` / ${m.xpNext}` : ''}`, 'num'));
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
  function terrainCard(m) {
    card.onclick = null;
    return [el(doc, 'div', 'card-name', { textContent: m.name }), ...m.rows.map(r => row(r.label, r.value, 'num'))];
  }
  /** The unit's map banner, small (44 × 52 CSS px, sharp on a dense screen). */
  function badge(banner) {
    const k = doc.defaultView?.devicePixelRatio || 1, c = el(doc, 'canvas', 'ro-banner', { width: 44 * k, height: 52 * k }), ctx = c.getContext?.('2d');
    if (ctx) { ctx.scale(k, k); drawBanner(ctx, banner, 22, 42, 22); }
    return c;
  }
  /** The drawer: a head with ✕, then a row per unit and per building; a tap on a row selects it. */
  /** A field manual block: { h } heading, { p } paragraph, { list }, { table: { head, rows } }. */
  function manualBlock(b) {
    if (b.h) return el(doc, 'div', 'ro-sec', { textContent: b.h });
    if (b.p) return el(doc, 'p', 'man-p', { textContent: b.p });
    if (b.list) { const ul = el(doc, 'ul', 'man-list'); ul.append(...b.list.map(x => el(doc, 'li', '', { textContent: x }))); return ul; }
    const table = el(doc, 'table', 'man-table'), tr = (cells, tag) => { const r = el(doc, 'tr', ''); r.append(...cells.map(c => el(doc, tag, '', { textContent: c }))); return r; };
    table.append(tr(b.table.head, 'th'), ...b.table.rows.map(r => tr(r, 'td')));
    return table;
  }

  /** The battle log or field manual sheet: a head with ✕; the log: Copy (its label says whether copying worked) and the
   * turns newest first; the manual: its tabs and the open tab's blocks. */
  function pagePlate(ps) {
    const plate = el(doc, 'div', 'menu-plate plate page-plate'), head = el(doc, 'div', 'ro-head');
    head.append(el(doc, 'span', '', { textContent: t(ps.sheet === 'manual' ? 'manual.title' : 'ui.log.title') }),
      el(doc, 'button', 'btn', { onclick: page('sheet_close'), ariaLabel: t('ui.roster.close'), title: t('ui.roster.close'), textContent: '✕' }));
    if (ps.sheet === 'manual') {
      const tabs = el(doc, 'div', 'man-tabs', { role: 'tablist' }), body = el(doc, 'div', 'log-list man-body');
      tabs.append(...ps.manual.tabs.map((x, i) => el(doc, 'button', `btn man-tab${i === ps.tab ? ' sel' : ''}`, { role: 'tab', textContent: x.title, onclick: page('manual_tab', { tab: i }) })));
      body.append(...ps.manual.tabs[ps.tab].blocks.map(manualBlock));
      plate.append(head, tabs, body);
      return plate;
    }
    const copy = el(doc, 'button', `btn menu-btn${ps.copied === 'failed' ? ' lack' : ''}`, { onclick: page('copy_log'),
      textContent: t(ps.copied === 'ok' ? 'ui.log.copied' : ps.copied === 'failed' ? 'ui.log.copy_failed' : 'ui.log.copy') });
    const list = el(doc, 'div', 'log-list');
    list.append(...(ps.log.groups.length ? ps.log.groups.flatMap(g => [...(g.head ? [el(doc, 'div', 'ro-sec', { textContent: g.head })] : []),
      ...g.lines.map(l => el(doc, 'div', 'log-line', { textContent: l }))]) : [el(doc, 'div', 'ro-empty', { textContent: t('ui.log.empty') })]));
    plate.append(head, copy, list);
    return plate;
  }

  function rosterRows(r) {
    const headRow = el(doc, 'div', 'ro-head');
    headRow.append(el(doc, 'span', '', { textContent: t('ui.roster.title') }), el(doc, 'button', 'btn btn-icon', { onclick: tap('roster'), ariaLabel: t('ui.roster.close'), title: t('ui.roster.close'), textContent: '✕' }));
    const rowOf = (id, cls, lead, name, sub, tags) => {
      const b = el(doc, 'button', `ro-row${cls}`, { onclick: tap(id) }), mid = el(doc, 'span', 'ro-mid'), st = el(doc, 'span', 'ro-tags');
      mid.append(el(doc, 'span', 'ro-name', { textContent: name }), ...(sub ? [el(doc, 'span', 'ro-sub', { textContent: sub })] : []));
      st.append(...tags.map(x => el(doc, 'span', '', { textContent: x })));
      b.append(lead, mid, st);
      return b;
    };
    const list = el(doc, 'div', 'ro-list');
    list.append(el(doc, 'div', 'ro-sec', { textContent: t('ui.roster.units', { n: r.count }) }),
      ...(r.units.length ? r.units.map(u => rowOf(`select:${u.id}`, u.done ? ' done' : '', badge(u.banner), u.name, u.banner.men != null ? `${u.alive}/${u.total}` : '', u.tags))
        : [el(doc, 'div', 'ro-empty', { textContent: t('ui.roster.none') })]));
    if (r.buildings.length) list.append(el(doc, 'div', 'ro-sec', { textContent: t('ui.roster.buildings', { n: r.buildings.length }) }),
      ...r.buildings.map(b => rowOf(`building:${b.id}`, '', el(doc, 'span', 'ro-slot', { textContent: b.slot.toUpperCase() }), b.name, '', b.tags)));
    return [headRow, list];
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
      top.replaceChildren(menu, ...(full ? [full] : []), el(doc, 'span', `turn side-${m.top.side}`, { textContent: m.top.sideLabel ? `${m.top.turn} · ${m.top.sideLabel}` : m.top.turn }), res,
        el(doc, 'button', 'btn-text vp', { onclick: tap('sheet:vp'), textContent: `${m.top.vp.label} ${m.top.vp.blue} : ${m.top.vp.red}` }));
      sheet.hidden = !m.sheet;
      if (m.sheet) { sheet.replaceChildren(head(m.sheet.title), ...m.sheet.rows.map(r => row(r.label, r.value, r.team ? `side-${r.team}` : ''))); sheet.onclick = tap(`sheet:${m.sheet.kind}`); }
      card.hidden = !m.card;
      card.classList.toggle('open', !!m.card && m.card.kind === 'unit' && m.card.open);
      if (m.card) card.replaceChildren(...(m.card.kind === 'building' ? buildingPanel(m.card) : m.card.kind === 'terrain' ? terrainCard(m.card) : unitCard(m.card)));
      preview.hidden = !m.preview;
      if (m.preview) preview.replaceChildren(el(doc, 'div', 'card-name', { textContent: m.preview.title }), ...m.preview.lines.map(l => el(doc, 'div', 'line', { textContent: l })));
      undo.hidden = !m.undo;
      speed.hidden = skip.hidden = !m.playback.busy;
      speed.textContent = `${m.playback.speed}×`;
      next.hidden = m.playback.busy;
      curtain.hidden = !m.curtain;
      goals.hidden = !m.objectives;
      if (m.objectives) goals.replaceChildren(el(doc, 'div', 'head', { textContent: m.objectives.head }),
        ...m.objectives.lines.map(o => el(doc, 'div', `line goal-${o.status}${o.primary ? '' : ' optional'}`, { textContent: `${o.mark} ${o.text}` })));
      pause.hidden = !m.pause;
      if (m.pause && !pauseOpen) {   // built once per opening, so a settings form keeps its state while it is changed
        const box = el(doc, 'div', 'set-box');
        mountSettings(box, { t, settings: m.pause.settings, onChange: s => onIntent({ type: 'page', id: 'settings', settings: s }) });
        const plate = el(doc, 'div', 'menu-plate plate');
        const grid = el(doc, 'div', 'menu-grid');   // two columns, so the six choices fit a landscape phone
        restart = m.pause.restart ? el(doc, 'button', 'btn menu-btn', { onclick: page('restart') }) : null;
        grid.append(...[['resume', 'ui.menu.resume'], ['save', 'ui.menu.save'], ['log', 'ui.menu.log'], ['manual', 'ui.menu.manual']].map(([id, key]) => el(doc, 'button', 'btn menu-btn', { textContent: t(key), onclick: page(id) })),
          ...(restart ? [restart] : []), el(doc, 'button', 'btn menu-btn', { textContent: t('ui.menu.quit'), onclick: page('quit') }));
        plate.append(el(doc, 'h2', 'menu-head', { textContent: t('ui.menu') }), grid, el(doc, 'h2', 'menu-head', { textContent: t('ui.settings') }), box);
        pause.replaceChildren(plate);
      }
      pauseOpen = !!m.pause;
      const ps = m.pause?.sheet ? m.pause : null, psSig = ps ? JSON.stringify([ps.sheet, ps.copied, ps.log?.text, ps.tab]) : '';
      pageSheet.hidden = !ps;
      if (psSig !== sheetSig) { sheetSig = psSig; if (ps) pageSheet.replaceChildren(pagePlate(ps)); }
      if (m.pause && restart) { restart.textContent = t(m.pause.armed ? 'ui.menu.restart_confirm' : 'ui.menu.restart'); restart.classList.toggle('armed', !!m.pause.armed); }
      result.hidden = !m.result;
      if (m.result) {
        const plate = el(doc, 'div', 'menu-plate plate'), r = m.result;
        plate.append(el(doc, 'h1', `menu-title side-${r.winner}`, { textContent: r.title }), el(doc, 'div', 'curtain-turn', { textContent: `${r.reason} · ${r.turns}` }),
          ...(r.stars != null ? [el(doc, 'div', 'result-stars', { textContent: '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), ariaLabel: `${r.stars} / 3` }),
            ...r.objectives.map(o => el(doc, 'div', `line goal-${o.status}`, { textContent: `${o.mark} ${o.text}` }))] : []),
          el(doc, 'div', 'aar', {}));
        plate.lastChild.append(...r.sides.map(x => { const d = el(doc, 'div', 'aar-side'); d.append(el(doc, 'div', `card-name side-${x.side}`, { textContent: x.label }),
            ...[['produced', x.produced], ['lost', x.lost], ['destroyed', x.destroyed], ['points', x.points], ['mvp', x.mvp]].map(([k, v]) => row(t(`ui.result.${k}`), String(v), 'num'))); return d; }));
        plate.append(el(doc, 'button', 'btn menu-btn', { textContent: r.back, onclick: page('quit') }));
        result.replaceChildren(plate);
      }
      if (m.curtain) curtain.replaceChildren(el(doc, 'div', `curtain-title side-${m.curtain.side}`, { textContent: m.curtain.title }), el(doc, 'div', 'curtain-turn', { textContent: m.curtain.turn }),
        ...m.curtain.lines.map(l => el(doc, 'div', 'line', { textContent: l })), el(doc, 'div', 'curtain-tap', { textContent: m.curtain.tap }));
      tray.replaceChildren(...m.tray.groups.flatMap((g, i) => [...(i ? [el(doc, 'b', 'tile-sep')] : []), ...g.map(tile)]));
      tray.hidden = !m.tray.groups.length;
      const d = m.tray.detail;
      detail.hidden = !d;
      if (d) detail.replaceChildren(el(doc, 'div', 'card-name', { textContent: `${d.icon} ${d.name}` }), ...(d.cost ? [row(d.cost, '', 'num')] : []),
        ...d.lines.map(l => el(doc, 'div', 'line', { textContent: l })), ...(d.why ? [el(doc, 'div', 'why', { textContent: d.why })] : []));
      next.textContent = `▶ ${m.next}`;
      const r = m.roster;
      rosterTab.hidden = !r;
      roster.hidden = !r?.open;
      if (r) { rosterTab.replaceChildren(el(doc, 'span', '', { textContent: t('ui.roster.tab') }), el(doc, 'b', '', { textContent: String(r.count) })); rosterTab.classList.toggle('open', r.open); }
      const sig = r?.open ? JSON.stringify(r) : null;
      if (sig && sig !== rosterSig) roster.replaceChildren(...rosterRows(r));
      rosterSig = sig;
      toast.hidden = !m.toast;
      toast.textContent = m.toast ?? '';
    },
  };
}
