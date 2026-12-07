// Menu screens (D3-5, docs/ui-ux-plan.md §3): Title (tap to start; Continue when an autosave exists) → Main menu
// (Missions, Skirmish, Load, Settings; Campaign locked until D8) → Missions (list) → Briefing (D4-4: map, text,
// objectives, budget, turns) / Skirmish setup (map, mode, each side's faction, seed) / Load (saved games with turn and
// sides) / Settings (settings.js). The page starts or loads a battle from what this reports.
// DOM with textContent only; holds no game state.
import { mountSettings } from './settings.js';
import { nameOf } from './card.js';
import { briefingModel } from './mission.js';

const FACTIONS = ['american', 'british', 'german', 'afrika_korps'], MODES = ['capture', 'annihilation'], MAP_KINDS = ['balanced', 'historical'];

/** The skirmish map list in groups, balanced maps first: [{ kind, label, maps: [[id, name]] }] (empty groups left out). */
export function mapGroups(maps, t) {
  return MAP_KINDS.map(kind => ({ kind, label: t(`ui.menu.map_kind.${kind}`), maps: maps.filter(m => m.kind === kind).map(m => [m.id, nameOf(t, m.name, m.id)]) }))
    .filter(g => g.maps.length);
}

/**
 * root: the screen layer. maps: [{ id, kind, name, cols, rows }] (kind: balanced | historical, shown as groups); missions: [{ id, name, map }]; loadMission(id) → Promise<mission>;
 * saves: [{ slot, meta }]; storageOk: false shows that saving is off. onStart({ map, mode, blue, red, ai, seed } | { mission }),
 * onLoad(slot), onSettings(settings). → { show(screen, arg?) }
 */
export function mountMenu(root, { t, maps, missions = [], loadMission, saves, settings, storageOk, onStart, onLoad, onSettings }) {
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
      button(t('ui.settings'), () => show('settings'))],
    skirmish() {
      const pick = { map: maps.find(m => m.id === 'test32')?.id ?? maps.find(m => m.kind === 'balanced')?.id ?? maps[0]?.id, mode: 'capture', blue: 'american', red: 'german', ai: 'red', seed: 1 };
      const option = key => ([v, text]) => el('option', '', { value: v, textContent: text, selected: v === pick[key] });
      const select = (key, options, groups) => {
        const s = el('select', '', { onchange: () => { pick[key] = s.value; } });
        s.append(...(groups ? groups.map(g => { const o = el('optgroup', '', { label: g.label }); o.append(...g.maps.map(option(key))); return o; }) : options.map(option(key))));
        return s;
      };
      const row = (label, control) => { const r = el('label', 'set-row'); r.append(el('span', '', { textContent: label }), control); return r; };
      const seed = el('input', '', { type: 'number', min: 1, value: pick.seed, onchange: () => { pick.seed = Math.max(1, Math.floor(Number(seed.value)) || 1); } });
      return [el('h2', 'menu-head', { textContent: t('ui.menu.skirmish') }),
        row(t('ui.menu.map'), select('map', null, mapGroups(maps, t))),
        row(t('ui.menu.mode'), select('mode', MODES.map(m => [m, t(`ui.menu.mode.${m}`)]))),
        row(t('ui.side.blue'), select('blue', FACTIONS.map(f => [f, t(`ui.faction.${f}`)]))),
        row(t('ui.side.red'), select('red', FACTIONS.map(f => [f, t(`ui.faction.${f}`)]))),
        row(t('ui.menu.opponent'), select('ai', [['red', t('ui.menu.computer')], ['', t('ui.menu.human')]])),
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
