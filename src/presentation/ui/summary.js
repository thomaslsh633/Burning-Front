// A unit in one glance (2026-11-28): its role, how well it fights infantry and armour, and the range it fights best at —
// instead of every weapon number. Display classification only (the rules stay in logic/combat): ratings from the expected
// damage per turn against infantry at the best band and from the best penetration; thresholds set on the whole roster
// (riflemen 157 strong, grenadiers 113 fair; Panzer IV 200 strong, Sherman 135 fair).
import { firingWeapons } from '../../logic/combat/index.js';
import { createUnit } from '../../logic/state/index.js';

const BANDS = ['near', 'mid', 'far'];
const INF = { strong: 150, fair: 70 }, AT = { strong: 150, fair: 60 };
const rate = (v, th) => (v >= th.strong ? 'strong' : v >= th.fair ? 'fair' : v > 0 ? 'weak' : 'none');

/** → { role, infantry, armour, band, range: { min, max } | null } for a squad blueprint (as it would be fielded). */
export function unitSummary(sbpsId, data) {
  const def = data.units.sbps[sbpsId], u = createUnit({ id: 'summary', team: null, sbps: sbpsId, pos: { c: 0, r: 0 } }, data);
  const ws = firingWeapons(u, data).filter(w => w.weapon.attack);
  if (!ws.length) return { role: def.role, infantry: 'none', armour: 'none', band: null, range: null };
  const acc = (w, b) => Math.min(1, w.weapon.attack.accuracy[b]);
  const inf = BANDS.map(b => ws.reduce((n, w) => n + w.weapon.attack.shots_per_turn[b] * w.weapon.attack.damage_per_shot[b] * acc(w, b) * (w.weapon.aoe ? 1.5 : 1), 0));
  const gun = ws.reduce((a, w) => (w.weapon.penetration.near > a.weapon.penetration.near ? w : a));
  const armour = rate(gun.weapon.penetration.near > 20 ? gun.weapon.penetration.near : 0, AT);   // small arms do not hurt armour
  const antiTank = def.role === 'anti_tank' || (armour === 'strong' && rate(Math.max(...inf), INF) !== 'strong');
  const score = BANDS.map((b, i) => (antiTank ? acc(gun, b) * gun.weapon.penetration[b] : inf[i]));
  const best = BANDS[score.indexOf(Math.max(...score))], max = Math.max(...ws.map(w => w.weapon.attack.range_hex.max));
  const edges = { near: [1, Math.ceil(max / 3)], mid: [Math.ceil(max / 3) + 1, Math.ceil((2 * max) / 3)], far: [Math.ceil((2 * max) / 3) + 1, max] }[best];
  return { role: def.role, infantry: rate(Math.max(...inf), INF), armour, band: best, range: { min: Math.min(edges[0], edges[1]), max: edges[1] } };
}

/** The summary as text lines. */
export function summaryLines(s, t) {
  return [t(`ui.role.${s.role}`), `${t('ui.sum.infantry')}: ${t(`ui.rating.${s.infantry}`)}`, `${t('ui.sum.armour')}: ${t(`ui.rating.${s.armour}`)}`,
    ...(s.band ? [`${t('ui.sum.best')}: ${t(`ui.band.${s.band}`)} (${s.range.min}–${s.range.max})`] : [])];
}
