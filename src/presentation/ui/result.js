// Result and after-action report (D3-5, docs/ui-ux-plan.md §3): when the match ends, the winner and why, then per side:
// units produced, lost and destroyed, points held at the end, the most experienced unit still standing (MVP), and the
// turns played; after a mission, its stars and objectives. Built from the final state and the events the page logged
// during the match; text from i18n.
import { nameOf } from './card.js';
import { objectiveLines } from './mission.js';
import { missionStars, keptObjectives } from '../../logic/mission/index.js';

/** mission: the mission's data after a mission, else null. → { title, reason, turns, sides: [{ side, label, produced, lost, destroyed, points, mvp }], stars?, objectives?, back } */
export function resultModel(state, log, t, mission = null) {
  const over = state.match.over ?? {}, count = (type, f) => log.filter(e => e.type === type && f(e)).length;
  const sides = state.match.order.map(side => {
    const best = Object.values(state.units).filter(u => u.team === side).sort((a, b) => b.xp - a.xp)[0];
    return { side, label: t(`ui.side.${side}`),
      produced: count('UnitProduced', e => e.team === side), lost: count('UnitDestroyed', e => e.team === side),
      destroyed: count('UnitDestroyed', e => e.team && e.team !== side), points: state.points.filter(p => p.owner === side).length,
      mvp: best && best.xp > 0 ? `${nameOf(t, `unit.${best.sbps}.name`, best.sbps)} (${t('ui.card.rank', { n: best.rank })})` : '—' };
  });
  return { winner: over.winner ?? null, title: over.winner ? t('ui.result.won', { side: t(`ui.side.${over.winner}`) }) : t('ui.result.draw'),
    reason: nameOf(t, `ui.result.reason.${over.reason}`, over.reason ?? ''), turns: t('ui.result.turns', { n: state.match.turn }), sides, back: t('ui.menu.back_to_menu'),
    ...(mission ? { stars: missionStars(state, mission), objectives: objectiveLines(mission, keptObjectives(state, mission), t) } : {}) };
}

