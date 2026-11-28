// Game page boot (D3-3a): the map under the battle HUD (presentation/ui), text from data/generated/i18n.json. Wiring only,
// no rules. URL options: see boot.js, plus ?lang=ko|en (default: the browser's language).
import { startMatch, mountBoard, fetchJson } from './boot.js';
import { createController } from '../presentation/controller/index.js';
import { hudModel, mountHud } from '../presentation/ui/index.js';
import { setFactionColour, teamColour } from '../presentation/render/index.js';
import { createI18n } from '../services/i18n/index.js';
import { attachKeys } from '../presentation/input/index.js';

/** Hex radius so a hex is at least 48 dp wide on touch screens (art direction §6.4): √3 · 28 ≈ 48. Renderer base radius 22. */
const TOUCH_ZOOM = 28 / 22;

export async function bootGame(doc, root = '.') {
  const { data, store, opt } = await startMatch(doc, root, 'test32');
  const lang = opt('lang') ?? (doc.defaultView.navigator.language?.startsWith('ko') ? 'ko' : 'en');
  const { t } = createI18n(await fetchJson(root)('data/generated/i18n.json'), lang);
  doc.documentElement.lang = lang;
  const touch = doc.defaultView.matchMedia('(pointer: coarse)').matches;
  const board = mountBoard(doc, doc.getElementById('map'), store, data, () => controller);
  const hud = mountHud(doc.getElementById('hud'), { onIntent: i => controller.onIntent(i), t });
  const sideColours = s => { for (const team of Object.keys(s.teams)) doc.documentElement.style.setProperty(`--side-${team}`, teamColour(s, team)); };   // HUD follows the map
  const redraw = () => { sideColours(store.getState()); board.draw(); hud.update(hudModel(store.getState(), controller.ui(), data, t, controller.actions(), { canUndo: controller.canUndo() })); };
  const controller = createController({ store, data, onUiChange: redraw, zoom: touch ? TOUCH_ZOOM : 1 });
  store.subscribe(redraw);
  attachKeys(doc, i => controller.onIntent(i));   // PC keys (docs/ui-ux-plan.md §5.3)
  const win = doc.defaultView;   // Android / browser back: one step back in the UI, never off the page
  win.history.pushState({ battle: true }, '');
  win.addEventListener('popstate', () => { controller.onIntent({ type: 'back' }); win.history.pushState({ battle: true }, ''); });
  controller.onIntent({ type: 'tapButton', id: 'end' });   // StartMatch
  redraw();
  const own = Object.values(store.getState().units).find(u => u.team === store.getState().match.side);
  if (own) board.centreOn(own.pos);   // start looking at the side's own units
  return { store, controller, data, drawMap: board.draw, centreOn: board.centreOn,
    setFactionColour: (faction, colour) => { setFactionColour(faction, colour); redraw(); } };
}
