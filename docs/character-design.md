# Character design — factions and classes (D7-2, 2026-12-05)

What every soldier looks like and why. `docs/character-plan.md` says how figures are built (layers, steps, gates);
this file says what to build: each faction's identity, each squad's look, and the rules that balance realism against
reading the battlefield. `docs/art-direction.md` §2 (value and colour) and §4 (units) are the law above it.

## 1. References and what we take from them

- **The user's reference board (2026-12-05):** CoH3 character work by professional artists on ArtStation: Stuart Ng's
  soldier portraits (US, German, British, Italian, Afrikakorps; headgear and kit studies), Kristian Bourdage's American
  rifleman (principal character artist), the British and Gebirgsjäger turnaround sheets, the generic-head sheet
  (rifleman, grenadier, tommy), and a stylised-realistic US infantryman turnaround.
- **CoH3 art direction, as published:** three pillars ("Life at War", "Cinematic Realism", "Living Battlefield"); real
  objects blend into each other, so units are pulled out by **light / dark contrast and colour grading** for gameplay
  clarity ([History Hit on Tristan Brett's art vision](https://www.historyhit.com/gaming/relic-reveals-the-cinematic-vision-behind-company-of-heroes-3/));
  authenticity from historians and period sources, and a modular **"paper doll"** system so outfits differ by swapping
  parts ([Cosmocover, Art & Authenticity](https://www.cosmocover.com/newsroom/video-company-of-heroes-3-art-authenticity/)).
- **A WW2 shooter's character artist (Hell Let Loose):** a rare role is made recognisable by **one rare, authentic item**
  (their commander's raincoat), equipment is shared across roles, faces are generalised types, not portraits
  ([80.lv interview](https://80.lv/articles/creating-characters-for-a-ww2-inspired-game-in-zbrush)).
- We take principles and the real 1940–45 uniforms and kit. We do not copy any artist's faces, decals or compositions.

## 2. The balance: realism vs readability

The figure is real; the **choices** are made for the player.

1. **Authentic kit only** — except the squad-type marks (§7.4, user decision 2026-12-05: in-game visibility over history). Otherwise nothing is invented for readability. From the real kit of a class we pick the item with the
   strongest silhouette and wear it the way soldiers did (gas-mask canister on the German back, the Bersaglieri plume,
   the Brodie's flat brim).
2. **One silhouette marker per class, one secondary.** The primary marker is readable at the closest zoom (28 dp) and,
   for headgear and big back loads, at the default zoom (12 dp). The secondary confirms it at 28 dp and in the portrait.
3. **Put markers where the camera looks.** The map camera sits 35° above the ground: it sees the helmet top, the
   shoulders, the upper back and the weapon first. Markers go there; belt and boot details only confirm.
4. **No size cheating** (`art-direction.md` §4.2): no big heads, no oversized weapons. Readability comes from value,
   colour, the marker and the rim.
5. **Value structure:** helmet / head and shoulders lightest, lower body darker (−15 L* band in the desert, §2.4);
   webbing and leather one value step from the cloth; never more than **one bright accent** per figure (medic cross,
   Ranger diamond, officer helmet stripe, red partisan scarf); on a special squad that accent is its mark (§7.4).
6. **Weathering low, identity high:** dust and mud on boots, knees and trouser seats; sweat and dirt on faces in the
   portrait; the helmet top and the shoulders stay clean so the faction colour reads.
7. **A squad of men, not clones:** height ±3 cm, build, face, skin tone, stubble, sleeves rolled or not, helmet
   chinstrap up / down, gear offsets ±1–2 cm, from the member's seed. The squad leader carries the class's leader
   marker (§4).
8. **Detail tiers** decide what is worth modelling:

| Tier | Where | Size of a man | What reads | Modelled for it |
| --- | --- | --- | --- | --- |
| T1 | default map zoom | 12 dp (24 px baked) | faction colour, headgear shape, weapon length, back-load blob | helmet / cap shapes, packs, tubes, weapons |
| T2 | closest map zoom | 28 dp (56 px) | class markers, jacket vs trousers vs boots, skin of face and hands, the leader | garments with hems, webbing, bandoliers, armbands |
| T3 | portrait on the unit card | bust ~160 px (320 px baked) | face, insignia, patches, collar tabs, weathering | face, collar, shoulder straps, helmet decals, buttons |

## 3. Faction identity

Each faction owns a **helmet silhouette**, a **colour family** and a **back shape**, so a single figure at T1 says
which army it belongs to before anything else.

| | US Forces | Wehrmacht | Afrikakorps | British Forces |
| --- | --- | --- | --- | --- |
| **Shape language** | rounded, relaxed, loose layers; bowl helmet; light pack | angular, tight, vertical; flared helmet skirt; gear hung on Y-straps | the Wehrmacht's angles bleached by sun; open collars, shorts, goggles | flat and square: wide flat helmet brim, square chest pouches, small square pack |
| **Base helmet** | M1: deep bowl, narrow even rim, chinstrap often up over the brim | M40 Stahlhelm: flared skirt over ears and neck, low brow | M40 in sand paint, goggles on the brim; tropical visored cap | Mk II Brodie: shallow dome, wide flat brim |
| **Uniform colour** (§7) | light M41 jacket #7A7350 over darker OD trousers #5A5238, lighter canvas leggings | feldgrau #5E6355 tunic and trousers, near-black jackboots / ankle boots with gaiters | faded olive tunic #746C48 under a sand helmet, tan trousers / shorts, canvas-leather lace boots | olive-khaki battledress #605B44 over red-brown trousers #6A4A35 (Italy), khaki drill #BFA676 shirt and shorts (desert), short anklets |
| **Accent** | brass buckles, sage webbing #8A9070 | black leather Y-straps and pouches, tan-ochre camo #A88A52 | rust-brown leather #7A4E32, sun-faded webbing | pale blancoed webbing, Caunter blue-grey #6F7B85 on gear |
| **Back** | M1928 haversack with bedroll or entrenching tool | gas-mask canister (ribbed cylinder), mess kit, bread bag | canteens, gas-mask canister, rolled tent quarter | small square pack high on the back, shovel |
| **Signature at T1** | bowl helmet + loose olive | flared helmet + dark grey | sand helmet / visored cap + tan | flat brim + khaki |

Allied attachments keep their own national look inside the faction: Italian units (Bersaglieri, Folgore, Guastatori)
wear Italian M33 helmets and grigio-verde; Brazilian, French and partisan squads in the US faction; Indian, Gurkha,
Australian, Canadian and Polish squads in the British faction.

## 4. Classes, faction by faction

Columns: **headgear · uniform**, **primary marker** (T1–T2), **secondary marker** (T2–T3), **leader** (the squad
leader's mark), **weapon look**. Squad ids are the unit data's (`data/generated/units.json`, infantry and team weapons).

### 4.1 US Forces

| Squad | Headgear · uniform | Primary | Secondary | Leader | Weapons |
| --- | --- | --- | --- | --- | --- |
| `riflemen_us` | M1 · M41 jacket, khaki trousers, leggings | M1 bowl + Garand | cartridge belt, haversack with bedroll | NCO: horizontal white stripe on the helmet back | Garand, BAR |
| `infantry_assault_riflemen_us` | M1 with net · M41, sleeves rolled | netted M1 + Thompson | grenades on the suspenders | as riflemen | Thompson, grease gun |
| `bazooka_team_us`, `infantry_assault_bazooka_team_us` | M1 · M41 | bazooka on the shoulder | rocket bag on the back | — | bazooka, carbine |
| `engineer_us` | M1 · HBT fatigues (greener, baggy) | shovel and pick on the back, no haversack | mine detector / wire cutters | — | carbine, flamethrower |
| `assault_engineer_us` | M1 with goggles · HBT + assault vest | assault vest with big chest pockets | satchel charge | — | grease gun, flamethrower tanks |
| `captain_us`, `captain_torch` | M1 with vertical white stripe on the back · M41 (Torch: khaki shirt) | officer stripe + binoculars on the chest | holster, map case | is the leader | carbine, M1911 |
| `artillery_observers_us` | M1 · M41 | SCR-300 radio on the back with a short whip | binoculars | — | carbine |
| `scout_us` | wool knit cap · M41, no pack | knit cap + binoculars | light belt only | — | carbine |
| `sniper_us` | M1 with burlap scrim · M41 + scarf | scrimmed helmet + scoped Springfield | ghillie scarf | — | M1903 scoped |
| `paratrooper_us` | M2 helmet with net and scrim · M42 jump suit (lighter tan), bloused jump boots | netted helmet + bulging thigh pockets | rigger pouches, reserve belt | white helmet stripe | Thompson, carbine, BAR |
| `pathfinder_us` | as paratrooper, no scrim | jump suit + signal panel roll on the back | Eureka radio set | — | carbine |
| `ranger_us` | M1 with orange diamond on the back · assault jacket | Ranger diamond (the faction's one bright mark) | assault vest | — | Thompson, bazooka |
| `ssf_commandos_us`, `stealth_ssf_commandos_torch` | wool watch cap · mountain jacket, blackened faces | watch cap + Johnson LMG | knife on the leg, red spearhead patch (T3) | — | Johnson LMG / rifle |
| `brazilian_infantry_us`, `brazilian_lieutenant_us` | M1 · FEB green-grey wool uniform | greener-grey uniform, darker than US olive | "smoking snake" patch (T3); lieutenant: peaked cap | lieutenant | Garand, BAR |
| `french_infantry_us` | M1 · khaki greatcoat to the knee | greatcoat skirt | Adrian helmet on the leader | Adrian helmet | Garand, MAS-36 |
| `resistance_fighters_partisan`, `resistance_fighters_battlegroup_partisans` | flat caps, berets · civilian jackets, waistcoats | no helmet + red neckerchief | bandolier, mixed weapons | fedora | Carcano, Sten, MP 40 |
| `saboteurs_partisan`, `saboteurs_battlegroup_partisan` | knit caps · dark civilian clothes | dark clothes + satchel charge | rope coil | — | Sten, pistol |
| `marksman_team_partisan` | brimmed hunting hat · hunting jacket | hat + scoped rifle | game bag | — | scoped Carcano |
| Team weapons (`hmg_30cal_*`, `hmg_50cal_us`, `mortar_81mm_us`, `at_gun_*_us`, `pack_howitzer_75mm_us`) | M1 · M41 (paradrop: jump suit) | the weapon | loader with ammo cans / rounds | gunner | weapon + carbines |

### 4.2 Wehrmacht

| Squad | Headgear · uniform | Primary | Secondary | Leader | Weapons |
| --- | --- | --- | --- | --- | --- |
| `grenadier_ger` | M40 · M40 tunic, trousers, ankle boots and gaiters | flared helmet + gas-mask canister on the back | Y-straps, K98 pouches, bread bag | MP 40 + binoculars | Kar98k, MG 42 |
| `assault_grenadier_ger` | M40 with foliage net · tunic, sleeves pushed up | netted helmet + StG 44 | angled three-cell magazine pouches | — | StG 44 |
| `panzergrenadier_ger` | M40 with splinter cover · splinter smock | camouflage smock + helmet cover | magazine pouches | — | StG 44, G43 |
| `panzergrenadier_tankhunter_specialist_ger` | M40 · smock | Panzerschreck with its shield | rocket carrier frame on the back | — | Panzerschreck |
| `stormtrooper_ger` | M40 with goggles · tunic | stick grenades in the belt and boots (spiky silhouette) | assault pack | — | MP 40 |
| `pioneer_ger` | M40 · tunic | shovel and mine detector | pioneer satchel | — | Kar98k, flamethrower |
| `sturmpioneer_ger` | M40 · tunic + assault pack | flamethrower tanks / assault pack frame | satchel charges | — | flamethrower, MP 40 |
| `fallschirmjagers_ger` | rimless FJ helmet · knee-length smock (splinter) | rimless dome + smock | cloth bandolier around the neck | — | FG 42, G43 |
| `fallschirmpioneers_ger` | rimless FJ helmet · smock | rimless dome + flamethrower / satchel | bandolier | — | MP 40 |
| `jaeger_ger` | M43 visored cap · windjacket, puttees, climbing boots | visored cap + rucksack with rope | edelweiss (T3), ice axe | — | Kar98k, MG 34 |
| `guastatori_ger` | Italian M33 · grigio-verde | rounder M33 + flamethrower | satchel, Italian webbing | — | Beretta M38, flamethrower |
| `coastal_reserves_ger` | M35 · greatcoat to the knee | long greatcoat skirt (older men, greyer stubble) | no assault gear | — | Kar98k |
| `coastal_officer_ger` | peaked cap (Schirmmütze) · greatcoat | peaked cap | binoculars, holster | is the leader | P38 |
| `sniper_ger` | M40 with burlap · splinter smock, face veil | scrimmed helmet + scoped Kar98k | veil | — | Kar98k scoped |
| Team weapons (`hmg_mg42_ger`, `mortar_81mm_ger`, `at_gun_*_ger`, `leig_75mm_ger`, `aa_gun_20mm_ger`, `howitzer_cannone_da_105_ger`) | M40 · tunic (Cannone: Italian crew) | the weapon | loader with ammo belts across the shoulders / ammo boxes | gunner | weapon + Kar98k |

### 4.3 Afrikakorps

| Squad | Headgear · uniform | Primary | Secondary | Leader | Weapons |
| --- | --- | --- | --- | --- | --- |
| `panzergrenadier_ak` | sand M40 with goggles · olive-tan tropical tunic, trousers | sand helmet + goggles on the brim | canteens, rolled tent quarter | visored tropical cap | Kar98k, MG 34 |
| `assault_panzergrenadier_ak` | sand M40 with goggles · tunic, scarf over the face | face scarf + MP 40 | magazine pouches | — | MP 40, StG |
| `panzerjaeger_inf_ak` | tropical visored cap · tunic | long-visored cap + AT weapon | rocket bag | — | Panzerschreck, Panzerbüchse |
| `panzerpioneer_ak` | sand M40 · shirt, shorts, knee socks | shorts and bare knees + mine detector | satchel | — | Kar98k, flamethrower |
| `bersaglieri_ak` | M33 with black capercaillie plume · Italian sahariana | the plume (largest headgear marker in the game) | Italian webbing | — | Carcano, Breda |
| `folgore_paratroopers_ak` | Italian padded para helmet · telo mimetico camouflage smock | rimless padded helmet + Italian camo | dagger | — | Beretta M38 |
| `guastatori_ak` | M33 · sahariana | M33 + flamethrower | satchel | — | flamethrower, Beretta |
| `kriegsmarine_infantry_ak` | navy field cap (Bordmütze) · navy blue-grey | the only dark navy figures in the faction | navy belt buckle | — | Kar98k |
| Team weapons (`hmg_mg34_ak`, `mortar_team_ak`, `at_gun_*_ak`, `leig_75mm_ak`, `howitzer_cannone_da_105_ak`) | sand M40 · tropical (Cannone: Italian crew) | the weapon | ammo boxes | gunner | weapon |

### 4.4 British Forces

| Squad | Headgear · uniform | Primary | Secondary | Leader | Weapons |
| --- | --- | --- | --- | --- | --- |
| `tommy_uk`, `tommy_africa_uk` | Brodie · battledress (Italy) / khaki drill shirt and shorts (desert) | flat brim + two square chest pouches | small square pack, anklets | sergeant: Thompson + chevrons | Lee-Enfield, Bren |
| `guards_uk`, `guards_africa_uk` | Brodie with net and hessian scrim · battledress / drill | scrimmed Brodie | .303 cloth bandolier over the shoulder | — | Lee-Enfield, Bren |
| `sapper_uk`, `sapper_africa_uk` | Brodie · sleeves rolled | pick and shovel on the back | Polish mine detector (hoop) | — | Sten, Lee-Enfield |
| `commando_africa_uk`, `commando_lmg_africa_uk` | cap comforter (knit tube) · battledress | cap comforter | Fairbairn knife, rope | — | Thompson; Bren |
| `sas_africa_uk` | shemagh headdress · drill shirt, beards | shemagh + beard | goggles on the chest, Vickers K | — | Vickers K, Thompson |
| `ssb_africa_uk` | green beret · battledress | green beret | extra pouches | — | Thompson |
| `gurkhas_africa_uk` | flat-brimmed Gurkha hat · drill | flat wide brim, hat tilted | kukri on the belt | — | Lee-Enfield |
| `indian_africa_uk` | pagri (turban) · drill | pagri | beard (Sikh) | — | Lee-Enfield |
| `australian_light_infantry_africa_uk` | slouch hat, left brim pinned up · drill | asymmetric brim | rising-sun badge (T3) | — | Lee-Enfield, Bren |
| `canadian_heavy_infantry_africa_uk` | Brodie · battledress + leather jerkin | leather jerkin + big pack with shovel | extra pouches | — | Lee-Enfield, Bren |
| `polish_lancer_africa_uk` | black beret · drill | black beret | ammunition bandolier | — | Thompson |
| `officer_africa_uk` | peaked service cap · drill, Sam Browne belt | peaked cap | revolver, binoculars, map case | is the leader | Webley |
| `sniper_africa_uk`, `ssb_sniper_africa_uk` | scrim veil · Denison smock | veiled head + scoped Enfield | smock | — | Lee-Enfield scoped |
| Team weapons (`hmg_vickers_*`, `hmg_commando_africa_uk`, `mortar_81mm_*`, `mortar_heavy_4_2_*`, `at_gun_*_uk`, `bofors_towed_*`, `pack_howitzer_75mm_*`) | Brodie · battledress / drill | the weapon | Vickers: water can and condenser hose; loader with ammo boxes | gunner | weapon + Enfield |

### 4.5 Cross-faction class markers (the player's shortcut)

The same class reads the same in every army:

| Class | Marker in every faction |
| --- | --- |
| Line infantry | the faction's base helmet, rifle, full webbing |
| Assault | netted / camouflaged helmet, SMG or assault rifle, sleeves up |
| Anti-tank | a tube on the shoulder, a rocket bag on the back |
| Engineer | tools on the back, mine detector in hand, no pack |
| Recon / observer | binoculars and a radio with a short whip, light kit |
| Sniper | scrim, veil or burlap on the head, scoped rifle |
| Officer | a cap instead of a helmet (or the US officer stripe) |
| Elite / special forces | soft headgear (beret, watch cap, cap comforter, shemagh) |
| Paratroopers | a rimless or netted jump helmet and a smock |
| Team-weapon crew | the weapon; a loader with ammunition |

## 5. Portrait (unit card, decided 2026-12-05)

- **What:** a 3/4 bust of the squad leader, baked from the same figure, outfit and seed as on the map, on the
  expanded unit card.
- **Camera and light:** head and shoulders, three-quarter turn, eye level; Bake Rig A key from the upper left with
  the warm rim; background is the faction plate (art-direction §6.1).
- **Size:** 160 × 200 dp on the card, baked at 2× (320 × 400 px); one per squad type and seed, cached like map frames.
- **Shows the T3 tier:** face, stubble and dirt, helmet decals and stripes, collar tabs, shoulder straps, patches.

## 6. Data

`data/art/outfits.json` (D7-2e) holds the garments, headgear, colours (§7) and kits named here; `data/art/infantry.json`
maps each entity to its outfit, kit and weapon, with `leader` for the squad leader's figure. Every squad id in §4 must
have an entry (test). Changing a look is a data change; a new garment or item shape is a builder in
`presentation/models/`.

## 7. Colour codes (decided 2026-12-05)

Base colours (albedo, the cloth under Bake Rig A's neutral key) for each outfit, as hex with CIE L* in brackets.

**Sources:**
- Helmets and tops are sampled from the coh3stats squad icons (31 squads).
- Bottoms, legwear and boots are sampled from CoH3 character turnarounds:
  - British sheet;
  - Canadian and Indian;
  - Gebirgsjäger;
  - American rifleman.
- Each value is the median of a hand-placed box. Lit renders read 3–8 L* darker in shade and warmer in key light. The
  codes are those medians corrected to unlit cloth, then nudged so that two factions never share a top-and-bottom
  pair.

### 7.1 Outfits

| Outfit | Used by | Helmet / headgear | Top | Bottom | Legwear | Boots |
| --- | --- | --- | --- | --- | --- | --- |
| US M41 | riflemen, assault, bazooka, officers, observers, scouts, snipers, crews, Brazilian (greener) | M1 olive drab #545A3A (37) | M41 jacket #7A7350 (48) | OD wool #5A5238 (35) | canvas leggings #7E7454 (49) | russet #4A3426 (24) |
| US HBT | engineers, assault engineers | M1 #545A3A (37) | HBT green #5F6A45 (43) | HBT #5F6A45 (43) | leggings #7E7454 (49) | russet #4A3426 (24) |
| US M42 | paratroopers, pathfinders, para crews | M2 #545A3A (37) | jump suit #8C7B58 (52) | jump suit #8C7B58 (52) | — | jump boots #5A3A26 (28) |
| WH field grey | grenadiers, assault grenadiers, stormtroopers, pioneers, crews, coastal (greatcoat = top) | M40 #50544F (35) | feldgrau #5E6355 (41) | stone grey #565A4E (38) | gaiters #5A5A4A (38) | black #2B2A28 (17) |
| WH splinter | panzergrenadiers, tank hunters, snipers | M40 #50544F (35) | smock #8A8460 (55), patches #5F6B45 / #6E5238 | #565A4E (38) | #5A5A4A (38) | #2B2A28 (17) |
| WH Luftwaffe | Fallschirmjäger, Fallschirmpioneers | FJ blue-grey #5C676B (43) | smock #66695A (44) | blue-grey #4F5960 (37) | — | #2B2A28 (17) |
| WH mountain | Jäger | M43 cap #3F3E33 (26) | dark green #3E4A3D (30) | #4D4C39 (32) | grey socks #8A8884 (57) | #2F2E2C (19) |
| DAK tropical | panzergrenadiers, assault pgren, panzerjäger, crews | sand M40 #A8915E (61) | faded olive #746C48 (46) | tan #8A7854 (51) | — | canvas-leather #5C4430 (31) |
| DAK shirt and shorts | panzerpioneers | rust M40 #7A5A3C (41) | shirt #8C8258 (54) | shorts #8A7854 (51) | socks #8A7854 (51) | #5C4430 (31) |
| DAK Italian | Bersaglieri, Guastatori, Folgore, Cannone crews | desert M33 #9C7F5C (55); grey-green M33 #5F676C (43) | sahariana #8C7D58 (53) | grigio-verde #6B6A55 (44) | #6B6A55 (44) | #4A3A2C (26) |
| DAK Kriegsmarine | Kriegsmarine infantry | navy cap #3C4552 (29) | navy #3C4552 (29) | navy #3C4552 (29) | — | #2B2A28 (17) |
| UK battledress | Italy squads, Guards, sappers, commandos, crews | Brodie green #5F6341 (41) | BD olive-khaki #605B44 (39) | BD red-brown #6A4A35 (34) | anklets #8E8062 (54) | brown-black #45332B (23) |
| UK khaki drill | desert squads, SAS, Australians, officers, crews | Brodie sand #A8946A (62) | KD shirt #BFA676 (69) | KD trousers / shorts #A08B66 (59) | anklets / hose tops #8E8062 (54) | #45332B (23) |
| UK Canadian | Canadian heavy infantry | Brodie #5A5E42 (39) | Canadian BD #5A4E38 (34), jerkin #5A3E2A (31) | #54493A (32) | web gaiters #898161 (54) | #2F2B28 (18) |
| UK Indian | Indian infantry | pagri #CFC5B3 (80) | drill #A8996F (64) | #A8996F (64) | #8E8062 (54) | #5A4636 (31) |
| UK Gurkha | Gurkhas | Gurkha hat #6E5E40 (41) | blue-green shirt #657F74 (51) | KD #A08B66 (59) | #8E8062 (54) | #45332B (23) |

Faction tells in colour:
- **US:** a light jacket over dark trousers, plus the leggings band.
- **British (Italy):** an olive top over red-brown trousers.
- **Wehrmacht:** grey-green from head to foot, with black boots.
- **DAK:** an olive top under a sand helmet.
- **British (desert):** the lightest figures on the map.

### 7.2 Gear, headgear and accents

| Item | Code |
| --- | --- |
| US webbing / brass / russet leather | sage #8A9070, brass #B08D45, #6A4A30 |
| German leather (Y-straps, pouches) / collar tabs | #2A2826 / bottle green #2F3B33 |
| DAK webbing / leather | faded #9C8F6A / rust-brown #7A4E32 |
| British webbing (blancoed) | #A49C78 |
| Berets: black (tank crews, Polish), green (commandos, SSB), maroon (airborne) | #2C2C2E, #3F5A3A, #6E2430 |
| Australian slouch hat | #8A7350 |
| Bersaglieri plume | #1E1E1C |
| Bright accents, one per figure (§2.5) | medic cross #B0302A on #E8E4DA; Ranger diamond #D9752E; officer / NCO helmet stripe #E8E4DA |

### 7.3 Value check against the grounds (art-direction §2.1, §2.3)

Each figure's mean lightness weights headgear 0.15, top 0.40, bottom 0.30, legwear 0.05 and boots 0.10. Most outfits
fall between L* 37 and 49, against grounds of L* 51–65.

Only two cases clear the 20 L* rule on cloth alone:
- every outfit on Ardennes snow (L* 88);
- the dark outfits (Jäger 30, Kriegsmarine 28, Canadian 33) on sand.

Everything else depends on the baked rim, the contact shadow and the team plate. This is deliberate: uniforms are
camouflage, and CoH3 makes the same trade. So **the rim and contact shadow are mandatory on every infantry sprite**,
and gate 1 (greyscale value) is judged with them.

The British khaki-drill and Indian outfits (mean L* 60–62) sit closest to sand (65). They get the −15 L* lower-body
band (art-direction §2.4) and the lower-silhouette dark edge (§4.1).

### 7.4 Squad-type marks (user decisions 2026-12-05)

Special squad types are told apart on the map by a mark colour on the helmet or cap and the armbands
(`data/art/infantry.json` `marks`, per sbps id; `dressedMesh` `mark`).
- **Military tones only, no neon and no rainbow** (user, 2026-12-05). The first set (58 squads, C* ≥ 48 on 12 hue bands)
  was reverted the same day. Since 2026-12-06: 6 tones (`mark_palette`), each a light and a deep shade, worn on the whole
  helmet or on a band (`on`), 44 squads.
- **WWII camouflage dyes only** (user, 2026-12-06: no desaturated pinks, sky blues or purples, no low-saturation colours):
  C* 30–50, hue 30°–100° (no green on helmets), no light reds, each shade within ΔE 25 of a WWII pattern colour;
  chalk white / black, and khaki, brown or grey named by a military colour code (BS 381C …), the exceptions. The infantry test enforces it (rule in `docs/squad-colour-plan.md` §1).
- Palette, comparison with the coh3stats icons, the squad assignment and the helmet-or-band rules: `docs/squad-colour-plan.md`.
- Line squads, team-weapon crews and the side colour are as before: no mark on line squads or crews, side colour on plates only.
- **Gear and camouflage tell squads apart too** (user, 2026-12-06; `infantry.json` `squads`): goggles on the helmet
  (Sturmpioneers, US assault engineers, pathfinders, DAK assault panzergrenadiers and panzerpioneers), helmet nets
  (paratroopers, SSF, snipers, SSB), and smocks printed from camouflage pattern images (`data/art/patterns.json`: Heer
  splinter 31, splinter with rain, tan marsh, telo mimetico, Denison; list in `docs/squad-colour-plan.md` §6). Each
  pattern keeps its source, author and licence. Every soldier wears his army's webbing (outfit `kit`): US M1923 belt
  pockets, German K98 pouches, British 37 pattern basic pouches.
