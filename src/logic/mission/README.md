# src/logic/mission/

**Layer 2 — Game Logic** — Missions (D4, docs/game-design.md §6): objectives, failure conditions, triggers, stars.

## Owns
- `GameState.mission` `{ id, objectives: { id: hidden | active | done | failed }, fired: [trigger id] }`
- checking and compiling mission data (areas → hex lists, references) — `tools/build-data.js` uses it
- the mission phase of each turn start: objectives (destroy, capture, escort, reach, hold — contested: lost only when the enemy is in the area and the player is not —, survive, eliminate, protect, unseen — failed when the enemy side sees a player unit (`vision.canSee`); protect and unseen only fail, and kept to a win count as done: `keptObjectives`),
  triggers (when: turn, objective done, unit destroyed, team in area, point owner; do: spawn, message, objective, resources),
  the outcome (through `victory.endMatch`)

## Public API (exported from `index.js`)
- `compileMission(def, map, squads)` → `{ mission, errors }`
- `startMission(mission, data, rng)` → a new GameState (mode `mission`, player first)
- `missionTick(state, data)` → `{ state, events }` (phase `mission`, `commands/phases`)
- `missionStars(state, mission)` → 0–3

## May import
- `logic/*` only (other systems through their `index.js`)

## Must not
- decide unit behaviour (AI group orders come with D5 `logic/ai`)
- name a unit id: ids come from the mission data
