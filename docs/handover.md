# Handover: Burning Front rewrite (2026-11-26, D2 done)

Read this first in a new session, then `CLAUDE.md`, `docs/ARCHITECTURE.md` and `docs/unit-state.md` (CLAUDE.md "Start of every task").

## 1. Where things stand

| Item | State |
| --- | --- |
| Repository | `thomaslsh633/Burning-Front` |
| Working branch | `claude/serene-fermat-1ih1m8` (continues `claude/focused-davinci-afa1h6`), pushed; D2-9 is the branch head |
| Pull request | none (create one only when the user asks) |
| Checks | `npm run check` passes; `npm test` passes (303 tests) |
| Phase | **Stage D3** (2026-11-28; breakdown in `docs/dev-plan.ko.md` §5): D3-1 services, D3-2 renderer (Canvas 2D, terrain cache; `test32` map; `tools/greybox/fps.js`: 32×24 at 12.5 ms p95 with CPU ×4) done; D3-3a HUD shell, D3-3b card / sheets and D3-3c tile tray (legacy style: orders, abilities, kits, builds, production, research) done (`game.html`, `node tools/greybox/serve.js` → /game.html); D3-3d map UI done (shield banners; faction colours in `presentation/render/colours.js`); D3-3e flow done (preview panel, undo, long press, back, twist, keys); D3-4 playback done (animator, curtain); D3-5 screens done (menus, saves, settings, result, PWA; game.html opens on the title, a battle via ?map= or ?resume=); D3-6 gate passed (web test by the developer, 2026-11-30); D4 mission system split into 5 (dev-plan §5): D4-1 data, D4-2 `logic/mission`, D4-3 deployment, D4-4 screens (menu → Missions → briefing), D4-5 three test missions done — D4 complete; D5 AI split into 5: D5-1 tactical AI (`logic/ai`), D5-2 mission group orders, D5-3 wiring (mission enemy, skirmish vs computer), D5-4 AI vs AI tool (`reports/greybox/selfplay.md`), D5-5 gate done — D5 complete; D6 balance in progress (maps, slots, Pioneers fixed; the AI buys by simulated combat power, uses grenades; `docs/balance-log.md`); the game is now the same on both halves of a mirrored map (first mover 46 %); tier buildings are built by engineers (2026-12-03); one British faction (2026-12-03); D6 paused (user, 2026-12-03; Wehrmacht 7 %, others 56–74 %); D7 art split into 6, D7-1 bake rig done; D7-2 plan `docs/character-plan.md`, D7-2a bake engine (v214 port) done (`presentation/models/bake.js`); D7-2b reset (user, 2026-12-03): the procedural figure is dropped, soldiers to come from an existing rigged model (candidate: Quaternius, CC0); infantry rework plan 2026-12-05 (`docs/character-plan.md` §6, §8–11; looks per faction and squad in `docs/character-design.md`; uniform colour codes §7); bone-scale retune proven in a trial; D7-2b body import done (CC0 man in `data/art/figure/`, `presentation/models/skin.js`); D7-2c build, IK, per-man variation done; D7-2d garments: a CC0 WWII uniform fitted onto the body (`import-figure.js --fit`, `garment.js`, `data/art/outfits.json`: US, German, British BD / KD; one German cut for now; CC-BY per-nation uniforms on Sketchfab wait for an API token); D7-2e helmets done (M1, M40, Brodie shells traced from museum photos and scaled to measured sizes, `headgear.js`; M1 placed from a worn profile; DAK outfit; light skin tones via `tintOf`); uniforms checked against worn and museum photos (short US / UK jackets via a skirt band, BD colours, US tan M41); sleeves centred on the arms and down to the wrist, hands skin-toned (`partColour`, skin `regions`); essential class kits by rule (`data/art/infantry.json`, `soldierFor`), built from reusable real-sized parts (`gear.js`: haversack, shovel, canteen, straps, satchel, rocket bag, SCR-300, soft cap; partisan outfit; §7 colours restored; chinstraps and straps skipped; D7-2e closed); D7-2f poses (`poses.js`, `data/art/poses.json`: 17 poses incl. walk / run / throw / work / fall cycles for rifle, tube, pistol, flamethrower and tools, hands by IK on reference anchors, elbows and knees as hinges; D7-2g small arms done: 33 models in `data/art/small-arms.json` (remade from side photos: `prism` outlines and lathes), every produced weapon id mapped, `weapons.js`; crew and carry poses wait for the team-weapon models); D7-2h mostly done (infantry squads drawn as their living soldiers in a seeded wedge, `squad.js`; posed from morale, aiming while firing, walking along steps, each man in his own pose variant (`variants` in poses.json); formations by squad size with seeded spread (`formation`); throw / run / flinch / binoculars / work / fall in use; test32 frame budget met (looks bake within 8 ms a frame, load 0.9 s, `tools/greybox/fps.js`); the killed lie where they fell via the animator's `standing` / `fallen`; team weapons drawn as v214's ported gun models with their crews at the slots (`team-weapons.js`, all 45 squads; some borrow a model, `stands_in`); crews in v214 / CoH3 crew poses at the guns, packed formations: towed guns pushed, MGs and mortars carried (`packed` slots, `reach` poses); heavy guns only towed by vehicles, too few crew cannot move or retreat, crewless guns captured as the capturer's variant, MG tripods folded when carried, the AI captures guns and tows heavy ones (2026-12-06); sweep (no mines in the rules) still open); D7-2i portraits first slice (the squad leader's bust on the open unit card, `createModels(…).portrait`; review and T3 details open); D7-2j squad-type marks in military tones (7 tones × light / deep, whole helmet or band, 45 squads, `docs/squad-colour-plan.md`; a test bans neon / rainbow); D7-2k gear tells and camouflage (`infantry.json` `squads`: goggles, helmet nets, five smock patterns in `data/art/patterns.json`; three from the user's sheet need licensed swatches before release); mark palette = WWII camouflage dyes and BS 381C codes, bands only (`docs/squad-colour-plan.md` §1); webbing per outfit (outfit `kit`), FJ bandolier; D7-3 vehicles (plan `docs/vehicle-model-plan.md`): Phase 1 done (US, Wehrmacht, Afrikakorps, British), 34 v214 builders ported unchanged (`presentation/models/vehicles.js`, template `vehicle`; 2026-12-12); next the US lead (84 %), scatter-weapon accuracy model, legacy maps' symmetry, then per-squad overrides (plan: `docs/ui-ux-plan.md` §13). Stage G (kept as is): G-1 (all factions), G-2 / G-3 (greybox view: `node tools/greybox/serve.js` → `greybox.html`), G-4 (TTK report) done; G-5 done (time-to-kill report: 0 flagged), greybox with production / conversion on the new `greybox` map, phone check in emulation done; next: real-phone check (G-6) and the data-review sign-off, then D3 |
| Data imported | all four factions (G-1, 2026-11-28): 287 squads (US 72, Wehrmacht 66, DAK 52, British 97) with `node tools/import-coh3/import.js <faction> --all`; 9 squads left out (see `reports/import/`) |
| Maps | `skirmish` (22 × 14) and `faymonville` (48 × 48), converted from v214 |

The user writes in Korean (lately asking for English replies to save tokens). Code, comments and identifiers are in English.
Personal single-developer project. The user approves designs; ask before conflicting with SPEC (CLAUDE.md).

## 2. Project in one paragraph

Turn-based hex tactics game for mobile (landscape) as a web PWA (JavaScript, PixiJS later).
- Turn and combat mechanics follow Burning Bridges; unit and weapon data follow CoH3 (coh3-data `data/chunked`, commit
  `49fc4dbc`, plus coh3stats.com).
- Campaigns: North Africa (DAK view) and Italy (AFHQ view), 6 stages × 3 missions, plus 1v1 hot-seat. Korean is the main
  language.
- `legacy/` is the frozen v214 game, a gameplay reference only. New code lives in `src/` in three layers
  (presentation → logic / services; logic is pure; systems talk only through `index.js`).
- Units are driven by six state machines (`docs/unit-state.md`).

## 3. Work completed (newest last)

| Commit(s) | What |
| --- | --- |
| D0–D1 (before `318c149`) | game plan, SPEC §10 rules, CoH3 fetch / census, word lists, validator, schemas and profiles, importer pilot, fire-rate and indirect-fire conversion, coh3stats cross-check |
| `318c149` | D2 readiness review (`docs/reviews/d2-readiness.md`) |
| `4866636` … `204a8fd` | readiness fixes 1–7 (detail below) |
| `f7cf867` | unit data in one folder per unit: `data/base/<faction>/<squad id>/` + `shared/` (`tools/import-coh3/layout.js`) |
| `a0bf5d8` | Korean translation rules and glossary (`data/i18n/README.md`) |
| `70cf962` D2-1 | `logic/hex` (odd-r pointy-top, directions 0 = E clockwise, `edgeKey`), `services/rng` (mulberry32, state is one integer) |
| `642a9bc` D2-2 | `fsm` (defineMachine / transition / send / runHook / permits / table), `events` (`EVENT`, `ev`), `state` (createUnit, checkUnit, createMatch, selectors, putUnit), `commands` (route table + common checks), `store` (dispatch, undo for undoable commands, rng rebuilt from `state.rng`), `services/data indexUnits` |
| `cf0058a` D2-3 | `movement` (costs, Dijkstra, reverse, hull turn, `moveToward`), `turn` action axis + budget (move-point pool + 1 action + 1 counter) |
| `f0a3725` D2-4 | `vision` (sight lines with heights, concealment, `coverAgainst` per shot, visibility axis, reveal on fire / move) |
| `bdc9905` D2-5 | `combat` (bands = thirds, hit × target size, penetration ÷ armour face, AoE splash, suppression, criticals, preview = resolve checked over 300 seeds, indirect shells with spread) |
| `f985eb4` D2-6 | `crew` (stance axis, setup / teardown timers, auto-emplace), `status` (morale axis, suppression 30 / 80 / 20, decay, retreat ×1.6, XP / ranks), `lifecycle` (deaths, criticals) |
| `d26275c` | map design proposal (`docs/map-design.md`) |
| `aefc784` | **option B chosen**: `logic/terrain` (lines compiled to hex edges, compiler, change overlay, destructible buildings / natural cover / defenses, collapse kills garrison, wreck objects) |
| `584f380` | importer adds each faction's CoH3 sandbags / wire / tank traps |
| `b61e8ca` | map files `data/maps/<id>/map.json`, compiled by `npm run build:data`; v214 maps converted |
| `4104cbf` D2-7 | turn phases (`logic/commands/phases.js`), `EndTurn` / `StartMatch`, match clock, counter fire, MG overwatch (`Hold`), engaged + turret return, crew-shock clearing, `Recrew`, `Abandon`, `ClearWreck`; `data/balance/turn.json`; wreck `clear_turns` |
| `fd23b8f` | decisions: no vehicle abandon / capture (ABANDONED removed), crewless guns destroyable by any side, reload timers (no fire / counter while reloading) |
| `87a01bd`, `439a562`, `b744c95` D2-8 | `logic/capture` (strength ticks, contest, sector supply), `logic/economy` (income, upkeep, `Produce`), `data/balance/economy.json`, `data/rules/production.json` (generated by `tools/coh3/production.js`); per-squad capture, pop cap 300 |
| D2-9 (branch head) | `logic/victory` (Victory Meter bleed with momentum and parity, annihilation with cannot-deploy and round cap), `data/balance/victory.json`, the D2 exit gate `tests/integration/match.test.js` (both modes played to the end through `store.dispatch`) |
| after D2-9 | annihilation: HQ destroyed or all units gone (HQ destructible in annihilation only); `Convert` command with `data/rules/conversions.json` (CoH3 field conversions, research-locked ones refused) |
| after D2-9 | every building destructible in every mode (HQ 3000, production 1500 / 2000 HP from CoH3; production buildings compiled as structures); destroyed HQ: no base income, no production, no supply link; `Rebuild` command (`logic/build`) |
| 2026-11-28 | decisions: pinned units no counter; retreat arrival keeps the action; recrew any squad size; capture = sum of squad capture rates; building classes (hq / tier / doctrine / neutral); tier buildings 1000 / 1375 HP, HQ 2000, armour 35 (Sherman 8 / 11 / 16 hits) |
| 2026-11-28 | production by tier slot (`hq`, `t1`–`t3`, branches `t2a` …), no doctrine buildings, HQ only engineers and recon, CoH3 tier tags place non-production units, research-locked conversion targets locked in production; `reports/production.md` |
| 2026-11-28 | `production.json` per faction (`slots`, `tier2`, `buildings`); each building's units split into base / doctrine / research; HQ only base engineers and recon (mid-game engineers to tier buildings); conversions carry `unlock` + CoH3 battlegroup |

D2 readiness fixes 1–7:
1. **Data layers:** `data/base` → `data/units` → mods, merged by id (`src/services/data/merge.js`).
2. **Scale:** game scale lives in `data/balance/scale.json`; tools read it through `tools/lib/config.js`.
3. **Roster:** `tools/coh3/roster.js` is pure; shared helpers are in `tools/lib/coh3.js`; nothing reads `reports/` as input.
4. **Link check:** `tools/data-links.js` checks links in the merged data.
5. **Mods:** `mods/load-order.json`, `mod.json`, and the example mod `mods/example_veteran_riflemen` (not enabled).
6. **Layer checks:** `check-layers` rejects unit ids in `src/logic`; `src/logic/state/ownership.js` defines field owners, and
   `assertOwnsOnly` tests them.
7. **Text:** `data/i18n/ko.json` and `en.json`.

## 4. Next steps (in order)

1. **`logic/build`** (left out of D2-8): engineer construction needs the build-menu entities imported (stage G) and
   runtime-placed lines / structures in `logic/terrain`. Decide whether to do it before or after G.
2. Stage **G (greybox)**: import all four factions, art-free view with a map editor, time-to-kill report. After that, D3.

## 5. Open issues and follow-ups

Full status (changes since D2-7, decisions pending, items to revise): `docs/reviews/status-2026-11-26.md`.


- **Weapon upgrades on the same blueprint** (221 Panzerbüchse 41 and radio antenna, Demo Sappers, Panzer III / StuG gun
  swap, and every CoH3 squad upgrade kit): no upgrade system yet; CoH3 upgrade effects are in state trees (only weapon kits
  are readable, `docs/data-labels.md`).
- **Abilities** (`logic/skills`, 2026-11-28): weapon abilities built (125); many need CoH3 research, so they wait for the research system (`?unlock=all` to test).
- **Research** (2026-11-28): built (`data/rules/research.json`, regenerate with `node tools/coh3/research.js` after `npm run build:data`).
- **Doctrines** (2026-11-28): built (`data/rules/doctrines.json`, regenerate with `node tools/coh3/doctrines.js` after `tools/coh3/production.js`). Production buildings are rebuilt by engineers (2026-11-28).
- **Garrisons and transports** (`logic/transport`), fortified positions (`logic/build` Build), paradrop (production):
  built 2026-11-28. Not built: walls / wire / mines from the build menu, multi-hex footprints, towing guns.
- **Map follow-ups:**
  - Mines (in map files, not simulated).
  - Craters from heavy shells (smoke: built 2026-11-28).
  - Forest burning.
  - Production buildings are compiled as structures (kind `production` / `production_heavy`).
  - Mod maps (`mods/<id>/maps/` not merged yet).
  - Terrain art (2026-12-18): plan `docs/terrain-asset-plan.md` (approved; T0–T8 done by 2026-12-20). Campaign 1
    mission 1-1-1 built 2026-12-20 (`data/missions/c1_1_1`, map `tobruk_perimeter`, kind `mission`); 1-1-3 built
    2026-12-20 (`data/missions/c1_1_3`, map `tobruk_salient`). 1-1-2 (Ras el Medauar, map `ras_el_medauar`) is built but
    passed by the user for later: kept outside the branch, not committed. Mission making paused after 1-1-3
    (user, 2026-12-20) until the resources are ready; then 1-1-2 (check its line points), then 1-2-1.
- **CoH3 weapon modifiers vs `sandbag`, `barbed_wire`, `ambient_building`:** the importer drops them (not in vocab; see
  `reports/import/american.md`). Add them to the vocab and use them in `terrain.damage*`.
- **Left out of the import (G-1):** squads whose CoH3 records do not fit a profile — 105 mm howitzers (US, German),
  Nebelwerfer 42, Land Mattress, Anzio Annie, Obice 210 (no sandbags), torch Obice (campaign entity), the British medic
  (no weapon / sight), plus the goon gun pit weapon. They fire through abilities in CoH3 (placeholder weapons).
- **Imported but cannot fire (2026-12-18):** every vehicle and team weapon outside the logistics role fires a weapon or
  an ability (`tests/data/firing.test.js`; the British Priest barrage was the last, a designer override). Still silent:
  logistics units (by design), garrison structures (fighting positions, bunkers: their occupants fire), and the built
  25-pdr howitzer emplacements, goon gun pit and 20 mm AA point fortification, whose barrages CoH3 runs in state trees
  (no shell count published): they need a hand-written ability like the Priest's.
- **Korean text:** 1409 of 1528 text keys in use have no Korean text (English: 782 missing after `node tools/i18n/seed.js`).
- **Not imported yet:** abilities (link warnings in `reports/data-links.md`), global and doctrine upgrades.
- **Barrages / blind fire / counter-battery:** built (blind fire and counter-battery 2026-12-11, delayed barrages
  2026-12-18, SPEC §5; the AI discounts a delayed barrage at a target that can walk away, `ai.json` `attack.delayed_factor`).
  Forward-observer calls are not built.
- **Veterancy `hp_add`:** in the data but not applied (there is no max-HP field on members yet).
- **Ownership:** `timers.smoke` and `marks` have no owner yet (`src/logic/state/ownership.js`).
- **Crews without guns (D2-7):** a crew whose towed gun is destroyed or abandoned stays a `team_weapon` unit of the same
  blueprint with only crew members; it fires its own small arms, cannot emplace and may recrew. A separate infantry
  blueprint was not introduced.
- **Carried team weapons** (HMG, mortar): removed when the crew dies. The design says they should be left `DECREWED`, which
  needs a gun HP for carried weapons.
- **Suppression thresholds and combat tuning** are design values (CoH3 does not publish them):
  `data/balance/status.json`, `combat.json` (including `criticals`, `feature_target_size`).
- **D2-7 choices, decided 2026-11-28:** suppressed units counter, pinned do not; overwatch stops a mover only by pinning
  it; a retreating unit arriving at its turn start keeps its action; recrew takes any squad (capacity counts squads; heavy
  weapon teams take 2 slots in transports / garrisons). Still design values: counter fire needs the attacker inside the
  arc (v214 flank rule); wreck clearing 2 / 1 turns; the abandoning crew gets a fresh ammo load.
- **D2-8 follow-ups (decided 2026-11-26, done):** capture is per squad (1 point each); HQ 60 MP / 5 fuel / 10 munitions,
  manpower points 70 (a map point may override its yield); production generated from CoH3 spawner data
  (`tools/coh3/production.js`, map type → building in `data/rules/production.json` `types`); population cap 300.
- **Production (decided 2026-11-26, done):** non-production units are produced directly in the most similar building;
  research only for heroes, heavy armour and pricier variants (11 units in 6 buildings); non-tank support vehicles
  in the Tier 2 building (`tier2` in `data/rules/production.json`); `place` / `research` overrides by hand. The research
  command itself (cost, turns) is not built: it needs numbers.
- The converted v214 maps are reference only; new maps will be made from scratch.
- **Tier slots (decided 2026-11-28):** see SPEC §3 Production. Every map uses `t1`–`t3` (the map schema allows only
  tier slots; the converted v214 maps were moved onto them 2026-12-08). Produced units still face east.
- **Decided 2026-11-26 and done:** vehicles are never abandoned or captured (ABANDONED state removed); crewless guns are
  ownerless targets any side may destroy (CoH3); reloading units do not counter fire (`timers.reload`).
- **Not built:** dropped weapon pickups (decided: upgrade / slot weapons only), `Captured` vs `Recrewed` (the previous
  owner of a decrewed gun is not stored), reason-code text in `data/i18n`.
- **Decided 2026-11-28 (my values):** defences show an HP bar on select; fire does not damage wrecks; neutral buildings
  625 / 1000 / 1375 / 2000 HP, armour 35; explosives ignore armour on map features; Crusader III 45 munitions; M29 Weasel
  in the US Tier 2 building.
- **Presentation not built:** HP bars, cover tint near the selected unit, XCOM-style shield icons in move previews,
  three-tone line strokes.

## 6. Precautions (rules that bite)

- **Unit data:**
  - Never edit `data/base/` by hand (the importer rewrites a whole faction folder).
  - Designer changes go in `data/units/<faction>/<squad id>/` (only the changed fields).
  - After any data change, run `npm run build:data`. `npm run check` fails if `data/generated/` is stale (units, i18n,
    maps).
- **`src/logic` is pure:** no DOM, clock, timers or `Math.random`; rng is passed in.
  - Never write a string literal that is a unit id (check-layers rejects it).
  - A system writes only the unit fields it owns (`ownership.js`); every system's apply test ends with
    `assertOwnsOnly(system, before, after)`.
  - Command routes in `src/logic/commands/routes.js` only sequence owner functions; there are no rules there.
- **Tunable numbers** go in `data/balance/*.json` or `data/rules/*.json` with a schema in `data/schema/` and an entry in
  `data/schema/index.json`. Tools read balance and scale only through `tools/lib/config.js`.
- **Display text** goes only in `data/i18n/ko.json` / `en.json`, following the Korean translation rules in
  `data/i18n/README.md` (natural Korean where it exists, otherwise transliterate, e.g. hulldown → 헐다운).
- **SPEC:** a rule change updates its line in `SPEC.md` (§10 holds decided rules not yet in code). If a request conflicts
  with SPEC, say so before changing.
- **New system folders** need approval before code (CLAUDE.md). `logic/terrain` was approved with option B.
- **Tests:**
  - Use `tests/helpers/match.js` (`testMatch(units, mapLayers)`, `tweak`), `tests/helpers/game-data.js` (frozen real data
    incl. generated maps), `tests/helpers/temp-root.js` (build tests) and `tests/helpers/ownership.js`.
  - Do not import one test file from another (its tests run twice).
- **Network:**
  - coh3stats.com works with curl, and with Node fetch only with `NODE_USE_ENV_PROXY=1`.
  - wikidocs.net is blocked.
- **Git:**
  - Commit on the session's branch (this one: `claude/serene-fermat-1ih1m8`) and push with `git push -u origin <branch>`.
  - No pull request unless asked.
  - Commit messages end with the Co-Authored-By / Claude-Session lines given by the session.

## 7. Map and terrain model (quick reference)

- **Map definition** (`data/maps/<id>/map.json`, schema `data/schema/map.schema.json`, guide `data/maps/README.md`):
  - row layers `ground` / `objects` / `elevation` / `bounds` with a `legend`;
  - `hexes` overrides;
  - `lines` (polylines `[[x, row], …]`) and `edges` (single edge);
  - `structures`, `production`, `points`, `sectors`, `deploy`, `placements`, `mines`.
- **Compile:** `src/logic/terrain/compile.js compileMap(def, rules)`, run by `tools/build-data.js buildMaps` into
  `data/generated/maps/<id>.json`, which the game reads as `data.maps[id]`.
- **Match state:** `GameState.map = { id, cols, rows, changes: { hexes, segments, structures } }`.
  - Lookups: `terrain.hexAt` (structure > wreck > object, plus `oob`), `edgeAt`, `elevation`, `structureAt`.
- **Line rule:** a line occupies the edge between hexes P and Q when it crosses the segment joining their centres
  (`terrain/geometry.js lineEdges`). Centre of (c, r) = (c + (r & 1) / 2, r·√3/2).
- **Durability:** `data/rules/terrain.json`
  - `groups`: terrain / natural / defensive / building / wreck, each with `damaged_by` and `hp_bar`;
  - `damage_sources`: explosive, fire, anti_tank;
  - `faction_ebps` for defenses; `structures` by size; `wrecks`.
- **Damage:**
  - combat returns `featureHits` (shells: the hex they land on; direct misses: the covering edge);
  - the `Attack` and `AttackFeature` routes apply them through `terrain.damageEdge` / `damageHex`;
  - when a building collapses, `lifecycle.killGarrison` removes the units inside.

## 8. Reference links

**Documents**

| Document | Path |
| --- | --- |
| Working rules | `CLAUDE.md` (root), `legacy/CLAUDE.md` (frozen game) |
| Architecture, layers, folders | `docs/ARCHITECTURE.md` |
| Unit state machines, owners, recrew design | `docs/unit-state.md` |
| Rules in force / decided | `SPEC.md` (§10 = decided, D2 lines included) |
| Map design and destruction rules | `docs/map-design.md` |
| Data labels and decisions | `docs/data-labels.md`, `docs/unit-data-format.md`, `docs/data-form-roadmap.md` |
| Game plan / development plan (Korean) | `docs/game-plan.ko.md`, `docs/dev-plan.ko.md` |
| Dev log | `docs/dev-log.md` |
| D2 readiness review | `docs/reviews/d2-readiness.md` |
| Data folder guides | `data/base/README.md`, `data/units/README.md`, `mods/README.md`, `data/i18n/README.md`, `data/maps/README.md`, `data/balance/README.md` |
| Reports (generated, never inputs) | `reports/README.md`, `reports/data-links.md`, `reports/overrides.md`, `reports/import/`, `reports/maps/legacy-import.md`, `reports/fire-rate.md`, `reports/barrages.md`, `reports/coh3stats-compare.md`, `reports/catalog/` |

**Systems:** each folder under `src/logic/*/` and `src/services/*/` has a README with what it owns and its API.

**Commands**

```bash
npm run check
```

```bash
npm test
```

```bash
npm run build:data
```

```bash
node tools/import-coh3/import.js american
```

```bash
node tools/maps/import-legacy.js
```

```bash
node tools/i18n/seed.js
```

**External sources**
- CoH3 data: https://github.com/cohstats/coh3-data (`data/chunked`), statistics: https://coh3stats.com/
- Burning Bridges notes: https://github.com/thomaslsh633/burning-bridge-data
- Branch: https://github.com/thomaslsh633/Burning-Front/tree/claude/serene-fermat-1ih1m8
