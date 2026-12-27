# Craters from heavy shells: plan (2026-12-27)

**Done 2026-12-27:** as planned, with two choices made while building it. Craters go only on plains, field, hardpan and
wadi: on soft sand, snow and mud a crater's move cost (infantry 1) would make the hex cheaper to cross. Airbursts dig
none: CoH3 gives them a mid-air detonation height, and the importer now marks those weapons `airburst` (14 base records).
The rule is in `damageHex` (`logic/terrain`); the ground image shades new craters in (`shadeCraters`).

SPEC §10 says "heavy shells leave craters (light cover)", but no code makes them. The `crater` hex object already
exists (light cover; infantry move cost 1, vehicles 2; does not block sight), and maps can place it. This plan makes
heavy shells dig craters during play.

**Rules** (recommended defaults, for you to confirm):

| Question | Proposal |
| --- | --- |
| Which shells | Indirect fire of the `heavy`, `spg` and `rocket` classes: 25-pdr, 105 mm and up, BL 5.5-inch, Obice, the self-propelled guns, rockets. Mortars, light guns and assault guns make none. Set as `craters: true` on those classes in `data/balance/indirect.json` |
| Where | The hex each shell lands on (after the spread), whether or not it hits a unit |
| Which hexes | Open ground with no hex object: never on roads (vehicle routes stay open, as in v214's map rule), water, buildings or bridges. A bush, forest, trench, tank trap, rubble or a crater already there stays as it is |
| How many | Every such shell makes one; no roll |
| How long | For the rest of the match |

**Steps**
1. `data/balance/indirect.json`: `craters: true` on `heavy`, `spg` and `rocket` (schema updated).
2. `logic/terrain`: a function that puts a crater on a hex if the hex allows it (it writes `map.changes.hexes`). The
   attack code calls it for each landed shell of a cratering class, normal fire and barrages alike, delayed ones too.
3. Presentation: craters made in play are drawn like the map's own (`terrain/decals.js` reads the match changes).

**Check**
- Logic tests: a 25-pdr barrage leaves a crater on open ground but not on a road, a forest or water; an 81 mm mortar
  leaves none; the cover and move cost are a crater's.
- A decals test for a crater made in play.
- `npm run check` and `npm test`.
- The sheet: a stretch of desert before and after a 25-pdr and a BL 5.5 barrage, rendered.

**Docs:** SPEC §10 (the rule written out), the CHANGELOG, and `docs/handover.md` §5 (the open item is removed).

**Left out:** craters from bombs and off-map strikes (not built), and craters that fade.
