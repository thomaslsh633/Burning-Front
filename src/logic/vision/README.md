# src/logic/vision/

**Layer 2 — Game Logic** — Sight and line of sight.

## Owns
- visibility FSM (REVEALED, CONCEALED) and derived cover `coverAgainst(state, unit, attacker)` (`docs/unit-state.md` §5.2, §5.6)
- visible hexes per team
- line of sight through cover and buildings
- concealment, camouflage, detection
- garrison sight

## Public API (exported from `index.js`)
- `sightLine`, `sightRange` (+ veterancy sight), `hasLineOfSight`, `visibleHexes`, `detectionRange`, `canSee`, `unitSees` (one viewer, for overwatch; a viewer's veterancy detection widens the concealment range) — done
- Fog of war off (`match.fog: false`, skirmish setup): `visibleHexes` is every hex; concealment (`canSee`) and direct fire's own line of sight are unchanged — 2026-12-27
- `coverAgainst(state, data, target, fromHex)`, `receivesCover` — done (a hex's own cover, `hexCover`, is a terrain lookup)
- `VISIBILITY` machine, `revealOnFire`, `revealOnMove`, `visibilityTurnEnd` — done; smoke follows with skills

## May import
- `logic/*` only (other systems through their `index.js`)
- counter-battery marks (`sound.js`: `firedIndirect`, `soundRange`, `isSoundRanged`, `soundHexes`; SPEC §10) — done 2026-12-11
