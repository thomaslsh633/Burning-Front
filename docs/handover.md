# Handover: Burning Front rewrite (2026-12-26)

Read this first in a new session, then `CLAUDE.md`, `docs/ARCHITECTURE.md` and `docs/unit-state.md` (CLAUDE.md "Start of every task").

## 1. Where things stand

| Item | State |
| --- | --- |
| Repository | `thomaslsh633/Burning-Front` |
| Working branch | `claude/epic-heisenberg-4ei6si` (continues `claude/serene-fermat-1ih1m8` and earlier); each approved step is committed and pushed there |
| Pull request | none (create one only when the user asks) |
| Checks | `npm run check` passes (4 factions, 265 squads, 8 maps, 6 missions, 16 link warnings); `npm test` passes (794 tests, 2026-12-29) |
| Phase | D0–D5 done, D6 (balance) paused, D7 (art) far along, D8 (Campaign 1) started: missions 1-1-1, 1-1-2 (saved as built, the user's review still to come) and 1-1-3 built, mission making paused until the user's resources are ready. The current slice, its open work and the cloud-session rules: `docs/session-handover.md` |
| Data imported | all four factions (G-1, 2026-11-28; `node tools/import-coh3/import.js <faction> --all`); 265 squads in the merged data after duplicates were cut (2026-12-11); 9 squads left out of the import (see `reports/import/`) |
| Maps | `skirmish` (22 × 14) and `faymonville` (48 × 48, dressed as Italy), converted from v214; `greybox`, `river`, `test32` (test maps); `tobruk_perimeter`, `ras_el_medauar`, `tobruk_salient` (Campaign 1) |

The user writes in English or Korean; reply in English unless asked otherwise. Code, comments and identifiers are in English.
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
| 2026-11-28 … 12-11 | Stages G (greybox play), D3 (first screen), D4 (missions), D5 (AI) and D6 (balance, then paused): `CHANGELOG.md` entries of those dates, `docs/balance-log.md` |
| 2026-12-06 … 12-20 | D7 art: team weapon and vehicle models (v214 builders ported, then phases 2–4 from the user's references), infantry phases A–C (`docs/vehicle-model-plan.md`, `docs/infantry-art-plan.md`) |
| 2026-12-18 … 12-20 | Terrain art T0–T8 (`docs/terrain-asset-plan.md`): painted ground, roads, props, trees, winter theatre, lines, buildings, effects |
| 2026-12-20 | D8 Campaign 1: missions 1-1-1 (`8a7f311`) and 1-1-3 (`03a5a4d`); 1-1-2, built the same day, saved 2026-12-26 |
| 2026-12-20 … 12-26 | Scale and terrain plan S1–S8 with its gun-pit batches (`docs/scale-terrain-plan.md`): one human scale, crews in open-topped vehicles, slopes, one-hex VPs, roads, trenches, gun pits, dunes, emplacements |

D2 readiness fixes 1–7:
1. **Data layers:** `data/base` → `data/units` → mods, merged by id (`src/services/data/merge.js`).
2. **Scale:** game scale lives in `data/balance/scale.json`; tools read it through `tools/lib/config.js`.
3. **Roster:** `tools/coh3/roster.js` is pure; shared helpers are in `tools/lib/coh3.js`; nothing reads `reports/` as input.
4. **Link check:** `tools/data-links.js` checks links in the merged data.
5. **Mods:** `mods/load-order.json`, `mod.json`, and the example mod `mods/example_veteran_riflemen` (not enabled).
6. **Layer checks:** `check-layers` rejects unit ids in `src/logic`; `src/logic/state/ownership.js` defines field owners, and
   `assertOwnsOnly` tests them.
7. **Text:** `data/i18n/ko.json` and `en.json`.

## 4. Next steps

The open work, in order, is in `docs/session-handover.md` §4. In short: every unit structure has its model (2026-12-27,
`docs/structure-model-plan.md`); next "no part in the air" on the older models, then (paused by the user) the review of 1-1-2 and Campaign 1 missions from 1-2-1 on, Campaign 2, balance (D6)
and more 3D model work; the phone alpha check needs a real phone. The whole remaining roadmap: `docs/roadmap.md`.

## 5. Open issues and follow-ups

Full status (changes since D2-7, decisions pending, items to revise): `docs/reviews/status-2026-11-26.md`.


- **Squad upgrades** (2026-12-28, `docs/upgrades-plan.md`): CoH3 upgrade effects are in state trees (only weapon kits are
  readable, `docs/data-labels.md`), so the rest are written by hand in `data/rules/upgrades.json` (effect types:
  `data/schema/upgrade.schema.json`). Weapons: `combat` firingWeapons; stats: `status` unitMods (veterancy and upgrades);
  men: `combat` addUpgrade; XP grant: `status` upgradeXp; heal: `lifecycle` healAmount. Pending: the 221 radio, Wehrmacht
  and 4×4 side skirts and the 4×4 Scout Commander (no published number), Demo Sappers, packages with abilities not imported.
  The AI buys them (2026-12-28, `docs/ai-upgrades-plan.md`) by the power they add in duels: rerun
  `node tools/greybox/upgrades.js` (about 15 min) after changing upgrades or weapons → `data/generated/upgrade-power.json`.
- **Abilities** (`logic/skills`, 2026-11-28): weapon abilities built (125); many need CoH3 research, so they wait for the research system (`?unlock=all` to test).
- **Research** (2026-11-28): built (`data/rules/research.json`, regenerate with `node tools/coh3/research.js` after `npm run build:data`).
- **Doctrines** (2026-11-28): built (`data/rules/doctrines.json`, regenerate with `node tools/coh3/doctrines.js` after `tools/coh3/production.js`). Production buildings are rebuilt by engineers (2026-11-28).
- **Garrisons and transports** (`logic/transport`), fortified positions (`logic/build` Build), paradrop (production):
  built 2026-11-28. Sandbags, wire, tank traps and mines from the engineers' build menu: built 2026-12-11 (Fortify,
  `logic/build`). Not built: multi-hex footprints, towing guns.
- **Map follow-ups:**
  - Mines in map files: laid for their side at the start since 2026-12-27 (`logic/state` createMatch).
  - Craters from heavy shells: built 2026-12-27 (`docs/craters-plan.md`; `logic/terrain` damageHex digs them, the
    ground image shades new ones in). Smoke: built 2026-11-28.
  - Forest burning: excluded by the user (2026-12-27).
  - Production buildings are compiled as structures (kind `production` / `production_heavy`).
  - Mod maps (`mods/<id>/maps/` not merged yet).
  - Terrain art (2026-12-18): plan `docs/terrain-asset-plan.md` (approved; T0–T8 done by 2026-12-20). Campaign 1
    mission 1-1-1 built 2026-12-20 (`data/missions/c1_1_1`, map `tobruk_perimeter`, kind `mission`); 1-1-3 built
    2026-12-20 (`data/missions/c1_1_3`, map `tobruk_salient`). 1-1-2 (Ras el Medauar, `data/missions/c1_1_2`, map
    `ras_el_medauar`) was built the same day, passed by the user for a later review, and saved as built 2026-12-26.
    Mission making paused after 1-1-3 (user, 2026-12-20) until the resources are ready; then the review of 1-1-2
    (check its line points), then 1-2-1.
- **CoH3 weapon modifiers vs `sandbag`, `barbed_wire`, `ambient_building`:** done 2026-12-27
  (`docs/feature-damage-plan.md`): in the vocab, and map damage multiplies by them (`terrain.json` `coh3_target`).
- **Left out of the import (G-1):** squads whose CoH3 records do not fit a profile — 105 mm howitzers (US, German),
  Nebelwerfer 42, Land Mattress, Anzio Annie, Obice 210 (no sandbags), torch Obice (campaign entity), the British medic
  (no weapon / sight). They fire through abilities in CoH3 (placeholder weapons). The goon gun pit weapon is imported
  since 2026-12-27 (mortar class).
- **Imported but cannot fire (2026-12-18):** every vehicle and team weapon outside the logistics role fires a weapon or
  an ability (`tests/data/firing.test.js`; the British Priest barrage was the last, a designer override). Still silent:
  logistics units (by design) and garrison structures (fighting positions, bunkers: their occupants fire). The built
  25-pdr howitzer pits, goon gun pit and Hardpoint fire since 2026-12-27 (`docs/silent-structures-plan.md`; the
  25-pdr barrage is a designer override of 8 CoH3 shells; `tests/data/firing.test.js` covers structures).
- **Korean text:** every key the game shows has Korean and English text (2026-12-28; `tools/data-links.js` `shownKeys`).
  Not shown yet, so not written: unit descriptions and short names, crew entity names, vehicle weapon names.
- **Performance (2026-12-29):** sprites bake in a Web Worker (`presentation/models/bake-worker.js`, steps 1–2 of
  `docs/performance-plan.md`); the emulated phone loads in 7.9 s (gate: 5 s) and draws a frame in 14–16 ms. What is left
  is the ground paint (step 4); measure on a real phone first. Sprite makers ask `bakes.bake(make, job)`: a new sprite
  maker needs a `jobs` entry and its kind in `bake-worker.js`, or it bakes on the page.
- **Licences:** `assets/LICENSES.md` is the record; the Credits screen (`presentation/ui/credits.js`) reads
  `data/art/credits.json` and `data/art/patterns.json`. A new third-party work goes in both files and the doc
  (`tests/presentation/ui/credits.test.js`). Open before a public release: three prints of unknown source, the CoH3 unit
  data, the game's own licence, the name check.
- **Not imported yet:** abilities (link warnings in `reports/data-links.md`), global and doctrine upgrades (global: a later plan).
- **Barrages / blind fire / counter-battery:** built (blind fire and counter-battery 2026-12-11, delayed barrages
  2026-12-18, SPEC §5; the AI discounts a delayed barrage at a target that can walk away, `ai.json` `attack.delayed_factor`).
  Forward-observer calls are not built.
- **Veterancy `hp_add`:** applied: a member's max HP adds its rank's `hp_add` (`logic/status` maxHp) and a rank-up
  raises current HP by the same (`logic/combat` raiseRankHp).
- **Ownership:** `timers.smoke` and `marks` have no owner yet (`src/logic/state/ownership.js`).
- **Crews without guns (D2-7):** a crew whose towed gun is destroyed or abandoned stays a `team_weapon` unit of the same
  blueprint with only crew members; it fires its own small arms, cannot emplace and may recrew. A separate infantry
  blueprint was not introduced.
- **Carried team weapons** (HMG, mortar): left `DECREWED` on the hex when the crew dies on the map, as their CoH3 weapon
  entity (`team_weapon.carried_entity`, 180 HP, armour 60, no wreck), for any side to recrew or destroy (done 2026-12-27,
  `docs/carried-weapons-plan.md`). Left out: abandoning one by order; its damage on the ground is forgotten once carried;
  a recrewed weapon (towed or carried) keeps only the men who took it and cannot reinforce back to full.
- **Skirmish setup options:** starting resources, tickets, round limit, fog of war and the second side's bonus
  (`economy.json` start_resources / second_side_bonus_limits, `victory.json` ticket_choices / round_cap_choices; the page
  address carries them, `logic/state` skirmishChoices reads them back; done 2026-12-27, `docs/skirmish-setup-plan.md`).
  Fog off is `match.fog: false` and `visibleHexes` returns every hex, so there is no blind fire then. Left out: the
  point-hold command-point bonus (no command points), commander names, remembering the last setup.
- **Roster panel:** `presentation/ui/roster.js` rosterModel, the drawer in `mountHud`, controller `ui.roster` with
  `roster` / `select:<id>` / `building:<id>` taps; `app/game.js` brings what Next unit or a row picks into view
  (`mountBoard` `show`); PC key L (done 2026-12-27, `docs/roster-panel-plan.md`). Left out: portraits, sorting and
  filtering, enemy units, a left-handed layout. Some units still show their id as a name (e.g. `stuart us`): their
  English text is missing in `data/i18n`.
- **Refused-order messages:** every reason code has text in `data/i18n` (en, ko); `tests/presentation/ui/reasons.test.js`
  fails when a new one has none (state machine refusals exactly, `validate…` / `can…` / `…Check` returns by a source scan)
  (done 2026-12-28, `docs/refusal-messages-plan.md`). Left out: toast icons, messages with numbers.
- **Field manual, restart, battle log:** the pause menu (two columns) has Battle log (`presentation/ui/log.js`, Copy to the
  clipboard), Field manual (`manual.js`, numbers from data) and Restart battle (two taps; the start address is the save
  meta's `setup`, so a save from before 2026-12-28 shows no Restart) (done 2026-12-28, `docs/field-manual-plan.md`).
  The log is session-only: a continued game's log starts at the continue.
- **AI-turn crashes fixed (2026-12-28):** a match vs the computer hung on a page error in the AI's turn. A grenade throw:
  the throw pose holds `tool: grenade`, which had no model in `data/art/small-arms.json` (now a Mk 2; `weapons.test.js`
  checks every pose tool has a class U model). A gun whose crew a shot killed: while the shot flies the dying crew still
  stand (`frame().standing`), but the gun is DECREWED with no team in the state, so they were drawn with no faction; the
  animator now gives `frame().owner` (the team as the shot found them) and `render.js` draws `shown` with it. A page
  error in a redraw still stops the AI's loop (`app/game.js runAi`): any new drawing error hangs the AI's turn too.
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
  owner of a decrewed gun is not stored).
- **Decided 2026-11-28 (my values):** defences show an HP bar on select; fire does not damage wrecks; neutral buildings
  625 / 1000 / 1375 / 2000 HP, armour 35; explosives ignore armour on map features; Crusader III 45 munitions; M29 Weasel
  in the US Tier 2 building.
- **Map presentation built (2026-12-28, `docs/map-presentation-plan.md`):** cover edges as three-tone bands while
  ordering, shields in the move preview, movement by weight class. Left out: turret turning, a band for fence / wire.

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
  - Commit on the session's branch (at this writing `claude/epic-heisenberg-4ei6si`) and push with `git push -u origin <branch>`, only after the user approves the step.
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
- Branch: https://github.com/thomaslsh633/Burning-Front/tree/claude/epic-heisenberg-4ei6si
