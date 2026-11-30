// Game page boot (D3-3a): the map under the battle HUD (presentation/ui), text from data/generated/i18n.json; event
// playback and the hot-seat curtain (D3-4). Wiring only, no rules. URL options: see boot.js, plus ?lang=ko|en (default: the browser's language).
import { startMatch, mountBoard, fetchJson } from './boot.js';
import { createController } from '../presentation/controller/index.js';
import { hudModel, mountHud, curtainModel } from '../presentation/ui/index.js';
import { setFactionColour, teamColour } from '../presentation/render/index.js';
import { createI18n } from '../services/i18n/index.js';
import { attachKeys } from '../presentation/input/index.js';
import { createAnimator } from '../presentation/animation/index.js';
import { createClock } from '../services/clock/index.js';

/** Hex radius so a hex is at least 48 dp wide on touch screens (art direction §6.4): √3 · 28 ≈ 48. Renderer base radius 22. */
const TOUCH_ZOOM = 28 / 22;

export async function bootGame(doc, root = '.') {
  const { data, store, opt } = await startMatch(doc, root, 'test32');
  const lang = opt('lang') ?? (doc.defaultView.navigator.language?.startsWith('ko') ? 'ko' : 'en');
  const { t } = createI18n(await fetchJson(root)('data/generated/i18n.json'), lang);
  doc.documentElement.lang = lang;
  const touch = doc.defaultView.matchMedia('(pointer: coarse)').matches, win = doc.defaultView;
  // Event playback (D3-4): commands apply at once; the animator shows their events and input waits meanwhile (camera
  // moves and the playback buttons still work). Hot-seat: a curtain hides the map between the two players' turns.
  const clock = createClock(win), animator = createAnimator();
  let prev = store.getState(), curtain = null, stop = null;
  const since = Object.fromEntries(Object.keys(prev.teams).map(k => [k, []]));   // events since each side's last TurnEnded
  const route = i => {
    if (i.type === 'playback') {
      if (i.id === 'speed') animator.speed(animator.speed() === 1 ? 2 : 1);
      if (i.id === 'skip') animator.skip();
      if (i.id === 'curtain') { curtain = null; lookAtOwn(); }
      return redraw();
    }
    if (curtain || (animator.busy() && !['zoom', 'rotate'].includes(i.type))) return undefined;
    return controller.onIntent(i);
  };
  const gate = { ui: () => controller.ui(), highlights: () => controller.highlights(), onIntent: route };
  const board = mountBoard(doc, doc.getElementById('map'), store, data, () => gate, { fx: () => (animator.busy() ? animator.frame() : null) });
  const hud = mountHud(doc.getElementById('hud'), { onIntent: route, t });
  const sideColours = s => { for (const team of Object.keys(s.teams)) doc.documentElement.style.setProperty(`--side-${team}`, teamColour(s, team)); };   // HUD follows the map
  const redraw = () => {
    sideColours(store.getState()); board.draw();
    hud.update(hudModel(store.getState(), controller.ui(), data, t, controller.actions(), { canUndo: controller.canUndo(), playback: { busy: animator.busy(), speed: animator.speed() }, curtain }));
  };
  const controller = createController({ store, data, onUiChange: redraw, zoom: touch ? TOUCH_ZOOM : 1 });
  const lookAtOwn = () => { const s = store.getState(), own = Object.values(s.units).find(u => u.team === s.match.side); if (own) board.centreOn(own.pos); };
  const play = () => {
    if (stop || !animator.busy()) return;
    let last = clock.now();
    stop = clock.onFrame(now => {
      animator.step(now - last); last = now;
      const f = animator.busy() && animator.frame().focus, s = store.getState();
      const hex = f && (f.hex ?? s.units[f.unit]?.pos ?? animator.frame().ghosts.find(g => g.unit.id === f.unit)?.unit.pos);
      if (hex) board.follow(hex);
      if (animator.busy()) return board.draw();
      stop(); stop = null; board.restore(); redraw();
    });
  };
  store.subscribe((state, events) => {
    const named = events.map(e => (e.type === 'UnitDestroyed' ? { ...e, sbps: prev.units[e.unit]?.sbps } : e));
    let handover = null;
    for (const e of named) {
      for (const k in since) since[k].push(e);
      if (e.type === 'TurnEnded' && e.side) { since[e.side] = []; handover = true; }
      if (e.type === 'TurnStarted' && handover) handover = e.side;
    }
    if (typeof handover === 'string') { animator.skip(); curtain = curtainModel(state, handover, since[handover], t); }
    else animator.push(named, prev);
    prev = state;
    redraw(); play();
  });
  attachKeys(doc, route);   // PC keys (docs/ui-ux-plan.md §5.3)
  win.history.pushState({ battle: true }, '');   // Android / browser back: one step back in the UI, never off the page
  win.addEventListener('popstate', () => { route({ type: 'back' }); win.history.pushState({ battle: true }, ''); });
  controller.onIntent({ type: 'tapButton', id: 'end' });   // StartMatch
  redraw();
  lookAtOwn();
  return { store, controller, data, animator, route, drawMap: board.draw, centreOn: board.centreOn,
    setFactionColour: (faction, colour) => { setFactionColour(faction, colour); redraw(); } };
}
