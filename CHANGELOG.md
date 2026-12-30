# CHANGELOG

Gameplay history before v209 lives in the section headers of the source files (`[vNNN] …`) and in FILES.md.
New entries go on top, one short block per delivered version.

## rewrite — Sprites baked off the page: one bake budget and a bake worker (2026-12-29)
- Performance step 1 (`docs/performance-plan.md`): soldiers, vehicles, guns, props, buildings and line pieces share one
  bake budget a frame (`presentation/models/budget.js`). A sprite not baked yet shows the nearest angle already baked,
  a man his last look, else nothing for a moment. The terrain cache keeps a copy of the painted ground while things on
  it are still to bake, so the ground is not painted again for each of them.
- Step 2: every sprite is built and rasterised in a Web Worker (`presentation/models/bake-worker.js`, the same sprite
  makers on OffscreenCanvas, ImageBitmaps back). The page posts a few jobs at a time, units first, with a slot kept for
  the ground's things, and only what a frame still shows. Browsers without module workers or OffscreenCanvas bake on the
  page within the budget; a job the worker fails is baked on the page.
- Emulated phone (test32, CPU ×4): load 25.6 → 7.9 s; frame work 14.2 / 16.0 ms (median / 95th percentile); frame
  interval 95th percentile 533 → 117 ms. The picture once filled in is the same to the pixel as before.
- `tools/greybox/phone.js` shows a frame between its 30 timed draws (back to back, one draw paid for the twenty before it).

## rewrite — Release checks, faster soldier dressing, licences and Credits screen (2026-12-28)
- Phone rehearsal rerun (`reports/greybox/phone.md`): the battle now loads far slower than the 5 s target on the
  emulated phone, and frames spike when a soldier gets a new look. `docs/performance-plan.md` has the profile and the
  next steps for your choice (load 29.0 → 25.6 s after the speed-ups below; spikes unchanged).
- Soldier dressing does the same work once instead of per triangle corner: kit, small arms and helmets move each vertex
  once, and a kit shape's geometry is built once per shape. The ground painter's decal lookup keys on a number. The
  output is the same to the last bit (192 meshes, 1.7 million triangles, 8.9 million decal samples compared); dressing
  takes about half the time.
- Soak: the computer played both sides for 6 turns in the real page (Korean) on every map, and every mission to its end.
  No page errors, no stalls.
- `assets/LICENSES.md` records every asset with its source, author and licence, plus what is still open before a public
  release: three camouflage prints of unknown source, the CoH3 unit data, the game's own licence and the name check.
- A Credits screen in the main menu (크레딧) lists the works by others: the CC0 soldier figure, the two CC BY-SA
  camouflage prints (their licences require credit) and the unit data source (`data/art/credits.json`,
  `presentation/ui/credits.js`).
- The web build ships an empty local-figure index, so the page no longer logs a 404 looking for local figures.

## rewrite — Korean names for everything the game shows (2026-12-28)
- Every squad, upgrade and ability name, and every weapon an ability fires or an upgrade gives, now has Korean text
  (604 names) and English text (380 written where CoH3 has none, e.g. the European British units and all abilities).
- Korean follows the rules and glossary in `data/i18n/README.md`, with new rows for the recurring words (분대, 구축전차,
  자주포, 반궤도 차량, 산포, 진지, 강하엽병, 휴대 폭약 …).
- The Retreat button reads 후퇴, the glossary word the rest of the game uses (it read 퇴각).
- Two English fixes: the Folgore "Carbine Grenade Upgrade Name" placeholder is now Carbine Grenade Launcher, and the
  Jagdpanzer IV is no longer called a StuG III G.
- `npm run build:data` now counts the keys the game shows (`tools/data-links.js` `shownKeys`), not every text field the
  data has: none are missing in either language.

## rewrite — Sturmpioneer infrared kit fix (2026-12-28)
- The Sturmpioneer leader's Infrared Detection Kit gives the IR StG 44, as in CoH3, instead of a flamethrower (the
  importer read the flamethrower its requirement names). Written in `data/rules/upgrades.json`; its upgrade power was
  measured again (fire against infantry 46 → 65; no other row changed).

## rewrite — The computer player buys upgrades and conversions (2026-12-28)
- After buying units, each quiet unit (no seen enemy within 8 hexes) buys the upgrade or conversion that adds the most
  combat power for its cost: a Sherman takes its .50 cal, paratroopers take bazookas only when the enemy fields armour.
- It buys only what adds at least 10 % and is worth as much per resource as more of that unit, keeps 50 munitions,
  200 manpower and 50 fuel in hand, and does one a unit a turn. Numbers in `data/balance/ai.json` `refit`.
- Upgrade power comes from duels of each squad bare and with each upgrade: `tools/greybox/upgrades.js` writes
  `data/generated/upgrade-power.json`. Duels now fit upgrades as bought, so the HP and men they add count.
- Upgrades a duel cannot show (sight, capture, XP, healing, abilities) and conversions into unarmed units stay out.
- AI vs AI (192 matches, greybox and test32): American 28 → 81 %, British 67 → 51 %, German 58 → 30 %, Afrika Korps
  47 → 39 %. Mostly the free Scouts → Pathfinders / Artillery Observers (3 men → 4, capture rate 0.95 → 1.5); nothing tuned
  (balance paused).

## rewrite — Upgrades beyond weapon kits (2026-12-28)
- 34 more CoH3 squad upgrades can be bought (85 in all, from 51). Their effects are written from coh3stats in
  `data/rules/upgrades.json`, since CoH3's published data leaves them out.
- Mounted guns: Shermans, the Greyhound, the Hellcat, Panzer IVs, StuGs, the Tiger, the Weasel and the M13/40 get their
  pintle or hull machine guns as one more weapon.
- Swaps: the 221 trades its MG 34 for the Panzerbüchse 41, the Churchill its 40 mm for a 75 mm, the Humber its BESA for
  a 37 mm, the L6/40 its 20 mm for a flamethrower; Panzerjäger trade two Panzerbüchse for one Panzerschreck.
- Whole-squad kits: Thompsons for assault engineers and sappers, StG 44s for Stormtroopers, scoped rifles for
  Panzergrenadiers, three bazookas for paratroopers.
- Stats: side skirts (+80 HP), spotting scopes (+10 m sight), communication cables (faster capture), Long War Veterans
  (more XP), Commando bolster (+2 men), Medical Supplements (heals out of combat), the Stuart survival package (repairs
  when it stays put), Tulip rockets and the Canadian hand mortar.
- The Panzer III and StuG gun swaps and the US halftrack exchangeable parts are conversions at CoH3's cost.
- In the menu, weapon upgrades stay under Weapons; the rest are under a new Upgrades row (⚙). Before you buy, the
  detail says what the upgrade does (e.g. "+80 HP", "MG 34 → Panzerbüchse 41", "gives 3 men M9 Bazooka").

## rewrite — Map presentation: cover bands, cover shields, movement by weight (2026-12-28)
- While a squad or crew is selected, the walls, hedges and sandbag rows around it show their cover on the ground: green
  for heavy, yellow for light. Fences and wire give none and show none.
- Choosing where to move shows the destination's cover as the banner's shields: one on each covering edge, bright where
  an enemy you can see would shoot through it, and the ground's own cover in the middle.
- Units move at their weight: jeeps dart, trucks and half-tracks drive, medium tanks roll, heavy tanks grind; infantry
  walks; vehicles turn before they drive instead of snapping round. A long move never takes more than a few seconds.

## rewrite — Two freezes in battles against the computer fixed (2026-12-28)
- A soldier throwing a grenade froze the game: the grenade he holds had no model. He now holds a Mk 2 grenade through
  the throw.
- A gun crew killed by a shot froze the game while the shot was still flying (the crew is drawn standing until it
  lands, and the left gun belongs to nobody). The crew is now drawn in its side's uniform until it falls.

## rewrite — Field manual, restart, battle log (2026-12-28)
- The pause menu has three new choices, in two columns so all fit a landscape phone: Battle log, Field manual and
  Restart battle.
- Battle log: what your side saw this session, by turn and newest first (own losses, units produced, ranks, guns manned
  again, points taken and lost, enemy units destroyed, mission news, the end); Copy puts it on the clipboard.
- Field manual: five tabs (Victory, Terrain, Combat, Orders, Controls); the numbers (ticket loss per victory point lead,
  move costs, cover, suppression thresholds, keys) come from the game's rules, so the manual changes when they do.
- Restart battle: two taps start the same battle again from turn 1, also from a continued save (saves made before
  this change have no Restart).

## rewrite — Charcoal UI (2026-12-28)
- Panels, buttons, menus and the page behind them are charcoal grey instead of navy slate; the setup screen's dropdowns
  and number boxes are charcoal too (they were the browser's white). Side colours, tray group colours, the cream edges
  and the toast are unchanged.

## rewrite — Refused-order messages (2026-12-28)
- Every reason the game refuses an order now has a short text in English and Korean; 18 showed the raw code before
  (e.g. "loaded" for an order to a squad aboard a vehicle, now "Aboard: get out first"), in English even in Korean.
- Five texts that said the wrong thing are fixed ("No room inside" when there is nothing to enter, three "Not possible").
- A test fails when a new refusal reason has no text.

## rewrite — Roster panel (2026-12-27)
- A tab on the left edge shows how many units the side has; it opens a list of every own unit (its map banner, name, men
  and state: ready, move left, moved, fired, done, overwatch, aboard, in building, suppressed / pinned / retreating) and
  its HQ and tier buildings (researching). A tap on a row selects it and brings it into view.
- Next unit now also brings the unit it picks into view.
- The list shows only the side playing: not during the computer's turn, never enemies. PC: L opens and closes it.

## rewrite — Skirmish setup options (2026-12-27)
- The skirmish setup asks for starting resources: Standard 600 MP / 10 munitions / 20 fuel, Reinforced 2000, Heavy 3500 or
  Total war 6000 MP, the larger ones with 60 munitions and fuel 7 % of the manpower (v214's four).
- Victory tickets 250 / 350 / 500 in victory-point mode; a round limit of none / 20 / 30 in annihilation mode (the rule
  was there, the screen never offered it).
- Fog of war on or off. Off: both sides see every hex; a concealed unit is still seen only up close, mines stay hidden,
  and direct fire still needs its own line of sight.
- The second side's one-time bonus has steppers for manpower, munitions and fuel (+40 / +10 / +0 by default).
- The defaults are the game as it was. The choices live in `data/balance` (economy.json, victory.json).

## rewrite — Machine guns and mortars left on the ground (2026-12-27)
- When the last man of an HMG or mortar team dies, its weapon stays on the hex, owned by nobody, as towed guns already
  did. It has CoH3's 180 HP and armour 60: rifles barely scratch it, an anti-tank gun destroys it. It leaves no wreck.
  A crew killed inside a building or a vehicle loses its weapon with it.
- Any side's infantry squad on or next to it picks it up with its action: an HMG takes 1 man, a mortar 2, as in CoH3,
  and it becomes the CoH3 capture version for that faction. The computer player picks up the ones it sees close by.
- The importer keeps the 10 CoH3 weapon entities of the 16 HMG and mortar teams (new entity category `weapons`).
- A dropped weapon is drawn set up where its crew fell, without the bomb or ammunition boxes the crew held.
- Fixed: a captured gun that becomes another faction's version (a US pack howitzer taken by the British) failed when
  recrewed through the command.

## rewrite — Craters from heavy shells (2026-12-27)
- Every shell of a heavy gun, a self-propelled gun or a rocket launcher digs a crater on the bare hex it lands on: light
  cover, and vehicles pay 2 to enter. Never on roads, water, soft sand, snow or mud. Mortars, light guns, assault guns
  and airbursts dig none.
- The painted ground shades a new crater in where it falls, so it looks like the map's own; another match on the same
  map repaints the ground clean.
- The importer marks the weapons CoH3 bursts in mid-air (`airburst`); 14 base weapon records gained it.

## rewrite — Mines on the map (2026-12-27)
- Mines that a map places are laid for their side when the match starts. They work like mines engineers lay: hidden
  from the enemy, they go off under the first enemy that steps on them, and engineers can sweep them. The skirmish map's
  two mines now count.

## rewrite — Grenades clear sandbags and wire (2026-12-27)
- Weapons use their CoH3 multipliers against the kind of object they hit. Hand grenades do × 3.75 to sandbags and
  × 2.5 to wire, rifle grenades × 2.5 to sandbags. Mortars do × 0.6 to houses and churches, and the AVRE's petard and
  the Sturmtiger's rocket do × 3. HQ and production buildings use CoH3's own building multipliers (grenades × 0.75).
  Sandbags and wire that units build count the same as the map's.
- Walls, hedges, fences, bridges and wrecks take damage as before.

## rewrite — The silent gun structures fire (2026-12-27)
- The goon gun pit fires its 4.2-inch mortar and its barrage (2 shells a turn, range 2–10). It was not counted as a mortar,
  so none of its guns came in. Its veteran airburst and delayed-fuze barrages come with it.
- The Hardpoint fires its quad 20 mm (range 6). CoH3 keeps that gun in the second slot of the Hardpoint's mount, so it was
  left out before.
- The 25-pdr howitzer pits (UK and Africa UK) fire an HE barrage: 2 shells every 2 turns over 7 hexes, range 3–15. CoH3
  runs this barrage in a state tree, so it is a designer override with 8 CoH3 shells, the count CoH3 gives for the same
  gun's base barrage. Their airburst, AP and creeping barrages are still to come.
- Every gun structure now fires. Garrison holds fire through their occupants, and the tunnels and the dead drop are
  logistics.

## rewrite — The Hardpoint, the tunnels and the dead drop (2026-12-27)
- The Hardpoint is the Sd.Kfz. 7/1's 2 cm Flakvierling 38 standing on its own base in a sangar, a ring of dry stone
  with two courses of sandbags on top, open behind, its gunner on the seat and two loaders beside; the guns turn over
  the wall. The Tunnel Hideout (both forms) is a dug entrance in a plank collar, steps down to a door frame set into
  the earth heaped over the gallery, the spoil heap beside; the Tunnel Network's is bigger, with two heaps and its
  stores. The Dead Drop Rendezvous is crates, jerrycans and four-gallon flimsies, the back half under a camouflage net
  on four poles. All 42 structures now have a look (structure batch 6). Look only: rules unchanged.

## rewrite — The Pantherturm and the Tourelle (2026-12-27)
- The Pantherturm is drawn as the Italian emplacements of the Hitler Line: the Panther's own turret, cupola and all, on
  its ring in an octagonal concrete roof flush with the ground. The Tourelle is the French fortress turret de 75 mm R
  modèle 1905, raised for firing: a steel drum 2.9 m across with two short 75 mm barrels, in its armoured collar and the
  fort's round concrete roof. Their turrets turn on their own, like a tank's. 37 of the 42 structures now have a look
  (structure batch 5). Look only: rules unchanged.

## rewrite — The 25-pounder and BL 5.5-inch in their pits (2026-12-27)
- Two new guns built in code from published data (no drawing traced): the QF 25-pounder Mk II on its round steel firing
  platform, with its box trail, shield and muzzle brake, and the BL 5.5-inch medium gun with its split trail, big tyres,
  shield and balancing presses. They draw the five British howitzer emplacements instead of discs, each manned by four
  Royal Artillery gunners in a sandbag ring (the 5.5-inch's wheels and trails out through it, like the Obice's). 35 of
  the 42 structures now have a look (structure batch 4). Look only: rules unchanged.

## rewrite — The German bunkers as Tobruks (2026-12-27)
- The eight German bunkers are drawn as Tobruks from the 1945 US handbook on German fortifications instead of discs: a
  concrete roof flush with the ground round a neck, entrance steps behind it. The bunker is bare; the MG 42 bunker and
  the German base defence carry an MG 42 on the neck's rail, its gunner's head and shoulders out; the command bunker a
  periscope and a frame aerial; the Luftwaffe relay point a 9 m crank mast on guy ropes; the mortar bunker and Siege Camp
  are an octagonal pit with a GrW 34 and two crew; the anti-tank bunker a PaK 40 and two crew behind a concrete parapet
  with a 65° embrasure. 30 of the 42 structures now have a look (structure batch 3). Look only: rules unchanged.
- Nothing under the ground casts a shadow any more (a pit's inside).

## rewrite — The Obice da 210/22 in its pit (2026-12-26)
- v214's 21 cm Obice da 210/22 is ported unchanged as a team weapon model and draws the German Obice emplacement instead
  of a disc: the gun set up on its firing base, its spade blades dug in, four gunners in Wehrmacht dress at the breech
  and handwheel, its trails and front wheels out through a sandbag horseshoe. It is an emplacement's gun only (no squad,
  no packed form; models schema and `pitOf` allow that). 22 of the 42 structures now have a look (structure batch 2).
  Look only: rules unchanged.

## rewrite — Base defences as MG nests (2026-12-26)
- The British and Afrikakorps base defences and the Afrikakorps HMG nest are drawn as their machine gun in a sandbagged
  nest with two gunners (a Vickers, an MG 34), like the US base defence, instead of discs: 21 of the 42 structures now
  have a look (structure batch 1, `docs/structure-model-plan.md`). Look only: rules unchanged.

## rewrite — The 88 in its pit (2026-12-26)
- A set-up gun stands in the middle of its gun pit: each form is drawn by its own middle (set up: the middle of what its
  pit holds, its low parts and crew; packed: its whole footprint). The 88 stands on the centre of its cross instead of
  1.7 m back; 15 other guns move 0.1–1.3 m forward in rings up to 0.8 m smaller, and the 2-pounder now fits its hex.
- The 88's three riflemen stand inside its ring; only the ends of its front and rear arms pass the bags, through the
  ring's front and back openings. Look only: rules unchanged.

## rewrite — Campaign 1, mission 1-1-2 "Ras el Medauar Heights" (2026-12-26)
- The second campaign mission: 1 May 1941, the south-west corner of the Tobruk perimeter. An assault group and an MG34
  go through two gaps the pioneers blew in the wire and take Posts R6 and R7 on Hill 209; the second star for losing no
  squad.
- Feldwebel Brück explains setting up and packing up the machine gun, suppressed and pinned troops, and closing in from
  crater to crater (Korean and English).
- Built on 20 December and kept back for a later review; added now as built, so it is not lost.

## rewrite — Gun pits that fit (2026-12-26)
- Big guns (anti-tank guns, Bofors, 88) no longer have sandbags running across their trails or under their crew: the ring
  opens where they pass, a horseshoe open behind.
- The 88 set up stands on its cross platform, its wheel bogies taken away, its outriggers out on their jacks.
- A gun or machine gun set up in a trench stands in the trench, without a pit of its own.

## rewrite — Emplacements in their pits (2026-12-26)
- Gun emplacements are no longer coloured discs: the mortar pit, machine-gun nests and fighting positions, the 17-pounder,
  Bofors, 20 mm Flak and 88 emplacements show their gun in a sandbagged pit, worked by two men (four on the 88).
- Infantry fighting positions and the German fighting nest show as a sandbagged pit.
- Bunkers, turrets, tunnels and howitzer pits are still discs until they get models.

## rewrite — Dunes are ground (2026-12-26)
- Dunes are no longer pale objects sitting on the sand: a dune hex is now rippled sand that rises into a soft ridge about
  a metre high, shaded like any slope. Men on it stand on the ridge. In winter the same hexes are snowdrifts.
- A dune still gives the same cover, sight and movement cost.

## rewrite — Sandbagged trenches and gun pits (2026-12-26)
- Each fire bay of a trench has a short run of sandbags on its outer edge; the bags in front of men in the trench hide
  their lower bodies.
- A machine gun, mortar or field gun that is set up now stands in a round pit ringed with sandbags, open at the back
  (and at the front for a long barrel). It goes away when the gun packs up.

## rewrite — Trenches with depth (2026-12-26)
- A trench is a cut in the ground about 1.4 m wide with earth thrown up on both sides; one inner wall catches the light
  and the other is in shadow, and the trench steps aside and back in fire bays.
- Trenches the engineers dig now look the same as the map's (they were a flat blob), and a lone trench hex shows its trench.
- Men standing in a trench line up along it, visible from the waist up.

## rewrite — Roads at real width (2026-12-21)
- Roads are as wide as real ones and drawn like v214's: in Italy and winter a 4.5 m gravel road with a dirt shoulder,
  edges, two wheel ruts and a pale crown; in the desert a 3.2 m track with two dark ruts and the sand showing through;
  streets 4.8 m with kerbs. Gravel and setts have a fine generated grain.
- Where road hexes lie two deep (Faymonville's crossroads) the road no longer draws a ladder of small loops.

## rewrite — No hex outlines on the ground (2026-12-21)
- The hex grid shows only while you choose an order (a unit selected, or deploying, attacking, using a skill); the rest of
  the time the map is plain land, as in v214.
- Trees, scrub, rocks and other props spread over their hex instead of clumping in its middle, so forests and scrubland
  no longer show a hex pattern.
- Capture points are marked by a ring instead of a hexagon; a building's owner shows as a soft tint under it instead of
  a hexagon.

## rewrite — One-hex victory points, buildings of two hexes or more (2026-12-21)
- A victory point is one hex. On skirmish, test32 and greybox the centre VP no longer spans two hexes: it sits on one
  hex beside the middle that is exactly as far from both HQs (skirmish 10,7; test32 16,10; greybox 9,7).
- Every building covers at least two hexes: the one-hex houses, the church and every one-hex tier site on skirmish, river,
  greybox, test32 and Faymonville took a free hex beside it (never a road, water, a point or a walled edge; mirrored on
  balanced maps). None had to be removed. The map build refuses a one-hex building.

## rewrite — Slopes instead of cliffs (2026-12-20)
- Hills are now smooth slopes about two hexes wide, shaded by the light from the left, instead of raised hexes with
  vertical cliff walls. Hill 209, the 1-1-1 knoll and Faymonville's ridges read as hills; men, guns, trees, walls,
  buildings and borders sit on the slope (a building on its lowest corner, so no side floats). Sight and high-ground
  rules still use the whole-number elevation.

## rewrite — Cover and buildings at the men's scale (2026-12-20)
- Walls, sandbags, fences, hedges and wire are 1.5× bigger along the same hex edges, so cover reaches a man's chest
  again; crates, drums, carts, tyres and hedgehogs grow too.
- Houses, the mosque, bases and capture masts stand 1.5× taller on the same hexes: storeys, doors and roofs fit the men.
  Bridges and the jetty, trees and rocks are unchanged.

## rewrite — Crews in open-topped vehicles, batch 2 (2026-12-20)
- 11 more show their crew: Sd.Kfz. 250, 250/3 and 250/7, the Sd.Kfz. 7/1 (its Flakvierling gunner turns with the guns),
  Sd.Kfz. 9, Archer, Nashorn, Crusader AA, both LRDG trucks and the CMP AA truck.

## rewrite — Crews in open-topped vehicles, batch 1 (2026-12-20)
- 19 open-topped vehicles now show their crew: drivers at the wheel, gunners at their guns, commanders with binoculars
  (Sd.Kfz. 251, Stuka zu Fuß and Stummel, M3 half-track family, M16, M18, M8 Scott, Wirbelwind, M7 Priest, Kangaroo,
  Marder III, Wespe, Hummel, Kettenkrad, jeep, M29). A turret's crew turns with the turret. Closed tanks and the
  roofed ambulances show none.

## rewrite — One human scale (2026-12-20)
- Every man on the map is the same size: guns and vehicles are now drawn 1.5× life size with their crews and riders, as
  squad soldiers already were. A tank or heavy gun may reach past its hex; the rules are unchanged.

## rewrite — No loose parts on the Italian tanks, Sturmtiger and Sd.Kfz. 254 (2026-12-20)
- Track links on the L6/40, M13/40, Semovente 75/18, P26/40, Sturmtiger and Sd.Kfz. 254 are pinned to each other, the
  Sturmtiger's wheels sit on axles from the hull, and the P26/40's spare-track frames and head lamps sit on the hull:
  every model is one connected piece.

## rewrite — Campaign 1, mission 1-1-3 "The Siege Line" (2026-12-20)
- Tobruk, May 1941: Afrikakorps holds the trench line before Hill 209 for 8 turns while Australian infantry probes and two
  waves with Matilda tanks come down the track. Keep both 50 mm anti-tank guns for the second star.
- Feldwebel Brück explains setting a gun up facing the track (it fires only inside its arc), the MG that keeps watch,
  a mortar barrage on hexes you cannot see, and why a Matilda has to be let close or hit from the side.
- The mortar starts set up in its pit; the guns and the MG are set up by the player.
- Fixed: a machine-gun or mortar team carrying its packed weapon no longer stops the battlefield from drawing.
- Mission 1-1-2 is built but held back for later.

## rewrite — Campaign 1, mission 1-1-1 "Fortress Perimeter Recon" (2026-12-20)
- The first campaign mission: Tobruk, April 1941. Afrikakorps scouts reach three observation points in front of the
  Red Line (the knoll, the wadi head, the dune crest) while Vickers posts and an Australian section hold behind the wire.
- New secondary objective "stay unseen": it fails the moment the enemy sees one of your units; kept to the win it counts
  for the second star, as a kept protect objective does.
- Feldwebel Brück explains moving with two taps, the cover shield, scrub and the tinted hexes you cannot see, and comments
  on each point reached (Korean and English).
- Campaign maps have their own kind and are not offered in skirmish.

## rewrite — Bailey bridges, jetties, olive groves and Faymonville dressed (2026-12-20)
- Italian and Ardennes rivers can carry an engineers' Bailey bridge as well as the stone one: olive steel truss panels over a
  plank roadway; a hit blows a panel out, a collapse drops the span into the river.
- Maps can place set dressing that no rule reads: plank jetties with rowboats, lamp posts, flower pots, carts, crate piles,
  cypresses and yard trees.
- Olive groves stand in straight rows that run on unbroken from hex to hex.
- Faymonville: v214's vine rows and orchard are back as vineyard and olive grove, the lake has a reedy marsh rim, the river
  banks by the old bridge are scree, and v214's carts, piles, lamps, pots, cypresses and the jetty are placed again.

## rewrite — Italian village houses (2026-12-20)
- Italian maps get real villages: plastered cottages and farmhouses under terracotta, a two-storey farmhouse with its outside
  stair, plank sheds and a boathouse, an open barn full of hay, a stone mill, a town house and a villa on a balustraded
  terrace with cypresses, and a village church with its bell tower. Ardennes villages use the same houses under snowy slate.
- Every house fills its own hexes, is holed when damaged (an open barn just loses roof tiles) and falls to rubble.

## rewrite — Shell bursts, splashes, dust and scorch (2026-12-19)
- A shot that lands throws up its ground: sand and earth in the desert and in Italy, snow over dark earth in winter, mud,
  and a white column with rings on water. Mortars and artillery burst big with a cloud and dark smoke, tank and AT guns
  smaller, machine guns and rifles kick little spurts; hits land near the target, misses around it.
- Explosions and flamethrowers leave scorch marks that stay on the map.
- Tanks and other vehicles raise dust (snow spray in winter) as they drive; men on foot do not.
- Men killed in a fight now stay lying where they fell after the playback ends.

## rewrite — Faction bases and capture masts (2026-12-19)
- Wehrmacht and US headquarters and production buildings stand on the map as v214's 3D models (concrete blockhouses
  with Balkenkreuze and camouflage nets; US tents with stars, a Quonset hut, a motor pool with an engine hoist, an
  arched tank depot); British ones are new: a Nissen hut HQ with a bell tent and aerial, a depot, a vehicle park.
- Each building is shrunk as a whole to fit its hexes, so it never spills onto a neighbour.
- Every capture point has a mast: a lattice tower in a sandbag ring for a victory point, a pole in a stone cairn for a
  resource point. In winter, snow lies on their tops and on the faction roofs.
- A burnt tent's poles now lean inward instead of out of its plot.

## rewrite — Buildings on the desert maps (2026-12-19)
- Desert maps show their buildings as 3D models instead of flat marks: mud-brick houses, whitewashed courtyard houses,
  two-storey arcade houses, a mosque, a tent HQ behind sandbags, a supply depot in stone sangars, a vehicle park under
  camouflage nets, and the stone arch bridge (one arch for a wadi, more for a river).
- A building at half HP or less shows a hole in the roof and scorched ground; a destroyed one is a low heap of wall
  stumps and rubble (a bridge drops into the water).
- A side's buildings stand on a plot tinted in its colour, so the colour no longer covers the model.
- Italy and winter maps keep their flat building marks until their own buildings come (later steps).

## rewrite — Walls, hedges, sandbags and wire on the map (2026-12-19)
- Walls, hedges, fences, sandbags and barbed wire stand on the map as 3D models along their lines instead of flat
  strokes: dry-stone walls with gate pillars, balustrades, terrace walls, sangars, mud-brick walls, palm-frond and wooden
  fences, hedges and tamarisk windbreaks, log walls in winter, concertina wire on pickets.
- A wall below half its HP shows a gap with the fallen stones beside it; a destroyed one leaves a low rubble ridge.
- Faymonville gets v214's village walls, balustrades, hedges and fences back (they are cover again).
- The map draws faster the first time: trees, rocks and lines are baked at the size the zoom needs.

## rewrite — Natural trees and a winter theatre (2026-12-19)
- Trees and bushes grow as branching limbs with leafy clumps instead of stacked balls: oaks, stone pines, olives,
  acacias, cypresses, fruit trees, spruce, broom, saltbush, camel thorn, bramble.
- New theatre: Ardennes winter. Snow fields with wind drifts and trodden patches, frozen ponds and marsh, slush roads,
  snow-laden spruce and bare beech, snowdrifts; snow lies on the tops of rocks, crates and hedgehogs.

## rewrite — Trees, rocks and scrub on the map (2026-12-19)
- Forests, rocks, scrub, dunes, scree, olive groves, vineyards, rubble, debris and tank traps stand on the map as 3D
  models instead of round marks: date palms and acacias in North Africa; oak, pine, cypress and fruit trees, broom and
  grass tufts in Italy; camel thorn, saltbush, sand dunes, fuel drums, crates, tyres, carts, hay and
  steel hedgehogs. Each hex gets its own seeded mix, the same every game. Units are always drawn on top of them.

## rewrite — New terrain types and the v214 ground painter (2026-12-18)
- New terrain: hardpan, wadi (dry streambed), mud and marsh grounds; scree, olive grove and vineyard objects, with their
  own cover and move costs (SPEC terrain line; design values).
- The ground is painted the way v214 painted it, now for a map that turns: organic borders with soft edges, dry patches
  in grass, field furrows, sand ripples, mud with puddles, vine rows, a dark forest floor, rippled water with lit and
  shaded banks, and finer grain (up to 32 px per hex radius).
- Faymonville is an Italy map; `docs/terrain-asset-plan.md` §8 compares it with v214's Faymonville.

## rewrite — Ground patches, craters and tyre tracks (2026-12-18)
- The painted ground gets soft patches of the neighbouring ground (sand, hardpan, scrub in North Africa; grass and
  fields in Italy) that hide the hex grid, round craters with a light rim on crater hexes, and faint vehicle tracks
  over open land. Same map, same marks; they change nothing in play.

## rewrite — Roads and trenches on the painted ground (2026-12-18)
- Roads, town streets and trenches run as smooth curves through the hexes, meeting their neighbours at the middle of
  each shared edge: straight, bending, joining at junctions, ending at the hex centre, running off the map edge and over
  bridges. A desert track shows dark edges and two ruts; a trench a dark cut in its spoil.
- A road is painted on the ground around it (sand on sand, hardpan on hardpan).

## rewrite — Painted ground (2026-12-18)
- The map ground is painted as continuous land in the theatre's colours (sand, hardpan, sea, wadi water, fields) with
  soft, irregular borders and a slow tint over the whole map, instead of grey hexes; it stays seamless at every turn and
  zoom. Raised ground shows as terraces with dark cliff faces; the hex grid is a faint overlay.
- Forests, rocks, scrub and the like are soft round marks and buildings flat footprints until their models come.

## rewrite — Terrain art rules and data form (2026-12-18)
- Plan for map art (`docs/terrain-asset-plan.md`): ground painted as continuous regions (the map keeps turning), roads
  and water drawn from the hex edges, flat decals, 3D code-mesh props, lines and structures with damaged and ruined
  states; ~45 v214 map models (Italian village houses, trees, walls, stone bridge, masts, Wehrmacht and US buildings)
  chosen to port unchanged or adapt for the desert. Burning Bridges' map art studied for structure only.
- Every terrain id has a look per theatre in `data/art/terrain.json` (North Africa, Italy), checked for coverage, the
  ground value band and the maps' use. Map preview tool: `node tools/maps/preview.js <map>`.

## rewrite — Delayed barrages (2026-12-18)
- Mortar, light gun, self-propelled and heavy howitzer barrages land at the start of the firing side's next turn, on an
  area both sides see (red hatched hexes); the shells land even if the gun is destroyed or moves meanwhile. Rocket
  volleys, assault guns, grenades and normal fire still land at once (`data/balance/indirect.json` `delayed`).
- Fix: a gun whose crew dies on a mine while moving no longer ends up with negative move points.
- The computer player prefers delayed barrages on targets that stay put (set-up guns, garrisons, structures): one at
  a target that can walk away counts half (`data/balance/ai.json` `attack.delayed_factor`).

## rewrite — British Priest barrage (2026-12-18)
- The British (North Africa) Priest fires its 25-pdr barrage: 6 CoH3 shells, converted to the turn cadence like the
  other barrages. CoH3 runs this ability in a state tree, so it is a designer override (`data/units/british/priest_africa_uk`).
- New check: every vehicle and team weapon outside the logistics role can fire.

## rewrite — Infantry art phase C: knit caps and berets (2026-12-18)
- Scouts and the SSF wear wool knit caps, commandos the cap comforter; the commando LMG team and the Special Service
  Brigade green berets, Polish lancers black berets. The SSF and SSB lose their helmet nets: the soft cap tells them apart.
- A squad type can wear a cap of its own in its own colour (`data/art/infantry.json` `squads`: `cap`, `cap_colour`).

## rewrite — Infantry art phase C: airborne and MG crew gear (2026-12-17)
- US paratroopers and pathfinders carry the M1936 field bag high on the back instead of the pack, and an M3 knife tied
  to the right leg; pathfinders a signal panel roll on top of the bag.
- German and Afrikakorps MG crews wear two machine-gun belts crossed over the chest.

## rewrite — Infantry art phase C: class gear, first batch (2026-12-17)
- Engineers, pioneers and sappers carry a pick-mattock and a T-handle shovel crossed on the back instead of the pack.
- Stormtroopers carry four Model 24 stick grenades behind the belt; assault engineers and Rangers wear the US assault
  vest's chest pockets.

## rewrite — Infantry art phase C: most-squads gear (2026-12-17)
- Every belt carries a canteen and a bayonet: US M1910 canteen and M1 bayonet; German M31 canteen, S84/98 bayonet in its
  frog over the short shovel on the left hip; British 37 pattern water bottle and No. 4 spike bayonet. The canteen left the
  pack, radio and rocket-bag kits for the belts.
- Officers carry a holster, a map case and binoculars on a neck strap (`officer` kit); observers and scouts binoculars and
  no pack. Outfits have a `leather` paint (US russet, German black, Afrikakorps brown, British web).

## rewrite — Vehicles phase 2, mine sweeping, held tools (2026-12-12)
- 16 vehicle models with no v214 builder, drawn from published data and measurements on the user's reference renders
  (numbers only): Matilda II, Humber Mk III, Dingo Mk II, Bishop, CMP 15cwt (truck, ambulance, quad AA; also tows the
  Pheasant), Sd.Kfz. 250 /1, /3, /7, /9, Sd.Kfz. 7, 7/1, 9, 254, R75 with sidecar (`blueprint-vehicles.js`).
- A squad clearing a mine shows one man sweeping with a mine detector; leaders at rest hold real binoculars (held
  tools are small-arms models of class U).
- Sprites are shaded in floats and clamped once after the ambient occlusion: bright sand faces in shade no longer turn
  pale green.
- Face texel tint rule covered by a test (blue cast, blown-out highlight, iris).

## rewrite — Infantry art: helmet fit, joint weights, stricter checks (2026-12-13)
- Headgear grows across and front to back with the head but keeps its height, so a wide head no longer pulls the rim over the eyes.
- Fits blend the weights where the chest, collarbone, upper and lower arm meet (fewer sleeve slivers in the rifle pose).
- `tools/cod/check-local.js` also finds slivers from 5 cm and triangles the pose turns inside out; a body fails where it is worse
  than the committed figure in the same pose (the rifle grip folds the shared hands the same way on every figure).
- One US body (no US desert soldier in the packs; in Tunisia the US wore the same wool and M41 jacket).
- Faces are tinted by the median of their skin, as the bare limbs are; British battledress webbing and pouches darker.
- Port arms (ready, rifle class): the rifle 3 cm further from the chest with the muzzle tilted off the face (its shadow no
  longer blots the helmet), the firing hand 5 cm back on the wrist of the stock (a hand's `slide`), the support palm under
  the fore-end; kneeling keeps the old hold, where the firing forearm would lie on the raised thigh.
- Local figures: sleeves end at the wrist joint (they covered the reference hands); face texels take most of their hue
  from the skin base and a narrower brightness range (baked highlights and grey stubble came out white or pale blue under
  the skin tone); German black leather lifted to a dark worn black.

## rewrite — Infantry art: one base body per climate, faces per faction (2026-12-13)
- Each faction has one local base body per climate (US temperate and desert, German temperate and desert, British
  temperate and desert); outfits name them by climate. The German greatcoat is held back until it passes the checks.
- Each faction has a pool of three faces; squad mates step through bodies and faces from an offset of the unit id, so
  neighbours and portraits differ. A face worn on another man's body is moved onto that body's head.
- `tools/cod/build-local.js` builds the bodies and the face donors (head only) from the fits; `tools/cod/check-local.js`
  checks every body (weights, stretch in the ready pose, parts far from their bone) and every face (no gap above the
  collar) before any render. `fit.py` picks a pack's soldier by position; `zones.js` keeps only skin-coloured bare skin
  on the limbs and puts the Head bone under the face; head girth is measured on the head alone.
- British battledress trousers are the blouse's wool; US and British webbing a step darker; the Afrikakorps helmet less yellow.

## rewrite — Infantry art phase A: local base figures, materials, gear fit (2026-12-12)
- A local build can dress soldiers on a base figure of its own (`data/art/local/`, git-ignored, never in the Pages
  build): an outfit names its `base`, and without that figure it falls back to the committed one.
- Cloth zones have materials (wool, twill, smock, canvas, leather, knit, skin) that set sheen, weave noise, ground dirt
  and how strongly the fold shade shows; a wear colour can name its own (`#hex/twill`, `@pattern/smock`).
- Gear and headgear are moved to sit on any figure: figures carry their girth (surface distance around the torso and
  skull), and placements move by the difference to the committed figure.
- Tools: `tools/cod/fit.py` (Blender: fits a captured soldier to our skeleton) and `tools/cod/zones.js` (zones it into
  the uniform and boots layout, with the body's hands); `tools/import-figure.js` measures girth and takes `--centre`,
  `--kit`, `--licence`.

## rewrite — British Stuart and Grant models (2026-12-12)
- The British Stuart and Grant have tank models (for now the American M5A1 Stuart and M3 Lee, turrets turning on their own).

## rewrite — Afrikakorps Panzer III and 8-Rad models (2026-12-12)
- The Panzer III L (also the Flammpanzer III) and the 8-Rad armoured car (also the command 8-Rad) have their own models,
  turrets turning on their own.

## rewrite — Wehrmacht vehicle models (2026-12-12)
- Every produced Wehrmacht vehicle except the Sturmtiger now has its own model: Tiger I, Panther, command Panzer IV,
  Brummbär, Wirbelwind, StuG III G (also the StuG D and Jagdpanzer IV squads), Marder III M, Wespe, Hummel (also the
  Nashorn), Bergepanther, 251 half-track (also the flame half-track), 251/9 Stummel, 251/8 ambulance, 221 scout car,
  Borgward Wanze, Opel Blitz trucks and ambulance, Kettenkrad.
- Afrikakorps vehicles of the same types use them in desert paint: Tigers, command Panzer IV, StuG D, Marder, Walking
  Stuka, trucks. The Tiger, Panther, command Panzer IV, Wirbelwind and 221 turrets turn on their own.

## rewrite — US vehicle models (2026-12-12)
- Every US vehicle except the Sherman variants now has its own model instead of a plain disc: M24 Chaffee, M31 recovery
  vehicle, jeep, M29 Weasel, M3 half-track (also the assault carrier), M3 75 mm gun carriage, M16 quad .50, M3 medical
  half-track (also the ambulance), M18 Hellcat, M8 Scott, M8 Greyhound and M7 Priest (also the British M7B1 and the
  Priest Kangaroo). The Chaffee, Hellcat and Greyhound turrets and the M16 quad mount turn on their own.

## rewrite — three doctrines for Afrikakorps and British; Rangers; LG 40 drop (2026-12-11)
- Afrikakorps: Italian Airborne joins Italian Infantry. British: Polish Cavalry joins Armoured.
- Rangers are built only with the US Infantry doctrine; Riflemen can no longer become Rangers.
- The Luftwaffe doctrine adds the LG 40 recoilless gun, dropped by air on any free hex of the map (like the Fallschirmjäger).

## rewrite — upgrades are base, four doctrines per faction (2026-12-11)
- Unit upgrades CoH3 tied to battlegroups are now open to everyone from the start: conversions (Riflemen → Rangers,
  M1919 → M2HB, Pioneers → Sturmpioneers, Tiger → Tiger Ace …), weapon kits and unit abilities. Rangers, Pathfinders and
  the other conversion results are made only by upgrading, never built.
- Four doctrines per faction: US Heavy Weapons removed; Siege joins Wehrmacht Mechanized, Subterfuge joins Afrikakorps
  Armoured, Canadian Shock joins Commonwealth Defence.

## rewrite — five doctrines per faction (2026-12-11)
- Each faction now picks from five doctrines (was 8–9): related CoH3 battlegroups are merged, so a doctrine brings all
  their units and abilities. See SPEC for the list.
- The US French, Brazilian and Partisans battlegroups are removed with their squads; the Priests join Mechanized.
- Fallschirmjäger and Fallschirmpioniere come with the Luftwaffe doctrine. The Command Panzer II and the British captured
  German vehicles are removed.

## rewrite — fewer duplicate units (2026-12-11)
- Removed duplicate and unnamed units: US second bulldozer Sherman, extra trucks and medical truck, the partisan squads;
  German 222 specialist and tank-hunter Panzergrenadiers; British flatbed and Australian trucks, the unnamed T1 squads,
  commando Vickers, Marmon-Herrington and Valentine.
- Afrikakorps' Stuka and 88 half-tracks are built only in the Heavy Weapon Kompanie.

## rewrite — base units and battlegroup units (2026-12-11)
- Units CoH3 builds only after a battlegroup is picked (Easy 8, Whizbang, Panther, Nashorn, Sturmtiger, Churchills,
  Firefly, P26/40, M13/40 …) now need that doctrine; they were available from the start.
- The M5 Stuart and Stuart "Blade" (CoH3 campaign only) are no longer produced.

## rewrite — healing, fortifications, blind fire, bridges (2026-12-11)
- At the start of your turn, squads and team weapons not in combat heal near your HQ (+20 HP) and medical vehicles (+15 HP
  each, within 3 hexes; at most 20 % of full health a turn).
- Units with them on their build menu place sandbags, barbed wire, tank traps and mines 1–2 hexes away. Enemies never see
  your mines; stepping on one wounds the squad or damages the vehicle and stops the move.
- Mortars and other indirect guns can fire at hexes nobody sees: they scatter more and hit less.
- The computer now repairs its damaged vehicles.
- Bridges: only explosives destroy them, taking everyone on them down; engineers of either side rebuild them. New map
  River Crossing: two bridges and a ford.

## rewrite — repair, range on long press, smooth sector lines (2026-12-11)
- Engineers, pioneers, sappers and recovery vehicles can repair a damaged own vehicle next to them (a wrench tile in the
  tray). A repair fixes one critical (engine, gun, tracks) first, otherwise restores part of its health. Until your next
  turn the repaired vehicle is easier to hit and takes double damage.
- Weapon upgrades can now be bought while the squad is in combat.
- A long press on any unit, yours or a seen enemy, also shows how far it can shoot.
- Sector borders are straight lines between sectors instead of hex outlines; a side's territory is outlined in its colour.

## rewrite — territory, panning, engineers, infantry size (2026-12-11)
- The map is divided into sectors, one per HQ and per resource point, as in the old game. Lines mark the sectors; a
  captured sector is outlined in its side's colour. Resource points pay only while their sector links back to your HQ
  through your own sectors (the old supply rule, now on every map).
- Capture and territory colours are always blue for the side that moves first and red for the other. Faction colours
  (banners) can still be changed.
- Drag the map with one finger or the mouse to move the view.
- Engineers' Construction tray now lists your tier sites and destroyed buildings, with the reason when work cannot start
  yet; the first tap shows the site, the second starts building.
- Infantry soldiers are drawn 1.5 times larger.

## rewrite — playtest fixes (2026-12-11)
- Units a mission brings in during your turn can act at once.
- Team weapons no longer set up by themselves at the end of the turn: set them up with Emplace.
- Rotating points a vehicle or team weapon at any angle, not only six directions; the hexes inside its firing arc and range
  are tinted as its attack range.
- A moving unit that spots an enemy it had not seen stops there, keeps its remaining moves and waits for orders.
- Selecting a unit also outlines in red the enemies it can attack.
- A tap off the map, or on a hex the unit cannot use, cancels the current action, then the selection.
- The attack preview no longer blocks taps on the target under it.
- While turning a unit only its firing arc shows; the move tiles and target outlines no longer stay on screen.
- Sound effects (shots, explosions, spotted enemies, new units, ranks, captures, turn start, taps) with a volume setting,
  and a full-screen button in the top bar.
- When an order is refused, the message is now plain text in your language ("Out of range", "사격 각도 밖") instead of
  an internal code.

## rewrite — holding an area is contested (2026-12-10)
- A "hold the area" objective is now lost only when the enemy stands in the area and none of your units do; one enemy
  squad stepping into the village edge while your squads are still there no longer loses the mission.

## rewrite — veterancy by unit class (2026-12-10)
- Veteran units of the same class now gain the same bonuses, and each class gains what it is good at: machine guns
  suppress harder, AT guns and tank destroyers penetrate and reach further, mortars and artillery scatter less and
  barrage more often, tanks gain armour and health, light vehicles see and move further, engineers build and capture
  faster, snipers are harder to hit and spot further.
- Veterancy now also improves penetration, armour, scatter, blast, sight, detection, speed, ability cooldowns and costs,
  capture and building speed.
- No class gains more than about a third in combat value at rank 3; heavy tanks gain a little less armour than in the
  first tuning.

## rewrite — veteran units get their full veterancy bonuses (2026-12-10)
- Veteran units now gain the health, damage, damage resistance, suppression and range bonuses Company of Heroes 3 gives
  them; before, only accuracy and rate of fire changed.
- The US Barracks costs 100 manpower and the Wehrmacht Infanterie Kompanie 100 manpower, following the latest game patch.

## rewrite — mortar teams and machine guns are equal across factions (2026-12-09)
- The 81 mm mortar teams of every faction now gain the same veterancy bonuses and carry the same barrages.
- Veteran mortars no longer fire dozens of shells a turn.
- The American .30 cal machine gun now matches the other factions' heavy machine guns, and all four gain the same
  veterancy bonuses.
- Afrikakorps Panzergrenadiers cost 270 manpower (was 300), in line with the other factions' rifle squads.

## rewrite — mortar shells no longer kill a soldier every time (2026-12-08)
- A mortar or artillery shell that lands among a squad now hurts it by its blast, as in Company of Heroes 3, instead of
  always killing one soldier outright. Shells still hit vehicles they land on.

## rewrite — the computer varies its openings (2026-12-08)
- The computer opponent no longer builds the same units in the same order every game: each match plays a slightly
  different opening.

## rewrite — the old maps can build an army (2026-12-08)
- On the Skirmish and Faymonville maps the engineers can now build the tier buildings (barracks, support, motor pool,
  tank depot) like on the other maps; before, those maps only let you make units from the HQ.

## rewrite — balanced and historical maps (2026-12-07)
- Every map is now marked balanced (the same for both sides) or historical (a real, uneven layout). The skirmish setup
  lists the balanced maps first and Faymonville under its own "Historical — uneven sides" heading.
- The data build refuses a balanced map that is not the same for both sides, and the AI balance runs refuse
  historical maps.

## rewrite — the small skirmish map is fair to both sides (2026-12-07)
- The old "skirmish" map is now the same for both sides when turned around: the HQs, buildings, deployment areas and the
  road match, and the middle victory point is centred between them. Faymonville keeps its real, uneven layout.

## rewrite — one hit rule for artillery (2026-12-07)
- Every gun that hits by scatter (mortars, howitzers, the Stummel, the Scott, rocket launchers) now uses one rule: it hits
  when the game's own accuracy roll hits, or when a missed shell still lands on the target hex. Before, the Stummel and
  the Scott hit 3–5 % of the time while the same-calibre mortars and howitzers hit up to 100 %; now they hit like them.

## rewrite — guns sit in the middle of their hex (2026-12-07)
- A gun and its crew are now drawn around the middle of the whole group, not around the gun's wheels, so the men at the
  end of a long trail no longer stand in the next hex. The longest guns (17-pounder, 3-inch, 88) are still a little
  longer than a hex, as the real guns are over 7 m long.

## rewrite — the 2-pounder gets its own model (2026-12-06)
- The British 2-pounder is now drawn as itself: set up, it stands on its three-legged platform with the wheels off;
  on the move it rides its two wheels with the rear leg as the trail, lifted by two men at the handspike. It used to be
  a shrunken 57 mm gun. No unit borrows another unit's model any more.

## rewrite — the British mortars get their own models (2026-12-06)
- The British 3-inch mortar is now drawn as itself (rectangular base plate, bipod with its chain), carried on the
  shoulder like the other mortars.
- The heavy 4.2-inch mortar has its own big model: a round base plate and a long tube; its loader stands to drop the
  bomb in. On the move it rides its two-wheeled cart, pushed by two men at the handle.

## rewrite — the Cannone da 105/28 gets its own model (2026-12-06)
- The Italian 105 mm gun is now drawn as itself: big wooden spoked wheels, a single box trail, a flat shield and a plain
  barrel over its long recoil sleigh. It used to borrow the American 105 mm howitzer, which no unit uses any more and is
  gone.

## rewrite — Pak 43 removed; Pak 38 shield clear of its wheels (2026-12-06)
- The Pak 43 is gone from the German roster: it is not a unit in CoH3 (only a leftover record in its files), so it can
  no longer be fielded, and its model is gone too.
- The Pak 38's shield no longer cuts into its wheels: its outer parts start above the tyres.

## rewrite — the Pak 43 gets its own model (2026-12-06)
- The German 8.8 cm Pak 43 is now drawn as itself: set up, it sits low on its cross-shaped base on the ground behind a
  wide sloped shield, with the very long barrel and its muzzle brake; on the move it rides the same two carts as the
  88 Flak. It used to borrow the Flak 36. The two men laying it hold its handwheels.

## rewrite — the Pak 38 gets its own model (2026-12-06)
- The Afrika Korps 5 cm Pak 38 is now drawn as itself: a curved double shield, pressed disc wheels, light trails and
  the long thin barrel with a small muzzle brake. It used to be a scaled-down Pak 40. Its crew lift the low trails
  with bent knees.

## rewrite — no ammunition belts on the machine guns (2026-12-06)
- The machine guns no longer show a belt of linked rounds running into the gun (M1919, Vickers, M2HB, MG 42, MG 34);
  their ammunition boxes stay.

## rewrite — the MG 34 gets its own model (2026-12-06)
- The Afrika Korps MG 34 is now drawn as itself on the same Lafette tripod as the MG 42: a round barrel jacket with
  rows of holes, a conical muzzle booster, a round receiver and a solid butt stock. It used to borrow the MG 42.

## rewrite — the Vickers gets its own model (2026-12-06)
- The British Vickers machine gun is now drawn as itself: the fluted water jacket with its muzzle booster, the spade
  grips the seated gunner holds, a tripod with one front and two rear legs, the belt box beside it and the condenser hose
  running to its can on the ground. It used to borrow the American .30 cal.

## rewrite — the 17-pounder gets its own model (2026-12-06)
- The British 17-pounder is now drawn as itself: the long L/55 barrel with its double-baffle muzzle brake, the double
  shield reaching over the wheels and the long split trails. It used to borrow the American 3-inch gun. Four men move
  it, as the other heavy guns.

## rewrite — each gun drawn at its own barrel length (2026-12-06)
- A gun that borrows another weapon's model is now drawn at its own size, scaled by its barrel length (CoH3): the
  17-pounder is bigger than the 3-inch, the 2-pounder and Pak 38 smaller than the gun they borrow, the Cannone da 105
  longer than the 105 mm. Its crew stand and hold it at the scaled spots; men at a low trail bend their knees.

## rewrite — gun crews hold the guns they move (2026-12-06)
- The men moving a towed gun now hold it: their hands are on the trail ends, the towbar or the wheels instead of in the
  air in front of them. Low trails are lifted with bent knees.

## rewrite — the le.IG 18 gets its own model (2026-12-06)
- The German 7.5 cm infantry gun is now drawn as itself: a single box trail, spoked wheels, a small flat shield and the
  short barrel in its square breech block. It used to borrow the American 75 mm pack howitzer.

## rewrite — the Bofors gets its own model (2026-12-06)
- The British Bofors 40 mm is now drawn as itself: a four-wheeled carriage with its outriggers and jacks out when set up,
  two layers seated at the handwheels, and the coned flash hider. It used to borrow the German 2 cm Flak 38.

## rewrite — the computer captures and tows guns (2026-12-06)
- The computer's squads now walk to a crewless gun they see close by and capture it.
- The computer's heavy guns are packed up and towed by its trucks and half-tracks, and unloaded near the front.

## rewrite — captured guns, folded machine-gun tripods (2026-12-06)
- A captured gun becomes the capturing side's version of it (a British crew turns a 17-pounder into the Pheasant);
  a captured Pak 43 stays a Pak 43 for every side.
- Machine guns are carried with their tripod legs folded instead of hanging open.

## rewrite — gun crews stay in their hex (2026-12-06)
- The guards behind the 57 mm, 3-inch, Pak 40 and 88 now stand at the gun's rear quarter instead of in the next hex.
- The mortar is carried with its bipod hanging clear of the man carrying it.

## rewrite — guns left behind, captured by two men, towed by any truck (2026-12-06)
- A gun that loses its crew while falling back is left behind without a crew; the survivors keep running. Anyone can
  shoot the empty gun or capture it.
- Capturing a gun now takes two men from the squad (three for a few guns); the rest of the squad carries on and can be
  reinforced back to full strength.
- Every towed gun can now ride on a truck or half-track: a light gun takes one place, a heavy gun two.

## rewrite — heavy guns are towed (2026-12-06)
- The 88 mm guns, the 105 mm howitzer, the 3-inch gun and the 17-pounder can no longer be moved by their crews: pack
  them up and load them onto a truck or half-track, where they take two places.
- A gun with fewer than two crew left can no longer retreat; one that loses its crew while falling back stops where it is.
- The 88 is now worked by four men.

## rewrite — moving guns (2026-12-06)
- Towed guns are now moved with their trails open: the crew lift the trail ends and the barrel dips slightly forward.
- A light gun is moved by two men, one on each trail; a heavy gun (105 mm howitzer, 3-inch gun, 88) by four, two at
  the trails and two at the wheels.
- A team weapon with fewer than two crew left cannot move or pack up; it stays where it is.

## rewrite — gun crews guard their guns (2026-12-06)
- Two men now work an anti-tank gun, machine gun or mortar (four on a howitzer); the others stand or kneel around it as
  guards, rifles ready, facing outward.
- Two men push an anti-tank gun by its trail (four on a howitzer) while the rest guard its flanks and lead the way.

## rewrite — gun crews at work and on the move (2026-12-06)
- Gun crews now man their guns in their own positions: the layer at the sight, loaders at the breech or the mortar
  muzzle, machine gunners behind the gun with a belt feeder, the Flak 38 gunner in his seat.
- A gun being moved is pushed by its crew at the wheels and the trail; a machine gun or mortar is carried on a man's
  shoulder while the others follow with their weapons.

## rewrite — team weapons on the map (2026-12-06)
- Machine guns, mortars, anti-tank guns, howitzers and flak guns now appear as their guns (the models of v214) with the
  crew kneeling around them; a gun that is not set up is shown packed for travel. Crewmen who fall lie at their gun.
- Some guns borrow a close model until they get their own (6-pounder, 17-pounder, Vickers, MG 34, Pak 38, Pak 43,
  Bofors, le.IG 18, Cannone da 105, British mortars).

## rewrite — soldiers at work and falling (2026-12-06)
- Engineers kneel at work on the map while they build, rebuild a building or clear a wreck.
- A killed soldier now falls before he lies on the ground.

## rewrite — Fallschirmjäger bandolier (2026-12-06)
- Fallschirmjäger and Fallschirmpioneers wear the paratroopers' ammunition bandolier: a band round the neck with six
  pockets down each side of the chest.

## rewrite — faction-coloured helmets and belt webbing (2026-12-06)
- Snipers and observers wear their faction's helmet again, with a grey band, instead of a whole pale helmet.
- Every soldier now wears his army's webbing: US cartridge belt pockets, German black leather ammunition pouches,
  British chest pouches.

## rewrite — grey and brown instead of green on snipers' helmets (2026-12-06)
- Snipers, observers and scouts now wear grey helmets or bands (British camouflage grey), or service brown on desert
  uniforms, instead of green. Officer white and the airborne sand now match British Standard paint colours.

## rewrite — camouflage colours and smocks (2026-12-06)
- Special-squad helmet bands now use colours taken from WWII camouflage: brick red, orange tan, ochre, leaf green and
  sand, plus white for officers. The pale pink, sky-blue and purple tones are gone.
- Fallschirmjäger, Fallschirmpioneers, Guastatori, Folgore and commandos now wear camouflage smocks (splinter, marsh,
  telo mimetico and Denison patterns).
- Goggles on the helmet have rubber cups, metal rims, glass lenses and a strap round the helmet.

## rewrite — special squads told apart by their kit (2026-12-06)
- Stormtroopers and the German sniper wear a splinter-camouflage smock printed from a scan of a real wartime pattern.
- Assault engineers, Sturmpioneers, pathfinders and the DAK assault squads wear goggles on the helmet; paratroopers,
  commandos, SSB and snipers have netted helmets.

## rewrite — special squads stand out by colour (2026-12-05)
- Special squads now wear a bright colour on their helmets or caps and armbands, taken from their CoH3 icons where
  possible: Guards blue, commandos red, Rangers orange, Fallschirmjäger sky blue, officers cream, snipers green, tank
  hunters yellow, and so on. Line infantry keeps the plain faction look, so the specialists stand out at a glance.

## rewrite — special squads marked in military colours (2026-12-06)
- Special squads wear a muted military colour (chalk, brick, maroon, slate, rust, sage or brass) on a helmet band, or
  on the whole helmet for snipers, observers and Fallschirmjäger, and on their armbands. Light shades on dark
  uniforms, dark shades on desert ones.

## rewrite — special squad colours removed (2026-12-05)
- The bright helmet and armband colours of special squads are gone; soldiers wear their faction's uniform colours only.
  A muted military palette is planned instead (`docs/squad-colour-plan.md`).

## rewrite — squad leader portraits (2026-12-05)
- Opening a unit card now shows a head-and-shoulders portrait of the squad leader, dressed and armed as on the map
  (for a gun, its first crewman), on the card's plate with the side colour beneath it.

## rewrite — faster soldier drawing (2026-12-05)
- A battle with soldiers opens about four times faster (test32: 0.9 s instead of 4.1 s), and the game no longer stalls
  when a squad shows a new pose: new poses are prepared a little each frame, and a soldier keeps his previous pose for
  a moment until the new one is ready.

## rewrite — squads spread out naturally and use every pose (2026-12-05)
- A squad's layout now depends on how many men it has: a pair, a triangle or echelon, a diamond or box, a wedge or
  a staggered line, with uneven spacing and a slight turn, so no two squads stand quite alike.
- A soldier throws the squad's grenades, men run when retreating, flinch when a hit lands on them, and some squad
  leaders scan with binoculars while waiting. Hip-fire, running, flinching and binoculars got variations too.

## rewrite — soldiers in a squad no longer move as clones (2026-12-05)
- Each man now has his own way of standing: at rest some stand, some kneel, some hold the rifle at low ready; when
  firing some kneel and some stand; crouching, prone and fallen men vary too. A man keeps his stance, so a squad
  looks the same every time you see it.

## rewrite — soldiers aim, walk and fall (2026-12-05)
- Soldiers raise their rifles while their squad fires (kneeling when suppressed, lying down when pinned) and walk
  when the squad moves. A man hit by a shot stays on his feet until the shot lands, then falls and is left lying
  where he died; the last 60 casualties stay on the map.

## rewrite — soldiers on the map (2026-12-05)
- Infantry squads now show as their soldiers instead of a disc: one man per living member in a loose wedge on the hex,
  each in his faction's uniform and kit, holding the weapon he actually fires (a BAR upgrade goes to one man). Lose a
  man and one figure disappears; the others keep their places. Suppressed squads crouch, pinned squads go prone.

## rewrite — no more floating gun parts (2026-12-05)
- Every gun is now one solid piece: scopes sit on their mounts, the Bren's carrying handle clamps to the barrel, the
  PIAT's sight and monopod are fixed to the body, and stray bits from slings and shadows are gone. Thin parts no
  longer swell into black blocks (Breda, M1919A6 receivers). Checked against the photos: the Carcano gets its bolt,
  magazine housing, sights and bands, the GrB 39 its receiver and stock hidden under the sling, the Johnson its bipod,
  A-frame front sight and side magazine, the Boys its muzzle brake and metal butt.

## rewrite — guns shaped like the real ones (2026-12-05)
- Every rifle, SMG, machine gun, AT rifle and launcher is remade from a side photo of the real weapon: true stock
  drop, receivers, sights, round barrels, gas tubes, magazines and bipods instead of stacked boxes. The scoped
  Springfield is now the M1C Garand, the Carcano the full-length M1891, the Thompson the M1928; the Bren, Bazooka,
  PIAT and flamethrowers are shaped by hand to real sizes.

## rewrite — soldiers' weapons (2026-12-05)
- 33 real weapons modelled to size (Garand, Kar98k, Lee-Enfield, Thompson, MP 40, StG 44, BAR, Bren, MG 34, Boys,
  Bazooka, Panzerschreck, PIAT, pistols, flamethrowers and more), each squad's weapon matched to one, held in both
  hands in every pose.

## rewrite — elbows bend the right way (2026-12-05)
- Throwing a grenade no longer bends the arm backward: elbows and knees now bend only as real joints do, and the
  thrower holds a grenade through the wind-up, release and follow-through.

## rewrite — soldiers walk, run, throw and work (2026-12-05)
- New poses: a four-step walk and run (rifle at port arms, leaning in to run), a three-step grenade throw, kneeling
  work for building and repairing, an officer pointing, a scout with binoculars, an engineer sweeping for mines, a
  flinch when hit and a two-step fall that ends on the casualty.

## rewrite — arms posed like real soldiers (2026-12-05)
- Arms are a little longer (real proportions), so a rifleman's front elbow bends and sits under the rifle instead of
  reaching out straight; the head rests on the stock, elbows stay close, free arms hang at the sides.
- The ready pose holds the rifle across the chest, muzzle up, as wargame miniatures advance.

## rewrite — soldiers take combat poses (2026-12-05)
- Soldiers can stand at the ready, aim standing, kneeling or lying down, fire from the hip, crouch under fire, lie flat
  with arms over the head, and lie dead. Both hands sit on the weapon (rifle, bazooka, pistol or flamethrower), with
  the shoulders turned so the front hand reaches, as a real shooter stands.

## rewrite — kit made of real pieces, game colours back (2026-12-05)
- Kit is no longer plain boxes: a rifleman carries a haversack with its mess-tin pouch and a shovel hanging below, a
  canteen on the hip and shoulder straps over the uniform; engineers add a satchel on a sling, anti-tank soldiers a bag
  of three rockets, radio leaders a radio on its battery case with a whip antenna. Every faction uses the same pieces
  in its own colours.
- American and British battledress colours are back to the game palette (British trousers red-brown again).

## rewrite — soldiers carry their class kit (2026-12-05)
- Riflemen carry a back pack, engineers a pack and a hip satchel, anti-tank soldiers a rocket bag, radio leaders a
  radio with its antenna; officers and partisans wear a soft cap instead of a helmet.
- Partisans wear dark civilian clothes. Every soldier in every squad is dressed by these rules.

## rewrite — hands come out of the sleeves (2026-12-05)
- Sleeves now sit on the arms and reach the wrist, so each hand comes cleanly out of its cuff instead of beside it.
- Hands are skin-toned like the face instead of reading as white gloves.

## rewrite — uniforms checked against photos of real ones (2026-12-05)
- American and British jackets now end at the belt, as the real M41 jacket and battledress blouse do; the German and
  Afrikakorps tunics stay long.
- British battledress trousers are the same khaki as the blouse (they were red-brown), with tan anklets and black boots.
- The American jacket is the real tan khaki, not olive, over browner wool trousers and darker leggings.

## rewrite — M1 the right way round, Afrikakorps, lighter skin (2026-12-05)
- The American M1 was on backwards; it now faces forward and sits as in a side photo of it being worn: rim just above
  the brow, visor ahead of the face, tipped slightly back.
- New Afrikakorps outfit: the German helmet in sand over a faded olive tunic, tan trousers and lace boots.
- The American, British and German soldiers' skin is lighter, with each man's tone varying a little.

## rewrite — helmets traced from the real ones (2026-12-05)
- The three helmets are rebuilt from photos of real museum helmets, traced from the side and front and scaled to their
  measured size: the M1's deep bowl with its kick at the back, the German helmet's visor and flared skirt, the Brodie's
  shallow dome and even brim. Each sits with its front rim at the brow, as worn.

## rewrite — helmets (2026-12-05)
- Soldiers wear their nation's helmet: the American M1 bowl in olive drab, the German M40 with its flared skirt in dark
  grey, the British flat-brimmed Brodie in green (Italy) or sand (desert). The three shapes stay recognisable at the
  closest map zoom.

## rewrite — military uniforms (2026-12-05)
- The fantasy clothes are replaced by a real WWII field uniform (a free CC0 model): stand collar, four pockets, belt,
  shoulder strap, breeches and jackboots, fitted onto the soldier's body. Germans wear it in field grey with black
  jackboots; Americans and British get their colours with leggings or anklets and brown boots. It is one German cut for
  every nation for now.

## rewrite — first uniforms (2026-12-05)
- Soldiers can be dressed. Four uniforms so far: the US M41 jacket with wool trousers bloused into canvas leggings and
  russet boots; the German field-grey tunic and trousers with black jackboots; British battledress with red-brown
  trousers and anklets; British khaki drill with rolled sleeves. The clothes are free (CC0) 3D garments recoloured to
  the uniform colours, keeping their folds; no skin shows through them. Collars, pockets and helmets come next.

## rewrite — the soldier's body (2026-12-05)
- Soldiers now start from a free (CC0) rigged 3D man in place of the hand-built figure. He is 1.75 m tall, with real
  eyes, brows and short hair, and his skin colours are taken from the model's own textures. He is not on the map yet:
  clothing, helmets, gear and poses come next.
- His build is an ordinary man's, not the kit's bodybuilder: slimmer arms, chest and calves. Every man in a squad
  differs a little in height, build, skin and hair colour, and his arms and legs can be placed on targets (so hands
  can hold a rifle and feet can kneel).

## rewrite — uniform colours (2026-12-05)
- Every faction's uniforms now have fixed colours for helmet, top, trousers, leggings and boots (16 outfits, from US
  M41 to the Gurkha shirt). They are taken from CoH3's squad portraits and character sheets. Uniforms blend with the
  ground the way real ones do, so every soldier keeps the light rim and ground shadow that cut him out.

## rewrite — hand-built soldier figure dropped (2026-12-03)
- The procedural soldier figure (body, face, poses) is removed; soldiers will use an existing rigged 3D human model instead.
  The bake engine and the tank models stay.

## rewrite — bake engine and the base soldier figure (2026-12-03)
- Unit art is baked by the v214 renderer, cleaned up: soft sky light, shadows, ambient occlusion, a warm rim along the
  top edges and a ground shadow, no black outline. The Sherman and Panzer IV models now look that way.
- The base soldier figure (not yet on the map): a naturally proportioned man, 1.75 m, standing and walking, from which
  every soldier will be dressed. Its body is one continuous surface shaped by the main muscle groups, so the
  shoulders, hips, neck, elbows and knees flow into each other instead of meeting as separate pieces. Its front and
  side outlines follow an anatomy reference: sloped trapezius, deep chest, V-shaped back, fuller thighs and calves,
  a face with chin, brow, eye sockets and ears, and a thumb.
- The figure has a proper face, modelled finer than the body: brow, eyes in soft sockets, cheekbones, nose, lips, jaw,
  chin and ears. Head and face outlines, and the heights of the brow, eyes, nose, mouth, chin and ears, follow the
  anatomy reference's heads from the front, side and back.

## rewrite — first unit art (2026-12-03)
- Shermans and Panzer IVs appear as true-scale tank models instead of discs, in their faction's paint, with the turret
  turned its own way; other units are still discs for now.

## rewrite — reinforcing, machine guns, second-side bonus (2026-12-03)
- Reinforce: a squad near your HQ buys back one lost man per turn (button in the unit tray, CoH3 price).
- In a skirmish the side moving second starts with +40 manpower and +10 munitions.
- The computer sets its machine guns up before the enemy arrives and turns them when they face the wrong way.
- Afrikakorps Panzergrenadiers come from the Tier 1 building (they came from the HQ).

## rewrite — one British faction (2026-12-03)
- British and British (North Africa) are now one faction, British Forces: the North Africa buildings, squads, battlegroups
  and research, plus the 2-pounder anti-tank gun and the Valentine. Saved games with British (North Africa) load as British.
- Hold the Village uses the North Africa versions of its British squads.

## rewrite — tech tiers (2026-12-03)
- A skirmish starts with only your HQ: engineers build each tier building on its marked site (dashed outline) at its
  CoH3 price and build time, Tier 1 before Tier 2 before Tier 3. The computer does the same.
- The HQ makes each faction's CoH3 tier-0 squads (Afrikakorps: also Panzergrenadiers and the 250 carrier; British: also
  the Vickers machine gun team).

## rewrite — fair sides (2026-12-02)
- Both sides of a map now play exactly alike: lines of sight along a hex edge, where new units face, and the computer's
  choices no longer favour the west side of the map (it won about three matches in four before).
- New units face the enemy (they faced east on both sides).
- The middle victory point of the test maps spans the two middle hexes.
- The M8 Scott's howitzer hits as often as the Stummel's (same gun); it hit every time before.

## rewrite — a smarter computer player (2026-12-01)
- The computer buys units by how well they actually fight for their price (from simulated duels), keeps enough squads that
  can capture points, sends vehicles after enemies instead of parking them on points, and throws grenades, anti-tank
  grenades and satchel charges when they do more than its rifles.
- In missions the computer spends its budget instead of saving it (it used to lose Hold the Village).

## rewrite — AI against AI report (2026-12-01)
- `node tools/greybox/selfplay.js` plays 101 matches computer against computer (every faction pairing on two maps, and
  the three missions) and reports faction, first-move and per-squad results for balancing.
- The computer now buys only fighting units and saves up for good ones (it used to buy trucks and officers).

## rewrite — the computer player (2026-12-01)
- A computer opponent: it sees only what its side sees, attacks where it expects the most damage, moves for cover and
  toward its goals, sets up machine guns and anti-tank guns, holds overwatch, retreats badly hurt units, and produces.
- Missions: the enemy is now the computer, following group orders from the mission (hold, defend an area, attack toward
  an area); events can change them (the Hold mission's waves attack the village; the escort's road guard gives chase).
- Skirmish setup: red played by the computer (default) or a second player on the same phone.

## rewrite — three test missions (2026-11-30)
- Missions: Reach the Ridge (US), Hold the Village (British vs Afrikakorps), Escort the Engineers (US, with a hidden
  objective that appears on the way).
- In a mission the enemy passes its turns by itself until the AI arrives (its units still shoot back); no turn curtain.
- `node tools/greybox/missions.js` plays all three to the end: all won.

## rewrite — mission screens (2026-11-30)
- Main menu → Missions → a briefing with the map, the situation, objectives, budget and turn limit → Start mission.
- In battle an objectives panel (top left) shows the turn against the limit and each objective's state; mission messages
  and objective changes appear as a toast.
- The result screen shows the stars (win, every optional objective, within par turns) and the objectives.

## rewrite — mission deployment (2026-11-30)
- A mission starts with deployment: buy units from its list with the budget and place them in the blue zone; undo takes
  one back; End starts the battle. `game.html?mission=test_reach` opens the test mission.
- Missions pay only from their budget, captured supply points and events: no headquarters income, no upkeep.

## rewrite — mission rules (2026-11-30)
- Missions as data: map, sides, named areas, objectives (destroy, capture, escort, reach, hold, survive, eliminate,
  protect), failure conditions, triggers (reinforcements, messages, objective changes, resources) and three stars.
- First test mission `test_reach`; menus and deployment for missions come next.

## rewrite — construction finishes by itself (2026-11-30)
- A site you place keeps building at the start of each of your turns while one of your units that can build it stays
  within 2 hexes; no order needed, and that unit keeps its action. The "keep working" tile is gone.
- Unit names no longer start with "!" (CoH3's mark for unfinished entries).

## rewrite — ready for the phone test (2026-11-30)
- `npm run build:web` makes a deployable copy; a GitHub Pages workflow publishes it; offline works from the first visit.
- British (North Africa) can be picked in skirmish setup.
- `docs/d3-gate.md`: what to check in a match on a real phone.

## rewrite — menus, saves, settings, result screen, installable app (2026-11-30)
- game.html opens on a title screen: Continue, Skirmish setup (map, mode, factions, seed), Load, Settings.
- Battles save themselves after every move; the ≡ pause menu saves, changes settings and quits to the menu.
- Settings: language, animation speed, reduce motion and each faction's colour, kept between visits.
- The match ends on a result screen with a short after-action report.
- The game can be installed as an app and plays offline.

## rewrite — playback and turn curtain (2026-11-30)
- Moves, shots and losses now play out on the map: units walk hex by hex, shots fly and burst, destroyed units fade.
- While they play, 1× / 2× and skip buttons show; the camera follows events off screen and comes back.
- Hot-seat: ending a turn shows a curtain for the next player with what they lost, destroyed and which points changed.

## rewrite — fixed-size banners, units act when produced, smooth camera (2026-11-28)
- Banners keep their size and every mark when the map is zoomed out.
- A unit produced this turn can move and act at once.
- Turning and zooming the map glide smoothly; a two-finger twist turns the map by any angle; the screen keeps looking
  at the same spot.

## rewrite — battle flow: combat preview, undo, long press, back, keys (2026-11-28)
- Previewing an attack shows a panel at the top: shooter → target, expected loss, kills, suppression, range and cover.
- Undo button (↶) takes back moves; Esc / Android back steps out of the current mode, then deselects.
- Long press a unit (including a seen enemy) or a hex to see its card or the terrain without selecting it.
- Two-finger twist turns the map; PC keys: Space, Tab, A, Z, Esc, Q / E, + / −.

## rewrite — shield banners, faction colours (2026-11-28)
- Banners are a 3:4 shield with a pointed bottom, no outlines, slightly see-through; bigger status icons; men alive in
  black on a white circle.
- Each of the four factions has its own colour (US blue, Germany red, Afrika Korps sand, Britain olive), changeable at
  any time; a mirror match falls back to blue / red. The top bar follows the same colours.

## rewrite — CoH3-style unit banners, three styles to choose from (2026-11-28)
- One continuous health line per unit (no per-man segments).
- Banner layout: status circles and veterancy stars on top, class icon in the middle, men / set-up / cover / action badges
  in the corners, move points left below, kit weapons under the banner.
- Three looks to compare: shield (A, default), plate (B), medallion (C); pick with `game.html?banner=A|B|C`.

## rewrite — map UI: fog, banners, path, sight line, cover (2026-11-28)
- Fog of war: hexes your side cannot see are tinted and enemy units there are hidden.
- Units carry a health bar with one segment per man and small status marks instead of numbers.
- A move preview shows its path and the cover at the destination; an attack preview shows the line of sight.
- Tiles carry shapes as well as colours: chevrons on targets, hatching on areas, dashed blue tiles.

## rewrite — firing arcs, drag to rotate, v214 ranges (2026-11-28)
- Only MG teams (120°), anti-tank guns (60°) and fixed-turret vehicles (60°) have a firing arc; everything else fires all round,
  indirect fire always; mortars and field guns have a minimum range, short-barrelled SPGs and assault tanks (Brummbär,
  Stummel, Scott) none.
- Rotate: drag on the map to point the unit, then confirm.
- Weapon ranges follow the previous version (riflemen 6): heavy weapons lose the extra hex, mortars 10, artillery capped.

## rewrite — two-level tray, unit summaries, firing arcs (2026-11-28)
- Attack and abilities sit in the main tray; Weapons, Construction, Rotate, Set up / rotate, Production and Research open
  their own tray from one button.
- Units are described by role, strength against infantry and armour and best range instead of every number.
- A selected unit with a limited firing arc shows it as a thin yellow line.

## rewrite — tile tray (2026-11-28)
- One tray of square tiles, as in v214, holds a unit's orders, abilities, weapon kits, conversions and builds, and a
  building's production and research: icon, cost, cooldown or turns, a lock when it needs an unlock. Tap once to see what
  it does and costs (targets or deploy hexes show at once), tap again to do it.

## rewrite — unit card, building panel, income and VP sheets (2026-11-28)
- Tap the unit card to see every number (weapons by range band, armour, rank, sight, suppression, upgrades, passengers).
- Tap your building to produce and research from one panel, with costs and why something is locked.
- Tap the resources or the VP score for where income comes from and who holds each point.

## rewrite — game page and HUD shell (2026-11-28)
- `game.html`: the 32 × 24 test map under a battle HUD — turn, resources with income, VP, unit card, Next unit, End turn —
  in Korean or English; phones start zoomed so a hex is a comfortable tap; portrait asks to turn the phone.

## rewrite — D3 start: services, renderer (2026-11-28)
- Saves, settings storage, text lookup and a clock for animations are in place.
- The map renderer caches the terrain: a 32 × 24 test map draws in about 2 ms per frame (12.5 ms with the CPU slowed 4×).

## rewrite — interaction phases, resupply (2026-11-28)
- Move tiles only while moving; attacks and skills show their targets, then the area; deploy and disembark tiles are blue.
- Board by tapping the transport, or tap a unit marked B next to a selected transport; supply trucks resupply units marked S.

## rewrite — smoke (2026-11-28)
- Smoke grenades, mortar smoke and vehicle smoke dischargers block sight for 2 turns.

## rewrite — production rebuild (2026-11-28)
- Engineers rebuild destroyed tier buildings; their research then carries on.

## rewrite — doctrines (2026-11-28)
- Each side picks one CoH3 battlegroup per match: its units join the tier buildings, its abilities and conversions open.

## rewrite — research (2026-11-28)
- Production buildings research CoH3 upgrades (e.g. Riflemen grenades) and their locked units (e.g. Sherman 76 mm).
- Research takes turns, one item per building at a time; the greybox and automatic 1v1s use it.

## rewrite — abilities (2026-11-28)
- Squads use their CoH3 grenades, satchels, Panzerfausts, special shots and barrages: paid in munitions, then a cooldown.
- Greybox lists each unit's abilities (with why one is locked); automatic 1v1s use them.

## rewrite — fortified positions, paradrop (2026-11-28)
- Engineers build fighting positions, bunkers and emplacements from their CoH3 build menu; sites take turns and can be shot.
- Paratroopers, Fallschirmjäger, Folgore and commandos drop anywhere on the map; an HMG or mortar team takes one slot.

## rewrite — garrisons and transports (2026-11-28)
- Squads and MG teams garrison houses; squads and heavy weapon teams ride half-tracks, trucks and other CoH3 transports.
- Passengers move with the vehicle and get out beside it; a destroyed transport loses half of each squad inside.

## rewrite — weapon kits, autoplay (2026-11-28)
- Squads can buy weapon kits (e.g. a BAR for riflemen): one man switches to the new weapon.
- Automatic 1v1s between all faction pairs run to the end without errors; a free supply truck was found and priced.

## rewrite — greybox production (2026-11-28)
- New test map with every tier building per side; tap a building to produce, tap a unit to see its conversions.
- Brummbär fires every turn at what it sees; Guards (Italy) carry their bazookas.

## rewrite — data fixes, camera turn and zoom (2026-11-28)
- Ammunition ×1.5; bazooka teams, Panzerjäger and similar squads now carry their AT weapons; HE splash hits whole squads.
- Greybox: turn the map and zoom (buttons, mouse wheel, pinch); one finger scrolls; checked on emulated phones.

## rewrite — G-1 all factions, G-4 TTK report (2026-11-28)
- US Forces, Wehrmacht, Afrikakorps and British Forces imported from CoH3: 287 squads.
- A time-to-kill report duels every armed squad against reference targets and flags outliers.
- Greybox: an art-free playable screen (`greybox.html`) with a debug panel, served by `node tools/greybox/serve.js`.

## rewrite — unit unlocks (2026-11-28)
- Each faction's tier buildings list their units as base, doctrine-unlocked or research-unlocked.
- Mid-game engineers (Guastatori, Fallschirmpioneers, Assault Engineers) come from tier buildings, not the HQ.

## rewrite — production by tier (2026-11-28)
- Buildings are tier slots T1–T3 per faction (a tier may branch: T2A / T2B); no doctrine buildings.
- The HQ builds only engineers and recon units; doctrine units come from the tier buildings.

## rewrite — rule decisions (2026-11-28)
- Pinned units no longer counter fire; a retreating unit reaching its rally point at its turn start can still act.
- Any squad can recrew a gun; capture speed adds up the squads' capture rates.
- Tier buildings take 8 Sherman hits (tier 3–4: 11, HQ: 16); houses and the church on the same scale (5 / 8 / 11 / 16).
- Explosives do full damage to buildings and other map features.

## rewrite — every building destructible, HQ rebuild (2026-11-26)
- HQs and production buildings can be destroyed in every mode; capture mode is still won by tickets.
- A destroyed HQ gives no income and produces nothing until engineers rebuild it on its footprint.

## rewrite — annihilation by HQ, field conversions (2026-11-26)
- Annihilation: destroy the enemy HQ or every enemy unit; the HQ can be destroyed in this mode only.
- Units convert in the field (e.g. 251 → Stummel, M3 → M16, Crusader II → III) for munitions / fuel / manpower.

## rewrite — D2-9 victory, D2 done (2026-11-26)
- Capture mode: the Victory Meter bleeds the side behind on VPs every turn start; 0 tickets loses.
- Annihilation: a side with no units that cannot field a new one loses; optional round cap.
- A whole 1v1 match now plays to the end through commands alone (integration test).

## rewrite — D2-8 points and economy (2026-11-26)
- Points are taken at turn-start ticks, one point per capturing squad; contested zones freeze; sectors decide supply.
- Income and upkeep at each own turn start; `Produce` buys a squad beside the HQ or a production building, with the CoH3
  production lists of each faction; population cap 300.
- Vehicles are never abandoned or captured; crewless guns can be destroyed by either side; reloading units do not counter.

## rewrite — D2-7 turn flow and reactions (2026-11-26)
- `EndTurn` / `StartMatch`: turn-end and turn-start hooks in a fixed order; retreating units walk on by themselves.
- Counter fire once per enemy turn; MG overwatch (`Hold`) that can stop a move; engaged mark and turret return.
- `Recrew`, `Abandon` and `ClearWreck` commands; a crew without its gun fights as a small squad.

## rewrite — folder structure (2026-11-25)
- v214 moved to `legacy/` unchanged (frozen, builds with `node legacy/build.js`); it is the reference for the rewrite.
- New tree: `src/` in three layers (presentation / logic / services) plus `app/`, one folder per system, `data/` per data form.
- `docs/ARCHITECTURE.md` describes the layers and rules; `npm run check` enforces imports and pure-code globals; `npm test` runs `tests/`.

## v214 — indirect fire from the CoH3 data
- Mortars, howitzers, SPG artillery and rocket launchers take damage, penetration, AoE falloff, member cap and scatter from the CoH3 JSON
  (`tools/coh3_indirect.py` → `js/0125_v214_coh3-indirect-generated.js`); ranges and prices unchanged.
- New reload turns: 105 mm, 150 mm, Priest, Wespe, Whizbang 1 turn; 210 mm and Nebelwerfer 2 turns. Reloading units cannot return fire.
- Accuracy is the chance to land on the hex (from scatter); member caps 210 mm 3, 150 mm and Nebelwerfer 5.
- Out-of-sight fire uses the same damage per shell; 105 mm barrage ability fires 6 shells.

## v213 — indirect fire: more shells, lower accuracy
- Mortars, howitzers, SPG artillery and rocket launchers fire 2–9 shells at about half the old accuracy with a wider hit area;
  attack set so even an all-hit volley leaves a full squad alive. One volley ≈ 35–43 % of a squad (was 50–93 %, Whizbang killed 48 %).
- No new mechanics, prices unchanged. Damage vs vehicles is lower (was already small).

## v212 — blind indirect fire, large emplacements, 2-hex build range
- Indirect fire can target hexes out of sight in range: shells land at random within 7 hexes of the aimed hex (tap twice; no names in the log).
- 105 mm, 210 mm and 88 mm emplacements take 7 hexes (centre + neighbours), no overlap; prices 320/60, 360/60, 320/65.
- Engineers build everything 1–2 hexes away.
- Removed the CP3 "2 counters" research; every unit counters once.
- Yellow cover cuts suppression to ×0.5 (was ×0.7).
- 150 mm sFH 18 price 340/60 (was 400/60).
- Rocket volley ability lands in the turn it is fired (was next own turn).
- Fix: structure damage from impacts that pass a unit profile (was NaN).

## v211 — lobby emblem without a setting line
- Removed "ARDENNES · WINTER 1944" from the lobby emblem: the game will cover battlefields of several eras, not only the Ardennes.

## v210 — renamed to Burning Front
- Title, lobby emblem and info screen say "Burning Front"; build output is `burning_front_v<VERSION>.html`.
- The version number lives only in `VERSION`; build.js fills it into the title and the in-game version (was hard-coded v208).
- Save / settings keys (`coh1944.*`, sprite cache DB) unchanged so existing saves and settings survive.

## v209 — source restructure (no gameplay change)
- Split the single 2.3 MB HTML into 230 JS files + CSS / fonts / markup, rebuilt by `build.js` (no dependencies).
- 122 wrapper chains (280 layers, up to 14 deep) collected into `js/chains/<function>.js`; originals renamed `F__base`.
- Removed dead code: 28 chain layers that a later layer had fully replaced, 25 functions referenced nowhere.
- Added SPEC.md: rules in force, checked against the code; decided-but-unimplemented items and code/request mismatches listed.
- Replaced the stale in-script table of contents with CODEMAP.md (+ FILES.md, CLAUDE.md).
- Added tools: `where.js` (symbol lookup), `unit.py` (computed unit stats), `regress.sh` / `harness.py` (seeded
  play-through comparing two builds).
- Verified: 4 seeded play-throughs (skirmish ×3 at 200 steps, Faymonville at 120 steps) give identical game state,
  DOM and canvas pixels to v208 at every step.
