# Dev log

Newest first. One entry per finished task: done / next / blocked.

## 2026-12-12 (D7-3 Phase 2 built; sweep pose, held tools)
- **Done:** 16 Phase 2 models in `blueprint-vehicles.js` (sources per model in `docs/vehicle-references.md`): the user's
  `3d_blender_ref` renders measured where they exist, published drawings where not. Mine clearing plays the `sweep` pose
  with a detector; binoculars drawn. Renderer clamps after the occlusion (fixes a pale-green cast on lit sand faces).
  Vehicle test floor 1500 triangles (the R75 is the smallest mesh).
- **Next:** the user approves the Phase 2 sheet; Phase 3 doctrine units (Churchill III / AVRE, L6/40, P40, M14/41,
  Sturmtiger, Archer from renders; Semovente, Centaur, Goliath, LRDG truck, Dodge by blueprint).
- **Blocked:** Crusader II / III / AA (the user's local work); a Pheasant carriage (optional).

## 2026-12-12 (D7-3 Phase 2: references)
- **Done:** `docs/vehicle-references.md`: the 13 Phase 2 vehicles with squads, template, sizes to confirm and references
  to find, a tick per row for the user's review. User decisions: Humber Mk III, Dingo Mk II, CMP 15cwt Cab 13 (as
  CoH3 shows), the 17-pdr team = Pheasant gun towed by the CMP; the user has model-kit plans (to `../bf-scratch/`).
- **Next:** the user supplies kit plans; list each for review, then the Phase 2 templates and models.

## 2026-12-12 (D7-3 Phase 1 done: British vehicles)
- **Done:** v214's M5A1 Stuart and M3 Lee builders in `vehicles.js` (all 34 equal v214's builders to 1.9e-10 m), stand-ins
  for `stuart_africa_uk` (desert M3 Stuart) and `grant_africa_uk` (Grant turret). Sheet approved by the user. Phase 1 done.
- **Next:** Phase 2 (base units with no builder): list the blueprints and photos for the user to review first.

## 2026-12-12 (D7-3 Phase 1: Afrikakorps vehicles)
- **Done:** v214's Panzer III L and Sd.Kfz. 231 builders in `vehicles.js` (all 32 equal v214's builders to 1.9e-10 m),
  2 models, 4 squads (`stands_in`: Flammpanzer III, command 8-Rad). Sheet approved by the user.
- **Next:** Phase 1 for the British (Stuart, Grant); the other Afrikakorps vehicles have no v214 builder (Phase 2 / 3,
  references reviewed by the user first).

## 2026-12-12 (D7-3 Phase 1: Wehrmacht vehicles)
- **Done:** 18 more v214 builders in `vehicles.js` (vehicles.js regenerated from v214 for both batches; all 30 equal
  v214's builders to 1.9e-10 m, up to where v214 added riders and markings; Wanze and Kettenkrad riders dropped), 18
  models in `data/art/models.json`, 28 squads (Wehrmacht and the Afrikakorps squads on the same vehicles), `stands_in`:
  StuG D, DAK Marder, Nashorn, 251/16, Walking Stuka, fuel truck. Test: centring on the whole vehicle with its gun, the
  pivot inside the turret. Sheet approved by the user. User (2026-12-12): they review the blueprints and photos used for
  accuracy personally.
- **Next:** Phase 1 for Afrikakorps (Pz III, 8-Rad) and British (Stuart, Grant); Sturmtiger in Phase 3; the Pz IV and
  Sherman template models could take v214's builders (ask first: changes approved models).

## 2026-12-12 (D7-3 Phase 1: US vehicles)
- **Done:** 12 v214 vehicle builders ported unchanged (`src/presentation/models/vehicles.js`; each mesh equals v214's own
  builder to 1.5e-10 m, up to where v214 added riders and US stars), template `vehicle` in `mesh.js` (`x0` centre, turret
  split by `Mesh.grp` → `Mesh.G` around `pivot`), `prismXY` / `rectZ` / `belt` ported into `bake.js` `Mesh`; 12 models in
  `data/art/models.json` (schema `Vehicle`, `stands_in` per squad: assault carrier, Dodge ambulance, Priest Kangaroo,
  M7B1); test in `tests/presentation/models/models.test.js`. Sheet approved by the user. Phase 0 templates deferred until
  a model needs one; M29 and M8 Scott came in Phase 1 (v214 had builders).
- **Next:** Phase 1 for Wehrmacht, Afrikakorps and British; markings (stars, crosses) later.

## 2026-12-12 (Windows: web build paths, generated-file check)
- **Done:** `tools/build-web.js` listed files with backslashes on Windows (wrong URLs in the service worker cache
  list; `build-web.test.js` failed); it now joins with forward slashes. `build-data.js --check` ignores CRLF, so a
  Windows checkout (`core.autocrlf`) no longer reports the generated maps and missions as out of date.
- **Next:** D7-3 Phase 0 + Phase 1 (US).

## 2026-12-10 (alpha prep: contested hold)
- **Done:** `test_hold` regression traced to 78a38e0 (AI closes in before firing): the attackers step into the village
  edge, and `hold` failed on any enemy in the area. User: contested hold (lost when the enemy is in the area and the
  player is not). AI defender 1/7 → 7/7; greybox player 3/3. Test in `tests/logic/mission/mission.test.js`; SPEC,
  game-design (Hold decided), dev-plan §10 rewritten for the stages after D6.
- **Next:** alpha check on a phone; D7 vehicles.

## 2026-12-10 (D6 closed)
- **Done:** kit groups (`tools/greybox/kits.js`, `greybox.json` `classes.kits`: line-infantry LMGs within −8 … +6 %,
  unchanged); doctrines covered by unit and kit checks (they only unlock units, kits, conversions); unit ammo check
  (`tests/data/ammo.test.js`, unchanged); indirect TTK range 2–12 and the DAK mortar halftrack exception → TTK flags 0 / 216.
  Gate: self-play 213 matches, 0 errors, 0 broken invariants (reference win rates: British 74 %, DAK 64 %, US 32 %,
  Wehrmacht 31 %; mirror first mover 65 %). `test_hold` mission: the AI defender loses 6 of 7.
- **Next:** next dev-plan stage after D6.

## 2026-12-10 (D6: veterancy by class; every rank effect applied)
- **Done:** rank effects come by class (`data/balance/veterancy.json`, 15 classes matched on kind, role and CoH3 tags;
  `status.vetClass`), XP thresholds stay per squad. The per-squad mortar and HMG veterancy overrides are gone (one class
  each). Applied: penetration and armour (combat `hitOn`), scatter (landing share ÷ scatter²), splash members, flat damage,
  sight and detection (vision; importer stores them as hexes, `sight_add` / `detection_add`), move, ability cooldown and
  cost (`skills.abilityCost`, paid by `UseSkill`), capture rate, build speed (`build.work` takes data). Gain check:
  `tools/greybox/veterancy.js` (duels with a `ranks` option, `reachOf` with rank) → `data/generated/veterancy-gain.json`,
  `tests/data/veterancy.test.js`. Rank alone made a mortar pit 1.32× (CoH3 rank-locked abilities), so the gain compares
  rank 3 with and without the class effects. Toned down: heavy-tank armour +30 → +20 (Churchill 1.37); snipers, transports
  and emplacements reworked toward survival (1.03–1.06 → 1.11–1.22). Tests use a fixed test class (`tests/helpers/veterancy.js`).
- **Found:** attack speed rounds shots per turn, so it does nothing for 1- and 2-shot weapons (snipers, tank guns).
- **Next:** upgrade and doctrine numbers; unit ammo.

## 2026-12-10 (D6: veterancy bonuses applied; CoH3 patch follow-up)
- **Done:** coh3stats refreshed (no squad price changed); `production.js` → US Barracks 100 MP, Infanterie Kompanie 100 MP;
  Wespe pinned to Mechanized; review of the skipped patch changes in `docs/balance-log.md`. Veterancy: the importer splits
  additive CoH3 modifiers into `_add` keys (range metres → hexes); combat applies weapon / received damage, suppression and
  range (`weaponRange`), skills the ability range (`abilityRange`), status `maxHp` / `fullHp`, combat `raiseRankHp` after a
  rank-up (commands `fire`), reinforcing and conversions use the veteran full HP. Tests in `tests/logic/combat/veterancy.test.js`,
  skills, status, `tests/logic/lifecycle/reinforce.test.js`, importer.
- **Next:** remaining rank modifiers (penetration, scatter, sight, move, armour, cooldowns); upgrade and doctrine numbers; unit ammo.

## 2026-12-09 (CoH3 source data to the latest commit)
- **Done:** `node tools/coh3/fetch.js --latest` → coh3-data 75191d88; re-import changes one field (Afrikakorps Panzergrenadier
  Kar98k moving accuracy 0.6 → 0.5). Class groups still pass.
- **Next:** D6 open items: upgrade and doctrine numbers, unit ammo, veterancy modifiers the engine does not apply yet.

## 2026-12-09 (D6: scope to unit stats; comparable 81 mm mortars)
- **Done:** D6 scope and gate rewritten (user: balance unit stats, not self-play win rates; `docs/dev-plan.ko.md`).
  Importer stores `*_MULT_ADD` veterancy values as multipliers (rank-3 mortars fired 20–40 shells). The three buildable
  81 mm mortar teams share one veterancy table and kit; `tests/data/comparable.test.js` keeps them equal.
- **Done (later):** class groups and tolerance in `data/balance/greybox.json` `classes`, checked against `power.json` by
  `tests/data/comparable.test.js`. Heavy MGs: the US .30 cal takes the Vickers' gun profile (was −13 %), one veterancy
  table for all four. AT guns and snipers already within ±10 %.
- **Done (later):** line rifle squads: Afrikakorps Panzergrenadiers 300 → 270 MP (−12 % → −5 %); group `line_infantry`.
- **Done (later):** engineers exempt from the class gate (user), reason in `docs/balance-log.md`.
- **Done (later):** light vehicles: Stuarts grouped (`light_tank`), armoured cars exempt (user).
- **Done (later):** medium tanks and Marders grouped (pass unchanged); `against: both` for all-round tanks.
- **Next:** D6 open items: upgrade and doctrine numbers, unit ammo, veterancy modifiers the engine does not apply yet.

## 2026-12-09 (D6: AI closes in before firing)
- **Done:** `closeIn` in logic/ai (advance_gain 1.3, safest qualifying hex); test in `tests/logic/ai`. Self-play: British 82,
  AK 50, Wehrmacht 35, US 33 % (`docs/balance-log.md`).
- **Next:** why the British lead every run; power duels do not credit closing in (US buys Scouts / Pathfinders over Riflemen).

## 2026-12-08 (D6: power table credits reach)
- **Done:** powerTable reach (outranged side walks the gap) and rate-averaged life (tests in `tests/tools`). Self-play:
  British 72, AK 61, Wehrmacht 42, US 25 %; the US buys its mortar again. Opening test now checks that the rule changes
  some faction's opening (the Wehrmacht opens with Grenadiers on its own; the Afrikakorps still needs it).
- **Next:** AI positioning by range profile (US rifles are strong near, weak far).

## 2026-12-08 (D6: fire-rate cooldown, barrage firing time)
- **Done:** fire-rate formula counts the last cooldown (81 mm 2 → 1 shell a turn); barrages count their firing time
  (3 → 2 shells); ability numbers read in either key order (German 81 mm barrage imported). Self-play: British 81, AK 57,
  Wehrmacht 53, US 10 % — the US AI stopped buying its mortar (power table ignores reach).
- **Next:** credit reach in the AI's power table, or a buy rule for support weapons (user choice).

## 2026-12-08 (D6: scatter shells hurt by blast)
- **Done:** importer `direct_share` (CoH3 accuracy ÷ hex-landing chance) on scatter weapons and abilities; combat and
  preview: a landed shell on a squad is a full hit only at that share, else blast to the member cap (tests in
  `tests/logic/combat`, `tests/tools/import-coh3`). power.json regenerated. 192 matches: AK 67, British 68, US 42,
  Wehrmacht 24 %; mirrors 50 % (`docs/balance-log.md`). Riflemen range checked: 6 hexes, as v214 (35 m ÷ 7 + 1).
- **Next:** indirect fire still trades 3–9× (reach, not damage): leIG, indirect cadence, AI counter-battery.

## 2026-12-08 (D6: varied AI openings, 350 tickets)
- **Done:** `ai.json` production.randomness 0.1 — seeded noise on buy scores (pure: from `state.rng`, turn, unit); test
  in `tests/logic/ai`. Self-play at the game's 350 tickets, 150-turn limit. 192 matches: British 76, US 58, AK 50,
  Wehrmacht 15 %; first mover 39 %; identical end turns across seeds 11 → 3 pairings (`docs/balance-log.md`).
- **Next:** Wehrmacht gap (now consistent across openings); greybox mirrors (AK, US, British) go to the second mover 17/18 — options 4 / 6
  wait on the user.

## 2026-12-08 (D6 resumed: baseline, AI opening)
- **Done:** baseline 192 matches (British 72, AK 61, US 56, Wehrmacht 11 %). Plan step 2: `opening_line` (ai.json) — the AI
  buys a line squad first in capture mode (test in `tests/logic/ai`). Result: British 76, AK 55, US 52, Wehrmacht 17 %;
  first mover 43 %. Mirror matches go all one way per faction: the seeds barely vary a match (`docs/balance-log.md`).
- **Next:** seeded variety in the AI's buys so self-play samples many openings; then re-measure.

## 2026-12-08 (legacy maps get tier sites)
- **Done:** skirmish: v214 buildings → tier sites (barracks t1, support_center t2a, motor_pool t2b, tank_depot t3 heavy;
  doc_inf / doc_mech / doc_air dropped), still symmetric. faymonville: tier sites t1 / t2a / t2b / t3 on open plains in
  each deploy zone (blue 8,19 · 8,26 · 10,26 · 10,19; red 40,30 · 40,26 · 38,31 · 38,25). Map schema: production `type`
  is a tier-slot enum. Legacy converter maps v214 types the same way. Test: every map's sites give every faction a
  buildable building. AI vs AI, 40 turns, both maps × 2 pairings: tier units fielded, no errors or invariant failures.
- **Next:** D6 (paused) or the portrait review — both wait on the user.

## 2026-12-07 (map kinds, user)
- **Done:** map `meta.kind` (`balanced` | `historical`, required in the schema). Compiled maps and
  `data/generated/maps/index.json` carry it. Build: a balanced map must pass `mapSymmetry` (error); point fairness only for
  balanced maps (faymonville's four warnings gone). `tools/greybox/selfplay.js` `balancedOnly` refuses other maps. Skirmish
  setup: `mapGroups` (menu.js) puts the map select into optgroups, balanced first (en / ko labels); checked in the real page.
  Legacy converter marks converted maps historical. SPEC §2, map-design, maps README updated. Tests: maps, compile,
  selfplay, menu.
- **Next:** handover §3 item 11 (D6 paused; per-squad overrides; portrait review).

## 2026-12-07 (legacy maps' symmetry)
- **Done:** `skirmish` made 180° symmetric from its west half (ground: the road now steps from row 7 to row 6 at the
  centre; red HQ, buildings, deploy zone, rally and starting placements mirrored; VP twin centre 11,6); its three
  point-fairness warnings are gone. `faymonville` left as a historical, asymmetric map (map-design.md: not for balance
  runs). Test: greybox, test32 and skirmish are 180° symmetric, faymonville is not.
- **Skipped:** the legacy maps' v214 building types (barracks, doc_* …) still produce nothing; tier slots (t1–t3) would.
- **Next:** handover §3 item 11: the US lead (D6, paused), per-squad overrides, portrait review.

## 2026-12-07 (scatter accuracy, user's pick)
- **Done:** one accuracy rule for scatter weapons (`scatterAccuracy` in `tools/import-coh3/convert.js`, weapons and
  ability barrages): CoH3 accuracy a + (1 − a) × hex landing chance. Re-imported all four factions; only the Stummel,
  Scott, US 75 mm halftrack and Tulip rockets changed. Scott accuracy override dropped (now equal to the Stummel's by
  rule). Power table and TTK report re-run (`docs/balance-log.md`); SPEC §10 updated; test in `tests/tools/import-coh3.test.js`.
- **Next:** balance-analysis item 6 is done; the rest of D6 is paused (user). Open: smock swatches, mine rules, portraits review.

## 2026-12-07 (team weapons centred on the hex)
- **Done:** `teamWeapon` (mesh.js) returns `centre`: the x on the gun's axis nearest every point of both meshes and every
  crew spot (+.25 m a man; ternary search, the farthest distance is convex). `sprites.js` `draw` and `drawFallen` move the
  model origin by −centre along the gun's facing, so the group's middle is on the unit's spot. Shifts: 17-pdr / 3-inch
  −1.25 m, Cannone −.81, 57 mm −.50, MGs −.80, 88 +.97, Pak 38 0. Farthest point from the centre: 17-pdr 5.4 → 4.3 m,
  3-inch 4.9 → 3.8, 88 5.6 → 4.7 (their real length). Render check at 0° and 30° (scratch `hexsheet.cjs`).
- **Next:** session-handover §3 item 5 is done; the open items left wait on outside input (smock swatches, mine rules).

## 2026-12-06 (2-pounder model)
- **Done:** `g2pdr` builder (published dimensions, no drawing traced: 40 mm L/52 barrel 2.1 m, top carriage on a
  three-legged platform; set up: wheels off, rear leg to X −1.85, front legs ±50° to 1.2 m, trunnion Z .95; packed:
  wheels R .38 on ±.72, .12 m higher, rear leg as the trail with lunette and a handspike on brackets at Z .48, front legs
  folded up; sloped shield, layer's shoulder pad). Model `g2pdr` with both 2-pdr squads off `g57` (the 57 mm keeps the
  6-pdr: it is the licence-built 6-pdr). Movers: two at the handspike (`lift-trail`; at Z .36 their forearms met the
  thighs, so the handspike was raised). No `barrels` left in models.json; the gunScale test uses a made-up entry.
- **Next:** stand-in models are done (session-handover §3 item 8); the next open item in the handover.

## 2026-12-06 (British mortar models)
- **Done:** `ml3in` (ML 3-inch Mk II, published dimensions, no drawing traced: tube 1.2 m at 60°, rectangular base
  plate .56 × .42 with cross ribs and side handles, bipod with chain, elevating screw, cross-levelling gear, sight;
  carried as the M1) and `ml42` (ML 4.2-inch Mk 1: tube 1.7 m / 107 mm at 50°, round dished base plate Ø .92 with eight
  ribs, bipod with shock absorbers; packed (spread 0) on its two-wheeled cart with the plate on the rails, tube and
  bipod strapped along them and a T handle at X −1.35). Models: `ml3in` with the four British 81 mm squads, `ml42` with
  both 4.2-inch squads off `m81`; 4.2-inch loader standing beside the tube with his hands on the bomb (`grip`), two men
  pushing the cart by the T handle (`grip` on the bar, spot solved by a scratch search). The gunScale test keeps only
  the 2-pdr (the last squad that borrows a model).
- **Next:** the 6-pdr / 2-pdr (on the 57 mm M1).

## 2026-12-06 (Cannone da 105/28 model)
- **Done:** `c105` builder (published dimensions of the Schneider 105 mm Mle 1913 it was built from, no drawing traced:
  wooden spoked wheels R .62 on ±.85, flat shield, trunnion (−.35, 1.10), L/28 barrel 3.0 m with the recoil sleigh
  under it, single box trail to X −3.25 with spade and lunette); model `c105` with both Cannone squads (4 men: 2 layers,
  2 loaders; packed: 2 lifting the trail (grips at .65 m) + 2 at the wheels, `tow` pitch 6). The M2A1 (`g105` model and
  builder) is removed: no CoH3 squad used it once the Cannone moved off (the US has no 105 mm team weapon). Tests: the
  4-man and heavy lists, the packed-poses test now on `c105`.
- **Next:** the British mortars (ML 3-inch, ML 4.2-inch), then the 6-pdr.

## 2026-12-06 (Pak 43 removed, Pak 38 shield)
- **Done (user: "there is no Pak 43 in CoH3, remove it"):** `at_gun_88mm_pak43_ger` added to `roster.json`
  `coh3stats.exclude` (in the CoH3 files it is spawned by nothing but its own gun entity, with the le.IG 18's icon: a
  leftover record); German import re-run (`data/base/german/at_gun_88mm_pak43_ger/` gone, nothing else changed), its
  override folder in `data/units/german/` deleted, `build:data` (294 squads). The `pak43` model and builder are gone and
  the Flak 36's carts are back inline (mesh as before). Tests that used it: the heavy-gun list (stance), the capture
  test (crewing: the Pak 43 recrew part dropped), the platform-height test now uses the DAK 88. SPEC heavy-gun line
  updated. Not regenerated: `data/generated/power.json` keeps a stale Pak 43 entry (nothing can buy it; the table is
  rewritten by the 100-seed duel report), `reports/catalog/` (already stale in other ways).
- **Done (user: Pak 38 shield and wheels overlap):** 72 shield vertices were inside the wheels; the outer shield strips
  (|y| > .68) now start at Z .80 above the tyres (top .74), checked by a scratch overlap count (0).
- **Next:** Cannone da 105, then the British mortars, 6-pdr.

## 2026-12-06 (Pak 43 model)
- **Done:** the Flak 36's carts split out as `bogies202(M, K, wood)` (Flak 36 mesh unchanged, checked vertex for vertex);
  `pak43` builder (published dimensions, no drawing traced: L/71 barrel 6.6 m with a double-baffle brake, height
  2.05 m): set up, the cross flat on the ground with four arms and jack pads, the gun low (trunnion Z 1.22) behind a
  wide V shield sloped back 30°; packed, the same gun .52 m up on the two carts, side arms folded. Model `pak43`
  (`barrel` 6.6: the Pak 43 is not in the user's CoH3 table, published L/71 + brake) with `at_gun_88mm_pak43_ger` off
  `flak36` (the DAK 88 stays a Flak 36). Four men work it; both layers' hands on the handwheels (`grip` on set-up
  slots); packed: two at the rear arm, two at the rear cart, as the Flak 36.
- **Next:** Cannone da 105, then the British mortars, 6-pdr.

## 2026-12-06 (Pak 38 model)
- **Done:** `pak38` builder (published dimensions, no drawing traced: 4.75 m long, 1.85 m wide, shield top 1.05 m,
  disc wheels R .37 on ±.78, spaced double shield curved round the front, L/60 barrel 3.0 m with a double-baffle
  brake, split trails 2.15 m); model `pak38` with `at_gun_50mm_pak_38_ak` off `pak40`; trail grips at .6 m, so its
  movers use `lift-trail`. The gunScale test now uses the British 81 mm mortar.
- **Next:** Pak 43 (on the Flak 36), then Cannone da 105, British mortars, 6-pdr.

## 2026-12-06 (no ammunition belts)
- **Done (user: "remove link-ammunition representation"):** the brass belt meshes are gone from `m1919`, `vickers`,
  `m2hb` and `lafette34` (MG 42 / MG 34); the ammunition boxes stay. The mortar bomb and the Bofors clip are not belts
  and stay. The feeder pose `mg-belt` keeps its name and hands.

## 2026-12-06 (MG 34 model)
- **Done:** the MG 42 builder split into `lafette34(paint, o, body)` (tripod, periscope sight, belt; the MG 42's mesh is
  unchanged, checked vertex for vertex) and the gun bodies `mg42Body` / `mg34Body`; `mg34` (published dimensions, no
  drawing traced: 1.22 m, round perforated jacket, conical booster, round receiver with raised feed cover, solid butt
  stock). Model `mg34` with `hmg_mg34_ak` off `mg42`.
- **Next:** Pak 38 (on the Pak 40), then Pak 43, Cannone da 105, British mortars, 6-pdr.

## 2026-12-06 (Vickers model)
- **Done:** `vickers` builder (published dimensions, no drawing traced: gun 1.16 m, barrel .72 m in a fluted water
  jacket Ø .12, muzzle booster, receiver with spade grips and crank handle (right), tripod Mk IV of one front and two rear
  legs, bore Z .44; set up: belt box (right) and condenser can with its hose (left); packed: legs folded, carried).
  Model `vickers` in models.json with the five Vickers squads (the commando HMG reloads as a Vickers) off `m1919`.
  The gunner's slot has a `grip` on the spade grips (first set-up slot with one); new test: set-up grips on the gun,
  palms on them.
- **Next:** MG 34 (on the MG 42), then Pak 38, Pak 43, Cannone da 105, British mortars, 6-pdr.

## 2026-12-06 (17-pounder model)
- **Done:** `g17pdr` builder (published dimensions, no drawing traced: 7.4 m long, 2.25 m wide, shield top 1.55 m,
  wheels R .45 on ±.90, spaced double shield over the wheels, L/55 barrel 4.2 m with a double-baffle brake, square
  breech ring, split trails 3.9 m with lunette); its own `g17pdr` model in models.json (the three 17-pdr squads off
  `g3in`, `barrel` 4.2, crew slots as the 3-inch, `tow` pitch 6, grips from the scratch grip script). Heavy: four movers.
  Decided (user: "choose recommended"): Pak 43 stays at the Flak 36 size until its own model, 4.2-inch 1.7 m, 6-pdr 2.8 m,
  borrowed MG and mortar models scale whole.
- **Next:** the next stand-in (session-handover §3 item 8): Vickers, MG 34, Pak 38, Pak 43, Cannone da 105, British mortars, 6-pdr.

## 2026-12-06 (guns scaled by barrel length)
- **Done (user: "scale is applied based on the length of the gun barrel", with a CoH3 rounded-barrel table):**
  `models.json` `barrel` per team-weapon model (the builder's weapon) and `barrels` per squad whose weapon differs
  (2-pdr 2.1 on the 57 mm 2.8; 17-pdr 4.2 on the 3-inch 3.4; Cannone 3.0 on the 105 mm 2.3; British 81 mm 1.2 and
  4.2-inch 1.7 on the M1 1.3; Vickers 0.7 on the M1919 0.6; MG 34 0.6 on the MG 42 0.5; Pak 38 3.0 on the Pak 40 3.5).
  `gunScale(gun, sbps)` = barrels ÷ barrel; `teamWeapon(m, paint, k)` scales the mesh, `crewSlots` the slot spots and
  grips, the carried gun on the shoulder too; a trail mover's pose follows his scaled grip height (`lift-trail` under
  .7 m: 2-pdr and Pak 38 crews). Tests: grips on the gun, palms on the grips and forearms clear for every scaled squad.
- **Not in the table:** Pak 43 (still the Flak 36 at 4.9 m). The 4.2-inch takes 1.7 m (Mk 2), the 6-pdr is the 57 mm
  M1 itself (2.8 m in both). MG and mortar models scale whole (the Vickers jacket grows with its barrel).
- **Next:** own model for the 17-pounder, then the rest of the stand-ins (session-handover §3 item 8).

## 2026-12-06 (crews grip the guns they move)
- **Done (user: hands must grip the trail, not float):** measured the push / push-trail hands against the packed meshes:
  0.02–0.96 m in the air. Each mover slot in `models.json` `packed` now has `grip` [right, left] (packed-mesh frame):
  split trails at each trail end, a box trail / towbar / rear arm from both sides (men turned 25° in), the heavy guns'
  wheel pushers at the rear of the wheel (the 88: rear bogie), the Flak 38 (no trail) at the seat back and cradle; the
  slot `at` moved so both palms reach. `crewFigures` gives the grip to `poseFor` as `reach` (new option; it now also
  returns where a reaching palm ended up); sprites key the bake on it. New pose `lift-trail` (knees bent, lean 55°) for
  grips under .7 m (le.IG 18, pack howitzer, Bofors, LG 40… where low). Test: every mover's grips within 3 cm of the
  packed mesh, at the rear for trails, palms within 2 cm of them, forearms clear of the thighs. Grips were computed by a
  scratch script (nearest surface point to the hands' aim, not committed); the test catches a builder change that moves them.
- **Next:** the 17-pounder model.

## 2026-12-06 (le.IG 18 model)
- **Done:** `leig18` builder from published dimensions (no drawing traced: barrel .885 m in the square breech casing,
  spoked wheels R .41 on ±.58, flat shield ±.62, box trail to the spade at X −2.05, howitzer at .15 rad); `models.json`
  `leig18` (four at the gun as on the pack howitzer, one guard; packed: two at the trail end, `tow` pitch 10°) serves
  `leig_75mm_ger` / `_ak`; the pack howitzer keeps the American and British squads. The CoH3 crew test counts it as a
  howitzer (four at the gun). Render check at 4 directions, with and without crew (scratch).
- **Next:** the 17-pounder (drawn as the 3-inch M5), then the rest of session-handover §3 item 8.

## 2026-12-06 (Bofors 40 mm model)
- **Done:** `bofors` builder in `team-weapons.js` from published dimensions (no drawing traced: barrel 2.25 m + flash
  hider, wheels R .45 on a 1.56 m track, axles ±1.25, outriggers to ±1.75; set up: outriggers out, four jacks down,
  barrel at .30 rad; packed: outriggers folded, jacks up, barrel level); `models.json` `bofors` (two seated layers at
  Z .55, three guards; packed: two at the towbar, three guards) serves `bofors_towed_uk` / `_africa_uk`; the Flak 38
  keeps only the German 20 mm. Render check at 4 directions (scratch). Spotters stay guards (user).
- **Next:** the other stand-ins: le.IG 18, 17-pounder, then the rest (session-handover §3 item 8).

## 2026-12-06 (AI: capture crewless guns, tow heavy guns)
- **Done:** `unitCommand`: a unit on foot heads for the nearest crewless gun it sees within `team_weapon.capture_range`
  (4, `ai.json`) and recrews it; an emplaced heavy gun packs only when an own vehicle can take it (`carriersFor`), waits
  packed; an empty vehicle fetches the nearest waiting gun, the gun boards, the vehicle drives to the gun's goal and
  unloads short of it (< `pack_goal_distance`) or once an enemy is within the gun's range + `setup_margin`.
- **Next:** nothing for production: no building offers a heavy gun (they are CoH3 doctrine call-ins, not yet in the
  game), so the AI only meets heavy guns placed by a mission or captured.

## 2026-12-06 (captured-gun blueprint, folded MG tripods)
- **Done:** `recrewMembers` gives the gun member the capture blueprint's `weapon_entity` (HP kept, capped) as well as
  its crew, so a variant capture (17-pdr → Pheasant, 4.2-inch mortar, British 75 mm pack howitzer) is that gun; Pak 43
  `recrew.by_faction` was missing (override in `data/units/german/at_gun_88mm_pak43_ger/ebps.json`, all four → itself).
  MG builders (m1919, m2hb, mg42): `spread: 0` folds each tripod leg along the gun (`leg()`), set-up vertices unchanged;
  carried lowest points 1.16–1.25 m (was 0.86 m).
- **Next:** the AI neither tows guns nor captures crewless ones.

## 2026-12-06 (D7-2h: 8-direction render check of the team weapons)
- **Done:** all 13 models set up / packed / moving at 8 directions (scratch render, not committed). Set-up slots past
  the 3.5 m hex edge moved in (models.json): the rear guard of the 57 mm, 3-inch, Pak 40 and 88 to the rear quarter
  (~3.4 m, ≥ 0.7 m clear of the open trails, facing out), the 3-inch's rear-right guard, the Pak 40's lead man when packed.
  Mortar `carry_turn` [0, 55, 0] → [-60, 55, 0]: the bipod no longer crosses the carrier (gun vertices in his torso / leg
  column: 10.8 % → 0 %, all walk frames). MG tripods: no vertex inside the carrier (MG 42 lowest 0.86 m); they hang open
  because the v214 MG builders have no folded state.
- **Next:** trail-end pushers stay 3.6–4.4 m out (the trails are that long); folded MG tripods need builder code.

## 2026-12-06 (crew rules: guns left on retreat, recrew by min_crew, all towed guns ride)
- **Done:** user's answers. `retreatWalk`: a crew that can no longer move its gun (`validateCrewMove`) leaves it
  (`validateAbandon(…, manual = false)`, shared `steps.abandonGun`), the gun's morale is reset (DECREWED, no owner) and the
  crew retreats on (`startRetreat` + walk); no free hex or a carried MG / mortar: stops (RETREATING). Recrew: a squad gives
  CoH3 `recrew.min_crew` men (its last ones; they become hp 0 in the squad, so Reinforce buys them back), a crew on foot
  all its men; the squad spends its action. Transport: every towed gun (gun standing) boards vehicles only,
  `crew.towed_gun_slots` { light 1, heavy 2 }.
- **Next:** a 1-man MG / mortar stuck retreating; the AI neither tows nor recrews; Pak 43's CoH3 recrew blueprint is the 57 mm (data).

## 2026-12-06 (crew rule: heavy guns are towed)
- **Done:** user's answers. `crew.towedOnly` (living gun entity without CoH3 `move`: Flak 36 88, Cannone da 105,
  3-inch, 17-pdr ×3; Pak 43 by an override in `data/units/german/at_gun_88mm_pak43_ger/ebps.json`): Move and Retreat fail
  with `towed_only`, Pack still allowed; `transport.slotsOf` gives it `crew.towed_gun_slots` (2), only a vehicle
  container accepts it. Retreat also checks `validateCrewMove` (`too_few_crew`); `retreatWalk` walks 0 when the crew
  cannot move the gun (it stays RETREATING). AI does not pack a heavy gun to walk to its goal. Flak 36 model: four men at
  the gun (v214's second layer and ground loader). The move highlight already hides refused moves (one Move check).
- **Next:** the AI does not tow; a heavy gun stuck retreating cannot act until it is killed or the rule changes.

## 2026-12-06 (D7-2h / crew rule: moving guns)
- **Done:** user's movement spec. `tow` { axle, pitch } for the split-trail guns (57 mm, 3-inch, 105 mm, Pak 40) and
  the 75 mm pack howitzer: the packed mesh is the set-up gun pitched about its axle (`Mesh.add`) so the handspikes reach
  0.74 m; the first two packed slots stand at the trail ends (along each trail), heavy guns (105 mm, 3-inch, Flak 36)
  add two pushers at the wheels. Rule (SPEC §5, `crew.validateCrewMove`, balance `crew.min_crew_to_move` 2): fewer
  living crew (gun not counted) → Move and Pack fail with `too_few_crew`; Emplace still allowed.
- **Next:** whether heavy guns need 4 living men to move (one number for now); retreat still walks a gun below the minimum.

## 2026-12-06 (D7-2h: gun workers and perimeter guards)
- **Done:** user (CoH3 screenshots): a team weapon is worked by two men, a howitzer by four, the others are perimeter
  security with their weapons. `models.json` crews: the gun slots first (v214's), then guards on a ring outside the
  gun's footprint (flanks, rear) facing out, standing or kneeling; packed: two trail pushers (four for the 105 mm and
  75 mm howitzers), MG / mortar carrier plus assistant, guards on the flanks and ahead. Guards walk facing ahead.
  Test: workers then guards, guards face out.
- **Next:** the 105 mm squads have 4 men, so no guards there; the Flak 36 (88) counts as a gun, not a howitzer.

## 2026-12-06 (D7-2f / D7-2h: crew poses and formations)
- **Done:** user: crew poses and formations after the legacy files and CoH3's emplacements. `poseFor` `reach` (palms
  on targets in the figure's frame from the ground; IK plus three wrist corrections, < 1 cm). 14 crew poses (v214's
  kgun, kload, kdrop, kfeed, kmg, kbelt, sgun, sload, sit19, sit50, f38sit, plus push, push-trail, carry-heavy) with
  `from` notes; the set-up slots use them, packed slots per model (towed: pushers at the wheels and trail; MGs and
  mortars: carried by the first man, `Mesh.add` puts the gun on his `load` frame, `carry_turn` 55° for the mortar tube).
  test32 p95 2.4 ms ×1 / 9–10 ms ×4, the same as the last commit on this machine (2.8 / 9.4).
- **Next:** own models for the stand-ins; a render check that MG tripod legs clear the carrier at every direction.

## 2026-12-05 (D7-2j squad-type marks)
- **Done:** user asked for high-visibility colours per special unit type, from the coh3stats icons, visibility over
  history. 28 missing icons fetched by the `icon_name` in `data/source/coh3/sbps` (6 are CoH3 placeholders). A scratch
  extractor (k-means in Lab, skin and the class symbol left out, scored by distance from the faction's line squad and
  hue) found real features for about half; the rest are assigned hues, noted in `marks[…].from`. `dressedMesh` `mark`
  (helmet / cap and armband zones), figures carry `mark`, the look key includes it. Sheet at both zooms on grass and sand.
- **Next:** user review of the colours; hues that repeat across battlegroups in one faction (e.g. stormtroopers and the
  saboteurs' red) may need a second pass once it is known which squads meet in one match.

## 2026-12-06 (D7-2h: team weapons from v214)
- **Done:** user: team weapons are taken from legacy and reused. v214's 12 crew-served weapon builders (with their
  helpers) copied once by a scratch script into `src/presentation/models/team-weapons.js`, renamed, crews cut out,
  paint from the side's colour (`paletteOf`); every vertex equals v214's (scratch check against the legacy sources run
  in a sandbox, set up and packed). `Mesh.hex8`. `data/art/models.json` class `team_weapon` (builder, crew slots from
  v214's crew lists, `stands_in` for borrowed models) for all 45 team-weapon squads; two spare slots added (4.2-inch
  mortar and 2 cm Flak squads have 5 men). The map draws the gun (packed while MOBILE) with the living crew at the slots
  in depth order; fallen crewmen lie at their slot; team weapons get portraits and casualties like squads.
- **Not yet:** crew poses at the guns (gunner, loader, seated, carry-heavy), own models for the stand-ins, packed crews
  still kneel at the set-up slots (v214 drew none), the gun does not recoil or turn its barrel on its own.

## 2026-12-06 (D7-2h: work and fall poses)
- **Done:** ClearWreck / Rebuild / Build events carry the worker (`by`); the animator plays them 600 ms as `work`, and
  the squad kneels in the `work` cycle. A casualty falls (2 `fall` frames over 300 ms, running alongside later events)
  before lying `dead`; the board keeps drawing until every fall ends.
- **Not yet:** sweep (no mine laying or sweeping in the rules), team-weapon crews (no team-weapon models), per-class
  formations; ambient site work at turn start (builders near a site) is not shown.

## 2026-12-06 (D7-2k: Fallschirmjäger bandolier)
- **Done:** `bandolier_fj` (strap round the neck, 12 pockets 70 × 50 × 26 mm placed on the bind-pose chest by ray) on
  both Fallschirmjäger squads via `squads` gear.
- **Next:** the rest of D7-2h (team-weapon crews, work / sweep / fall poses); licensed swatches for the sheet patterns.

## 2026-12-06 (D7-2k: faction helmets; webbing)
- **Done:** user: no white-toned helmets, faction-coloured ones; then the next step. Whole-helmet marks (snipers,
  observers) are bands now. Outfit `kit` (webbing every wearer carries): US M1923 belt pockets, German K98 3-cell
  pouches (also DAK), British 37 pattern basic pouches; real sizes, placed on the bind-pose uniform by ray (scratch
  script). test32 load 1.07 s (was 0.9 s), frames within budget.
- **Next:** squad harnesses (FJ bandolier), the rest of D7-2h (team-weapon crews, work / sweep / fall poses).

## 2026-12-06 (D7-2k: no green marks; military colour codes)
- **Done:** user: khaki, brown or grey from military colour codes instead of the light / dark green on Allied helmets.
  `green` tone → `grey` (BS 381C 626 Camouflage grey / 499 Service brown); chalk light = BS 4800 22-B-15 Pearl grey,
  sand light = BS 381C 361 Light stone; `colour_codes` table in infantry.json (W3Schools approximations). Rule: hue
  30–100° (green out); a coded khaki / brown / grey may be low-chroma but must be its code's colour. Contrast now
  tested on the headgear each marked squad's men actually wear (≥ 30 ΔE).
- **Next:** harnesses; licensed swatches for the sheet patterns.

## 2026-12-06 (D7-2k second pass: camouflage dyes, more patterns, goggles)
- **Done:** user: no desaturated pinks, sky blues or purples, no low-saturation colours, colours from WWII camouflage;
  download and apply camouflage images; more goggle detail. New rule and test (C* 30–50, hue 30–140°, no light reds,
  ΔE ≤ 25 from a WWII pattern colour; chalk / black the one neutral); 6 tones, `toneOn` by ΔE, ≥ 30 ΔE on every
  headgear. Patterns: Denison from a CC BY-SA 4.0 Airborne Museum Hartenstein photo (Europeana); splinter with rain,
  tan marsh and telo mimetico from the user's reference sheet (no source or licence given: flagged in the data).
  Goggles per helmet (`goggles_m1`, `goggles_m40`): cups, bezels, glass (`colour` and `spec` on part shapes), bridge,
  tabs, a conical strap tested to lie ≤ 8 mm outside each shell.
- **Next:** licensed swatches for the three sheet patterns; harnesses.
- **Blocked:** Wikimedia Commons image downloads (robot policy, HTTP 429), so the Commons LW splinter 41, telo and
  Sumpf scans could not be fetched.

## 2026-12-06 (D7-2k gear tells and camouflage)
- **Done:** user: tell squads apart by gear too (goggles, nets, camouflage from real pattern files). `infantry.json`
  `squads` (outfit / gear / net per sbps, applied by `dressOf` to figures, casualties and the portrait); goggles part;
  `Mesh` uv per triangle and material `tex` sampled with mirrored repeat in `renderMesh`; `'@pattern'` outfit zones and
  `net`; `data/art/patterns.json` (`splinter_31` from the Commons Buntfarbenmuster 31 scan, CC BY-SA 3.0, k-means to 4
  colours; `net` own work). Tests: pattern integrity, printed zones and net, sampling, the `squads` table.
- **Next:** Luftwaffe splinter 41, telo mimetico, Denison: Commons answered 429 to every image download, so they are
  not in yet. Light brick / maroon / rust bands read a little pink up close; a redder light tone breaks C* ≤ 38 or the
  20 L* rule, so it stays.
- **Blocked:** Commons image downloads (rate limit).

## 2026-12-06 (D7-2j military-tone marks)
- **Done:** user approved the plan with both styles, national tones in part, and panzergrenadiers in the assault tone.
  `mark_palette` (7 tones × light / deep), `marks` { tone, on: helmet | band, from } for 45 squads; `toneOn` picks the shade
  further in L* from the kit; `headgearShell` returns the outer segment per triangle, so a band paints headgear `band`
  segments. First sheet: low bands hardly showed at 35° (moved to the middle of the dome) and whole helmets in brick,
  rust, maroon or chalk read as bare heads (now bands; a test keeps whole-helmet tones 20 ΔE from skin). Tones retuned
  until the tests pass (≥ 20 L* on every headgear, 15 ΔE apart).
- **Next:** gear tells and camouflage. Wikimedia Commons rate-limits this container (API and uploads, HTTP 429); only
  the Heer splinter swatch came through so far. The swatches found are CC BY-SA.

## 2026-12-05 (D7-2j marks reverted, colour plan)
- **Done:** user reverted the bright marks (neon / rainbow). `marks` emptied (mechanism kept); a test rejects
  non-military tones (C* ≤ 38, military hue families, ≤ 14 colours) and checks the reverted set fails. Measured all 92
  coh3stats icons in Lab (scratch, not committed): median C* 14, 95 % of pixels ≤ 37, accents C* 25–45 in reds, rust,
  brass, khaki and dusty slate; the reverted set had median C* 57 on 12 hue bands. Draft `docs/squad-colour-plan.md`:
  7 families × light / deep tone, tone picked by L* contrast with the headgear, 40 squads.
- **Next:** user answers the plan's open questions (helmet or band, national contingents, panzergrenadiers); then the
  implementation steps of §6.

## 2026-12-05 (D7-2i portraits, first slice)
- **Done:** `leaderFigure` (squad.js), `BUST` / `bustFrame` / `bakeBust` (bake.js; the frame comes from the Head bone so
  antennas and raised weapons do not shift it; the first try framed on the mesh top and lost the radio and AT squads),
  `createModels(…).portrait` cached per look, card wiring (`mountHud` `portrait` option, `board.portrait(id)` in boot.js,
  `.portrait` in hud.css). Sheet of all 110 produced infantry / team-weapon squads (scratch, not committed): every one
  has a bust; ~90 ms a bake in Node. fps.js on test32 unchanged (load 0.81 s).
- **Next:** user review of the sheet; T3 details (needs outfit work), per-man faces.
- **Blocked:** not checked in the page or on a phone (no project tool opens the card).

## 2026-12-05 (D7-2h frame budget on test32)
- **Done:** `tools/greybox/fps.js` now reports the worst frame and the load to the first frame with the soldier count.
  First run: load 4.1 s for 11 squads / 53 soldiers (0.5 s without figures). Bake costs: the ground shadow drew one canvas
  path per triangle (~1.7 s of it in Chromium) → rasterised with the bake engine's own `raster` into a mask grown 1 px;
  `Mesh.tri` and the bounds / shadow-map loops no longer spread or allocate per vertex. Then a per-frame bake budget in
  `createModels` (8 ms, at least one look a frame; `startFrame()` from the renderer, `pending()` keeps the board
  redrawing; a man keeps his last look until his new one is baked). Now: load 0.8–0.9 s, steady p95 1.7 ms (×1),
  6.6–9.1 ms (CPU ×4), worst measured frame 21 ms.
- **Not yet:** a single new look still costs ~30–80 ms in one frame (×4 on a phone); a lighter figure for the map (fewer
  than the 19.5k triangles) would cut it; not checked on a real phone.
- **Next:** D7-2i portraits, or team-weapon crews with the team-weapon models.

## 2026-12-05 (D7-2h formations by size, missing poses)
- **Done:** `wedge` → `formation(n, seed)`: a shape per squad size (1–4 from a table, larger a wedge or staggered line),
  picked by unit id, with seeded spacing, turn and jitter, then relaxed so men stay 0.8 m apart, within 2.6 m of the
  centre (tested for sizes 1–6 × 40 ids). Poses the squads did not use: `throw` (render: the shot's weapon is a grenade;
  animator `shot.weapon`), `run` (retreating), `flinch` (a hit landing, k > 0.75), `binoculars` (infantry.json `leader`
  rule, half the squads by id, at rest). Variants added for hip-fire, run, flinch, binoculars (pose tests pass).
- **Not yet:** work / sweep (no build or sweep events reach the animator yet), fall (deaths play in 0 ms); rifle-grenade
  launchers count as thrown grenades; formations per class (team-weapon crews).
- **Next:** team-weapon crews with the team-weapon models, or a warm-up bake at battle start.

## 2026-12-05 (D7-2h pose variants)
- **Done:** the user asked for several variants per pose, after CoH3 squads (mixed kneeling / standing / low ready).
  `poses.json` poses take `variants` ({ note, only?, body?, hold? }: body angles over the pose's, hold fields over the
  class's hold, no hands); `poseFor(..., { variant })`, `variantsOf(poses, name, cls)`; `squadFigures` gives each member
  one variant by unit id and slot (also for the dead); mesh cache cap 96. 14 variants over 8 poses; the low ready keeps
  the aim pose's torso turn so the left hand reaches the forend. The pose tests run over every variant × class × model.
- **Not yet:** variants for hip-fire, run, throw and tools; the suppressed crouch variants are subtle at play size.
- **Next:** team-weapon crews with the team-weapon models, or a warm-up bake at battle start.

## 2026-12-05 (D7-2h event poses and casualties)
- **Done:** `poseOf(unit, act)` gives poses to try (aim-stand / hip-fire, aim-kneel, aim-prone while the squad's shot
  flies; walk with its frame from the step's progress); each figure takes the first its weapon class holds. Animator:
  ModelKilled is queued (0 ms) after its shot, `frame().standing` keeps the man drawn until it plays, `frame().fallen`
  keeps him lying at the hex and facing where he fell (moves earlier in the same command count; last 60); a destroyed
  squad's ghost loses each man as he falls; `skip()` lays down the queued ones. Renderer draws the fallen under the units
  (`createModels().drawFallen`, `casualtyFigure`).
- **Not yet:** throw poses (ability events), weapons dropped by the fallen, casualties after reloading a save, fog over
  enemy bodies; walk frames are baked when first seen (a hitch the first time a look walks); test32 frame budget in a browser.
- **Next:** crews around team weapons with the team-weapon models (D7-3), or a warm-up bake at battle start.

## 2026-12-05 (D7-2h squads on the map, first slice)
- **Done:** the figure art (`figure/male`, body, outfits, poses, small arms, infantry) loads with the game data
  (`services/data` `assembleGameData` → `data.art`). `presentation/models/squad.js`: seeded wedge slots, the weapon each
  member carries in firingWeapons' order, pose from morale, the figures of a squad (dead members leave their slot
  empty). `createModels(art, makeCanvas, units)` draws every `kind: squad` unit as its figures, back to front, each look
  baked once per 8 directions and pitch (LRU: 600 frames, 48 meshes). Node timing: a new look ~100 ms (mesh) + ~25 ms
  per direction; a cached squad draw 0.02 ms.
  Weapon rules widened so every squad (called-in too) draws: Breda / Beretta variants; stand-ins MAS-36 → Kar98k,
  Vickers K → Bren, FG 42 → G43, MG 15 / MG 42 → MG 34 (test now covers every infantry squad's main, spawn and kit weapons).
- **Not yet:** event poses (aim on fire, walk on move, throw), crews around team weapons, casualty figures, per-class
  formations; frame budget on test32 not measured in a browser (the headless run was not allowed here).
- **Next:** D7-2h rest — event poses and casualty figures, then team-weapon crews with the team-weapon models.

## 2026-12-05 (D7-2g small arms: floating parts, missing parts)
- **Done:** the user circled floating and missing parts on the gun sheet. `prism` bug: on parts thinner than the bevel
  the inset outline folded over itself and the caps covered far more than the outline (the Breda and M1919A6
  "blocks"); it now keeps the plain outline when the inset turns back or its triangles over-cover. Tracer (scratch):
  a join step links each part that does not touch the rest along the photo's own pixels (judged on the parts' drawn
  silhouettes) and drops specks; per-photo `fill` boxes restore gun hidden under a sling (GrB 39), `drop_olive` removes
  a web sling (M1C), `skip` / `smooth` for poor photos. Built by hand on the traced stock, from points read off the
  photo: Carcano metal (barrel, receiver, bolt and handle, magazine housing, rear sight, bands, front sight); Johnson
  bipod, A-frame sight, left magazine. Lee-Enfield (T) scope moved onto a left-side bracket; Bren handle clamp; PIAT
  sight bracket and monopod; Boys wood limited to the cheek pad and grip, muzzle brake restored; Panzerschreck sling
  cord and M1C sling removed. New tests: no shape or part of any model floats seen side-on (gaps under 3 mm), and a
  thin prism keeps its outline area.
- **Not yet:** gaps across y (a part beside the gun) are not tested; M1919A6 has no carrying handle (not in its photo).
- **Next:** D7-2h figures on the map.

## 2026-12-05 (D7-2g small arms remade from photos)
- **Done:** the user asked for guns that match real structure, with angled shapes and cylinders, from their list of
  full-length side photos. New gear.js shape `prism` (a side outline extruded across y with chamfered edges, caps by ear
  clipping); `solid()` builds box / lathe / prism; schema and gear test added. 27 models traced from the photos with a
  scratch tool (mask → wood / metal split → outline pieces become prisms, round runs become lathes, scaled to the real
  length; the tool and photos stay out of the repo), anchors read off the photos; where the traced butt or fore-end
  is beyond the figure's reach the hold is pinned closer (M1919A6, Boys, PzB 39, Thompson, Breda, G43 / Lee-Enfield /
  Carcano fore). Hand-built from real sizes because their photos could not be traced (perspective, a man in the frame,
  too small): Bren, Bazooka, PIAT, both flamethrowers, Lifebuoy. Renamed `springfield_scoped` → `garand_scoped` (M1C,
  what the US sniper id is), `kar98k_grb` → `grb39` (the photo and the id are the Granatbüchse 39). Lee-Enfield (T) is
  the traced No. 4 plus the shared scope; the Sten's side magazine is added as a box (a side photo cannot see it).
  The user's list also had a scoped Kar98k, a scoped Carcano and an M3 carbine: no weapon id uses them, so they are not
  modelled.
- **Not yet:** a few small stray fragments remain (Johnson, Boys); the Johnson's side magazine is not modelled.
- **Next:** D7-2h figures on the map.

## 2026-12-05 (D7-2g small arms)
- **Done:** `data/art/small-arms.json` (schema registered): 33 weapon models (rifles, scoped rifles, Kar98k with the
  GrB 39 cup, carbine, SMGs, StG 44, LMGs, AT rifles, Bazooka / Panzerschreck / PIAT, Webley, Luger, three flame guns)
  built from rounded boxes and lathes sized from the real weapon, with shared parts; rules map all 63 weapon ids of
  produced squads (members' weapons and upgrade weapons). `weapons.js`: `weaponFor`, `addWeapon`; `poseFor` takes
  `ref` (a model) so hands go on its anchors. Tests: id coverage, length matches the real weapon ±1 cm, class anchors
  present, placement; every pose test also runs with every model. Sheets checked side-on at 12 dp: rifle, SMG, LMG,
  AT rifle, tube read apart.
- **Not yet:** thrown items (grenade abilities), weapons slung on the back, the flamethrower tank, wiring soldiers'
  weapons into the baked figure (D7-2h).
- **Next:** D7-2h figures on the map.

## 2026-12-05 (D7-2f elbows hinge)
- **Done:** the grenade throw bent the arm backward (user): its forearm was set by hand about the wrong axis, and
  `solveLimb` turned the forearm freely. `solveLimb` is now a hinge: the upper bone is turned so the joint's bind flex
  direction faces the bend and the lower bone only bends about that axis. The throw puts the grenade (Mk 2 reference)
  in the right hand by IK in all three frames; the dead and prone-cover forearms bend forward. New test: no elbow bends
  backward or sideways and no knee forward, in every pose × class × frame.
- **Next:** D7-2g small arms.

## 2026-12-05 (D7-2f motion and action poses)
- **Done:** `poseFor` takes `frame` (a pose's `frames` lay body angles over its own and may replace its hold) and a
  hold's `tool` (a held reference other than the class weapon: M3 binoculars, SCR-625 mine detector). New in
  `data/art/poses.json`: walk and run (4 frames, the second half the mirror of the first; holds from ready, the run
  holds the rifle 7 cm further out so the forearm clears the chest), flinch, throw (3), work (2, kneeling on both
  knees), point (P, L with the rifle trailed in one hand), binoculars, sweep (2), fall (2). Tests cover every pose ×
  class × frame (palms, ground, clearances), the plan's frame counts and the walk alternating its feet.
- **Not yet:** crew (MG, mortar, AT gun) and carry-heavy poses; they place hands on team-weapon parts, so they come
  with those models.

## 2026-12-05 (D7-2f arms after miniatures)
- **Fixed (user: the arms look odd, follow WW2 3D miniatures):** compared with Commons photos of plastic WW2 miniatures,
  a Bolt Action table and a 1942 photo of a kneeling Garand rifleman (scratch). Cause one: the kit's arm is short
  (joint to joint 0.24 + 0.23 m, span 1.73 m at 1.75 m tall; men average 1.03 × height), so the support arm locked
  straight; `body.json` build lengthens the upper arm 12 % and the forearm 5 % (span 1.81 m) and garments now take the
  bones' length scale (`poseBones` `B`), so sleeves stretch with the arm. Cause two: pose data; elbows now bend toward
  the miniatures' places (trigger elbow out, support elbow under the weapon, on the knee when kneeling), less torso
  twist (~30°), head up on the stock, ready is port arms, free arms hang close, fingers curled 85°.
- **Next:** the remaining poses (walk, run, throw, crew …).

## 2026-12-05 (D7-2f poses, first slice)
- **Done:** `presentation/models/poses.js` `poseFor` and `data/art/poses.json`: 8 static key poses (ready, aim-stand,
  aim-kneel, aim-prone, hip-fire, crouch, prone-cover, dead) for the handling classes L / T / P / F with stand-in
  reference weapons (Garand 1.107 m, M1A1 bazooka 1.37 m, M1911, M2 wand ~0.9 m). The weapon is pinned by an anchor
  (grip, stock, tube rest) to a bone with its bore along a model-space direction; hands reach their anchors by
  two-bone IK, turned so fingers and palm face as given in the weapon frame, fingers curled; the figure is set down on
  its lowest skinned point (`poseBones` `offset`). The figure's arm reaches only ~0.53 m from shoulder to palm, so the
  aim poses turn the torso ~40° and bring the left shoulder forward (bladed stance) to reach the fore-end.
  Tests: palms within 2 cm of anchors and fingers as given, lowest point on the ground and joints above it, forearm /
  torso / thigh / calf clearances, bad data fails. D7-2e closed (essentials, user).
- **Next:** walk / run cycles, throw, work, point, binoculars, sweep, flinch, fall, crew and carry poses (D7-2f), then
  small arms (D7-2g) on the same anchors.

## 2026-12-05 (D7-2e kit from real pieces)
- **Done (user feedback: no boxy clumps, model from real references, reuse common gear, colours are for the game):**
  `presentation/models/gear.js` builds each kit item from reusable `parts` in `data/art/outfits.json`: rounded boxes,
  lathes and straps pressed onto the uniform (mean cloth plane within 4 cm, smoothed). Sizes from the real items
  (`source`): M1910 canteen 186 × 116 × 64 mm (Tempe History Museum), M1928 haversack 15.5 × 10.5 in with meat-can
  pouch, M1910 shovel ~2 ft, SCR-300 battery case ~11 × 5 × 9 in and 33 in whip (Wikipedia), M6 rocket bag ~22 × 11 ×
  5 in with 60 mm rockets. One set of parts serves every faction, in each outfit's `paint` (canvas, web, metal, wood;
  web per docs/character-design.md §7.2). US M41 and UK BD colours restored to the §7 game palette (the photo pass had
  replaced them). Tests: primitives (`gear.test.js`), back loads on the back, every soldier builds.
- **Skipped:** nation-specific shapes (German A-frame, bread bag, British 37 pattern) — the same parts recoloured.
- **Next:** the US lead (84 %), scatter-weapon accuracy, legacy maps' symmetry.

## 2026-12-05 (D7-2e essential class kits)
- **Done:** class kits by rule for every produced soldier entity (`data/art/infantry.json` → `soldierFor` in
  `presentation/models/infantry.js`): faction outfit (KD for Africa / Indian UK, civilian for partisans), class kit
  (`gear` boxes rigid on spine_03 / pelvis in the outfit's `paint`), soft `cap` headgear for officers and partisans.
  Tests: rule order, every produced entity resolves to existing outfit / gear / cap and builds; back loads sit on the
  uniform's back; the headgear clearance test now measures the head at each rim's own height (the cap hugs the head).
  Class sheet checked (scratch): 30-76 ms per soldier.
- **Skipped (user: essentials only):** chinstraps, nets and covers, per-nation webbing straps.
- **Next:** the US lead (84 %), scatter-weapon accuracy, legacy maps' symmetry.

## 2026-12-05 (D7-2d sleeves and hands)
- **Fixed:** the hands came out of the side of the cuffs. Causes, all in the fitted CC0 uniform (`tools/import-figure.js
  --fit`): its sleeves sat 3-5 cm off the arms (the fit only scaled and centred the whole garment); they stopped 2-3 cm
  short of the wrist, and the forearm skin there is hidden under the sleeve, so one looked into an empty cuff; the hand
  base is wider than the cuff. Now `centreSleeves` moves each sleeve onto the bone line (box centre every 4 cm, eased in
  from the shoulder, only cloth within 12 cm of the arm) and `fitCuffs` stretches the forearm sleeve to 5 mm past the
  wrist, flares the cuff 6 mm clear of the hand base and has the cuff take its weights from the forearm (over the wrist
  the skin is all hand's, so the cuff would have been dropped with the uniform's own hands). Test: each cuff hangs on
  the forearm, reaches the wrist and is centred on it within 1.5 cm.
- **Fixed:** the hands read as white gloves: the texture's hands are 10 % lighter than its face and face the light.
  `body.json` skin `regions` scales the hands' colour ([0.86, 0.8, 0.8], blended by bone weight; `partColour` in
  `skin.js`, used by the bare and dressed figure). Rendered hands now (206,170,136) beside the face (180,148,121).
- **Kept simple:** no new cuff geometry or texture detail; form and colour only (user).
- **Next:** webbing per nation, chinstraps.

## 2026-12-05 (D7-2d uniforms checked against worn and museum photos)
- **Compared:** our five outfits (front, 3/4, side) next to photos on Wikimedia Commons, kept in scratch: British BD
  mannequin, Torås fort (File:Norwegian Army Uniform WW2 Liberation 1940s-50s British battledress Web ammo pouches Beret
  Haakon VII cap badge Anklets Boots Mannequin … Torås fort Tjøme Norway.jpg) and Arquebus museum (… Skottlandsbrigaden
  British battledress Brodie helmet NORGE sleeve patch mannequin (2023) IMG 5391.jpg); US M41 worn (File:M1941 Army Field
  Jacket.jpg) and museum (File:M1941 Jacket.jpg); German M40 (IWM, File:German Soldier WWII field uniform … Jamie Davies
  Flickr 2009-12-27.jpg; Bayeux, … Adam Jones 2024-05-05 Flickr.jpg); DAK tunic (Airborne-0380 … Fayetteville).
  Cloth colours sampled in boxes and white-balanced on a neutral patch (wall, ground); warm exhibit lighting (IWM,
  Fayetteville) left out. Leg widths measured at set heights on the worn M41 photo (scaled to 1.78 m).
- **Found / fixed:** the M41 jacket and BD blouse end at the belt (≈ 0.95 m), our German tunic skirt hangs to 0.78 m:
  a third cut at 0.97 m (`--split uniform=0.44,0.8,0.97`, 24 zones) lets US, BD and KD colour the skirt as trousers.
  BD trousers were red-brown: now the blouse's khaki serge (#6E5F44, photo #66583B–#766646); BD and KD boots black,
  anklets tan #957A44. US jacket olive #7A7350 → tan khaki #9A8566 (museum M41 #9C815F), trousers #6E5D42, leggings
  darker (#7A6D57, photo ≈ 1.1 × the trousers). German field grey matches; DAK not changed (only a warm-lit photo).
- **Kept:** leg widths are within 2.5 cm of the worn photo (mid-thigh 0.23 vs 0.21 m), so the breeches cut stays. The
  cloth renders at about half its hex under the bake light, as the face does, so ratios, not raw pixels, were matched.
- **Next:** webbing per nation (BD braces and basic pouches, US suspenders, German Y-straps in place of the CC0
  uniform's single cross strap), chinstraps.

## 2026-12-05 (D7-2e M1 turned round, DAK, lighter skin)
- **Fixed:** the M1 was on backwards (the side photo's visor is on the right). Re-traced, then placed from a worn
  profile (Commons File:Desfile cívico-militar de 7 de Setembro (21222293905).jpg): front rim 1 cm over the brow, visor
  3 cm ahead of the nose, the rim tilted 5° back beyond the bare shell's own slope; new `pitch` (rad, about the crown).
  The kit's ear sits higher than a real one, so the face was matched, not the ear.
- **Done:** `dak_tropical` outfit: the same M40 shell in sand #A8915E, faded olive tunic, tan trousers, canvas-and-leather
  lace boots (character-design §7.1).
- **Done:** skin lighter (the US, British and German soldiers are white): `tintOf` in `skin.js` scales the texture from
  its own face colour (`parts.skin.base` [155,103,73]) to the man's tone (`parts.skin.tone`, `variation.skin`, now
  light face colours); the uniform's own neck skin takes the same tone.
- **Next:** chinstraps, then webbing and kits per class.

## 2026-12-05 (D7-2e helmets from photos of the real ones)
- **Asked:** replace the built helmets with Sketchfab ones, or else rebuild them from four-view drawings. Sketchfab
  still answers 401 (no token). No dimensioned blueprints found online either, so the four views come from museum
  photos on Wikimedia Commons: side and front views (M1: M1helmetshell.jpg, Musée de l'Armée 2002.1615; M35/40:
  Dutch museum 050551; Brodie: Musée de l'Armée 2002.1882 side, Greek Mk II front). Photos stay in scratch.
- **Done:** scratch tracer: silhouette by flooding the plain background, rays from the dome centre out to the first
  exit (median over 9 rays drops rivets and specks), cut at the rim tip, 14 points, scaled to the measured length and
  width (M1 27.9 × 24.1 cm, NASM; Brodie 31.7 × 29.5 cm; M40 30 × 25.5 cm assumed). `headgearShell` now takes front,
  side and back profiles in metres and blends them by cos² / sin² (no `long`); the M40's side profile is its back one
  narrowed to the width (no clean front view); the Brodie's front and back are averaged.
- **Placed by the rim, not the crown:** at real size with the front rim at the brow the crown sits 4–6 cm over the hair
  (the kit's head is short from brow to crown); hidden under the shell.
- **Next:** chinstraps, then webbing and kits per class.

## 2026-12-05 (D7-2e helmets)
- **Done:** `headgear.js` `headgearShell`: a lathe from a front and a back profile (sides blend between them), oval by
  `long`, with an underside offset inward by the thickness and shaded dark. `dressedMesh` adds the outfit's headgear,
  rigid on its bone. Shapes in `data/art/outfits.json` `headgear` (+ schema): M1 (deep bowl, even rim), M40 (short
  visor, flared skirt over ears and neck), Brodie (shallow dome, wide flat brim); colours from character-design §7.
- **Checked:** the three silhouettes read apart at the 56 px map zoom and in the close-up. No free helmet meshes
  without a Sketchfab token, so the shells are built.
- **Next:** chinstraps, then webbing and kits per class (Y-straps, US cartridge belt, British P37 pouches).

## 2026-12-05 (D7-2d garments, military uniform)
- **Done:** looked for free WWII uniforms. Sketchfab has good CC-BY soldiers (a matched US Ranger and Wehrmacht pair,
  a British soldier) but downloads need an API token (not given). The only free download without one with real
  proportions is OpenGameArt "Rigged Lowpoly WW2 Soldier" (CC0): converted from FBX to a static glTF in scratch.
- **Done:** importer `--fit part=file.gltf`: an unrigged outfit is stretched to the body's height and arm span,
  centred, and each vertex takes the weights of the nearest body skin vertex; `--split` takes several heights (boot,
  trouser and jacket bands). The fantasy tunic, sleeves and trousers are gone; `male.json` 1.58 MB.
- **Done:** outfits rewritten on the uniform (18 zones: 6 colours × 3 bands; the armband zone takes the cloth
  colour). US and British drop the uniform's feet and wear the Quaternius boots; the jackboot shaft becomes leggings or
  anklets. Dressed mesh 59–70 ms.
- **Next:** CC-BY uniforms per nation if a Sketchfab token is added (environment Network secrets, api.sketchfab.com);
  else D7-2e helmets and webbing.

## 2026-12-05 (D7-2d garments, first pass)
- **Done:** free assets. Quaternius *Modular Character Outfits – Fantasy* (CC0, Standard, same 65-bone rig) supplies
  Peasant tunic / trousers / boots and Ranger long sleeves.
- **Done:** importer, now taking the body and garments in one run with one scale:
  - `--skip`: drops the outfit's own hands;
  - `--zones`: k-means colour zones, each vertex keeping its shade;
  - `--split`: boot shaft vs foot;
  - coverage: rays from 3 cm under the skin to 8 cm out mark the skin each garment covers.

  `data/art/figure/male.json` is now 1.66 MB.
- **Done:** `garment.js` `dressedMesh`, with `data/art/outfits.json` (+ schema) holding 4 outfits in character-design
  §7 colours. Each garment also has:
  - `covers`: bones whose skin it always hides;
  - `drop`: gloves;
  - per-outfit `drop`: the tunic's over-sleeves under long sleeves.

  Garments are posed on the built skeleton without the slimming. Dressed mesh builds in 66–84 ms.
- **Checked against period photos** (Commons: Signal Corps SC 190467, SC 192151-S, SC 196466; IWM B6049; Bundesarchiv
  101I-782-0023-09A; scratch only) and the CoH3 turnarounds.
  - Matches: hip-length jacket under the belt, trousers bloused into leggings at mid-calf (US) and into jackboots
    (German), anklets (British).
  - Missing: collars (the CC0 tunic has a laced slit neck), pockets, buttons, webbing.
  - Not checked: the German and British Normandy photos (Wikimedia rate limit).
- **Next:** collars and pockets, then D7-2e helmets (M1, M40, Brodie) and webbing.

## 2026-12-05 (D7-2c build, IK, variation)
- **Done:** `skin.js` adds the per-bone build scale. The §9 table now lives in `data/art/body.json`, and the trial's
  girths are reproduced: upper arm 13.5 → 10.3 cm, chest width 38.6 → 35.1 cm, calf depth 14.5 → 12.5 cm. Also added:
  - `manFor(look, seed)`: height ±3 cm, girth ±5 %, 5 skin and 5 hair tints;
  - `solveLimb`: two-bone IK with a pole, reaching a target to < 1 cm.

  A relaxed stand (collarbones dropped 12°, hands at the thighs by IK) has no shoulder peak. Mesh build takes 59–63 ms per
  figure, at the 60 ms budget.
- **Not done:** the silhouette gate was not re-run against the anatomy reference. It relies on the trial, whose girths
  match. The back-of-neck pinch has not been checked.
- **Next:** D7-2d garments (US M41, German M40, British BD / KD), checked against period photos.

## 2026-12-05 (D7-2b body import)
- **Done:** `tools/import-figure.js`, a glTF to `data/art/figure/male.json` importer (0.89 MB). It imports the Quaternius
  Superhero_Male with Hair_Buzzed, which together give:
  - 65 bones with rest heads and rotations;
  - 8,949 vertices with 4 weights each;
  - vertex colours sampled from the skin, eye and hair textures (PNG decoder in `tools/lib/png.js`);
  - a height of 1.75 m.

  `Mesh` takes optional vertex colours. `presentation/models/skin.js` does linear-blend skinning
  (`poseBones`, `skinMesh`, `figureMesh`). Part shading is in `data/art/body.json` (+ schema). Licence file sits beside
  the figure. Bind pose reproduces the import within 1 mm (test). The mesh builds in 49 ms; a 560 px view renders in
  ~100 ms.
- **Next:** D7-2c build (bone-scale table into body.json), neck, IK, per-man variation.
- **Blocked:** nothing.

## 2026-12-05 (D7-2 uniform colour codes)
- **Done:** `docs/character-design.md` §7 defines colour codes for 16 outfits:
  - helmet, top, bottom, legwear and boots, as hex with L*;
  - gear and accents.
  Helmets and tops are sampled from 31 coh3stats squad icons. Bottoms and boots come from the CoH3 turnarounds (British,
  Canadian / Indian, Gebirgsjäger, US rifleman). §3 faction table aligned; art-direction §2.4 points to it.
- **Found:** a realistic uniform's mean is L* 37–49 against grounds of 51–65. It clears 20 L* only on snow, or for the
  dark outfits on sand. The rim and contact shadow are therefore mandatory on every infantry sprite.
- **Next:** D7-2b body import.
- **Blocked:** nothing.

## 2026-12-05 (D7-2 character design; bone-scale trial)
- User: retune the free body by bone scale first; bust portrait yes; plan each faction's and class's look from
  professional concept art, balancing realism and readability like CoH3. New `docs/character-design.md`: references
  and what we take, the balance rules, detail tiers T1–T3, faction identity table, a look for every infantry squad and
  team-weapon crew of the four factions, cross-faction class markers, portrait spec. character-plan: decisions §7.3,
  §7.4 recorded, step D7-2i portraits. ArtStation pages refuse automated reads (403) and the CoH3 forum was down
  (503): the user's board and published CoH3 art-direction articles were the sources.
- Bone-scale trial (scratch prototype skinning the CC0 man): girths now an average man's (plan §9 table).
- Next: D7-2b body import.

## 2026-12-05 (D7-2 infantry rework plan)
- User: reuse the previous infantry model to find its flaws and plan an improved one from reference images (body and
  clothes clearly apart, class identifiable at a glance, a real person up close). v214 soldiers rendered close up and
  at map size; the CC0 base man rendered through our engine. `docs/character-plan.md` reworked: layers (CC0 rigged
  body, skinned garments, headgear, gear, weapon, pose), §8 v214 flaws → fixes, §9 base body, §10 rules from the
  references, §11 gates; steps D7-2b…h.
- Next: user decisions §7.3 (free retuned vs paid Regular body) and §7.4 (bust portrait on the unit card); then D7-2b.

## 2026-12-03 (D7-2b reset: procedural figure dropped)
- User: discard the human model and roll back; consider an existing model from the market. Removed `rig.js`, its test,
  `data/art/body.json`, `poses.json` and their schemas, and `Mesh.surface` (only the figure used it). Kept: the bake
  engine (D7-2a) with its 1.5 px inner edge, tanks. History stays in git (2678a83 … cab7a72).
- Candidate checked: Quaternius Universal Base Characters (free: Superhero male / female, ~14k tris, glTF) and Universal
  Animation Library (free: 43 clips incl. walk, jog, sprint, crouch, death, pistol), both CC0, same 65-bone skeleton;
  reachable from the container (itch.io). Next: user picks the model; then a glTF loader + skinning in the bake engine.

## 2026-12-03 (D7-2b face)
- User: make a human face, compared with the reference heads' outlines and core lines. Front, side and back of our head
  rendered at the reference's scale, outlines crossed over, feature lines (top, brow, eyes, nose base, mouth, chin, ear
  top / bottom) drawn across both; per-row extents within ~1 px (5 mm) after: skull 1.5 cm deeper, occiput and nape
  (the nape was 2 cm shallow), jaw angle 1 cm narrower, lower chin, lips forward, trapezius 1.5 cm lower at the neck.
  Face parts: brow, cheekbone, masseter, muzzle, jaw, ramus, chin, nose bridge / tip / wings, lips, mouth and eye-socket
  carves, eyes, ears. New `detail` in body.json: the head sphere meshed at 4 mm over the 1.5 cm body; across a 2 cm band
  the two meshes sink 3 mm under each other so neither cut edge shows; `Mesh.surface(…, nf)` takes normals from the
  unshifted field there (else a shading seam). Cost: ~1.4 s and ~51k triangles per pose (was 0.6 s).
- Next: D7-2c pose set and weapon anchors. Blocked: nothing. Not done: the reference's neck meets the shoulders ~3 cm
  lower in its head view than in its full-figure view; ours sits between.

## 2026-12-03 (D7-2b figure matched to an anatomy reference)
- User: overlay the reference's outline and match it. Front and side silhouettes of the user's reference measured row by
  row against ours (same scale and pose); body.json reshaped until within ~1.5 cm (trapezius, upper thorax and back,
  lats ending higher, obliques, flatter pectorals, gluteus, thighs, two calf heads, slimmer elbows and feet; chin,
  brow, ears, eye sockets, neck muscles, thumb; hips 0.1). New: `carve` parts (smooth subtraction). Voxel 1.5 cm
  (~0.6 s per pose). Walk contact frames: ankle 0.088, pelvis 0.875 (the shorter heel floated them). Remaining gap:
  the reference stands with its knees and calves ~1.5 cm further apart (stance, not shape).

## 2026-12-03 (D7-2b figure: one blended body)
- User: natural transitions between body parts, with the musculature in mind. `figure` now builds one signed-distance
  body (ellipsoid and tapered-capsule muscles: trapezius, deltoid, pectorals, latissimus, gluteus, quadriceps, calf…)
  smooth-blended per group; limbs blend into the torso only near their joints; `Mesh.surface` meshes it (surface nets,
  coarse-to-fine, ~0.6 s per pose). `sweep` removed (no users). Renderer: inner depth edges 1.5 px at any scale (they
  were 4.5 cm, which streaked close-ups; game bakes unchanged). Test: every pose is one connected surface.
- Next: D7-2c pose set and weapon anchors.

## 2026-12-03 (D7-2 plan; D7-2a bake engine, D7-2b figure)
- Plan `docs/character-plan.md` (skeleton, gear layers, 25 universal poses by handling class, ~35 small arms, ~30
  outfits). User: port v214's renderer, make the human more natural.
- D7-2a `bake.js`: v214's z-buffer renderer (shadow map, sky light, noise, dirt, AO, rim, ground shadow; outline dropped
  per art direction §4.1), Mesh primitives incl. sweep with round caps; D7-1 tank template moved onto it.
- D7-2b `rig.js`: skeleton (spine blend, two-bone IK), natural body volumes from `data/art/body.json`, poses in
  `data/art/poses.json` (ready, walk ×4). Checked: all targets reached, feet on the ground, 1.75 m; review sheet
  against the user's anatomy reference and v214's soldier.

## 2026-12-03 (D7 split; D7-1 bake rig)
- D6 paused by the user (British 74, DAK 63, US 56, Wehrmacht 7 %). D7 split into 6 (dev-plan §5).
- D7-1: `presentation/models` — mesh primitives, tank template from blueprint sizes, the map camera's projection with Bake
  Rig A, 24-direction hull / turret sprites cached at 32 px/m and scaled per zoom; `data/art/models.json` (M4A1 Sherman,
  Panzer IV H; paints per faction); the renderer draws modelled squads as sprites (others stay discs). Checked in Chromium:
  true scale (~0.84 hex Sherman), 8 directions, 4 paints, turret apart. Not yet: rim light / AO band, other templates.

## 2026-12-03 (power table: abilities, AT references; larger samples)
- 384-match confirm run; British recrew mortar out of production; duels for the power table throw grenades / anti-tank
  grenades / Panzerfausts (vehicles no longer look unkillable to infantry); power references include AT guns.
- Standing (192): British 74, DAK 63, US 56, Wehrmacht 7 %. Next: why the Wehrmacht loses in every variant.

## 2026-12-03 (plan steps 1, 3, 4, 5, user)
- Second-side start bonus (one-time, skirmish), reinforcing, AI machine guns (+ pins in the power table), DAK
  Panzergrenadiers to T1, AI holds a site's price only with a builder near. Missions 21/21 (a mission hold order keeps
  its guns as placed: the escort's MG 42 flank is part of its design).
- Report: British 96, US 63, DAK 31, Wehrmacht 10 %. Factions reorder with every AI change; the opening capture race
  and income snowball are constant. Next: the opening (HQ capturers, Wehrmacht) and income snowball; larger samples.

## 2026-12-03 (one British faction, user)
- British + British North Africa → `british`: CoH3 `british_africa` buildings, squads, doctrines, research, plus the Italy
  squads with no Africa version (2-pdr, Valentine); `production.json` `races` / `exclude` (tools/coh3/production.js);
  save migration v1 → v2; menu, colours, self-play four factions; Hold the Village on Africa squads.
- Report (149 matches): DAK 94 %, US 60 %, Wehrmacht 31 %, British 15 %; first mover 72 % of 32 mirrors (was 59–66 % with
  tiers: check whether building tiers gave the first mover an edge).

## 2026-12-03 (D6: tech tiers)
- **Done (user request):** skirmish tier buildings start as sites engineers build (CoH3 price, build time in turns, tier
  order); AI buys a builder, keeps back the next site's price while income pays it within 3 turns, one site per building;
  HQs make the CoH3 tier-0 squads. No support upgrades; production stays instant (user, 2026-12-03).
- **Standing:** DAK 94 %, US 69 %, Wehrmacht 40 %, British 25 %, British Africa 21 % — the opening roster decides.
- **Next:** tier-0 / T1 prices so every faction's first line squad arrives at a like time and price.

## 2026-12-02 (D6: fair play)
- **Done:** the first-move advantage was a west-side advantage (swap the turn order: the west still won 14/20; swap the
  sides: it followed the west). Causes: sight-line ties broken by a fixed nudge, produced units facing east on both sides,
  AI tie-breaks in compass order (spawn hex, path order, goal list order). Fixed so the game is the same on both halves
  of a mirrored map (mirror-probe: 50/50 identical AI turns; test). Twin centre VPs. First mover now 46 % (78 mirrors).
  Scott accuracy import bug (= Stummel). Power table over three ranges (tank hunters overrated). Escorted unit moves after
  its escorts (the escort mission depended on a tie-break).
- **Standing:** US 84 %, Wehrmacht 60 %, AK 53 %, British Africa 27 %, British 26 % (`docs/balance-log.md`).
- **Open:** why the US leads (not power per cost: alike across factions; early Stuart vs Humber openings?); the importer's
  two accuracy models for scatter weapons (mortars trade 4–9×); legacy maps skirmish / faymonville are not symmetric.

## 2026-12-01 (D6 balance, in progress)
- **Done:** D6 split into 5 (dev-plan §5). Measurement: AI production by role fit, best first across buildings, capture
  value, mixed army, √price, save for the best unit (save_ratio); AI targets squads on points; self-play mirrors and
  damage taken / exchange. Causes found and fixed: (1) maps — the VP was a hex nearer one HQ (greybox 86 % / test32 75 %
  for that side); centred, the first mover wins 45–48 %; `build:data` warns on unfair points; (2) production slots —
  factions lost buildings on maps with other tier slots; slot_fallback; (3) cheapest squads decide by numbers in a turn
  game — Pioneers 125 → 180 MP, capture capped ~0.6 per 100 MP (Scouts, Captain, Officer); `docs/balance-log.md`.
- **Then:** the AI buys by simulated combat power (`data/generated/power.json` from the duel report, both directions;
  √(fire × life) / price), capturers first in capture mode (vehicle-only armies parked on points: 52 % of matches hit the
  turn limit), units that cannot capture hunt enemies, weapon abilities (grenades, AT grenades, satchels) in attacks; no
  saving in missions (save_ratio had lost Hold the Village in every seed; test added). Report: 221 matches, US 89 %,
  AK 56 %, British 43 %, Wehrmacht 33 %, British Africa 30 %, 31 squads flagged (`docs/balance-log.md`).
- **Correction:** "first mover 45–48 %" does not reproduce at its commit (70 % of 40 mirrors there; 74 % now, test32
  17/18). The first move is open again.
- **Open:** first-move advantage (rule-side: tried before with the wrong baseline); indirect fire never countered by the
  AI; US / British anti-tank grenades need research the AI does not buy; then per-squad overrides (D6-4).

## 2026-12-01 (D5-4, D5-5: AI against AI; D5 done)
- **Done:** `tools/greybox/selfplay.js` (selfplayMatch, squadStats: cost-weighted win rate, damage per 100 cost; report)
  + test. First run: Afrikakorps 1/32 — the AI bought medical trucks and officers; production now buys only armed units
  and nothing under `save_share` (0.5) of the building's dearest armed unit; self-play starts with no placed units.
  Re-run (101 matches): 0 errors, 0 invariants, 37 ms per side turn; AI as the mission player 21/21; factions Wehrmacht
  84 %, British 75 %, US 40 %, British Africa 33 %, Afrikakorps 16 %; blue (first move) 65 %; 13 squads above 60 %.
  380 tests.
- **Next:** D6 balance (split into tasks first): first move, faction gaps, the flagged squads, AI ability use.

## 2026-12-01 (D5-1 to D5-3: computer player)
- **Done:** D5 split into 5 (dev-plan §5). `logic/ai`: aiTurn (generator: production, units front first, EndTurn),
  unitCommand (retreat, attack by expected loss × value, team weapon turn / emplace, move by progress / cover / threat /
  can fire, hold), goalsOf / goalOf, mustReach (escorted unit moves first); seen enemies only (vision, cached per state);
  `data/balance/ai.json` + schema. Mission groups (schema, compile checks, mission.groups / members, spawn joins a group,
  trigger { group, order }, orderOf). game.js: computer sides (mission enemy, skirmish `?ai=red`, kept in save meta),
  played one command at a time with playback, input waits; fixed the D4-5 regression where a mission's turn events
  skipped playback (animator.push was tied to the wrong if). Menu: red by computer / second player. missions.js: player
  side greybox or AI, seeds; AI as player completes all three missions (3 seeds). AI vs AI 15 turns on test32: 0 refused
  commands, ~0.3 s a turn. 379 tests.
- **Next:** D5-4 AI vs AI tool (100 matches), D5-5 gate report.

## 2026-11-30 (D4-5 test missions; D4 done)
- **Done:** missions test_hold (British, waves by trigger) and test_escort (US, hidden objective by an area trigger);
  greybox player takes `targets` (mission goals: move toward them first, fire after); `tools/greybox/missions.js`
  (deploy, play, passing enemy) → reports/greybox/missions.md: all three won (2★, 2★, 3★), 0 invariants, seeds 1–3;
  test in tests/tools; game.js: a mission's enemy passes its turns (until D5), no curtain in missions. 373 tests.
- **Next:** D5 AI (group orders from mission data, tactical scoring, AI vs AI tool).

## 2026-11-30 (D4-4 mission screens)
- **Done:** ui/mission.js (objectiveLines, briefingModel, objectivesModel); menu Missions list + async briefing (loads
  the mission json); HUD objectives panel (foldable) and result stars + objectives; game.js toasts for MissionMessage /
  ObjectiveChanged (a toast now stays until the next game action, not cleared by curtain or playback taps); save meta
  names the mission. 372 tests.
- **Next:** D4-5 three test missions (reach, hold, escort) played end to end.

## 2026-11-30 (D4-3 deployment)
- **Done:** `mission.deploying` (set when the player side has allowed + deploy), Deploy route (side null, undoable),
  validateDeploy / deploy / endDeployment (StartMatch ends it); controller deploy tray + place mode; HUD shows the budget
  and "Deployment"; boot `?mission=<id>`; mission mode: no HQ base income, no upkeep. test_reach has a budget, an allowed
  list and the west zone. 371 tests.
- **Next:** D4-4 screens (mission select, briefing, objectives panel, messages, result with stars).

## 2026-11-30 (D4-1, D4-2 missions)
- **Done:** D4 split into 5 tasks (dev-plan §5). Mission data format + schema, `build:data` compiles and checks missions
  (`buildMissions`, `data/generated/missions/` + index), game data loads `missions` (and no longer loads the maps index as
  a map). `logic/mission`: compileMission, startMission, missionTick (phase `mission` after capture), missionStars;
  victory exports endMatch and leaves mission mode alone; events ObjectiveChanged, MissionMessage. Test mission
  `test_reach`. 368 tests.
- **Next:** D4-3 deployment phase.

## 2026-11-30 (construction fix; D3 passed)
- **Done:** user report: buildings never finished. The work needed a manual Build { site } every turn (a tray tile named
  only after the structure). Now the site's turn start (UNIT_TURN_START life hook, `build.hasBuilder`) adds the work while
  a builder is within 2 hexes; Build { site } and the work tile removed; `steps.finishSite` shared. CoH3 "!" name
  prefixes stripped (en.json, seed tool). User: the web test passed — D3 done. 362 tests.
- **Next:** D4.

## 2026-11-30 (D3-6 gate prep)
- **Done:** `npm run build:web` (tools/build-web.js → dist/web, service worker precaches every file), GitHub Pages
  workflow, greybox player split into tools/greybox/player.js (browser-usable), `tools/greybox/phone.js` rehearsal on an
  emulated Pixel 7 (CPU ×4, 4G, gzip): load 2.4 s, frame work 1.2 / 2.2 ms (median / p95), 40 turns and 758 commands
  through the real page with 0 errors, 0 broken invariants, offline reload works; no result by turn 41 on test32 (the
  result screen was checked in D3-5). Headless frame interval 33 ms is software compositing, not the phone. British
  North Africa added to the setup menu and colours. 361 tests.
- **Next:** the developer's real-phone match (`docs/d3-gate.md`); then D4.

## 2026-11-30 (D3-5 screens)
- **Done:** ui/menu.js (title, main, skirmish setup, load, settings), ui/settings.js (withDefaults, mountSettings),
  ui/result.js (result + AAR); HUD pause menu (≡ / Esc) and result plate; app/menu.js bootMenu; game.html picks menu
  or battle by URL (?map= / ?resume=); boot.js resume from a save slot; game.js autosave after every command, manual
  save, settings applied (speed, reduce motion, colours), result on MatchEnded; maps index from build:data; PWA
  (manifest, network-first service worker, icons). 360 tests.
- **Next:** D3-6 gate (phone match, usability check).

## 2026-11-30 (D3-4 playback)
- **Done:** `presentation/animation` createAnimator (Moved, Fired as one shot per volley, UnitDestroyed ghosts; step(ms),
  speed, skip, focus); renderer draws its frame (interpolated units, fading ghosts, shot streak); board follow / restore;
  game.js routes intents through a gate (input waits while playing, curtain eats taps), drives the player with
  services/clock, collects events per side for the curtain (ui/curtain.js). 358 tests.
- **Next:** D3-5 screens (title, menu, skirmish setup, pause, settings, result, AAR; autosave / resume; PWA).

## 2026-11-28 (banners, production, smooth camera)
- **Done:** banners one size at every zoom (renderer `bannerPx`, no declutter); Produce refreshes the new unit's budget
  (SPEC §3 changed: acts at once); board eases the shown camera toward the controller's (yaw and zoom), keeping the
  screen middle on the same ground point (renderer toGround / fromGround); twist and pinch continuous; while gliding the
  terrain is drawn on screen only, fog tinted into it, and the canvas only grows. Glide: 60 fps unthrottled; ~30 fps at
  CPU ×4 in headless software raster (phone GPU untested). 354 tests.

## 2026-11-28 (D3-3e flow)
- **Done:** controller intents longPress (ui.inspect), back, rotate, tapButton undo, canUndo(); input long press (450 ms),
  twist, contextmenu off, attachKeys; HUD combat preview panel (ui/preview.js), undo button, inspect card (enemy expanded
  read-only, terrain card), terrain names in i18n; game.js keys and Android back (popstate). 353 tests.
- **Next:** D3-4 playback (animation player, enemy-turn camera, speed / skip, turn curtain).

## 2026-11-28 (D3-3d banners: 3:4)
- **Done:** shield 3:4, class icon smaller to fit, move number at 80 %, men alive black on a white circle. Bottom point 120°. Move number at the men-count size, bigger class icon, top corner badges below the HP line, corner badges shifted
  outward (still touching the shield). Men circle ringed in black; set-up / cover / action icons larger, outside the shield,
  no circle, black outline; HP track, circles and ring opaque (only the shield body is see-through); spent units grey icon. Side icons overlap the shield edge;
  men circle further out; cover is one shield coloured green heavy / yellow light / red negative, none without cover. Kit marks larger, below the banner
  (outside); top-right set-up icon removed (set up / setting up joins the status row, packed shows nothing); action icon nearer the middle.
  Bottom-right shows the most urgent engagement state (retreat, pinned, suppressed, reload, fired, overwatch); those left the top row. Morale signs as in CoH3 (yellow / red
  inverted triangle with "!", red down arrow with white "!"). Point 130°, move number
  at the very bottom, class icon larger and centred between the HP line and the move number.

## 2026-11-28 (D3-3d banners: shield kept)
- **Done:** user picked the shield; plate / medallion and `?banner=` removed. Shield 3:5, one pointed bottom, no outlines,
  dark parts at 78 % opacity, move number ×1.6, status icons ×1.5. `presentation/render/colours.js`: FACTION_COLOURS,
  setFactionColour, teamColour (mirror-match fallback); map, banners and HUD `--side-*` use it; `window.game.setFactionColour`.
- **Next:** D3-3e.

## 2026-11-28 (D3-3d banners)
- **Done:** `presentation/render/banner.js` (bannerModel from state + drawBanner, vector class / status icons as Path2D),
  styles A shield / B plate / C medallion behind `?banner=`; HP is one continuous line. Frame time test32 p95 1.1 ms, 4.0 ms
  at CPU ×4. Transport passenger count and the "inside" mark were dropped from the banner (not in the new layout).
- **Next:** user picks a style (remove the other two); then D3-3e.

## 2026-11-28 (D3 start, D3-1 services)
- **Done:** D3 split into 6 tasks (dev-plan §5). D3-1: services clock, storage, save (version, migration, slots), i18n.
  334 tests. Decision: render on Canvas 2D first (no dependency); PixiJS only if the phone misses 60 fps on 32×24.
- **Next:** D3-2 renderer.

## 2026-11-28 (D3-3d map UI)
- **Done:** controller highlights add fog / hidden / path / los / cover (vision and reach cached per immutable state);
  renderer: overlay shapes (art direction §3.1), fog layer (cached), banners (HP segments, marks, rank, zoom declutter),
  path pips, sight line, cover glyph. Frame time on test32: p95 1.0 ms, 4.2 ms at CPU ×4. 343 tests.
- **Next:** D3-3e flow (combat preview panel, undo, long-press info, gestures).

## 2026-11-28 (arc rule, drag to rotate, v214 ranges)
- **Done (user rules):** `combat.arcOf` + balance `weapon_arcs_deg` (MG teams 120, AT teams 60, fixed vehicle guns 60, else
  360) used by weaponReach, overwatch and the highlight; turn stage (controller `turn` mode, `dragHex` intent from input,
  touch-action none while turning, confirm / cancel tiles); ranges: no +1 for heavy-weapon teams / emplacements
  (importer, scale.json), indirect caps to v214 (mortar 10, light 10, SPG 14, rockets 12, heavy 15, assault 6), four
  per-unit overrides → 57 of 59 v214 units match. Re-imported 4 factions; autoplay clean. 341 tests.
- **Then:** indirect fire exempt from arcs (arcOf); short-barrelled SPGs / assault tanks (Brummbär, Stummel, Scott, M3 GMC,
  Semovente) in the assault class with `no_min_range` (minimum 0), cap 10; towed field guns and mortars keep theirs. 342 tests.

## 2026-11-28 (two-level tray, summaries, arcs)
- **Done (user request):** tray in two levels (controller items carry `cat`, `ui.trayCat`, category / back tiles; rotation
  tiles send Turn in one tap, arrows turned to the screen); no count lines on tiles; `presentation/ui/summary.js` (role,
  vs infantry / armour ratings, best range band) replaces weapon tables in the card and tray detail; firing-arc highlight
  (controller `highlights().arc`, renderer yellow outline). 340 tests.
- **Found:** infantry rifles carry CoH3's 180° arc and the rules apply it, so squads show an arc too.

## 2026-11-28 (D3-3c tile tray)
- **Done:** studied the v214 tray (screenshots of the built game; `0280_16_ui-panels-hud.js` tileOf, `0240_12` build menu):
  one strip of 60 px tiles, groups with separators and coloured bottom edges, cost badge, two-tap with a preview.
  Controller `actions()` now returns structured items (group, kind, ref, cost, sub, why, targeted, locked) and
  `pickButton` (two-tap); `presentation/ui/tray.js` (tiles + detail); production and research moved from the building
  card into the tray; mode hints removed (SPEC §8: no instructional text). 339 tests.
- **Next:** D3-3d map UI (overlay shapes, banners, path pips, LOS, cover preview, fog).

## 2026-11-28 (D3-3b card, building panel, sheets)
- **Done:** `presentation/ui/card.js` (unit card collapsed / expanded, enemy card, building panel, income / VP sheets),
  HUD drawing, controller `card` and `sheet:*` toggles, `economy.incomeSources` (grossIncome sums it), ui / reason /
  crit text (en / ko). Checked on an iPhone 13 landscape viewport. 338 tests.
- **Found:** some unit names have no Korean (and a few no English) text yet; the card shows the id made readable.
- **Next:** D3-3c action tray (icons, costs, cooldown rings, locks, more sheet, refusal reasons).

## 2026-11-28 (D3-3a HUD shell)
- **Done:** `presentation/ui` (hudModel + mountHud, hud.css tokens), `game.html` + `src/app/game.js`, shared
  `src/app/boot.js` (startMatch, mountBoard with centreOn) for both pages, `economy.netIncome`, controller `next` and start
  zoom (phones: hex 48 dp), side colours in the renderer, ui.* text (en / ko), serve.js serves CSS. Checked in headless
  Chromium as iPhone 13 landscape / portrait. 335 tests.
- **Next:** D3-3b top bar details and the expanded unit card / building panel.

## 2026-11-28 (UI / UX plan)
- **Done:** `docs/ui-ux-plan.md`: principles, screen map, battle layout (dp), unit card / tray / building panel, UI modes,
  gestures and keys, feedback, text, errors, onboarding, settings, accessibility, usability tests, D3-3a–e task split,
  defaults chosen.
- **Next:** D3-3a HUD shell.

## 2026-11-28 (art direction)
- **Done:** `docs/art-direction.md` (art bible): locked camera / pipeline / references (CoH3 mood, Into the Breach
  readability), 3-tier value budget, theatre palettes, side vs faction colours, redundant state encoding, bake rig,
  24 vehicle directions, budgets, UI / type / touch, validation gate. SPEC §8–9 updated.
- **Next:** D3-3 HUD (applies §3.1 shapes, §2.4 side colours, §6.4 phone zoom).
- **Revised (user):** units at true scale — every squad member drawn, vehicles at blueprint dimensions (§4.2); new §11
  seamless hex terrain (world-space painting, edge-midpoint roads / streams, honeycomb hiding, terraces).

## 2026-11-28 (D3-2 renderer)
- **Done:** greybox view moved to `presentation/render` (`createRenderer`), terrain pass cached offscreen (redrawn when map
  changes or camera changes), overlays / units per frame; greybox keeps `debugText`. `data/maps/test32` (32×24, mirrored,
  12 units a side). `tools/greybox/fps.js` → `reports/greybox/fps.md`: mean 2.0 ms, p95 3.4 ms; CPU ×4: mean 7.5, p95 12.5
  ms (under 16.7). Canvas 2D kept; PixiJS not needed so far (the real phone still decides, D3-6).
- **Next:** D3-3 HUD.

## 2026-11-28 (interaction phases, resupply)
- **Done:** controller `ui.mode` + `highlights()`; greybox draws move (green), blue, target (red), area (orange) tiles and
  B / S icons; boarding by tap, passenger exit tiles. Resupply (combat/supply.js, `Resupply` route, HQ restock,
  ammo.json supply); autoplay resupplies. `window.greybox` handle for browser checks. 329 tests.

## 2026-11-28 (production rebuild, smoke)
- **Done:** tier buildings rebuild (terrain.json rebuild rules: 200 MP / 20 fuel, 2 turns; T3 300 / 60, 3 turns), greybox
  and autoplay rebuild. Smoke: 48 CoH3 smoke abilities (`ability.json` group smoke), `terrain` smoke overlay, sight blocked
  through / into / out of smoke, greybox draws it. 324 tests.
- **Next:** buffs / toggles (CoH3 state trees: need a readable source), off-map strikes, craters; real-phone check (G-6), D3.

## 2026-11-28 (doctrines)
- **Done:** `tools/coh3/doctrines.js` → `data/rules/doctrines.json` (43 battlegroups; doctrine units placed by the CoH3 ids
  the battlegroup names, 4 by hand; all battlegroup upgrades); `ChooseDoctrine` (economy); greybox; autoplay. 322 tests.
- **Next:** smoke and buffs (abilities not built), production building rebuild, D3.

## 2026-11-28 (research)
- **Done:** `tools/coh3/research.js` → `data/rules/research.json` (15 items: CoH3 research upgrades that abilities / kits
  require, from each building's upgrade_ext; research units at recommended half price / 2 turns); economy research
  (`Research` route, tick in the income phase, unlocks open abilities, kits, units, conversions); greybox; autoplay. 320 tests.
- **Next:** doctrines (battlegroups) for the doctrine units / conversions and the 27 battlegroup upgrades.

## 2026-11-28 (abilities)
- **Done:** importer `convertAbility` → `ability.json` (new unit-data kind, schema): 125 CoH3 abilities that fire a weapon
  with known shells; `logic/skills` (cooldowns, requirements, cost, the ability weapon); `UseSkill` route; combat fires an
  ability's weapons at a hex or a unit (`resolveAttack(…, use)`); greybox ability buttons; autoplay uses abilities.
  317 tests.
- **Not built:** buffs / toggles / passives (state trees), smoke, off-map strikes, barrages without published shells,
  ability names in i18n.
- **Next:** research (unlocks for ability requirements, doctrine / research lists) — needs the user's numbers.

## 2026-11-28 (fortified positions, paradrop, slots)
- **Done:** carried team weapons take 1 slot. Importer: build-menu positions with a CoH3 hold but no squad (fighting
  positions, bunker_ger, fighting_nest_ger …) become one-entity structure squads; trait `paradrop` from CoH3 paradrop call-ins
  (icon names the squad; `roster.paradrop` for the rest). `Build` command (`logic/build`, lifecycle `CONSTRUCTING`,
  `timers.build`); paradrop squads land anywhere. Autoplay garrisons, rides, unloads, builds and paradrops: 12 matches, no
  error. 313 tests.
- **Next:** ability import + `logic/skills`.

## 2026-11-28 (garrisons and transports)
- **Done:** importer reads CoH3 `hold_ext` into ebps `hold` (slots, heavy_weapons, survive_share) for transports and
  positions (num_slots ≥ 1000 rule leaves out tanks' tiny holds); `logic/transport` (location FSM, capacity, enter, exit,
  unload, stranded passengers); Garrison / Board / Exit / Unload commands; passengers ride with the vehicle; garrisoned units
  fire all round; greybox buttons and counts. 309 tests.
- **Next:** ability import + `logic/skills`.

## 2026-11-28 (autoplay 1v1s, weapon kits)
- **Done:** `tools/greybox/autoplay.js`: 12 whole capture 1v1s over 6 faction pairs by a scripted player, commands only:
  all end by tickets in 19–34 turns, no error, no invariant break. Found: roster clone never applied (free Australian supply
  truck, spammed) — fixed. Weapon kits: `Upgrade` command (CoH3 squad upgrades: cost, limit, requirements via
  `teams[t].unlocks`), one model fires the kit's weapon; greybox lists upgrades (`?unlock=all` for testing). 302 tests.
- **Not built (asked to test):** garrison / transport (load, carry, unload) — `logic/transport`; unit abilities —
  `logic/skills`, ability data not imported; research / doctrines (fill `unlocks`).
- **Next:** transport and garrison, then abilities (needs the ability import).
- **Blocked:** nothing.

## 2026-11-28 (greybox production and conversion, greybox map)
- **Done:** new map `data/maps/greybox` (from scratch, mirrored: HQ and every tier slot per side, VP / fuel / munition
  points, forest, bush, a raised hill, houses); the greybox opens it by default. Controller: tap an own HQ / tier building
  → its base units as buttons → tap a free hex beside it to produce; a selected unit lists its conversions (locked ones
  with the reason). Checked in Chromium. 298 tests.
- **Next:** G-6 on a real phone (pinch, Safari) and the data-review sign-off; then D3.
- **Blocked:** a real phone.

## 2026-11-28 (G-5 data fixes, camera, phone check)
- **Done:** ammo ×1.5; roles from CoH3 squad types (bazooka / AT squads, snipers, transports, HE support vehicles);
  spawn-granted weapons from coh3stats as squad `loadout_weapons` (bazooka team, Panzerjäger, Guards N. Africa,
  Stormtroopers …); splash cap −1 = whole squad (was no splash); zero-accuracy direct guns hit by scatter; recorded reasons
  for 20 squads (`data/balance/greybox.json` exceptions): 3 left flagged (Guards Italy loadout, Indian infantry, Brummbär
  as heavy artillery). Camera turn (60° steps) and zoom (buttons, wheel, pinch) with the angle fixed. Phone check in
  Chromium emulation (Pixel 7, iPhone 13, CPU ×4): load 0.4–0.5 s, redraw 15–21 ms on skirmish, 110 ms on Faymonville
  48×48; touch tap selects. 296 tests.
- Then: the last 3 flags — Brummbär as an `assault` indirect class (every turn, no spread: kills infantry in 2 turns),
  Guards (Italy) bazookas from a hand loadout (`data/rules/roster.json` loadout), Indian support infantry recorded. 0 flagged.
- **Next:** production / conversion in the greybox; a real-phone check (pinch, Safari).
- **Blocked:** a real phone and Safari are not available here.

## 2026-11-28 (quarter view)
- **Done:** greybox camera is a quarter view: map turned 45°, seen from 35° above the ground, raised hexes lifted with front
  faces, upright unit tokens with shadows, back-to-front drawing, taps mapped through the same projection (SPEC §9).
  Checked in Chromium. 293 tests.
- **Next:** G-5 decisions, G-6 phone check.
- **Blocked:** nothing.

## 2026-11-28 (G-2, G-3: greybox view)
- **Done:** `greybox.html` + `src/app/greybox.js` (fetches the game files listed by `services/data gameFiles`, starts a
  1v1 on a map), `presentation/input` (taps), `presentation/controller` (select, two-tap move / attack, end turn, emplace,
  pack, hold, retreat; refusals shown), `presentation/greybox` (Canvas 2D grey hexes, team discs with kind letter and HP,
  points, reachable hexes; debug panel with state axes, budget, weapons, attack preview). `node tools/greybox/serve.js`
  serves it (also to a phone on the same network). Checked in Chromium: select, move, end turn, no errors. 293 tests.
- **Next:** G-5 decisions (roles, ammo), G-6 phone check and playing 1v1s by faction pair; production / conversion
  buttons in the greybox.
- **Blocked:** the phone check needs the developer's phone.

## 2026-11-28 (G-4: time-to-kill report)
- **Done:** `tools/greybox/report.js` duels every armed squad (217) against 8 reference targets with the rules engine
  (200 seeds, 20 turns, mid-band range, open ground) → `reports/greybox/ttk.md`; criteria `data/balance/greybox.json`
  (TTK per role, time to pin for suppression). Shared loader `tools/lib/game-data.js`. 33 squads flagged. 290 tests.
- **Found:** ammo runs out in 140 of 217 squads' 20-turn duels (`data/balance/ammo.json` looks small); many flags are
  importer role guesses (transports / recon vehicles as suppression, assault guns as all-round, bazooka team, officers,
  scouts, snipers as anti-infantry); 105 mm guns and the Stummel do not kill infantry within 20 turns.
- **Next:** decide roles / ammo (G-5); greybox view (G-2, G-3).
- **Blocked:** nothing.

## 2026-11-28 (G-1: all four factions imported)
- **Done:** `import.js <faction> --all` imports every roster squad: 287 squads (US 72, Wehrmacht 66, DAK 52, British 97).
  The importer skips CoH3 placeholder weapons, drops weapon links nothing imported, leaves out squads whose records fail
  their profile (9, reported) and their orphan entities; veterancy is optional for squads; recrewable vehicle variants are
  out of the roster; identical records shared by two factions are fine. English names seeded (+627). New gate test
  `tests/integration/all-units.test.js`: every squad is created, moves, fires and dies. 288 tests.
- **Next:** G-4 TTK report (`tools/greybox/report.js`, `data/balance/greybox.json`), then the greybox view (G-2, G-3).
- **Blocked:** 48 squads cannot fire until barrages / abilities exist; Korean text for 1409 keys.

## 2026-11-28 (production per faction, three unlock kinds)
- **Done:** `production.json` per faction; each building's units are base / doctrine / research (doctrine = CoH3 call-ins
  and coh3stats-only battlegroup units, doctrine conversions; research = heroes, heavy armour, pricier variants, research
  conversions); HQ only base engineers and recon; conversions carry `unlock` and the CoH3 battlegroup. Report by faction →
  building. 287 tests.
- **Next:** stage G; doctrines and research need a design and numbers.
- **Blocked:** nothing.

## 2026-11-28 (production by tier)
- **Done:** map production types are tier slots (`hq`, `t1`–`t3`, branches `t2a` …) per faction; no doctrine buildings;
  the HQ makes only engineers and recon; non-production units placed by CoH3 tier tag, then resemblance; research-locked
  conversion targets locked in production too (Sturmpioneer, 251/16). `reports/production.md` regenerated. 288 tests.
- **Next:** stage G.
- **Blocked:** nothing.

## 2026-11-28 (decisions on the status report)
- **Done:** pinned units no counter fire; retreat arrival at turn start keeps the action; recrew any squad size; capture
  = sum of squads' CoH3 capture rates (steps separate); building classes; tier buildings 1000 / 1375, HQ 2000 HP, armour 35
  (a Sherman needs 8 / 11 / 16 hits, tested). 285 tests.
  Then the remaining open items with my values: neutral buildings 625 / 1000 / 1375 / 2000 HP, armour 35; explosives at
  full damage on map features; Crusader III 45 munitions; M29 Weasel in the US Tier 2 building. 286 tests.
- **Next:** stage G; research needs numbers.
- **Blocked:** nothing.

## 2026-11-26 (buildings destructible, HQ rebuild, status report)
- **Done:** every building destructible in every mode (HQ 3000, production buildings 1500 / 2000 HP, CoH3); map production
  buildings compiled as structures; a destroyed HQ stops base income, HQ production and its supply link; `Rebuild` of the
  HQ by engineers (`logic/build`). Capture mode still won by tickets. Status report `docs/reviews/status-2026-11-26.md`.
  282 tests.
- **Next:** decisions in the status report; stage G.
- **Blocked:** nothing.

## 2026-11-26 (annihilation HQ, conversions)
- **Done:** annihilation is won by destroying the enemy HQ or eliminating every enemy unit (HQ capture and "cannot deploy"
  dropped; HQ destructible in annihilation mode only). `Convert` command and `data/rules/conversions.json` (23 CoH3 field
  conversions; battlegroup / global ones need research); conversion-only squads left out of production. 279 tests.
- **Next:** stage G; research and the weapon-upgrade system need numbers and a design.
- **Blocked:** nothing.

## 2026-11-26 (D2-9, D2 exit gate)
- **Done:** production rules (non-production units produced directly, research only for high tier, support vehicles in
  Tier 2); v214 maps recorded as reference only. D2-9 `logic/victory`: Victory Meter (VP-lead bleed, momentum, parity
  tiebreak), annihilation (no units + cannot deploy, round cap), `data/balance/victory.json`; the victory slot of the turn
  start. D2 exit gate: `tests/integration/match.test.js` plays an annihilation and a capture match to the end through
  `store.dispatch` only. 275 tests.
- **Next:** stage G (greybox); decide when to build `logic/build`, research and the annihilation HQ.
- **Blocked:** nothing.

## 2026-11-26 (rule decisions, D2-8)
- **Done:** decisions: vehicles never abandoned or captured (ABANDONED removed), crewless guns are targets for every side
  (wreck at 0 HP, no XP), reload timers block fire and counter fire, pickups limited to upgrade / slot weapons (not built).
  D2-8: `logic/capture` (strength ticks, contest, sector supply), `logic/economy` (income, upkeep, `Produce`),
  `data/balance/economy.json`, `data/rules/production.json`. 263 tests.
  Follow-up: capture per squad, map point yield override, production generated from CoH3 spawner data
  (`tools/coh3/production.js`), HQ produces, population cap 300. Then: non-production units produced directly, research
  only for high-tier units, support vehicles in Tier 2. 269 tests.
- **Next:** decide when to build `logic/build`; D2-9 victory and the full-match integration test.
- **Blocked:** `logic/build` waits for the build-menu entities (stage G import).

## 2026-11-26 (D2-7 turn flow, reactions, recrew)
- **Done:** turn phases in `logic/commands/phases.js` (per-unit hooks in axis order, SPEC §2 side phases with empty slots for
  strikes / capture / victory / income), `EndTurn` and `StartMatch` commands, match clock in `logic/turn`; counter fire
  (one per enemy turn, armed at the enemy turn start, vetoed like a command named `Counter`); MG overwatch (`Hold`, move
  hook, stop on death / pin, no undo after a reaction); engaged (status) and turret return (movement); crew shock cleared
  after the turn it cost; `Recrew` (team weapons, own or enemy), `Abandon` (crew becomes its own unit beside the gun; a
  crew without its gun fights with small arms), `ClearWreck` (engineer role, `clear_turns`). New `data/balance/turn.json`,
  wreck `clear_turns` and `wreck_clearing` in `data/rules/terrain.json`. Unit fields: `engaged` (status), `sbps` owned by
  lifecycle. 247 tests.
- **Next:** D2-8 `logic/capture`, `logic/economy`, `logic/build`.
- **Blocked:** nothing; open questions in `docs/handover.md` §5.

## 2026-11-26 (D2-1 … D2-6, map design)
- **Done:** D2-1 `logic/hex`, `services/rng`; D2-2 `fsm`, `events`, `state`, `commands`, `store`, `services/data indexUnits`;
  D2-3 `movement` + action budget (`data/rules/terrain.json`, `data/balance/movement.json`); D2-4 `vision` (sight lines,
  concealment, cover per shot); D2-5 `combat` (preview = resolve, checked over 300 seeds); D2-6 `crew`, `status`
  (suppression, retreat, veterancy), `lifecycle` deaths and criticals. Attack / Move / Turn / Emplace / Pack / Retreat
  routes. 187 tests.
- **Proposal:** `docs/map-design.md` — map audit (ground and objects are split in the rules, but map objects have no
  identity or state, buildings are terrain, static map and match changes are mixed); linear obstacles as polylines
  compiled to hex edges (candidate B); map layers and a new `logic/terrain` folder.
- **Next:** decisions in `docs/map-design.md` §4; then D2-7 (turn order, counter fire, MG overwatch, recrew).
- **Blocked:** waiting for the map decisions.

## 2026-11-26 (D2 readiness fixes 1–7)
- **Done:** (1) data layers: importer writes `data/base`, designers override in `data/units`, `npm run build:data` merges
  by id into `data/generated/units.json`; (2) game scale in `data/balance/scale.json`, read only through
  `tools/lib/config.js`; (3) pure `tools/coh3/roster.js` and shared `tools/lib/coh3.js`, nothing reads `reports/` as input;
  (4) link check on the merged data (`tools/data-links.js`), carried team weapons as `team_weapon.weapon`, squad
  upgrades split into imported `list` and `pending`; (5) mods: `mods/load-order.json`, manifest, same merge and checks,
  example mod (not enabled); (6) `check-layers` rejects unit ids in `logic/`, unit field owners in
  `src/logic/state/ownership.js` + `assertOwnsOnly` test helper; (7) `data/i18n/ko.json` (hand-written) and `en.json`
  (CoH3 names + hand-written gaps) cover all 85 keys in use, merged with mod text into `data/generated/i18n.json`.
  Generated unit values unchanged by fixes 2–3; 106 tests.
- **Next:** D2 rules engine (hex, fsm, state, events, commands, store …), each system's apply test ending with
  `assertOwnsOnly`.
- **Blocked:** nothing.

## 2026-11-26 (D1-5 importer pilot)
- **Done:** `tools/import-coh3/convert.js` (weapon, entity, squad, veterancy, upgrade conversions, profile-driven module
  filter, weapon-flag tests) and `import.js` (follows sbps → ebps → weapons, kits, veterancy, fx stubs). Pilot: 6 US and
  6 German squads (infantry, tank, AT gun, mortar, HMG team, MG emplacement) → `data/units/{american,german}` (12 files, in
  `npm run check` with profiles). Reports `reports/import/`. Matches v214 on cost / HP / move / sight (AT gun HP is the gun
  entity's in CoH3). New: `data/balance/ammo.json`, weapon category `smoke`, `any_upgrades`.
- **Fixed during the pilot:** move from default speed; role guessing; upgrade alternatives on hardpoints; indirect accuracy from
  scatter; common veterancy file; all-of vs any-of upgrade requirements.
- **Next:** D2 rules engine (hex, fsm, state, events, commands, store …). Stage G imports all four factions later.

## 2026-11-26 (D1-4 schemas and profiles; Greybox stage)
- **Done:** six unit-data schemas (`data/schema/{weapon,ebps,sbps,veterancy,upgrade,fx}.schema.json`: core + modules, shared
  types, vocab-checked words and keys), category profiles `data/schema/profiles.json` (17 weapon, 6 entity, 6 squad
  categories), `tools/profiles.js`, validator keyword `propertyVocab`, hand-written samples for every category
  (`tests/fixtures/forms`). Gate passed: samples valid; a mine with attack, a mortar without scatter, a capturing vehicle,
  wrong words / shapes rejected. Files grouped one level by category (decision V). Vocab: `mine`, `aircraft` added by hand.
- **Plan:** stage **G Greybox play** inserted after D2 (rules engine) and before D3 (first screen): all four factions
  imported, art-free Canvas view with debug numbers, automatic time-to-kill report, data sign-off. D6 becomes balance tuning.
- **Next:** D1-5 importer pilot (one unit per category from CoH3 into the new forms).

## 2026-11-26 (D1-3 word lists and validator)
- **Done:** `data/rules/vocab.json` (31 lists: CoH3 weapon classes 25, damage types 4, unit tags 113, pass 8, plus game
  lists — states of the six axes, status flags, weapon traits, unit traits, roles, cover, fire modes / rules, indirect
  classes, upgrade effects …; veterancy modifier mapping 20 used / 18 ignored). `tools/vocab/sync.js` keeps CoH3 lists
  complete. `data/schema/types.schema.json` + schemas for the 6 rule / balance files, `data/schema/index.json`.
  `tools/validate.js` (no dependencies, tested). `npm run check` = layers + data + vocab coverage.
- **Next:** D1-4 schemas for weapon / ebps / sbps / veterancy / upgrade / fx and the category profiles.

## 2026-11-26 (minimum range, counter-barrage)
- **Done:** indirect minimum range (scaled CoH3 min, class floors), rocket volley cap 3, blind fire beyond sight
  (CoH3 fog multipliers, +1 spread), counter-battery `sound_ranged` hexes (no blind penalty). SPEC §10, status flags, labels.

## 2026-11-26 (indirect fire for turn play)
- **Done:** `data/balance/indirect.json` + `tools/import-coh3/indirect.js` (tested): one volley every N turns per class
  (mortar / SPG / light 1, heavy / rocket 2), shells from the CoH3 rate over N turns (fewer shells for faster cadence),
  CoH3 shell damage, accuracy carries rounding, range capped (12–18 hexes), spread 0 / 1 / 2 hexes. Applied to normal fire
  (fire-rate rule) and barrage abilities (`reports/barrages.md` game columns).
- **Next:** D1-3 vocab and validator.

## 2026-11-26 (barrages, heroes, flags)
- **Done:** `tools/coh3/barrages.js` → `reports/barrages.md`: 284 barrage abilities, 246 with weapon data, 153 with
  shells × damage, 38 off-map (shells not published in coh3-data). Heroes included and unique (6). Weapon operation flags
  `data/rules/weapon-flags.json` (from 1033 weapons' behaviour). Status flags `data/rules/status-flags.json` (37).
- **Open:** CoH3 barrage ranges are long for our maps (105 mm 300 m = 43 hexes); off-map strike shells to set by hand.
- **Next:** D1-3 vocab (incl. these flag ids and state names) and validator.

## 2026-11-25 (coh3stats)
- **Done:** `tools/coh3stats/fetch.js` → `data/source/coh3stats` (224 multiplayer units: names, squad totals, entities,
  weapon DPS curves, veterancy, upgrades). Catalog: every named coh3stats unit added (+6 german, +11 american, +8 afrika_korps),
  English names, price / pop / time from coh3stats. `tools/coh3stats/compare.js` → `reports/coh3stats-compare.md`.
- **Found:** fire-cycle formula matches coh3stats DPS within ~6 % for rifles, MGs and tank guns; AT gun gap explained
  (coh3stats DPS is vs infantry, ×0.25); snipers / Boys / 20 mm unexplained; some squad prices below entity sums (340 vs 360).
- **Note:** Node `fetch` needs `NODE_USE_ENV_PROXY=1` behind this proxy (DNS fails otherwise).
- **Next:** D1-3 vocab and validator.

## 2026-11-25 (all British North Africa units)
- **Done:** all 18 remaining `british_africa` squads restored (Indian infantry, SAS, Commandos, medic, officer, sniper,
  Crusader 57 mm, Priest, Marmon-Herrington, Sherman, command Churchill, CWT trucks …); Australian supply truck cost cloned
  from the CWT 15 flatbed. British North Africa: 73 units, 113 weapons, 0 excluded.
- **Blocked:** coh3stats.com is outside this environment's network rules; the same data comes from coh3-data, already pinned.
- **Next:** D1-3 vocab and validator.

## 2026-11-25 (whole numbers, British sets, roster)
- **Done:** whole numbers: small arms choose whole damage per shot and whole shots together; single-shot damage rounded.
  `british_africa` downloaded (35 files); `data/rules/roster.json` (British per theatre, 9 restored v214 units, clones,
  doctrine unlock). Catalog now finds references in every race's files: british · north_africa 55 units (Gurkhas,
  Commandos, Matilda, Crusader, Grant …), german 68, american 64, afrika_korps 44, british · italy 32.
- **Open:** 18 British North Africa squads still unreferenced (Indian infantry, Crusader 57 mm, Priest, SAS …).
- **Next:** D1-3 vocab and validator.

## 2026-11-25 (unit catalog)
- **Done:** `tools/coh3/catalog.js` → `reports/catalog/`: per faction the cleaned list of units (squads kept when produced,
  built, spawned by an upgrade or called in), members with HP, weapons, equipment with cost and granted weapon, weapons in use
  with fire-rate values, excluded records with v214 flags. german 58 · american 61 · afrika_korps 44 · british 30 units.
  Values to two decimals (single-shot damage). Fixed: upgrade records were not recognised by the record walker.
- **Found:** CoH3 `british` lacks the North Africa British (Matilda, Crusader, Grant, Indian, Gurkha, Commando);
  they are in `british_africa` (73 squads).
- **Next:** decide british vs british_africa; then D1-3 vocab and validator.

## 2026-11-25 (fire rate revised)
- **Done:** small arms use a shot multiplier (≤ ×6, 5 % tolerance) with damage and suppression ÷ multiplier; artillery keeps
  CoH3 shell damage, rounds its rate up and scales accuracy (reload / scatter / accuracy for further balance); dummy artillery
  is ability-only. All 878 weapons within 6 % of the CoH3 rate (`reports/fire-rate.md`). SPEC §10 and data-labels updated.
- **Next:** D1-3 vocab (incl. state names, rules) and `tools/validate.js`.

## 2026-11-25 (decisions approved, fire rate)
- **Done:** decisions A–J and recrew / capture approved and recorded (SPEC §10, data-labels, unit-state §6). Fire rate (K, revised):
  `tools/import-coh3/fire-rate.js` + tests, `data/balance/fire-rate.json`, report over 878 weapons in `reports/fire-rate.md`.
- **Found:** rounding ordinary weapons moves 185 of 478 more than 10 % off their CoH3 rate (Kar98k mid 1.44 → 1).
- **Next:** decide whether rounded weapons also get the damage correction; then D1-3 vocab and validator.

## 2026-11-25 (data labels)
- **Done:** overwatch narrowed to emplaced machine-gun teams (SPEC §10, unit-state §5.1.1). `docs/data-labels.md`: decisions
  (8 decided, 11 to decide) and the label list for weapon, ebps, sbps, veterancy, upgrade, fx, with CoH3 source paths and
  keep / convert / add / override / derived codes. Findings: upgrade effects live in CoH3 state trees (only weapon kits are
  readable); HMG / mortar teams are a carried weapon item + crew, AT guns / howitzers are entities with `recrewable_ext`.
- **Next:** decisions A–K approved → D1-3 vocab and validator.
- **Blocked:** nothing.

## 2026-11-25 (architecture before data)
- **Done:** `docs/unit-state.md`: layers, generic FSM, unit runtime state, six state axes with owners, recrew / capture
  design from CoH3 `recrewable_ext`. SPEC §10: overwatch for machine guns only, CoH3 as data authority (v214 reference only),
  state model, recrew design. New system folders `logic/fsm`, `logic/lifecycle`.
- **Next:** approval of the recrew design; then D1-3 vocab (incl. state names) and validator.
- **Blocked:** wikidocs.net is outside this environment's network rules, so the referenced page was not read.

## 2026-11-25
- **Done:** D0-1 SPEC §10 combat rules for the rewrite. D0-2 `tools/oracle/snapshot.js` → `data/legacy-snapshot/`
  (79 units spawned, rules, veterancy, doctrines, skirmish and Faymonville maps). D1-1 `tools/coh3/fetch.js` → CoH3
  `data/chunked` for german, american, afrika_korps, british, common (30 files, 160 MB, commit `49fc4dbc`).
  D1-2 `tools/coh3/census.js` → `data/source/coh3/CENSUS.md`; profiles corrected in `docs/data-form-roadmap.md`.
- **Next:** D1-3 `data/rules/vocab.json`, shared types and `tools/validate.js`; then D1-4 schemas and profiles; D1-5 importer pilot.
- **Blocked:** nothing.
