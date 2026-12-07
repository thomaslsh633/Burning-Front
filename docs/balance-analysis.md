# Balance analysis (D6, 2026-12-03)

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
