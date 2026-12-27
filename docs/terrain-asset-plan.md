# Terrain and map-object assets: rules and plan (2026-12-18)

Status: **approved** 2026-12-18 (decisions in §6, legacy reuse in §7); T0 done. Scope: the ground, linear features, map objects,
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
| **Theatre variants**: `tilesetWinter` / `mapobjectsWinter` keep the same names with snow art | 2 sets | Theatre is data: same ids, a theatre picks materials, palette and prop models (§3). North Africa, Italy, and the Ardennes winter (in scope since user 2026-12-19). |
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
| **P — prop** (3D) | rises above ~0.3 m: rock, boulder, bush, scrub clump, palm, acacia, olive, cypress, pine, rubble, debris, tank trap, wreck | mesh written in code (like the vehicles: `presentation/models` primitives), no imported meshes | baked to a sprite per 15° step at the view's pitch, each instance turned by a multiple of 60° (a camera turned 60° reuses every frame); drawn in the cached terrain pass, back to front with the raised hexes; units are drawn over props (T4 decision: props never hide a unit) |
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

## 3. Inventory: every terrain id and its asset (North Africa → Italy; winter in `data/art/terrain.json`)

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
| ground `shallow_water` | G | wadi pool / salt pan edge | stream, ford |
| ground `deep_water` | G | sea (harbour, coast) with perturbed bank | river |
| ground `snow`, `ice` | G | — (`none`) | — (`none`); winter: snow #D9DDE2 with wind drifts and trodden patches, ice #B9C6CF with cracks and dusting (2026-12-19) |
| object `crater` | D (+ low P rim) | shell crater, 3 sizes | same |
| object `trench` | F + L | dug-in trench with sandbag lip | same |
| object `bush` | P | camel thorn / saltbush clumps | broom, maquis |
| object `dune` | G (S8) | rippled sand risen into a soft ridge on the ground surface (the T4 meshes were dropped) | — |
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
| Tree cluster (P) | standing → burnt (black trunks) → stumps | not planned: forest burning excluded (user, 2026-12-27) |
| Field (D) | green / ripe → burnt stubble | later, with fire |
| Vehicle / gun | the model's wreck pose (blackened, turret off) | lifecycle wreck |
| Ground | craters added as D decals where heavy shells land (later: craters, handover open issue) | terrain changes overlay |

## 5. Plan (each step: a preview sheet, the art check of art-direction §9, then the user's approval and a commit)

| Step | Work | Output | Gate |
| --- | --- | --- | --- |
| **T0 Rules and data form** (done 2026-12-18) | this document; `data/art/terrain.json` with its schema (theatre → id → class, colour, width, models, variants, instances, source); the new `src/presentation/terrain/` folder README; `tests/data/terrain-art.test.js` (every id covered per theatre, class fits the rules group, T1 band, maps use only ids their theatre has) | data file passes `npm run check` | approval of this plan |
| **T1 Ground painter** (done 2026-12-18) | replace the grey per-hex fill: merged world-space regions per ground, procedural North Africa materials (sand, hardpan, track, scrub), macro noise tint, perturbed biome borders, terraces with earth cliff faces, grid as an overlay (≤ 15 %) | `test32` and a desert test map at 6 yaws × 3 zooms | seam test (art-direction §11.5): no seam line, no gap, honeycomb invisible with the grid off |
| **T2 Linear features** (done 2026-12-18; water stays a ground region) | roads / tracks (edge midpoints, widths), wadi water and sea banks, trench cuts | a road / water test map | junctions, bends, dead ends all read; no direction cue |
| **T3 Decals** (done 2026-12-18; scorch moves to T7: it comes from fire in play, not from the map) | sand / hardpan / scrub patches spanning 1–3 hexes, craters (3 sizes), tyre tracks, scorch | preview sheet | ground still T1; patches hide the grid |
| **T4 Props, batch 1** (done 2026-12-19; Italy's v214 trees, tufts, carts and piles ported with it; reeds ported, placed when a ground look gets scatter) | rocks, scrub, camel thorn, dunes, palms, acacia, tank traps, drums and crates, rubble | sheet of every prop at 6 yaws beside a soldier and a Panzer III | scale, value band, no floating (every mesh touches the ground) |
| **T5 Lines** (done 2026-12-19; v214's low wall, balustrade and gate pillars ported; Faymonville's walls, hedges and fences from v214; props and lines bake at 8 / 12 / 16 px per metre by zoom) | sangar, sandbags, concertina wire, mud-brick wall, palm fence, with broken states | a line test map | lines read as lines at zoom ×0.5; broken states clear |
| **T6 Structures** (batch 1 done 2026-12-19: the North African set, v214's stone bridge and its damaged / ruined stages, built to fit any footprint; batch 2 done 2026-12-19: v214's Wehrmacht and US bases scaled to fit their footprint, new British HQ / depot / vehicle park, capture masts on every point; the jetty moves to T8 (v214 placed it by hand; our maps have no decor layer yet); the bunker is an emplacement engineers build, a unit, not a map structure) | desert houses (3 sizes), mosque, tent HQ, depot, vehicle park, stone bridge, bunker; intact / damaged / ruins | sheet + a village test map | footprints match the hexes; ruins read as passable rubble |
| **T7 Effects** (done 2026-12-19: bursts by weapon and ground, vehicle dust, scorch; presentation/render effects.js) | dust, sand burst on shell hits, water splash, scorch | in-game playback | budget of art-direction §5.5 |
| **T8 Italy set** (batch 1 done 2026-12-20: v214's Italy houses (0710) fitted to their footprint with its heights, damaged and ruined, a new village church, snow on Ardennes roofs; presentation/models houses.js. batch 2 done 2026-12-20: a map `decor` layer (visual only) with v214's jetty, lamps, pots, carts, piles, cypresses; the Bailey bridge beside the stone one; olive groves in rows across hexes; Faymonville dressed as the Italy test map) | grass, terraces, olive / cypress, stone and terracotta villages, hedges, river and Bailey bridges | as T1–T6 | as above |

Then the Campaign 1 missions (1-1-1 needs T1–T5: desert, hardpan, tracks, rocks, scrub, dunes, sangars, wire). 1-1-1 built
2026-12-20: `data/missions/c1_1_1` on the map `tobruk_perimeter`.

## 6. Decisions (2026-12-18, user approved the plan)

1. **World-space painting** (art-direction §11) is kept; no per-hex tile sprites, the map keeps turning.
2. **Ground detail from v214's painter** (user 2026-12-18): tiled detail textures were tried and discarded; the ground
   painter is v214's per-pixel `v99Paint` ported to world space (a `surface` per look, theatre `tones`; see
   `presentation/terrain/README.md`). **No CC0 or other downloaded textures** unless the user approves that asset first.
3. **New terrain ids** (user 2026-12-18, replaces "no new ids"): grounds `hardpan`, `wadi`, `mud`, `marsh` and objects
   `scree`, `olive_grove`, `vineyard`, with design values in `data/rules/terrain.json` (SPEC §terrain). Salt flat was
   offered and not taken.
4. **Winter theatre** (user 2026-12-19, replaces "winter out of release scope"): `winter` (the Ardennes, art-direction
   §2.3) has a look for every id: snow and ice surfaces, slush roads, snowy spruce and bare beech, snowdrifts (the dune
   ridge in snow, S8); props take a `snow` cover (upward faces whitened). Its ground band is L* 50–88 (`t1_lightness`). Lines and
   structures are named as Italy's and wait for T5/T6.
5. **Natural vegetation** (user 2026-12-19, replaces the v214 tree ports): trees and bushes grow from tapered branching
   limbs with clustered, vertex-shaded leaf clumps (no inner edge lines); the model ids stay, the v214 builders for them
   are gone.

## 7. Legacy (v214) 3D map models to reuse (user 2026-12-18)

v214 already built ~45 map objects as code meshes on its software baker (`TankBaker.Mesh`: box, lathe, materials), at
true scale (1 hex = 7 m), mostly for the Faymonville map (an Italian-front-style village). `src/presentation/models/bake.js`
is that baker ported (vertices equal v214's), so these builders port **unchanged**, as the vehicles and team weapons did
(docs/vehicle-model-plan.md reuse plan): same vertices, no v214 wrappers or map placement code, palette taken from the
theatre (`data/art/terrain.json`) where the builder hard-codes colours. Their placement code (Faymonville reference
coordinates) is not reused; placement is §2 rule 5.

**Port unchanged** (geometry kept; theatre palette):

| v214 builder (file) | Becomes (rules id → asset) | Theatre | Step |
| --- | --- | --- | --- |
| `cottage`, `shed` (`0710` v146) | `house_small` | Italy, Ardennes | T8 batch 1 (done: fitted to the footprint) |
| `farm`, `farm2`, `barn`, `mill`, `boathouse` (`0710`) | `house` | Italy, Ardennes | T8 batch 1 (done; farm2 with an outside stair, the barn falls to pillar stumps) |
| `town`, `villa` (`0710`) | `house_large` | Italy, Ardennes | T8 batch 1 (done; the town house two storeys, the villa's terrace on a deep footprint) |
| `damaged()` / `ruin()` stages for any house built on its `DIMS` (`0710`) | the damaged and ruined states of every house (§4), also the new desert houses | both | T6 (done: a roof hole, breach, charred beams and rubble; stumps and rubble heaps for a ruin; every structure) |
| `low_wall`, `balustrade` with states 0–2 (`0710`), `gatepost` (`0820` v157) | lines `low_wall`, `balustrade` (+ gate pillars at the ends of a run), whole and broken | Italy | T5 (ported 2026-12-19) |
| stone arch `bridge` (`0640` v138) | structure `bridge` (Italy); the one-arch cut of it for the wadi bridge | both | T6 (done: arches by span, abutments on the banks) |
| `jetty` (`0640`) | harbour / river decor beside `deep_water` | both | T8 batch 2 (done: map `decor`, from a shore hex out over the water) |
| `cypress`, `cypress2`, `tree`, `orchard`, `vineyard` (`0710`), `oak`, `tuft` (`0780` v153), `pines` (`0770` v152) | `forest_light` / `forest` / `forest_dense` clusters, `vineyard` vine rows (cut to 3 rows), grass tufts | Italy | T4 (ported, then replaced by natural vegetation 2026-12-19: same ids); T8 batch 2 (done: olive groves in rows across hexes, `rows` in the look) |
| `lamp`, `cart`, `pile`, `pots` (`0710`), `hay`, `log` (`0770`) | `debris` and decor | Italy | T4 (cart, pile, hay, log); T8 batch 2 (done: lamp, pots as props, placed as map decor) |
| Wehrmacht `hq`, `barracks`, `support_center`, `motor_pool`, `air_coy`, `tank_depot`, `outpost`, `doc_inf`, `doc_mech`, `doc_air` (`0590` v133) | Wehrmacht `hq`, `production`, `production_heavy` | Italy | T6 batch 2 (done: hq, barracks (also the support centre), motor pool, air company, tank depot; outposts and doctrine buildings have no map structure) |
| US `hq`, `barracks`, `support_center` (Quonset), `motor_pool`, `tank_depot`, `outpost`, `doc_*` (`0590`) | US Forces `hq`, `production`, `production_heavy` | Italy | T6 batch 2 (done: hq, barracks, Quonset support centre, motor pool, tank depot) |
| victory-point mast `vp`, resource-point pole `res` (`0800` v155) | capture point markers (both kinds) | both | T6 batch 2 (done: `mast_vp`, `mast_res` on every point hex, every theatre) |

**Port and adapt** (geometry kept, a desert variant on it):

| v214 builder | Desert asset | Step |
| --- | --- | --- |
| `boulder` (`0770`) | `rock` limestone outcrop (repainted; bigger, flatter blocks for escarpment rock) | T4 |
| `tuft`, `reeds` (`0770`, `0780`) | dry grass tufts on `plains`; reeds at oasis `shallow_water` | T4 |
| hedgehogs from the `vp` mast (`0800`) | `tank_trap` steel hedgehogs on their own, set on three feet (v214's stood on one bar end) | T4 |
| `bags`, `crate`, `drum`, `tyre` helpers (`0590`) | `sandbag_row` segment; `debris` fuel drums, crates, tyres | T4, T5 |
| `net`, `tent`, `tower` helpers (`0590`) | camouflage nets, Afrikakorps / British tent HQ and depots, watchtower | T6 (done: tent HQ, sangar depot, vehicle park) |
| `low_wall` (`0710`) | **sangar** (`stone_wall` in North Africa): uncoursed dry stone, no coping, desert stone | T5 (done: stacked trapezoid layers) |

**Not reused**: `lilac`, `lavender`, `flowerbed`, `planter` (garden decor no map needs); v214's 2D canvas drawings of
trees, rocks, craters and houses (`0440` v99: replaced by the 3D props and the decals); hedges and fences (v214 drew
them as 2D strokes: new meshes in T5 / T8). v214's 2D ground painter (`0440` v99: domain-warped borders, relief
shading) and continuous roads (`0750` v151: Chaikin-smoothed polylines) are the **logic reference** for T1 and T2,
re-written in `src/presentation/terrain/`, not copied.

**New** (no v214 model): palms, acacia, camel thorn / saltbush, dunes, flat-roofed desert houses and a mosque, a church
(Italy), concertina wire, palm-frond fence, hedge, Afrikakorps and British faction buildings, the Bailey bridge.

Code home: `src/presentation/models/` next to the vehicles: `structures.js` (desert houses, bridge, jetty, stages), `houses.js` (Italy and Ardennes houses, church),
`bases.js` (faction buildings), `masts.js` (capture masts), `structure-parts.js` (shared parts), `props.js` (trees, rocks, tufts, debris), `lines.js` (wall, sandbag, wire, fence segments); each builder
keyed by the model id `data/art/terrain.json` names.

## 8. Legacy Faymonville (v214) analysis (user 2026-12-18)

v214's only full map, rendered from `npm run legacy:build` and read from its code (`legacy/js/chains/loadFaymonville.js`,
`0610` layout, `0710` set dressing, `0630` relief, `0740` and `0770` finishing). Ours is `data/maps/faymonville`, converted
by `tools/maps/import-legacy.js`.

**Layout.** 48 × 48 hexes, of which 890 (39 %) are playable; the rest is scenery: 1220 forest, 193 river and lake, a rocky
bank either side of the stone bridge. Historical, not mirrored: Allied HQ north-west, Axis HQ south-east, the river and
the bridge along the north edge, a lake south of the villa; 3 VPs, 8 munition, 4 fuel and 4 manpower points in 18
sectors. Playable ground: 81 % plains, 15 % road (137 hexes, two long cross-map roads and village lanes), 34 field
hexes, 1 cobblestone; objects are sparse (27 bush, 25 forest, 9 rubble, 6 rock); relief 759 / 117 / 14 hexes at
levels 0 / 1 / 2 (two hills with level-2 crowns, a ridge, the villa terrace).

**How v214 drew it.** One continuous painted ground, no visible grid: dark green grass with large irregular dirt patches,
grey gravel roads with soft dark edges, the HQ sectors packed sand, pale flagstone in front of each door, slopes with a
hillshade instead of cliff steps, the forest a dense dark pine canopy, the river dark with rocky banks. On top: eight
house models (mill, farm, town house, shed, cottage, barn, boathouse, villa; terracotta roofs, true scale, 1 hex = 7 m),
yard walls with gate pillars on three sides of every house, 11 low-wall and balustrade runs as light-cover edges,
hedges and fences, about 30 placed props (carts, crate piles, pots, lamp posts, cypresses, vine rows, an orchard) and
seeded natural scatter (oaks, pine clumps, grass tufts, reeds, hay bales, boulders, logs).

**What our copy lacks, and what to do.**

| Gap | Effect | Action |
| --- | --- | --- |
| no `theatre` in the map | painted with North Africa sand; it is an Italian village | `meta.theatre: "italy"` (done with this step) |
| no lines at all: the importer dropped every wall, balustrade, hedge and fence | 0 cover edges where v214 had light cover around the village and the villa | port the runs (`V146_LINES`, the v135 hedges and fences, the v152 yard walls) as map `lines` (done T5: 24 wall and balustrade runs as polylines, 80 hedge and fence edges) |
| 1220 scenery forest hexes drawn as stand-in marks | busy dots around the play area | forest floor painted in the forest colour as v214 did (this step); trees as props (done, T4) |
| field hexes are plain brown | v214 showed vine rows and wheat | vine-row hexes become `vineyard`, the orchard `olive_grove` (done T8 batch 2: 5 vineyard, 3 olive grove hexes; the other field blobs stay wheat) |
| reeds on the lake shore, rocky bridge banks | art only in v214 | done T8 batch 2: the lake's shallow rim is `marsh`, the bank rocks by the bridge `scree` (all scenery, no rule change) |
| v214's 30 placed props and the jetty | dropped by the importer | done T8 batch 2: map `decor`, 18 props and the jetty (8 that now fall on a house, in water or in forest left out) |
| v214's stone bridge on the north road | the importer kept its hexes as road: the road crosses the painted river with no bridge | open: a `bridge` structure there would be a gameplay change (it can be destroyed) |
| slopes with hillshade | ours keeps terraces with cliff faces (T1 decision) | keep; revisit only if the user asks |
| flagstone at doors, packed-sand HQ grounds | v214 art only | decals around structures (T6) |

Faymonville becomes the Italy test map for T8.
