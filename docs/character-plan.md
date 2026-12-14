# Character models and small arms — production plan (D7-2, 2026-12-03; infantry rework 2026-12-05)

How the infantry figures are built: one shared skeleton, gear layers that tell faction and role apart, a pose set that
works for any weapon of a handling class, and the small arms. Rules from `docs/art-direction.md` (§4.2 every member drawn
at true scale, §5.1 one bake rig, §5.2 infantry 8 directions, §5.5 animation budgets) apply; v214's soldier rig
(`legacy/js/0380_…`, `0390_17e_models-6-…`) is the reference, not code to copy; §8 lists its flaws and how this plan
fixes each. What each faction and class looks like: `docs/character-design.md`.

## 1. What the figures must show

- **Size:** 1 hex = 7 m, a man 1.75 m. At the default phone zoom (hex ≥ 48 dp) a soldier is about **12 dp tall**; at the
  closest zoom about 28 dp. Baked at 32 px per metre (2×, as vehicles): 56 px tall.
- **So identity is silhouette and colour, not detail:** helmet / headgear shape, uniform colour, pack outline, weapon
  length and shape. Detail smaller than ~4 cm (buttons, insignia, stitching) is not modelled.
- **Scope from the unit data** (squads the four factions produce): ~85 infantry soldier types (CoH3 entities) and ~100
  weapon entries, which are ~35 real firearms plus launchers, flamethrowers, grenades and tools (§4).

## 2. Layers

| Layer | What it is | Where it lives |
| --- | --- | --- |
| **Skeleton** | the base model's 65-bone humanoid rig (pelvis, 3 spine, neck, head, clavicles, arms, hands with fingers, legs, feet, toes); hands and feet placed by two-bone IK from targets (§3), other bones from key poses / clips | `presentation/models/skin.js` (skinning, IK), `data/art/figure/` (rig) |
| **Body** | an existing CC0 rigged human (§9), retuned to a normal build by per-bone scale; skin colours sampled from its texture into vertex colours at import; only face, neck, ears and hands are ever seen | `data/art/figure/` (imported mesh), `data/art/body.json` (build, per-man variation) |
| **Garments** | each garment its own skinned mesh around the body with real thickness, ease and hems (§10.1): shirt collar, jacket / tunic / smock, trousers, leggings / puttees / jackboots, boots; body triangles a garment covers are dropped. Decided 2026-12-05: the base garments are CC0 outfit meshes on the same rig (tunic, sleeves, trousers, boots with a shaft / foot split), each colour zone recoloured per outfit with its painted folds kept; period details (collars, pockets) are added on top | `presentation/models/garment.js` + `data/art/outfits.json` |
| **Headgear** | rigid on the head bone, 1 cm off the scalp, with rim thickness and chinstrap: M1, M40 Stahlhelm, Brodie, FJ helmet, M43 / field cap, beret, cap comforter, slouch hat, pagri, officer cap | headgear builders + `data/art/outfits.json` |
| **Gear** | rigid items on a bone, sitting on the garment surface: belt and pouches, suspenders / Y-straps / webbing, packs, radio, bandolier, ammo box, mortar tube, flamethrower tanks, shovel, binoculars, holster, medic bag and armband | gear builders + `data/art/outfits.json` (kit per class) |
| **Weapon** | a small-arm mesh with its anchor points (§4.1), held by the pose | `data/art/small-arms.json` + weapon builders |
| **Pose** | joint targets / bone rotations for one moment of one action, written against the weapon's anchors | `data/art/poses.json` (key poses) + imported clips |

A figure is **outfit + gear + weapon + pose + direction**; the soldier type (CoH3 entity) picks the outfit, gear and
weapon (`data/art/infantry.json`: entity → { outfit, gear[], weapon }); the game state picks the pose.

## 3. Poses (universal by handling class)

### 3.1 Handling classes

A pose places the hands on the weapon's anchors, so one pose serves every weapon of a class:

| Class | Weapons | Anchors used |
| --- | --- | --- |
| **L — long gun** | rifles, carbines, SMGs, assault rifles, LMGs, sniper rifles, AT rifles | grip (right hand), fore-end (left hand), stock (shoulder), cheek, muzzle; LMG / AT rifle: bipod |
| **T — shoulder tube** | Bazooka, Panzerschreck, PIAT | grip, fore-grip, shoulder rest, sight, muzzle |
| **P — pistol** | revolvers, pistols (officers) | grip, muzzle |
| **F — flamethrower** | M2, Flammenwerfer 41, Lifebuoy | grip, wand fore-hand, muzzle; tank on the back (gear) |
| **U — no weapon in hand** | binoculars, mine detector, radio handset, satchel, grenade | the tool's own anchors |

### 3.2 The pose list, by game action

Each pose is a key pose; "frames" are the baked key poses (in-betweens are drawn by moving the sprite, not by more frames).

| Game action / state | Pose | Classes | Frames | Notes |
| --- | --- | --- | ---: | --- |
| idle, NORMAL | **ready** (standing, weapon at low ready) | L T P F | 1 | idle loop = 1 px breathing bob (§5.5), no extra frame |
| move | **walk** (advancing at low ready) | L T P F | 4 | cycle at 0.25 s per hex |
| retreat (RETREATING) | **run** (weapon held across the chest, head down) | L T P F | 4 | |
| attack, standing | **aim-stand** | L T P | 1 + 1 recoil | recoil frame for the muzzle flash (≤ 80 ms) |
| attack, from cover / overwatch (Hold) | **aim-kneel** | L T P F | 1 + 1 recoil | the default firing pose |
| attack, prone (snipers, LMG gunners) | **aim-prone** | L | 1 + 1 recoil | LMG / AT rifle on the bipod |
| fire from the hip (SMG, flamethrower) | **hip-fire** | L F | 1 + 1 recoil | flamethrower jet is an effect (D7-5) |
| SUPPRESSED | **crouch** (low, weapon close, head ducked) | all | 1 | |
| PINNED | **prone-cover** (flat, arms over the head) | all | 1 | |
| ability: grenade, satchel, AT grenade | **throw** (wind-up, release, follow-through) | U (weapon slung) | 3 | Panzerfaust: **aim-kneel** with class T |
| build, repair, rebuild, clear wreck | **work** (kneeling, hands low) | U | 2 | loop |
| capture a point | **ready** + **look** (head turned) | all | — | no new frame |
| command (officers, captains) | **point** (free arm out) | P L | 1 | |
| spot (scouts, observers, snipers idle) | **binoculars** | U | 1 | |
| mine sweep (engineers) | **sweep** | U | 2 | |
| hit (took damage) | **flinch** | all | 1 | ≤ 100 ms |
| death | **fall** (2 frames) → **dead** (lying) | all | 3 | ends on the casualty figure (§4.2), fades with the unit |
| reinforce (a man joins) | **walk** in from the HQ side | all | — | reuses walk |
| enter / leave building or vehicle | not drawn (inside) | — | — | |
| crew: MG emplaced | **mg-gunner** (prone or seated behind the tripod), **mg-loader** (kneeling, belt) | L-free | 1 + 1 recoil | figures arranged around the gun (§4.2) |
| crew: mortar | **mortar-loader** (drop round: 2), **mortar-aimer** (kneel at the sight) | U | 3 | |
| crew: AT gun / howitzer | **gun-layer** (crouched at the sight), **gun-loader** (round held: 2) | U | 3 | behind the shield |
| crew: packed team weapon on the move | **carry-heavy** (tube / tripod / barrel on the shoulder) | U | 4 (walk) | |

**Total: 25 pose names, ~45 key frames per handling class actually used**, × 8 directions.

## 4. Small arms

### 4.1 Weapon frame convention

Every weapon mesh is built in its own frame (metres; x along the bore, origin at the grip) with named anchors: `grip`,
`fore` (support hand), `stock` (shoulder point), `cheek`, `muzzle`, `bipod` (optional), `sling` (where it hangs on the
back). Poses reference anchors, never coordinates, so adding a weapon never needs new poses.

### 4.2 The list (grouped by silhouette; the unit data's ~100 weapon ids map onto these)

| Silhouette group | Models | Factions |
| --- | --- | --- |
| Bolt / semi-auto rifle | M1 Garand, M1903 Springfield (+ scoped), Kar98k (+ scoped), G43 (+ scoped), Lee-Enfield No. 4 / SMLE (+ scoped), Carcano M91 (rifle, carbine), MAS-36 | all |
| Carbine | M1 Carbine (+ M7 grenade launcher) | US |
| SMG | Thompson, M3 Grease Gun, MP 40, Sten, Beretta M38 | all |
| Assault / battle rifle | StG 44 (MP 44), FG 42 | Wehrmacht, DAK |
| LMG | BAR, M1919A6, M1941 Johnson, Bren, Breda M30, MG 15, MG 34, Châtellerault M24/29 | all |
| AT rifle | Boys, Panzerbüchse 39 | British, partisans |
| Shoulder tube | Bazooka M1A1, Panzerschreck, PIAT | US, Wehrmacht, British |
| Rifle grenade cup | GrB 39 (on Kar98k), M7 (on Garand / carbine) | US, Wehrmacht, DAK |
| Pistol | Colt M1911, Luger / Walther P38, Webley revolver | all (officers) |
| Flamethrower | M2-2, Flammenwerfer 41, Lifebuoy | all |
| Thrown | M2 frag, Stielhandgranate, Mills bomb, Panzerfaust (fired tube), satchel charge | all |

**~35 firearm meshes + 5 thrown / one-shot items.** At 12 dp per man the groups must read apart by length and shape:
rifle long and thin, SMG short with a magazine, LMG long with a bipod and top / side magazine, tube thick.

## 5. Outfits and gear

| Faction | Base outfits (headgear · uniform) | Branch outfits |
| --- | --- | --- |
| US | M1 helmet · olive M41 jacket, khaki trousers, leggings | paratrooper (M42 jump suit, A-yoke), Ranger, officer, partisans / French / Brazilian (soft caps, civilian mixes) |
| Wehrmacht | M40 helmet · field-grey M40 tunic, jackboots | Fallschirmjäger (jump helmet, smock), Jäger (M43 cap), assault pioneer, camouflage smock |
| Afrikakorps | M40 helmet (sand) or tropical field cap · tropical tunic, shorts / trousers, ankle boots | Italian: Bersaglieri (feathered helmet), Folgore, Guastatori, Kriegsmarine |
| British | Mk II Brodie helmet · khaki drill (desert), battledress (Italy) | Commando (cap comforter), SAS / SSB (beret), Gurkha and Australian (slouch hat), Indian (turban / pagri), Guards, Canadian |

**~30 outfits** and **~12 gear items** (pack, small pack, pouches, radio, mine detector, satchel, rocket bag, binoculars,
officer cap, medic armband, flamethrower tank, ammo box). Desert outfits get the darker lower-body band (§2.4).

## 6. Production steps

| Step | Delivers | Check |
| --- | --- | --- |
| **D7-2a Bake engine** ✅ 2026-12-03 | a z-buffer bake engine shared by figures and vehicles (the painter's sort of D7-1 cannot order many small limbs): lit per Rig A, ambient occlusion, rim, contact shadow; port of v214's renderer, cleaned of its version layers | the D7-1 tanks bake through it unchanged; a test cube's faces sort correctly at all 24 / 8 directions |
| ~~D7-2b procedural body~~ ↺ dropped 2026-12-03 (user) | — | — |
| **D7-2b Body import** ✅ 2026-12-05 | `tools/import-figure.js`: glTF → `data/art/figure/` (positions, normals, 4 bone weights per vertex, bone tree, bind matrices, vertex colours sampled from the albedo texture); licence file; `Mesh` takes vertex colours | test: the skinned bind pose reproduces the glTF positions within 1 mm; 1.75 m tall; close-up sheet |
| **D7-2c Skinning, build, IK** ✅ 2026-12-05 | `skin.js`: pose → skinned body mesh; two-bone IK on the 65-bone rig; `body.json`: per-bone scale to a normal build (§9) and per-man variation (height ±3 cm, build, skin tone, stubble) | front / side silhouette vs the anatomy reference within 1.5 cm (the 2026-12-03 measuring tools); IK targets reached < 1 cm; ≤ 60 ms per figure |
| **D7-2d Garments** ◐ 2026-12-05 second pass: the fantasy garments replaced by a CC0 WWII soldier's uniform (OpenGameArt "Rigged Lowpoly WW2 Soldier": collar, four pockets, belt, shoulder strap, breeches, jackboots) fitted onto the body (`tools/import-figure.js --fit`) and split into boot / trouser / jacket bands; recoloured per zone (`garment.js`, `data/art/outfits.json`): `us_m41`, `wh_m40`, `uk_bd`, `uk_kd`; US and British keep the Quaternius boots (leggings, anklets); checked against worn and museum photos 2026-12-05: a skirt band (cut at 0.97 m) gives US, BD and KD a jacket ending at the belt, colours sampled from white-balanced photos; sleeves centred on the arms and stretched to the wrist at import, hands darkened to the face tone (skin `regions`). Still to do: one German cut for all (breeches on US and British, no BD blouse or M41 jacket shape) until CC-BY uniforms per nation (Sketchfab, needs an API token), webbing per nation | `garment.js` (§10.1): US M41 jacket + trousers + leggings + boots; German M40 tunic + trousers + jackboots; British battledress / khaki drill + puttees | **separation gate** (§11.1); close-up sheet next to the references |
| **D7-2e Headgear, gear, class kits** ✅ 2026-12-05 helmets: M1, M35/40 and Mk II Brodie shells turned from front, side and back profiles traced from orthographic museum photos (Commons) and scaled to measured sizes (`data/art/outfits.json` headgear `source`; tracer in scratch: silhouette by background flood, rays from the dome centre to the rim tip); front rim at the brow (M1 from a worn profile, tilted 5° back), rigid on the Head bone, clear of hair and head (test); outfits US, WH, DAK (sand M40), UK BD / KD; essential class kits done (user, 2026-12-05: only what reads at play size): kit built from reusable parts sized from the real items (user: no single boxes; `parts` in outfits.json, `gear.js`): M1928 haversack with meat-can pouch, M1910 shovel and canteen, shoulder straps on the uniform (riflemen), plus satchel on a sling (engineers), M6 rocket bag of three tubes (AT), SCR-300 with battery case and whip (radio leaders), soft cap instead of helmet (officers, partisans), partisan civilian outfit; every produced soldier entity resolves by rule in `data/art/infantry.json` (`soldierFor`, test); skipped: chinstraps, nets and covers, per-nation webbing straps | headgear and gear builders; `data/art/outfits.json` (outfits, kits per class, §5, §10.2), `data/art/infantry.json` (entity → outfit, kit, weapon) | **identity gate** (§11.2): class sheet per faction at the closest and default zoom; every produced soldier type has an outfit (test) |
| **D7-2f Poses** ◐ 2026-12-05 first slice: `poses.js` `poseFor` (body by Euler degrees, the class's weapon pinned by an anchor to a bone with its bore along `aim`, both hands put on anchors by IK with the hand turned and fingers curled, the figure set on the ground; `poseBones` takes `offset`); reference weapons L / T / P / F (Garand, M1A1 bazooka, M1911, M2 wand; anchors in §4.1's frame); 8 static poses (arms reworked after WW2 miniatures and a period photo, user 2026-12-05: elbows bent and tucked, the support elbow under the weapon or on the knee, head up on the stock, ready = port arms, free arms close; arms lengthened, §9): ready, aim-stand, aim-kneel, aim-prone, hip-fire, crouch, prone-cover, dead (aim poses turned ~30° so the support hand reaches); tests: palms within 2 cm, on the ground, limb clearances; second slice: poses with `frames` (walk 4, run 4, throw 3, work 2, sweep 2, fall 2) and held tools (`tool`: binoculars, mine detector) — walk, run, flinch, throw, work, point, binoculars, sweep, fall; elbows and knees are hinges (`solveLimb` bends the joint only about its bind flex axis; test: none bends backward or sideways; the throw holds a Mk 2 grenade by IK); 2026-12-06 crew slice: `reach` (palms put on points in the figure's frame by IK, the way v214's crew poses give hand targets) and 14 crew poses after v214's crew poses and CoH3's emplaced and moving crews — gun-layer, gun-loader (kneeling and standing), mortar-loader, mg-feeder, mg-gunner-kneel / -sit / -sit50, mg-belt, gun-seat, push (4 frames) and push-trail (4) for towed guns, carry-heavy (4: the packed gun on the shoulder, `load` reference); test: every reach palm within 2 cm; all pass the ground, clearance and hinge tests | `data/art/poses.json`: the 25 poses of §3.2 (clips where the library has them, key poses via IK otherwise), v214's crew and kneel poses as the checklist | hands on anchors < 2 cm with a reference rifle, tube, pistol, flamethrower; no limb through a limb or the ground (test) |
| **D7-2g Small arms** ✅ 2026-12-05: `weapons.js` (`weaponFor`, `addWeapon`), `data/art/small-arms.json`: 33 models in the §4.1 frame from real sizes (wiki sources per model), shared parts (butt, trigger, pistol grip, scope, bipod, box magazine), 33 id rules; remade 2026-12-05 from side photos: outlines as `prism` slabs, round parts as lathes, Bren / Bazooka / PIAT / flame guns built by hand; no part floats (test) covering the 63 weapons produced squads carry or get by upgrade; `poseFor` `ref` puts the hands on a model's anchors (every model × every pose of its class: palms < 2 cm, clearances, hinges); thrown items, slung weapons and the flamethrower tank still to do | weapon builders and `data/art/small-arms.json` (anchors, length, weapon ids) | every weapon id of every produced squad maps to a model (test); silhouette groups apart at 12 dp (sheet) |
| **D7-2h Squads on the map** 🟡 2026-12-05 first slice: `squad.js` (`formation`, `memberWeapons`, `poseOf`, `squadFigures`), `createModels(art, makeCanvas, units)` draws every squad as its living soldiers in a seeded formation (within 2.6 m of the centre), each with the weapon it fires, posed from morale (ready / crouch / prone-cover), 8 directions, LRU caps 600 frames / 96 meshes; the figure art loads with the game data. Events: a squad aims while its shot flies (kneeling when suppressed, prone when pinned, hip-fire for flamethrowers), walks along a step (4-frame cycle), a killed man stands until his ModelKilled plays and then lies where he fell (animator `standing` / `fallen`, last 60). Pose variants (CoH3-style mix in a squad): `variants` in poses.json for ready (weight shift, kneeling, low ready), aim-stand (leaning, kneeling), aim-kneel, crouch (low ready, looking aside), walk (low ready), prone-cover, aim-prone, dead (face down, knee up); `only` limits a variant to the classes it suits; each member keeps one by unit id and slot; every variant passes the pose tests with every model of its class. Formations by squad size with seeded randomness (`formation`: shape per size, spacing ×0.85–1.25, ±12° turn, ±0.3 m jitter, 0.8 m minimum gap); unused poses wired in: throw (grenade weapons; first man after the leader), run (retreating), flinch (a hit landing), binoculars (half the squads whose first member is a `leader` in infantry.json, at rest); variants for hip-fire, run, flinch, binoculars. Frame budget on test32 (2026-12-05, `tools/greybox/fps.js`, headless Chromium, 11 squads / 53 soldiers): steady p95 1.7 ms (×1) and 6.6–9.1 ms (CPU ×4); new soldier looks bake within 8 ms a frame (at least one a frame), a man keeps his last look until his new one is ready; load to the first frame 0.8–0.9 s (was 4.1 s: the shadow is rasterised instead of one canvas path per triangle, no spread pushes in `Mesh.tri`). 2026-12-06: work (a squad building, rebuilding or clearing a wreck: animator `work` from the worker `by` on those events) and fall (a casualty goes through the 2 fall frames over 300 ms, then lies dead) wired in. 2026-12-06: team weapons — v214's 12 crew-served weapon builders ported unchanged without crews (`team-weapons.js`, vertices equal v214's), every one of the 45 team-weapon squads mapped in `data/art/models.json` (borrowed models say so in `stands_in`: 6-pounder → 57 mm M1, 17-pounder → 3-inch M5, Vickers → M1919, MG 34 → MG 42, Pak 38 → Pak 40, Pak 43 → Flak 36, Cannone da 105 → 105 mm M2A1, 3-inch / 4.2-inch mortars → M1), drawn set up or packed (MOBILE) with the living crew at v214's crew slots (`crewFigures`; slot pose `work`, `crouch` with his own weapon, or `binoculars`; walking along a step), sorted in depth around the gun; casualties lie at their slot; test32 load 0.71 s, p95 1.3 ms (×1) / 4.7 ms (×4). 2026-12-06: crews in their own poses at the guns (v214's crew pose per slot, cover men crouch with their weapons, spotters with binoculars) and packed formations (`packed` per model, CoH3: towed guns pushed at the wheels and the lifted trail, the rest following armed; machine guns and mortars carried on the first man's shoulder and the gun not drawn; walking: push and carry keep their cycle, the rest walk with their weapons). 2026-12-06 (user, CoH3 screenshots): two men work a team weapon, four a howitzer, the rest are perimeter guards with their weapons facing out (standing or kneeling); packed: two men push an AT gun at the trail, four a howitzer, an MG or mortar is carried with the assistant beside it, the guards walk on the flanks and ahead. 2026-12-06 (user, movement spec): towed guns move with their trails open, lifted and pitched forward 5–7° (10° for the 75 mm pack howitzer; `tow` in models.json, `teamWeapon`); a light gun is moved by one man on each trail end, a heavy one (105 mm, 3-inch, 88) by four, two more at the wheels; a gun with fewer than 2 living crew cannot move or pack up (logic, `crew.min_crew_to_move`). 2026-12-06 (user's answers): heavy guns are towed only (logic); the 88 is worked by four men. 2026-12-06 render check at 8 directions: set-up guards within the 3.5 m hex edge, mortar carried with its bipod clear of the carrier. 2026-12-06: MG tripod legs fold along the gun when carried (`spread: 0`); the Bofors 40 mm has its own model (`bofors`: four-wheeled carriage, outriggers and jacks out when set up, two seated layers; was the Flak 38) and so has the le.IG 18 (`leig18`: box trail, spoked wheels, square breech casing; was the 75 mm pack howitzer); spotters stay guards (user); men moving a gun grip it (user): `grip` per packed slot on the trail end, towbar or wheel, palms put there by IK, `lift-trail` pose for low trails; a squad's gun is drawn at its barrel length (`barrel` / `barrels`, user's CoH3 table: borrowed models scaled, crew spots and grips with them); the 17-pounder has its own model (`g17pdr`; was the 3-inch) and so have the Vickers (`vickers`: water jacket, spade grips held by the seated gunner, condenser can; was the M1919) the MG 34 (`mg34` on the MG 42's Lafette 34; was the MG 42) and the Pak 38 (`pak38`; was the Pak 40, shield over the wheels from Z .80); the Pak 43 removed (not in CoH3, user); the Cannone da 105/28 has its own model (`c105`; the M2A1 `g105` it borrowed had no other squad and is gone); the British mortars too (`ml3in` carried, `ml42` on its cart) and the 2-pdr (`g2pdr`: three-legged platform set up, on its wheels packed) — no squad borrows a model now; no ammunition belts on the MGs (user). Still to do: sweep (no mine laying or sweeping in the rules yet), own models for the stand-ins | one figure per living member in a formation per class (§4.2), poses from state and events (animator), crew around team weapons, death to casualty figure | a rifle squad loses a man and shows one figure fewer; frame budget on test32; figure frames baked on demand with a cache cap (~600 frames ≈ 6 MB) |
| **D7-2j Squad-type marks** 🟡 2026-12-06: the bright first set was reverted (user: neon / rainbow) and replaced by 7 military tones × light / deep shade (`mark_palette`, `toneOn` picks the shade contrasting with the kit), on the whole helmet or a band (`on`; headgear `band` segments), 45 squads; tests: military tones, 15 ΔE between tones, ≥ 20 L* on every headgear, whole helmets never skin-coloured (`docs/squad-colour-plan.md`). Gear tells and camouflage in D7-2k | helmets and armbands of special squads in their mark | every special squad reads apart from its faction's line squad at the default zoom |
| **D7-2k Gear tells and camouflage** 🟡 2026-12-06: per-squad looks (`infantry.json` `squads`: outfit, gear, net); goggles part; helmet nets; pattern textures (`data/art/patterns.json`: indexed tiles with source and licence, uv per triangle, mirrored repeat in `renderMesh`); smocks in Heer splinter 31, splinter with rain, tan marsh, telo mimetico and Denison; goggles per helmet with cups, bezels, glass and strap; mark palette replaced by WWII camouflage dyes (user: no pinks, sky blues, purples or low saturation), then green replaced by grey / service brown from BS 381C codes; all marks are bands (no white-toned helmets); webbing per outfit (US belt pockets, German K98 pouches, British basic pouches); Fallschirmjäger bandolier. Next: harnesses; licensed swatches for the three patterns from the user's sheet | goggles, nets and camouflage smocks on the squads in `squads` | squads that share a mark tone in one faction read apart at the closest zoom |
| **D7-2i Portraits** 🟡 2026-12-05 first slice: `leaderFigure` (first soldier member, so a gun squad shows its crewman; full strength, loadout weapon, ready pose), `bustFrame` / `bakeBust` in bake.js (camera from the Head bone: 3/4 turn toward the key light, eye level, the top 0.62 m fills 400 px; rim as on the map), `createModels(…).portrait(unit, faction)` cached per look, floated top right on the open unit card on the plate with the side colour under it (`mountHud` `portrait` option). Sheet: all 110 produced infantry and team-weapon squads have a bust (~90 ms each). Still to do: T3 detail (stubble, dirt, decals, collar tabs, patches) is limited by the current outfits; every leader has the same face (map figures carry no per-man seed yet); user review of the sheet; not seen on a phone | the bust bake of `character-design.md` §5 on the expanded unit card | every produced squad type has a portrait; T3 details visible (sheet, user review) |

Data a designer tunes (poses, outfit colours, gear per soldier type, weapon anchors) goes in `data/art/`; builders (mesh
shapes) in `presentation/models/`. Each step updates `docs/art-direction.md` where it decides something new.

## 7. Open decisions

1. ~~Bake engine~~ decided 2026-12-03 (user): port v214's renderer, with a more natural human figure than v214's.
2. **Vehicle crews** (commanders in hatches, gun crews on open vehicles): left out for now (2026-12-03); the pose set has
   room for **hatch** and **seated** later. 2026-12-14 (user): the R75 combination carries its driver and sidecar gunner —
   a vehicle model's `riders` (data/art/models.json) are figures baked into its hull mesh (the sidecar hides the gunner's
   legs), dressed for the faction, posed `ride-moto` / `ride-sidecar`, hands on the grips and the gun by IK. They are not
   squad members and do not fall. Other vehicles still have none.
3. ~~Base body~~ decided 2026-12-05 (user): retune the free CC0 "Superhero" man by bone scale to a regular build
   first (§9); the paid "Regular" man only if that fails.
4. ~~Close view~~ decided 2026-12-05 (user): a 3/4 bust portrait of the squad leader on the expanded unit card,
   baked from the same figure (`docs/character-design.md` §5).

## 8. The v214 infantry model: what was wrong, what it fixes to

Rendered close up and at map size (2026-12-05, `us_garand_stand`, `de_k98_stand`, para, FJ kneel, BAR walk, Jäger aim,
radio): each body part is one 8-sided tapered tube (`v7Limb` lathe) coloured per garment.

| v214 flaw | Why it reads wrong | Fix in this plan |
| --- | --- | --- |
| Clothes are colour on the body tubes: no thickness, no hem, nothing overlaps | jacket, trousers and boots clump into one mass; only colour edges separate them | garments are their own meshes with ease and hems (§10.1); the body under them is removed |
| 8-sided faceted limbs, angular shoulders, hips and knees | robot / mannequin | a real body mesh (~14k triangles) with smooth normals; cloth sweeps of 16–24 sides |
| Blank face slab, no neck, helmet sits on the face | mannequin up close | modelled face, ears, neck from the base model; helmet 1 cm off the scalp with a brim shadow |
| Hands are blocks, the rifle floats past them | puppet | the base model's hands with fingers, curled on the weapon's grip / fore anchors by pose |
| Pouches and packs are boxes off the body; Y-straps are hairlines; the canteen hangs in air | gear does not belong to the man | gear sits on the garment surface (gap < 5 mm), straps 2.5–4 cm wide with thickness, buckles as one value step |
| Line, para, Jäger and pioneer differ only in small details; at map size only the faction colour reads | class not identifiable | one primary silhouette marker per class (headgear or back load) plus a secondary chest / leg marker (§10.2) |
| Every man the same height, face and stance; feet planted symmetrically | clones, posed dolls | per-man variation and a relaxed asymmetric stance (weight on one leg, head turned a few degrees) |
| Kneel: thigh passes through the calf, boot through the ground | broken at close range | IK with joint limits; a pose test for limb and ground intersections |

**Kept from v214:** the figure key grammar (`nation_weapon_pose_options`: `us_carbine_walk_para+radio`), its outfit
options (para, FJ, camo, Jäger, officer, radio, rocket, satchel, light), its pose catalogue (including crew, kneel,
loader and ride poses) as the checklist for §3.2, and its palette (v107: US one khaki family, German field grey one
value step darker).

## 9. Base body: the CC0 rigged human

Quaternius *Universal Base Characters* (free version: "Superhero" male and female, glTF, ~14k triangles, 65 bones,
modelled eyes, brows, lips and ears) and *Universal Animation Library* (free: 43 clips on the same rig: idle, walk, jog,
sprint, crouch, crouch walk, roll, hit, death, pistol aim / shoot / reload). Both CC0 (licence kept in
`data/art/figure/LICENSE`); geometry and weights only are shipped, textures are sampled into vertex colours at import.

Rendered through our engine (bind pose, 2026-12-05): a believable face; heroic build. **Bone-scale trial (2026-12-05,
scratch prototype, user decision §7.3):** at 1.75 m the head (≈1/7.5), neck, waist, hips and shoulder-joint width
(0.41 m) already match an average man and the anatomy reference; the heroic look is in the girths. Per-bone scale
(along, lateral, depth) about each joint, children's joints moved with their parent, no scale passed down:

| Bone | Scale | Girth before → after (cm) | Average man |
| --- | --- | --- | --- |
| upper arm | 1.12, 0.76, 0.76 | 13.5 × 14.7 → 10.3 × 11.2 | ~10.5 |
| forearm | 1.05, 0.92, 0.92 | 10.1 × 9.7 → 9.3 × 8.9 | ~9 |
| clavicle | 1, 0.88, 0.88 | (deltoid bulk) | |
| chest (spine_03) | 1, 0.87, 0.92 | 38.6 × 27.1 → 35.2 × 25.3 | ~33 × 25 |
| waist (spine_02) | 1, 0.95, 0.97 | 29.7 × 24.3 → 27.6 × 23.3 | |
| thigh | 1, 1, 0.95 | 17.8 × 19.7 → 17.8 × 18.8 | ~18.5 |
| calf | 1, 0.96, 0.86 | 12.4 × 14.6 → 11.9 × 12.5 | ~12 |

Arms lengthened (2026-12-05, D7-2f): joint to joint the kit's arm is 0.24 + 0.23 m, a span of 1.73 m at 1.75 m tall; real men average 1.03 × height, so the upper arm and forearm are 12 % and 5 % longer (span 1.81 m) and garments stretch with them.

Result: a regular build; the table is in `data/art/body.json` (`build`, D7-2c; the repo skinning reproduces the trial's girths). Left for D7-2c: a pinch at the back of the neck,
blank eyes (fixed by the texture → vertex-colour import), no hair (the kit's hair meshes, under headgear anyway).

Free clips cover locomotion, crouch, hit and death; rifle aim, kneel-aim, prone, throw, crew and carry poses are made
as key poses by IK on the same rig (§3.2).

## 10. Rules for a real soldier (from the reference images, 2026-12-05)

References: a stylised-realistic US infantryman turnaround, CoH3 soldier portraits (US, German, British, Italian,
Afrikakorps), CoH3 British and Gebirgsjäger turnarounds, a CoH3 American rifleman. They are studied for principles and
for the real 1940–45 uniforms and kit they show; faces, insignia art and decals are not copied.

### 10.1 Body and clothes apart (condition 1)

- **Thickness and ease:** a garment is a sweep of rings around the bone, each ring the convex hull of the body's cross
  section plus ease (shirt 0.5 cm, jacket / tunic 1.5–3 cm, trousers 2–4 cm, baggy at thigh and knee): cloth bridges
  over muscle grooves instead of following them.
- **Overlaps with a step:** jacket skirt over the trouser waist by 10–15 cm; sleeve cuff over the wrist; trousers
  bloused over leggings / boot tops; collar standing 1–1.5 cm off the neck. Every hem is a band with its own thickness
  (1–1.5 cm) so a ledge and a shadow line show at the closest zoom.
- **Folds where cloth bends:** elbow, knee, crotch, waist under the belt, bloused hem; low-frequency, 2–4 folds each.
- **Materials and values apart:** cloth matte with weave noise, webbing / leather one value step darker with a faint
  sheen, steel helmet satin with one highlight band, skin warm; neighbouring garments differ by ≥ 8 L* (US: jacket
  lighter than trousers, canvas leggings lighter again; German: tunic and trousers close, jackboots near black).
- **Gear on top, not in:** straps follow the jacket surface + 4 mm; pouches touch the belt; packs touch the back.

### 10.2 Class at a glance (condition 2)

Read order at map size: **headgear silhouette → back load → chest load → lower legs → colour.**

| Class | Primary marker (silhouette) | Secondary marker |
| --- | --- | --- |
| Rifleman (line) | faction helmet (M1 bowl / M40 flared skirt / Brodie flat brim) | rifle pouches on the belt, small pack |
| MG gunner / crew | ammo box in hand or MG on the shoulder | ammunition belt across the chest |
| Mortar crew | tube or base plate on the back | carrying bags |
| AT team | tube (Bazooka / Panzerschreck / PIAT) on the shoulder | rocket bag on the back |
| Engineer / pioneer | shovel and satchel on the back, mine detector in hand | tool roll, satchel charge |
| Medic | white helmet / armband with red cross (the only bright mark allowed) | medic bag at the hip |
| Radio operator | box radio on the back with a short whip (infantry only) | handset cord |
| Officer / commander | peaked or soft cap instead of a helmet | holster, binoculars, map case |
| Sniper | hood / face veil, camouflage smock | scoped rifle |
| Paratrooper / FJ | jump helmet (FJ: rimless) and smock | bulging leg pockets, A-yoke |
| Jäger / mountain | M43 cap, rucksack with rope | puttees, ice axe |
| Elite / special (SAS, commando, Ranger) | beret or cap comforter | extra webbing, scarf |
| Desert (DAK, 8th Army) | sand helmet / pith or slouch hat | shorts or bare forearms, high socks |

### 10.3 A real person, not a mannequin (condition 3)

- Proportions of a 1.75 m man, head 1/7.5; visible neck, ears and jaw under the helmet; the helmet brim throws a shadow
  band over the eyes (as in every portrait reference).
- Skin with warm and cool variation, darker jaw (stubble), dirt toward the lower legs (Rig A ground dirt).
- Relaxed, asymmetric stance; hands curled on the weapon; shoulders slightly forward under the load.
- No clones: per-man height, build, skin tone and stubble from the member's seed; gear offsets ±1–2 cm.

## 11. Gates

1. **Separation:** in a material-id render of every pose × 8 directions, body pixels appear only in skin regions
   (face, neck, ears, hands, desert forearms / knees); every garment boundary shows a hem step ≥ 1 cm or a value step
   ≥ 8 L*; no gear floats (gap < 5 mm) or sinks into cloth.
2. **Identity:** a class sheet per faction at the closest (28 dp) and default (12 dp) zoom; each class's primary marker
   is visible in ≥ 6 of 8 directions; user review.
3. **Real person:** close-up sheet (bust 3/4 at ~400 px, full body ~500 px, closest zoom 56 px) beside the references;
   silhouette within 1.5 cm of the anatomy reference; a squad of 6 shows no two identical men; user review.
