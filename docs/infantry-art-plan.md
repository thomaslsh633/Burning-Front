# Infantry art plan: CoD bases, cloth, mapping, colours and gear per unit type (D7-2, 2026-12-12)

The user decided on 2026-12-12 that every infantry figure is built on a fitted CoD soldier. Each base is posed on our
skeleton at CoH proportions: head ×1.10, hands ×1.05. This plan says how each unit type gets its own cloth, mapping,
colours and gear on top of that base. The class markers, colour codes and squad marks of `docs/character-design.md`
§4 and §7 and `docs/squad-colour-plan.md` stay as decided. This plan changes how the figure is built, not what it
must show.

**Reference art.** These are for looking only. Nothing is traced, sampled or copied.
- CoH3 accessory sets: US captain, Devil's Brigade, paratrooper; British glider commando and engineer; German Jäger
  and Fallschirmjäger pioneer.
- CoH2 turnaround boards. Each board puts a turnaround beside its cloth swatch, boots, pattern and gear photos; we use
  that layout for our own unit sheets.
- The CoH3 trailer paratroopers: jump suit, cargo pockets, leg ties, reserve chute, goggles on a netted helmet.

## 1. Where the CoD-derived files live (decision needed first)

The repository is **public** and `.github/workflows/pages.yml` publishes the game to GitHub Pages on every push to
`main`. A fitted CoD figure committed to the repo, or built into `dist/web`, is published. That contradicts "not
distributed", whatever the use.

Recommended setup:
- **Local-only figures.** Fitted figures go to `data/art/local/` and that folder goes in `.gitignore`. The data
  service loads `data/art/local/<base>.json` when it exists and falls back to the committed MPFB figure
  (`data/art/figure/male.json`) when it does not.
- **What the outputs look like.** Your local game shows the CoD-based soldiers. Pages and every commit show the MPFB
  soldiers with the same outfits, colours and gear. The outfit data is ours and works on both bodies.
- **What can be committed.** Our code and data: the fitting, zoning and baking tools, `outfits.json`, gear builders,
  tests and this plan.
- **What cannot.** CoD meshes, textures, fitted figures and their baked shades.
- Alternative: switch Pages off, or build Pages from a branch without the local folder. Either way, the local folder
  stays out of git.

## 2. Base bodies

There are five CoD packs, holding 24 soldiers. Each faction keeps **at most one body per climate** (the user's decision,
2026-12-13): fewer, cleaner bodies. Every other soldier only lends his head to the faction's face pool, so squads and
portraits still show different faces. Each base is a body with no helmet; the headgear, the faction kit and the class
gear come from our data, and outfits re-colour one body for every unit type of that climate.

| Faction | Temperate | Desert | Winter |
| --- | --- | --- | --- |
| US | `us_temperate`: US ranger 1, M41 jacket, bloused trousers | none: one US body (no US desert soldier in the packs, and in Tunisia the US wore the same wool and M41 jacket) | none in the packs |
| German | `german_temperate`: Normandy German 2, M40 tunic, jackboots | `german_desert`: German Africa 1, tropical tunic, lace boots | Normandy German 1, greatcoat: held back, it fails `tools/cod/check-local.js` (a flap and a stretched glove); its head is in the pool |
| British | `british_temperate`: British 1, battledress, anklets | `british_desert`: British Africa 1, drill shirt, shorts | none in the packs |

Face pools, the cleanest three heads of each faction, each sitting on every body of the faction: American (US ranger 1, 3, 6),
German (Normandy German 2, German Africa 1, Normandy German 1), British (British 1, 2, 3). `node tools/cod/check-local.js`
checks every body (weights, slivers and inside-out triangles in the ready pose, against the committed figure; parts far
from their bone) and every face (no gap above the collar)
before any render.

**No base exists** for the following:
- US M42 jump suit;
- knee-length FJ smock;
- Denison smock;
- Jäger windjacket;
- Kriegsmarine;
- partisans and civilians;
- Italian para (Folgore).

These are built as **overlay shells** over the nearest base, with `tools/tailor.js` (proven on the MPFB uniform):
- the jump suit, over `us_temperate`;
- the FJ and Denison smocks, a smock shell over `german_temperate` or `british_temperate`;
- the windjacket, a hooded shell over `german_temperate`;
- Kriegsmarine, a re-coloured `german_temperate`;
- partisan jackets and waistcoats, over `british_temperate` with the webbing dropped.

## 3. Pipeline (one tool per step, all re-runnable)

1. **Fit.** This is the method of the ranger test, in `tools/cod/fit.py`, run inside Blender.
   - Bend our rig into the capture pose, at the traced elbow, wrist, fingertip, knee and ankle points.
   - Copy the bone weights from our posed body.
   - Un-pose the result to our T-pose with head ×1.10 and hands ×1.05.
   - Export the glTF to scratch, never to the repo.
   - New: straighten the curled capture fingers by resetting the finger bones before un-posing, so our grip poses
     close properly.
2. **Import.** Use `tools/import-figure.js`. One fix comes first: centre the figure on the body part, not only on
   `skin`, because a CoD base has no separate skin part.
3. **Zone** (`tools/cod/zones.js`). Every vertex gets a semantic zone.
   - Rules, first match wins:
     - finger and hand bones → `skin`;
     - head islands → `skin`, `hair`, `eyes`;
     - small separate islands (holsters, scabbards, canteens) → `gear:<name>`, which can then be removed or kept by
       the outfit;
     - the belt band and pouches → `webbing`;
     - above the belt → `top`;
     - from the belt to the boot top → `bottom`;
     - below the boot top → `legwear`, then `boots` by the colour break in the texture.
   - Each base gets a small rule file of heights and island picks, so a re-fit does not need hand work.
4. **Fold shade.** Each vertex's texture luminance is divided by its zone mean and clamped to 0.5–1.2 with gain 0.9.
   This becomes `S`, the shade `dressedMesh` already multiplies with the zone colour. It is what makes CoD cloth read
   as cloth: the folds, wrinkles and seams stay while the colour becomes ours.
   - A second, low-frequency term from a Blender vertex AO bake darkens armpits, crotch, behind pouches and under the
     belt by 10–15%.
5. **Materials, colours and gear** come from `data/art/outfits.json` (sections 4–6). They are ours, committed, and
   also drive the MPFB fallback.
6. **Check sheets.** For each outfit, `rows-sheet.mjs` renders:
   - five poses beside the previous build;
   - a T1 sheet at game size on the three grounds;
   - a greyscale value check, which is gate 1 in §7.3.

## 4. Cloth materials

Each zone gets a material type as well as a colour. Materials use the existing `M.mat(colour, { spec, noise, dirt,
tex })` options. A new `materials` table in `outfits.json` names them, and a zone colour can carry the material:
`"#7A7350/wool"`.

| Material | Look at T1–T2 | spec | noise | dirt | Fold gain | Used on |
| --- | --- | --- | --- | --- | --- | --- |
| `wool` (serge, battledress, M41 shell) | matte, soft folds | 0 | 0.35 | 0.25 | 1.0 | US M41, WH tunics, UK BD, greatcoats |
| `twill` (HBT, jump suit, drill) | faint diagonal grain, crisper creases | 0 | 0.25 + stripe | 0.3 | 1.15 | US HBT, M42, KD, sahariana |
| `smock` (printed cotton) | pattern print, light wear at the edges | 0 | 0.2 | 0.35 | 0.9 | splinter, marsh, telo, Denison |
| `canvas` (webbing, pack, gaiters) | flat, lighter edges, blanco chalk on UK | 0 | 0.15 | 0.4 | 0.7 | all webbing, packs, leggings |
| `leather` (Y-straps, holsters, boots, jerkin) | dark, slight sheen, scuffed toes | 0.15 | 0.2 | 0.3 | 0.8 | WH straps, boots, jerkins |
| `steel` (painted helmets, tools, canteens) | painted, chipped rim | 0.25 | 0.3 | 0.2 | — | helmets, shovels, canisters |
| `knit` (cap comforter, watch cap, socks) | coarse, matte | 0 | 0.5 | 0.1 | 0.6 | knit caps, hose tops |
| `skin` | smooth, warm | 0.05 | 0.1 | 0 | 0.8 | hands, faces |

**Dirt.** It is a height gradient: boots and shins darkest, knees and seat lighter, nothing above the belt. It is
tuned per theatre: mud brown in Italy, sand-grey dust in Africa, which lightens instead of darkening.

## 5. Mapping

- **Zones to wear.** `outfit.wear[base]` lists one colour, pattern or material per semantic zone, in a fixed zone order
  shared by every base: `skin, top, bottom, legwear, boots, webbing, leather, hair`. A new base only needs its zone
  rule file, not new outfit data.
- **Patterns.** `@splinter_31`, `@marsh_tan`, `@telo_mimetico`, `@denison` and others are printed in bind space, as
  today. The fold shade still applies, so the folds show through the print.
- **Pattern scale.** One pattern repeat spans 0.45 m of cloth. At T1 that shows 3–4 patches per torso, enough to read
  as camouflage without noise.
- **Hidden parts.** Zones under an overlay shell are dropped. For example, the tunic body under an FJ smock is dropped
  while its sleeves and collar stay.
- **Gear sockets.** Every kit item attaches to a bone and an offset measured on the base. Each base gets one socket
  table (belt front and back, left and right hip, chest, back, shoulders), so a gear item fits every base without
  per-outfit offsets. This also replaces the gear re-fit that was pending for the MPFB swap.

## 6. Colours

The §7.1 codes stay. Three rules come from the comparison with CoD:
1. **Two-piece uniforms: top and bottom differ by at least 6 L\*,** so the figure reads in two pieces at T1.
   - Pass: US M41 (48/35), UK khaki drill (69/59), FJ (44/37).
   - Fail, with a proposed fix:
     - WH field grey (41/38): trousers to #4F5348 (35).
     - DAK tropical (46/51): trousers to #968460 (56).
     - UK battledress: trousers in the blouse's own wool (#605B44): one cloth, as issued (review of the CoD bases, 2026-12-13).
   - Exempt:
     - Jäger: the printed windjacket splits it.
     - One-colour suits (US HBT, M42 jump suit, Kriegsmarine navy): historically one cloth. Rule 2 (the belt line)
       does the split instead.
2. **Webbing is lighter or darker than the top by 8 L\* or more,** so the belt line, the strongest horizontal on a
   CoD body, shows.
3. **Fold contrast** comes from section 3, step 4, not from darker colours. The colour codes stay as unlit albedo.

## 7. Per unit type

Every row lists: **base** · **cloth and mapping** · **colours** (§7.1 codes) · **headgear** · **gear and kit** ·
**the one thing that must read at T1**. Class gear ids not yet built are in *italics*; they are listed in section 8.

### 7.1 US Forces

| Squads | Base · cloth | Colours | Headgear | Gear | Reads as |
| --- | --- | --- | --- | --- | --- |
| riflemen | `us_temperate` · wool top, wool bottom, canvas leggings | M41 #7A7350 / OD #5A5238 / leggings #7E7454 / russet | M1 | belt_us, pack (haversack + bedroll), *canteen*, *bayonet* | bowl helmet, light jacket on dark trousers |
| assault riflemen | `us_temperate` · sleeves rolled (forearm skin zone) | as riflemen | M1 + net | *grenades on the suspenders*, *thompson pouch* | netted helmet, rolled sleeves |
| bazooka teams | `us_temperate` | as riflemen | M1 | rocket_bag | tube on the shoulder |
| engineers | `us_desert` · twill top and bottom | HBT #5F6A45 | M1 | *shovel*, *pick*, *mine detector*, no pack | greener baggy twill, tools on the back |
| assault engineers | `us_temperate` · twill, *assault vest* shell | HBT + vest canvas #6E6A4A | M1 + goggles_m1 | satchel, *assault vest* | vest with big chest pockets |
| captain, Torch captain | `us_desert` · wool (Torch: twill khaki shirt) | M41 / OD | M1 + white vertical stripe | *holster*, *map case*, *binoculars* | stripe and binoculars on the chest |
| observers | `us_temperate` | as riflemen | M1 | radio (SCR-300 with whip), *binoculars* | radio on the back |
| scouts | `us_temperate` · no pack | as riflemen | *knit cap* | *binoculars*, belt only | soft cap, light kit |
| sniper | `us_temperate` · *scarf* shell | as riflemen | M1 + scrim (net pattern + *burlap strips*) | scoped rifle | scrimmed helmet |
| paratroopers | `us_temperate` + *M42 jump suit* shell · twill, *cargo pocket* patches on the thighs | jump suit #8C7B58 / jump boots #5A3A26 | M2 + net + goggles | *reserve chute*, *leg ties*, *musette bag*, *MG belts* (battlegroup) | tan suit, bulging thigh pockets, netted helmet |
| pathfinders | as paratroopers, no scrim | as paratroopers | M2 + goggles | *signal panel roll*, radio | panel roll on the back |
| Rangers | `us_temperate` · *assault jacket* | M41 / OD | M1 + orange diamond #D9752E | *assault vest* | diamond on the helmet back |
| SSF (Devil's Brigade) | `us_temperate` · *mountain jacket* shell, wool | jacket #6A5E44, OD trousers, blackened face (skin ×0.6) | *watch cap* | *bandolier*, *knife on the leg*, *mountain rucksack* | watch cap and bandolier |
| Brazilian | `us_temperate` · wool | greener grey #5E6450 / #545A48 | M1 (lieutenant: *peaked cap*) | belt_us | greener-grey uniform |
| French | `german_winter` · wool, recoloured khaki | greatcoat #7A6E50 | M1 (leader: *Adrian*) | belt_us | greatcoat skirt |
| partisans, saboteurs, marksmen | `british_temperate` with the webbing dropped + *civilian jacket* and *waistcoat* shells | jackets #4A4038–#5C5040, trousers #3E3A34 | *flat cap* / *beret* / *knit cap* / *hunting hat* | *red neckerchief* (#8A3028), *bandolier*, *satchel*, *rope coil*, *game bag* | no helmet, mixed dark clothes |
| crews | `us_temperate` (paradrop: jump suit) | as the squad | M1 | *ammo cans* on the loader | the weapon |

### 7.2 Wehrmacht

| Squads | Base · cloth | Colours | Headgear | Gear | Reads as |
| --- | --- | --- | --- | --- | --- |
| grenadiers | `german_temperate` · wool, leather boots, canvas gaiters | feldgrau #5E6355 / #4F5348 (decision 2) / black boots | M40 | belt_wh, *Y-straps*, *gas-mask canister*, *bread bag*, *mess kit* | flared helmet, ribbed canister on the back |
| assault grenadiers | `german_temperate` · sleeves pushed up | as grenadiers | M40 + net | *StG pouches* (three-cell, angled) | netted helmet |
| panzergrenadiers, tank hunters | `german_temperate` · smock `@splinter_31` | smock / stone grey | M40 + *splinter cover* | magazine pouches; tank hunters *Panzerschreck frame* | camouflage smock |
| stormtroopers | `german_temperate` · `@splinter_31` | as panzergrenadiers | M40 + goggles | *stick grenades* in the belt and boots, *assault pack* | spiky silhouette |
| pioneers | `german_temperate` | as grenadiers | M40 | *shovel*, *mine detector*, satchel | tools |
| Sturmpioneers | `german_temperate` + *assault pack frame* | as grenadiers | M40 + goggles_m40 | satchel charges, flamethrower tanks | pack frame |
| Fallschirmjäger, FJ pioneers | `german_temperate` + *FJ smock* shell to the knee · `@splinter_31` or `@marsh_tan` | smock / blue-grey #4F5960 | *FJ helmet* (rimless) + cover | bandolier_fj; pioneers: *canvas assault vest* | rimless dome and long smock |
| Jäger | `german_temperate` + hooded *windjacket* shell · `@marsh_tan` (green, after the CoH3 Jäger set), knit socks | dark green #3E4A3D / #4D4C39 / socks #8A8884 | *M43 cap* | *rucksack with rope*, *ice axe*, leather Y-straps | visored cap, hood and rucksack |
| Guastatori | `german_desert` · twill | grigio-verde #6B6A55 | *M33* | *Italian webbing*, flamethrower | rounder M33 |
| coastal reserves | `german_winter` · wool | feldgrau greatcoat | *M35* | belt_wh, no assault gear | long greatcoat |
| coastal officer | `german_temperate` | feldgrau | *peaked cap* | *binoculars*, *holster* | peaked cap |
| sniper | `german_temperate` · `@splinter_rain` | smock | M40 + burlap | *face veil*, scoped rifle | scrim and veil |
| crews | `german_temperate` | as grenadiers | M40 | *ammo belts across the shoulders*, ammo boxes | the weapon |

### 7.3 Afrikakorps

| Squads | Base · cloth | Colours | Headgear | Gear | Reads as |
| --- | --- | --- | --- | --- | --- |
| panzergrenadiers | `german_desert` · twill, canvas-leather boots | faded olive #746C48 / tan #968460 (decision 2) | sand M40 + goggles | belt_wh in rust leather, *canteens*, *tent quarter roll* | sand helmet with goggles |
| assault panzergrenadiers | `german_desert` | as above | sand M40 + goggles | magazine pouches | face scarf |
| panzerjäger | `german_desert` | as above | *tropical visored cap* | rocket_bag | long-visored cap |
| panzerpioneers | `british_desert` base re-zoned (shirt and shorts, knee socks) | shirt #8C8258 / shorts #8A7854 | rust M40 + goggles | satchel, *mine detector* | bare knees |
| Bersaglieri | `german_desert` · twill sahariana | sahariana #8C7D58 / grigio-verde | *M33 + black plume* | *Italian webbing* | the plume |
| Folgore | `german_desert` + *smock* shell · `@telo_mimetico` | telo / grigio-verde | *Italian para helmet* | *dagger* | padded helmet, Italian camo |
| Guastatori | `german_desert` | sahariana | *M33* | flamethrower, satchel | M33 |
| Kriegsmarine | `german_temperate` · wool | navy #3C4552 head to foot | *Bordmütze* | belt_wh | the only dark navy figures |
| crews | `german_desert` (Cannone: `dak_open`) | as panzergrenadiers | sand M40 | ammo boxes | the weapon |

### 7.4 British Forces

| Squads | Base · cloth | Colours | Headgear | Gear | Reads as |
| --- | --- | --- | --- | --- | --- |
| Tommies (Italy / desert) | `british_temperate` / `uk_kd` · wool or twill drill, blancoed canvas | BD #605B44 / #6A4A35 · KD #BFA676 / #A08B66 | Brodie (green / sand) | webbing_37, *small square pack*, *shovel* | flat brim, square chest pouches |
| Guards | `british_temperate` / `uk_kd_sling` | as Tommies | Brodie + net + *hessian scrim* | *.303 cloth bandolier* | scrimmed Brodie |
| sappers | `british_temperate` / `uk_kd` · sleeves rolled; desert: shorts and hose tops (after the CoH3 engineer set) | as Tommies | Brodie | *pick*, *shovel*, *hoop mine detector* | tools on the back |
| commandos | `british_temperate` · wool, *Denison* shell (glider commando look) `@denison` | Denison / BD trousers | *cap comforter* (LMG team: green beret) | *Fairbairn knife*, *rope*, 37 chest pouches | knit cap and smock |
| SAS | `british_desert` · twill, beards | KD | *shemagh* | *goggles on the chest*, Vickers K | shemagh and beard |
| SSB | `british_temperate` | BD | green beret #3F5A3A | extra pouches | green beret |
| Gurkhas | `british_desert` | blue-green shirt #657F74 / KD | *Gurkha hat* | *kukri* | wide tilted brim |
| Indian | `british_desert` | drill #A8996F | *pagri* #CFC5B3 | belt | pagri |
| Australians | `british_desert` | KD | *slouch hat* (left brim up) | webbing_37 | asymmetric brim |
| Canadian heavy infantry | `british_temperate` + *leather jerkin* shell (leather material) | BD #5A4E38, jerkin #5A3E2A | Brodie | *big pack with shovel*, extra pouches | leather jerkin, big pack |
| Polish lancers | `british_temperate` | KD | black beret #2C2C2E | *bandolier* | black beret |
| officer | `british_desert` · twill | KD | *service cap* | *Sam Browne belt*, *revolver*, *map case*, *binoculars* | peaked cap |
| snipers | `british_temperate` + Denison shell | Denison | *scrim veil* | scoped rifle | veiled head |
| crews | `british_temperate` / `uk_kd` | as Tommies | Brodie | Vickers: *water can and condenser hose*; ammo boxes | the weapon |

## 8. Gear to build

**Existing** (`outfits.json` `gear`):
- pack, radio, rocket_bag, satchel;
- goggles_m1, goggles_m40;
- belt_us, belt_wh, webbing_37, bandolier_fj.

**New**, grouped by how many squads need them:

| Need | Items |
| --- | --- |
| Most squads | **done** (2026-12-17): canteens on every belt (US M1910, German M31, British 37 pattern), bayonets (US M1 in the M7 scabbard, German S84/98 in its frog over the short shovel, British No. 4 spike), German short shovel on the left hip; `officer` kit (holster, map case, binoculars on a neck strap) for officers; `binoculars` for observers and scouts. Paint key `leather` per outfit |
| Faction kit | gas-mask canister, bread bag, mess kit, Y-straps (WH); tent quarter roll (DAK); small square pack (UK) |
| Class | **done** (2026-12-17): `tools` (pick-mattock and T-handle shovel crossed on the back, no pack) for engineers, pioneers and sappers; `stick_grenades` for stormtroopers; `assault_vest` for assault engineers and Rangers; `musette` (M1936 field bag, no pack) and `jump_knife` (M3 knife tied to the leg) for US paratroopers and pathfinders, `panel_roll` for pathfinders; `mg_belts` for German and Afrikakorps MG crews. Reserve chute left out (shed after landing). **Open:** mine detector (US and WH pole, UK hoop), pick, stick grenades, assault vest (US and FJ), Panzerschreck frame, signal panel roll, reserve chute, leg ties, musette bag, MG belts, ammo cans and boxes |
| Headgear | **done** (2026-12-18): `knit` (watch cap, cap comforter) and `beret` (one shape, coloured per squad: `squads` `cap`, `cap_colour`) for scouts, SSF, commandos, the commando LMG team, SSB and Polish lancers; the shemagh waits for an SAS squad in the roster. **Open:** FJ helmet, M2, M33 (+ plume), M35, Italian para helmet, Adrian, peaked / service cap, M43 cap, tropical visored cap, Bordmütze, slouch hat, Gurkha hat, pagri, shemagh, flat cap, hunting hat |
| Overlay shells | M42 jump suit, FJ smock, Denison, windjacket with hood, mountain jacket, assault jacket, leather jerkin, civilian jacket and waistcoat, scarf, face veil |
| Faction specials | rope coil, ice axe, kukri, Fairbairn knife, dagger, Sam Browne belt, water can and condenser hose, red neckerchief |

The CoD packs already model several of these: holster, scabbard, canteens, gas-mask canister, pouches, bandolier,
beret. In the local build they can be cut out of the packs as gear (`gear:<name>` islands, section 3 step 3). The
committed fallback needs our own builder for every item, so **each item is built in code first**. A CoD piece may
replace it only in the local build.

## 9. Order of work

| Phase | Work | Done when |
| --- | --- | --- |
| A | Local-figure loading with the MPFB fallback; the `fit`, `zones` and fold-shade tools; the materials table; gear sockets | US riflemen on the CoD base in the local game, unchanged on Pages; tests green |
| B | One line squad per faction: riflemen, grenadiers, DAK panzergrenadiers, Tommies (Italy and desert) | four T1 sheets approved by the user |
| C | Class gear and headgear: section 8, the "most squads" row and the class rows | every §4 class marker reads on the T1 sheet |
| D | Overlay shells: jump suit, FJ smock, Denison, windjacket, jerkin | paratroopers, FJ, commandos, Jäger, Canadians approved |
| E | Allied attachments and civilians: Italians, Brazilians, French, partisans, Commonwealth headgear | every squad id in `infantry.json` mapped (the existing test) |

Each phase ends with the same checks:
- `npm run check` and `npm test`;
- a new test that every base zone is worn or dropped by every outfit, and that the fallback figure renders every
  outfit;
- the T1 value sheet on the three grounds;
- the user's approval of the sheet before anything is committed.

## 10. Decisions for the user

1. Local-only figures with the MPFB fallback on Pages (section 1), or Pages switched off.
2. The trouser changes for the top-and-bottom split (section 6, rule 1): WH #4F5348, DAK #968460, UK battledress
   #5C4232 (optional).
3. Jäger windjacket in the green marsh print, after the CoH3 Jäger set, instead of plain dark green.
4. Desert sappers in shorts and hose tops, after the CoH3 engineer set.
5. Commandos in a Denison smock with a cap comforter, after the glider commando set but without its maroon beret,
   which stays for airborne.
