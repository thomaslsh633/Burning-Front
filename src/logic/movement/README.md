# src/logic/movement/

**Layer 2 — Game Logic** — Movement rules.

## Owns
- move cost per terrain and pass type
- path finding, reachable hexes
- facing, hull turn cost, reverse
- retreat movement multiplier

## Public API (exported from `index.js`)
- `moveClass`, `movePoints` (× veterancy move), `reachable`, `pathTo`, `turnCost`, `validateMove` / `applyMove(…, onStep)`, `validateTurn` / `applyTurn` — done
- `moveToward(…, onStep)` (retreat walk), `turretReturn` (unengaged turrets swing back at the own turn end) — done (D2-7)
- `stepCost` (reads the map through `logic/terrain`); vehicles crush crushable lines as they cross them — done
- `frontFacing(state, team, pos)`: a produced or deployed unit faces the enemy's rally point (else the map's middle) — done (D6)

## May import
- `logic/*` only (other systems through their `index.js`)

## Must not
- animate the move (emits Moved / Turned)
