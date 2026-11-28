// Greybox debug panel (dev plan G-3): the match, the selected unit's state axes, budget, weapons and the attack preview as
// plain text. The map itself is drawn by presentation/render. Reads state; never changes it.
import { firingWeapons } from '../../logic/combat/index.js';

/** Plain text for the debug panel: match, the selected unit and the preview (dev plan G-3). */
export function debugText(state, ui, data) {
  const L = [`turn ${state.match.turn} · ${state.match.side ?? 'not started'}${state.match.over ? ` · OVER: ${state.match.over.winner ?? 'draw'} (${state.match.over.reason})` : ''}`];
  for (const [t, v] of Object.entries(state.teams)) {
    L.push(`${t}: ${v.faction} · MP ${v.resources?.manpower ?? 0} mun ${v.resources?.munition ?? 0} fuel ${v.resources?.fuel ?? 0} · tickets ${v.tickets}`);
    if (v.doctrine) L.push(`  doctrine: ${v.doctrine}`);
    if (v.research?.length) L.push(`  researching: ${v.research.map(r => `${r.id} (${r.left} turns)`).join(', ')}`);
  }
  if (ui.message) L.push(`! ${ui.message}`);
  if (ui.building) L.push('', `building ${ui.building}`);
  if (ui.mode) L.push('', `mode ${ui.mode.kind}${ui.mode.sbps ? ` ${ui.mode.sbps}` : ''}${ui.mode.ability ? ` ${ui.mode.ability}` : ''}${ui.mode.at ? ` at ${ui.mode.at.c},${ui.mode.at.r}` : ''}`);
  const u = state.units[ui.selected];
  if (u) {
    L.push('', `${u.id} ${u.sbps} (${u.kind}) at ${u.pos.c},${u.pos.r} facing ${u.facing}${u.container ? ` · inside ${u.container}` : ''}`,
      `axes: ${Object.entries(u.fsm).map(([k, v]) => `${k} ${v}`).join(' · ')}`,
      `budget: move ${u.budget.move} action ${u.budget.action} counter ${u.budget.counter}${u.budget.fired ? ' fired' : ''}${u.budget.moved ? ' moved' : ''}`,
      `${u.fsm.life === 'CONSTRUCTING' ? `site: ${u.timers.build} turns of work left · ` : ''}suppression ${u.suppression} · ammo ${u.ammo} · reload ${u.timers.reload} · xp ${u.xp} rank ${u.rank}${u.engaged ? ' · engaged' : ''}${u.criticals.length ? ` · ${u.criticals.join(', ')}` : ''}`,
      `members: ${u.members.map(m => m.hp).join(' ')}${u.upgrades.length ? ` · upgrades: ${u.upgrades.join(', ')}` : ''}`);
    for (const w of firingWeapons(u, data)) {
      const a = w.weapon.attack;
      L.push(`  ${w.id}: range ${a.range_hex.min ?? 0}–${a.range_hex.max} · shots ${a.shots_per_turn.near}/${a.shots_per_turn.mid}/${a.shots_per_turn.far} · acc ${a.accuracy.near}/${a.accuracy.mid}/${a.accuracy.far} · dmg ${a.damage_per_shot.near} · pen ${w.weapon.penetration.near}/${w.weapon.penetration.far}${w.weapon.indirect ? ` · spread ${w.weapon.indirect.spread_hex ?? 0}` : ''}`);
    }
  }
  const p = ui.preview;
  if (p?.attack) {
    L.push('', `preview → ${p.cmd.target}: expected kills ${p.attack.expectedKills}, suppression ${p.attack.suppression}, HP loss ${p.attack.hpLoss.join(' ')}`);
    for (const w of p.attack.weapons) L.push(`  ${w.weapon}: ${w.band} band, cover ${w.cover}, ${w.shots} shots, expected damage ${w.expectedDamage}`);
  }
  if (p?.cmd?.type === 'Move') L.push('', `move → ${p.cmd.to.c},${p.cmd.to.r}: ${p.cost} move points (tap again)`);
  return L.join('\n');
}
