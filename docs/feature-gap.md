# Feature gap list — legacy v214, Company of Heroes 3, 1944 Burning Bridges (2026-12-11)

What the rewrite (`src/`) still lacks, compared with the frozen v214 game, CoH3 and Burning Bridges.
Status: **missing** (no code), **partial** (some code or data, not playable), **dropped** (a SPEC decision says no).
Priority: **P1** core play, small to build · **P2** depth · **P3** later or cosmetic. The owner is the system that would own it.

How this was checked:
- Legacy: `npm run legacy:build`, then `legacy/dist/burning_front_v214.html` in headless Chromium. Lobby → skirmish setup →
  in game: the engineer's tray, the CP / doctrine panel, the roster, the menu. No page errors. Plus `legacy/SPEC.md` and `legacy/FILES.md`.
- Rewrite: the command routes in `src/logic/commands/routes.js` (Move … Deploy, 29 commands), a search of `src/` and
  `data/` for each feature, and SPEC §4–§10.
- Burning Bridges and CoH3: the publisher and store pages and reviews (sources at the end). They describe features, not rules,
  so the numbers in this list come from legacy or CoH3 data.

## 1. Legacy v214 features the rewrite lacks

| # | Feature (legacy) | Status | Owner | Pri | Note |
|---|---|---|---|---|---|
| L1 | Healing at turn start: HQ +20 HP within 3 hexes, medical vehicles / medic bunker +15 within 3, not while engaged (v140, v158) | done 2026-12-11 | `lifecycle` (members), slot in `commands/phases` | P1 | `lifecycle/heal.js` |
| L2 | Build list: trench 60, sandbag row 60, mine field 90 (engineer tray); AT mine ability | partial | `build` + `terrain` (runtime lines / objects) | P1 | Sandbags, wire, tank traps and mines placed with Fortify (2026-12-11); no trenches, no AT mine ability |
| L3 | Skirmish setup: starting resources (600 / 2000 / 3500 / 6000), victory tickets (250 / 350 / 500), fog of war off, second-player bonus, point-hold bonus | done | `presentation/ui` setup + `logic/state` + `logic/vision` | P2 | Done 2026-12-27 (`docs/skirmish-setup-plan.md`): resources, tickets, round limit, fog off, second side's bonus. The point-hold bonus is left out: the rewrite has no command points |
| L4 | Roster panel: every own unit in a list, tap to select | done | `presentation/ui` + `controller` | P2 | Done 2026-12-27 (`docs/roster-panel-plan.md`): drawer with every own unit and production building; Next unit brings its unit into view |
| L5 | Blind barrage: indirect fire at a hex out of sight, shells scatter within 1 (v212) | done 2026-12-11 | `combat` | P2 | `AttackHex`, `combat` blind weapons |
| L6 | Structure repair by engineers (+100 HP) | done 2026-12-11 | `build` / `terrain` durability | P2 | `RepairStructure`: HQ, tier buildings, bridges (+100 HP) |
| L7 | AI uses Repair | done 2026-12-11 | `ai` | P2 | Repairs in reach, walks to vehicles within 6 hexes, mends structures |
| L8 | Pending barrages (land at the next own turn) and forward-observer abilities | missing | `skills` + `commands/phases` strikes slot | P2 | Strike slot exists in the turn start |
| L9 | Dismantle / salvage own structures (needs rank 1) | missing | `build` | P3 | |
| L10 | Large emplacements: 7-hex howitzer / 88 mm pits | missing | `build` + `terrain` | P3 | `build/README`: multi-hex footprints later |
| L11 | Counter-battery sound ranging | done 2026-12-11 | `combat` / `status` | P3 | `logic/vision` sound.js; the AI fires back at the marks |
| L12 | Move animation by weight class (v207) | done 2026-12-28 | `presentation/animation` | P3 | `docs/map-presentation-plan.md` |
| L13 | In-game field manual; restart mission; copy battle log | done 2026-12-28 | `presentation/ui`, `app/game.js` | P3 | `docs/field-manual-plan.md` |
| — | CP milestones (CP2 −15 % build, CP5 heavy tanks), CP point bonus | dropped | — | — | SPEC §10: no command points; doctrines and research replace them |
| — | Bail-out, abandoned vehicles | dropped | — | — | SPEC §10: vehicles are never abandoned |
| — | Watch fire for every emplaced crew | dropped | — | — | SPEC §10: overwatch is for MG teams only (`Hold`) |

Already in the rewrite (checked): retreat to rally point, suppression / pin, overwatch, concealment, emplace / pack,
reverse, split turrets with turret hold, fixed-gun arcs, criticals, recrew / abandon, garrison / board / unload,
resupply, wreck clearing, weapon kits (also while engaged), conversions, research, doctrines, rebuild and tier
buildings, CoH3 fortifications (bunkers, MG nests, fighting positions, emplacements), sectors with supply lines,
capture / annihilation victory, pass-and-play curtain, AAR, autosave and continue, range on long press, vehicle repair.

## 2. Company of Heroes 3 features worth adding

| # | Feature | Status | Owner | Pri | Note |
|---|---|---|---|---|---|
| C1 | Medics and healing (medic squads, aid stations, medical vehicles) | partial | `lifecycle` | P1 | HQ and medical-vehicle healing done (2026-12-11); no medic squads or aid stations |
| C2 | Mines and minesweepers; wire and tank traps as obstacles | done 2026-12-11 | `build` + `terrain` + `combat` | P1 | Mines, wire, tank traps and sweeping (CoH3 detectors and defuse) |
| C3 | Battlegroup abilities: buffs, toggles, off-map air and artillery strikes, paradrops | partial | `skills` | P2 | `skills.js`: buffs, toggles and off-map strikes not built; CoH3 publishes no shells for off-map strikes |
| C4 | Weapon pickups from dead squads (upgrade weapons only) | missing | `combat` / `lifecycle` | P3 | SPEC §10: "later" |
| C5 | Elevation bonus (fire from high ground) | partial | `combat` / `vision` | P3 | Elevation affects sight only; CoH3 also uses it for cover and range |
| C6 | Craters from heavy shells, buildings into ruins | partial | `terrain` | P3 | Overlay holds craters and collapsed buildings; check which hits create them |
| C7 | Bridges that can be destroyed and repaired | done 2026-12-11 | `terrain` + `build` | P2 | Same work as B1 |

In the rewrite already: cover and directional edge cover, True Sight-style line of sight with blockers, suppression,
retreat, veterancy (rank effects and rank-locked abilities), garrisons, smoke, destructible cover and vehicle crush,
criticals, resupply, battlegroup unit unlocks (doctrines).

## 3. 1944 Burning Bridges features worth adding

| # | Feature | Status | Owner | Pri | Note |
|---|---|---|---|---|---|
| B1 | Bridges as choke points: a bridge has HP, can be destroyed (impassable) and repaired by engineers | done 2026-12-11 | `terrain` (feature HP, crossing) + `build` (repair) | P2 | `bridge` structure over water; map `river` (two bridges and a ford) |
| B2 | Engineers lay mines | done 2026-12-11 | `build` | P1 | Fortify `mine` |
| B3 | Roadblocks (tank traps) | done 2026-12-11 | `build` + `terrain` | P2 | Fortify `tank_trap` |
| B4 | Air strikes and bombers | missing | `skills` | P2 | Same work as C3 |
| B5 | Paratroopers dropping onto the map | missing | `skills` / `mission` deploy | P3 | Paratrooper squads are in the roster; they deploy normally |
| B6 | Recon by radar / balloon: reveal an area for a turn | missing | `vision` + `skills` | P3 | CoH3 recon flights fit the same work |
| B7 | Scenario campaign | partial | `mission` + `data/missions` | P2 | Campaign menu and three test missions (escort, hold, reach); no story missions yet |
| — | Pass-and-play hot seat with a turn curtain | in rewrite | — | — | |
| — | Supply units and transports | in rewrite | — | — | Resupply, Board / Unload |
| — | Naval guns, beach landings | out of scope | — | — | Release scope is North Africa and Italy (SPEC §10) |
| — | Heal by paying gold | not proposed | — | — | Pay-to-win pressure in reviews; L1 covers healing |

## 4. Suggested order

1. **Healing** (L1 / C1): small, uses the existing turn-start slot and the medical vehicles already in the roster.
2. **Mines, sandbags, wire, tank traps** (L2 / C2 / B2 / B3): needs runtime-placed objects and lines in `terrain` first, then the build menu.
3. **Skirmish setup options and roster panel** (L3, L4): UI only.
4. **Blind barrage and AI repair** (L5, L7): the data or command is already there.
5. **Battlegroup abilities and air strikes** (C3 / B4 / L8).
6. **Bridges** (B1 / C7) with a river map.

Sources:
- [1944 Burning Bridges — THQ Nordic Mobile](https://www.thqnordicmobile.com/en/games/1944-burning-bridges)
- [1944 Burning Bridges — App Store](https://apps.apple.com/us/app/id1038913047?l=en-us)
- [1944 Burning Bridges review — Pocket Gamer](https://www.pocketgamer.com/1944-burning-bridges/review)
- [CoH3 environmental gameplay — PC Gamer](https://www.pcgamer.com/company-of-heroes-3s-environmental-gameplay-lets-you-literally-reshape-the-battlefield)
- [CoH3 beginner tips — SI Videogames](https://videogames.si.com/guides/company-of-heroes-3-beginner-tips)
- [Everything we know about CoH3 — PC Gamer](https://www.pcgamer.com/uk/everything-we-know-about-company-of-heroes-3)
- [CoH3 new features — SegmentNext](https://segmentnext.com/company-of-heroes-3-new-features-gameplay-changes/)
