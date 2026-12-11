// Attack mode (the Attack tile, or a first tap on an enemy): red outlines on the enemies the unit can attack now. A tap on
// one previews the attack, a second tap on the same one fires; own units and buildings still select (tapMap, move.js);
// an empty hex goes back to moving.
import { tapMap } from './move.js';

export const attack = {
  tap(ctl, s, hex) {
    if (!tapMap(ctl, s, hex)) ctl.set({ mode: null, preview: null, message: null, pick: null });
  },
  tiles(ctl, s, sel, out) { out.target = ctl.targetsOf(s, sel.id); },
};
