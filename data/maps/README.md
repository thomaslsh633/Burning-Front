# data/maps/

The maps `skirmish` and `faymonville` are converted from v214 for reference (their buildings are tier sites since 2026-12-08: t1, t2a, t2b, t3; Faymonville had none and got four per side near each HQ); new maps are made from scratch: `greybox` (20×12, stage G test ground: an HQ and every tier slot per side, points, a hill, forest) and `river` (22×14, 2026-12-11: a deep river with two bridges and a central ford; HQ, tier sites and deployment as skirmish).

One folder per map: `data/maps/<id>/map.json` (schema `data/schema/map.schema.json`, design `docs/map-design.md`).
`npm run build:data` checks and compiles every map into `data/generated/maps/<id>.json`; the game reads only the compiled map.

| Layer | Form | Notes |
| --- | --- | --- |
| `meta` | `{ id, kind, cols, rows, theatre?, name, briefing? }` | `id` = folder name; `kind`: `balanced` (a 180° turn of itself, checked by the build; the only kind balance runs use) `historical` (real layout, uneven) or `mission` (a campaign mission's own map, not offered in skirmish); `name` / `briefing` are i18n keys |
| `legend` | `{ ground: { code: id }, objects: { code: id \| null } }` | one character per hex in the row layers |
| `ground`, `objects` | rows of codes | ground ids and hex objects from `data/rules/terrain.json` |
| `elevation` | rows of digits | one step = `elevation_height` (data/balance/vision.json) |
| `bounds` | rows of `.` / `#` | `#` = scenery outside the play area (seen, never entered) |
| `hexes` | `{ "c,r": { ground?, object?, elev?, oob? } }` | single-hex overrides |
| `lines` | `[{ id, kind, points: [[x, row], …], team? }]` | walls, hedges, fences, sandbags, wire at any angle; a line takes the hex edge whose centre-to-centre segment it crosses. `x` is in hex columns (odd rows sit half a hex right), `row` in rows |
| `edges` | `{ "c,r,d": kind }` | a line on exactly one edge (d = 0 E, 1 SE, 2 SW) |
| `structures` | `[{ id, kind, hexes, team?, name? }]` | buildings (house_small … church, hq): HP by size, garrison, collapse |
| `production` | `[{ id, type, team, hexes, kind? }]` | tier buildings: `type` is the tier slot `t1`–`t3`, a branch with a letter (`t2a`, `t2b`; any other type is a build error; each faction's CoH3 building per slot in `data/rules/production.json`); also structures of `kind` production (T1–T2, default) or production_heavy (T3), so they block movement and can be destroyed. The HQ is a `structures` entry of kind `hq`. No doctrine buildings |
| `points` | `[{ id, kind: vp \| manpower \| munition \| fuel, hex, radius, sector?, name }]` | zones are the hexes within `radius` |
| `sectors` | `[{ id, hexes }]` | supply areas; left out: one per HQ and per resource point, made at build (`logic/terrain` autoSectors, SPEC §3); `[]` = none |
| `deploy` | `{ team: { zone: [hexes] \| { rows: [a, b] }, rally } }` | deployment zone and retreat point |
| `placements` | `[{ team, sbps, hex, facing?, stance? }]` | units at match start |
| `mines` | `[{ team, hex }]` | |
| `decor` | `[{ kind, hex, to?, at?: [east, south], angle? }]` | set dressing no rule reads: the theatre's `decor` look by kind (`data/art/terrain.json`: jetty, lamp, pots, cart, pile, cypress, tree); `to` a neighbour hex it runs out over (a jetty), `at` metres from the hex centre, `angle` degrees clockwise from east |

Check a map or mission by eye with `node tools/maps/preview.js <map or mission id>` (after `npm run build:data`):
it writes `reports/maps/<id>.svg` (terrain, lines on their edges, structures, tier sites, points, deployment, units;
for a mission also its areas and spawns) and `reports/maps/<id>.md` (counts per terrain, line edges, structures, sectors,
the mission's sides, objectives and triggers). The game page is not needed.

No display text in a map file: names live in `data/i18n` under `map.<id>.…`.
`skirmish` was made 180° symmetric (2026-12-07); `faymonville` keeps its historical, asymmetric layout. Both were converted from v214 by `node tools/maps/import-legacy.js` (what was left out:
`reports/maps/legacy-import.md`).
