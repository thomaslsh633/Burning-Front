# src/logic/status/

**Layer 2 — Game Logic** — Per-unit status over time.

## Owns
- morale FSM (NORMAL, SUPPRESSED, PINNED, RETREATING) and suppression points (`docs/unit-state.md` §5.4)
- engaged, retreat, pinned / suppressed decay
- repair mark, healing
- veterancy XP and ranks

## Public API (exported from `index.js`)
- `MORALE` machine, `applySuppression`, `decaySuppression`, `validateRetreat`, `startRetreat`, `arriveIfNear`, `ammoState` — done
- `setEngaged`, `engagedTurnEnd` (engaged: set by attacking, cleared at an own turn end without an attack, SPEC §4), `resetMorale` (recrew / capture) — done (D2-7)
- `xpFor`, `gainXp`, `vetClass` (the squad's class in `data/balance/veterancy.json`), `rankMods` (its rank effects), `unitValue` (veterancy), `maxHp` / `fullHp` (entity HP + rank HP) — done
- `markRepaired`, `clearMarks` (`unit.marks.repair` until the unit's side's next turn start; combat reads it) — done 2026-12-11; healing later

## May import
- `logic/*` only (other systems through their `index.js`)
