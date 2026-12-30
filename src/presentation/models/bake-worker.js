// The bake worker (docs/performance-plan.md step 2): builds and rasterises sprites off the page's thread, with the same
// sprite makers the page would use, on OffscreenCanvas. The page (budget.js createBakeQueue) posts { init: { art } } once,
// then jobs ({ kind, key, … }); each answer is { kind, key, sprite } (its canvas an ImageBitmap, moved, not copied) or
// { kind, key, error }. The page keeps only a few jobs out, so they are answered in the order they come.
import { createModels } from './sprites.js';
import { createPropSprites } from './props.js';
import { createStructureSprites } from './structures.js';
import { createLineSprites } from './lines.js';

let jobs = null;
self.onmessage = ({ data: m }) => {
  if (m.init) {
    const make = (w, h) => new OffscreenCanvas(w, h), grow = m.init.art.infantry?.figure_scale ?? 1;
    jobs = { ...createModels(m.init.art, make, null, { budget: Infinity }).jobs, ...createPropSprites(make).jobs, ...createStructureSprites(make, { grow }).jobs, ...createLineSprites(make).jobs };
    return;
  }
  try {
    const out = jobs[m.kind](m), bitmap = out.canvas?.transferToImageBitmap();
    self.postMessage({ kind: m.kind, key: m.key, sprite: bitmap ? { ...out, canvas: bitmap } : out }, bitmap ? [bitmap] : []);
  } catch (e) {
    self.postMessage({ kind: m.kind, key: m.key, error: String(e?.stack ?? e) });
  }
};
