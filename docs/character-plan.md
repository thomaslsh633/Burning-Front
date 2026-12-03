# Character models and small arms — production plan (D7-2, 2026-12-03)

How the infantry figures are built: one shared skeleton, gear layers that tell faction and role apart, a pose set that
works for any weapon of a handling class, and the small arms. Rules from `docs/art-direction.md` (§4.2 every member drawn
at true scale, §5.1 one bake rig, §5.2 infantry 8 directions, §5.5 animation budgets) apply; v214's soldier rig
(`legacy/js/0390_17e_models-6-…`, `0400_…`) is the reference, not code to copy.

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
| **Skeleton** | one rig for every soldier: 15 joints (pelvis, spine, chest, neck, head, shoulders, elbows, hands, hips, knees, feet), proportions of a 1.75 m man; legs and arms solved by two-bone IK from targets (feet, hands, elbow / knee hints) | `presentation/models/rig.js` |
| **Base body** | one continuous surface on the skeleton: muscle and bone volumes smooth-blended (signed distances), so shoulders, hips, neck and joints flow without seams; no faction detail | `rig.js` |
| **Outfit** | the faction and branch look: uniform colours (jacket, trousers, webbing, boots), headgear mesh, leggings / gaiters, smock or not | `data/art/outfits.json` + headgear builders |
| **Gear** | role items added to an outfit: pack, ammo pouches, radio, mine detector, satchel, rocket bag, binoculars, officer cap, medic armband | `data/art/outfits.json` (`gear` per soldier type) + gear builders |
| **Weapon** | a small-arm mesh with its anchor points (§4.1), held by the pose | `data/art/small-arms.json` + weapon builders |
| **Pose** | joint targets for one moment of one action, written against the weapon's anchors, not a specific weapon | `data/art/poses.json` |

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
| **D7-2b Skeleton and base body** ✅ 2026-12-03 (natural proportions per the user's anatomy reference: 7.5 heads, shoulder-waist-hip taper, muscle-shaped limbs, ellipsoid skull / jaw / nose); one blended surface with muscle groups, no seams at the joints; front and side silhouettes matched to the user's anatomy reference within ~1.5 cm (user, same day); a face (brow, eyes, cheekbones, nose, lips, jaw, ears) matched to the reference heads' outlines and feature lines within ~5 mm, meshed at 4 mm over the 1.5 cm body (user, same day) | `rig.js`: joints, proportions, two-bone IK, base body volumes; 8-direction bake | a neutral figure in **ready** and **walk** at 8 directions; feet on the ground in every frame; one connected surface (body, and the finer head laid over it) |
| **D7-2c Pose set** | `data/art/poses.json`: the 25 poses of §3.2 against anchors; schema | every pose with a reference rifle, tube, pistol and flamethrower: hands on anchors (test: hand-to-anchor distance < 2 cm) |
| **D7-2d Small arms** | weapon builders and `data/art/small-arms.json` (anchors, length, which weapon ids use it) | every weapon id of every produced squad maps to a model (test); silhouette groups apart at 12 dp (screenshot sheet) |
| **D7-2e Outfits and gear** | headgear and gear builders, `data/art/outfits.json`, `data/art/infantry.json` (entity → outfit, gear, weapon) | every produced soldier type has an outfit (test); a faction sheet per faction for review |
| **D7-2f Squads on the map** | one figure per living member in a formation per class (§4.2), poses from state and events (animator), crew around team weapons, death to casualty figure | a rifle squad loses a man and shows one figure fewer; frame budget on test32; memory: figure frames baked on demand with a cache cap (~600 frames ≈ 6 MB) |

Data a designer tunes (poses, outfit colours, gear per soldier type, weapon anchors) goes in `data/art/`; builders (mesh
shapes) in `presentation/models/`. Each step updates `docs/art-direction.md` where it decides something new.

## 7. Open decisions

1. ~~Bake engine~~ decided 2026-12-03 (user): port v214's renderer, with a more natural human figure than v214's.
2. **Vehicle crews** (commanders in hatches, gun crews on open vehicles): left out for now (2026-12-03); the pose set has
   room for **hatch** and **seated** later.
