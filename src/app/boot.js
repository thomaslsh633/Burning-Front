// Shared boot for the browser pages (greybox.html, game.html): fetch the game data, start a 1v1 from URL options and make
// the store. Wiring only, no rules. URL options: ?map=…&blue=american&red=german&mode=capture&seed=1&unlock=all (testing:
// every research / doctrine unlock held), the skirmish setup's choices (&funds=…&tickets=…&cap=…&fog=off&bonus_manpower=…,
// logic/state skirmishChoices), ?resume=<slot> to continue a saved game (D3-5), or ?mission=<id> (D4); &ai=red
// (or blue, or both) lets the computer play those sides (D5; game.js).
import { gameFiles, assembleGameData, LOCAL_FIGURES } from '../services/data/index.js';
import { createRng } from '../services/rng/index.js';
import { createStorage } from '../services/storage/index.js';
import { createSaves } from '../services/save/index.js';
import { createStore } from '../logic/store/index.js';
import { createMatch, skirmishChoices } from '../logic/state/index.js';
import { startMission } from '../logic/mission/index.js';
import { createRenderer } from '../presentation/render/index.js';
import { createGround } from '../presentation/terrain/index.js';
import { createModels, createPropSprites, createLineSprites, createStructureSprites, createBakeBudget, createBakeQueue } from '../presentation/models/index.js';
import { attach } from '../presentation/input/index.js';

export const fetchJson = root => p => fetch(`${root}/${p}`).then(r => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });

/** The local-only figures (services/data LOCAL_FIGURES): { figures: { <variant>: figure }, bases, faces } as its index lists them, or {} when this copy has none (Pages). */
const localFigures = async get => {
  const index = await get(`${LOCAL_FIGURES}/index.json`).catch(() => null);
  if (!index) return {};
  const ids = [...new Set([...Object.values(index.bases ?? {}), ...Object.values(index.faces ?? {})].flat())];
  return { bases: index.bases ?? {}, faces: index.faces ?? {}, figures: Object.fromEntries(await Promise.all(ids.map(async v => [v, await get(`${LOCAL_FIGURES}/${v}.json`)]))) };
};

/** The page's storage and its save slots (services/storage, services/save). */
export const appStorage = () => createStorage('burning_front');
export const appSaves = () => createSaves(appStorage());

/** → { data, store, opt, meta (a resumed save's meta, or null) } */
export async function startMatch(doc, root = '.', defaultMap = 'greybox') {
  const q = new URLSearchParams(doc.location.search), opt = k => q.get(k), get = fetchJson(root);
  const saved = opt('resume') ? appSaves().load(opt('resume')) : null;
  if (opt('resume') && !saved) throw new Error(`no saved game "${opt('resume')}"`);
  const missionId = saved?.state.mission?.id ?? opt('mission'), mission = missionId ? await get(`data/generated/missions/${missionId}.json`) : null;
  const map = saved?.state.map.id ?? mission?.map ?? opt('map') ?? defaultMap;
  const files = Object.fromEntries(await Promise.all(gameFiles().map(async f => [f, await get(f)])));
  const data = assembleGameData(files, { [map]: await get(`data/generated/maps/${map}.json`) }, mission ? { [missionId]: mission } : {}, await localFigures(get));
  const c = skirmishChoices(Object.fromEntries(q), data), unlocks = opt('unlock') === 'all' ? ['all'] : [], side = { resources: c.resources, tickets: c.tickets, unlocks };
  const state = saved?.state ?? (mission ? startMission(mission, data, Number(opt('seed') ?? 1)) : null) ?? createMatch({ map: { id: map }, mode: opt('mode') ?? 'capture', order: ['blue', 'red'], rng: Number(opt('seed') ?? 1), skirmish: true,
    roundCap: c.roundCap, fog: c.fog, bonus: c.bonus, teams: { blue: { faction: opt('blue') ?? 'american', ...side }, red: { faction: opt('red') ?? 'german', ...side } } }, data);
  return { data, store: createStore(state, data, { rngFrom: s => createRng({ state: s }), freeze: true }), opt, meta: saved?.meta ?? null };
}

/**
 * The map canvas: a renderer per camera (a turn or zoom makes a new projection and canvas size), input attached. The shown
 * camera eases toward the controller's one frame by frame (2026-11-28: turning and zooming glide, not jump), keeping the
 * ground point in the middle of the screen where it was.
 * getController: the controller (made after the board, because its onUiChange redraws the board); fx: the event player's
 * frame now (presentation/animation), or null. → { draw(), centreOn(hex), follow(hex), restore() }
 */
/** The bake worker's queue, when this browser runs module workers with OffscreenCanvas (performance-plan step 2); else null. */
function bakeWorker(win, art, wake) {
  if (typeof win.Worker !== 'function' || typeof win.OffscreenCanvas !== 'function') return null;
  let worker;
  try { worker = new win.Worker(new URL('../presentation/models/bake-worker.js', import.meta.url), { type: 'module' }); } catch { return null; }
  const queue = createBakeQueue({ post: job => worker.postMessage(job), wake });
  worker.onmessage = e => queue.receive(e.data);
  worker.onerror = () => { worker.terminate(); queue.lost(); };   // it could not start: the page bakes everything itself
  worker.postMessage({ init: { art } });
  return queue;
}

export function mountBoard(doc, canvas, store, data, getController, { fx = () => null } = {}) {
  const ctx = canvas.getContext('2d'), state = store.getState(), win = doc.defaultView, EASE = 0.3;
  let view = null, shown = null, frame = 0, saved = null;
  const again = () => { if (!frame) frame = win.requestAnimationFrame(() => { frame = 0; draw(); }); };   // one more frame, once
  const makeCanvas = (width, height) => Object.assign(doc.createElement('canvas'), { width, height }), bakes = bakeWorker(win, data.art, () => again()) ?? createBakeBudget(), models = createModels(data.art, makeCanvas, data.units, { bakes }), ground = createGround(data.art.terrain, makeCanvas), grow = data.art.infantry?.figure_scale ?? 1,
    props = createPropSprites(makeCanvas, { grow, grown: data.art.terrain.human_scale, bakes }), lines = createLineSprites(makeCanvas, { grow, bakes }), structures = createStructureSprites(makeCanvas, { grow, bakes });   // one sprite cache, one ground image, one prop, line and structure cache for every camera, one bake budget a frame
  const pan = ({ dx, dy }) => { if (getController().ui().mode?.kind !== 'turn') canvas.parentElement.scrollBy(-dx, -dy); };   // the turn stage: a drag aims, the map stays
  attach(canvas, (x, y) => view?.toHex(x, y) ?? null, intent => (intent.type === 'pan' ? pan(intent) : getController().onIntent(intent)));
  const scale = () => canvas.getBoundingClientRect().width / canvas.width || 1;   // canvas px → CSS px
  /** gliding: draw terrain straight onto the canvas, only the part on screen (a terrain cache costs more than it saves then). */
  function rebuild(cam, gliding) {
    const box = canvas.parentElement, k = scale();
    const mid = view?.toGround((box.scrollLeft + box.clientWidth / 2) / k, (box.scrollTop + box.clientHeight / 2) / k);
    const cull = () => { const s = scale(); return { x: box.scrollLeft / s, y: box.scrollTop / s, w: box.clientWidth / s, h: box.clientHeight / s }; };
    view = createRenderer(22 * cam.zoom, gliding ? { yaw: cam.yaw, cull, models, ground, props, lines, structures, bakes } : { yaw: cam.yaw, makeCanvas, models, ground, props, lines, structures, bakes });
    const { w, h } = view.fit(state.map.cols, state.map.rows);
    // a resized canvas makes its next frame slow: while gliding it only grows; it takes its exact size once settled
    if (!gliding || w > canvas.width || h > canvas.height) Object.assign(canvas, gliding ? { width: Math.max(w, canvas.width), height: Math.max(h, canvas.height) } : { width: w, height: h });
    if (mid) { const p = view.fromGround(mid), k2 = scale(); box.scrollTo(p.x * k2 - box.clientWidth / 2, p.y * k2 - box.clientHeight / 2); }
  }
  function draw() {
    const c = getController(), want = c.ui().camera;
    if (!shown) rebuild(shown = { ...want });
    else if (shown.yaw !== want.yaw || shown.zoom !== want.zoom) {
      const dYaw = ((want.yaw - shown.yaw + 540) % 360) - 180, dZoom = Math.log(want.zoom / shown.zoom);
      const done = Math.abs(dYaw) < 0.5 && Math.abs(dZoom) < 0.005;
      rebuild(shown = done ? { ...want } : { yaw: (shown.yaw + dYaw * EASE + 360) % 360, zoom: shown.zoom * Math.exp(dZoom * EASE) }, !done);
      if (!done) again();
    }
    view.draw(ctx, store.getState(), c.ui(), data, c.highlights(), fx());
    if (bakes.pending()) again();   // sprites still to bake here (with the worker, each sprite it sends back asks for a frame)
  }
  /** Bring a hex into view (smoothly) when it is outside the middle of the screen. → whether it scrolled. */
  function show(h) {
    const p = view.centre(h), box = canvas.parentElement, k = scale(), x = p.x * k - box.scrollLeft, y = p.y * k - box.scrollTop;
    if (x > box.clientWidth * 0.15 && x < box.clientWidth * 0.85 && y > box.clientHeight * 0.15 && y < box.clientHeight * 0.85) return false;
    box.scrollTo({ left: p.x * k - box.clientWidth / 2, top: p.y * k - box.clientHeight / 2, behavior: 'smooth' });
    return true;
  }
  return {
    draw, show,
    /** The unit card portrait of unit `id` (a canvas), or null. */
    portrait(id) { const s = store.getState(), u = s.units[id]; return u ? models.portrait(u, s.teams[u.team]?.faction) : null; },
    /** Scroll the board so the hex is in the middle of the screen (canvas pixels → CSS pixels). */
    centreOn(h) {
      const p = view.centre(h), box = canvas.parentElement, k = canvas.getBoundingClientRect().width / canvas.width;
      box.scrollTo(p.x * k - box.clientWidth / 2, p.y * k - box.clientHeight / 2);
    },
    /** Event playback: bring an off-screen hex into view (smoothly), remembering where the player was looking. */
    follow(h) {
      const box = canvas.parentElement, at = { left: box.scrollLeft, top: box.scrollTop };
      if (show(h)) saved ??= at;
    },
    /** After playback: back to where the player was looking, if the camera had to follow. */
    restore() { if (saved) canvas.parentElement.scrollTo({ ...saved, behavior: 'smooth' }); saved = null; },
  };
}
