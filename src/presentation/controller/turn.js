// Turn stage (the Rotate tile): a tap or drag on the map points the unit straight at that hex, any angle (playtest
// 2026-12-11); its firing arc follows (controller highlights) and the tray offers only confirm and cancel. No other tiles
// show while the unit is being turned.
import { angle } from '../../logic/hex/index.js';
import { same } from './shared.js';

function aim(ctl, s, hex) {
  const sel = s.units[ctl.ui.selected];
  if (!sel || same(hex, sel.pos)) return undefined;
  const facing = (Math.round((angle(sel.pos, hex) / 60) * 1000) / 1000) % 6;
  return facing === ctl.ui.mode.facing ? undefined : ctl.set({ mode: { ...ctl.ui.mode, facing } });
}

export const turn = { tap: aim, drag: aim, tiles() {} };
