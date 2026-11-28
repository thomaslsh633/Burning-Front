// Shared boot for the browser pages (greybox.html, game.html): fetch the game data, start a 1v1 from URL options and make
// the store. Wiring only, no rules. URL options: ?map=…&blue=american&red=german&mode=capture&seed=1&unlock=all (testing:
// every research / doctrine unlock held)
import { gameFiles, assembleGameData } from '../services/data/index.js';
import { createRng } from '../services/rng/index.js';
import { createStore } from '../logic/store/index.js';
import { createMatch } from '../logic/state/index.js';
import { createRenderer } from '../presentation/render/index.js';
import { attach } from '../presentation/input/index.js';

export const fetchJson = root => p => fetch(`${root}/${p}`).then(r => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });

/** → { data, store, opt } */
export async function startMatch(doc, root = '.', defaultMap = 'greybox') {
  const q = new URLSearchParams(doc.location.search), opt = k => q.get(k), get = fetchJson(root);
  const map = opt('map') ?? defaultMap;
  const files = Object.fromEntries(await Promise.all(gameFiles().map(async f => [f, await get(f)])));
  const data = assembleGameData(files, { [map]: await get(`data/generated/maps/${map}.json`) });
  const resources = { manpower: 600, munition: 10, fuel: 20 }, unlocks = opt('unlock') === 'all' ? ['all'] : [];
  const state = createMatch({ map: { id: map }, mode: opt('mode') ?? 'capture', order: ['blue', 'red'], rng: Number(opt('seed') ?? 1),
    teams: { blue: { faction: opt('blue') ?? 'american', resources, unlocks }, red: { faction: opt('red') ?? 'german', resources, unlocks } } }, data);
  return { data, store: createStore(state, data, { rngFrom: s => createRng({ state: s }), freeze: true }), opt };
}

/**
 * The map canvas: a renderer per camera (a turn or zoom makes a new projection and canvas size), input attached.
 * getController: the controller (made after the board, because its onUiChange redraws the board). → { draw(), centreOn(hex) }
 */
export function mountBoard(doc, canvas, store, data, getController) {
  const ctx = canvas.getContext('2d'), state = store.getState();
  let view = null, camera = null;
  attach(canvas, (x, y) => view?.toHex(x, y) ?? null, intent => getController().onIntent(intent));
  return {
    draw() {
      const c = getController(), cam = c.ui().camera;
      if (cam !== camera) {
        camera = cam;
        view = createRenderer(22 * cam.zoom, { yaw: cam.yaw, bannerStyle: new URLSearchParams(doc.location.search).get('banner') ?? 'A', makeCanvas: (width, height) => Object.assign(doc.createElement('canvas'), { width, height }) });
        Object.assign(canvas, (({ w, h }) => ({ width: w, height: h }))(view.fit(state.map.cols, state.map.rows)));
      }
      view.draw(ctx, store.getState(), c.ui(), data, c.highlights());
      canvas.style.touchAction = c.ui().mode?.kind === 'turn' ? 'none' : 'pan-x pan-y';   // the turn stage: a drag turns, not scrolls
    },
    /** Scroll the board so the hex is in the middle of the screen (canvas pixels → CSS pixels). */
    centreOn(h) {
      const p = view.centre(h), box = canvas.parentElement, k = canvas.getBoundingClientRect().width / canvas.width;
      box.scrollTo(p.x * k - box.clientWidth / 2, p.y * k - box.clientHeight / 2);
    },
  };
}
