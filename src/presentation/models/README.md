# src/presentation/models/

**Layer 1 — Input / Presentation** — The bake engine, unit meshes and the sprites baked from them (docs/art-direction.md
§4, §5; docs/character-plan.md).

## Owns
- the bake engine (`bake.js`, D7-2a, ported from v214's TankBaker): `Mesh` (box, hex8, prismXZ, lathe; `above(z)` a copy cut at a height, `taller(k)` stretched upward in place), the map camera (`viewFor`), Bake Rig A's light (`lightFor`), a z-buffer renderer (`renderMesh`: shadow
  map, sky light, material noise and ground dirt, ambient occlusion, shaded in floats and clamped once so a bright face keeps its hue; no outline; inner depth edges a 1.5 px line at any scale) and `bakeSprite` (fitted canvas, cast
  ground shadow (nothing under the ground casts one: a pit's inside), warm rim); model space x forward, y left, z up (v214's, so its vehicles port unchanged)
- model templates (`mesh.js`): `vehicle` (below); `structure` (structure batch 3: a unit structure built in code, `emplacements.js`, split like a vehicle); `teamWeapon` → { hull (set up), packed (trails closed), centre (the set-up gun's middle on its axis, nearest its pit's contents: drawn on the unit's spot, so a set-up gun stands in the middle of its pit), packedCentre (the packed gun's footprint middle, drawn on the unit's spot on the move), pit (S7: the radius of a gun pit round centre holding the set-up gun's parts under 0.5 m and its crew spots with room), reach (how far its muzzle is ahead of centre), rim (S7 batch 4: how far those low parts reach in each 5° of the map's turn from the muzzle), spots (each set-up crew slot's [turn, reach]) }; the 88 (`flak36`) set up stands on its cross, the bogies and drawbar taken away, its outriggers swung out and four jacks on their pads (S7 batch 4), its men inside its ring (2026-12-26); packed, on its bogies
- vehicles (`vehicles.js`, D7-3 Phase 1): v214's vehicle builders ported unchanged (vertices equal v214's) without the riders
  and markings v214 added: M24, M31, jeep, M29, M3 half-track (M3, 75 mm GMC, M16, ambulance, the assault carrier's hood sandbags), M18, M8 Greyhound,
  M7 (and the Kangaroo on it); Tiger I, Panther, Pz.Bef.Wg. IV, Brummbär, StuG III G (and the Ausf. D on it), Marder III M (and the Ausf. H on its 38(t) running gear), Wespe, Hummel (and the Nashorn on it), Bergepanther,
  SdKfz 251/1 (and the 251/16 and Walking Stuka on it), 251/9, 251/8, 221, Wanze, Opel Blitz (cargo, ambulance), Kettenkrad; Panzer III L (and the Flammpanzer III on it), Sd.Kfz. 231 8-Rad (and the 232's frame aerial); the M3 medium (the Grant's turret; the M31 on it); the Sherman family (M4 75 mm, the Firefly's 17-pounder, M4A3E8, M4(105) with the M1 dozer, the T34 Calliope) and the Panzer IV H (2026-12-16, reuse plan); `VEHICLES` by `builder` id; `vehicle(m, paint)` (mesh.js) moves the mesh under the model's centre (`x0`) and splits off
  the triangles built as the turret (`Mesh.grp` → `Mesh.G`) around its `pivot`
- vehicles from blueprints (`blueprint-vehicles.js`, D7-3 Phase 2): models with no v214 builder, from published data and
  measurements on the user's reference renders (numbers only): Matilda II, Humber Mk III, Dingo Mk II, Bishop, the Archer on its chassis, Churchill IV and AVRE (and the Black Prince, Crocodile, 75 mm, NA75, command and ARV on it), Centaur IV, CMP 15cwt
  (truck, ambulance, quad AA), Sd.Kfz. 250 (/1, /3, /7, /9), 7, 7/1, 9, 254, R75 with sidecar, Carro Armato M13/40, the Semovente 75/18 on its chassis, P26/40, L6/40 (and the flame L6/40 Lf), Sturmtiger, Flakpanzer IV Wirbelwind, HMC M8 Scott, M3 Stuart (Stuart I), Crusader II, III and III AA; the Chevrolet WB 30-cwt LRDG truck (and its 2-pounder portée), from published data only; `BLUEPRINT_VEHICLES` by
  `builder` id, drawn by the same `vehicle()` as Phase 1; a small kit (loft, tracks, VVSS running gear, axle with mudguards, open tub) on vehicles.js's helpers
- team weapons (`team-weapons.js`, D7-2h): v214's crew-served weapon builders ported unchanged without their crews (57 mm,
  3-inch, 105 mm, 75 mm pack howitzer, 81 mm / GrW 34 mortar, M1919, M2HB, MG 42, LG 40, Pak 40, 8.8 cm Flak 36, 2 cm
  Flak 38, 21 cm Obice da 210/22; vertices equal v214's), `TEAM_WEAPONS` by `builder` id, `paletteOf(paint)` the gun
  shades from the side's paint. A gun with `squads` [] (the Obice) is drawn only as an emplacement's: always set up, so
  it has no `packed` slots (structure batch 2). Structure batch 4 adds two built from published data, no drawing traced:
  the QF 25-pounder on its round No. 1 firing platform (`g25pdr`) and the BL 5.5-inch medium gun (`bl55`)
- unit structures built in code (`emplacements.js`, structure batch 3, `docs/structure-references.md`): the German Tobruk
  family from TM-E 30-451 (1945) — the Vf 58c Ringstand (`tobruk_58c`: roof flush with the ground, neck with its ring
  rail, entrance steps; `tobruk_58c_mg42` with the MG 42 (`mg42Body`, team-weapons.js) on a rail mount,
  `tobruk_58c_command` with a periscope and frame aerial, `tobruk_58c_relay` with a 9 m crank mast on guy ropes), the
  mortar Tobruk (`tobruk_mortar`: octagonal pit, the GrW 34 on its floor) and `pak40_parapet` (the PaK 40 behind a
  concrete wall with Type 630's ±32°30′ embrasure); structure batch 5: `pantherturm` (the Panther's turret, cupola and
  all, copied from the `panther` vehicle builder's turret part, on its ring in an octagonal concrete roof) and `tourelle`
  (the French 75 mm R mle 1905 fortress turret raised in its collar), each with a turret part (built while `M.grp = 1`)
  that turns on its own about the model's `pivot`; structure batch 6: `hardpoint` (a sangar of dry stone and sandbags
  open behind, the sangar line's uncoursed stones and `bags()` rows, round the Sd.Kfz. 7/1's Flakvierling 38,
  `flakvierling` of blueprint-vehicles.js, on its own base, its upper part the turret), `tunnel` and `tunnel_network` (a plank collar round a dug entrance, steps down to a door frame
  set into the earth heaped over the gallery, spoil heaps; the Network's bigger) and `dead_drop` (crates, jerrycans and
  flimsies, the back half under 0590's camouflage net on four poles); `EMPLACEMENTS` by `builder` id, `WORKS` their frame's places (neck, MG,
  mortar, PaK, the turrets' roofs, the sangar's wall, the tunnels' collars). A pit is its inner wall down to a dark floor only as deep as the map's 35° view sees past the roof's
  nearest edge (deeper, the wall nearest the viewer would show beyond the roof), guns in it cut there; drawn as a hull
  on the hex centre, its men as `riders`
- soldiers (D7-2b): the imported CC0 man (`data/art/figure/male.json`, from `tools/import-figure.js`; licence beside
  it) turned into a `Mesh` by `skin.js`: linear-blend skinning on its 65-bone rig (`poseBones`, `skinMesh`; garments take the bones' length scale, not their girth), vertex
  colours sampled from its textures, each part (skin, eyes, brows, hair) shaded per `data/art/body.json` (`figureMesh`; vertex colour with tint and region scale, e.g. darker hands: `partColour`);
  the build table there slims the kit's heroic man by bone scale, `manFor(look, seed)` varies height, girth, skin and
  hair per man, `solveLimb` is two-bone hinge IK (hands and feet onto targets, the joint toward a pole, bending only about its bind flex axis)
- garments (`garment.js`, D7-2d): `dressedMesh` dresses the figure in an outfit of `data/art/outfits.json`: CC0 garment
  meshes imported with the body (a whole WWII soldier's uniform fitted onto the body, boots), each colour zone
  recoloured with the vertex's own shade kept, skin under worn garments dropped (by ray at import and by covered
  bones), the garment's own head, hands or feet left out; the outfit's helmet (`headgear.js`, D7-2e) is a shell turned
  from front, side and back profiles traced from photos of the real helmet (`data/art/outfits.json` headgear), with a rim of real thickness, rigid on the head; a soft `cap` (officers, partisans) replaces it where the class says so; kit items (`gear.js`; `gear` in outfits.json: pack, radio, rocket bag, satchel) place reusable `parts` (canteen, haversack, entrenching tool, shoulder straps, sling …), each a few shapes sized from the real item: rounded boxes (`roundBox`), turned solids (`lathe`), side outlines extruded across with chamfered edges (`prism`; a part thinner than the chamfer keeps its plain outline) and straps pressed onto the uniform (`strapOn`), rigid on a bone in the outfit's `paint`
- poses (`poses.js`, D7-2f): `poseFor(fig, poses, name, cls, { build, girth })` turns a key pose (or frame `frame` of a cycle) of `data/art/poses.json` into a pose for `dressedMesh`: body angles, the handling class's weapon (or a held `tool`: binoculars, mine detector, the thrown grenade — each a class U model of small-arms.json, a test checks every tool has one) pinned by an anchor to a bone, hands on its anchors by two-bone IK (hand turned, fingers curled), the figure set on the ground (`pose.offset`); a crew pose's `reach` puts each palm on a point in the figure's frame from the ground (IK with three corrections, fingers curled, empty hands); returns the weapon frame for the small-arms meshes; `ref` puts the hands on a small-arms model's anchors instead of the class's stand-in (a hand's `slide` moves its point along the bore: the firing hand on the wrist of the stock); a variant's hold may give its own `hands`; `variant` takes one of the pose's
  `variants` (body and hold changes; `variantsOf(poses, name, cls)` lists those a class may take)
- small arms (`weapons.js`, D7-2g): `weaponFor(table, weaponId)` maps a unit-data weapon id to a model of `data/art/small-arms.json` (ordered regex rules); `addWeapon(M, table, model, weapon, k)` builds it from gear.js shapes and shared parts (butt stock, scope, bipod, pistol grip, box magazine) in poseFor's weapon frame
- infantry (`infantry.js`, D7-2e): `soldierFor(table, faction, entity)` picks outfit, kit and cap for a unit member entity from `data/art/infantry.json` rules (regex on the entity id; guns skipped)
- line meshes (`lines.js`, T5, docs/terrain-asset-plan.md §2): `LINES` builders by model id, each a run of the given length
  along x centred on 0, whole or broken (a gap with the fallen stones, sandbags, logs or wire beside it): v214's low wall
  (dry stone courses offset half a stone, ivy on some), balustrade and gate pillars (`0710`, `0820`), and new ones: dry-stone
  terrace wall, North African sangar (stacked trapezoid layers), a trench or gun pit lip (`trench_lip`, S7: two courses of bags one deep), mud-brick wall with pilasters, sandbags (two deep at the
  foot), log wall between stakes, palm-frond and wooden fences, hedge and tamarisk windbreak (natural-growth clumps on
  stems), concertina wire on pickets, and the low stone ridge a destroyed wall leaves. `lineMesh(id, colour, { length,
  broken, v, snow })`, seeded by variant; uses props.js's primitives and `palette`
- structure meshes (`structures.js`, T6, docs/terrain-asset-plan.md §2): `STRUCTURES` builders by model id, each built
  to fit its footprint (`cells`: the hex centres in the model frame, metres; x runs along a hex axis): North African
  houses (mud-brick cube, whitewashed courtyard house with an oven and a palm, two-storey arcade house), the mosque (hall,
  dome, minaret, a yard on extra hexes), the tent HQ behind sandbags (aerial mast, map table under a fly), the supply depot
  in dry-stone sangars (gateway left open at the front), the vehicle park under camouflage nets (hoist, tyres, watchtower)
  and v214's stone arch bridge (`0640`; `bridge_wadi`, `bridge`) whose abutments reach the banks; a Bailey bridge
  (`bailey`, T8: olive truss panels either side of a plank roadway on transoms, rakers, timber bankseats, ramps; its chords
  by half panel so a blast takes a panel out); v214's jetty (`jetty`, map decor: a deck on posts from its hex out over the
  next, a landing, two rowboats). Faction buildings
  (`bases.js`, T6 batch 2): v214's Wehrmacht and US bases (`0590`: `de_hq`, `de_barracks`, `de_motor_pool`, `de_air_coy`,
  `de_tank_depot`, `us_hq`, `us_barracks`, `us_support_center`, `us_motor_pool`, `us_tank_depot`; support centres share
  the barracks) built in v214's frame and scaled uniformly (never above 1) to fit the footprint, plus new British ones
  (`uk_hq` Nissen hut and bell tent, `uk_depot`, `uk_vehicle_park` = the vehicle park in olive canvas); a tent or net
  annex goes on a hex the building hardly covers. Capture-point masts (`masts.js`, v214 `0800`): `mast_vp` (lattice
  tower in a sandbag ring with hedgehogs), `mast_res` (pole in a cairn on guys); one hex, intact only. Italy and Ardennes
  houses (`houses.js`, T8, v214 `0710` Faymonville set): `cottage`, `shed`, `farm`, `farm2` (outside stair), `barn` (open,
  on stone pillars), `mill` (lean-to), `boathouse`, `town` (hip roof, quoins), `villa` (terrace with balustrades) and a new
  `church` (nave, apse, bell tower); each fits its hexes with v214's heights (`blocksOf`: a 3.9 m deep block along each row,
  the up to 10 m deep band two offset rows share; the main house on the biggest, wings on the rest), doors on a hex's
  middle, roofs as tiled height fields (gable or hipped) so a hit opens a hole; the look's colour is the roof (terracotta,
  slate). v214's lamp post and flower pot (`lampPost`, `flowerPot` in props.js) serve the houses and the `lamp` / `pots`
  props alike. Shared parts and
  the palette (`structure-parts.js`): footprint maths, v214's bags / net / tent / tower / crate / drum / tyre, markings
  (Balkenkreuz, US star, banner), extrusions. Every model has v214's
  stages (`0710`): `damaged` (a roof hole into a dark room, breach, charred beams, rubble; tents and nets torn and
  slumped; a bridge's parapet run blown off; scorched ground) and `ruin` (wall stumps, floor, rubble heaps and beams below
  3.3 m; tents burnt to frames; a toppled tower; a bridge's spans in the water). `structureMesh(id, colour, { cells, state,
  v, snow })` (null for a model with no builder);
  `createStructureSprites(makeCanvas, { grow, bakes })` (every building but the bridges and the jetty stretched `grow` times upward on its footprint, `Mesh.taller`) → `{ has, draw(ctx, id, colour, x, y, { angle, cells, state, v, snow, scale,
  pitch, bake }) }`, a frame per degree, footprint, stage and zoom bucket; `inFootprint(cells, x, y, margin)`
  (structure-parts.js) for the tests
- terrain props (`props.js`, T4, docs/terrain-asset-plan.md §2): `PROPS` builders by model id, v214's (boulder, hay,
  log, vineyard, cart, pile, crate, drum, tyre, the hedgehog set on three feet), new ones (palm, scree, stone and
  brick rubble; the three dune meshes were dropped in S8, dunes are ground) and natural vegetation (2026-12-19): broadleaf
  trees (oak, tree, orchard, olive, acacia, stone pines) from `grow`n tapered limbs carrying leaf clumps (a subdivided
  icosahedron pushed in and out, normals bent toward the crown, vertex colours dark → light by how sunlit), conifers (fir,
  sapling) as tiers of drooping sprays, cypress spindles, a bare beech of five-deep twigs, bramble stems, shrubs and grass
  blades; foliage is a `soft` material (no inner edge line). `propMesh(id, colour, v, snow = 0)` in the look's colour
  (`'#RRGGBB'`), seeded per variant; `snow` (the look's, 0–1) whitens each vertex by how far its normal faces up
- the sprite cache (`sprites.js`): a vehicle model's `riders` (the R75's driver and sidecar gunner, the crews of open-topped vehicles: `riderFigures`, squad.js) baked into its hull mesh, so the vehicle hides what is inside it, or with `part: "turret"` into its turret, turning with it and cut where the turret ends (`Mesh.above`, bake.js: below that the hull would not hide his legs under the turret sprite); a hull rider is cut at the hull's lowest point (a man standing in a structure's pit ends at its floor); each vehicle part baked once per 15° direction (24 frames) at 32 px per metre and per
  faction paint; drawn scaled to the zoom, the turret on its pivot in its own direction; a squad (D7-2h) as one figure
  per living soldier at its formation slot (its image `figure_scale` × life size, data/art/infantry.json; team weapons and vehicles drawn whole at the same scale with their crews and crew spots: one human scale, 2026-12-20), each look baked on demand at the nearest of 8 directions (least recently used
  dropped past 600 frames / 48 meshes); a team weapon as its gun (packed while MOBILE: with `tow` the set-up gun with its trails open, pitched about its axle, else trails closed; not drawn when a man carries it, the gun mesh then added to his figure on the `load` frame) with its crew sorted in depth around it
- squads (`squad.js`, D7-2h): `formation(n, seed)` slots by squad size (pair, triangle / echelon, diamond / box, wedge /
  staggered line; seeded spacing, turn, jitter, men kept 0.8 m apart), `memberWeapons(unit, units)` the weapon each member
  carries (firingWeapons' order: kits (`members` men each) and loadout weapons to the first living members; `replace_weapon` swaps one), `poseOf(unit, act)` poses to try from morale and
  what the squad does now (aim while firing, walk along a step, run when retreating, flinch when hit, kneel at work; one man throws a
  grenade, one man sweeps with the mine detector while the squad clears a mine, some leaders use binoculars at rest), `squadFigures(unit, units, art, faction, act)` the figures to
  draw (each man in his own variant of the pose, fixed by unit id and slot), `casualtyFigure(unit, member, art, faction, k = 1, crew?)` a fallen man (`fall` frames while k < 1, then `dead`; at his gun slot for a crew),
  `gunScale(gun, sbps)` how much bigger than its builder's gun a squad's gun is drawn (`barrels[sbps]` ÷ `barrel`; `build(m, paint, k)` scales the mesh), `crewSlots(gun, unit)` a team weapon's slots now (`packed` while MOBILE, else `crew`; spots and grips scaled by gunScale), `riderFigures(model, art, faction, id)` a vehicle model's riders (slot pose, the faction's dress by the slot's `entity`, hands on its `grip` points by IK; not squad members), `crewFigures(unit, units, art, faction, gun, act)` its living soldiers at those slots in order (slot pose, own weapon if `armed`; walking along a step (guards then face ahead instead of their slot's `turn`), the push and carry cycles keep their pose; the `carry` slot shoulders the packed gun, `carry_turn`; a slot's `grip` puts the hands of a man moving the gun on its trail end, towbar or wheel by IK, given to `poseFor` as `reach`)

## Public API (`index.js`)
- how sprites get baked (`budget.js`, docs/performance-plan.md steps 1–2): every sprite maker takes `bakes` and asks it
  `bake(make, job)`. `createBakeBudget({ ms = 8, now })` bakes on the page within `ms` a frame (at least one bake a frame);
  `createBakeQueue({ post, wake, local })` collects a frame's misses as jobs (plain data: `{ kind, key, … }`) and at
  `endFrame()` posts them to the bake worker (`bake-worker.js`: the same sprite makers on OffscreenCanvas, each sprite sent
  back as an ImageBitmap), a few at a time: two unit slots (units first, in the order asked) and one for props, buildings
  and line pieces, so a look no longer shown is never baked; it hands a sprite over when its maker asks again, and
  `terrainNews()` says whether drawing the ground's things again could change them. A job the worker fails, or every job
  once the worker is `lost()`, bakes on the page. Both: `startFrame()`, `pending()` (a bake was refused this frame),
  `missed()` (refusals so far: a cache drawn while one was refused draws again). A refused sprite draws the nearest angle already baked, a man his
  last look, else nothing. Each maker's `jobs` (`shape`, `part`, `figure`; `prop`; `structure`; `line`) are what the worker runs
- `createModels(art, makeCanvas, units, { budget = 8, now, bakes })` → `{ startFrame(), pending(), jobs, … }` (without `bakes` a page budget of `budget` ms; a man shows his last look until his new one is baked; a vehicle or gun waits for its shape, the page keeping only its parts' placing data, and shows the nearest step already baked) and `{ has(sbps), pitOf(unit, faction, cap) → { r, reach, bags, open } | null (a set-up team weapon's or an emplacement's gun pit, no more than `cap` m, and muzzle reach in metres on the map, S7 batch 2; a fighting position's `pit`, reach 0; bags false: no sandbag ring, S7 batch 3; open: [turn, half-width] radians from the muzzle where the gun's low parts or its men, an emplacement's shown ones only, pass a pit cut down to `cap`, S7 batch 4), draw(ctx, unit, faction, x, y, { angle, turret, scale, pitch, alpha, spots, sink, lip }) }` (units = data.units: squads too; S7: a squad in a trench stands on `spots(n)` (canvas points), drawn `sink` metres of a man lower and cut `lip` px below his spot)
- emplacements (S7 batch 3, `data/art/models.json` `emplacements`): a unit structure drawn as a team weapon's model, always
  set up, manned by its own men (`crew`: the entity that dresses them; they belong to the emplacement as riders to a
  vehicle), or as a fighting position's pit alone (`pit`, m); `bags` false: no sandbag ring. 27 of the 42 structures:
  the mortar pit, MG fighting positions, the US, British and Afrikakorps base defences, the Vickers nest and the
  Afrikakorps HMG nest (structure batch 1, `docs/structure-model-plan.md`), the 17-pounder, Bofors, 20 mm Flak and 88
  emplacements, the Obice pit (structure batch 2), the 25-pounder and BL 5.5-inch howitzers (structure batch 4), the four
  US fighting positions, the German fighting nest and the US gun pit. Fifteen more are models of class `structure`
  naming their squads (structure batch 3: the German bunkers, the German base defence among them; batch 5: the
  Pantherturm and the Tourelle; batch 6: the Hardpoint, the tunnels and the dead drop), so no structure is a token
- `formation(n, seed)`, `memberWeapons(unit, units)`, `poseOf(unit, act)`, `squadFigures(unit, units, art, faction, act)`, `crewSlots(gun, unit)`, `crewFigures(…)`, `packedNow(unit)` (a team weapon on the move; a unit structure never), `emplacementCrew(unit, gun, entity)` (S7 batch 3: the unit with the men an emplacement shows at its gun's working slots, up to the first armed one, dressed as `entity`), `riderFigures(…)`, `createModels(…).mesh(id, faction)` (a model's parts with its riders), `casualtyFigure(unit, member, art, faction, k, crew)`;
  `createModels(…).drawFallen(ctx, unit, member, faction, x, y, opts)`; draw opts `act` ({ fire } / { throw: k } / { flinch } / { move: k } / { work: k } / { work: k, sweep: true })
- portraits (D7-2i, character-design §5): `leaderFigure(unit, units, art, faction)` (first soldier member at full strength, ready),
  `BUST`, `bustFrame(head, o)` (camera from the Head bone: a raised weapon never moves the frame), `bakeBust(mesh, head, makeCanvas)`;
  `createModels(…).portrait(unit, faction)` → a transparent 320 × 400 canvas, baked once per look, null for vehicles
- `createPropSprites(makeCanvas, { grow, grown, bakes })` → `{ draw(ctx, id, colour, v, x, y, { angle, scale, pitch, bake = true }) }` (the props in `grown`, terrain.json `human_scale`, drawn `grow` times: the human scale; false when
  the model has no builder): each prop baked at the zoom's bake scale at the nearest 15° step, once (oldest dropped past 1500
  frames); `bake: false` draws the nearest step already baked at any bake scale, or nothing (a gliding camera). `PROPS`, `propMesh`;
  `BAKES` [8, 12, 16] px per metre and `bakeScale(scale)` → the smallest at least 1.4× the zoom's px per metre (the art rule's
  "baked at 1.5× display", 2026-12-19: zoom 1 bakes at 8, a third of the time of 16), shared with the line sprites
- `createLineSprites(makeCanvas, { grow, bakes })` → `{ draw(ctx, id, colour, x, y, { angle, length, broken, v, snow, scale, pitch, bake = true }) }`
  (a piece built length / grow long and drawn grow times: it keeps its length, its stones, bags and posts grow with the men)
  (false when the model has no builder): a line piece baked at its angle to 1° (a run turned 180° is the same frame), its
  length to 0.1 m and the zoom's bake scale, once; `bake: false` as for props within 30°. `LINES`, `lineMesh`
- `Mesh` (`add(m, R, t)` keeps m's vertex colours and pattern uv), `viewFor`, `lightFor`, `renderMesh`, `bakeSprite`; `teamWeapon`, `vehicle`, `build`; `TEAM_WEAPONS`, `VEHICLES`, `BLUEPRINT_VEHICLES`, `EMPLACEMENTS`, `WORKS`, `paletteOf`
- `poseBones(fig, pose, build, girth)`, `skinMesh(fig, mesh, bones)`, `figureMesh(fig, look, { pose, man })`, `manFor(look, seed)`,
  `solveLimb(fig, pose, [root, mid, end], target, pole, build, girth, flex = [1, 0, 0])`, `rotation(axis, rad)` (pose: bone name → 3×3 rotation about its head, relative to its parent)
- `dressedMesh(fig, look, wardrobe, outfitId, { pose, man, kit, cap, capColour, mark, net })` (mark: the squad type's { light, deep, on: helmet | band } on the whole headgear or its band and on the armbands, each in the shade `toneOn(mark, under)` picks, the one further in CIE ΔE; figures carry it). A zone colour `'@id'` prints pattern `id` of `data/art/patterns.json` (wardrobe.patterns) on that zone; `net` puts the `net` pattern on the helmet's outside
- patterns: `Mesh.tri(…, uv)` stores per-triangle uv in metres (`Mesh.UV`); a material's `tex` { w, h, sx, sy, idx, pal } is sampled in `renderMesh` with mirrored repeat and scales the vertex colour by pal / 200
- gear parts: a shape takes the outfit's `paint`, or a fixed `colour` (goggle glass) and its own `spec`
- outfit `kit`: the outfit's own webbing (belt pouches, basic pouches), worn before the class kit
- per-squad looks: `data/art/infantry.json` `squads` { outfit, gear, net, cap, cap_colour } (camouflage smock, goggles, helmet net, a soft cap of its own: knit cap, beret, shemagh), applied to every figure of the squad and to its portrait
- `poseFor(fig, poses, name, cls, { build, girth, frame, variant, ref })`, `variantsOf(poses, name, cls)`; `weaponFor(table, id)`, `addWeapon(M, table, model, { R, h }, k)`, `Mesh.add(m, R, t)` (another mesh's triangles turned and moved)

## Not built
- collars, pockets and buttons (D7-2d), headgear, gear and class kits (D7-2e), poses
  (D7-2f), thrown items (grenades, Panzerfaust, satchel: abilities, not carried weapons) and slung weapons (D7-2g), crew poses at the guns (gunner, loader, seated; the crew uses `work` / `crouch` / `binoculars` for now), own models for the stand-ins (`stands_in`) and per-class formations on the map (D7-2h), portraits (D7-2i) (docs/character-plan.md §6); the other factions' vehicles,
  the Sherman variants and the vehicle templates (D7-3, `docs/vehicle-model-plan.md`)

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- know unit stats or rules (which squads a model draws comes from data/art/models.json)
