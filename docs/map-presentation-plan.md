# Map presentation: plan (2026-12-28)

**Done 2026-12-28.** Built as planned, with these changes: no house in the move preview (going into a building is one tap,
with no preview); a turret aligned with the hull turns with it while the hull turns; the Faymonville check used its low
walls and fences (no stone walls there).

Roadmap item 6 (`docs/roadmap.md`; `docs/feature-gap.md` L12; the "Presentation not built" line of `docs/handover.md`).
Four things, none of them a rule change: the logic already answers every question asked here (`coverAgainst`,
`coverEntry`, `edgeAt`, `maxRange`), so the work is in `presentation/controller`, `presentation/render` and
`presentation/animation`. No data, text or balance files change.

## 1. Cover edges while ordering (cover tint + three-tone strokes)

Today the walls, hedges and sandbag rows stand as 3D meshes (T5). They are easy to see, but which ones give heavy cover,
which give light cover and which give none (fence, wire) is not shown anywhere.

- While a unit that takes cover is selected (infantry and crews; vehicles take no terrain cover, SPEC §4), every
  cover-giving edge of the hexes it can move to, and of its own hex, is drawn on the ground under the meshes.
  - Each is a **three-tone band**: a dark outline, a core in the cover colour (green heavy, yellow light, the banner's
    colours), and a thin pale highlight along the middle. This is the "three-tone stroke" of `docs/map-design.md` §2.
  - The band is wider than the wall, so it shows on both sides of the mesh.
- Fence and wire give no cover, so they are not tinted. A destroyed line counts as what is left of it (`edgeAt` already
  gives the current kind).
- The bands show only while ordering, like the hex grid (S5). They disappear when nothing is selected.
- Not done: the drop shadow on the "protected side". An edge covers whoever stands on either side of it against shots
  that cross it, so it has no single protected side until a shooter is known. The move preview (2) shows that.
- Greybox (no line meshes): its flat edge strokes stay as they are (a development view).

## 2. Shields in the move preview

Today the move preview shows one glyph at the destination (◐ ● ⌂ ✖): the cover it gives against the nearest seen enemy.

- The destination gets a **shield on each edge that gives cover**, sitting just inside the edge's midpoint. The shields
  use the banner's cover icons and colours (green heavy, yellow light), so the preview reads like the unit banner the
  tutorial already explains.
- A shield is **lit** when a seen enemy that can reach the destination would shoot through that edge (`coverEntry`, the
  edge the logic would use). Enemies count if the destination is within their longest weapon's range (`maxRange`). If no
  seen enemy is in range, the nearest seen enemy counts, as today. Shields facing no one are drawn faint: cover is there,
  but nobody is shooting from that side.
- The destination's own ground cover is shown at its centre with the banner's icons:
  - a shield for hex-wide cover (a crater, trench or wood);
  - the red broken shield for water (worse than open ground);
  - the house for a building.
- What the unit would actually get against a lit enemy is the better of the centre and the lit edge. This is exactly
  `coverAgainst`, so the preview and the shot always agree.
- Vehicles get no shields (as today: they take no cover).
- Shields keep one size on screen at every zoom, like the banner.

## 3. Movement by weight class (L12, v207)

Today every unit walks or drives one hex in 170 ms and turns at once (a Turned event, or a step that changes the facing,
snaps to the new direction).

- Each mover gets a weight class, with v207's numbers for time per hex, turning speed and a cap on the whole move:

| Class | Who (derived from the data, no unit ids) | ms per hex | turn °/s | whole move at most |
| --- | --- | --- | --- | --- |
| infantry | squads without a team weapon | 200 | 540 | 1.5 s |
| crew, carried | a team weapon carried by its crew (MG, mortar: `team_weapon.carried_entity`) | 240 | 300 | 2.0 s |
| crew, pushed | a towed gun its crew can push (`weapon_entity` with a CoH3 move: 57 mm, 2-pdr, Pak 38, leIG) | 280 | 240 | 2.2 s |
| ultra light | CoH3 move class `vehicle_ultra_light`: jeep, motorcycle, Kettenkrad, Dingo, Weasel | 130 | 270 | 1.5 s |
| light | `vehicle_light`: trucks, half-tracks, armoured cars, Stuart, Chaffee, L6/40 | 170 | 220 | 1.7 s |
| medium | `vehicle_medium`, `trench_crossing_vehicle_light` / `_medium`: Sherman, Pz III/IV, StuG, Crusader, SP guns | 230 | 150 | 2.2 s |
| heavy | `trench_crossing_vehicle_heavy`: Tiger, Panther, Churchill, Pershing, Elefant | 300 | 100 | 2.6 s |

- Heavy guns (88, 105, 17-pdr, 3-inch) never move on their own: only a vehicle tows them, and it moves as its own class.
  v207's large-crew row is therefore not needed.
- **Turning is animated.** A step that changes the facing first turns at the class's rate, then moves. A Turned event
  plays the turn at that rate. Reversing keeps the hull's facing, so it does not turn. Turrets still snap (left out).
- **The cap:** a long move is sped up so the whole order plays within its class's cap. A long order never drags, and a
  short one keeps the class's feel.
- The playback speed setting and skip work as today, on top of this.
- The table sits in `presentation/animation/motion.js`, beside the animator's other timings (which are in code too).
  These are playback timings, not balance, so they don't go in `data/balance`.

## Where the code goes

| Part | File | What |
| --- | --- | --- |
| 1, 2 | `presentation/controller/controller.js` | `highlights()` gains `coverEdges` [{ hex, d, kind }] and the move preview's `cover` becomes { hex, centre, edges: [{ d, kind, lit }] }. It is worked out once per state, selection and preview, not every frame (`highlights()` runs on every draw). |
| 1, 2 | `presentation/render/render.js` | draws the bands on the ground pass and the shields over the destination |
| 2 | `presentation/render/banner.js` | exports its cover icon drawing, so the banner and the preview use the same one |
| 3 | `presentation/animation/motion.js` (new) | `motionClass(unit, data)` and the table |
| 3 | `presentation/animation/animator.js` | each queued Moved / Turned gets its duration from the class (capped per move); `frame()` gives a turning unit's facing between its old and new direction |
| 3 | `app/game.js` | passes `data` to `createAnimator` (without it every move plays as today, so other callers keep working) |

## Tests

- **Controller:**
  - a selected infantry squad next to a stone wall and a hedge gets a heavy band and a light band;
  - a fence gives no band;
  - a vehicle gets none;
  - the move preview's lit edge is the one `coverEntry` names for a seen enemy;
  - its centre plus the lit edge matches `coverAgainst`.
- **Motion:**
  - every squad in the data that can move gets a class;
  - samples: riflemen → infantry, an MG team → carried, a 57 mm → pushed, a jeep → ultra light, a Sherman → medium,
    a Tiger → heavy.
- **Animator:**
  - a heavy tank's step lasts longer than a jeep's;
  - a 60° turn plays at the class's rate, with the facing in between at mid-turn;
  - a long move plays within its cap;
  - without `data`, a step lasts 170 ms as before.
- **Render:** draws a frame with bands and shields without error (the render test's fake canvas).

## Checks and sheet

- `npm test`, `npm run check`.
- In the browser, on Faymonville (hedges, low walls, balustrades and fences; test32 and skirmish have no map lines):
  - an infantry squad selected beside walls, hedges and fences (bands, none on the fences);
  - a move preview with seen enemies (lit and faint shields);
  - a vehicle selected (no bands, no shields);
  - a jeep, a Sherman and a Tiger moving (timings logged from the animator).
- The sheet puts before and after side by side.

## Docs in the same change

- SPEC §8 "Map UI" (the move preview line) and §6 (the weight-class line names the classes and the source);
- `docs/ui-ux-plan.md` (cover preview row);
- the `docs/map-design.md` §2 note;
- `docs/handover.md` ("Presentation not built" line);
- `docs/feature-gap.md` L12 done, `docs/roadmap.md` item 6 done;
- the READMEs of controller, render and animation;
- `CHANGELOG.md`.

## Not in this item

- Turret turning animation.
- A grey band for fence and wire (they slow or block moves but give no cover).
- Separate half and full shield shapes (XCOM). The banner's colours already tell light from heavy.
- The drop shadow (see 1).
