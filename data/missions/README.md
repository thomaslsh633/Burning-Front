# data/missions/

One folder per mission: `data/missions/<id>/mission.json` (schema `data/schema/mission.schema.json`, design
`docs/game-design.md` §6, rules `src/logic/mission`). `npm run build:data` checks every reference and compiles each mission
into `data/generated/missions/<id>.json` (areas as hex lists) plus `index.json` for the menus.

| Field | Form | Notes |
| --- | --- | --- |
| `id`, `map` | ids | `id` = folder name; `map` a map in `data/maps` |
| `name`, `briefing` | i18n keys | text in `data/i18n/*.json` |
| `player` | `blue` \| `red` | the side the player commands; it moves first |
| `turn_limit`, `par_turns` | turns | lost after `turn_limit`; the third star for a win within `par_turns` |
| `sides.<team>` | `{ faction, budget?, allowed?, deploy?, units? }` | `units`: `[{ id?, sbps, hex, facing?, stance? }]`; an `id` names a unit for objectives and triggers; with `allowed` and `deploy` (an area) the mission starts in deployment: the player buys allowed units with `budget` and places them in the area |
| `areas.<id>` | `{ hexes }` or `{ hex, radius }` | used by objectives, triggers and deployment |
| `objectives` | `[{ id, type, text, primary?, hidden?, … }]` | `destroy { targets }` · `capture { point \| area }` · `escort { unit, area }` · `reach { area, units? }` · `hold { area, until }` · `survive { until, units? }` · `eliminate` · `protect { targets }` · `unseen { units? }` (failed once the enemy sees one; protect and unseen only fail, and count as done at a win) |
| `fail` | `[{ type: turn_limit \| all_lost }]` | a failed primary objective always loses |
| `groups.<id>` | `{ order: hold \| defend \| attack, area? }` | the computer side's orders (D5-2): hold where it stands, defend an area (go there and hold it), attack toward an area and seen enemies; a unit joins with `group` (placed or spawned); a unit with no group holds |
| `triggers` | `[{ id, when, do }]` | when (all must hold): `turn`, `objective_done`, `destroyed`, `area` + `team`, `point` + `team`; do: `{ team, spawn: [unit] }`, `{ message }`, `{ objective, set }`, `{ team, resources }`, `{ group, order, area? }`; each fires once |

Missions (D4 tests, `node tools/greybox/missions.js` → `reports/greybox/missions.md`; the enemy is the computer player with group orders):
- `test_reach` — US: reach the ridge; a secondary machine gun; a protected patrol; a reserve at turn 4.
- `test_hold` — British: keep Afrikakorps out of the village until turn 8; two waves (turns 3, 6); a secondary machine gun.
- `c1_1_1` — Campaign 1, 1-1-1 *Fortress Perimeter Recon* (tutorial, map `tobruk_perimeter`): Afrikakorps scouts reach
  three observation points (the knoll, the wadi head, the dunes); secondary: stay unseen. Brück's messages teach moving,
  cover, sight.
- `c1_1_2` — Campaign 1, 1-1-2 *Ras el Medauar Heights* (tutorial, map `ras_el_medauar`): take Posts R6 and R7 on
  Hill 209 (capture by area); secondary: lose no squad. Brück's messages teach setting up the machine gun, suppression
  and pinning, closing in. Built 2026-12-20, saved as built 2026-12-26; the user's review is still to come (check its
  line points then).
- `c1_1_3` — Campaign 1, 1-1-3 *The Siege Line* (tutorial, map `tobruk_salient`): Afrikakorps holds the trenches before
  Hill 209 until turn 8 against Australian infantry and two waves with Matildas (turns 2, 4); secondary: keep both
  anti-tank guns. Brück's messages teach setting up guns in their arc, MG overwatch (Hold), the mortar barrage into fog,
  and the Matilda's front armour.
- `test_escort` — US: bring the engineers to the bridge; a secondary supply depot; a hidden anti-tank gun revealed when
  the column reaches the crossing.
