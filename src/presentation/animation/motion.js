// Weight classes for playback (v207 C1/C2, docs/map-presentation-plan.md §3): how long a unit takes per hex, how fast it
// turns and how long one whole move may take, by what moves. Playback timings like the animator's own, not balance.
// Heavy guns (no CoH3 move) never move on their own: a vehicle tows them and moves as its own class.
export const MOTION = {
  infantry: { ms: 200, dps: 540, cap: 1500 },
  crew_carried: { ms: 240, dps: 300, cap: 2000 },   // MG, mortar: the crew carries the weapon
  crew_pushed: { ms: 280, dps: 240, cap: 2200 },    // a light gun its crew pushes
  ultra_light: { ms: 130, dps: 270, cap: 1500 },
  light: { ms: 170, dps: 220, cap: 1700 },
  medium: { ms: 230, dps: 150, cap: 2200 },
  heavy: { ms: 300, dps: 100, cap: 2600 },
};

// a vehicle's class from its CoH3 move class (ebps move.pass)
const BY_PASS = {
  vehicle_ultra_light: 'ultra_light', vehicle_light: 'light', vehicle_medium: 'medium',
  trench_crossing_vehicle_light: 'medium', trench_crossing_vehicle_medium: 'medium', trench_crossing_vehicle_heavy: 'heavy',
};

/** The unit's MOTION class (a key of MOTION). */
export function motionClass(unit, data) {
  const tw = data.units.sbps[unit.sbps]?.team_weapon;
  if (tw?.carried_entity) return 'crew_carried';
  if (tw?.weapon_entity) return 'crew_pushed';
  return unit.members.map(m => BY_PASS[data.units.ebps[m.ebps]?.move?.pass]).find(Boolean) ?? 'infantry';
}
