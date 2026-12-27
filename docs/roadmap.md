# Burning Front: remaining roadmap (2026-12-27)

What is left to build, in the stage order of `docs/dev-plan.ko.md` §4. The open-issue details are in `docs/handover.md` §5,
and the mission list is in `docs/game-plan.ko.md` §4. Forest fire is excluded (your decision, 2026-12-27).

## Where each stage stands

| Stage | Status |
| --- | --- |
| D0–D5: data, rules engine, greybox, first screen, missions, AI | Done (the phone check is still to do, §6) |
| D6 balance | Its checks were closed 2026-12-10; further tuning is paused by you (§3) |
| Closed alpha | Not run yet: needs a real phone and 5–10 testers (§6) |
| D7 art and sound | Mostly done: every fielded vehicle, team weapon and structure has a model, and the terrain art is done. Infantry kit is paused. Sound is synthesised only |
| D8 Campaign 1 (North Africa) | 3 of 18 missions built (1-1-1 to 1-1-3). Paused until your resources are ready |
| Public release 1 | After D8: Campaign 1 plus three 1 vs 1 maps |
| D9 Campaign 2 (Italy) | Not started: 18 missions, one 1 vs 1 map |
| D10 polish, then release 2 (1.0) | Not started |

## 1. Gameplay still to build

I can build these in a cloud session, each after a plan you approve. They are in my suggested order.

| # | Item | Notes |
| --- | --- | --- |
| 1 | ~~HMGs and mortars left on the ground when their crew dies~~ | Done 2026-12-27 (`docs/carried-weapons-plan.md`) |
| 2 | Skirmish setup screen | Starting resources, victory tickets and a fog-of-war switch before a 1 vs 1 match (feature gap L3). Plan: `docs/skirmish-setup-plan.md` (proposed 2026-12-27, waiting for approval) |
| 3 | Roster panel | Every own unit in a list; tap one to select it (L4). Only the Next-unit button exists |
| 4 | Messages for refused orders | Player text in `data/i18n` for each reason an order is refused |
| 5 | Field manual, restart mission, copy battle log | L13 |
| 6 | Map presentation | Cover tint near the selected unit, shield icons in move previews, three-tone line strokes, move animation by weight class (L12) |
| 7 | Upgrades beyond weapon kits | The Panzerbüchse and radio on the 221, the Panzer III / StuG gun swap, CoH3 squad upgrades, global and doctrine upgrades. Needs an upgrade-effects system |
| 8 | Medic squads and aid stations | Healing from the HQ and medical vehicles is built; medics are not (C1) |
| 9 | Smaller rules | Weapon pickups (upgrade weapons only), Captured vs Recrewed, firing from high ground (C5), recon reveal (B6), dismantling own structures (L9), produced units all face east, `timers.smoke` and `marks` have no owner |
| 10 | Multi-hex emplacements and towing guns | L10 |
| 11 | Mod maps | Merging `mods/<id>/maps/` |

These need numbers or a decision from you first:

| Item | What is missing |
| --- | --- |
| Forward-observer calls, off-map artillery and air strikes (L8, C3, B4) | CoH3 publishes no shells for off-map strikes |
| Research command (cost and turns) | Numbers |
| Artillery squads left out of the import (105 mm howitzers, Nebelwerfer 42, Land Mattress, Anzio Annie, Obice 210 without sandbags, the British medic) | CoH3 fires them through abilities; they also need models (3D work is paused) |

## 2. Content (paused by you)

- **Campaign 1, North Africa (D8):** first your review of 1-1-2 (check its line points), then 15 missions:
  - Operation Crusader: 1-2-1 to 1-2-3;
  - Gazala: 1-3-1 to 1-3-3;
  - El Alamein: 1-4-1 to 1-4-3;
  - the retreat to Tunisia: 1-5-1 to 1-5-3;
  - Kasserine: 1-6-1 to 1-6-3.
  - Each mission also needs its briefing and radio text, and portraits.
- **1 vs 1 maps:** desert ridge and coastal road (North Africa), hill town (Italy). The skirmish field exists.
- **Campaign 2, Italy (D9):** 18 missions, from Salerno (2-1-1) to crossing the Po (2-6-3). The Italy theatre (ground,
  slopes, bridges, ruined buildings) is already drawn; its maps and missions are not made.

## 3. Balance, D6 (paused by you)

D6's checks were closed on 2026-12-10 (`docs/balance-log.md`): unit classes, kits, doctrines, ammo and time-to-kill.
Still open:
- The Wehrmacht is weakest in the last AI-vs-AI run (192 matches, 2026-12-08): British 68 %, Afrikakorps 67 %, US 42 %,
  Wehrmacht 24 %.
- From `docs/balance-analysis.md`: three victory points on balanced maps (your map decision), a report of each faction
  without each unit, the second-side bonus re-tuned, then per-squad tuning.

## 4. Art and sound, D7 (partly paused)

- **Paused by you:** more headgear and kit, and the three stand-in models (Dodge WC54 ambulance, German fuel truck,
  M4A1(76)).
- **Deferred by you:** "no part in the air" on about 45 older vehicle models.
- **Sound:** cues are synthesised with Web Audio. Still to do: real sound effects, a choice of free music,
  `assets/LICENSES.md` and the credits screen.
- **Only on your computer:** the local base bodies, the German winter greatcoat, more German heads, face tuning.

## 5. Text

- Korean: 1409 of the 1528 text keys in use have no Korean text.
- English: 782 keys are missing.

## 6. Release steps (these need you)

1. **Phone check:** one match on a real phone at 60 fps (`docs/d3-gate.md`).
2. **Closed alpha:** 5–10 friends play 1 vs 1, the test missions and the AI. It passes if 4 of 5 new players can select,
   move, attack and end a turn within 15 minutes without help.
3. **Before public release:** licensed swatches for the three smock patterns, your review of the portraits, a check
   that the name "Burning Front" is free, `assets/LICENSES.md` and the credits.
4. **Public release 1:** Campaign 1 and three 1 vs 1 maps on itch.io and GitHub Pages, with no fatal bugs, checked on
   three phones.
5. **D10, then release 2 (1.0):** Campaign 2, the remaining items, performance, accessibility.

## Excluded

- Forest fire (you, 2026-12-27).
- Excluded earlier (SPEC §10, `docs/feature-gap.md`): command points, bailing out of vehicles, watch fire for every
  crew, naval guns and beach landings, Faymonville in the release.
