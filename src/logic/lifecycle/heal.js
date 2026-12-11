// Healing out of combat (SPEC §7, legacy v140 / v158; 2026-12-11): at its side's turn start an own infantry squad or crew
// that is not engaged gains HP from each source within heal.range_hex (data/balance/economy.json): a standing HQ, and any
// unit with the healer tag (CoH3 medical trucks, ambulances, medical half-tracks). Capped per turn; dead men stay dead
// (reinforcing brings them back). The HP write is combat's (combat.setMembers); the turn start sequences it.
import { distance, fromKey } from '../hex/index.js';
import { mapOf, isCollapsed } from '../terrain/index.js';
import { maxHp, fullHp } from '../status/index.js';

const cfg = data => data.balance.economy.heal;
const standing = u => u.fsm.life === 'ACTIVE' && u.fsm.location !== 'LOADED';

/** HP the unit gains this turn start: the sum of the sources in range, at most the per-turn cap. 0 when it cannot heal. */
export function healAmount(state, data, unitId) {
  const u = state.units[unitId], c = cfg(data);
  if (!u || !['squad', 'team_weapon'].includes(u.kind) || !standing(u) || u.engaged) return 0;
  const near = hex => distance(hex, u.pos) <= c.range_hex;
  const hq = Object.entries(mapOf(state, data).structures)
    .filter(([id, st]) => st.kind === 'hq' && st.team === u.team && !isCollapsed(state, id) && st.hexes.some(k => near(fromKey(k)))).length;
  const medics = Object.values(state.units)
    .filter(h => h.team === u.team && h.id !== u.id && standing(h) && (data.units.sbps[h.sbps]?.tags || []).includes(c.healer_tag) && near(h.pos)).length;
  const cap = Math.round(Math.max(c.turn_cap.min, c.turn_cap.share_of_max_hp * fullHp(u, data)));
  return Math.min(cap, hq * c.hq + medics * c.healer);
}

/** The unit's members after healing `amount`: the weakest living man first, each up to full; the gun of a crew is not healed. */
export function healedMembers(state, data, unitId, amount) {
  const u = state.units[unitId], gun = data.units.sbps[u.sbps]?.team_weapon?.weapon_entity;
  const order = u.members.map((m, i) => i).filter(i => u.members[i].hp > 0 && u.members[i].ebps !== gun).sort((a, b) => u.members[a].hp - u.members[b].hp);
  const out = u.members.slice();
  let left = amount;
  for (const i of order) {
    const add = Math.min(left, maxHp(u, out[i], data) - out[i].hp);
    if (add > 0) { out[i] = { ...out[i], hp: out[i].hp + add }; left -= add; }
  }
  return out;
}
