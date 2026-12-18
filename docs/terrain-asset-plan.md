# Terrain and map-object assets: rules and plan (2026-12-18)

Status: **proposed** — needs the user's approval before any asset work. Scope: the ground, linear features, map objects,
lines, structures and their destroyed states for Campaign 1 (North Africa) first, Italy second (release scope, SPEC §10).
It refines `docs/art-direction.md` §2.3, §5 and §11; where they differ, §11's geometry rules stand (see §1).

Reference: the Burning Bridges graphics in the user's `burning-bridge-data` repository (`gfx.zip`: `tileset`,
`tilesetWinter`, `mapobjects`, `mapobjectsWinter`, `Destroyed`, `WaterSplash` atlases and their TexturePacker `.txt` /
`.xml` sprite lists; `data.zip` `level_tiles.dat`). **Reference only**: its images, sprite sheets and maps are never
copied, traced or converted into this repository (as `data/source/burning-bridges/README.md` already says for its
mechanics); only its structure — what kinds of tiles and objects a hex war map needs, how many variants, how intact and
destroyed states pair up — informs this plan.

## 1. What Burning Bridges does, and what carries over

| Burning Bridges (fixed camera) | Count / size | This game (map turns in 60° steps, art-direction §11) |
| --- | --- | --- |
| **Gameplay tile types** separate from art (`level_tiles.dat`): plain (forest / sand / snow), forest, village, river, water, coast, mountain, crater, agriculture, bridge, tank barrier, blocked, border … plus "shadow" variants | ~20 | Same split, already in place: `data/rules/terrain.json` ids (9 grounds, 11 objects, 8 lines, 8 structures) are the rules; art maps each id to an asset per theatre (§3). |
| **Ground tiles**, one sprite per hex: Grass 28, Sand 27, Mud 27, MudSand 12 | flat-top hex, 72 × 54 px (squashed 0.75) | **No per-hex sprites**: a per-hex sprite cannot follow a rotating, squashed view without seams. Each ground is a **2D material** painted in world space as one merged region through the view transform; variety comes from 3–5 texture variants and macro noise instead of 27 hand tiles. |
| **Transition tiles**: sand ↔ grass ↔ mud edges; WaterRiver 48, WaterRiverSea 30, WaterSea 19 bank / coast pieces | ~100 | **Procedural borders**: noise-perturbed ground borders (≤ 0.2 hex) blended over ≤ 15 % of the hex radius; water banks perturbed the same way (§11.3). No transition sprites. |
| **Road pieces** per hex (straight, bends, junctions) | 35 | **Edge-midpoint rule** (§11.2): roads, tracks, streams and trenches drawn procedurally from each hex and its neighbours; fixed widths at the edge midpoints. |
| **Map objects**, free-placed sprites that ignore the grid: large patches (GrassPatch up to 195 × 162 px ≈ 3 hexes, SandPatch, MudPatch, AirfieldPatch), hills, cliff pieces, tree clusters, villages, fields | ~90 families, 2–12 variants each | Same idea, two kinds (§2): **flat decals** (patches, fields, craters, tracks, scorch) painted in world space; **raised props** (trees, rocks, walls, buildings) as 3D meshes baked per view angle. Placement seeded by the hex key, 1–5 instances, jittered, allowed to overhang neighbours. |
| **Intact / destroyed pairs**: City ↔ CityRuins, Village ↔ VillageRuins, forest ↔ ForestBurn, fields ↔ FieldsBurn; bridges in 6 broken states (`Destroyed`) | every destructible | **Rule**: every destructible asset ships with its states (§4). |
| **Theatre variants**: `tilesetWinter` / `mapobjectsWinter` keep the same names with snow art | 2 sets | Theatre is data: same ids, a theatre picks materials, palette and prop models (§3). Winter is out of release scope; North Africa then Italy. |
| **Effects**: WaterSplash, small splash, underwater explosion, water impact (sprite animations) | — | D7 effects (art-direction §5.5); listed in §5 P7 only. |
| **Atlases** packed by TexturePacker with polygon trimming | 1024–2048 px sheets | Sprites are baked at run time from code and cached (no files to pack); one terrain atlas ≤ 2048 × 2048 per theatre (art-direction §5.2). |

What carries over: logic and art kept apart; few gameplay types, many art variants; large irregular patches to hide the
grid; every destructible object with its broken states; a theatre swaps the art under the same ids. What does not: per-hex
ground sprites and hand-made transition and road pieces (they need a fixed camera).

## 2. Asset rule: 2D or 3D

One test decides: **does it stand up from the ground?**

| Class | Rule | Made as | Drawn |
| --- | --- | --- | --- |
| **G — ground material** (2D) | flat, covers whole hexes | procedural texture written in code (seeded noise layers, art-direction §2.1 T1 limits: low contrast, low frequency, period ≥ 6 hexes); CC0 textures only if procedural cannot reach the look (licence in `assets/LICENSES.md`) | world-space merged region per ground into the terrain cache, rebuilt per yaw |
| **F — linear feature** (2D) | flat, follows hexes and neighbours: road, track, street, stream, river bank, trench cut | procedural from the edge-midpoint rule | into the terrain cache over G |
| **D — decal** (2D) | flat, irregular, free-placed: sand / hardpan / scrub patches, crater, scorch, tyre and track marks, field rows, wadi bed | procedural shapes (noise-edged blobs, radial crater, stripe fields) | into the terrain cache over G and F |
| **P — prop** (3D) | rises above ~0.3 m: rock, boulder, bush, scrub clump, palm, acacia, olive, cypress, pine, dune crest, rubble, debris, tank trap, wreck | mesh written in code (like the vehicles: `presentation/models` primitives), no imported meshes | baked to a sprite per yaw (6 yaws: a static prop needs only 6), depth-sorted with units |
| **L — line** (3D) | an obstacle on a hex edge or polyline: stone wall / sangar, low wall, rubble wall, sandbag row, wire, fence, hedge, balustrade | a short segment mesh per kind, repeated along the line | per segment, depth-sorted; HP changes swap to the damaged mesh |
| **S — structure** (3D) | buildings, HQ, production buildings, bunkers, bridges, emplacements' pits | mesh written in code, footprint = the structure's hexes | baked per yaw, depth-sorted; states per §4 |
| **E — effect** (2D sprite frames) | splash, dust, smoke, fire, explosion | particles and baked frames (art-direction §5.5) | effect layer |

Rules shared by all classes:

1. **No foreign art**: geometry and textures are written in code; nothing from CoH3, Burning Bridges or the reference
   folders is copied, traced, converted or committed (the vehicle rule, now for terrain too).
2. **Scale**: a hex is 7 m across the flats (`data/balance/scale.json`); props and structures are modelled in metres at
   real size (a palm 8–12 m, a sangar wall 0.8–1.2 m, a desert house 3.5 m to the parapet).
3. **Values**: art-direction §2.1 bands — G and F at T1 (L* 30–65, chroma ≤ 25, no local contrast above ±6 L* inside a
   hex); D within T1 ± 8 L*; P, L, S at T2 (ground ± 10–20 L*, chroma ≤ 35). No T3 look-alikes (no soldier-sized dark
   blobs, no bright specks) in G, F or D.
4. **Rotational neutrality**: no baked light or direction in G, F, D (the sun is applied per yaw when the cache is built);
   P, L, S are lit by the one sun rig when baked.
5. **Seeded placement**: every instance position, rotation and variant comes from the hex key (or line id and segment),
   so the same map always looks the same and nothing is stored per instance.
6. **Logic first**: an asset never changes what a hex is. Cover, sight, cost and HP come from `data/rules/terrain.json`;
   a prop may overhang a neighbour hex but the tap and the rules still go to the hex centre.
7. **Budget**: ≤ 2048 × 2048 terrain atlas per theatre after baking; props baked at 1.5× display scale, ground at 1×
   (art-direction §5.2).

## 3. Inventory: every terrain id and its asset (North Africa → Italy)

Data home (proposed): `data/art/terrain.json` — per theatre: light, palette, and for each `terrain.json` id its class,
material / model ids, variant count and instances per hex. Code home (proposed new folder, CLAUDE.md "propose before
code"): `src/presentation/terrain/` (ground painter, features, decals, placement) and the prop / structure meshes in
`src/presentation/models/` beside the vehicles.

| Rules id | Class | North Africa (Campaign 1) | Italy (Campaign 2) |
| --- | --- | --- | --- |
| ground `desert` | G | sand #B59A6E, 3 variants (rippled, flat, wind-scoured) + sand patches (D) | — |
| ground `plains` | G | hardpan / gravel serir #A08560, scrub flecks | grass #8A8D5E |
| ground `field` | G + D | irrigated plot (oasis edge) with row stripes | wheat / vine rows #9B7E5E |
| ground `road` | F | graded track #C2AE86, two ruts; Via Balbia asphalt strip on coast maps | white road #B3A68D |
| ground `cobblestone` | F | town street (Tobruk, Bardia) | village street |
| ground `shallow_water` | F | wadi pool / salt pan edge | stream, ford |
| ground `deep_water` | G + F | sea (harbour, coast) with perturbed bank | river |
| ground `snow`, `ice` | — | out of release scope | — |
| object `crater` | D (+ low P rim) | shell crater, 3 sizes | same |
| object `trench` | F + L | dug-in trench with sandbag lip | same |
| object `bush` | P | camel thorn / saltbush clumps | broom, maquis |
| object `dune` | P | dune crest, 3 shapes (long, barchan, low) | — |
| object `rubble` | P | stone rubble | brick and tile rubble |
| object `forest_light` / `forest` / `forest_dense` | P cluster | palm grove / acacia, 2 / 4 / 6 trees | olive / cypress / pine |
| object `rock` | P | limestone outcrop, escarpment blocks | grey rock |
| object `debris` | P | fuel drums, crates, a truck chassis | carts, beams |
| object `tank_trap` | P | steel hedgehogs | same |
| line `stone_wall` | L | **sangar** (dry-stone breastwork) | terrace wall |
| line `low_wall`, `rubble_wall`, `balustrade` | L | mud-brick wall, broken wall | stone, broken, villa balustrade |
| line `sandbag_row` | L | sandbags | same |
| line `wire` | L | concertina on pickets | same |
| line `fence`, `hedge` | L | palm-frond fence; (no hedge in desert) | wooden fence, hedge |
| structure `house_small` / `house` / `house_large` / `church` | S | flat-roofed whitewashed / mud-brick, mosque for church | stone, terracotta roofs, church |
| structure `hq`, `production`, `production_heavy` | S | tent HQ, sangar-walled depot, vehicle park | farmhouse HQ, barns, workshop |
| structure `bridge` | S | wadi bridge (stone) | stone and Bailey bridges |
| wrecks (vehicle, emplacement) | P | burnt hulk, scattered gun pit | same |
| new, map-design §3.4 theatre presets | — | escarpment (cliff faces from elevation), wadi (elevation + shallow water), minefield marker | terraces |

## 4. States of destructible assets

| Asset | States (after Burning Bridges' pairs) | When (rules) |
| --- | --- | --- |
| Building (S) | intact → damaged (holes, scorched, ≤ 50 % HP) → ruins (rubble footprint) | structure HP (`logic/terrain` durability) |
| Bridge (S) | intact → damaged → collapsed (span in the water, abutments stand) | bridge HP; rebuilt bridges go back to intact |
| Line (L) | intact → broken (gaps, toppled sandbags, cut wire) → gone | line segment HP |
| Tree cluster (P) | standing → burnt (black trunks) → stumps | later: forest burning (handover open issue) |
| Field (D) | green / ripe → burnt stubble | later, with fire |
| Vehicle / gun | the model's wreck pose (blackened, turret off) | lifecycle wreck |
| Ground | craters added as D decals where heavy shells land (later: craters, handover open issue) | terrain changes overlay |

## 5. Plan (each step: a preview sheet, the art check of art-direction §9, then the user's approval and a commit)

| Step | Work | Output | Gate |
| --- | --- | --- | --- |
| **T0 Rules and data form** | this document; `data/art/terrain.json` with its schema (theatre → id → class, material, model, variants, instances); the new `src/presentation/terrain/` folder README | data file passes `npm run check` | approval of this plan |
| **T1 Ground painter** | replace the grey per-hex fill: merged world-space regions per ground, procedural North Africa materials (sand, hardpan, track, scrub), macro noise tint, perturbed biome borders, terraces with earth cliff faces, grid as an overlay (≤ 15 %) | `test32` and a desert test map at 6 yaws × 3 zooms | seam test (art-direction §11.5): no seam line, no gap, honeycomb invisible with the grid off |
| **T2 Linear features** | roads / tracks (edge midpoints, widths), wadi water and sea banks, trench cuts | a road / water test map | junctions, bends, dead ends all read; no direction cue |
| **T3 Decals** | sand / hardpan / scrub patches spanning 1–3 hexes, craters (3 sizes), tyre tracks, scorch | preview sheet | ground still T1; patches hide the grid |
| **T4 Props, batch 1** | rocks, scrub, camel thorn, dunes, palms, acacia, tank traps, drums and crates, rubble | sheet of every prop at 6 yaws beside a soldier and a Panzer III | scale, value band, no floating (every mesh touches the ground) |
| **T5 Lines** | sangar, sandbags, concertina wire, mud-brick wall, palm fence, with broken states | a line test map | lines read as lines at zoom ×0.5; broken states clear |
| **T6 Structures** | desert houses (3 sizes), mosque, tent HQ, depot, vehicle park, stone bridge, bunker; intact / damaged / ruins | sheet + a village test map | footprints match the hexes; ruins read as passable rubble |
| **T7 Effects** | dust, sand burst on shell hits, water splash | in-game playback | budget of art-direction §5.5 |
| **T8 Italy set** | grass, terraces, olive / cypress, stone and terracotta villages, hedges, river and Bailey bridges | as T1–T6 | as above |

Then the Campaign 1 missions (1-1-1 needs T1–T5: desert, hardpan, tracks, rocks, scrub, dunes, sangars, wire).

## 6. Open questions for the user

1. **Per-hex tiles or world-space painting?** This plan keeps art-direction §11 (world-space painting, no per-hex
   sprites) because the map turns in 60° steps. Burning Bridges-style per-hex tiles would need a fixed camera (no map
   rotation), which changes SPEC §9.
2. **Procedural textures only, or CC0 textures too?** Procedural keeps everything in code and in the repository;
   CC0 textures look richer but live in `assets/` (on the user's computer) with licences.
3. **New terrain ids for North Africa** (escarpment edge, wadi, minefield marker, palm grove as its own forest kind):
   rules changes in `data/rules/terrain.json` and SPEC, or art-only variants of the existing ids?
