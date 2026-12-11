// Move mode (no ui.mode): a unit, a building or nothing selected. tapMap holds the taps move and attack mode share: a
// production building selects it; the selected unit taps its transport or a building to go in, or an adjacent own unit
// marked with an icon to board / resupply it; an own unit is selected; inside, a tap on a blue tile gets out there; an
// enemy previews the attack (attack mode), a second tap on it fires. Only here an empty hex previews the move (path and
// cost), a second tap moves, and a hex the unit cannot reach deselects.
// Tiles: green move tiles (none when it cannot move now: set up, pinned, spent), red outlines on the enemies it can attack
// (playtest 2026-12-11), blue exit tiles while inside, board / supply icons on adjacent own units.
import { producers } from '../../logic/economy/index.js';
import { mapOf } from '../../logic/terrain/index.js';
import { previewAttack } from '../../logic/combat/index.js';
import { key, distance } from '../../logic/hex/index.js';
import { occupant, same, allHexes } from './shared.js';

/** What a selected transport / supply vehicle does to an adjacent own unit: resupply it, else board it. → { icon, cmd } | null */
function iconFor(ctl, s, sel, other) {
  const side = s.match.side, supply = { type: 'Resupply', side, unit: sel.id, target: other.id }, board = { type: 'Board', side, unit: other.id, vehicle: sel.id };
  if (ctl.ok(s, supply)) return { icon: 'supply', cmd: supply };
  return ctl.ok(s, board) ? { icon: 'board', cmd: board } : null;
}

/** The taps move and attack mode share. → true when the tap was used. */
export function tapMap(ctl, s, hex) {
  const ui = ctl.ui, side = s.match.side, here = occupant(s, hex), sel = s.units[ui.selected];
  const building = producers(s, ctl.data).find(b => b.team === side && b.hexes.includes(key(hex)));
  if (building) { ctl.set({ selected: null, building: building.id, mode: null, preview: null, message: null, pick: null, trayCat: null }); return true; }
  if (sel && !sel.container) {   // the selected unit taps its transport or a building: in it goes
    const st = Object.entries(mapOf(s, ctl.data).structures).find(([, x]) => x.hexes.includes(key(hex)))?.[0];
    const into = here && here.id !== sel.id && here.team === side ? { type: 'Board', side, unit: sel.id, vehicle: here.id } : st ? { type: 'Garrison', side, unit: sel.id, building: st } : null;
    if (into && ctl.ok(s, into)) { ctl.send(into); return true; }
    const icon = here && here.id !== sel.id && here.team === side && iconFor(ctl, s, sel, here);
    if (icon) { ctl.send(icon.cmd); return true; }
  }
  if (here && here.team === side) { ctl.set({ selected: here.id, building: null, mode: null, preview: null, message: null, pick: null, trayCat: null }); return true; }
  if (!sel) { ctl.set({ preview: null, mode: null }); return true; }
  if (sel.container && !here) { ctl.send({ type: 'Exit', side, unit: sel.id, hex }); return true; }   // inside: a tap on a blue tile gets out there
  if (!here) return false;
  const cmd = { type: 'Attack', side, unit: sel.id, target: here.id };
  if (ui.preview?.cmd?.type === 'Attack' && ui.preview.cmd.target === here.id) { ctl.send(cmd); return true; }
  const error = ctl.why(s, cmd);
  ctl.set({ mode: { kind: 'attack' }, preview: error ? null : { cmd, attack: previewAttack(s, ctl.data, sel.id, here.id) }, message: error ?? null });
  return true;
}

export const move = {
  tap(ctl, s, hex) {
    if (tapMap(ctl, s, hex)) return;
    const sel = s.units[ctl.ui.selected], cmd = { type: 'Move', side: s.match.side, unit: sel.id, to: hex };
    if (ctl.ui.preview?.cmd?.type === 'Move' && same(ctl.ui.preview.cmd.to, hex)) return ctl.send(cmd);
    return ctl.why(s, cmd) ? ctl.cancel() : ctl.set({ preview: { cmd, cost: ctl.reachOf(s, sel.id).reach.get(key(hex))?.cost }, message: null });   // a hex it cannot reach: deselect
  },
  tiles(ctl, s, sel, out) {
    if (!sel) return;
    const side = s.match.side;
    if (sel.team === side) out.target = ctl.targetsOf(s, sel.id);
    if (sel.container) out.blue = allHexes(s).filter(h => ctl.ok(s, { type: 'Exit', side, unit: sel.id, hex: h })).map(key);
    else {
      const r = ctl.reachOf(s, sel.id);
      out.move = r.canMove ? [...r.reach].filter(([k, v]) => v.stop && k !== key(sel.pos)).map(([k]) => k) : [];
      for (const u of Object.values(s.units)) {
        const i = u.id !== sel.id && u.team === side && distance(u.pos, sel.pos) <= 1 && u.fsm.location === 'ON_MAP' && iconFor(ctl, s, sel, u);
        if (i) out.icons.push({ unit: u.id, icon: i.icon });
      }
    }
    if (out.icons.length) out.blue = out.icons.map(i => key(s.units[i.unit].pos));
  },
};
