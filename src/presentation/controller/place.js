// Place modes: blue tiles where something can go, and a tap there does it (a refused hex shows the reason).
//   place  the chosen unit produced beside the selected building, deployed into the mission zone, or the structure the
//          selected engineer builds, the fortification it places, or the found mine it clears (paradrop squads: the blue tiles cover the map)
//   exit   where the chosen passenger can get out of the selected transport
import { key } from '../../logic/hex/index.js';
import { allHexes } from './shared.js';

const placing = command => ({
  tap: (ctl, s, hex) => ctl.send(command(ctl, s, hex)),
  tiles(ctl, s, sel, out) { out.blue = allHexes(s).filter(h => ctl.ok(s, command(ctl, s, h))).map(key); },
});

export const place = placing((ctl, s, hex) => {
  const m = ctl.ui.mode, side = s.match.side;
  if (m.deploy) return { type: 'Deploy', side, sbps: m.sbps, hex };   // mission deployment (side null)
  if (m.sweep) return { type: 'Sweep', side, unit: ctl.ui.selected, hex };   // clear a found enemy mine
  if (m.fortify) return { type: 'Fortify', side, unit: ctl.ui.selected, kind: m.fortify, hex };   // sandbags, wire, tank traps, mines
  return ctl.ui.building ? { type: 'Produce', side, building: ctl.ui.building, sbps: m.sbps, hex } : { type: 'Build', side, unit: ctl.ui.selected, sbps: m.sbps, hex };
});

export const exit = placing((ctl, s, hex) => ({ type: 'Exit', side: s.match.side, unit: ctl.ui.mode.unit, hex }));
