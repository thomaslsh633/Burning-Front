# Vehicle references — Phase 2 (D7-3), for the user's review

Phase 2 models have no v214 builder: each is built from a template (`mesh.js`) and blueprint numbers taken from the
references below. **The user reviews every blueprint and photo before it is used** (2026-12-12). Nothing here is used
until its row is ticked.

Rules (CLAUDE.md, `docs/session-handover.md` §5): reference files stay outside the repository (for example
`../bf-scratch/<vehicle>/`); each model's `source` in `data/art/models.json` names them; no CoH3 meshes, textures or
screenshots as references; no downloaded 3D models. The CoH3 unit only decides **which version** to draw.

## What each vehicle needs

1. **Scale drawing**: side, top, front, rear of the exact version, with a scale bar or a stated dimension.
2. **Published data**: overall length (and with gun), width, height; wheelbase / track or road wheels and track width;
   turret ring position; gun calibre and barrel length.
3. **Photos**: a surviving example (front and rear three-quarter, top / deck, running gear, turret or open compartment)
   and wartime photos of the version in North Africa (stowage, sand shields, desert fittings).

Dimensions below are starting values to be **confirmed from the reviewed source**, not final. "?" = not known yet.

## British

| Vehicle (version to draw) | Squads | Template | Data to confirm | Drawings and photos to find | Reviewed |
| --- | --- | --- | --- | --- | --- |
| Crusader II (A15 Mk VI A, 2-pdr), Crusader III (6-pdr, `crusader_iii`) and Crusader III AA Mk I (40 mm, `crusader_aa`) | `crusader_africa_uk`, `crusader_57mm_africa_uk`, `crusader_aa_africa_uk` | cruiser tank, Christie | 6.31 m with the rear tank, 2.77 × 2.24 m | reference renders (3d_blender_ref crusader_mk3: hull and running gear; crusader_mk2: turret) | ☐ |
| Matilda II (A12) | `matilda_africa_uk` | tank | ~5.61 × 2.59 × 2.52 m; skirted running gear with mud chutes | 4-view; Bovington or Australian War Memorial example; desert photos (Caunter scheme only as a reference for shape) | ☐ |
| Humber armoured car **Mk III** (user) | `humber_africa_uk` | armoured car | ~4.6 × 2.2 × 2.3 m (confirm for the Mk III) | 4-view of the Mk III; surviving example; desert photos | ☐ |
| Daimler Dingo scout car **Mk II** (user) | `dingo_africa_uk` | armoured car | ~3.18 × 1.71 × 1.50 m; wheelbase ? | 4-view; surviving example (open top, folding roof); desert photos | ☐ |
| Bishop (25-pdr on the Valentine II chassis) | `bishop_africa_uk` | casemate | length, height of the box superstructure ? | 4-view; photos (few survive: wartime photos may be the main source) | ☐ |
| CMP 15cwt truck, **Cab 13** (user: the cab CoH3 shows) | `cwt_15_truck_africa_uk`, `cwt_15_truck_repair_resupply_africa_uk`; conversions `cwt_15_quad_mount_africa_uk`, `cwt_15_truck_medical_africa_uk` | truck | length, width, wheelbase ? | 4-view with the Cab 13; restored examples; desert photos (open cab, sand tyres); the AA and medical bodies | ☐ |
| 17-pounder "Pheasant" gun towed by the CMP 15cwt Cab 13 (user) | `pheasant_halftrack_africa_uk` | truck (the CMP above) + towed gun | the Pheasant carriage: 17-pdr barrel on a 25-pdr carriage (the existing `g17pdr` team weapon is the standard split-trail carriage); towing hitch height ? | 17-pdr Pheasant drawing or kit plan; photos of the gun; CoH3 data: a towing tractor that deploys the gun as an emplacement | ☐ |
| Chevrolet 30cwt LRDG truck | `cwt_lrdg_truck_africa_uk_uk`, `cwt_lrdg_truck_2pdr_africa_uk` | truck | 5.3 × 2.1 × 1.8 m to the body (IWM), 134 in wheelbase | published description only, no drawing (Phase 4 #12, 2026-12-17) | ☑ |
| Archer (Phase 3, doctrine) | `archer_africa_uk` | open-top SPG on the Valentine | 6.68 (over the gun) × 2.76 × 2.25 m | the user's 4-view drawing and reference render (3d_blender_ref GB44_Archer_Custom_guns) | ☐ |
| Churchill IV (Phase 3, doctrine) | `churchill_africa_uk` | heavy infantry tank, 6-pdr turret | 7.44 × 3.25 × 2.49 m | reference render (3d_blender_ref Churchill MK.III) | ☐ |
| Churchill AVRE (Phase 3, doctrine) | `churchill_avre_africa_uk` | the Churchill IV with the Petard | 7.44 × 3.25 × 2.49 m | reference render (3d_blender_ref Churchill MK.III AVRE) | ☐ |
| Centaur IV (A27L, Phase 3, doctrine) | `centaur_africa_uk` | cruiser tank, 95 mm howitzer | 6.35 × 2.91 × 2.49 m | the user's two 4-view drawings, a Cromwell IV sheet, an IBG render and model photos | ✓ |
| M3 light tank, Stuart I, early production (replaces the M5A1 stand-in) | `stuart_africa_uk` | light tank, riveted hull, VVSS | 4.53 × 2.24 m, 2.64 m over the AA MG mount | reference render (3d_blender_ref Stuart_I) | ✓ |

## Afrikakorps

| Vehicle (version to draw) | Squads | Template | Data to confirm | Drawings and photos to find | Reviewed |
| --- | --- | --- | --- | --- | --- |
| Sd.Kfz. 250 (alte, Ausf. A) and variants 250/3, 250/9, mortar | `halftrack_250_ak`; conversions `halftrack_250_vampire_ak` (250/3 radio), `halftrack_250_20mm_ak` (250/9 turret), `halftrack_250_mortar_ak` | half-track | ~4.56 × 1.95 × 1.66 m (250/1 alte: confirm) | Panzer Tracts volume on the Sd.Kfz. 250 (Jentz and Doyle: confirm the number); 4-views of /1, /3 (frame aerial), /9 (open turret); museum examples; DAK photos | ☐ |
| Sd.Kfz. 254 (Saurer RK-7 wheel-and-track tractor) | `armored_tractor_254_ak` | half-track, drawn in wheel mode | 4.56 × 2.02 (2.20 over the wheels) × 1.88 m (2.20 on the wheels) | the user's 1:35 drawing (sides, ends, top) and renders | ☐ |
| Sd.Kfz. 7 (8 t half-track) as tractor and as 7/1 Flakvierling | `halftrack_towed_88mm_ak`, `halftrack_7_flak_ak` | half-track | ~6.85 × 2.35 × 2.62 m (tractor, confirm) | Panzer Tracts volume on the Zugkraftwagen 8 t (confirm); 4-view of the tractor and of the 7/1; museum examples; DAK photos. Reuse: the 8.8 cm Flak 36 is already a team-weapon model, the Wirbelwind's Flakvierling exists in v214 geometry | ☐ |
| Sd.Kfz. 9 (18 t half-track) | `halftrack_recovery_ak` | half-track | ~8.25 × 2.60 × 2.85 m (confirm) | Panzer Tracts volume on the Zugkraftwagen 18 t (confirm); 4-view; museum example; recovery stowage photos | ☐ |
| BMW R75 with sidecar | `kradschutzen_motorcycle_ak` | motorcycle, driver and gunner aboard | 2.40 × 1.73 × 1.00 m, track 1.18 m | the user's 1:10 drawing (side, top, front, rear), model photos and crew references | ☐ |
| Carro Armato M13/40 (Phase 3, doctrine) | `m13_40_ak`, `m13_40_command_ak` (same tank) | turreted tank | 4.915 × 2.28 × 2.37 m | the user's 4-view blueprint and the vector-templates 1:50 drawing | ☐ |
| Semovente da 75/18 (Phase 3, doctrine) | `semovente_75_18_ak` | assault gun (casemate) | 4.915 × 2.28 × 1.85 m | the M13/40 chassis; the user's 4-view blueprint, side profile, Hum2D views and model renders | ☐ |
| Carro Armato P26/40 (Phase 3, doctrine) | `p26_40_ak` | turreted tank | 5.80 (over the gun) × 2.80 × 2.50 m | the user's 4-view blueprint, the War'tist side view (scale bar) and the user's model render | ☐ |
| Carro Armato L6/40 and L6/40 Lf (Phase 3, doctrine) | `l6_40_ak`, `l6_40_flame_ak` | turreted light tank | 3.78 × 1.92 × 2.03 m | the user's reference render (3d_blender_ref L6_40) and two 4-view blueprints; no drawing of the flame projector | ☐ |

## Wehrmacht

| Vehicle (version to draw) | Squads | Template | Data to confirm | Drawings and photos to find | Reviewed |
| --- | --- | --- | --- | --- | --- |
| Sturmtiger (Phase 3, doctrine) | `sturmtiger_ger` | assault mortar (casemate) | 6.28 × 3.57 × 2.85 m | the user's two 4-view blueprints, rear and front model renders | ☐ |
| Flakpanzer IV Wirbelwind (replaces the v214 port) | `wirbelwind_ger` | open nine-sided turret on the Panzer IV | 5.92 × 2.90 × 2.76 m | reference render (3d_blender_ref Flakpanzer IV Wirbelwind) | ✓ |

## US

| Vehicle (version to draw) | Squads | Template | Data to confirm | Drawings and photos to find | Reviewed |
| --- | --- | --- | --- | --- | --- |
| HMC M8 Scott, late production (replaces the v214 port) | `scott_us` | open turret on the M5 light tank | 4.98 × 2.32 × 2.72 m (with sand shields, over the AA MG) | reference render (3d_blender_ref AEF_M8_A1_HMC_ Scott), the user's 1:35 late-production drawing | ✓ |

## Reused models (2026-12-16, user)

The remaining vehicles take a v214 model or the model of a vehicle on the same hull (`docs/vehicle-model-plan.md`, reuse
plan): the v214 Sherman family (M4 75 mm for the Sherman and British Sherman, and the Firefly below; M4A3E8 for the Easy Eight and the
76 mm Sherman; M4(105) dozer; Calliope) and Panzer IV H, ported unchanged; the Churchill IV for the 75 mm, NA75, command,
ARV, Black Prince and Crocodile Churchills (all since drawn on it, Phase 4); the CMP 15cwt for both LRDG trucks (since given their own model, Phase 4). Their sources are the v214 builders'
(`source` in `data/art/models.json`); no new blueprint work. The Crusader II was then drawn (below) and also draws the
Crusader III and AA.

## Sources used for Phase 2 (2026-12-12)

The user supplied orthographic reference renders (`thomaslsh633/3d_blender_ref`, kept outside this repository) and asked
for models with no render, or a later version than the render, to be built from blueprints. Only measurements were
taken from the renders (silhouette lengths and heights in metres); no mesh, texture or image enters the repository.
Each model's `source` in `data/art/models.json` names what it used:

| Model | From the user's renders | From published data / drawings only |
| --- | --- | --- |
| Matilda II | Matilda_III | |
| Humber Mk III | HumberAC | |
| Sd.Kfz. 250 /1, /3, /7, /9 | sdkfz_250_Mortar_HalfTrack, goh_sdkfz250_11 | /3 frame aerial, /9 turret |
| Sd.Kfz. 7, 7/1 | SDKFZ_7 | 7/1 bed and Flakvierling |
| Sd.Kfz. 9 | user's 9/1 drawings (Trumpeter guide, side drawing) | 9/1 crane, measured on the drawings |
| R75 with sidecar | BMW r75 Motorcycle_no_sidecar (cross-check only) | the user's 1:10 drawing and model photos (2026-12-14) |
| M13/40 | Carro Armato M14-41 (offered, not used: the user supplied blueprints instead) | the user's 4-view blueprint and vector-templates 1:50 drawing (2026-12-14) |
| Semovente 75/18 | Carro Armato M14-41 (the chassis; the M13/40's numbers used) | the user's 4-view blueprint, side profile, Hum2D views, Rubicon box art and two model renders (2026-12-14) |
| P26/40 | P40 (offered, not used: the user supplied blueprints instead) | the user's 4-view blueprint, War'tist drawing and model render (2026-12-14) |
| L6/40, L6/40 Lf | L6_40 (all views and part metrics, 2026-12-14) | the user's two 4-view blueprints (2026-12-14) |
| Archer | GB44_Archer_Custom_guns (all views and part metrics, 2026-12-14) | the user's 4-view drawing (2026-12-14) |
| Churchill IV | Churchill MK.III (all views and part metrics, 2026-12-14) | the user's Churchill III/IV/V drawing (side, top, front, rear), a Mk III render and an in-game shot (2026-12-14) |
| Churchill AVRE | Churchill MK.III AVRE (all views and part metrics, 2026-12-14) | |
| Sturmtiger | | the user's two 4-view blueprints, rear and front model renders (2026-12-14) |
| Flakpanzer IV Wirbelwind | flakpanzer-iv-wirbelwind (all views and part metrics, 2026-12-14) | |
| Centaur IV | | the user's line and colour 4-view drawings (the colour plate with a 3 m bar), a Cromwell IV marking sheet, an IBG kit render and built-model photos (2026-12-14) |
| HMC M8 Scott | AEF_M8_A1_HMC_ Scott (all views and part metrics, 2026-12-14) | the user's 1:35 "75mm HMC M8 Scott Late Production" drawing (side, top, front, rear) and a wartime photo (2026-12-14) |
| M3 Stuart (Stuart I) | Stuart_I (all views and part metrics, 2026-12-16) | |
| Crusader II, III, AA | Crusader_AA_Mk_I (the AA turret and Bofors; 1:1, 127.1 px/m, x 0 at column 506.8 by its wheels); crusader_mk3 (hull, running gear, side plates, bins, tank; the Mk III turret and 6-pdr) and crusader_mk2 (turret, mantlet, 2-pdr, Besa turret), all views and part metrics (2026-12-16); both 1:1 | |
| Dingo Mk II, Bishop, CMP 15cwt (all bodies), Sd.Kfz. 254 | | ✓ |

The ☐ columns above stay open until the user approves each model's sheet. The renders' names suggest some come from
game assets: that is one more reason only numbers are taken from them.

## Blueprints, model by model (UK rebuild, 2026-12-13)

Each model is checked by `tests/presentation/models/models.test.js` against its `size` (published, ±2 %) and compared
view by view with the reference renders before the user's review.

**Matilda II (A12)** — published 5.61 × 2.59 × 2.52 m (Tank Museum; Fletcher, Osprey New Vanguard 8); drawn 5.60 ×
2.62 × 2.50 m. Reference `Matilda_III` (all 11 views, part metrics): render 5.63 × 2.63 × 2.50 m (aerial left out).
Running gear: idler x +2.49 (r 0.235), a leading wheel (r 0.18), 10 small road wheels (r 0.12) in bogies, sprocket x
−2.21 (r 0.33), 6 return rollers; track 0.355 m wide at ±1.03 m. Skirts one plate a side (outline from the side view),
5 mud chutes with covers. Front: a trapezoid superstructure (full width at x +1.22, ±0.55 m at +1.9) over lower track
guards, a rounded lower nose (bottom 0.33 m), lamps at ±0.64 m. Rear deck: 6 louvre covers, side bins, a radiator grille
of 13 round slats in a tubular frame, silencer. Turret ring centre x +0.33 m; cast turret 1.48–2.22 m, the left roof
(cupola) raised to 2.42 m; 2-pdr axis 1.78 m, muzzle x +2.67 m; coaxial Besa on the right; smoke dischargers on the
right side; stowage boxes on the rear corners. Status: approved by the user (2026-12-13).

**Humber armoured car Mk III** — published 4.57 × 2.18 × 2.39 m, wheelbase 2.59 m (Tank Museum; White, British Armoured
Cars 1914–1945; sources give the height as 2.34–2.39 m, the reference's turret roof is at 2.40 m); drawn 4.54 × 2.19 ×
2.43 m. Reference `HumberAC` (01/02 are the side views, 03/04 the ends): render 4.56 × 2.25 × 2.47 m. Wheels r 0.505 m
at x +1.35 / −1.27, track 1.86 m; hull ±0.63 m from a 0.61 m belly, long glacis from the nose (1.1 m) to the roof (1.89
m), upper sides sloping in above the mudguards, louvred tail plate. Mudguards: flat tops (1.22 / 1.27 m) with angled end
flaps, a bin on each; spare wheel on the right between the axles, side door and bin on the left. Turret ring centre
x +0.05 m; turret 1.92–2.37 m, sides leaning in; 15 mm Besa (axis 2.07 m, muzzle x +2.17 m) and 7.92 mm Besa in a
mantlet; twin smoke dischargers on the right. Status: approved by the user (2026-12-13).

**Daimler Dingo scout car Mk II** — published 3.18 × 1.715 × 1.50 m (Tank Museum figures via Wikipedia; the Daimler &
Lanchester Owners' Club gives 3.28 × 1.75 × 1.55 m, 10 in ground clearance, 7.00-18 run-flat tyres). Reference `dingo`
(arbitrary units; 03/04 are the side views, 01/02 the ends, 05 the top): at the published length it renders 1.63 m wide,
its compartment roof at 1.46 m and a small gun turret on it to 1.75 m. The real car had no turret, so the published
height is the roof: the width and heights are stretched to the published figures (×1.055, ×1.027); drawn 3.17 × 1.72 ×
1.80 m with the turret (`size` holds 1.80). Wheels r 0.38 m at x +0.99 / −0.86 (wheelbase 1.85 m), track 1.40 m; lower
hull ±0.6 m from a 0.34 m belly; full-width front locker (x +1.25 to +1.50, 0.50–0.96 m) with a perforated face and two
blackout lamps; mudguards flat at 0.92 m with angled end plates; hexagonal compartment 1.07–1.45 m, walls leaning in,
bins on the front and front facets, three smoke dischargers a side, vision cowls and roof stays with a crossbar at the
rear; side doors; driver's flap open on the right; engine deck at 1.16 m with a louvred tail. Turret ring centre x +0.22
m, 0.15 m left of the centre line; turret 1.45–1.75 m, a stub gun (axis 1.62 m, muzzle x +0.78 m), sight dome on the
left. Status: approved by the user (2026-12-13).

**Bishop (25-pdr on the Valentine II)** — published 5.64 × 2.77 × 3.0 m (18 ft 6 in × 9 ft 1 in × 10 ft, Wikipedia after
the Tank Museum); Valentine road wheels 24 in and 19.5 in (0.61 / 0.50 m). The user's blueprint (side, front, rear and
top views) at the published length (4.46 mm a pixel): its wheels match the published sizes, so it is drawn unstretched;
the vent pipe is 2.90 m up (the published 10 ft is rounded), aerials left out. Its side view is mirrored (the drum it
shows on the near side is on the left in the front, rear and top views). Drawn 5.64 × 2.76 × 2.90 m. Running gear:
front idler x +2.19 (r 0.29, 0.53 m up), rear sprocket x −2.31 (0.66 m up), two three-wheel bogies (0.61 m wheels at
x +1.36 / −1.64, 0.50 m wheels between) on brackets tapering down from the hull side (measured on the Archer render),
with arms and stub axles, three return rollers under the top run; track 0.36 m wide at ±1.09 m. Hull: lower ±0.72 m from a
0.42 m belly, upper ±0.87 m, deck 1.3 m to x −0.6 then the engine deck at 1.17 m with louvre bars and a sloped slatted
cover; track guards ±0.74–1.38 m, 0.64–1.0 m, out to wedge tips at ±2.82 m. Superstructure: fixed, a hexagon in plan
(front face ±0.66 m at x +1.12, ±0.95 m from +0.65 to −0.25, rear face ±0.66 m at −0.56), roof 2.56 m with the front
edge chamfered; gun shield box ±0.33 m in front; 25-pdr bore 1.99 m up, muzzle x +2.60 m, over its cradle and buffer;
roof hatch, hatch ring, vent pipe; rear double doors and five ammunition boxes on the rear face. Stowage: drum on the
left guard, toolbox and lamp post on the right front, track links on the left front, tarpaulin roll on the right rear,
silencer on the left rear. Status: approved by the user (2026-12-13).

**Archer (17-pdr SP Valentine)** (Phase 3, doctrine) — published 6.68 × 2.76 × 2.25 m over the gun (21 ft 11 in × 9 ft ×
7 ft 4 in), 15 t, crew of four, the 17-pdr facing rearward over the engine deck (en.wikipedia "Archer (tank destroyer)").
The user's reference render (3d_blender_ref GB44_Archer_Custom_guns, read here, nothing copied; its metrics file is headed
"crusader_mk3" but its parts are the Archer's) at 142.6 px/m: hull 5.72 × 2.75 m, the compartment rim 2.16 m, the
searchlight 2.25 m; its gun stops inside the hull's length. The user's 4-view drawing (a small image, its views not to one
vertical scale) at the render's hull length has the gun 0.96 m past the tail, which gives the published 6.68 m. Chassis: the
Bishop's Valentine (one shared function, the engine deck now in it), which lies on the render's running gear, guards and
hull; turned round, so the model faces the gun's way (the game's fixed gun fires in an arc round the hull's front; in a
move the Archer drives tail first). Fighting compartment, open, on the Valentine's nose: walls from the deck (1.3 m)
flaring to ±1.06 m at 1.55 m, then leaning in to the rim, which rises from 1.98 m over the front plate to 2.2 m at the
shield; the front plate sloped on from the glacis; the shield an arrow in plan pointing to the gun. The 17-pdr out through a hole in
the shield's point (axis 1.74 m; a hexagonal collar and a sight hood round it, the mantlet recessed behind), barrel to 3.82 m with its muzzle brake; breech, recoil guard, handwheel, racked rounds and the
floor inside; the searchlight on the left of the rim, the stowage tube on the front plate, the silencer and its pipes on the
right guard, the cable reel on the left front. Measured on the render: the track guards ±0.78–1.39 m, top 1.17 m,
the side skirt down to 0.9 m amidships and 0.72 m towards the wedge tips; on the track covers the stowage boxes (left x 0.23–1.66 m
with its handrail, right 0.44–1.66 m and a small one at 1.70–2.0 m; ±0.75–1.3 m, 1.38 and 1.33 m high); the engine deck between them
(1.5 m falling to 1.42 m, then the tail plate to 1.15 m) with four louvred grilles and a tail grille; the travelling lock
(an A-frame and cradle) under the barrel on the tail. The user's review (2026-12-14): the guards slimmed to 0.22 m with level
tips (an option of the shared chassis; the Bishop keeps its own), the lockers on the guards removed, the grilles and the
travelling lock added, a port round the barrel in the shield with the mantlet recessed behind it, the small parts thickened;
the Valentine's six road wheels a side were already right. Second review (2026-12-14): the barrel now comes out through
a hole with clearance instead of meeting the shield; the guards, side skirts and upper track covers rebuilt from the
render's measurements (the shared chassis draws neither guards nor engine deck for the Archer; the Bishop keeps its own);
the gap over the engine filled with the raised deck. Third review (2026-12-14): the road wheels joined to the hull by
the Valentine's bogie brackets, arms, stub axles and return rollers (in the shared chassis, so the Bishop has them too,
mostly under its guards); the boxes on the track covers cut to the render's size. Left off: the aerials, crew, tools. Mesh 6.68 × 2.78 × 2.27 m (0, +0.7 %, +1.0 %). Status: approved by
the user (2026-12-14).

**Churchill IV (A22)** (Phase 3, doctrine) — published 7.44 × 3.25 × 2.49 m (24 ft 5 in × 10 ft 8 in × 8 ft 2 in;
en.wikipedia "Churchill tank"; dday-overlord.com gives 7.65 × 3.25 × 2.45 m for the Mk IV). CoH3's Churchill IV carries
the 6-pdr (its main gun's penetration 180/125/110). The user's reference render (3d_blender_ref Churchill MK.III, read
here, nothing copied; its metrics file is headed "crusader_mk3" again) at 87.2 px/m is larger than the tank and not to
one scale: over the track horns 8.64 m, over the air intakes 4.09 m, to the cupola 3.00 m. Drawn in the render's frame
and scaled by axis to the published size: length × 0.861, width × 0.794 (over the intakes; this brings the render's
0.75 m track to 0.59 m, the published 22 in), height × 0.83. Running gear (render metres): eleven 0.445 m road wheels a
side at 0.302 m, the end ones 0.43 m and raised, idler ahead and sprocket behind (0.93 m, 1.32 m up), track 0.75 m at
±1.37 m. Hull between the tracks ±0.97 m: the lower nose to x 3.70 (top 1.36–1.5 m), the driver's plate at x 2.95 with
the hull Besa (left) and the visor (right), the roof at 1.97 m with the two front hatches and three periscopes, the engine
deck at 1.82 m from x −1.8 with its doors. Panniers: the side plate ±1.76 m (0.62–1.52 m) with its lip, the recessed band
under the guard, the track guard over the top run (±0.97–1.81 m, top 2.0 m) running out to the horn caps (nose x 4.69 m,
tail −3.96 m), its straight top covered with fifteen overlapping rectangular plates (0.38 m, dark seams); the round escape doors (x 1.71 m) with their hinge straps; the air intakes (x −0.38 … −2.17 m, out to
±2.05 m). Turret on a ring at x 0.33 m: welded, an uneven hexagon in plan from the user's Churchill III/IV drawing (top view) at
the render's size: the front face ±0.96 m at x 1.60 m, the sides spreading to −1.14 m at x 0.17 m and (the cupola's
side) +1.17 m at x −0.35 m, two rear plates closing to the rear face ±0.51 m at x −0.93 m; upright walls 2.1–2.86 m,
the roof edge chamfered and rounded down to the front face; the bustle box; the mantlet with the 6-pdr (axis 2.37 m, muzzle at x 3.85 m)
and the coaxial Besa; the roof hatches and periscopes; the commander's cupola (drawn at the final size so it stays
round). Left off: the rear jettison fuel tank and its pipe (outside the published length), aerials, tools. Mesh 7.45 ×
3.25 × 2.50 m (+0.1 %, 0, +0.4 %). The user's review (2026-12-14, with the Churchill III/IV/V drawing, a 3D-print
render of the Mk III and an in-game shot): the plated guard tops added, the turret made the welded uneven hexagon.
Status: approved by the user (2026-12-14).

**Churchill AVRE (Petard)** (Phase 3, doctrine) — converted from the Churchill III and IV: the Churchill IV model above
(7.44 × 3.25 × 2.49 m) with the Petard in place of the 6-pdr and the coaxial Besa. The Petard's loading trough is 26 in
(0.66 m) long with a 9½ in (0.24 m) bore (historyofwar.org "Churchill AVRE"; the "290 mm" often quoted is a misreading of
the 29 mm spigot, en.wikipedia "Armoured Vehicle Royal Engineers"). The user's reference render (3d_blender_ref Churchill
MK.III AVRE, read here, nothing copied; the same model as the Churchill's with the mortar part) gives, in its frame, the
trough 0.78 m long and 0.37 m across on the axis 2.35 m up, from x 1.63 to the muzzle at 2.41 m, on a mounting plate
(±0.39/0.33 m, 2.2–2.6 m) with the spigot block behind, a lower bracket, the side lever and two stays; at the
Churchill's axis scales the trough is 0.67 × 0.30 m, as published. Mesh 7.45 × 3.25 × 2.50 m (+0.1 %, 0, +0.4 %).
Status: approved by the user (2026-12-14).

**Black Prince (A43)** (Phase 4, 2026-12-17) — published 8.81 × 3.44 × 2.74 m with the gun
([en.wikipedia, Black Prince (tank)](https://en.wikipedia.org/wiki/Black_Prince_(tank)); the same figures on
[historyofwar.org](https://www.historyofwar.org/articles/weapons_infantry_tank_A43_Black_Prince.html)). No reference
render: the Churchill IV model's hull and running gear (`buildChurchill`, kind `bp`) widened from 3.25 to 3.44 m (the tracks
with it, 23.3 in for the A43's 24 in), and a new turret (`blackPrinceTurret`) from published photographs: a large welded
box on the Churchill's ring, the front leaning back behind a wide external mantlet, the sides and the overhanging bustle
leaning in, a chamfered roof at 2.50 m; the 17-pounder (CoH3 `76mm_churchill_black_prince_uk`) with its muzzle at 8.81 m
from the tail, the coaxial Besa, the commander's cupola (left, to 2.74 m), the loader's hatch, periscopes, the 2-inch smoke
bomb thrower (CoH3 gives it smoke), side bins; the hull Besa kept. Mesh 8.81 × 3.44 × 2.74 m.

**Churchill Crocodile** (Phase 4, 2026-12-17) — the Churchill VII's 7.44 × 3.25 × 2.49 m
([en.wikipedia, Churchill Crocodile](https://en.wikipedia.org/wiki/Churchill_Crocodile)). CoH3 arms it with the base
Churchill's turret gun and `flamethrower_crocodile_uk`, so the Churchill IV model (`buildChurchill`, kind `croc`) keeps its
turret; the hull Besa gives way to the flame projector in an armoured housing, and the trailer coupling sits on the tail.
The 6.5-ton armoured fuel trailer is left off (user, 2026-12-17): no published size was found, and scale models (Tamiya
1/35, 340 mm with the trailer) put the pair near 12 m, past the 10 m a vehicle model may be. Mesh 7.53 × 3.25 × 2.50 m
(+1.3 % with the coupling). The Churchill IV and AVRE meshes are unchanged.

**Churchill 75 mm, NA75, command and ARV** (Phase 4, 2026-12-17) — all on the Churchill IV model (`buildChurchill`, kinds
`75`, `na75`, `cmd`, `arv`) at its published 7.44 × 3.25 × 2.49 m
([en.wikipedia, Churchill tank](https://en.wikipedia.org/wiki/Churchill_tank)). The 75 mm (CoH3 `75mm_churchill_uk`) swaps
the 6-pdr for the longer, thicker QF 75 mm. The NA75 (CoH3 `75mm_churchill_he_uk`) carries the North African conversion:
the M3 75 mm in the Sherman M34 mantlet welded into the turret front, with its coaxial gun. The command tank keeps the 6-pdr
(CoH3 gives it the base gun) and adds two radio aerials on the turret roof (to 4.40 m, so its size is not checked). The
ARV Mk II, unarmed in CoH3, has the turret replaced by a fixed box superstructure with a dummy gun and a roof hatch, the
front A-frame jib raised over the nose and stayed back to the superstructure, its hook block, a winch drum on the deck and
the rear earth spade ([en.wikipedia, list of Churchill variants](https://en.wikipedia.org/wiki/Churchill_Ark);
[2ndww, armoured recovery vehicles](https://2ndww.blogspot.com/2006/02/armoured-recovery-vehicles.html)); no published
size for it, mesh 7.59 × 3.25 × 3.12 m with the jib and spade. The 75 mm and NA75 meshes measure 7.45 × 3.25 × 2.50 m.
The Churchill IV, AVRE, Black Prince and Crocodile meshes are unchanged.

**Small changes on existing hulls** (Phase 4 #12, 2026-12-17) — each a kind of its base builder; the base meshes are
unchanged (same mesh hashes) and no new part floats.
- **Flammpanzer III** (`panzer_iii_flame`): the Panzer III Ausf. L with the 5 cm L/60 replaced by the 1.5 m flame projector
  tube in a thick sleeve, the coaxial and hull MG 34 kept (CoH3 `flamethrower_panzer_iii_ak`;
  [en.wikipedia, Flammpanzer III](https://en.wikipedia.org/wiki/Flammpanzer_III)). Mesh 5.94 × 2.92 × 2.47 m.
- **Sd.Kfz. 232 (8-Rad)** (`sdkfz_232_8_rad`): the 231 with the frame aerial over the hull, on two legs on the rear deck
  and a bearing post on the turret's rotation axis under the cross bar, so the turret still turns
  ([en.wikipedia, Schwerer Panzerspähwagen](https://en.wikipedia.org/wiki/Schwerer_Panzersp%C3%A4hwagen)). Mesh 5.89 × 2.18 × 2.58 m.
- **M3 assault carrier** (`m3_assault_carrier`): the M3 halftrack with sandbags on the armoured hood, standing for the CoH3
  unit's extra protection (more health, damage reduced at high health, the same .50 cal); no CoH3 art was consulted.
- **Priest Kangaroo** (`priest_kangaroo`): the M7 with the howitzer removed and its opening plated over, the pulpit .50 kept
  ([en.wikipedia, Kangaroo](https://en.wikipedia.org/wiki/Kangaroo_(armoured_personnel_carrier))).
- **M7B1 Priest (British)**: stays on the M7 model (outwardly the same, on the M4A3 chassis); its stand-in note is gone.
- **LRDG trucks** (`lrdg_truck`, `lrdg_truck_2pdr`, new builder `buildLRDG`): the Chevrolet WB 30-cwt is a different, larger
  truck than the CMP 15cwt that stood in, so it got its own model. Published 5.3 × 2.1 × 1.8 m for the recovered LRDG truck
  ([IWM](https://www.iwm.org.uk/collections/item/object/70000266)) and the 134 in (3.40 m) wheelbase
  ([truck-encyclopedia](https://truck-encyclopedia.com/ww2/us/chevrolet-WB-30cwt.php)); no reference render or drawing was
  used. Drawn as the LRDG stripped it (no doors, windscreen or roof; condenser can; single sand tyres; sand channels on the
  body sides; fuel tins and bedrolls; right-hand drive, sun compass). Armament from CoH3: twin Vickers K forward of the
  passenger (`vickers_twin_cwt_lrdg_uk`) and a Vickers on a pedestal over the tail (`vickers_rear_cwt_lrdg_uk`); the 2-pounder
  truck has the twin Vickers K and a 2-pounder on its platform in the body firing over the tail (`2pdr_cwt_lrdg_uk`). Mesh
  5.35 × 2.12 m (+0.9 %, +1.0 %; the tow hook and sand-channel brackets), 2.00 m to the rear Vickers and 2.17 m to the
  2-pounder's shield, so no size is checked. The IWM's 1.8 m height is for the wreck; the body sides here stand at 1.45 m.

**M3 Grant (Grant I)** (Phase 4, 2026-12-17) — published 5.64 × 2.72 m
([en.wikipedia, M3 Lee](https://en.wikipedia.org/wiki/M3_Lee); 3.12 m high for the Lee) and 119 in (3.02 m) high to the
turret periscope for the Grant I ([historyofwar.org, Medium Tank M3/Grant/Lee](https://www.historyofwar.org/articles/weapons_medium_tank_M3_grant_lee.html)).
The user's m3-lee render is a Lee (cupola on the turret), so the hull stays v214's and the Grant turret follows the
published descriptions: the wider but lower cast turret with the rear bustle for the No. 19 wireless set and no cupola, a
simple split hatch instead. `buildM3Medium` (renamed from `buildM3Lee`; the M31 recovery vehicle is its `m31` variant)
draws it: a cast cylinder 0.86 m at the ring cut by the sloping front face (rotor shield, M6 37 mm, coaxial .30), the
bustle overhanging the deck, the split hatch and a periscope to 2.92 m. The Lee turret is gone from `src/` (no squad used
it; v214 keeps it). `v113CutCyl`, shared with the M31, now solves each wall column's top by bisection and fills the cut
face only from the columns the plane cuts: before, the rear full-height columns joined the fill and warped the face, so
nothing on it (rotor shield, gun) touched the turret. The headlights got brackets, the tail lamps sit on the rear boxes
(both the M31's too). Mesh 6.22 m with the 75 mm (hull 5.52 m) × 2.65 × 2.92 m; no `size` check, the v214 hull being
2–2.5 % under the published figures.

**Cruiser Tank Mk VIII Centaur IV (A27L, 95 mm close support)** (Phase 3, doctrine) — published 6.35 × 2.91 × 2.49 m
(dday-overlord.com "Mk IV Centaur"; wwiitanks.co.uk "Cruiser Mk VIII (Centaur IV)" gives 6.40 × 2.92 × 2.49 m;
en.wikipedia "Cromwell tank" gives 6.35 × 2.908 × 2.49 m for the outwardly identical Cromwell). No reference render: the
user's line 4-view drawing measured at the published length (77 px/m), checked on the colour plate (its 3 m bar gives 6.27 m
long), the Cromwell IV sheet, the IBG render and the built-model photos for shapes. Both drawings give 2.33–2.35 m over the
turret periscope, so the mesh is scaled ×1.06 in height to the published 2.49 m (figures below before that scale). Running
gear: five dual Christie road wheels a side (0.76 m, pairs 0.32 m wide, 0.93 m apart, the track's top run resting on
them), the 0.46 m idler ahead, the sprocket behind; the 0.36 m track at ±1.25 m (2.49 m tread, front view). Hull: the lower
hull ±1.04 m between the tracks (belly 0.42 m, nose plate at x 2.97 m with tow hooks and the towing bar, rear plate at
−2.92 m with the box, lamps and shackles); over the tracks, out to ±1.45 m, a narrow lip (1.10–1.17 m, riveted) from
x −1.07 to 1.40 m with the riveted hull side set back under it, the guard tops at 1.17 m, the front and rear guards
deepening as wedges to their ends (front to 0.78 m at x 2.64 m and on to the nose at 3.19 m; rear to 0.87 m at −2.53 m
and on to the tip at −3.17 m, after the colour plate), their joint straps; the louvred bins
on the guards (1.17–1.31 m) ahead of and behind the tools (shovel, crowbar); the superstructure ±0.94 m to 1.47 m, its
upright driver's plate at x 2.20 m with the visor and the Besa ball mount, the driver's hatch and periscopes, the rear
sloping down over the rear plate; the engine deck with the access frame, the rear hatches with hinges, the fillers and the
louvred grille. Turret: six faces in plan (front ±0.70 m at x 1.46 m, widest ±0.88 m at 0.27 m, rear ±0.58 m at −0.51 m)
from 1.47 to 2.04 m, the roof rising to 2.17 m at x 0.25 m; bolts on every face, the pistol ports; the external mantlet box
with the sight, the 95 mm howitzer (axis 1.74 m) with its muzzle counterweight (x 2.13–2.48 m); the commander's twin-flap
hatch, the loader's hatch, the vent, the periscope (2.33 m), lifting eyes. The IBG render has no front guards; the drawings
do, so they are drawn. Left off: aerials, the tow cable, the turret's smoke bomb thrower. Mesh 6.36 × 2.92 × 2.49 m
(+0.2 %, +0.5 %, −0.2 %). The user's review (2026-12-14, the colour plate): the side skirts redrawn as the lip and
the two wedge guards. Status: approved by the user (2026-12-14).

**M3 light tank, Stuart I (early production, desert)** (base; replaces the M5A1 that stood in) — published 4.53 × 2.24 m,
2.64 m over the AA MG mount (afvdatabase.com "M3 Stuart": 453.1 × 224 cm, 264 cm over the MG mount for early and mid
production; dday-overlord.com "M3 Stuart light tank": 4.53 m long). Measured on the user's reference render Stuart_I (side,
top, front, rear views at 180.8 px/m and its part metrics: 4.54 × 2.26 m over the sand shields). Running gear (VVSS, the
M8 Scott's, now a shared kit function): two bogies a side at x 1.04 and −0.25 m, 0.51 m road wheels 0.71 m apart, three
return rollers, the 0.70 m sprocket ahead at x 1.83 m, the 0.78 m trailing idler at −1.53 m on the ground; the track at
±0.92 m. Hull: the lower hull ±0.72 m (belly 0.30 m) with the rounded final-drive nose (x 2.11 m), the near-flat glacis
(1.12–1.25 m) with its bolt rows, the bow MG housing at y −0.43 m and the siren; the superstructure over the tracks
(±1.10 m, 1.14–1.67 m, x −1.05 to 0.88 m) with its front corners cut back, the driver's front plate sloping back to
x 0.68 m with two visors, the rivet rows, the sponson pistol ports, the roof ventilators and the ring guard; the engine deck
(±0.85 m, 1.60 m) with its doors and the sloped rear plate (tools, tail lamps, tow eyes); the stowage box across the deck,
the boxes on the rear fenders, the two air cleaners, the aerial at the right rear. The sand shields are one plate a side
from the nose (x 2.27 m) to over the idler, with the fender tops ahead of and behind the superstructure and the head lamps
on their brush guards. Turret: eight riveted faces (front ±0.36 m at x 0.79 m, widest ±0.66 m) from 1.72 to 2.27 m, the
roof at 2.47 m sloping down to the front plate; the hexagonal cupola (to 2.58 m) with vision blocks; the rounded mantlet,
the 37 mm gun (axis 1.97 m, muzzle at x 2.08 m), the coaxial .30 and the sight; the pistol ports. The render's AA .30 is
raised on its pintle to 3.12 m; it is drawn lowered (receiver at 2.57–2.66 m) to the published height over the mount.
Mesh 4.51 × 2.28 × 2.66 m (−0.5 %, +1.6 %, +0.8 %). Status: approved by the user (2026-12-16).

**CMP 15cwt, No. 13 cab (GS; ambulance and AA bodies on the same chassis)** — published No. 13 cab GS figures 171 × 88 in,
90 in to the cab roof, 97–102 in to the canopy by source (4.34 × 2.24 × 2.29 / 2.46–2.59 m; publications compiled on the
Maple Leaf Up forum, "CMP 15-cwt dimensions: height to cab roof?"), wheelbase 101 in (2.57 m, Wikipedia). Reference
`cmp_chevrolet_c15a_15cwt`: screenshots of a C15A No. 13 cab GS model (side, end, top, under and three-quarter views,
perspective) and a 15cwt GP blueprint (orthographic side, front, rear, top). The blueprint at the published length
(15.8 mm a pixel) has the 2.54 m wheelbase, the cab roof at 2.32 m and the tilt at 2.56 m (101 in), so it is drawn
unstretched; the model's views agree in proportion (tilt 1.1 × the cab roof). Drawn 4.34 × 2.24 × 2.56 m. Wheels r 0.45
m at x +1.535 / −1.03, track 1.70 m, tyres 0.33 m wide; axles, differentials, fuel tank. Cab: block between the wheels,
the bonnet sloping from the windscreen base (1.62 m at x +1.45) down to the front panel (1.38 m at x +2.0) with the
grille and two lamps, big rounded front fenders flaring out to ±1.07 m, cab sides ±0.93 m, the windscreen leaning
forward to 2.2 m at x +1.54, the roof rising to 2.32 m at the cab back (x +0.27), side windows, a roof hatch on the left,
the air cleaner on the left fender, mirrors (arms kept inside the published width), the brush guard over the bumper.
Spare wheel upright behind the cab. Body x −0.07 to −2.07, ±1.08 m, floor 0.95 m, plank sides to 1.55 m with two lockers
a side; GS: the flat-topped tilt to 2.56 m with rounded edges, ±1.10 m, a window each side; ambulance: a box body to 2.45
m with the crosses; AA: open bed, the tilt hoops stripped, the quad mount on a pedestal. Status: approved by the user
(2026-12-13).

**Crusader II (A15 Mk VI A)** (2026-12-16, user: built from the Crusader III) — published 6.31 m long with the rear
jettison tank, 2.77 m wide, 2.24 m high ([en.wikipedia, Crusader tank](https://en.wikipedia.org/wiki/Crusader_tank):
20 ft 8.5 in, 9 ft 1 in, 7 ft 4 in; one set for the type, not per mark), 32 in (0.81 m) road wheels. The user's renders
crusader_mk3 and crusader_mk2 are 1:1 (their wheels are 0.813 m; 129.8 px/m on the views) and share the hull. From the
Mk III render: five Christie wheels a side (x 1.85, 0.98, 0.12, −0.75, −1.61 m, 0.465 m up) with their leading arms,
the rear sprocket (x −2.39 m), the front idler (x 2.75 m), the 0.275 m track at ±1.16 m; the hull ±0.98 m with its nose
plates; the riveted side plates (±1.36 m, 0.62–1.09 m) with shaped ends and panel joints, the guard tops, front guard
boxes, the bins (x −1.46…1.54 m) and rear air cleaners on the guards; the superstructure (1.40–1.47 m), engine deck,
grille, exhausts; the jettison tank (r 0.24 m, 1.2 m wide) behind. From the Mk II render: the faceted turret (pivot
x 0.30 m; 1.47–2.08 m, ±0.98 m at its widest, x −0.89…1.0 m), split roof hatch, vent, periscopes, the rear box; the
internal mantlet (a drum r 0.24 m across the front), the 2-pounder (axis 1.66 m, muzzle x 2.53 m), the coaxial Besa;
the driver's hood (right) and the Besa turret (left) on the front plate. Mesh 6.40 × 2.74 × 2.22 m (+1.5 %, −1.2 %,
−1.1 %). Status: built, waiting for the user's review (2026-12-16).

**Crusader III (A15 Mk VIII)** (2026-12-16) — the Crusader II's hull and running gear with the Mk III's parts from
the user's crusader_mk3 render (1:1): the flat-fronted turret (pivot x 0.30 m; 1.47–2.05 m, its front plate at x 1.30 m,
pointed sides ±0.98 m at x 0.55 m, the rear at −0.68 m), the box mantlet, the 6-pounder (axis 1.60 m, muzzle x 2.98 m),
the coaxial Besa, the split roof hatch, periscopes, domes and rear box; a round cover where the Besa turret was. Mesh
6.40 × 2.74 × 2.14 m: the height is the render's (roof 2.05 m), −4.5 % on the type's published 2.24 m; the user kept the
render's height (2026-12-17), so `crusader_iii` has no `size` check.

**Sherman Firefly** (2026-12-17) — published 7.77 m long with the gun ahead (5.89 m hull), 2.64 m wide, 2.74 m high
([en.wikipedia, Sherman Firefly](https://en.wikipedia.org/wiki/Sherman_Firefly): 25 ft 6 in, 8 ft 8 in, 9 ft 0 in). The
v214 M4 Sherman (`firefly` option of `buildSherman`) with the 17-pounder (3.53 m from the mantlet, the double-baffle muzzle
brake at its end), the radio box on the turret rear (0.9 m wide, 2.10–2.50 m), the bow MG plated over and no .50 cal. The
user's Sherman_Firefly render is not to scale (8.66 m overall) and gave the proportions; at its wheels' scale its barrel
ends about 0.3 m short of the published length, which governs. Mesh 7.72 × 2.62 × 2.73 m (−0.6 %, −0.8 %, −0.4 %).

**Crusader III AA Mk I** (2026-12-17) — CoH3 arms `crusader_aa_africa_uk` with a 40 mm, as the AA Mk I. The Crusader II
hull with the user's Crusader_AA_Mk_I render (1:1, placed by its wheels): the open-topped turret (sloped walls from 1.50 m,
x −0.39…1.57 m, ±0.97 m, to the opening at 2.54 m, x −0.07…0.83 m, ±0.73 m), the slot up its front plate, the Bofors
(axis 1.85 m: receiver, loader guides, recoil spring housing, the barrel and flash hider to x 3.26 m), the rolled sheet
and spare barrel case on the rear wall; the round cover over the old Besa turret position. Published 5.99 × 2.64 × 2.53 m
([en.valka.cz](https://en.valka.cz/topic/view/41079)), or for the gun tank 6.31 × 2.77 × 2.24 m (Wikipedia). Mesh
6.59 × 2.74 × 2.56 m: the render's gun reaches 0.19 m past the nose (+4.4 % on 6.31 m), the height is +1.2 % on 2.53 m;
no `size` check, as with the Crusader III.

**Nashorn (Sd.Kfz. 164)** (2026-12-17) — published 8.44 m long with the gun, 2.95 m wide, 2.65 m high
([en.wikipedia, Nashorn](https://en.wikipedia.org/wiki/Nashorn); some sources give 2.94 m). The v214 Hummel on the same
chassis (`nashorn` option of `buildHummel`), placed on the user's Nashorn render (1:1 by its 0.47 m road wheels) by the
wheels' midpoint (the v214 running gear is 6 % longer): the walls' front top lowered to 2.57 m, the shield column to
2.75 m, the 8.8 cm PaK 43/1 (axis 2.26 m; the thick tube to x 2.55 m, the clamp ring, the double-baffle muzzle brake),
the recoil cylinder, breech, sight, top carriage and the travel lock at the gun's height. The muzzle is placed for the
published 8.44 m (the render's is 0.18 m further on the v214 hull). Mesh 8.45 × 3.17 × 2.78 m: the render, like the
v214 Hummel, is 3.17 m over the fenders and exhaust pipes (+7.5 % on 2.95 m) and 2.75 m to the shield column (+3.8 % on
2.65 m); no `size` check, as with the Crusader III.
Attached parts (2026-12-17, user: "connect track, wheels and body; no mesh in the air"): the bogies start on the hull side,
a final-drive housing runs from the hull to each sprocket, the idler and final-drive brackets span hull to wheel, the
muffler sits on the rear plate, the Notek on the roof, the rivet line stops at the wall's edge, the handwheels and sight
sit on the breech (in the shared Hummel builder, so the Hummel has them too). Checked by splitting the mesh into its
connected parts and joining parts where a vertex of one lies within 1.5 cm of the other's surface: every part reaches the
ground through others, but for parts that pass through another (tow shackles, the travel-lock crossbar).

**StuG III Ausf. D (Sd.Kfz. 142)** (2026-12-17) — published 5.38 m long, 2.92 m wide
([wwiitanks.co.uk, StuG III C/D](https://www.wwiitanks.co.uk/FORM-Tank_Data.php?I=147);
[historyofwar.org, StuG III Ausf D](https://www.historyofwar.org/articles/weapons_StuG_III_Ausf_D.html) gives 5.40 × 2.93 m;
1.95 m high is cited, e.g. [panzerworld.com](https://panzerworld.com/sturmgeschutz-iii), but not for a named variant).
The STUG_III_d part metrics are drawn 1.283 times too large (6.90 × 3.73 m); at 1/1.283 their sprocket and idler land on
the v214 StuG III G running gear, which the D keeps (`ausfD` option of `buildStuG3G`). The superstructure was remade
(user, 2026-12-17: "remake the superstructure") from the user's StuG III render (3/4 view) and a StuG III 4-view
blueprint: a fighting compartment of 1.0 m half-width with a flat roof at 1.90 m; in front of it (x 0.85–1.63 m) the
driver's block on the left (upright front to 1.60 m, sloped top, outer side leaning in, the visor) and a lower block on
the right (front to 1.52 m); between them the open gun recess (y −0.50 to 0.22 m) with the gun housing (user, 2026-12-17: a rectangular box,
its front leaning forward, with the cylindrical recoil sleeve coming out of its front face; the recess behind it
filled with a sloped plate flush with the blocks) and the short 7.5 cm StuK 37 L/24 (axis 1.58 m, muzzle at x 2.16 m, inside the hull length); armoured boxes with sloped
fronts on both fenders (x −0.60 to 0.84 m, to 1.75 m); split crew hatches, the gunner's sight hood and the periscope cover
on the roof. No cupola, MG shield or smoke dischargers (the blueprint is a later long-gun StuG; only its casemate layout
was used). Mesh 5.60 × 2.92 × 1.97 m (height +1.0 %; the hull is 5.44 m, +1.1 %, the rear tow hooks add the rest, +4.1 %),
so no `size` check. The G's floating parts were attached in the shared code: the smoke-discharger rack sits on the
casemate side, the rear tow brackets and towing eye on the sloped lower plate (the same fix in the Pz III L). Every part
reaches the ground through others (checked as for the Nashorn).

**Sd.Kfz. 251/16 mittlerer Flammpanzerwagen** (2026-12-17) — the Sd.Kfz. 251 is published 5.80 m long, 2.10 m wide,
1.75 m high ([en.wikipedia, Sd.Kfz. 251](https://en.wikipedia.org/wiki/Sd.Kfz._251); no separate figures for the 251/16).
The user's sd_kfz 251 Flammpanzer render is drawn 1.167 times too large (hull 6.77 × 2.45 m); at 1/1.167, aligned on the
front wheels, its sprocket lands on the v214 251's. The 251/16 is the v214 251 (`flamm` option of `buildSdKfz251`) with
the render's parts: a flame projector on a pintle and swivel at each side of the rim, the right one at x −0.75 m and the
left one at −1.59 m (axis 1.92 m; body, tube and nozzle, grip and valve block), the V-shaped front MG shield, and a
tarpaulin over the troop compartment (crest 2.18 m) with side drapes and rolled front and rear flaps. The render shows
the projectors square to the side, reaching 2.12 m from the centreline; that is past the 1.8 m a vehicle may reach in its
hex (models test), so they are swung 45° forward on their swivels (1.73 m). Mesh 5.87 × 3.47 × 2.21 m (+1.2 % on the
published length); no `size` check, the projectors and tarpaulin being outside the published hull figures. The 251's
floating parts were attached in the shared code (the 251/1 has them too): the rear door handles and seam lie on the
sloped rear plate, the radiator armour slats stay within the narrowing flap.

**Sd.Kfz. 251/1 Wurfrahmen 40 ("Walking Stuka")** (2026-12-17) — the same 251 hull (5.80 × 2.10 × 1.75 m published,
[en.wikipedia, Sd.Kfz. 251](https://en.wikipedia.org/wiki/Sd.Kfz._251)). The user's SKDFZ_251 Halftrack Walking Stuka
render is drawn at the same 1.167 times as the Flammpanzer render; placed at 1/1.167 by its front wheels. The `stuka`
option of `buildSdKfz251` adds three Wurfrahmen 40 cages a side from the render's part metrics: 1.13 × 0.455 × 0.45 m
steel cages (end, middle and corner bars) centred 1.36 m out at x 0.30, −1.00 and −2.30 m and rising 1.29 → 1.56 m to the
rear, each holding one 28 cm rocket (motor tube aft, bulbous warhead forward) pitched 10° nose up on cradle straps; lower
arms from the hull side, diagonal braces up to a rail on the rim, and a cross bar over the front. Mesh 5.90 × 3.21 ×
2.22 m; no `size` check (the frames are outside the published width). Every part reaches the ground through others.

**Marder III Ausf. H (Sd.Kfz. 138)** (2026-12-17) — published 5.77 × 2.16 × 2.51 m
([historyofwar.org, Panzerjäger 38(t) Ausf. H](https://www.historyofwar.org/articles/weapons_panzerjager_38_sdkfz_138_ausf_H.html)).
CoH3's `marder_iii_ak` carries the 75 mm PaK 40, so this is the Ausf. H, not the Sd.Kfz. 139 with the 7.62 cm PaK 36(r)
that the old stand-in note named. The user's Marder III H render is 1:1 (road wheels 775 mm, the 38(t)'s) and was read
at 141.6 px/m from its side, front and top views. New `buildMarder3H`: the 38(t) hull kept whole (low front deck, the
driver's plate with the bow MG34 ball and two visors, rear engine), an open casemate on the old turret position (a
three-plate front leaning back under a roof that covers the gun, sides leaning in from 1.05 to 0.77 m half-width and
overhanging the tracks, 1.47 to 2.34 m), the 7.5 cm PaK 40/3 (axis 2.0 m, double-baffle muzzle brake at 2.92 m) on a
pedestal with ammunition racks on the side walls, a wire basket with a tarpaulin on the engine deck, the exhaust loop
on the rear plate. The 38(t) running gear (sprocket, four road wheels on two leaf-spring bogies, two return rollers,
idler) moved out of `buildMarder3M` into `pz38tRunningGear`, which both builders call (the Ausf. M mesh is unchanged,
vertex for vertex). Mesh 5.84 × 2.16 m (+1.2 %, +0 %) and 2.53 m to the canvas hoop (+0.9 %); no `size` check, the
aerial taking the mesh to 3.28 m. Every part reaches the ground through others.

## Blueprints, model by model (Afrikakorps rebuild, 2026-12-13)

**Sd.Kfz. 250 "alte" (250/1; 250/3, 250/7 and 250/9 on the same hull)** — published 250/1 Ausf. A figures 4.56 × 1.945 ×
1.66 m to the hull rim (Jentz and Doyle, Panzer Tracts 15-3; Wikipedia). Blueprint: getoutlines.com "Sd.Kfz. 250"
(CC BY 4.0; side, top, front and rear views of the faceted alte hull), scaled to 4.56 m (0.0044 m/px); the MG shield
measures 1.96 m to its top at that scale, so the 250/1's `size` height is 1.96 m and the 250/7's (no shield) 1.66 m.
Reference renders: 3d_blender_ref sdkfz_250_Mortar_HalfTrack (front wheels at 1.78 m, 0.80 m tyres, sprocket at 0.58 m:
they match the blueprint; its hull is lower than the drawing, so the blueprint wins). Measured: sprocket ahead, five
interleaved road wheels (R 0.31 m, centres 0.38 m up) with the rearmost turning the track, track top 0.80 m; front axle
at 1.74 m, track ±0.74 m; guards and front wings to ±0.9725 m at 0.93–0.97 m; the hull in three facets (lower hull ±0.58,
the flare over the tracks ±0.91 at 1.3 m, the upper plates leaning in to the rim at 1.65 m, ±0.66 m), the rear plate
leaning forward from 0.64 m to the rim with its door; the driver's visor plate falling to the bonnet (1.39 m → 1.22 m at
the nose), engine louvres and hatch, head lamps at ±0.6 m. Variants: 250/1 angled shield with the MG 34; 250/3 frame
aerial to 1.95 m and a pintle MG; 250/7 8 cm mortar firing over the rear (as the reference); 250/9 roofed, the open
hexagonal turret on the roof (pivot 1.65 m). Status: approved by the user (2026-12-13).

**Sd.Kfz. 7 (8 t Zugkraftwagen; the 7/1 on the same chassis)** — published 6.85 × 2.40 × 2.62 m, wheelbase 3.47 m,
wheel track 2.0 / 1.8 m, track 0.36 m wide (Jentz and Doyle, Panzer Tracts 22-4; de.wikipedia). No free scale drawing
exists (getoutlines has none; the-blueprints.com drawings are behind a login), so the orthographic side, top and front
views of the user's reference renders (3d_blender_ref SDKFZ_7) stand in for the blueprint, measured at the published
length (0.0085 m/px). The reference's tracks reach 2.52 m wide, so the widths are fitted to the published 2.40 m; its
canvas top peaks at 2.85 m, while the windscreen top meets the published 2.62 m, so the canvas is drawn flat at the
windscreen height with a slight sag between the bows (2.58–2.65 m). Measured: front axle at 2.87 m (tyres 0.95 m), raised
sprocket at 1.24 m, six interleaved road wheels (R 0.40 m) and the rear idler wheel at −2.41 m, track top 1.0 m;
arched front wings to ±1.20 m, bonnet from 1.88 m at the scuttle to 1.79 m at the radiator, windscreen at 1.43 m;
three crew benches, the rear ammunition locker (−1.39 m back to the tail, 1.81 m high) with the rack on its rear.
Windscreen leaning back 10° with dark glass; the canvas sags between five bows, with side valances and a rear curtain
down to the locker; a low rack on the locker; curved lips over the track ends; front wings joined to the bonnet with
inner arch walls, running boards and a step up to the body; dished road wheels, the inner row lighter. 7/1 (the user's
reference render, 2026-12-13): open cab with the windscreen and the driver's bench as the bulkhead, the gun platform at
1.25 m with mesh sides up (posts every 0.4 m, three rails). Flakvierling 38: 1.81 m over the shields, 1.3 m barrels
(Wikipedia, "2 cm Flak 30, Flak 38 and Flakvierling 38"); proportions from the user's blueprint and renders scaled to
that width: base cross with four feet, turntable, trunnion drum, four guns in stacked pairs 0.48 m apart elevated 20°
through the gap between the two 4 cm shield wings (upper halves folded back), the ammunition box ahead, the seat, sight
column and linkage behind (pivot unchanged). Shading: the dark diagonals on flat panels are cast shadows of the
windscreen, cab and thin rails (normals are flat per face); the 7/1's cab plate that caused most of them is gone.
Status: approved by the user (2026-12-13).

**Sd.Kfz. 9/1 (18 t Zugkraftwagen with the 6 t Bilstein crane)** — the squad is the recovery half-track, so the 9/1 is
drawn. Published for the Sd.Kfz. 9: 8.32 × 2.60 × 2.85 m, wheelbase 4.06 m, wheel track 2.1 / 2.0 m, tracks 0.44 m
wide (Wikipedia; de.wikipedia). Blueprint: the user's drawings of the 9/1 (Trumpeter 09576 painting guide with side,
top, front and rear views; a published 9/1 and 9 side drawing), scaled to 8.32 m over the couplings and 2.60 m over the
body (0.0148 m/px); our side and top renders overlaid on the guide match it. Measured: front axle at 3.38 m (tyres
1.12 m), sprocket at 1.67 m, eight interleaved road wheels (R 0.44 m) from 0.68 m back to −2.95 m; deep front wings
(radius 0.8 m round the wheel, to ±1.30 m, rounded in plan at the front) running back level into the grooved step boxes
between wing and track, inner arch walls under the bonnet edge so no gap shows, headlamps (0.34 m) on stalks on the
wings; the bonnet a wedge in plan, ±0.50 m at the radiator (3.76 m) to the full ±1.26 m at the scuttle (1.86 m), the
crown rounded, its top rising gently from 1.97 to 2.08 m and the cowl climbing on to the windscreen base at 2.17 m (the
user's review, 2026-12-13: no step down behind the bonnet); framed louvre panel and the side seam; radiator shroud with
a rounded top and filler cap; bumper with frame horns and tow shackles ahead of the radiator; windscreen to 2.69 m; open cab with low sides, the bench and the box behind it (to 2.07 m); flat deck at 1.42 m on side beams over
the tracks, stowage boxes on the tail (to 1.80 m), curved guards over the last wheels, rear coupling to −4.16 m. Crane:
turntable 1.78 m across centred at −0.95 m, pillar to 2.84 m with the winch drum and gears, main boom tube from the
pillar foot (1.72 m) to the tip sheave at −5.6 m, 3.4 m high, the upper tie back to the head sheave, the boom prop,
rope and hook. The boom tip is drawn 0.12 m shorter than the guide's −5.72 m so the model fits the game's ±5 m limit;
the origin is moved 0.75 m back (models.json `x0`) to centre it. The guide shows the outriggers deployed (pads 2.3 m
out); they are drawn stowed, legs upright just outside the deck edges with the pads raised, as on the move (2.92 m
over the legs, within the ±1.8 m limit). No `size` check: the overall length with the boom is not published; the hull is 8.32 × 2.60 m by construction.
Status: approved by the user (2026-12-13).

**Sd.Kfz. 254 (Saurer RK-7 wheel-and-track tractor)** — published 4.56 × 2.02 m (2.20 m over the wheels) × 1.88 m on
the tracks, 2.20 m on the wheels (Chamberlain and Doyle, via Wikipedia; de.wikipedia). Blueprint: the user's 1:35
Saurer RK-7 drawing (both sides, front, rear and top views) scaled to the 4.56 m length (0.00485 m/px), checked against
the user's renders. Drawn in wheel mode, as the front, rear and upper side views (the user's review, 2026-12-13): the
tyres (0.88 m) on the ground at −1.04 and 1.34 m, ±0.96 m, on swing arms to the bogie beam; the body and tracks 0.14 m
higher than in track mode (the lower side view), which puts the frame aerial's top at the published 2.20 m. The two
side views place the running gear 0.11 m apart along the hull; the lower one is followed. The top view is not used (its
roof hatch sits 0.7 m further forward than in both side views). Running gear, remade after the user's colour profile
(2026-12-13): a thin steel link track (links 0.09 m, 3.5 cm deep, a grouser on each) ±0.63 m, 0.22 m wide, with a gap to
the tyres; the toothed drive sprocket at 1.82 m and the deep-dished rear idler at −1.96 m (the track 0.54 m behind the
hull), six small road wheels and two return rollers, all painted dished discs with bolt circles, in front of the painted
track-frame plate that fills the loop; outside the track the painted bogie beam with its two brackets and horizontal
springs, the swing arms and angled coil springs; tyres with a fine tread on painted dished wheels with a rim ring, a domed
cap and the hub nut; stub axles and the two axles with their differentials under the belly. Body: vertical lower sides ±0.81 m over the tracks, upper sides
leaning in from the shoulder (1.55 m, falling to 1.27 m at the nose) to the roof (±0.62 m, 1.80 m in track mode); the
driver's visor plate and the long glacis to the nose (±0.53 m); the rear plate sloping back with narrowed lower corners;
the belly tapering inward below the tracks' tops and raised for ground clearance. Details: the raised commander's hatch
with two flaps, hinges and handles; the rear roof hatch; driver's and side visors; frame aerial on four posts leaning
out, its front end dropping gently; left side the silencer on straps with its pipes and turned-down tailpipe, tools on
the glacis; right side the crew door with seams, hinges and handle; the double rear door with hinges, latch bars and
pistol port; tow pintle; headlamps on stalk brackets with blackout hoods, the Notek, tow jaw and front shackles.
Shading: faces are flat; the square blotches in close renders are the renderer's surface noise and ambient occlusion,
which vanish at sprite size. Status: approved by the user (2026-12-14).

**BMW R75 with the BW 286/1 sidecar** — published 2.40 × 1.73 × 1.00 m, wheelbase 1.444 m, sidecar wheel track
1.18 m, 4.50-16 tyres on all three wheels, 250 mm drum brakes (de.wikipedia "BMW R 75 Gespann"). Blueprint: the user's
1:10 drawing "BMW R75 with sidecar and MG34" (side, top, front and rear views). At its own scale bar it is about 9 % under
the published size except the labelled 1385 mm wheelbase, so it is scaled ×1.095 (0.00321 m/px) to the published width
and height and the 4.50-16 tyre; the wheelbase then comes out 1.52 m, 5 % over BMW's 1.444 m (the drawing is followed so
every part keeps its place). The top view settles the layout: the sidecar wheel sits outboard of the body under its own
mudguard, 1.17 m from the bike's centreline (published 1.18 m), 0.18 m ahead of the bike's rear wheel; the circle on the
tail is the spare wheel lying flat. The front view is not used (its vertical scale does not match the other views); the
drawing's side view puts the MG about 0.3 m further back than its top view, and the gun is placed for the gunner instead.
Rework after the user's review and crew references (2026-12-14): the driver and the sidecar gunner ride it (models.json
`riders`, baked into the hull: the boat hides the gunner's legs, his chest and head show above the rim; the driver
upright, leaning a little, boots on the foot rests behind the cylinders, hands on the grips); the MG 34 raised on the
Krad-Lafette (base plate, post, swivel head, cradle) on the nose deck, its butt clear of the gunner's chest, pistol grip
and feed cover under his hands, the drum on the left apart from the perforated jacket; a bullet nose tapering in width and
height with one continuous deck-edge bead; the two spare wheels flat on a full tail deck under the hub bolt and wing nut;
chassis rails, nose hoop, cross tubes, the swing arm and leaf spring of the sidecar wheel and three struts to the bike;
ammunition cans flush with the nose on hangers, a box with hinges and latch upright on the outer wall; Pagusa saddles, the
pillion low on the carrier over the mudguard; a full teardrop tank with knee pads and a flush tool-box lid; short bars
swept back symmetrically; bold finned cylinders and heads, header pipes curving down from each head into the left
silencer; low chunky tread and 16 thicker spokes (clean at sprite size); the boat, tank and saddles smooth-shaded. Mesh
without the riders 2.38 × 1.71 × 1.00 m (−0.7 %, −1.0 %, +0.3 %). Status: approved by the user (2026-12-14).

**Carro Armato M13/40** (Phase 3, doctrine; the command squad uses the same tank) — published 4.915 × 2.28 × 2.37 m,
14 t, 41 cm ground clearance, 47/32 gun, Breda 38 coaxial and twin in the hull ball mount (en.wikipedia "M13/40 tank";
the M14/41 page gives the same size). Blueprints: the user's 4-view line drawing (side, top, front, rear), scaled to the
published length (226 px/m; its width then measures 2.28 m and the periscope tops 2.37 m, so the height is over the
periscopes, the turret roof at 2.17 m), and the vector-templates 1:50 drawing as a check. Running gear: drive sprocket
ahead (16 teeth), idler with six spoke openings behind, eight twin road wheels a side (0.30 m, rubber tyres) on four
rockers in two bogies under leaf springs, three return rollers; a 0.28 m link track at 0.13 m pitch. Hull ±0.80 m
between the tracks with a 0.415 m belly; track guards ±1.14 m, level ahead and falling with the track to the tail; the
superstructure with its front plate sloped back (driver's visor on the left, the twin Breda ball mount on the right), side
doors with hinges and handle, stirrup steps; the front deck with two hatches, tow hooks and the tow cable looped across
the nose; head lamps on stalks; the engine deck at 1.31 m with two hatches either side of the raised centre housing
(pick and shovel on it), the radiator grilles and filler cap; silencer cylinders and a box on each rear guard; two spare
road wheels on the tail and the tow pintle. Turret on a raised ring (centre x 0.2): sides and rear leaning in, the round
mantlet with the 47/32 (muzzle 2.08 m ahead of centre), coaxial MG and sight, two periscopes and the roof hatches. Left
off: the whip aerial (not in the published height), rivets, the turret AA mount (not on the drawing). Mesh 4.88 × 2.30 ×
2.37 m (−0.6 %, +0.9 %, 0 %). Status: approved by the user (2026-12-14).

**Carro Armato P26/40** (Phase 3, doctrine) — published 5.80 × 2.80 × 2.50 m, 26 t, Ansaldo 75/34, one or two Breda 38
(coaxial and an optional anti-aircraft gun; no hull MG) (en.wikipedia "P26/40 tank"). The War'tist side view's scale bar
(123.5 px/m) gives 5.77 m over the gun and 5.47 m over the tracks, so the published length is over the gun. Blueprint: the
user's 4-view line drawing scaled to that length (76.2 px/m); its width then measures 2.72 m against the published 2.80 m,
so the tracks and guards are set 4 cm further out on each side and everything else follows the drawing; the turret roof is
at 2.32 m and the hatch loop at 2.47 m. Checked on the War'tist side view (a pre-production tank: its turret differs
slightly) and on the user's model render. Running gear: drive sprocket ahead (18 teeth), idler with five spoke openings
behind, eight twin road wheels a side (0.34 m) on four rockers in two bogies under leaf springs, three return rollers hidden
behind the skirts; a 0.40 m link track. Hull ±0.90 m between the tracks, belly 0.38 m; the guard plates over the tracks
(±1.39 m) with the long side skirts hanging over the return run, their panel joints and two stowage rails; the
superstructure (±1.0 m, sides leaning in) with the front plate sloped back, the driver's visor and the radio operator's
plate, four spare-track frames with cross bars on each side, running back into the engine deck that falls to the tail,
with the radiator grille and the rear grille; silencers on the rear guards; tow hooks, the transmission hatch and the head
lamps ahead; the spare road wheel on the tail plate and the tow pintle. Turret on its ring (centre x 0.3): faceted, sides
and rear leaning in, the rounded mantlet with its two lobes, the 75/34 (muzzle 3.02 m ahead of centre), coaxial MG, pistol
ports, two periscope hoods and the roof hatch with its loop. Left off: the aerial and the anti-aircraft MG (not in the
published height), rivets. Mesh 5.84 × 2.81 × 2.47 m (+0.7 %, +0.5 %, −1.0 %). Status: approved by the user (2026-12-14).

**Semovente da 75/18** (Phase 3, doctrine) — published 4.915 × 2.28 × 1.85 m, 13.1 t, crew of three, the 75 mm obice
da 75/18 mod. 34 (18 calibres), an 8 mm Breda 38 (en.wikipedia "Semovente da 75/18"); built on the M13/40, M14/41 and
M15/42 chassis: the M.41 is drawn. The chassis is the M13/40 model's (one shared function: running gear, hull, guards,
front and engine decks, silencers); the published 4.915 m is over the tracks, as on the M13/40. Casemate: the user's 4-view
blueprint scaled to the chassis' tracks (66.5 px/m; its width comes out 2.26 m, its height 1.80 m), checked on the user's
side profile, the Hum2D views (scale bar: 5.0 m over the tracks) and the model renders: out over the tracks to ±0.96 m from
the front deck (x 1.18 m) to the engine deck (−0.52 m), the front plate leaning back, the upper side edges cut in to the
roof (1.80 m front, 1.74 m rear); the 75/18 in its round ball mount 0.09 m right of centre (axis 1.53 m), the muzzle at
2.04 m; the driver's visor on the left, a periscope at the front right, the roof doors and hinges, head lamps on the front
corners, a jerrycan on each side, the spare road wheel on the tail. Left off: the aerial and the roof machine gun (not in
the published height), rivets. Mesh 4.88 × 2.30 × 1.86 m (−0.6 %, +0.9 %, +0.5 %). The user's review: the track's top run showed through the
guards (on the M13/40 too): the shared guards now fall less to the tail (4.5 cm/m), their underside clearing the track's
grousers by 1.4 cm or more. Status: approved by the user (2026-12-14).

**Carro Armato L6/40 and L6/40 Lf** (Phase 3, doctrine) — published 3.78 × 1.92 × 2.03 m, 6.8 t, crew of two, 20 mm
Breda 35 and coaxial 8 mm Breda 38; the Lf "main gun was replaced by a flamethrower with 200 litres of fuel" (en.wikipedia
"L6/40 tank"). Rebuilt (2026-12-14, the user's request) on the user's reference render (3d_blender_ref L6_40, read here,
nothing copied): its orthographic views at 205.8 px/m (3.99 m over the gun, 3.80 m over the tracks, 1.90 m wide, the turret
roof at 2.00 m, the periscope at 2.14 m) and its part metrics; the published length is over the tracks, the published
height to the turret roof. The user's two 4-view blueprints agree on the layout. Running gear (part metrics): sprocket
ahead (centre 1.54 m, 0.62 m up, 13 teeth through the track), the large idler down at the tail on the ground run, four twin
road wheels a side (0.41 m) on two bogies, each bogie on an arched arm from a hub on the hull side, the idler on its crank,
three return rollers; a 0.26 m plate track, its centre at ±0.756 m. Hull: ±0.585 m between the tracks, belly 0.30 m; the
glacis from the compartment (1.00 m) to the nose (0.84 m) with its hatch, tow hooks and eye; the fighting compartment out
over the tracks (±0.80 m, roof 1.50 m) with its front corners cut back, the lamps on them, the driver's visor and the right
side door; the engine deck at 1.36 m with two louvred hatches; the radiator grille an arch over the tail (six facets
across), falling to the sides and to the rear plate, its slats following it; the round fan cover under it, bevelled to a
low cone; the guards ±0.918 m, flat to behind the compartment, then down over the idler, ending at the rear plate so the
track's curve shows past them; on them the hand rails, the stowage boxes, the silencer (right) behind its box, the spare
road wheel (left), the pick and shovel and the extinguisher; the aerial folded along the right. Turret: octagonal, ring
centre 0.18 m to the left, sides leaning in, the round mantlet, the Breda 35 (or, on the Lf, a short flame projector: no
drawing of it or of the fuel tank, so the tank is not drawn), the coaxial MG, roof hatch, periscope, rear hatch, vision
slits and pistol ports. Left off: rivets, chains, cables. Mesh 4.01 × 1.89 × 2.14 m: over the tracks 3.82 m (+0.9 %),
width −1.4 %, turret roof 2.00 m (−1.5 %); the Lf 3.82 m long. Status: approved by the user (2026-12-14).

**Sturmtiger** (Phase 3, doctrine) — published 6.28 × 3.57 × 2.85 m, 65 t, crew of five, the 38 cm RW 61 rocket mortar,
a 7.92 mm MG 34 in the hull ball mount (en.wikipedia "Sturmtiger"); the Tiger I chassis with a casemate. The user's first
4-view blueprint scaled to the published length (58.4 px/m: width 3.56 m, cupola 2.86 m), checked on the second drawing and
the rear and front model renders. Running gear: the Tiger's interleaved road wheels (0.84 m, eight stations a side, three
or two wheels each), the sprocket high ahead (18 teeth), the idler at the tail; the 0.72 m combat track, its centre at
±1.35 m, its top run falling from the sprocket onto the road wheels and resting on them (no return rollers). Hull ±0.95 m
between the tracks, the nose box ahead of a low ledge (1.40 m at the nose up to 1.52 m); the sponsons out to ±1.6 m, their
underside falling from 1.31 m at the front to 1.15 m at the tail as on both drawings, the deck level at 1.80 m (both
drawings draw it level); the side guards with their panel joints, the front mudguards sloping down over the sprocket, the
rear mudguards hanging down behind, ending at the tail plate. Casemate: from the ledge (front plate foot at x 2.52 m) to the
roof at 2.72 m, the front plate sloped back about 44°, the sides leaning in from ±1.62 m to ±1.35 m; the RW 61 0.34 m right
of centre (axis 2.12 m), its ball sunk in an armoured collar on the plate, the sleeve, the barrel to 2.95 m (10 cm longer than
the first drawing, as in the renders) and the muzzle ring with its 24 gas vents; the hull MG ball low on the right, the
driver's visor and its guard, a vision port; the low flat cupola (2.84 m), the loading hatches, the vent, the round notched
hatch and the periscope on the roof, the round hatch in the rear wall; the loading crane at the right rear corner on its
brackets (post to 3.66 m, jib, brace, hook, winch and crank). Engine deck: four louvred grilles, the engine plate and cap,
the Feifel ducts in a V from the air cleaners to the intake; on the tail the two silencers on their shelf with bolted lids
and the four Feifel air cleaners. Left off: the aerial, spare track links, tools, Zimmerit, rivets. Mesh 6.31 × 3.58 ×
3.66 m with the crane (+0.5 %, +0.3 %; cupola 2.84 m, −0.4 %); `size` is the whole vehicle, crane included (3.68 m).
The user's review (2026-12-14): sponson underside sloped, rear fins removed, nose and ledge lowered, tracks widened and
wheels enlarged, the top run resting on the wheels, the mortar lowered with its collar and vents, the MG ball, head lamp and
visor moved, the cupola flattened, the Feifel ducts and air cleaners added. Status: approved by the user (2026-12-14).

**Flakpanzer IV (2 cm Flakvierling 38) Wirbelwind** — published 5.92 × 2.90 × 2.76 m (historyofwar.org "Flakpanzer IV
Wirbelwind"; en.wikipedia "Wirbelwind" gives 5.89 × 2.88 × 2.76 m), the Panzer IV chassis with an open nine-sided turret
and the quadruple 2 cm Flak 38. Replaces the v214 `wirbelwind` port. The user's reference render (3d_blender_ref
flakpanzer-iv-wirbelwind, read here, nothing copied) measured at the published length (19.75 units/m); it is then 2.85 m
wide and 2.87 m high, so the mesh is scaled by axis to the published width and height (×1.012, ×0.963). Running gear:
eight 0.48 m road wheels a side in four leaf-spring bogie pairs (stations 0.51 m apart), four return rollers, the 0.83 m
sprocket ahead and the 0.65 m idler behind; the 0.38 m track centred at ±1.20 m, its top run falling from the sprocket to
the idler, wrapping the sprocket's pitch circle (0.72 m) so the top run stays under the guards. Hull ±0.93 m between the
tracks from the belly (0.50 m) to the bow (1.31 m): the lower nose plate, the nose and the glacis with spare track links on
a rack, the two brake hatches and the ventilator on the bow, the tow lugs; the rear plates with the silencer and its
outlet, the auxiliary silencer and the tow coupling. The superstructure over the tracks (±1.15 m, 1.21–1.71 m), its front
plate leaning back 10° and angled in at the corners (±0.93 m at x 1.8 m), with the driver's visor block and the
Kugelblende ball MG; the guards at 1.21 m with rolled edges and sloped mudguards; the stowage bins along the engine bay
with lids sloping out (the render's dark band is their face); the two spare road wheels and a box on the left, the jack,
crowbar and shovel on the right; the head and convoy lamps, the crew hatches and roof vent, the engine deck hatches with
louvres, the aerial. Running gear shaped after the user's drawing: trapezoid bogie housings with arched leaf springs and
bump stops, tapered roller brackets, the spoked double idler. Turret: a nine-sided ring (front point at x 1.05 m, ±1.25 m
wide, rear face ±0.51 m at x −1.59 m) at the 2.27 m waist, the walls leaning in to the floor (1.80 m) and to the rim
(2.84 m), a slot in each front facet at ±0.35 m for the guns; inside, the pedestal, cradle drum and cheeks, the four guns
in two stacked pairs (axes 2.06 and 2.36 m, muzzles at x 1.79 m) with receivers, side magazines and flash hiders, the
gunner's seat and sight with its reflex-sight frame, the loaders' seats and the ammunition racks. Left off: Zimmerit,
rivets, the jerrycan racks. Mesh 5.92 × 2.90 × 2.78 m (0, −0.1 %, +0.7 %). The user's review (2026-12-14, with a
Wirbelwind drawing and a model photo): the guards raised over the track, the hull detailed with sloped and tapered parts
in place of plain blocks. Status: approved by the user (2026-12-14).

**75 mm Howitzer Motor Carriage M8 (Scott), late production** — published 4.98 × 2.32 × 2.72 m with the sand shields, over
the AA MG (en.wikipedia "Howitzer Motor Carriage M8"; afvdatabase.com gives the same, with a 1.87 m tread and a 1.38 m turret
ring), on the M5 light tank chassis. Replaces the v214 `m8hmc` port. The user's reference render (3d_blender_ref
AEF_M8_A1_HMC_ Scott, read here, nothing copied) has no sand shields: measured at the 4.46 m shield-less length (12.5
units/m), its tread is 1.74 m, so the mesh is scaled ×1.056 in width to the published tread. The late-production parts
come from the user's 1:35 drawing: the front and side sand shields, the .50 cal M2 on its ring mount at the turret rear,
the rear box, the bogie wheel spacing and the upright grousers on the turret sides; the turret plan, the mantlet and the
rear hull from its top, front and rear views. Running gear: two VVSS bogies
a side (0.49 m wheels 0.67 m apart; tapered brackets, volute springs, arms), three return rollers on brackets, the 0.66 m
sprocket ahead and the spoked 0.73 m trailing idler on its arm behind; the 0.30 m track at ±0.87 m. Hull: the lower hull
±0.71 m with the rounded final-drive nose, tow eyes and pintle; the upper hull over the tracks (±1.07 m from 1.09 m), its
nose deck rising to the steep glacis with the driver's and assistant's hatches, the cheeks angled in at the front to x 0.85 m; the
periscopes with guards, the head lamps with brush guards; the engine housing raised behind the turret (a ramp from
x −0.28 m, the deck at 1.79 m from −0.5 to −1.54 m, the rear plate sloping to 1.49 m at −1.94 m, then upright) with its
ventilator caps, grille strip, fuel fillers and hand rails; the rear box (±0.56 m, 1.25–1.80 m, out to −2.45 m) over the
slope with two grilles on its back; grilles on the lower rear plate. The sand shields one cover a side: from the nose over
the sprocket (to x 2.50 m), along the side at 0.94–1.23 m, and down over the idler to 0.68 m at x −2.04 m, the top plates
curving over the sprocket and closing over the idler. Turret: open, a horseshoe in plan (±0.88 m at the foot, ±0.74 m at
the 2.31 m rim, the rear face ±0.65 m at x −0.82 m), the sides rounding forward to a nose at the howitzer's axis (1.97 m);
behind x −0.26 m the bustle's foot steps up to 1.88 m, clear of the raised engine housing. The howitzer: a curved shield
±0.46 m wide across the turret's front on the trunnion axis, the flared sleeve, the barrel (muzzle x 1.84 m); inside, the
cradle and breech, recoil cylinders, two seats, the ready rack on the bustle's floor; the M2 on its ring mount over the
bustle, the pintle on the ring's rear (barrel aft, top 2.68 m). Left off: rivets on the turret, the radio, crew stowage.
Mesh 4.98 × 2.35 × 2.71 m (0, +1.2 %, −0.5 %). The user's review (2026-12-14, the drawing marked up): the turret's rear
raised clear of a raised rear hull, the mantlet and barrel redrawn, the side covers one piece, the rear as drawn.
Status: approved by the user (2026-12-14).

## Decisions (user, 2026-12-12)

1. **Versions:** Humber Mk III, Dingo Mk II, CMP 15cwt with the Cab 13 (the cab CoH3 shows; CoH3 only decides the
   version, its art is not used).
2. **17-pounder team:** the Pheasant gun towed by the CMP 15cwt truck, deployed as a gun.
3. **Sources:** the user has model-kit plans; they go in `../bf-scratch/<vehicle>/` (outside the repository), and each
   is listed here for review before a model is built from it.
