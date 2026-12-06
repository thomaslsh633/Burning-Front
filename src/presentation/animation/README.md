# src/presentation/animation/

**Layer 1 — Input / Presentation** — Plays the events returned by logic as animations, in order.

## Owns
- event queue and player
- ViewModel: displayed position, hull / turret angle, displayed HP per unit (separate from GameState)
- one animation per event type: Turned, Moved, Fired, ShotHit, Ricochet, Damaged, ModelKilled, Exploded …
- reduceMotion (skip to the end, same result)

## Public API (exported from `index.js`)
- `createAnimator()` → `{ push(events, before), step(ms), frame(), busy(), skip(), speed(n?) }` — done (D3-4): Moved
  (hex by hex), Fired (shot from shooter to target, burst on a hit), UnitDestroyed (fades); time comes in through `step`;
  Fired's `weapon` rides on `frame().shot` (a grenade is thrown); ModelKilled (D7-2h): the man stands (`frame().standing`) until it plays, then falls (`k` 0–1 over 300 ms, alongside the next events; `busy()` until every fall ends) and lies where he fell (`frame().fallen`, last 60);
  build / repair / clearing events (ConstructionStarted, StructureRebuilding / Rebuilt, WreckClearing / Cleared) play 600 ms as `frame().work` `{ unit (their `by`), k }`
- later: hit-stop, shake, sounds, per-weapon effects (art direction §5)

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- read rule internals or recompute results (the event already carries the outcome)
