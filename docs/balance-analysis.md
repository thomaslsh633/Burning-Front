# Balance analysis (D6, 2026-12-03)

> Scope changed 2026-12-09 (user): the AI plays only Player vs. AI campaigns, so D6 no longer tunes 1v1 capture-map win
> rates from self-play. Balance is by unit stats: units of one class, price and tier get comparable stats across factions
> (`docs/dev-plan.ko.md` D6). The self-play analysis below stays as a record.

Why the four factions are unequal in AI self-play, and what to change, in order. Evidence: `reports/greybox/selfplay.md`
(149 matches, both maps), a greybox sample of 64 matches, opening timelines on test32 (each faction against the Wehrmacht,
3 seeds), the CoH3 source data. Changes made so far: `docs/balance-log.md`.

## Standing

| Faction | Win rate | Army fielded per match (cost) | Squads per match | Damage dealt ÷ taken | Match length |
| --- | ---: | ---: | ---: | ---: | ---: |
| Afrikakorps | 92–94 % | 1341 | 5.1 | 2.24 | 24 turns |
| US | 52–60 % | 1964 | 8.9 | 0.77 | 31 |
| Wehrmacht | 31–42 % | 1914 | 8.1 | 0.76 | 32 |
| British | 13–15 % | 1952 | 7.5 | 0.93 | 31 |

The Afrikakorps wins with the smallest army, fastest: it does not out-spend, it out-fights.

## Causes, by weight of evidence

1. **The opening line squad.** With tiers built by engineers, a faction's first line infantry arrives when its HQ makes
   one or its T1 stands. Afrikakorps Panzergrenadiers come from the HQ on turn 2; Grenadiers turn 5; in AI play US
   Riflemen and British Tommies turn 17 (the AI buys Pathfinders, Humbers, the Vickers first). The capture race and the
   ticket bleed are decided in these turns.
2. **One squad is far stronger for its price.** `panzergrenadier_ak`: 363 damage per 100 cost, exchange 2.66; the next
   line squads 1.0–1.24 (Grenadiers, Tommies), engineers about 0.5. Not an import error: CoH3's DAK Kar98k does 16 damage
   per shot against the Grenadier's 14 and cycles in ~2.4 s against ~4.3 s (twice the damage per man); our turn values
   keep that ratio. CoH3 offsets it in real time (bleed, reinforcing, micro); a turn game does not.
3. **No reinforcing.** CoH3 squads refill models at a cost; here losses are permanent, so a squad that loses fewer men
   keeps its firepower and the lead compounds. This multiplies cause 2.
4. **The first move is back.** Same-faction matches: the first mover wins 63–72 % (48 matches, about 68 %); against the
   Wehrmacht every faction won 3/3 moving first. Likely the tier race (the first side builds and earns first). SPEC
   already has a fix that the rewrite never implemented: the second side gets +40 MP / +10 munitions once (v206).
5. **How the AI uses units, not the units.** British Vickers trades at 0.03 (bought on turn 2, never set up to suppress);
   the AI delays line infantry for scouts and armoured cars; its buying model (duels) counts kills, not suppression or
   abilities; it does no research. This drags the British and the US, whose openings lean on team weapons and recon.
6. **Import leftovers (smaller).** Scatter weapons with CoH3 accuracy 0 hit at 1.0 (Brummbär, AVRE, StuG III short);
   captured Royal Engineers vehicles sit in the British T3.

## What to do, in this order

| # | Change | Where | Expected effect | Cost |
| --- | --- | --- | --- | --- |
| 1 | Second-side bonus, as SPEC v206: +40 MP / +10 munitions once | `logic/state` setup, `data/balance/economy.json` | first mover back near 50 % | small |
| 2 | AI opening: a line infantry squad first (before recon, team weapons, armoured cars) | `logic/ai` production | US / British line squads on turn 2–5, not 17 | small |
| 3 | AI team weapons: set an MG up facing the enemy before it is in range; value suppression (time to pin) in the power table | `logic/ai`, `tools/greybox/report.js` | Vickers, MG 42, .30 cal worth their price | medium |
| 4 | Reinforcing (CoH3 core rule): a squad near its HQ or a reinforcement vehicle buys back a lost model at its CoH3 cost, one action | new rule (`logic/lifecycle`), SPEC | losses no longer permanent; quality leads compound less | medium–large, needs your decision |
| 5 | Then per-squad tuning (D6-4), with reasons: Panzergrenadier (DAK) price to its measured value, or limit it at the HQ | `data/units/afrika_korps/...` | DAK toward 50–60 % | small each |
| 6 | Import rule for scatter weapons (one accuracy model) — **done 2026-12-07** (balance log): CoH3 hit or a miss landing on the hex | `tools/import-coh3` | Stummel / Scott hit like the mortars; Brummbär / AVRE / StuG short stay 1.0 (tight scatter) | medium |

Why this order: 1–3 fix the measurement and the AI (a fair test), 4 changes a rule that shapes every number, and only
then are unit numbers tuned, so a price change is not compensating for an AI habit or a missing rule. Re-run
`node tools/greybox/selfplay.js 4 greybox,test32 7` after each.

Decisions for the user: reinforcing (4) yes / no; Panzergrenadier (DAK) at the HQ — re-price, limit, or move to T1 (5);
one scatter-accuracy rule (6).

## Why self-play results are one opening per pairing, and what other games do (2026-12-08)

### Causes, with evidence

1. **The AI never varies.** It picks the best-scoring buy and move every time; the match seed only changes the dice. For
   one pairing, seeds 1–4 give the same build order to the turn (Wehrmacht vs British on test32: Pioneers 1, Grenadiers 3,
   MG 42 6 / Sappers 1, Tommies 3, mortar 4, Vickers 7 …). In the 192-match run, 15 of 32 pairings had the same winner on
   all 6 seeds; each faction's 12 mirror matches went nearly all one way.
2. **One victory point decides the match, and fighting does not move the tickets.** greybox and test32 have a single VP;
   tickets drain only from VP lead (and, at VP parity, from resource-point control), never from losses. With seeds 1–4 the
   tickets at turns 5, 10, 15, 20 and 25 were identical while the damage dealt differed by up to 16 % (British vs US on
   greybox: 4273–4972 HP). Whoever's line squad holds the middle hex first bleeds the other side.
3. **Short matches.** Self-play used 120 tickets (SPEC default 350; fixed 2026-12-08, option 3), so the opening race ends the match before armies
   matter. At 350 tickets some pairings start to vary by seed (US vs Afrikakorps: 2 wins each over 4 seeds, turns 42–64);
   others still end identically (British vs US: turn 39 on every seed).
4. **So faction results measure how soon a faction fields a squad that can take and hold the centre**, which is why each
   AI change reorders the factions and flips the first-move rate (57 → 43 % with the opening rule): the Wehrmacht HQ offers
   only Pioneers, the British the Vickers + Sappers, the US Scouts.

### What other games do

| Game / field | What it does | What it suggests here |
| --- | --- | --- |
| Computer chess (TCEC) | Engines may not use their own books; every game starts from an organiser-chosen opening, and each opening is played with both colours ([TCEC openings FAQ](https://tcec-chess.com/articles/TCEC_Openings_FAQ.html)) | Self-play should start from many openings, each played from both sides (we already play both orders) |
| Battle for Wesnoth AI | `recruitment_randomness` adds a random value to each recruit's score; `recruitment_diversity` favours units rare on the map; the Experimental AI's default noise is 0.1 ([AI Recruitment](https://wiki.wesnoth.org/AI_Recruitment), [Experimental AI](https://wiki.wesnoth.org/Experimental_AI), [config spec](https://wiki.wesnoth.org/User:Flixx/Configuration_Specifications)). Players report a random recruiter is not much weaker | Seeded noise on the AI's buy scores (small, like 0.1) |
| AlphaStar (StarCraft II) | A league of main agents and exploiters keeps strategies diverse; plain self-play narrows onto easy strategies ([DeepMind](https://deepmind.google/discover/blog/alphastar-grandmaster-level-in-starcraft-ii-using-multi-agent-reinforcement-learning/)) | A few AI plans (capture rush, tech first, support weapons first) picked by the seed, so self-play samples different strategies |
| Restricted play (Jaffe, U. Washington; AIIDE) | Balance measured by pitting agents that are barred from an option against normal agents ([thesis](https://digital.lib.washington.edu/researchworks/handle/1773/22797), [AIIDE](https://ojs.aaai.org/index.php/AIIDE/article/view/12513)) | Per-unit reports: win rate when a faction may not buy unit X shows how much X carries it |
| Company of Heroes 2 / 3 | Most maps have three VPs; drain follows the difference in VPs held; VPs give no resources, resource points are separate ([coh2.org VP guide](https://coh2.org/guides/107552/know-your-map-victory-point-mechanics)); CoH3 drains faster per tick ([coh2.org](https://coh2.org/topic/111176/title/post/894523)) | Balanced maps with three VPs (centre + two flanks): no single hex race decides, and a side can trade one VP for another |
| Go, Hearthstone, Advance Wars | Fixed compensation for the second player: komi (6.5–7.5 points, [Wikipedia](https://en.wikipedia.org/wiki/Komi_(Go))), The Coin ([wiki](https://hearthstone.wiki.gg/wiki/Coin-related)); Advance Wars map makers design against first-turn advantage, e.g. the first player's first income reduced ([AWBW guide](https://thegamerasd.github.io/AWBW-Mapmaking-Guide/beginner/introduction_to_fta.html), [TV Tropes](https://TVTropes.org/pmwiki/pmwiki.php/Main/FirstPlayerAdvantageMitigation)) | Keep the second-side bonus, but tune it only once results vary; until then it tips one deterministic line |
| Card-game prototyping (Google, Chimera) | Re-run self-play after every rule change and compare ([Google Research](https://research.google/blog/leveraging-machine-learning-for-game-development/?m=1)) | What `selfplay.js` already does; it needs varied play to mean anything |

### Options, in order

| # | Change | Kind | Effect | Needs |
| --- | --- | --- | --- | --- |
| 1 | Seeded noise on the AI's buy scores (`ai.json` production.randomness, ~0.1), from the match rng | AI (players' opponent too) | different build orders per seed; mirror test still holds | your OK (opponent less predictable) |
| 2 | AI plans chosen by seed: capture rush / tech first / support weapons first (weights on line squads, tier sites, team weapons) | AI | samples strategies, not just orders | 1 first |
| 3 | Self-play at the real 350 tickets (or both 120 and 350) | measurement | the fight starts to count | nothing (slower runs) |
| 4 | Three VPs on balanced maps (centre + two flanks, symmetric) | map / rule | no single-hex race; more turns of contest | your decision (map design) |
| 5 | Restricted-play report: each faction without each unit | measurement | shows which units carry a faction | after 1–3 |
| 6 | Re-tune the second-side bonus | rule value | first mover near 50 % | after 1–4 |

Unit prices and stats stay as they are until 1–4 are in: tuning against one deterministic opening chases noise.
