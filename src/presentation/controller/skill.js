// Skill mode (an ability tile that needs a target): red outlines on the castable range — hexes, or units for a unit-target
// ability. The first tap on one shows the area in orange (where the shells may land, or the smoke); a second tap there
// casts. A refused hex shows the reason (SPEC §8: no "tap again" text).
import { smokeHexes } from '../../logic/skills/index.js';
import { key, disk, inside } from '../../logic/hex/index.js';
import { occupant, same, allHexes } from './shared.js';

/** The UseSkill command a tap on the hex means. */
function command(ctl, s, hex) {
  const m = ctl.ui.mode, side = s.match.side;
  return ctl.data.units.ability[m.ability].target === 'unit' ? { type: 'UseSkill', side, unit: ctl.ui.selected, ability: m.ability, target: occupant(s, hex)?.id }
    : { type: 'UseSkill', side, unit: ctl.ui.selected, ability: m.ability, hex };
}

export const skill = {
  tap(ctl, s, hex) {
    const m = ctl.ui.mode, cmd = command(ctl, s, hex);
    if (same(m.at, hex)) return ctl.send(cmd);
    const error = ctl.why(s, cmd);
    return ctl.set({ mode: { ...m, at: error ? null : hex }, message: error ?? null });
  },
  tiles(ctl, s, sel, out) {
    const m = ctl.ui.mode, ab = ctl.data.units.ability[m.ability], side = s.match.side;
    out.target = ab.target === 'unit' ? Object.values(s.units).filter(u => ctl.ok(s, { type: 'UseSkill', side, unit: sel.id, ability: m.ability, target: u.id })).map(u => key(u.pos))
      : allHexes(s).filter(h => ctl.ok(s, command(ctl, s, h))).map(key);
    if (m.at) out.aoe = (ab.category === 'smoke' ? smokeHexes(s, { unit: sel.id, ability: m.ability, hex: m.at }, ctl.data)
      : disk(m.at, ab.spread_hex ?? 0).filter(h => inside(h, s.map.cols, s.map.rows))).map(key);
  },
};
