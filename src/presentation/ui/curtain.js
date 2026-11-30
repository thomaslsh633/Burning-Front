// Turn curtain (D3-4, docs/ui-ux-plan.md §3, hot-seat): between two players' turns a full-screen plate hides the map —
// "Blue — your turn", the turn number, and what happened since this side's last turn: own units lost, enemy units
// destroyed, points taken and lost. A tap lifts it. Built from the events the page collected since the side's TurnEnded
// (UnitDestroyed carries the squad id the page added from the state before); text from i18n.
import { nameOf } from './card.js';

/** → { title, turn, lines: [text], tap } */
export function curtainModel(state, side, events, t) {
  const names = list => list.map(e => nameOf(t, `unit.${e.sbps}.name`, e.sbps ?? '?')).join(', ');
  const dead = events.filter(e => e.type === 'UnitDestroyed' && e.team);
  const lost = dead.filter(e => e.team === side), killed = dead.filter(e => e.team !== side);
  const won = events.filter(e => e.type === 'PointCaptured' && e.team === side).length;
  const gone = events.filter(e => ['PointCaptured', 'PointNeutralised'].includes(e.type) && e.team !== side && e.from === side).length;
  const lines = [
    ...(lost.length ? [t('ui.curtain.lost', { list: names(lost) })] : []),
    ...(killed.length ? [t('ui.curtain.killed', { list: names(killed) })] : []),
    ...(won ? [t('ui.curtain.points_won', { n: won })] : []),
    ...(gone ? [t('ui.curtain.points_lost', { n: gone })] : []),
  ];
  return { side, title: t('ui.curtain.title', { side: t(`ui.side.${side}`) }), turn: t('ui.turn', { n: state.match.turn }),
    lines: lines.length ? lines : [t('ui.curtain.quiet')], tap: t('ui.curtain.tap') };
}
