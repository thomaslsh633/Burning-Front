// Attack mode (the Attack tile, or a first tap on an enemy): red outlines on the enemies the unit can attack now. A tap on
// one previews the attack, a second tap on the same one fires; own units and buildings still select (tapMap, move.js);
// an empty hex goes back to moving. Indirect weapons also outline the unseen hexes they can fire at blind (SPEC §5 blind
// barrage): the first tap shows in orange where the shells may land, a second tap there fires (AttackHex).
import { tapMap } from './move.js';
import { same } from './shared.js';
import { blindTargets, blindWeapons } from '../../logic/combat/index.js';
import { key, disk, inside } from '../../logic/hex/index.js';
import { isSoundRanged } from '../../logic/vision/index.js';

let memo = { state: null, id: null, keys: [] };
const blindOf = (ctl, s, id) => {
  if (memo.state !== s || memo.id !== id) memo = { state: s, id, keys: blindTargets(s, ctl.data, id) };
  return memo.keys;
};

export const attack = {
  tap(ctl, s, hex) {
    const sel = s.units[ctl.ui.selected];
    if (sel && blindOf(ctl, s, sel.id).includes(key(hex))) {
      const cmd = { type: 'AttackHex', side: s.match.side, unit: sel.id, hex };
      if (ctl.ui.preview?.cmd?.type === 'AttackHex' && same(ctl.ui.preview.cmd.hex, hex)) return ctl.send(cmd);
      return ctl.set({ preview: { cmd }, message: null });
    }
    if (!tapMap(ctl, s, hex)) ctl.set({ mode: null, preview: null, message: null, pick: null });
  },
  tiles(ctl, s, sel, out) {
    out.target = [...ctl.targetsOf(s, sel.id), ...blindOf(ctl, s, sel.id)];
    const pv = ctl.ui.preview?.cmd;
    if (pv?.type === 'AttackHex') {
      const spread = Math.max(0, ...blindWeapons(sel, ctl.data).map(w => w.weapon.indirect?.spread_hex ?? 0)) 
        + (isSoundRanged(s, ctl.data, sel.team, pv.hex) ? 0 : ctl.data.balance.indirect.blind.extra_spread_hex);   // a sound-ranged hex: aimed spread
      out.aoe = disk(pv.hex, spread).filter(h => inside(h, s.map.cols, s.map.rows)).map(key);
    }
  },
};
