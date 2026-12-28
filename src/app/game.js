// Game page boot (D3-3a): the map under the battle HUD (presentation/ui), text from data/generated/i18n.json; event
// playback and the hot-seat curtain (D3-4); computer sides (D5). Wiring only, no rules. URL options: see boot.js, plus ?lang=ko|en (default: the browser's language).
import { startMatch, mountBoard, fetchJson, appStorage, appSaves } from './boot.js';
import { createController } from '../presentation/controller/index.js';
import { hudModel, mountHud, curtainModel, resultModel, withDefaults, logModel, manualModel } from '../presentation/ui/index.js';
import { setFactionColour, teamColour } from '../presentation/render/index.js';
import { createI18n } from '../services/i18n/index.js';
import { attachKeys } from '../presentation/input/index.js';
import { createAnimator } from '../presentation/animation/index.js';
import { createAudio } from '../presentation/audio/index.js';
import { createClock } from '../services/clock/index.js';
import { aiTurn } from '../logic/ai/index.js';
import { producers } from '../logic/economy/index.js';
import { fromKey } from '../logic/hex/index.js';

/** Hex radius so a hex is at least 48 dp wide on touch screens (art direction §6.4): √3 · 28 ≈ 48. Renderer base radius 22. */
const TOUCH_ZOOM = 28 / 22;

export async function bootGame(doc, root = '.') {
  const { data, store, opt, meta: savedMeta } = await startMatch(doc, root, 'test32');
  const storage = appStorage(), saves = appSaves();
  let settings = withDefaults(storage.get('settings'));
  const lang = opt('lang') ?? settings.lang ?? (doc.defaultView.navigator.language?.startsWith('ko') ? 'ko' : 'en');
  const { t } = createI18n(await fetchJson(root)('data/generated/i18n.json'), lang);
  doc.documentElement.lang = lang;
  const touch = doc.defaultView.matchMedia('(pointer: coarse)').matches, win = doc.defaultView;
  // Event playback (D3-4): commands apply at once; the animator shows their events and input waits meanwhile (camera
  // moves and the playback buttons still work). Hot-seat: a curtain hides the map between the two players' turns.
  const clock = createClock(win), animator = createAnimator({ data }), audio = createAudio(win, settings.volume);   // sound follows playback; movers at their weight class
  let prev = store.getState(), curtain = null, stop = null, pause = null, result = null, notice = null;
  const since = Object.fromEntries(Object.keys(prev.teams).map(k => [k, []]));   // events since each side's last TurnEnded
  const log = [], begun = { turn: prev.match.turn, side: prev.match.side };   // every event this session, for the after-action report and the battle log (a resumed game counts from the resume)
  const apply = s => { settings = s; animator.speed(s.speed); audio.volume(s.volume); for (const [f, c] of Object.entries(s.colours)) setFactionColour(f, c); };
  // the address this battle started from, without lang or resume: a restart loads it again (a save made before 2026-12-28 has none)
  const start = new URLSearchParams(win.location.search); start.delete('lang'); start.delete('resume');
  const setup = opt('resume') ? savedMeta?.setup ?? null : start.toString();
  const meta = s => ({ turn: s.match.turn, map: s.map.id, mission: s.mission?.id ?? null, blue: s.teams.blue?.faction, red: s.teams.red?.faction, ai: [...ai].join(','), setup, at: Date.now() });
  const withLang = q => { const p = [q, opt('lang') && `lang=${opt('lang')}`].filter(Boolean).join('&'); return `game.html${p ? `?${p}` : ''}`; };
  const toMenu = () => { win.location.href = withLang(''); };
  // D3-5: the pause menu (≡, or Esc with nothing left to step back from), saving, settings, the result screen
  const pageIntent = i => {
    if (pause?.armed && i.id !== 'restart') pause = { ...pause, armed: false };   // Restart disarms on any other choice
    if (i.id === 'pause') pause = { settings, restart: setup != null };
    if (i.id === 'resume') pause = null;
    if (i.id === 'save') { notice = t(saves.save('manual', store.getState(), meta(store.getState())) ? 'ui.menu.saved' : 'ui.menu.save_failed'); pause = null; }
    if (i.id === 'settings') { apply(withDefaults(i.settings)); storage.set('settings', settings); pause = { ...pause, settings }; }
    if (i.id === 'log') { const s = store.getState(); pause = { ...pause, sheet: 'log', copied: null, log: logModel(log, reader(s), t, { mission: s.mission && data.missions[s.mission.id], start: begun, kinds: Object.fromEntries(data.maps[s.map.id].points.map(p => [p.id, p.kind])) }) }; }
    if (i.id === 'copy_log') {   // the browser's clipboard; the button says whether it worked
      const done = copied => { if (pause?.sheet === 'log') { pause = { ...pause, copied }; redraw(); } };
      if (win.navigator.clipboard?.writeText) win.navigator.clipboard.writeText(pause.log.text).then(() => done('ok'), () => done('failed')); else done('failed');
    }
    if (i.id === 'manual') pause = { ...pause, sheet: 'manual', tab: 0, manual: manualModel(store.getState(), data, t) };
    if (i.id === 'manual_tab') pause = { ...pause, tab: i.tab };
    if (i.id === 'sheet_close') pause = { ...pause, sheet: null };
    if (i.id === 'restart' && setup != null) {   // two taps: the first arms it, the second loads the battle's start address again
      if (pause?.armed) { win.location.href = withLang(setup); return undefined; }
      pause = { ...pause, armed: true };
    }
    if (i.id === 'quit') return toMenu();
    if (i.id === 'fullscreen') {   // landscape lock where the browser allows it (Android, fullscreen only)
      if (doc.fullscreenElement) doc.exitFullscreen?.();
      else doc.documentElement.requestFullscreen?.().then(() => win.screen.orientation?.lock?.('landscape')).catch(() => {});
    }
    return redraw();
  };
  // D5: computer sides — a mission's enemy, or a skirmish side chosen in setup (?ai=red). Its commands come from logic/ai
  // one at a time, each played out before the next, and the player's input waits meanwhile (camera and playback work).
  const ai = new Set(store.getState().mission ? Object.keys(store.getState().teams).filter(k => k !== data.missions[store.getState().mission.id].player)
    : (opt('ai') ?? savedMeta?.ai ?? '').split(',').filter(k => k in store.getState().teams));
  const reader = s => (ai.size ? Object.keys(s.teams).find(k => !ai.has(k)) : null) ?? s.match.side;   // whose log: the human side, or in hot-seat the side playing
  let aiRunning = false;
  async function runAi(side) {
    aiRunning = true;
    try {
      for (const cmd of aiTurn(store.getState, side, data)) {
        store.dispatch(cmd);
        while (animator.busy()) await new Promise(r => clock.after(50, r));
        if (store.getState().match.over) break;
      }
    } finally { aiRunning = false; redraw(); }
  }
  const route = i => {
    if (aiRunning && !['page', 'playback', 'zoom', 'rotate'].includes(i.type)) return undefined;   // the computer is playing
    if (!['page', 'playback', 'zoom', 'rotate'].includes(i.type)) notice = null;   // a message stays until the next game action
    if (['tapButton', 'pickButton', 'page'].includes(i.type)) audio.ui('tap');
    if (i.type === 'page') return pageIntent(i);
    if (i.type === 'playback') {
      if (i.id === 'speed') animator.speed(animator.speed() === 1 ? 2 : 1);
      if (i.id === 'skip') animator.skip();
      if (i.id === 'curtain') { curtain = null; lookAtOwn(); }
      return redraw();
    }
    if (pause && i.type === 'back') return pageIntent({ id: pause.sheet ? 'sheet_close' : 'resume' });   // a sheet over the pause menu closes first
    if (curtain || pause || result || (animator.busy() && !['zoom', 'rotate'].includes(i.type))) return undefined;
    const before = controller.ui(), r = controller.onIntent(i), now = controller.ui();
    if (i.type === 'back' && now === before) return pageIntent({ id: 'pause' });   // nothing left to step back from
    if (i.type === 'tapButton' && /^(next|select:|building:)/.test(i.id)) {   // Next unit or a roster row: bring what it chose into view
      const s = store.getState(), hex = s.units[now.selected]?.pos ?? producers(s, data).find(b => b.id === now.building)?.hexes[0];
      if (hex && (now.selected !== before.selected || now.building !== before.building)) board.show(typeof hex === 'string' ? fromKey(hex) : hex);
    }
    return r;
  };
  const gate = { ui: () => controller.ui(), highlights: () => controller.highlights(), onIntent: route };
  const board = mountBoard(doc, doc.getElementById('map'), store, data, () => gate, { fx: () => animator.frame() });
  const hud = mountHud(doc.getElementById('hud'), { onIntent: route, t, portrait: id => board.portrait(id) });
  const sideColours = s => { for (const team of Object.keys(s.teams)) doc.documentElement.style.setProperty(`--side-${team}`, teamColour(s, team)); };   // HUD follows the map
  const redraw = () => {
    sideColours(store.getState()); board.draw();
    hud.update(hudModel(store.getState(), controller.ui(), data, t, controller.actions(), { canUndo: controller.canUndo(), playback: { busy: animator.busy(), speed: animator.speed() }, curtain, pause, result, notice, computer: ai.has(store.getState().match.side) }));
  };
  const controller = createController({ store, data, onUiChange: redraw, zoom: touch ? TOUCH_ZOOM : 1 });
  const lookAtOwn = () => { const s = store.getState(), own = Object.values(s.units).find(u => u.team === s.match.side); if (own) board.centreOn(own.pos); };
  const play = () => {
    if (stop || !animator.live()) return;   // effects keep the frames coming after the queue empties
    let last = clock.now();
    stop = clock.onFrame(now => {
      audio.onEvents(animator.step(now - last)); last = now;
      const f = animator.busy() && animator.frame().focus, s = store.getState();
      const hex = f && (f.hex ?? s.units[f.unit]?.pos ?? animator.frame().ghosts.find(g => g.unit.id === f.unit)?.unit.pos);
      if (hex) board.follow(hex);
      if (animator.busy()) return board.draw();
      board.restore();   // the events are over: the camera goes back while the last dust settles
      if (animator.live()) return board.draw();
      stop(); stop = null; redraw();
    });
  };
  store.subscribe((state, events) => {
    const unitOf = id => state.units[id] ?? prev.units[id];   // names for the curtain, the result and the battle log
    const named = events.map(e => (e.type === 'UnitDestroyed' ? { ...e, sbps: prev.units[e.unit]?.sbps }
      : ['RankGained', 'CrewWiped'].includes(e.type) ? { ...e, sbps: unitOf(e.unit)?.sbps, team: e.team ?? unitOf(e.unit)?.team } : e));
    let handover = null;
    for (const e of named) {
      for (const k in since) since[k].push(e);
      if (e.type === 'TurnEnded' && e.side) { since[e.side] = []; handover = true; }
      if (e.type === 'TurnStarted' && handover) handover = e.side;
    }
    log.push(...named);
    const m = state.mission && data.missions[state.mission.id];
    for (const e of named) {   // mission news as the toast: a trigger's message, an objective done, failed or new
      if (e.type === 'MissionMessage') notice = t(e.key);
      if (e.type === 'ObjectiveChanged' && m) notice = t(`ui.mission.objective_${e.status}`, { text: t(m.objectives.find(o => o.id === e.objective).text) });
    }
    if (state.match.over) { result = resultModel(state, log, t, m ?? null); saves.remove('auto'); }
    else if (state.match.side && !saves.save('auto', state, meta(state))) notice = t('ui.menu.save_failed');   // autosave after every command
    if (typeof handover === 'string' && !state.match.over && !ai.size) { animator.skip(); curtain = curtainModel(state, handover, since[handover], t); }   // hot-seat only
    else audio.onEvents(animator.push(named, prev));
    if (settings.reduceMotion) audio.onEvents(animator.skip());
    prev = state;
    redraw(); play();
    if (ai.has(state.match.side) && !state.match.over && !aiRunning) clock.after(0, () => runAi(state.match.side));
  });
  attachKeys(doc, route);   // PC keys (docs/ui-ux-plan.md §5.3)
  win.history.pushState({ battle: true }, '');   // Android / browser back: one step back in the UI, never off the page
  win.addEventListener('popstate', () => { route({ type: 'back' }); win.history.pushState({ battle: true }, ''); });
  apply(settings);
  if (store.getState().match.side == null && !store.getState().mission?.deploying) controller.onIntent({ type: 'tapButton', id: 'end' });   // StartMatch (a resumed game is already under way; a mission deploys first, then End starts it)
  redraw();
  lookAtOwn();
  return { store, controller, data, animator, route, drawMap: board.draw, centreOn: board.centreOn,
    setFactionColour: (faction, colour) => { setFactionColour(faction, colour); redraw(); } };
}
