# src/presentation/animation/

**Layer 1 — Input / Presentation** — Plays the events returned by logic as animations, in order.

## Owns
- event queue and player
- ViewModel: displayed position, hull / turret angle, displayed HP per unit (separate from GameState)
- one animation per event type: Turned, Moved, Fired, ShotHit, Ricochet, Damaged, ModelKilled, Exploded …
- reduceMotion (skip to the end, same result)

## Public API (exported from `index.js`)
- `createAnimator({ data }?)` → `{ push(events, before), step(ms), frame(), busy(), skip(), speed(n?) }` — done (D3-4): Moved
  (hex by hex; with `data` at the mover's weight class, `motion.js` `MOTION` / `motionClass`: time per hex, turning first at
  its rate with `frame().pos` facing between directions, Turned played as a turn, a whole move within its cap; 2026-12-28), Fired (shot from shooter to target, burst on a hit), UnitDestroyed (fades); time comes in through `step`;
  Fired's `weapon` rides on `frame().shot` (a grenade is thrown); ModelKilled (D7-2h): the man stands (`frame().standing`, drawn in his side's uniform by `frame().owner`: the team his unit had when he was killed, as a gun whose crew the shot killed has none in the state, 2026-12-28) until it plays, then falls (`k` 0–1 over 300 ms, alongside the next events; `busy()` until every fall ends) and lies where he fell (`frame().fallen`, last 60);
  build / repair / clearing events (ConstructionStarted, StructureRebuilding / Rebuilt, WreckClearing / Cleared) play 600 ms as `frame().work` `{ unit (their `by`), k }`
- effects (T7) on their own clock beside the queue: `frame().impacts` (each shot that landed: shooter, target, `hex` where
  it lands, weapon, shots, hits, seed, `ms` since; one per weapon of a volley; the last 40 kept so their scorch stays) and
  `frame().trails` (each step from when it starts, `ms` since); `live()` is `busy()` or an effect younger than 1400 ms, so the
  page keeps drawing while dust settles without holding up input; `skip()` ends them (the shots still land)
- later: hit-stop, shake (art direction §5)

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- read rule internals or recompute results (the event already carries the outcome)
