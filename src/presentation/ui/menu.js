// Menu screens (D3-5, docs/ui-ux-plan.md §3): Title (tap to start; Continue when an autosave exists) → Main menu
// (Missions, Skirmish, Load, Settings, Credits; Campaign locked until D8) → Missions (list) → Briefing (D4-4: map, text,
// objectives, budget, turns) / Skirmish setup (map, mode, starting resources, tickets or round limit, fog of war, each
// side's faction, who plays red, the second side's bonus, seed; SPEC §2) / Load (saved games with turn and sides) /
// Settings (settings.js) / Credits (credits.js: works by others and their licences). The page starts or loads a battle from what this reports.
// DOM with textContent only; holds no game state.
import { mountSettings } from './settings.js';
import { nameOf } from './card.js';
import { briefingModel } from './mission.js';
import { creditsModel } from './credits.js';

const FACTIONS = ['american', 'british', 'german', 'afrika_korps'], MODES = ['capture', 'annihilation'], MAP_KINDS = ['balanced', 'historical'];

/** The skirmish map list in groups, balanced maps first: [{ kind, label, maps: [[id, name]] }] (empty groups left out). */
export function mapGroups(maps, t) {
  return MAP_KINDS.map(kind => ({ kind, label: t(`ui.menu.map_kind.${kind}`), maps: maps.filter(m => m.kind === kind).map(m => [m.id, nameOf(t, m.name, m.id)]) }))
    .filter(g => g.maps.length);
}

/**
 * The skirmish setup's rule rows from data/balance (economy start_resources, second_side_bonus and its limits; victory
 * tickets, ticket_choices, round_cap_choices): { pick: the defaults, as strings the page address carries (logic/state
 * skirmishChoices reads them back), funds, tickets, cap, fog: [[value, label]], bonus: [{ key, label, step, max }] }.
 * Tickets count in victory-point mode only, the round limit in annihilation only.
 */
export function setupRows({ economy: e, victory: v }, t) {
  const res = p => ['manpower', 'munition', 'fuel'].map(r => `${p[r]} ${t(`ui.res.${r}`)}`).join(' · ');
  return {
    pick: { funds: Object.keys(e.start_resources)[0], tickets: String(v.tickets), cap: '0', fog: 'on',
      ...Object.fromEntries(Object.keys(e.second_side_bonus_limits).map(r => [`bonus_${r}`, String(e.second_side_bonus[r] ?? 0)])) },
    funds: Object.entries(e.start_resources).map(([id, p]) => [id, `${t(`ui.menu.funds.${id}`)} — ${res(p)}`]),
    tickets: v.ticket_choices.map(n => [String(n), n === v.tickets ? t('ui.menu.tickets_default', { n }) : String(n)]),
    cap: v.round_cap_choices.map(n => [String(n), n ? t('ui.menu.rounds', { n }) : t('ui.menu.round_cap.none')]),
    fog: ['on', 'off'].map(f => [f, t(`ui.menu.fog.${f}`)]),
    bonus: Object.entries(e.second_side_bonus_limits).map(([r, { step, max }]) => ({ key: `bonus_${r}`, label: t(`ui.res.${r}`), step, max })),
  };
}

/**
 * root: the screen layer. maps: [{ id, kind, name, cols, rows }] (kind: balanced | historical, shown as groups); missions: [{ id, name, map }]; loadMission(id) → Promise<mission>;
 * loadCredits() → Promise<{ credits, patterns }> (creditsModel);
 * balance: { economy, victory } (data/balance: the setup's choices, setupRows); saves: [{ slot, meta }]; storageOk: false shows
 * that saving is off. onStart({ map, mode, blue, red, ai, seed, funds, tickets, cap, fog, bonus_<resource> } | { mission }),
 * onLoad(slot), onSettings(settings). → { show(screen, arg?) }
 */
export function mountMenu(root, { t, maps, missions = [], loadMission, loadCredits, balance, saves, settings, storageOk, onStart, onLoad, onSettings }) {
  const doc = root.ownerDocument, el = (tag, cls, attrs = {}) => Object.assign(doc.createElement(tag), { className: cls }, attrs);
  const button = (text, onclick, extra = {}) => el('button', 'btn menu-btn', { textContent: text, onclick, ...extra });
  const savedLine = s => `${t(`ui.menu.slot.${s.slot}`)} · ${t('ui.turn', { n: s.meta.turn ?? 0 })} · ${[s.meta.blue, s.meta.red].map(f => t(`ui.faction.${f}`)).join(' vs ')}`;
  const auto = saves.find(s => s.slot === 'auto');
  const screens = {
    title: () => [el('h1', 'menu-title', { textContent: 'Burning Front' }),
      ...(auto ? [button(`${t('ui.menu.continue')} — ${savedLine(auto)}`, () => onLoad('auto'))] : []),
      button(t('ui.menu.tap_to_start'), () => show('main')),
      ...(storageOk ? [] : [el('p', 'menu-note', { textContent: t('ui.menu.no_storage') })])],
    main: () => [el('h2', 'menu-head', { textContent: t('ui.menu') }),
      button(t('ui.menu.campaign'), null, { disabled: true, title: t('ui.menu.locked') }),
      button(t('ui.menu.missions'), () => show('missions'), { disabled: !missions.length }),
      button(t('ui.menu.skirmish'), () => show('skirmish')),
      button(t('ui.menu.load'), () => show('load'), { disabled: !saves.length }),
      button(t('ui.settings'), () => show('settings')),
      button(t('ui.menu.credits'), () => show('credits'), { disabled: !loadCredits })],
    skirmish() {
      const rules = setupRows(balance, t);
      const pick = { map: maps.find(m => m.id === 'test32')?.id ?? maps.find(m => m.kind === 'balanced')?.id ?? maps[0]?.id, mode: 'capture', blue: 'american', red: 'german', ai: 'red', seed: 1, ...rules.pick };
      const option = key => ([v, text]) => el('option', '', { value: v, textContent: text, selected: v === pick[key] });
      const select = (key, options, groups, then) => {
        const s = el('select', '', { onchange: () => { pick[key] = s.value; then?.(); } });
        s.append(...(groups ? groups.map(g => { const o = el('optgroup', '', { label: g.label }); o.append(...g.maps.map(option(key))); return o; }) : options.map(option(key))));
        return s;
      };
      const row = (label, control) => { const r = el('label', 'set-row'); r.append(el('span', '', { textContent: label }), control); return r; };
      const seed = el('input', '', { type: 'number', min: 1, value: pick.seed, onchange: () => { pick.seed = Math.max(1, Math.floor(Number(seed.value)) || 1); } });
      const tickets = row(t('ui.menu.tickets'), select('tickets', rules.tickets)), cap = row(t('ui.menu.round_cap'), select('cap', rules.cap));
      const byMode = () => { tickets.hidden = pick.mode !== 'capture'; cap.hidden = pick.mode !== 'annihilation'; };
      const bonus = el('div', 'set-row'), steps = el('span', 'set-steps');   // a div: its inputs have labels of their own
      steps.append(...rules.bonus.map(b => {
        const l = el('label', ''), input = el('input', '', { type: 'number', min: 0, max: b.max, step: b.step, value: pick[b.key], onchange: () => { pick[b.key] = input.value; } });
        l.append(el('span', '', { textContent: b.label }), input);
        return l;
      }));
      bonus.append(el('span', '', { textContent: t('ui.menu.bonus') }), steps);
      byMode();
      return [el('h2', 'menu-head', { textContent: t('ui.menu.skirmish') }),
        row(t('ui.menu.map'), select('map', null, mapGroups(maps, t))),
        row(t('ui.menu.mode'), select('mode', MODES.map(m => [m, t(`ui.menu.mode.${m}`)]), null, byMode)),
        row(t('ui.menu.funds'), select('funds', rules.funds)), tickets, cap,
        row(t('ui.menu.fog'), select('fog', rules.fog)),
        row(t('ui.side.blue'), select('blue', FACTIONS.map(f => [f, t(`ui.faction.${f}`)]))),
        row(t('ui.side.red'), select('red', FACTIONS.map(f => [f, t(`ui.faction.${f}`)]))),
        row(t('ui.menu.opponent'), select('ai', [['red', t('ui.menu.computer')], ['', t('ui.menu.human')]])),
        bonus,
        row(t('ui.menu.seed'), seed),
        button(t('ui.menu.start'), () => onStart({ ...pick })), back()];
    },
    missions: () => [el('h2', 'menu-head', { textContent: t('ui.menu.missions') }), ...missions.map(m => button(t(m.name), () => show('briefing', m.id))), back()],
    async briefing(id) {
      const b = briefingModel(await loadMission(id), t), line = (text, cls = 'line') => el('div', cls, { textContent: text });
      return [el('h2', 'menu-head', { textContent: b.title }), line(b.map, 'curtain-turn'), line(b.text, 'briefing-text'),
        el('h2', 'menu-head', { textContent: t('ui.mission.objectives') }), ...b.objectives.map(o => line(`${o.mark} ${o.text}`)),
        line(`${t('ui.mission.budget')}: ${b.budget}`), ...(b.turns ? [line(b.turns)] : []),
        button(b.start, () => onStart({ mission: b.id })), button(t('ui.menu.back'), () => show('missions'))];
    },
    async credits() {
      const c = creditsModel(await loadCredits(), t), line = (text, cls) => el('div', cls, { textContent: text });
      return [el('h2', 'menu-head', { textContent: t('ui.menu.credits') }), line(c.intro, 'briefing-text'),
        ...c.parts.flatMap(p => [el('h2', 'menu-head', { textContent: p.head }),
          ...p.lines.map(l => line([`${l.title} — ${l.by}`, [l.licence, l.changed].filter(Boolean).join(' · '), l.source].join('\n'), 'credit-line'))]),
        back()];
    },
    load: () => [el('h2', 'menu-head', { textContent: t('ui.menu.load') }), ...saves.map(s => button(savedLine(s), () => onLoad(s.slot))), back()],
    settings() {
      const box = el('div', 'set-box');
      mountSettings(box, { t, settings, onChange: s => { settings = s; onSettings(s); } });
      return [el('h2', 'menu-head', { textContent: t('ui.settings') }), box, back()];
    },
  };
  const back = () => button(t('ui.menu.back'), () => show('main'));
  async function show(screen, arg) {
    const children = await screens[screen](arg), page = el('div', 'screen'), plate = el('div', 'menu-plate plate');
    plate.append(...children); page.append(plate); root.replaceChildren(page);
  }
  show('title');
  return { show };
}
