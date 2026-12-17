# Vehicle models — work list and workflow (D7-3, planned 2026-12-11)

Status (2026-12-12): **Phase 1 done** (US, Wehrmacht, Afrikakorps and British batches, each approved on its sheet): 34 v214 builders ported
unchanged to `src/presentation/models/vehicles.js` (template `vehicle` in `mesh.js`). US: every vehicle but the Sherman
variants (Phase 4). Wehrmacht: every produced vehicle but the Sturmtiger (Phase 3; v214 also had the Kettenkrad and
Wirbelwind), plus the Afrikakorps squads on the same vehicles (Tigers, command Pz IV, StuG D, Marder, Walking Stuka,
Opel Blitz). Afrikakorps: Panzer III L (also the Flammpanzer III) and the 8-Rad (also the command 8-Rad); its other
vehicles have no v214 builder (Phase 2 / 3). British: the Grant on v214's M3 hull with its own turret (Phase 4 #10); v214's M5A1 stood in for
the desert Stuart until the M3 Stuart was drawn (2026-12-16; the M5A1 builder was then removed, no squad used it). v214 also had builders for the M29 Weasel and M8 Scott, so they came in Phase 1. Phase 0 templates wait for
the first model that needs one (Phase 2: British and Afrikakorps hulls with no builder). Next: Phase 2 (base units with no
builder: the user reviews the blueprints and photos first; references and decisions in `docs/vehicle-references.md`),
then Phase 3 and 4.

Status (2026-12-12, later): **Phase 2 built, waiting for the user's sheet approval**: 16 models in
`src/presentation/models/blueprint-vehicles.js` (Matilda II; Humber Mk III; Dingo Mk II; Bishop; CMP 15cwt Cab 13 as
truck, ambulance and quad-AA, also the Pheasant's tractor; Sd.Kfz. 250 /1, /3, /7 mortar, /9; Sd.Kfz. 7, 7/1, 9, 254;
R75 with sidecar). Numbers come from published data and from measurements on the user's reference renders
(`3d_blender_ref`, outside the repository; no mesh imported); models with no reference render follow the published
drawings. Not done in Phase 2: the Crusader II / III / AA (drawn later, 2026-12-16, from the user's Crusader III and II renders) and
a Pheasant carriage (the 17-pdr team weapon keeps the `g17pdr` carriage). Kettenkrad and M29 came with Phase 1.
Phase 3 started (2026-12-14): the Carro Armato M13/40 (`m13_40`, also the command M13/40) from the user's blueprints,
approved by the user (2026-12-14); the P26/40 (`p26_40`) from the user's blueprints, approved (2026-12-14); the L6/40 and L6/40 Lf (`l6_40`,
`l6_40_flame`) from the user's reference render and blueprints (rebuilt on the render 2026-12-14), approved (2026-12-14). The Semovente 75/18 (`semovente_75_18`) on the shared M13/40 chassis, its casemate from the user's blueprint, approved (2026-12-14; the shared guards raised clear of the track). The Sturmtiger (`sturmtiger`) from the user's 4-view blueprints and renders, approved (2026-12-14, after one review). The Archer (`archer`) on the Valentine chassis turned round, from the user's drawing and reference render, approved (2026-12-14, after three reviews). The Churchill IV (`churchill`) from the user's reference render, scaled by axis to the published size, its turret and guard tops from the user's drawing, approved (2026-12-14, after one review). The Churchill AVRE (`churchill_avre`): the Churchill IV with the Petard measured on the user's AVRE reference render, approved (2026-12-14). The Flakpanzer IV Wirbelwind (`wirbelwind`) rebuilt from the user's reference render, scaled by axis to the published size, in place of the v214 port, approved (2026-12-14, after one review). The HMC M8 Scott (`m8_scott`), late production, rebuilt from the user's reference render and 1:35 drawing (sand shields, ring-mount M2, rear box) in place of the v214 port, approved (2026-12-14, after one review). The Centaur IV (`centaur`) from the user's 4-view drawings and photos, scaled to the published height, approved (2026-12-14, after one review). The desert M3 Stuart (`m3_stuart`, Stuart I) from the user's reference render, in place of the M5A1 stand-in, approved (2026-12-16).

## Reuse plan (2026-12-16, user): finish with the v214 models and shared hulls

The user stopped the per-model rebuilds (the M4A3(76)W rebuild was discarded): every vehicle left gets a v214 model or
the model of a vehicle on the same hull (`stands_in`), all in one batch, one review sheet and one commit. Models already
drawn from blueprints stay as they are.

Status: A, B and C approved by the user on one review sheet (2026-12-16); the Crusader II then drawn from the user's Crusader III and II renders (2026-12-16), waiting for the user's review.

**A. Port the v214 Sherman family** (`legacy/js/0350_17e_models-2-*`, unchanged as in Phase 1, the white stars left out):

| Model (builder) | Squads | Note |
| --- | --- | --- |
| `m4_sherman` (`sherman`) | `sherman_us`, `sherman_africa_uk` | the Firefly got its own model (`sherman_firefly`, Phase 4 #2) |
| `m4a3e8_sherman` (`easyeight`) | `sherman_easy_8_us`, `sherman_76mm_us` | 76 mm: the same T23 turret and gun, HVSS instead of VVSS |
| `m4_105_dozer` (`shermandozer`) | `sherman_bulldozer_us` | M4(105) with the M1 dozer blade |
| `m4_calliope` (`whizbang`) | `sherman_whizbang_us` | the T34 launcher; the turret does not turn on its own (as in v214) |

**B. Replace the two `tank`-template boxes with v214 models already in `vehicles.js`:** `sherman_us`,
`sherman_africa_uk` → `m4_sherman`; `panzer_iv_ger`, `panzer_iv_ak` → v214 `panzer4` (`buildPanzer4b`, already ported for
the command Pz IV; x0 0.35, pivot [-0.10, 0.067, 1.66]). The `tank` boxes `m4a1_sherman` and the old `panzer_iv_h` record are gone, and the
`tank` template in `mesh.js` with them (its bake-engine test now measures the ported M4).

**C. Same hull, data only (`stands_in`, no new geometry):**

| Model | Squads it also draws | Why it fits |
| --- | --- | --- |
| `churchill` (Churchill IV) | — | the Black Prince and Crocodile (Phase 4 #9), the 75 mm, NA75, command and ARV Churchills (#11) got their own models |
| `cmp_15cwt` | `cwt_lrdg_truck_africa_uk_uk`, `cwt_lrdg_truck_2pdr_africa_uk` | the LRDG's 30-cwt is the same class of open CMP-type truck |
| `crusader` (Crusader II, drawn 2026-12-16 from the user's renders) | — | the Crusader III and AA got their own models (Phase 4 #1, #3) |

**D. Stand-ins already on the same hull stay as the final models:** command 8-Rad (231),
Flammpanzer III (Pz III L),
Dodge WC54 ambulance (M3 medical half-track), Kangaroo (Priest), British Priest (M7), fuel
truck (Opel Blitz), assault half-track (M3). Phase 4's part variants are dropped unless the user asks for one.

**Not reused:** v214's Pershing, the older Tiger and Panther, the CCKW, the M8 HMC and M5A1 builders: no producible squad
needs them (`pershing_us` and the 6x6 truck are not in production); port one only if its squad comes back.

**How it ships:** A + B + C in one change: models.json entries and `stands_in` reasons, the schema builder enum, the
references table rows (source: v214 builder), `src/presentation/models/README.md`, `npm test` and `npm run check`; one
review sheet with every changed squad (one iso view each, afrika_korps paint) for the user's approval, then one commit.

Burning Front draws every unit from **code**: a mesh is built in `src/presentation/models/` (templates in `mesh.js`,
blueprint sizes in `data/art/models.json`), then baked into sprites (24 directions, per faction paint) by `bake.js`.
No external model files are loaded, and no CoH3 art is copied. So the work is: blueprint numbers + a mesh builder per
hull, checked on a baked sprite sheet.

## Phase 4 priority (2026-12-16, user: "make a priority list and proceed")

The 26 stand-ins get their own models in this order: first a visibly wrong gun or turret with a reference render in
`3d_blender_ref`, then the same without a render (published drawings), then small changes. One model at a time,
each approved before its commit.

| # | Squad(s) | Draws now | Change | Reference |
| --- | --- | --- | --- | --- |
| 1 | `crusader_57mm_africa_uk` | `crusader` → `crusader_iii` (built; the render's 2.14 m height kept) | flat-fronted turret, 6-pounder, cover over the Besa turret | crusader_mk3 render |
| 2 | `sherman_firefly_africa_uk` | `m4_sherman` → `sherman_firefly` (built) | 17-pounder, turret bustle box, no hull MG | Sherman_Firefly render (not to scale) |
| 3 | `crusader_aa_africa_uk` | `crusader` → `crusader_aa` (built; the render's length kept) | the AA Mk I's open 40 mm Bofors turret (CoH3 gives it a 40 mm) | Crusader_AA_Mk_I render |
| 4 | `nashorn_ger` | `hummel` → `nashorn` (built; the render's width and height kept) | the long 8.8 cm Pak 43 in the same open casemate | Nashorn render |
| 5 | `stug_iii_d_ak`, `stug_iii_d_ger` | `stug_iii_g` → `stug_iii_d` (built; superstructure remade from the user's 3/4 render and blueprint) | short 7.5 cm, the Ausf. D superstructure and fender boxes | STUG_III_d render (drawn 1.28× too large), StuG III render + blueprint |
| 6 | `halftrack_flame_ger` | `sdkfz251` → `sdkfz_251_flamm` (built; projectors swung 45° forward to stay in the hex) | flame projectors, V-shaped MG shield, tarpaulin | sd_kfz 251 Flammpanzer render (drawn 1.167× too large) |
| 7 | `halftrack_251_stuka_ak` | `sdkfz251` → `sdkfz_251_stuka` (built) | rocket frames on the sides | SKDFZ_251 Walking Stuka render (drawn 1.167× too large) |
| 8 | `marder_iii_ak` | `marder_iii_m` → `marder_iii_h` (built) | the Ausf. H: 38(t) hull kept whole (bow MG, rear engine), open casemate mid-hull, PaK 40/3 | Marder III H render (1:1) |
| 9 | `churchill_black_prince_africa_uk`, `churchill_crocodile_africa_uk` | `churchill` → `churchill_black_prince`, `churchill_crocodile` (built; the Crocodile's trailer left off, user 2026-12-17) | wider hull and turret, 17-pdr; the flame projector | published figures and photographs (no render) |
| 10 | `grant_africa_uk` | `m3_lee` → `m3_grant` (built; the Lee turret replaced, the Lee itself kept only in `legacy/`) | the low British turret with its rear bustle | published descriptions (the m3-lee render is a Lee) |
| 11 | `churchill_75mm_africa_uk`, `churchill_na75_75mm_africa_uk`, `command_churchill_africa_uk`, `churchill_arv_africa_uk` | `churchill` → `churchill_75mm`, `churchill_na75`, `churchill_command`, `churchill_arv` (built) | the gun, aerials, a dummy gun / jib | published drawings |
| 12 | `panzer_iii_flame_ak`, `halftrack_assault_us`, `armored_car_8_rad_command_ak`, `cwt_lrdg_truck_africa_uk_uk`, `cwt_lrdg_truck_2pdr_africa_uk`, `priest_africa_uk`, `priest_kangaroo_us` | their hulls → `panzer_iii_flame`, `m3_assault_carrier`, `sdkfz_232_8_rad`, `priest_kangaroo` (built); `priest_africa_uk` stays on `m7_priest` (outwardly the M7); the LRDG pair still on `cmp_15cwt`: the Chevrolet WB is a different, larger truck (134 in wheelbase against the CMP's 101 in), so it needs its own model | small part changes | published drawings |
| — | `ambulance_us`, `truck_2_5_fuel_ger` | M3 ambulance, Opel Blitz | the same class of vehicle; stay | — |
| — | `sherman_76mm_us` | `m4a3e8_sherman` | the user discarded a rebuild (2026-12-16); stays unless asked | AEF_m4a3_sherman_76mm render |

## Where things stand

| Kind | Done | To do |
| --- | --- | --- |
| Infantry (all squads) | figure rules (`data/art/infantry.json`) | — |
| Team weapons | 24 models (every produced one) | — |
| Vehicles | see the reuse plan above (2026-12-16); at planning time: M4A1 Sherman, Panzer IV H (`tank` template, removed 2026-12-16); US: M24, M31, jeep, M29, M3 / M3 GMC / M16 / M3 ambulance, M18, M8 Scott, M8 Greyhound, M7 (`vehicle`, ported) | **101 vehicles → 54 shared models** (26 have a v214 builder to port, 4 partial, 24 new) |

By unlock: 43 base, 41 doctrine, 4 research, 13 conversion (upgrade) targets. The list below was made at commit
`f3dbf48` (266 squads); regenerate it if production or doctrines change.

## Plan in phases

| Phase | What | Models | Why first |
| --- | --- | --- | --- |
| 0 | New templates in `mesh.js` beside `tank`: casemate, open-top SPG, half-track, wheeled armoured car, truck, light tracked / motorcycle | 6 templates | every later model is a template + numbers |
| 1 | Port v214 builders unchanged (as the team weapons were): Tiger, Panther, Pz III, Brummbär, StuG / Jagdpanzer, Marder, Wespe, Hummel / Nashorn, M7 Priest, M18, M3 / M16 half-track, SdKfz 251, 221, 231 8-Rad, M8 Greyhound, M24, Lee / Grant, M5 Stuart, jeep, Opel Blitz, Bergepanther, Wanze | ~26 | most base units, geometry already reviewed in v214 (`legacy/js/0340–0410_17e_models-*.js`) |
| 2 | Base units with no builder, from published dimensions: Crusader, Matilda II, Humber, Dingo, Bishop, CMP 15cwt, SdKfz 250 / 254 / 7 / 9, Kettenkrad, M29 Weasel, R75 motorcycle, Pheasant | ~14 | everything you can build at the start has a model |
| 3 | Doctrine units: Churchill family, M13/40, P26/40, L6/40, Semovente, Sturmtiger, Archer, Centaur, Wirbelwind, M8 Scott (Goliath cut from the roster, 2026-12-14) | ~13 | battlegroup units |
| 4 | Variants as parts on a shared hull (`stands_in` until then): command aerials, Whizbang rocket rack, dozer blade, Crocodile trailer, AVRE petard, flame guns, 76 mm / Firefly guns | parts | many units, little geometry |

One commit per faction batch inside each phase; each batch gives the user a baked sprite sheet to approve.

## Workflow for one model

1. **Blueprint.** Hull length, width, height; turret ring position and size; gun length and calibre; road wheels and
   track width — from published technical data (manuals, museum data sheets), written to `data/art/models.json` with
   `source` (as `m4a1_sherman` does). No CoH3 meshes or textures. The user reviews the blueprints and photos used for
   accuracy personally (2026-12-12): list them for the user before building from them.
2. **Template or builder.** Pick the template (Phase 0), or port the v214 builder unchanged (vertices equal v214's,
   as for the team weapons). Extra parts (aerial, rocket rack, sponson) are small shape helpers on the hull.
3. **Squads.** List every unit id that uses it (`squads`); a close variant uses the base model with `stands_in` (why)
   until its parts exist.
4. **Paint.** Faction base colour from `paints` (BS 381C-like, no neon); markings later.
5. **Check.** Node test in `tests/presentation/models/`: mesh bounds match the blueprint (±2 %), turret pivot inside the
   hull; bake a sheet (8 of the 24 directions, both paints) and look at it at game zoom.
6. **Review.** Send the sheet to the user; they approve or mark changes; then commit.

## Blender (optional helper, local only)

Blender with the MCP for Blender add-on can be used from a Claude Code session on the user's own computer to block out
a hull from reference drawings and compare proportions in 3D. The game's meshes stay code-built from the blueprint
numbers above; nothing is exported from Blender into the game, and no downloaded or CoH3 model goes in. Setup steps are
in `docs/session-handover.md` §4. Unity and Godot don't fit (Burning Front has its own renderer).

## Full list


### A turreted tank

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| Churchill | no | British | churchill_75mm_africa_uk | — | doctrine |
| Churchill | no | British | churchill_africa_uk | Churchill IV Heavy Tank | doctrine |
| Churchill | no | British | churchill_arv_africa_uk | Churchill ARV | doctrine |
| Churchill | no | British | churchill_avre_africa_uk | Churchill AVRE Heavy Tank | doctrine |
| Churchill | no | British | churchill_black_prince_africa_uk | Churchill Black Prince Heavy Tank | doctrine |
| Churchill | no | British | churchill_crocodile_africa_uk | Churchill Crocodile Heavy Tank | doctrine |
| Churchill | no | British | churchill_na75_75mm_africa_uk | — | doctrine |
| Churchill | no | British | command_churchill_africa_uk | — | research |
| Cromwell/Centaur | no | British | centaur_africa_uk | Centaur IV Medium Tank | doctrine |
| Crusader | no | British | crusader_57mm_africa_uk | Crusader III Medium Tank | conversion |
| Crusader | no | British | crusader_aa_africa_uk | Crusader AA Medium Tank | doctrine |
| Crusader | no | British | crusader_africa_uk | Crusader II Medium Tank | base |
| L6/40 | no | Afrikakorps | l6_40_ak | L6/40 Light Tank | doctrine |
| L6/40 | no | Afrikakorps | l6_40_flame_ak | L6/40 Light Flame Tank | doctrine |
| M13/40 | no | Afrikakorps | m13_40_ak | Carro Armato M13/40 Light Tank | doctrine |
| M13/40 | no | Afrikakorps | m13_40_command_ak | — | doctrine |
| M24 Chaffee | yes: 0390 M24 | US | chaffee_us | M24 Chaffee Light Tank | base |
| M3 Stuart | no (v214's M5 stood in) | British | stuart_africa_uk | M3 Stuart Light Tank | base |
| Matilda II | no | British | matilda_africa_uk | Matilda II Heavy Tank | base |
| P26/40 | no | Afrikakorps | p26_40_ak | P26/40 Medium Tank | doctrine |
| Panther | yes: 0340 Panther | Wehrmacht | panther_ger | Panther Heavy Tank | doctrine |
| Panzer III | yes: 0410 Pz III | Afrikakorps | panzer_iii_50mm_long_ak | Panzer III L Medium Tank | base |
| Panzer III | yes: 0410 Pz III | Afrikakorps | panzer_iii_flame_ak | Flammpanzer III Medium Tank | doctrine |
| Panzer IV (existing panzer_iv_h, command aerial) | yes: 0340 Pz IV | Afrikakorps | panzer_iv_command_ak | Command Panzer IV Medium Tank | doctrine |
| Panzer IV (existing panzer_iv_h, command aerial) | yes: 0340 Pz IV | Wehrmacht | panzer_iv_cmd_ger | Command Panzer IV Medium Tank | doctrine |
| Sherman variants (existing m4a1_sherman + parts) | yes: 0350 Sherman variants | British | sherman_firefly_africa_uk | Sherman VC Firefly Tank Destroyer | doctrine |
| Sherman variants (existing m4a1_sherman + parts) | yes: 0350 Sherman variants | US | sherman_76mm_us | M4A1(76) Sherman Medium Tank | research |
| Sherman variants (existing m4a1_sherman + parts) | yes: 0350 Sherman variants | US | sherman_bulldozer_us | M4(105) Sherman Bulldozer | base |
| Sherman variants (existing m4a1_sherman + parts) | yes: 0350 Sherman variants | US | sherman_easy_8_us | M4A3E8 Sherman Easy Eight | doctrine |
| Sherman variants (existing m4a1_sherman + parts) | yes: 0350 Sherman variants | US | sherman_whizbang_us | M4A1 Sherman Whizbang | doctrine |
| Tiger I | yes: 0340 Tiger | Afrikakorps | tiger_ace_ak | Tiger Ace Heavy Tank | conversion |
| Tiger I | yes: 0340 Tiger | Afrikakorps | tiger_ace_torch | Tiger Ace Heavy Tank | research |
| Tiger I | yes: 0340 Tiger | Afrikakorps | tiger_ak | Tiger Heavy Tank | base |
| Tiger I | yes: 0340 Tiger | Wehrmacht | tiger_boss_ger | Tiger Heavy Tank | research |

### A turreted tank (+ hull gun sponson)

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| M3 Grant | yes: 0390 Lee | British | grant_africa_uk | M3 Grant Medium Tank | base |

### A turreted tank (no turret)

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| Bergepanther | yes: 0380 Bergepanther | Wehrmacht | recovery_vehicle_ger | — | base |
| M31 (Lee hull) | yes: 0390 Lee | US | recovery_vehicle_us | M31 Recovery Vehicle | base |

### A turreted tank (open turret)

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| Wirbelwind | no | Wehrmacht | wirbelwind_ger | Wirbelwind Flakpanzer | base |

### B casemate

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| Borgward IV | yes: 0410 Wanze | Wehrmacht | borgward_iv_ger | Borgward IV Wanze Demolition Vehicle | doctrine |
| Brummbär | yes: 0340 Brummbär | Wehrmacht | brummbar_ger | Sturmpanzer IV Brummbär | base |
| Semovente 75/18 | no | Afrikakorps | semovente_75_18_ak | Semovente da 75/18 Assault Gun | doctrine |
| StuG III / Jagdpanzer IV | yes: 0370 StuG | Afrikakorps | stug_iii_d_ak | StuG III D Assault Gun | base |
| StuG III / Jagdpanzer IV | yes: 0370 StuG | Wehrmacht | jagdpanzer_iv_sdkfz_162_ger | StuG III G Assault Gun | doctrine |
| StuG III / Jagdpanzer IV | yes: 0370 StuG | Wehrmacht | stug_iii_d_ger | StuG III D Assault Gun | doctrine |
| StuG III / Jagdpanzer IV | yes: 0370 StuG | Wehrmacht | stug_iii_ger | StuG III G Assault Gun | base |
| Sturmtiger | no | Wehrmacht | sturmtiger_ger | Sturmtiger Heavy Tank | doctrine |

### C open-top SPG

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| Archer | no | British | archer_africa_uk | Archer Tank Destroyer | doctrine |
| Bishop | no | British | bishop_africa_uk | Bishop Self-propelled Artillery | base |
| Hummel / Nashorn | yes: 0410 Hummel | Wehrmacht | hummel_ger | Hummel Self-Propelled Artillery | doctrine |
| Hummel / Nashorn | yes: 0410 Hummel | Wehrmacht | nashorn_ger | — | doctrine |
| M7 Priest | yes: 0400 M7 | British | priest_africa_uk | M7B1 Priest Self-propelled Artillery | base |
| M7 Priest | yes: 0400 M7 | US | priest_kangaroo_us | Priest Kangaroo Carrier | doctrine |
| M7 Priest | yes: 0400 M7 | US | priest_us | M7 Priest SPG | doctrine |
| Marder III | yes: 0370 Marder | Afrikakorps | marder_iii_ak | Marder III Tank Destroyer | base |
| Marder III | yes: 0370 Marder | Wehrmacht | marder_iii_ger | Marder III M Tank Destroyer | base |
| Wespe | yes: 0370 Wespe | Wehrmacht | wespe_ger | Wespe Self-propelled Artillery | doctrine |

### C open-top SPG (open turret)

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| M18 Hellcat | yes: 0380 M18 | US | hellcat_us | M18 Hellcat Tank Destroyer | base |
| M8 Scott | no | US | scott_us | M8 Scott SPG | doctrine |

### D half-track

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| M3 half-track | yes: 0380 M3 HT | US | halftrack_75mm_us | M3 75 mm Gun Motor Carriage | base |
| M3 half-track | yes: 0380 M3 HT | US | halftrack_assault_us | M3 Assault Carrier | conversion |
| M3 half-track | yes: 0380 M3 HT | US | halftrack_medical_us | M3 Armored Medical Half-track | conversion |
| M3 half-track | yes: 0380 M3 HT | US | halftrack_us | M3 Armored Personnel Carrier | base |
| M3 half-track + M45 quad | yes: 0380 M16 | US | halftrack_quad_us | M16 Multiple Gun Motor Carriage | base |
| Pheasant 17-pdr carrier | no | British | pheasant_halftrack_africa_uk | 17-pounder Anti-tank Gun Team | base |
| SdKfz 250 | no | Afrikakorps | halftrack_250_20mm_ak | 250/9 Armored Half-track | conversion |
| SdKfz 250 | no | Afrikakorps | halftrack_250_ak | 250 Light Carrier | base |
| SdKfz 250 | no | Afrikakorps | halftrack_250_mortar_ak | Mortar Half-track | conversion |
| SdKfz 250 | no | Afrikakorps | halftrack_250_vampire_ak | 250/3 Funkpanzerwagen | conversion |
| SdKfz 251 | yes: 0370 251, 0410 251D | Afrikakorps | halftrack_251_stuka_ak | Walking Stuka Rocket Launcher | base |
| SdKfz 251 | yes: 0370 251, 0410 251D | Wehrmacht | halftrack_flame_ger | 251/16 Flammpanzerwagen | conversion |
| SdKfz 251 | yes: 0370 251, 0410 251D | Wehrmacht | halftrack_ger | 251 Medium Carrier | base |
| SdKfz 251 | yes: 0370 251, 0410 251D | Wehrmacht | halftrack_medical_ger | Medical Half-track | conversion |
| SdKfz 251 | yes: 0370 251, 0410 251D | Wehrmacht | halftrack_stummel_ger | Stummel Half-track | conversion |
| SdKfz 254 | no | Afrikakorps | armored_tractor_254_ak | 254 Reconnaissance Tractor | base |
| SdKfz 7 + Flakvierling | partial: 0400 Flak 38 | Afrikakorps | halftrack_7_flak_ak | Flakvierling Half-track | base |
| SdKfz 7 tractor (88 tow) | no | Afrikakorps | halftrack_towed_88mm_ak | Flak 36 Anti-tank Gun Team | base |
| SdKfz 9 18-tonne | no | Afrikakorps | halftrack_recovery_ak | 18-tonne Recovery Half-track | base |

### E armoured car

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| Daimler Dingo | no | British | dingo_africa_uk | Dingo Light Scout Car | base |
| Humber | no | British | humber_africa_uk | Humber Armored Car | base |
| M8 Greyhound | yes: 0370 M8 | US | greyhound_us | M8 Greyhound Armored Car | base |
| SdKfz 221 | yes: 0360 SdKfz 221 | Wehrmacht | armored_car_ger | 221 Scout Car | base |
| SdKfz 231 8-Rad | yes: 0370 231 | Afrikakorps | armored_car_8_rad_ak | 8 Rad Armored Car | base |
| SdKfz 231 8-Rad | yes: 0370 231 | Afrikakorps | armored_car_8_rad_command_ak | Command 8 Rad Armored Car | doctrine |

### E light tracked

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| Kettenkrad | no | Wehrmacht | kettenkrad_ger | Kettenkrad Recon Vehicle | base |
| M29 Weasel | no | US | m29_weasal_us | M29 Weasel Recon Vehicle | doctrine |

### F truck

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| CMP 15cwt | partial: 0400 trucks | British | cwt_15_quad_mount_africa_uk | CMP 15cwt Anti-air Truck | conversion |
| CMP 15cwt | partial: 0400 trucks | British | cwt_15_truck_africa_uk | CMP 15cwt Truck | base |
| CMP 15cwt | partial: 0400 trucks | British | cwt_15_truck_medical_africa_uk | CMP 15cwt Medical Truck | conversion |
| CMP 15cwt | partial: 0400 trucks | British | cwt_15_truck_repair_resupply_africa_uk | — | base |
| Chevrolet 30cwt LRDG | partial: 0400 trucks | British | cwt_lrdg_truck_2pdr_africa_uk | 2-pounder LRDG Truck | conversion |
| Chevrolet 30cwt LRDG | partial: 0400 trucks | British | cwt_lrdg_truck_africa_uk_uk | 30cwt LRDG Truck | doctrine |
| Dodge WC54 ambulance | partial: 0400 trucks | US | ambulance_us | — | base |
| Opel Blitz 2.5 t | yes: 0400 trucks | Afrikakorps | truck_2_5_medical_ak | 2.5-tonne Medical Truck | base |
| Opel Blitz 2.5 t | yes: 0400 trucks | Wehrmacht | truck_2_5_cargo_ger | 2.5-tonne Cargo Truck | doctrine |
| Opel Blitz 2.5 t | yes: 0400 trucks | Wehrmacht | truck_2_5_fuel_ger | — | doctrine |
| Opel Blitz 2.5 t | yes: 0400 trucks | Wehrmacht | truck_2_5_ger | 2.5-tonne Utility Truck | doctrine |
| Opel Blitz 2.5 t | yes: 0400 trucks | Wehrmacht | truck_2_5_logistics_ger | 2.5-tonne Logistics Truck | doctrine |
| Opel Blitz 2.5 t | yes: 0400 trucks | Wehrmacht | truck_2_5_medical_ger | — | base |
| Willys jeep | yes: 0390 Jeep | US | truck_4x4_us | 1⁄4-ton 4x4 Truck | base |

### G motorcycle

| Model (shared hull) | v214 builder | Faction | Unit id | Name | Unlock |
| --- | --- | --- | --- | --- | --- |
| BMW R75 + sidecar | no | Afrikakorps | kradschutzen_motorcycle_ak | Kradschützen Motorcycle Team | base |

