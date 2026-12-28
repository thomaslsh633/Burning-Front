// Battle log (docs/field-manual-plan.md §2): the events of this session as lines a side may read, grouped by turn. Fog
// of war as the turn curtain: own losses, gains and production, points taken and lost, enemy units only once destroyed;
// never enemy production, moves or attacks. Events arrive from the page with sbps / team added from the state
// (UnitDestroyed, RankGained, CrewWiped); text from i18n.
import { nameOf } from './card.js';

const name = (t, e) => nameOf(t, `unit.${e.sbps}.name`, e.sbps ?? '?');

const point = (t, e, kinds) => nameOf(t, `ui.point.${kinds?.[e.point]}`, t('ui.log.point'));

/** event type → (event, side, t, mission, kinds) → text, or null when the side may not read it. */
const LINES = {
  UnitDestroyed: (e, side, t) => (!e.team ? null : t(e.team === side ? 'ui.log.lost' : 'ui.log.destroyed', { unit: name(t, e) })),
  UnitProduced: (e, side, t) => (e.team === side ? t('ui.log.produced', { unit: name(t, e) }) : null),
  RankGained: (e, side, t) => (e.team === side ? t('ui.log.rank', { unit: name(t, e), n: e.rank }) : null),
  Recrewed: (e, side, t) => (e.team === side ? t('ui.log.recrewed', { unit: name(t, e) }) : null),
  CrewWiped: (e, side, t) => (e.team === side ? t('ui.log.crew_lost', { unit: name(t, e) }) : null),
  PointCaptured: (e, side, t, m, kinds) => (e.team === side ? t('ui.log.point_taken', { point: point(t, e, kinds) }) : e.from === side ? t('ui.log.point_lost', { point: point(t, e, kinds) }) : null),
  PointNeutralised: (e, side, t, m, kinds) => (e.team !== side && e.from === side ? t('ui.log.point_lost', { point: point(t, e, kinds) }) : null),
  MissionMessage: (e, side, t) => t(e.key),
  ObjectiveChanged: (e, side, t, mission) => { const o = mission?.objectives.find(x => x.id === e.objective); return o ? t(`ui.mission.objective_${e.status}`, { text: t(o.text) }) : null; },
  MatchEnded: (e, side, t) => `${e.winner ? t('ui.result.won', { side: t(`ui.side.${e.winner}`) }) : t('ui.result.draw')} — ${nameOf(t, `ui.result.reason.${e.reason}`, e.reason ?? '')}`,
};

/**
 * events: this session's events in order; side: the reader; start: { turn, side } when the session began (a continued
 * game's first events come before any TurnStarted); kinds: point id → kind (vp, fuel …) to name the point. → { groups: [{ head, lines: [text] }] newest first (turns with
 * nothing to read left out), text: the whole log as plain text, oldest first, for the clipboard }.
 */
export function logModel(events, side, t, { mission = null, start = null, kinds = null } = {}) {
  const head = (turn, s) => t('ui.log.turn', { n: turn, side: t(`ui.side.${s}`) });
  const groups = [{ head: start?.side ? head(start.turn, start.side) : '', lines: [] }];
  for (const e of events) {
    if (e.type === 'TurnStarted') { groups.push({ head: head(e.turn, e.side), lines: [] }); continue; }
    const line = LINES[e.type]?.(e, side, t, mission, kinds);
    if (line) groups.at(-1).lines.push(line);
  }
  const kept = groups.filter(g => g.lines.length);
  const text = [t('ui.log.title'), ...kept.flatMap(g => [...(g.head ? ['', g.head] : []), ...g.lines.map(l => `- ${l}`)])].join('\n');
  return { groups: kept.reverse(), text };
}
