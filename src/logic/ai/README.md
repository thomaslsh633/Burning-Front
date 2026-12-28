# src/logic/ai/

**Layer 2 — Game Logic** — Computer player. Reads state, returns commands, like a human would through the controller.

## Owns
- target scoring and move choice
- difficulty profiles (from data/balance)
- self-play for balance tests

## Public API (exported from `index.js`)
- `aiTurn(getState, team, data)` — a generator: the team's turn one command at a time (production, each unit front line
  first, EndTurn); the caller applies each (store.dispatch) before asking for the next — done (D5-1)
- `unitCommand(state, team, data, unitId)` — one unit's best command now, or null: retreat, attack (expected HP loss ×
  value; its weapons or a weapon ability), set up a team weapon facing an enemy, move (progress, cover, threat, a shot from there), hold — done (D5-1);
  repair the worst own vehicle in reach or walk to it, mend own structures and bridges, clear found mines, rebuild fallen
  bridges, blow a bridge an enemy stands on, fortify own points while no enemy is seen, fire blind (counter-battery marks
  first, then unseen enemy points) (`ai.json` repair, bridge, fortify; 2026-12-11), capture a crewless gun close by, tow a heavy gun with an own vehicle (fetch, board, unload near the goal or an enemy) — done (2026-12-06)
- refits (in `aiTurn`, after production; 2026-12-28, `docs/ai-upgrades-plan.md`): quiet units buy the upgrade or conversion
  that adds the most combat power per resource (`data/generated/upgrade-power.json` from `tools/greybox/upgrades.js`;
  conversions from power.json), above `ai.json` refit.min_gain and ratio, keeping refit.reserve — done
- `goalsOf(state, data, team)`, `maxRange(unit, data)` — done
- weights: `data/balance/ai.json`; production buys by combat power per price from `data.power` (`data/generated/power.json`,
  written by `tools/greybox/report.js` from simulated duels); mission group orders (D5-2); difficulty profiles come next

## May import
- `logic/*` only (other systems through their `index.js`)

## Must not
- mutate state (it returns commands; the store applies them)
- see hidden information unless the profile allows it
