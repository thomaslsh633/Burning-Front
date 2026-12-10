# Balance log

Every tuning change after the CoH3 import, with its reason and the evidence (D6, `node tools/greybox/selfplay.js` →
`reports/greybox/selfplay.md`). Unit numbers stay CoH3's unless a line here says otherwise; overrides live in
`data/units/<faction>/<squad>/` and `reports/overrides.md` lists them next to the base value.

## 2026-12-01 — D6

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Victory point moved to a hex as far from both HQs (greybox 9,6 → 9,7; test32 16,12 → 16,10) | `data/maps/` | one hex nearer one side decided AI matches | mirror matches: the favoured side won 86 % (greybox) / 75 % (test32); centred, the first mover won 45–48 % |
| Production slot fallback | `data/rules/production.json` | factions with branch-only or no-branch tiers lost buildings on maps with other slots (Afrikakorps: 3 of 6 on test32, no tank building) | every faction now gets a building in every map slot |
| Capture rate capped at about 0.6 per 100 manpower: Scouts (US) 1.5 → 0.95, Captain (US) 1 → 0.9, Officer (British, North Africa) 1 → 0.9 (Pioneers: by price instead, next row) | `data/units/*/<squad>/sbps.json` | in the hex capture mode any squad on a point captures it, so the cheapest capturers decide matches; CoH3 offsets cheap 3-man squads in real-time fights, a turn game does not. Every other base squad is at 0.6 or below | Wehrmacht 97 % / 81 % with Pioneers (125 MP, 0.80 per 100) bought every other turn; factions ranked by their cheapest capturer |
| Pioneers (German) 125 → 180 MP, the US Engineers' price (capture rate back to CoH3's 1.0, 0.56 per 100) | `data/units/german/pioneer_ger/sbps.json` | in a turn game every squad acts once a turn and holds a hex or a point whatever it costs, so the cheapest squad decides by numbers; the Pioneers were the cheapest engineers by far (others 180–220) and the Wehrmacht bought one every other turn. The capture cap alone did not move it (81 % → 88 %, noise) | units fielded per match: Wehrmacht 13.9, US 12.3, AK 10.8, British 9.9, British Africa 8.1 — the faction ranking |

Correction (2026-12-01, later): the first-move figure in the first row (45–48 % after centring the point) does not reproduce
at its own commit (f15a8f1): rerun there, the first mover wins 28 of 40 mirror matches (greybox 13/20, test32 15/20), and
74 % of 38 after the AI changes below (test32 17/18). Centring the point was still right; the first move is open again.

### AI buying (not unit numbers; the measure the table above depends on)

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Production scores √(fire × life) / price from simulated duels (`data/generated/power.json`, `tools/greybox/report.js`) instead of role labels | `src/logic/ai` | the role label is a poor guide: Saboteurs, Indian infantry, Archer bought as fighters traded at 0.2–0.35 | units fielded per match now 7.8–8.7 for every faction (was 6.3–8.5); Wehrmacht 100 % → 33–41 % |
| Capture mode: no non-capturer while capturers are half the army or fewer; non-capturers head for enemies | `src/logic/ai`, `ai.json` capture_share | vehicle-only armies parked on points they cannot take | 52 of 100 matches at the turn limit → 2–6 of 200 |
| Weapon abilities (grenades, anti-tank grenades, satchels) used when they beat the unit's weapons | `src/logic/ai` | the counter to vehicles for most infantry | the US still 89 %: its and the British grenades need research the AI does not buy; the German Panzerfaust does not |
| No saving in missions; saving only for units its income can pay for | `src/logic/ai` | save_ratio kept a mission's budget for a Dingo or a fuel unit | Hold the Village lost in 7 of 7 seeds → won in 7 of 7 |

Tried and reverted: Scott main gun far accuracy 1 → 0.13 (its barrage's): the Scott's exchange did not move (7.7 → 7.9); it
fires from mid range. Standing after these (221 matches, `reports/greybox/selfplay.md`): American 89 %, Afrikakorps 56 %,
British 43 %, Wehrmacht 33 %, British Africa 30 %; 31 squads flagged. Outliers: indirect fire (Scott exchange 5.4, US 81 mm
mortar 9.5: the AI never hunts artillery) and the US light vehicles (Stuart, quad half-track, Chaffee) against infantry
whose anti-tank grenades sit behind research.

## 2026-12-02 — D6, fair play

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| The game plays the same on both halves of a mirrored map: sight lines exactly between two hexes try both sides, corner shots take the better edge cover, new units face the enemy, AI paths try the unit's front first, AI progress counts to the nearest of all goals, spawn on the building's front side | `logic/hex`, `vision`, `movement`, `ai`, `commands` | the "first-move" advantage followed the map side, not the turn order: with red moving first the west side still won 14/20 (greybox) and 14/20 (test32) | mirrored AI turns identical in 50 probes (2 maps × 5 factions × 5 turns; a test plays one); first mover 46 % of 78 mirror matches |
| Twin centre for the middle VP of an even-sized map (greybox 9,5 + 10,6; test32 15,11 + 16,12) | `data/maps/`, `logic/terrain` | no single hex is the middle of an even-sized map | VP zone exactly mirror-symmetric |
| Scott main gun accuracy 1 → 0.05 / 0.04 / 0.03 (the Stummel's) | `data/units/american/scott_us/weapon.json` | import bug: CoH3 gives the Scott accuracy 0 (pure scatter), so the importer derived a chance to land on the hex (1.0); the Stummel, same CoH3 scatter, damage and blast, keeps CoH3's 0.05. Same gun, same hit chance | TTK vs riflemen 3 → 8 (the Stummel's); the importer's two accuracy models for scatter weapons stay open |
| Power table: duels at the near, mid and far third of the shooter's range, averaged (was mid only) | `tools/greybox/report.js` | mid-range duels overrated close-range squads the AI then bought: Panzergrenadier tank hunters (MP44) rated 91.5 vs infantry, traded at 0.24 in play | tank hunters 91.5 → 42 (Grenadiers 53); Wehrmacht 38 % → 60 % |

Standing (221 matches): American 84 %, Wehrmacht 60 %, Afrikakorps 53 %, British Africa 27 %, British 26 %; first mover
61 % of 38 mirrors (78-match run: 46 %); 29 squads flagged. Every faction's best buys rate alike per cost (Stuart 159,
Humber 177, Brummbär 171, 8-Rad 192 ‰), so the US lead comes from something the duels miss: the British AIs open with
Humbers, which the US Stuart (turn 1) counters.

## 2026-12-03 — D6, tech tiers (user)

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| A skirmish starts with only the HQ; engineers build each tier building on its map site at the CoH3 price and build time (seconds ÷ 10 → turns), the tier below first | `logic/build`, `logic/state`, `production.json` `build` | user: late units should not be on offer from turn 1 (the US Stuart opened every match) | both sides reach T1 by turn 3–5, T2 by 10–15, T3 around 20–25 (test32) |
| HQ makes the CoH3 tier-0 squads of the user's tech trees: DAK + Panzergrenadiers, 250 light carrier; British + Vickers | `production.json` `place` | with tiers built, the HQ roster is the opening; ours had only engineers and recon | DAK without them: 13 %; with them: 94 % |

Standing (221 matches): Afrikakorps 94 %, American 69 %, Wehrmacht 40 %, British 25 %, British Africa 21 %; 32 squads
flagged; missions 21 / 21. Before the HQ rosters: British Africa 79, US 73, British 49, Wehrmacht 36, DAK 13. The opening
decides: whoever fields line infantry first wins the capture race; the next lever is tier-0 squad prices and T1 prices.

## 2026-12-03 — D6, plan steps 1, 3, 4, 5 (user)

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Second side starts with +40 MP / +10 munitions once (SPEC v206), skirmish only | `logic/state` (`skirmish: true`), `economy.json` | first mover won ~68 % with tiers; user: temporary bonuses only | first mover 50 % of decided matches; 35 % of 31 mirrors (may overshoot — watch) |
| Reinforcing: one lost man per order near the own HQ at the CoH3 price | `logic/lifecycle/reinforce.js`, route `Reinforce`, tray | losses were permanent, so quality leads compounded | AI reinforces after retreating |
| AI machine guns: set up before contact, pack up when facing away, turn to the front; not under a mission hold order. Power table: a pin counts as half a kill | `logic/ai`, `tools/greybox/report.js`, `greybox.json` power.pin_weight | Vickers traded 0.03 (set up facing the wrong way, never re-aimed); duels counted kills only | Vickers 0.03 → 0.87, MG 42 0.98; Vickers power 20 → 93 |
| Afrikakorps Panzergrenadiers made in T1, not the HQ | `production.json` `place` | line infantry on turn 2 decided the capture race (DAK 94 %) | DAK 94 % → 31 % |
| AI keeps a tier site's price back only when a builder is near it | `logic/ai` (`build_hold_hexes`) | it held 150 MP for turns while the engineer walked | — |

Standing (149 matches): British 96 %, American 63 %, Afrikakorps 31 %, Wehrmacht 10 %; 21 squads flagged; missions 21/21.
Each AI change reorders the factions (94 % leaders: DAK → US → British). Constant: the opening capture race decides —
the side whose HQ fields cheap capturers first (US Scouts and Pathfinders, British Vickers + Sappers) takes the resource
points, and income snowballs; the Wehrmacht HQ offers only Pioneers and loses it (10–13 % in the last three runs).

## 2026-12-03 — D6, the AI's buying model (power table)

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Larger samples: 12 seeds (384 matches) to confirm, 6 seeds (192) to compare | `tools/greybox/selfplay.js` args | 48 matches a faction swing ±10 % | 384 matches confirmed the 149-match order (British 92, US 65, DAK 29, Wehrmacht 13 %) |
| British recrew mortar (`mortar_81mm_africa_recrew_uk`) not produced | `production.json` british `exclude` | CoH3's squad for a crew that picks up a mortar, not a building's; pop 0; let the AI bypass its one-of-each penalty | fielded in 165 / 192 British matches, exchange 9.85; British unchanged without it (93 %): the AI buys the other mortar |
| Power-table duels throw weapon abilities (grenades, anti-tank grenades, Panzerfausts) like the AI; the TTK report stays weapons-only | `tools/greybox/report.js` (`skills`) | infantry could never hurt a vehicle in the duels, so vehicles looked unkillable (life vs infantry 60 turns) and the AI bought 251 half-tracks over Grenadiers | Grenadiers kill a Stuart in 7 turns (never before); British 93 → 79 % |
| Power-table references include AT guns (57 mm, PaK 40) | `greybox.json` power.references | infantry armies field AT guns; without them light vehicles still rated twice a line squad | half-track 251 life vs infantry 19 → 14; British 79 → 74, DAK 33 → 63, US 72 → 56, Wehrmacht 15 → 7 % |

Standing (192 matches): British 74 %, Afrikakorps 63 %, US 56 %, Wehrmacht 7 %; first mover 57 % (60 % of 48 mirrors).
Three factions within 56–74 %; the Wehrmacht is last in every variant (7–15 %): it opens with an MG 42 and a mortar
(turns 5, 9), Grenadiers only from turn 17, so it loses the race for the points; its Grenadiers trade 0.64 in play
(Tommies 1.21) though their duels are alike. Next: the Wehrmacht specifically.

## 2026-12-07 — one accuracy rule for scatter weapons (user)

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Every weapon that hits by scatter (indirect fire, or direct fire with CoH3 accuracy 0): accuracy = CoH3 accuracy a + (1 − a) × chance a missed shell lands on the target hex. Scott accuracy override removed | `tools/import-coh3/convert.js` (`scatterAccuracy`), SPEC §10, `data/units/american/scott_us/weapon.json` | two models: artillery with CoH3 accuracy 0 used the landing chance (81 mm 1 / .88 / .24), artillery with a small CoH3 accuracy kept it (Stummel, Scott override .05) | changed: Stummel .05 → 1 / 1 / .89, Scott .05 → 1, US 75 mm halftrack .8 / .55 / .3 → 1 / .87 / .64, Tulip rockets .1 → 1 (and their barrages); TTK vs riflemen Stummel 8 → 4, Scott 8 → 3; 0 of 216 flagged; power vs infantry Stummel 61 → 134, Scott 83 → 95 |

Not re-run: self-play (D6 paused). Brummbär, AVRE and StuG III short stay at 1.0: their CoH3 scatter is tighter than a hex,
so every shell lands on it under either model.

## 2026-12-08 — D6 resumed (user): baseline, AI opening (plan step 2)

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Baseline after the scatter-accuracy rule and the map work (no AI change) | — | D6 paused since 2026-12-03 | 192 matches: British 72 %, Afrikakorps 61 %, US 56 %, Wehrmacht 11 %; first mover 57 % (mirrors 63 %) |
| AI opening: in capture mode, until the side has `opening_line` (1) line squads — infantry that captures, not an engineer — it buys only those (a builder still first) | `logic/ai` production, `ai.json` production.opening_line | the Wehrmacht opened Pioneers → MG 42 (turn 4–5) → mortar → Grenadiers on turn 13–17 and lost the point race; British opened Vickers + mortar | Grenadiers on turn 3; 192 matches: British 76 %, US 52 %, Afrikakorps 55 %, Wehrmacht 17 %; MG 42 exchange 0.56 → 0.95; first mover 43 % (mirrors 29 %) |

Kept: the Wehrmacht's first gain since 2026-12-03 and the three others closer (52–76 %). The swing in first-move results shows
how little the seeds vary a match: per faction the 12 mirror matches went all one way (British 11/12 → 1/12, Afrikakorps
12/12 → 0/12). Each pairing plays almost one opening, so a small AI change flips whole rows; win rates measure that one
opening, not the factions. Next: let the AI vary its opening by the match seed (pick among near-best buys), so self-play
samples many openings, then measure again.

## 2026-12-08 — D6: varied AI openings, self-play at 350 tickets (options 1 and 3, user)

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Each buy's score × (1 + `randomness` · u), u in [0, 1) fixed by the match's dice state, the turn and the unit (Wesnoth's recruitment_randomness) | `logic/ai` production, `ai.json` production.randomness 0.1 | one opening per pairing: seeds did not vary the build order | Wehrmacht vs British, test32, seeds 1–4: Assault Grenadiers or Grenadiers on turn 3, mortar on turn 13 / 14 or none |
| Self-play starts with the game's tickets (350, `victory.json`), turn limit 150 | `tools/greybox/selfplay.js` | 120 tickets ended matches in the opening race | 192 matches, all decided, average 47 turns |

192 matches: British 76 %, US 58 %, Afrikakorps 50 %, Wehrmacht 15 %; first mover 39 % (mirrors 31 %). Seeds now vary the
match: pairings with the same end turn on all 6 seeds 11 → 3 of 32. Pairings with the same winner on every seed 15 → 14,
and they now look like real gaps: the Wehrmacht loses 7 of them, the British beat the US in 3 (both maps), 2 are greybox
mirrors. Mirrors on greybox: the second mover won 17 of 18 for Afrikakorps, US and British (Wehrmacht 3/6); on test32
they split (13 of 24 to the second mover).
Kept. Next: the Wehrmacht's weakness is now measured, not an artefact of one opening; greybox's second-mover lead points at
the second-side bonus or that map (options 4 and 6).

## 2026-12-09 — D6: balance by unit stats; 81 mm mortar teams made comparable (user)

Scope (user): the AI is for Player vs. AI campaigns only, so self-play win rates on 1v1 capture maps are no longer the
target; units of one class, price and tier get comparable stats. Self-play stays as a smoke / regression check.

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Importer: CoH3 `WEAPON_OVERALL_ATTACK_SPEED_MULT_ADD` (−0.1) is stored as the multiplier 1 + value (×0.9) | `tools/import-coh3/convert.js` convertVeterancy, re-imported veterancy | `rankMods` multiplies rank values, so −0.1 × −0.5 gave a rank-3 mortar an attack-speed factor of 0.05: 20 shells a turn (Wehrmacht 0.025, 40). Ten veterancy sets (mortars, Whizbang, Stuka halftrack) | `tests/tools/import-coh3.test.js` |
| 81 mm mortar teams (US, Wehrmacht, British; all 240 MP, T1, 4 × 80 HP crew, same gun and barrage) share one veterancy table: rank 1 attack ×0.9; rank 2 damage ×1.15, ability recharge ×0.65; rank 3 attack ×0.75, received damage ×0.8 | `data/units/{american/mortar_81mm_us,german/mortar_81mm_ger,british/mortar_81mm_africa_uk}/veterancy.json` | CoH3 gives the US rank 3 attack ×0.5 (twice the others' rate), the Wehrmacht rank 3 damage ×1.2, the British +15 m range; same price and tier should fight the same | `tests/data/comparable.test.js` |
| US 81 mm mortar loses its rank-1 munition barrages (timed fuze, delayed fuze, airburst) and their unlock entries | `data/units/american/mortar_81mm_us/sbps.json` | the other two teams have no weapon ability past barrage and smoke here (the Wehrmacht flare and British entrenchment are not in the game) | same test: abilities equal |

| US .30 cal HMG gun takes the British Vickers' profile: accuracy 0.75/0.52/0.40 → 0.81/0.57/0.50, shots 58/41/30 → 62/46/33, arc 95° → 110°, suppression 0.015 → 0.0175 (damage, range, crew already equal) | `data/units/american/shared/weapon.json` (also the doctrine paradrop .30 cal) | the four 240 MP HMGs (MG42, MG34, Vickers, .30 cal) scored 8.22 / 7.25 / 7.97 / 6.51 power per 100 cost against infantry; the .30 cal was 13 % under the mean, last on damage and suppression per turn at every range. Accuracy or suppression alone gave 6.66 / 6.80 (power steps by whole turns to pin) | `tests/data/comparable.test.js` with `data/generated/power.json` |
| The four HMGs share one veterancy table (the Vickers'): rank 1 +10 HP; rank 2 +15 HP, suppression ×1.4; rank 3 received damage ×0.8 | `data/units/{american/hmg_30cal_us,german/hmg_mg42_ger,afrika_korps/hmg_mg34_ak}/veterancy.json` | CoH3's rank 3 gave the MG42 attack ×0.8 (25 % more shots) and the MG34 accuracy ×1.2, the only rank bonuses the engine applies; the Vickers and .30 cal got none | same test: ranks equal |

| Afrikakorps Panzergrenadiers 300 → 270 MP (reinforcing a man gets cheaper with it: price ÷ squad size × the reinforce ratio) | `data/units/afrika_korps/panzergrenadier_ak/sbps.json` | the four T1 line squads scored Riflemen 6.29, Grenadiers 7.13, Tommies 7.03, Panzergrenadiers 5.77 power per 100 cost (−12 % from the mean). Price, not weapons: 5 × 100 HP with Kar98k is the squad's CoH3 design. Watch: on 12-03 self-play rated this squad the strongest per cost (Afrikakorps 94 % while it came from the HQ) | 6.25 / 7.07 / 6.97 / 6.36 (−6 to +6 %); `tests/data/comparable.test.js` group `line_infantry` |

Engineers are exempt from the class gate (user, 2026-12-09): they are the builders, so a price or weapon change moves
each faction's opening. Power per 100 cost against infantry: Afrikakorps Panzerpioneers 6.8, US Engineers 4.3, British
Sappers 4.0, Wehrmacht Pioneers 3.5. The gap is fire (38 against 9–13): CoH3 gives the Panzerpioneers accurate Kar98k
rifles that work at mid and far range, the others SMGs that fall off.

Armoured cars are exempt too (user, 2026-12-09): they mix roles (MG, 20 mm, 37 mm), so one class score does not fit.
Power per 100 cost, infantry and armour together (geometric mean): Afrikakorps 8-Rad 4.42, Humber 3.40, German MG car
3.30, 222 3.19, US Greyhound 2.93. The two Stuarts (US, British) match and form the `light_tank` group.

Medium tanks (Sherman US 430, Panzer IV 460, Sherman British 470, Panzer III L 400 MP + fuel) and the two Marders
(280–285) already pass with no change; tanks are scored on infantry and armour together (`against: both`, the geometric
mean): 6.08 / 6.18 / 5.56 / 6.41 (Panzer III +15 % on infantry alone, within on both). Not grouped: Hellcat (T3, 380) and
StuG III G (T2, 380), 5.69 and 7.16 against armour — different tiers.

Class groups and the ±10 % tolerance are in `data/balance/greybox.json` (`classes`); AT guns (270–280 MP, plus the
250 MP 2-pounder) and snipers already pass and are listed so they stay in. Note: the engine applies only accuracy,
received accuracy and attack speed from veterancy ranks; HP, received damage, damage, suppression and range bonuses are
data only for now.

Crew small arms differ (carbine, MP40, Lee-Enfield) but never fire: the crew carries the mortar. Not in this class:
Afrikakorps mortar team (260 MP, call-in only, not buildable), British 4.2-inch (270–315 MP), emplacements, halftracks.

## 2026-12-09 — CoH3 data moved to the latest coh3-data commit

`data/source/coh3` re-pinned from 49fc4dbc (2026-11-18) to 75191d88 (2026-12-03: game data 52564, 52755, 52954) and all
four factions re-imported. One change reaches the roster: the Afrikakorps Panzergrenadier Kar98k's accuracy while
moving 0.6 → 0.5 (power table unchanged: duels do not move). The rest is icons, the Hoff mode, battlegroup command
costs and buildings or abilities not imported.

Follow-up review (2026-12-10) of all 66 changed values, including what the importer skips:

| Change | Reaches our game? |
| --- | --- |
| US Barracks 120 → 100 MP; Wehrmacht Infanterie Kompanie 80 → 100 MP (and their auto-build abilities) | yes: `node tools/coh3/production.js` rewrote the tier build costs in `production.json`; SPEC example updated |
| coh3stats refresh (`node tools/coh3stats/fetch.js`, build `ilbvAV2M…`): no squad price, population, upkeep, HP, armour, speed or weapon DPS changed | nothing to do; only the Black Prince's rank-3 text (+120 → +160 HP from its repair) |
| Panzer IV Command's HE shell (`75mm_panzer_iv_he_ger`): penetration 35 → 65/55/50, AoE radius 6 → 5 m with less blast damage, reload 3.75–4 → 4–4.5 s | no: the importer keeps one weapon per hardpoint (AP); switchable ammo is not modelled |
| BL 5.5-inch howitzer: +40 flat damage per shell now against vehicles as well as buildings | no: `conditional_table` (flat damage by target type) is not imported, so neither bonus applies |
| Churchill / Black Prince combat self-repair 360 → 320 HP; Australian and Coastal Reserves building repair 6 → 8 | text and ability properties only; repairs are not modelled as these abilities |
| Tiger Ace starting XP 3440 → 4470; battlegroup command costs (Bersaglieri bolster 1 → 2, Panzer IV Command 3 → 4) | no: doctrines are picked free here; Tiger Ace XP not imported |
| Triage centre HP 600 → 1200 (US, British); Hoff-mode items; icons | no |

`doctrines.js` placed the Wespe in Blocking Force too (CoH3 now shows the Wespe icon on that battlegroup's Hummel
call-in); `assign` pins it to Mechanized.

## 2026-12-09 — D6: the AI closes in before firing

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| A squad or vehicle that could fire moves first when a reachable hex nearer its target gives an attack worth `advance_gain` (1.3) × firing from here (moving accuracy counted); of those hexes, the safest by the move weights (cover, enemies in range) | `logic/ai` closeIn, `ai.json` move.advance_gain, SPEC §2 | US Riflemen kill Grenadiers in 4 / 5 / 11 turns near / mid / far and the AI fired from the edge of range | test: Riflemen and MP40 Pioneers close in, Grenadiers and Tommies fire from where they stand |

192 matches. Hex by attack alone: British 86 %, Wehrmacht 49 %, Afrikakorps 44 %, US 21 % (squads walked into the open);
by safety: British 82 %, Afrikakorps 50 %, Wehrmacht 35 %, US 33 %; first mover 50 % (mirrors 46 %); 9 of 32 pairings with
one winner on every seed. Riflemen exchange 0.70 → 0.74, Pioneers 0.35 → 0.59. Kept (the AI plays its weapons' range).
The US still fields Scouts and Pathfinders (96 matches each) over Riflemen (27): the power duels stand still, so they do
not credit closing in. The British lead every run since the blast rule (68–86 %): next, why (Tommies 0.93, mortar 86 %).

## 2026-12-08 — D6: the AI's power table credits reach (user: "credit reach")

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Power duels: the outranged side first walks the range gap (⌈gap ÷ its move⌉ turns; structures never close); life averages kill rates over the references | `tools/greybox/report.js` powerTable, reachOf, approachTurns | life was ~20 for every infantry squad (two AT guns that never kill counted 60 turns each), and reach earned nothing, so the US AI stopped buying its mortar | per price: US mortar 6.8 now first among US T1 (Pathfinders 6.7, Scouts 6.6, .30 cal 6.4, Riflemen 6.3) |

192 matches: British 72 %, Afrikakorps 61 %, Wehrmacht 42 %, US 25 %; first mover 51 % (mirrors 58 %); 8 of 32 pairings with
one winner on every seed. The US buys its mortar again (28 → 89 matches) but it trades 1.97 (others 2.9–3.4) and takes
120 per 100 cost (others ~52). Head-to-head (kill turns near / mid / far): Riflemen kill Grenadiers in 4 / 5 / 11, Grenadiers
kill Riflemen in 5 / 7 / 7 — the Garand loses accuracy with range (CoH3), the Kar98k and Lee-Enfield do not; Pathfinders and
Scouts lose to every line squad. Next: US infantry should close to its near band (AI positioning by the weapon's range
profile), not stand at the edge of range.

## 2026-12-08 — D6: fire rate counts the last cooldown; barrages count their firing time

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Magazine time = n × per-shot + (n − 1) × cooldown + max(reload, cooldown) | `tools/import-coh3/fire-rate.js` | the 81 mm mortar (no reload, 7 s cooldown) fired every 3.4 s instead of 10.4 s | 81 mm normal fire 2 shells × 0.89 → 1 × 0.58; vs coh3stats DPS no weapon moves away, 302 → 308 of 366 volley bands within 10 % (flamethrower halftrack +63 → +2 %) |
| Barrage shells per turn = CoH3 shells × 10 s ÷ (recharge + shells × the barrage weapon's cycle) | `tools/import-coh3/indirect.js` barrageUse, convert.js, `tools/coh3/barrages.js` | a free barrage fired 3 shells at full accuracy every turn (6 shells ÷ 20 s recharge), about 5× normal fire, and the AI used it every turn | 81 mm barrage 3 → 2 shells (×0.72); leIG, pack howitzer barrages 2 |
| Ability numbers read in either key order | `tools/coh3/barrages.js` numericProps | the German 81 mm barrage (NUM_SHOTS listed value first) was never imported: the same mortar traded 1.9 against 3.1–4.7 | German barrage, DAK mortar halftrack barrages, three US veteran mortar shells imported |

After the fire-rate fix alone (192 matches): US 49 %, British 76 %, Wehrmacht 24 %, Afrikakorps 51 %; first mover 45 %
(mirrors 48 %); British mortar still 4.7, leIG 9.9 — the barrage, not normal fire, carried them.

After the barrage fix (192 matches): British 81 %, Afrikakorps 57 %, Wehrmacht 53 %, US 10 %; first mover 52 % (mirrors
48 %); 9 of 32 pairings with one winner on every seed. Mortars trade 4.0–4.9 (Wehrmacht 1.9 → 4.05 with its barrage),
leIG 9.9 → 5.7. Not kept as a balance result: every 81 mm mortar now has power 49 (US was 74 on its overstated barrage),
which ranks it under the US Scouts, Pathfinders and .30 cal per price, so the US AI stopped buying it (91 → 28 matches)
and lost the unit that carried it. The power table's life duels have the references shoot from their own range, so
reach (mortars 10 hexes, rifles 6) earns nothing; in play mortars take the least damage per cost of any squad.

## 2026-12-08 — D6: scatter shells hurt squads by blast (mortar dominance, user)

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| A shell that lands on a squad's hex strikes a man for full damage only at `attack.direct_share` (CoH3 accuracy ÷ landing chance; 0 for mortars and most artillery); otherwise blast falloff at the 2.5 m spread to up to the CoH3 member cap. Vehicles still take what lands on their hex. Preview counts the same | importer (`directShare`), `logic/combat` resolveAttack / previewAttack, SPEC §10 | every landed mortar shell killed a man (100 dmg vs 80 HP) and splashed 3 more: ~150 HP per landed shell vs ~66 in CoH3, where the 81 mm has accuracy 0 and hurts only by blast (25 % at the impact, 15 % at 4.5 m). Mortars traded 4.1–4.5, leIG 7.6 | power vs infantry: 81 mm 113 → 74, StuG III D short 53 → 32, Stummel 134 → 95, leIG 115 → 105 |

192 matches: Afrikakorps 67 %, British 68 %, US 42 %, Wehrmacht 24 % (was 50 / 76 / 58 / 15); first mover 40 %, mirrors
50 % (was 31 %); pairings with one winner on every seed 14 → 12. Damage per 100 cost: US mortar 354 → 302 (exchange 4.13 →
3.06), British mortar 293 → 250 (4.46 → 3.80), leIG 442 → 290 but it is shot at less (9.48), Scott 6.07. Kept: the spread
between factions narrowed (61 → 44 points) and mirrors are even. Indirect fire still trades 3–9× its cost: it now does
CoH3 damage per shell, so what remains is reach — 10 hexes against 6 for rifles, every turn, beyond sight — and few
units hunt it. Next: leIG (91 %, 9.5) and how often indirect weapons fire (`indirect.json` usage_turns, shells), or the
AI's counter-battery.


## 2026-12-10 — D6: veterancy by class

Rank effects now come from 15 classes in `data/balance/veterancy.json` instead of each squad's CoH3 table (XP thresholds
stay CoH3's). Gain = rank-3 power per cost with ÷ without the class effects (`node tools/greybox/veterancy.js 100` →
`data/generated/veterancy-gain.json`). Check: class mean ≥ 1.1, every tested squad ≤ 1.35 (`tests/data/veterancy.test.js`).

| Change | Reason | Evidence |
| --- | --- | --- |
| Heavy tanks rank 2 armour +30 → +20 | Churchill 1.37, above the cap: added armour cuts AT-gun penetration sharply on a heavily armoured hull | 1.29 after (Tiger 1.19) |
| Snipers: accuracy and fire rate replaced by received accuracy ×0.8 / ×0.9 and +20 HP | one shot a turn at accuracy 2: accuracy and fire rate did nothing (1.03) | 1.12 |
| Transports: received damage ×0.85, +60 HP, received accuracy ×0.9 | 1.06: their small MGs gain little; a transport's job is to survive | 1.22 |
| Emplacements: fire rate replaced by received damage ×0.9 at rank 3 | 1.05: a 1-shot gun gains nothing from fire rate | 1.12 |
| Gain measured at rank 3 both ways | rank alone made the mortar pit 1.32 (abilities CoH3 unlocks at a rank), so a rank-0 baseline blamed the class for them | mortar pit 1.41 → 1.11 with the same table |

Not measured by the duels: sight, detection, move, cooldowns, ability costs, capture and build speed. Attack speed rounds
shots per turn, so 1- and 2-shot weapons gain nothing from it.

## 2026-12-10 — D6 closed: kits, doctrines, ammo, TTK flags

| Item | Decision | Evidence |
| --- | --- | --- |
| Line-infantry LMG kits: BAR (US, 60), Bren (British and British North Africa, 90), LMG (Afrikakorps, 90) | unchanged; new kit group `classes.kits.line_infantry_lmg`, checked like the unit classes | kitted squad power per (squad + kit) cost within −8 % … +6 % of the mean (`tools/greybox/kits.js 100`). Grenadiers have no LMG kit in CoH3 |
| Doctrine numbers | unchanged | doctrines only unlock CoH3 battlegroup units, kits and conversions (no call-ins or CP abilities yet, P2), so their numbers are their units' and kits', covered by the class and kit checks |
| Unit ammo (`ammo.json`) | unchanged; `tests/data/ammo.test.js` | every armed squad (216) fires every own turn for at least its role's longest expected fight (TTK range top), the least 7.5 turns; duels that run dry are fights the unit cannot win (light guns against medium tanks) |
| Indirect-fire TTK range 2–10 → 2–12 | `greybox.json` ranges | all 8 flagged squads were mortars at TTK 11, slowed on purpose by the blast rule (2026-12-08); the Afrikakorps mortar halftrack (CoH3 role anti_infantry) recorded as an exception |
