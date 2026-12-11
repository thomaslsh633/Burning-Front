// Faction colours (2026-11-28): each faction has its own colour, changeable at any time (setFactionColour; the next redraw
// uses it). A side shows its faction's colour; when both sides play the same faction, or pick the same colour, they fall
// back to the side defaults so the two stay apart.
export const FACTION_COLOURS = { american: '#3F86D1', german: '#C8553D', afrika_korps: '#D9A23A', british: '#7FA04E' };
const SIDE_DEFAULT = { blue: '#3F86D1', red: '#C8553D' }, NEUTRAL = '#B8BEC4';

export function setFactionColour(faction, colour) { FACTION_COLOURS[faction] = colour; }

/** Capture and territory colour (2026-12-11): only ever blue for the side that moves first and red for the other, whatever the factions' colours. */
export const sideColour = (state, team) => [SIDE_DEFAULT.blue, SIDE_DEFAULT.red][state.match.order.indexOf(team)] ?? NEUTRAL;

/** The colour a team is drawn in. */
export function teamColour(state, team) {
  const own = FACTION_COLOURS[state.teams?.[team]?.faction];
  if (!own) return SIDE_DEFAULT[team] ?? NEUTRAL;
  const clash = Object.keys(state.teams).some(t => t !== team && FACTION_COLOURS[state.teams[t].faction] === own);
  return clash ? SIDE_DEFAULT[team] ?? NEUTRAL : own;
}
