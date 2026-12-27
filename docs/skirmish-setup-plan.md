# Skirmish setup: plan (2026-12-27)

**Done 2026-12-27:** as planned, with three changes found while building it. The page address carries the choices as
text, so `logic/state` has `skirmishChoices` to read them back: anything missing or not offered falls back to the data's
default, and the bonus is held to its steps and limits. "Fog off" reads "whole map in sight", not "everything shown",
because concealed units and mines stay hidden. With fog off every hex counts as seen, so there is no blind fire (SPEC:
a seen hex is attacked through its target).

The skirmish setup screen asks for the map, the mode, each side's faction, who plays red and a seed. Every skirmish then
starts the same way: 600 manpower, 10 munitions and 20 fuel, 350 victory tickets, fog of war on, and the side moving
second gets +40 manpower and +10 munitions once. v214 let the players set these before the battle (`docs/feature-gap.md`
L3). This plan brings back the options the rewrite's rules can use.

**What v214 offered, and what this plan does:**

| v214 option | v214 choices | Plan |
| --- | --- | --- |
| Starting resources | Standard 600 · Reinforced 2,000 · Heavy 3,500 · Total war 6,000 | The same four. Standard is 600 MP / 10 MU / 20 FU. The larger ones give 60 munitions and fuel at 7 % of the manpower (140 / 250 / 420), as SPEC §2 already says (v206) |
| Victory tickets (victory-point mode) | 250 short · 350 standard · 500 long | The same three, for both sides. Not shown in annihilation mode |
| Round limit (annihilation mode) | none · 20 · 30 | The same three. Not shown in victory-point mode. The rules have it already (`match.roundCap`: after the last round, the side whose surviving units are worth more wins); the screen never offered it |
| Second-mover bonus | MP +40 (steps of 10, up to 200), MU +10 (steps of 5, up to 100), FU +0 (steps of 5, up to 100) | The same three steppers, starting at `economy.json` `second_side_bonus`. SPEC §2 says it is "editable in setup"; today it is fixed |
| Fog of war | on · off ("everything shown") | The same. Off: both sides see every hex. Concealment stays (my choice): a unit in a bush, a forest or a building, or a camouflaged one, still needs an enemy close enough to spot it (CoH3 detection), and mines stay hidden until found. Direct fire still needs the shooter's own line of sight |
| CP bonus for holding a point 5 turns | off · on | Left out: the rewrite has no command points |
| Commander names | free text | Left out |

The defaults are today's game: Standard, 350 tickets, no round limit, fog on, +40 / +10 / +0.

**How it works:**
- The numbers go in `data/balance`, with their schemas:
  - `economy.json`: `start_resources` (the four presets, Standard first as the default) and `second_side_bonus_limits`
    (step and maximum per resource);
  - `victory.json`: `ticket_choices` [250, 350, 500] and `round_cap_choices` [0, 20, 30].
- The menu (`presentation/ui/menu.js`) reads them; `app/menu.js` loads the two balance files. Each option is a row like
  the ones there now. Tickets are hidden in annihilation mode, the round limit in victory-point mode. The choice goes to
  the game page in its address, as the map and the factions do now.
- `app/boot.js` `startMatch` turns the address into the match setup: resources from the preset, tickets for both sides,
  the round limit, fog and the bonus.
- Logic:
  - `createMatch` takes `fog` and `bonus`. Fog off is stored as `match.fog: false`, so old saves stay valid. The bonus
    replaces `economy.json`'s `second_side_bonus` for that match.
  - `vision.visibleHexes` returns every hex when fog is off. Attacks, spotting stops, the computer player, mission checks
    and the map's fog tint all read it, so nothing else changes.
- Labels in `data/i18n` (English and Korean).

**Steps:**
1. Data and logic: the balance keys and schemas, `createMatch`, `visibleHexes`, tests.
2. The menu rows and the `startMatch` wiring, tests.
3. The sheet and the docs.

**Check:**
- Tests:
  - Reinforced gives both sides 2,000 / 60 / 140, and the second side gets the bonus that was set;
  - 500 tickets for both sides; a round limit of 20 ends an annihilation match after round 20;
  - fog off: every hex is seen; a mortar can fire at a squad across the map that it could not see with fog on;
  - fog off: a camouflaged unit beyond detection range stays unseen; a rifle squad still cannot shoot through a house;
  - the menu: the defaults match today's game; tickets hidden in annihilation; the choices reach `onStart`, and the
    address gives back the same setup.
- `npm run check` and `npm test`.
- The sheet: the setup screen in both modes, on a phone-sized landscape page; one map with fog on and off.

**Docs:** SPEC §2 (the setup screen line and the start resources line), `docs/feature-gap.md` L3, the
`presentation/ui` and `logic/vision` READMEs, the CHANGELOG, `docs/handover.md` and `docs/roadmap.md` (item 2 done).

**Left out:**
- The CP bonus (no command points in the rewrite) and commander names.
- Missions keep their own budgets and fog; these options are for skirmish only.
- The screen does not remember the last setup between visits (v214 did). It is a small change, made on request.
