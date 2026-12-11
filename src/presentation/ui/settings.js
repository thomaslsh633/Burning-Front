// Player settings (D3-5, docs/ui-ux-plan.md §10): what the page applies at start — language, playback speed, reduce
// motion (events jump to their end), sound volume (0 = off), and each faction's colour (presentation/render/colours.js). Kept by the page in
// services/storage; mountSettings draws the form and reports every change.
import { FACTION_COLOURS } from '../render/index.js';

export const DEFAULT_SETTINGS = Object.freeze({ lang: null, speed: 1, reduceMotion: false, volume: 0.6, colours: {} });
const VOLUMES = [0, 0.3, 0.6, 1];

/** Stored settings over the defaults (unknown keys dropped, so an old or damaged entry cannot break the page). */
export function withDefaults(stored) {
  const s = stored && typeof stored === 'object' ? stored : {};
  return { lang: ['en', 'ko'].includes(s.lang) ? s.lang : null, speed: s.speed === 2 ? 2 : 1, reduceMotion: s.reduceMotion === true,
    volume: VOLUMES.includes(s.volume) ? s.volume : DEFAULT_SETTINGS.volume,
    colours: Object.fromEntries(Object.entries(s.colours ?? {}).filter(([f, c]) => f in FACTION_COLOURS && /^#[0-9a-f]{6}$/i.test(c))) };
}

/** root: an element; settings; onChange(next). Draws labelled controls with textContent only. */
export function mountSettings(root, { t, settings, onChange }) {
  const doc = root.ownerDocument, el = (tag, attrs = {}) => Object.assign(doc.createElement(tag), attrs);
  let s = { ...settings, colours: { ...settings.colours } };
  const set = patch => { s = { ...s, ...patch }; onChange(s); };
  const row = (label, control) => { const r = el('label', { className: 'set-row' }); r.append(el('span', { textContent: label }), control); return r; };
  const choice = (value, options, f) => {
    const sel = el('select', { onchange: () => f(sel.value) });
    sel.append(...options.map(([v, text]) => el('option', { value: v, textContent: text, selected: String(v) === String(value) })));
    return sel;
  };
  root.replaceChildren(
    row(t('ui.settings.lang'), choice(s.lang ?? '', [['', t('ui.settings.lang_auto')], ['en', 'English'], ['ko', '한국어']], v => set({ lang: v || null }))),
    row(t('ui.settings.speed'), choice(s.speed, [[1, '1×'], [2, '2×']], v => set({ speed: Number(v) }))),
    row(t('ui.settings.volume'), choice(s.volume, VOLUMES.map(v => [v, v ? `${Math.round(v * 100)}%` : t('ui.settings.off')]), v => set({ volume: Number(v) }))),
    row(t('ui.settings.reduce_motion'), el('input', { type: 'checkbox', checked: s.reduceMotion, onchange: e => set({ reduceMotion: e.target.checked }) })),
    ...Object.keys(FACTION_COLOURS).map(f => row(t(`ui.faction.${f}`), el('input', { type: 'color', value: s.colours[f] ?? FACTION_COLOURS[f],
      onchange: e => set({ colours: { ...s.colours, [f]: e.target.value } }) }))));
}
