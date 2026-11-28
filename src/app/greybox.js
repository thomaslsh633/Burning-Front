// Greybox boot (dev plan G-2): the map, the controller's buttons and the debug panel. Wiring only, no rules.
// URL options: see boot.js.
import { startMatch, mountBoard } from './boot.js';
import { createController } from '../presentation/controller/index.js';
import { debugText } from '../presentation/greybox/index.js';

export async function bootGreybox(doc, root = '.') {
  const { data, store } = await startMatch(doc, root);

  const board = mountBoard(doc, doc.getElementById('map'), store, data, () => controller);
  const redraw = () => {
    board.draw();
    const box = doc.getElementById('actions');
    box.replaceChildren(...controller.actions().map(a => Object.assign(doc.createElement('button'), {
      textContent: a.label, disabled: !!a.disabled, onclick: () => controller.onIntent({ type: 'tapButton', id: a.id }) })));
    doc.getElementById('debug').textContent = debugText(store.getState(), controller.ui(), data);
  };
  const controller = createController({ store, data, onUiChange: redraw });
  store.subscribe(redraw);
  for (const b of doc.querySelectorAll('[data-button]')) b.addEventListener('click', () => controller.onIntent({ type: 'tapButton', id: b.dataset.button }));
  controller.onIntent({ type: 'tapButton', id: 'end' });   // StartMatch
  redraw();
  return { store, controller, data, drawMap: board.draw };   // drawMap: one map frame (tools/greybox/fps.js)
}
