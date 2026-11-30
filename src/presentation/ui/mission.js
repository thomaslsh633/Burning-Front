// Mission panels (D4-4, docs/game-design.md §6): the briefing (menu) and the objectives panel (battle) as plain data.
// Hidden objectives stay hidden until a trigger shows them; primary ones first, secondary ones marked optional. Text from
// i18n; statuses from GameState.mission (logic/mission).
import { nameOf } from './card.js';

const MARK = { active: '☐', done: '✓', failed: '✗' };

/** The objectives the player can see. statuses: GameState.mission.objectives, or null before the mission. → [{ id, text, primary, status, mark }] */
export function objectiveLines(mission, statuses, t) {
  const status = o => statuses?.[o.id] ?? (o.hidden ? 'hidden' : 'active');
  return mission.objectives.filter(o => status(o) !== 'hidden').sort((a, b) => Number(!!b.primary) - Number(!!a.primary))
    .map(o => ({ id: o.id, primary: !!o.primary, status: status(o), mark: MARK[status(o)], text: o.primary ? t(o.text) : `${t(o.text)} ${t('ui.mission.optional')}` }));
}

/** The briefing: name, map, text, objectives, budget and turns. → { id, title, map, text, objectives, budget, turns, start } */
export function briefingModel(mission, t) {
  const budget = Object.entries(mission.sides[mission.player].budget ?? {}).filter(([, v]) => v).map(([r, v]) => `${t(`ui.res.${r}`)} ${v}`).join(' · ');
  return { id: mission.id, title: t(mission.name), map: nameOf(t, `map.${mission.map}.name`, mission.map), text: mission.briefing ? t(mission.briefing) : '',
    objectives: objectiveLines(mission, null, t), budget: budget || '—',
    turns: mission.turn_limit ? t('ui.mission.turns', { limit: mission.turn_limit, par: mission.par_turns ?? mission.turn_limit }) : '', start: t('ui.mission.start') };
}

/** The battle's objectives panel, or null outside a mission. → { head, lines } */
export function objectivesModel(state, data, t) {
  const m = state.mission && data.missions?.[state.mission.id];
  if (!m) return null;
  return { head: m.turn_limit ? t('ui.mission.turn_of', { n: state.match.turn, of: m.turn_limit }) : t('ui.mission.objectives'), lines: objectiveLines(m, state.mission.objectives, t) };
}
