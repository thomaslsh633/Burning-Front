// Faction colours (2026-11-28): each faction has its own colour, changeable at any time (setFactionColour; the next redraw
// uses it). A side shows its faction's colour; when both sides play the same faction, or pick the same colour, they fall
// back to the side defaults so the two stay apart.
export const FACTION_COLOURS = { american: '#3F86D1', german: '#C8553D', afrika_korps: '#D9A23A', british: '#7FA04E', british_africa: '#5E9C8F' };
const SIDE_DEFAULT = { blue: '#3F86D1', red: '#C8553D' }, NEUTRAL = '#B8BEC4';

export function setFactionColour(faction, colour) { FACTION_COLOURS[faction] = colour; }

/** The colour a team is drawn in. */
export function teamColour(state, team) {
  const own = FACTION_COLOURS[state.teams?.[team]?.faction];
  if (!own) return SIDE_DEFAULT[team] ?? NEUTRAL;
  const clash = Object.keys(state.teams).some(t => t !== team && FACTION_COLOURS[state.teams[t].faction] === own);
  return clash ? SIDE_DEFAULT[team] ?? NEUTRAL : own;
}
