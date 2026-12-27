# Structure references — batches 3 to 6, for the user's review (2026-12-27)

The 20 structures still drawn as discs (`docs/structure-model-plan.md` §3, batches 3–6) get models built in code from
published data, as the vehicles did (`docs/vehicle-references.md`). **The user reviews every drawing and photo below
before it is used**: nothing here is used until its row is ticked.

Rules: reference files stay outside the repository (for example `../bf-scratch/<structure>/`), and each model's `source`
in `data/art/models.json` names them. No CoH3 meshes, textures or screenshots, no downloaded 3D models, generated
textures only. The CoH3 unit decides only **which real thing** to draw: its name, weapon and role.

Sizes below are starting values to be **confirmed from the reviewed source**. Feet and inches are converted at 0.3048 m
to the foot. "?" means not known yet.

## What fits one hex

A structure holds one hex: unit data `footprint_hex` is 1, and large emplacements (SPEC §6) are not built. Models are
drawn at the human scale (× 1.5), so a structure's real parts must stay within about **2.7 m of its centre (5.4 m
across)** to stay inside the hex (4.04 m circumradius on the map). Barrels and trails may reach out, as the Obice's do.
Each candidate below says whether it fits.

## Decisions (2026-12-27)

The user: "commit the structure references and start making 3-6". Taken as the go-ahead for the recommendations
below (questions 1–5); any of them can still be changed.

1. The German bunker family: **A1, the Tobruk types**.
2. The Pantherturm: **(b)**, the Italian emplacement with the `panther_a` turret, the smaller piece of work; (a), the
   Pantherturm I with the Ostwallturm, can follow if wanted.
3. The Tourelle: the **75 R modèle 1905**.
4. The 25-pounder and BL 5.5-inch: built **from the published data** and the photos listed, the "?" sizes measured on
   the photos.
5. The small works: built **from the data**, the photos for the look only.

## Batch 3: German field bunker family (8)

### Candidates: one body for all eight

| Candidate | Published size | Fits one hex | Drawing | Reviewed |
| --- | --- | --- | --- | --- |
| **A1. Tobruk (Ringstand) family**: German concrete weapon pits built verstärkt feldmäßig (Vf): the 58c MG Ringstand, mortar Ringstands (TM-E 30-451 names the 61a; the 69 takes the 8 cm GrW 34) and the Panzerstellung (a tank turret on a Tobruk) | 58c: 3.71 × 2.34 m in plan, 2.49 m deep, neck opening 0.81 m, walls and roof 0.38 m; only the neck and the roof slab show above ground (Fig. 2). 5 cm mortar Tobruk: opening 1.98 m, 2.54 m deep, a concrete mortar base 0.56 m wide in the middle (Fig. 3). Panzerstellung: turret well 2.90 m across, magazine 6.10 m long (Fig. 4). 69: no size found | yes: the 58c reaches 2.2 m from its centre | TM-E 30-451 (1945), chapter V, Figs. 2–4: plan and section with dimensions (US War Department, public domain) | ✓ 2026-12-27 (go-ahead) |
| A2. Permanent Regelbau: Type 621 shelter, 629 anti-tank gun shelter, 630 anti-tank pillbox, L 409 shelter with a flak pit on its roof | 621: 14.71 × 9.68 × 5.08 m; 629: 11.02 × 11.20 × 5.11 m; 630: 12.98 × 10.67 × 5.18 m; L 409: 10.97 × 10.87 × 6.78 m; walls and roofs 1.98 m | no: two or three hexes, so only once large emplacements exist | TM-E 30-451 Figs. 5, 12, 13, 14 | ☐ |
| A3. Vf group shelter (Vf 2a, "Gruppenunterstand": one squad of ten, about 1 m of reinforced concrete) | no plan found; the related Vf 52a is about 8.5 × 7.4 m | probably not | photos of survivors only (TracesOfWar); it needs a plan, perhaps from the user | ☐ |
| A4. Timber-and-earth field bunker (the plan's first idea: logs, earth and sandbags, roof about 1.2 m above the ground) | no German drawing found | yes (sized to fit) | German field manuals (the 1943 Merkblatt für den Stellungsbau, Hanstholm bunker museum) or US FM 5-15 (1944) as a stand-in: not checked | ☐ |

**Recommended: A1.** It is the only candidate with dimensioned drawings that fits one hex, and it is the real German
pattern. TM-E 30-451 says "The most common type of Tobruk is designated 58c", and the shelters and pillboxes in Figs. 5,
12 and 13 each carry one. Each structure gets the Tobruk that suits its weapon:

| Structure (version to draw) | Squads | Template | Data to confirm | Drawings and photos | Reviewed |
| --- | --- | --- | --- | --- | --- |
| MG 42 bunker and German base defence: **Vf 58c Ringstand**, the MG 42 on its ring rail, the gunner's head and shoulders out | `hmg_mg42_bunker_ger`, `base_defense_ger` (weapon `mg42_bunker_ger`, "limited arc of fire") | structure mesh (plan §4, `emplacements.js`) + the MG 42 model and crew | 3.71 × 2.34 m, 2.49 m deep, neck 0.81 m, walls 0.38 m | TM-E 30-451 Fig. 2; surviving 58c (TracesOfWar) | ✓ 2026-12-27 (go-ahead) |
| Mortar bunker and Siege Camp: **Vf 69 mortar Ringstand** for the 8 cm GrW 34, shaped like the 5 cm Tobruk in Fig. 3 | `mortar_bunker_ger`, `mortar_bunker_autobuild_ger` (`81mm_mortar_bunker_ger`) | structure mesh + the GrW 34 model and crew | Fig. 3 (5 cm): opening 1.98 m, 2.54 m deep, mortar base 0.56 × 1.17 m. Vf 69 size ? | Fig. 3; the remains of a Vf 69 (TracesOfWar, WN 117) | ✓ 2026-12-27 (go-ahead) |
| Anti-tank bunker: the **PaK 40 behind a low concrete parapet** with a limited embrasure (Type 630's anti-tank embrasure, ±32°30′, brought down to field size), a 58c beside it | `anti_tank_bunker_ger` (`75mm_at_gun_bunker_ger`, "Limited firing arc") | structure mesh + the PaK 40 model and crew | arc 65° (Fig. 5); parapet height ? | Fig. 5 (the embrasure only); Fig. 13 (the gun's open emplacement at the top of a 1:6 ramp) | ✓ 2026-12-27 (go-ahead) |
| Bunker (no weapon, holds a squad): a **58c as an observation post** over its covered magazine and entrance | `bunker_ger` | structure mesh | as the 58c. A real 58c holds two men; a squad's shelter (A2, A3) does not fit one hex | Fig. 2 | ✓ 2026-12-27 (go-ahead) |
| Command bunker: the 58c with a **periscope** and a frame aerial | `bunker_command_ger` | structure mesh | the periscope as on Type 629 | Fig. 13 | ✓ 2026-12-27 (go-ahead) |
| Luftwaffe relay point: the 58c with a **telescopic crank mast** (Kurbelmast Km 9: 9 m; the Km 8: 8 m) on guy ropes | `luftwaffe_relay_point_ger` (no CoH3 text in our data) | structure mesh; the guy ropes as on the resource point mast (`masts.js`) | mast 9 m (forum source); tube sizes ? | a Km 9 in a forum post and on Flickr (not checked); the L 400 series (TM-E 30-451) put Luftwaffe signal gear on a shelter's roof | ✓ 2026-12-27 (go-ahead) |

## Batch 4: QF 25-pounder and BL 5.5-inch, and their pits (5)

No v214 model exists: these are two new team weapon models, each an emplacement's gun only (`squads` [], no `packed`,
like `obice210`), set up in a pit with four crew (the crew rule for howitzers).

| Gun (version to draw) | Squads | Template | Data to confirm | Drawings and photos | Reviewed |
| --- | --- | --- | --- | --- | --- |
| **Ordnance QF 25-pounder Mk II on Carriage Mk I**, on its round No. 1 firing platform, a steel disc slung under the trail that lets the gun turn all the way round | `howitzer_25pdr_uk`, `howitzer_25pdr_africa_uk`, `howitzer_base_25pdr_africa_uk` | team weapon in a round pit (the S7 gun pit) | 4.60 m from muzzle to towing eye; 2.13 m across the hubs; trunnion 1.16 m high; barrel 2.47 m (28 calibres, Wikipedia) or 2.48 m (97.45 in, 26.7 calibres, britishartillery); −5° to +45°; 4° each side on the carriage, 360° on the platform; 1,633 kg. IWM: 4.70 × 2.00 × 1.855 m (measured on another gun in its collection). Wheel, track, shield and platform diameter ? | no free scale drawing found (a book or kit plan from the user?); the IWM (ORD 135.1) and AWM (REL/19319) guns; britishartillery.co.uk studio photos | ✓ 2026-12-27 (go-ahead; "?" sizes by eye, no photo measured) |
| **BL 5.5-inch Medium Gun Mk 3 on Carriage Mk 1/2**: split trail, fired with its wheels on the ground, no limber | `howitzer_bl_5_5_uk`, `howitzer_bl_5_5_africa_uk` | team weapon in a pit; its trails leave the ring, as the Obice's do (it reaches 3.75 m from its middle) | 7.49 m (24 ft 7 in, Wikipedia) or 7.53 m (24.7 ft, britishartillery) from muzzle to towing eye; 2.54 m across the hubs; 2.59 m high (no qualifier); trunnion 1.34 m high; barrel 4.19 m, L/30 (Wikipedia) or 4.36 m (171.6 in, britishartillery); 30° each side; −5° to +45°; 6,190 kg in action (Hogg) or 5,751 kg (1943 US manual). Wheels, track, trail length and spread ? | no free scale drawing found; the AWM gun (C239220); Wikipedia photos (side at Puckapunyal, rear at Hämeenlinna) | ✓ 2026-12-27 (go-ahead; "?" sizes by eye, no photo measured) |

## Batch 5: Pantherturm and Tourelle (2)

| Structure (version to draw) | Squads | Template | Data to confirm | Drawings and photos | Reviewed |
| --- | --- | --- | --- | --- | --- |
| **Pantherturm**, a Panther turret on a buried base. Pick one: (a) the Pantherturm I, a steel box (Stahluntersatz) carrying the Ostwallturm (no commander's cupola, a flat periscope hatch instead, thicker roof); (b) an Italian emplacement (Hitler Line): a Panther turret on a concrete room | `pantherturm_emplacement_ger` (`75mm_pantherturm_ger`, `set_facing_emplacement`) | turret on a base (plan §4, the vehicle turret path); (b) reuses the `panther_a` turret, cupola and all | box 3.33 × 2.83 m (historyofwar) or 3.05 m square (thearmorylife); upper part 0.96 m (or 0.91 m) high, lower 1.83 m; dug in to the box's top lip, so only the turret shows. Hitler Line: rooms dug 3.66 m deep, the gun about 0.3 m above the ground. 143 Pantherturm I and 125 Pantherturm III (concrete base) were in use on 25 March 1945 | Osprey, "German Defences in Italy in World War II" (has drawings: from the user?); TM-E 30-451 Fig. 4 (a turret on its concrete well); wartime photos from Italy (not found yet) | ✓ 2026-12-27 (go-ahead: option b) |
| **Tourelle**: the French fortress **Tourelle de 75 mm R modèle 1905**, a retractable turret with two 75 mm guns (IMFDB's identification of the CoH3 unit), shown raised for firing | `tourelle_emplacement_us` (Free French battlegroup; `75mm_tourelle_us`, 360°) | turret on a base: a round steel cap with two short barrels, in its armoured collar (avant-cuirasse) set in a concrete slab | 2.90 m across outside; roof 280 mm, wall 180 mm; rises 1.03 m above its collar when raised (the same page also says 30 cm: to settle); two 75 mm mle 1905 R guns, barrels cut down to 1.555 m; 0° to 12°45′ (30° after the 1934 rework); 135 t in all; Vaux: a 30 cm steel cap | French Wikipedia; the AALMA plan of the 75 mm turret at Schoenenbourg block 3 (Wikimedia Commons, CC BY-SA 2.0 FR); photos of the Douaumont and Vaux turrets; a 1:35 kit of the Douaumont turret (photos, for the look only) | ✓ 2026-12-27 (go-ahead; drawn raised, 1.03 m) |

## Batch 6: small works (5)

| Structure (version to draw) | Squads | Template | Data to confirm | Drawings and photos | Reviewed |
| --- | --- | --- | --- | --- | --- |
| **Hardpoint**: an Afrikakorps desert strongpoint, a ring of dry stone and sandbags (a sangar, where the ground is too hard to dig), with its **2 cm Flakvierling 38** on its triangular platform (the CoH3 data names the weapon `20mm_flakvierling_fortification_ak`) | `point_fortification_20mm_aa_ak` (`toggle_aa_mode`) | structure mesh + the Flakvierling (from the Sd.Kfz. 7/1 bed or the Wirbelwind); the S7 sandbags and the T4 boulders | Flakvierling 38: 4.08 × 1.81 m, 1.6 m high (Wikipedia infobox; its text says 3.07 m raised), barrels 1.3 m (L/65), a levelling jack on each leg of the triangular base, crew 8; the ring at most 5.4 m across | DAK 2 cm flak in a sangar (Bundesarchiv photos on Commons: to find); the 1942 US report on German methods in the Libyan desert | ✓ 2026-12-27 (go-ahead; the 7/1's Flakvierling on its cross base, from the user's blueprint) |
| **Tunnel Hideout** (two forms) and **Tunnel Network**: a timber-framed dug entrance with its spoil heap; the Network's is bigger | `partisan_tunnel_us`, `partisan_tunnel_constructed_us`, `partisan_tunnel_main_us` (coh3stats lists "OSS Coordination" among the Network's requirements) | structure mesh | frame size ? (from the FM 5-15 figure chosen) | FM 5-15 Field Fortifications (1944): dugout and cave-shelter entrances (US War Department, public domain) | ✓ 2026-12-27 (go-ahead; frame sizes by eye) |
| **Dead Drop Rendezvous**: a hidden supply cache, crates, jerrycans and 4-gallon flimsies under a camouflage net | `dead_drop_rendezvous_uk` (battlegroup ability `special_services_dead_drop_rendezvous_uk`) | structure mesh; the T4 crate and drum | flimsy: 4 imperial gallons (18 L), about 9 × 9 × 15 in (forum figure: to confirm); jerrycan 20 L | photos for the look only (IWM: to find) | ✓ 2026-12-27 (go-ahead) |

## Questions for the user

Answered 2026-12-27: see Decisions above.

1. The German bunker family: A1, the Tobruk types (recommended), or another candidate?
2. The Pantherturm: (a) the Pantherturm I with the Ostwallturm, or (b) the Italian emplacement with a Panther turret
   (reuses `panther_a`)?
3. The Tourelle: the 75 R modèle 1905, as IMFDB identifies it?
4. The 25-pounder and BL 5.5-inch: no free scale drawing was found. Do you have drawings (a book or a kit plan), or
   should they be built from the published data and reviewed photos, measuring the "?" sizes on the photos?
5. The small works: build them from the data above, with the photos used for the look only?

## Sources (found 2026-12-27)

German field fortifications (batch 3):
- TM-E 30-451, Handbook on German Military Forces (1945), chapter V: [Hyperwar text and figures](https://www.ibiblio.org/hyperwar/Germany/HB/HB-5.html);
  figures [2 Ringstand](https://www.ibiblio.org/hyperwar/Germany/HB/img/30-451-05-2.jpg),
  [3 Tobruk for a 50 mm mortar](https://www.ibiblio.org/hyperwar/Germany/HB/img/30-451-05-3.jpg),
  [4 Panzerstellung](https://www.ibiblio.org/hyperwar/Germany/HB/img/30-451-05-4.jpg),
  [5 Type 630](https://www.ibiblio.org/hyperwar/Germany/HB/img/30-451-05-5.jpg),
  [12 Type 621](https://www.ibiblio.org/hyperwar/Germany/HB/img/30-451-05-12.jpg),
  [13 Type 629](https://www.ibiblio.org/hyperwar/Germany/HB/img/30-451-05-13.jpg),
  [14 Type L 409](https://www.ibiblio.org/hyperwar/Germany/HB/img/30-451-05-14.jpg);
  [Lone Sentry text](https://3g.lonesentry.com/manuals/tme30/ch5sec2.html); [archive.org scan](https://archive.org/details/TME-30-4511945)
- Survivors and type lists: [TracesOfWar Vf 58c](https://tracesofwar.com/sights/109546/Atlantikwall---Vf58c-Ringstand-Tobruk.htm),
  [TracesOfWar Vf 69 remains](https://www.tracesofwar.com/sights/158428/WN-117---Remains-Vf69-Ringstand-für-Granatwerfer.htm),
  [TracesOfWar Vf 2a](https://tracesofwar.com/sights/132660/Duitse-Radarstelling-Tiger---Gruppenunterstand-Type-VF2a.htm),
  [BunkerAtlas Vf 58c](https://bunkeratlas.com/id/6575482974), [Bunkermuseum Antwerpen Vf 52a](https://bunkermuseumantwerpen.be/en/vf52/)
- [Merkblatt für den Stellungsbau 1943 (Hanstholm)](https://bunkermuseumhanstholm.dk/en/learn-more/documents-1940-1945/german-manuals-for-construction-of-fortifications/merkblatt-fuer-den-stellungsbau-1943) (not checked)
- Crank mast: [Kitmaker forum](https://forums.kitmaker.net/t/german-telescoping-8-meter-antenna/14297), [Flickr post](https://flic.kr/photos/82596826@N03/27305513915)

Guns (batch 4):
- [britishartillery.co.uk: 25-pdr data sheet](https://britishartillery.co.uk/25pdrsheet.htm), [5.5-inch data sheet](https://britishartillery.co.uk/55inchsheet.htm)
- Wikipedia: [Ordnance QF 25-pounder](https://en.wikipedia.org/wiki/Ordnance_QF_25-pounder), [BL 5.5-inch medium gun](https://en.wikipedia.org/wiki/BL_5.5-inch_medium_gun)
- [History of War: the 25-pdr's design](https://www.historyofwar.org/articles/weapons_25pdr1.html) (the firing platform)
- Museum guns: [IWM ORD 135.1](https://www.iwm.org.uk/collections/item/object/30114626), [AWM REL/19319](https://awm.gov.au/collection/C246529), [AWM 5.5-inch](https://www.awm.gov.au/collection/C239220)

Turrets (batch 5):
- [History of War: Panther Ostwallturm](https://www.historyofwar.org/articles/weapons_panther_ostwallturm.html), [The Armory Life: Pantherturm](https://thearmorylife.com/pantherturm-hitlers-deadly-investment)
- [French Wikipedia: Tourelle de 75 mm R modèle 1905](https://fr.wikipedia.org/wiki/Tourelle_de_75_mm_R_mod%C3%A8le_1905), [Musée du Génie: the modernised Séré de Rivières system](https://www.musee-du-genie-angers.fr/fpdb/10214146-doc-fiche-9.pdf), [HMdb: Fort de Vaux marker](https://www.hmdb.org/m.asp?m=267542)
- [Turret operation plan, Commons file (OsmAnd mirror)](https://download.osmand.net/wiki/File:Manoeuvre_tourelle.gif), [History of War: 75s at Douaumont](https://www.historyofwar.org/Pictures/pictures_75s_fort_douaumont.html), [1:35 kit of the Douaumont turret](https://modelkit.fr/en/home/664-1-35-ww1-tourelle-75mm-model-1905-fort-de-douaumon.html)
- The CoH3 units: [IMFDB](https://www.imfdb.org/wiki/Company_of_Heroes_3), [coh3stats Pantherturm](https://coh3stats.com/explorer/races/german/units/pantherturm_emplacement_ger), [coh3stats Tourelle](https://coh3stats.com/explorer/races/american/units/tourelle_emplacement_us) (game data only, not references)

Small works (batch 6):
- [Wikipedia: 2 cm Flak 30, Flak 38 and Flakvierling 38](https://en.wikipedia.org/wiki/2_cm_Flak_30,_Flak_38_and_Flakvierling_38), [coh3stats Hardpoint](https://coh3stats.com/explorer/races/dak/units/point_fortification_20mm_aa_ak)
- [US Army: German warfare methods, Libyan desert, 1942](https://archive.org/download/MManuals/UsArmyWwiiGermanWarfareMethodsLibyanDesert1942.pdf)
- FM 5-15 Field Fortifications (1944): [Hyperwar field manual index](https://www.ibiblio.org/hyperwar//USA/ref/FM/index.html), [CIE hub PDF](https://ciehub.info/ref/FM/5-15_1944.pdf); [coh3stats Tunnel Network](https://coh3stats.com/explorer/races/american/units/partisan_tunnel_main_us)
- [Wikipedia: Flimsy](https://en.wikipedia.org/wiki/Flimsy), [Kitmaker forum: flimsy sizes](https://forums.kitmaker.net/t/dimensions-of-flimsies/32437)
