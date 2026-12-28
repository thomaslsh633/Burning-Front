# The AI buys upgrades and conversions: plan (2026-12-28)

**Done (2026-12-28):** built as planned: `refits` in `src/logic/ai/ai.js`, `ai.json` `refit`, `tools/greybox/upgrades.js`.

Roadmap essential 1 (`docs/roadmap.md`). Today the computer player (`src/logic/ai`) buys units, reinforces, repairs and
fortifies, but never sends an Upgrade or Convert command. So its Shermans never get the .50 cal, its paratroopers never
get bazookas, and its Panzer III never gets the long 50 mm gun.

## Where things stand

- 85 squad upgrades and 38 conversions exist (item 7).
- The AI buys units by combat power per price: √(fire × life) ÷ price. The numbers come from simulated duels
  (`data/generated/power.json`, written by `tools/greybox/report.js`). It mixes the infantry and armour scores by the share
  of vehicles among the enemies it sees.
- The duel tool already accepts upgrades (`tools/greybox/kits.js` uses it for the kit balance check). But it fits them
  by writing the id, so HP or men an upgrade adds are not counted.

## How it works

**1. What an upgrade is worth: measured, like units**
- A new tool, `tools/greybox/upgrades.js`, duels each squad with each of its upgrades and writes
  `data/generated/upgrade-power.json`: the squad bare and with each upgrade, from the same run.
- It covers 103 squad–upgrade pairs: every upgrade whose effect a duel can show (a weapon, a swap, HP, men,
  penetration). That takes about 9 minutes at 100 seeds.
- `power.json` is left as it is, so the balance numbers you closed stay unchanged.
- The duel fits upgrades through `combat.addUpgrade`, so side skirts count their +80 HP and the Commando bolster its
  two men.
- A conversion's worth comes from `power.json`: the unit it becomes against the unit it is.

Sample (20 seeds, power vs infantry / vs armour):

| Unit | Bare | With the upgrade |
| --- | --- | --- |
| Sherman, .50 cal | 30.4 / 23.5 | 35.9 / 23.7 |
| Paratroopers, bazookas | 22.4 / 7.3 | 18.3 / 22.3 |

The AI buys the bazookas when it sees tanks, and not against infantry only.

**2. When the AI buys: a new step after production, best first**
- **Who:** an own unit with its action left, and no seen enemy within `quiet_range` (8 hexes, the overwatch range).
  Buying spends the action, so a unit about to fight keeps its shot. It still moves afterwards. A unit produced this turn
  counts, so a fresh Sherman at the HQ can take its .50 cal at once.
- **What:** each upgrade and conversion that unit can buy now. The rules check it as they do for the player: cost,
  limit, requirements, and for a conversion not engaged.
- **Score:** the power it adds (with the armour mix production uses) per resource spent.
- **The bar it must clear:**
  - at least `min_gain` (10 %) more power: no near-free swaps;
  - at least `ratio` (1.0) × the unit's own power per price: worth as much as buying more of that unit, as the kit check
    counts it.
- **Order:** the best one first, then the next, until nothing clears the bar.
- **Reserves:** it keeps a reserve of each resource after paying (munitions 50 for grenades and mines, manpower 200,
  fuel 50). Production goes first, so upgrades use only what is left.
- **No flip-flopping:** a free swap back and forth (StuG short ↔ long gun) needs the 10 % gain each way, so it does not
  swap every turn.
- **Skipped:** conversions into unarmed units (medical half-tracks and trucks), conversions that lose a role the AI needs
  (an engineer into a non-builder), and upgrades a duel cannot measure (Question 1).
- All numbers go in `data/balance/ai.json` under `refit`.

**3. Fairness**
The step is deterministic: the same state gives the same buys. Ties go in the order units act. The mirrored-position
test in `tests/logic/ai` must still pass.

## Build steps

1. **Data:**
   - `tools/greybox/upgrades.js`;
   - the duel fits upgrades through `addUpgrade`;
   - `upgrade-power.json`, loaded with the game data;
   - a test that every measurable pair has a row.
2. **AI:**
   - the refit step in `ai.js` and the `refit` block in `ai.json`;
   - Node tests:
     - a quiet Sherman with munitions buys the .50 cal;
     - one with an enemy close by does not;
     - the reserve holds;
     - the Panzer III takes the long 50 mm;
     - paratroopers take bazookas only against armour;
     - a StuG does not swap back the next turn;
     - medical conversions are skipped;
     - the mirror test still passes.
3. **Check:**
   - a short AI-vs-AI run before and after, to report how win rates move (no tuning: balance is paused);
   - a browser check of an AI turn that buys an upgrade;
   - a sheet.
4. **Docs:** SPEC §2 Computer player line, the AI README, CHANGELOG, roadmap, handover.

## Questions for you

1. **Upgrades a duel cannot measure:** spotting scopes (18 squads), Long War Veterans (33), Medical Supplements (10),
   capture cables, the Stuart kit, Tulips, the hand mortar, the sniper spotter. *Recommended: the AI skips them for
   now.* Giving them a value is a balance judgement. The other option: buy them with spare munitions (above 150),
   cheapest first.
2. **Reserves:** munitions 50, manpower 200, fuel 50 kept after any upgrade or conversion. *Recommended: these.*
3. **Research:** the AI never researches. So the kits that need research (the Riflemen BAR and M1941) stay out for it. *Recommended: leave it; AI research would be its own step.*
4. **Balance:** win rates will move once the AI upgrades. *Recommended: I report the before/after numbers and tune
   nothing, since balance is paused.*

## Not in this plan

- The AI researching or choosing doctrines by plan (it takes the first doctrine).
- Difficulty profiles.
- Global upgrades (roadmap Later).
