# SPEC — rules in force (v209)

> The rules below are the target for the rewrite in `src/`. File and function references (`js/…`, `tools/…`) point into `legacy/`.

What the game does **now**, checked against the v209 code (= v208 behaviour). One line per rule, newest decision only.
`(vNNN)` = version that set the rule; the code for it carries the same tag (`node tools/where.js` / grep `vNNN`).
Unit numbers are not copied here: `python3 -I tools/unit.py <unit>` prints them from the running game.

Update this file in the same change that alters a rule. Section 10 holds decided rules that are not in the code yet;
move a line up when it ships. Section 11 lists places where the code differs from an earlier request.

## 1. Scale and data
- 1 hex = 7 m, 1 turn = 10 s; rate of fire = shots in 6 s per turn, the fraction carries over to the next turn (v162, v164, v165).
  The scale numbers in this section live in `data/balance/scale.json`; tools read them from there.
- Unit data: CoH3 in-game JSON (US / Wehrmacht) + coh3stats 3.0.1; units without CoH3 data are estimates on the same scale (v162, v167).
- Engine scale: HP / damage ×0.36, penetration / armour ×0.12; every number the player sees is the raw CoH3 value (v162, v167).
- Stats are whole numbers where the player sees them (v162).
- Movement: infantry 3.6 m/s = 4 hexes per turn, everything else by its speed ratio; crew weapons move 4 (v162, v172).
- Range: weapon max range / 7 m, then +1 for direct-fire weapons only; heavy-weapon teams (and emplacements) and indirect fire keep their range (v200).
  Ranges follow v214 with riflemen at 6 (2026-11-28): 57 of the 59 v214 units match; Stuart 6, Scott 9, Brummbär 6, Stummel 7 are
  designer overrides (`data/units`); Priest and Whizbang fire their artillery by ability (ability ranges).
  The British Priest's 25-pdr barrage is a designer override (CoH3 runs it in a state tree): its item fires the Bishop's
  25-pdr weapon, 6 CoH3 shells (as the Bishop), converted like any barrage (2026-12-18). The 25-pdr howitzer pits' HE
  barrage is the same kind of override (2026-12-27, user): the base howitzer's 25-pdr weapon, 8 CoH3 shells (the count
  CoH3 publishes for that gun's base barrage, same 60 s recharge): 2 shells every 2 turns. The goon gun pit (4.2-inch)
  is a mortar (`indirect.json` pattern `goon_gun`), and the Hardpoint comes armed with the quad 20 mm in its CoH3
  hardpoint's second slot (`roster.json` `armed_slot`), so every gun structure fires (2026-12-27).
- Sight: +1 for every unit (v200). A sight line that runs exactly between two hexes is traced on both sides and the clearer
  one counts; a shot entering a hex at a corner gets the better of the two edges' cover (2026-12-02, D6: one fixed side
  favoured one half of a map turned 180°).
- Fog of war off (skirmish setup, 2026-12-27): both sides see every hex. A concealed unit is still seen only from its
  detection range, mines stay hidden, and direct fire still needs the shooter's own line of sight (v214 showed everything;
  concealment stays). Every hex counts as seen, so there is no blind fire: a hex is attacked through its target.
- Range bands: near / mid / far = thirds of the range (6 → 1-2 / 3-4 / 5-6; 7 → 1-3 / 4-5 / 6-7) (v200).
  Exception: lobbed-HE vehicles (M4(105) Dozer, Brummbär, Stummel) use the near-band values over the whole range (v201).
- Removed units: M22 Locust (v191).

## 2. Match setup and victory
- Map kinds (2026-12-07): every map is `balanced` or `historical` (map `meta.kind`). A balanced map is a 180° turn of itself
  (the build refuses one that is not); balance runs (AI self-play) use balanced maps only; skirmish setup lists balanced maps
  first, each kind under its own heading. Historical maps (Faymonville) keep a real, uneven layout.
- Fairness (2026-12-02, D6): a balanced skirmish map is a 180° turn of itself and the rules and the computer player break every tie
  the same way on both halves (no compass-direction tie-breaks: paths try the unit's front first, new units face the
  enemy); `tests/logic/ai` plays a mirrored position on both halves and expects the same turn.
- Flow: lobby → setup → (briefing) → play → turn curtain (pass & play) or flash banner (skirmish) → AAR; autosave, also on leaving the app; move undo (v202).
- Screens (2026-11-30, D3-5): title (Continue the autosave) → main menu (Campaign locked, Skirmish, Load, Settings) →
  skirmish setup (map, mode, starting resources, victory tickets or round limit, fog of war, each side's faction, who
  plays red, the second side's bonus, seed; 2026-12-27) → battle → result with the after-action report (per side: units
  produced, lost, enemy destroyed, points held, most experienced unit; turns) → main menu. The battle autosaves after
  every command and drops the autosave when the match ends; the pause menu (≡ or Esc) resumes, saves, opens the battle
  log and the field manual, restarts the battle (two taps; it loads the battle's start address again, also from a
  continued save made since 2026-12-28), changes settings and quits to the menu (2026-12-28). Battle log: this session's
  events by turn, newest first, under the curtain's fog rules (own losses, gains, production, ranks, points taken and
  lost; enemy units only once destroyed), Copy puts it on the clipboard as text; not saved. Field manual: victory, terrain
  and cover, combat, orders and controls, its numbers read from the rules data when it opens. Settings: language, animation speed, reduce motion, each faction's colour. Installable as an
  app that plays offline (PWA).
- Missions (2026-11-30, D4; `logic/mission`, data `data/missions/<id>/mission.json`): a map, both sides' factions, budgets
  and placed units (named ones keep their ids), named areas, objectives (destroy, capture, escort, reach, hold, survive,
  eliminate, protect, unseen — failed once the enemy side sees a player unit, 2026-12-20; primary, secondary or hidden until a trigger), failure conditions (turn limit, no units left) and
  triggers (when: turn N, an objective done, a unit destroyed, a team in an area, a point's owner; do: spawn units, a
  message, set an objective, give resources; units spawned for the side to move act at once, 2026-12-11). All judged at each turn start (objectives, then triggers, then the outcome):
  the player wins when every primary objective is done (protect and unseen objectives only fail), loses when one fails. A hold is
  lost only when enemy units stand in the area and none of the player's do (contested, user 2026-12-10). Stars: 1 the
  win, 2 every secondary objective done (a protect or unseen one kept to the win counts as done), 3 also within the par turns. Deployment (D4-3): a mission whose player side has
  `allowed` units and a `deploy` area starts in deployment — the tray lists the allowed units at their prices, a pick
  shows the free zone hexes in blue, a tap buys and places one (undo takes it back), End starts the battle; deployed
  units act in the first turn. Mission money is the budget, captured supply points and triggers: no HQ base income and
  no upkeep. Screens (D4-4): main menu → Missions → briefing (map, text, objectives with secondary ones marked optional,
  budget, turn limit and par) → Start mission; in battle an objectives panel at the top left (turn n / limit, ☐ ✓ ✗ per
  visible objective; a tap folds it); trigger messages and objective changes as the toast; the result adds the stars
  and the objectives (a protect or unseen objective kept to the end counts as done). The enemy side of a mission is the computer
  player; a mission has no turn curtain.
- Computer player (2026-12-01, D5; `logic/ai`, weights `data/balance/ai.json`): it sees only what its side sees; each
  unit retreats when badly hurt and under pressure, attacks the target with the best expected HP loss for its value (with
  its weapons or a weapon ability — grenades, anti-tank grenades, satchels — it can pay for), sets a
  team weapon up facing an enemy in range, moves to the reachable hex that best trades progress toward its goal, cover,
  enemy fire and a shot from there, or holds (overwatch); a squad or vehicle that could fire now first closes in when a
  reachable hex nearer its target gives an attack worth `advance_gain` (1.3) × firing from here, moving-accuracy penalty
  counted (2026-12-08: rifles that lose accuracy with range, SMGs, tank guns); production buys, best first across its buildings (one unit each a
  turn), the fighting unit with the most combat power for its price against the enemy it sees (√(fire × life) / price from
  simulated duels, `data/generated/power.json`, 2026-12-01 D6; the outranged side walks the range gap first and life
  averages kill rates over the references, 2026-12-08), none under half the building's dearest fighting unit, and
  nothing while a clearly better unit on offer is not yet affordable (it saves instead). In capture mode it buys only line
  squads (infantry that captures, not engineers) until it has `opening_line` of them (2026-12-08). Each buy's score is
  raised by up to `randomness` (0.1) by a value the match's dice state, the turn and the unit fix, so another match seed
  plays another opening (2026-12-08, D6).
  Refits (2026-12-28, `docs/ai-upgrades-plan.md`): after production, best first, a unit with its action left and no seen
  enemy within `refit.quiet_range` (8) buys the upgrade or conversion that adds the most combat power per resource
  (upgrades from simulated duels, `data/generated/upgrade-power.json`; conversions from power.json; the same armour mix),
  if it adds at least 10 % and is worth as much per resource as more of that unit, keeping a reserve (50 munitions,
  200 manpower, 50 fuel); one a unit a turn. Upgrades a duel cannot show (sight, capture, XP, healing, abilities),
  conversions into unarmed units and research it never does stay out.
  Guns (2026-12-06): a squad walks to a crewless gun it sees within `capture_range` hexes and captures it; a heavy gun
  packs up only when an own vehicle can take it aboard, that vehicle fetches it and unloads it near its goal or an enemy.
  Goals: capture mode the nearest point it does not own; a mission's player side its primary objectives (an escorted unit
  moves before it fires); a mission's enemy follows its groups' orders — hold, defend an area, attack toward an area and
  seen enemies (`groups` and `group` in mission data; triggers change orders) — and a unit with no group holds. Skirmish
  setup chooses who plays red: the computer or a second player (hot-seat).
- Two players on one screen (v202), or against the computer player (2026-12-01).
- Maps: Skirmish 1v1 22×14 (v214: every tier building pre-built; modes capture, annihilation); Faymonville 48×48 at 0.9 scale (capture) (v162, v168, v169, v202).
  The converted v214 maps (`data/maps/skirmish`, `faymonville`) are reference only; new maps are made from scratch (2026-11-26).
  Skirmish was made symmetric (balanced, 2026-12-07); Faymonville is historical. Both use tier sites like every map (2026-12-08):
  Skirmish's v214 buildings became t1 / t2a / t2b / t3 (doctrine buildings dropped); Faymonville got the four near each HQ.
  Faymonville has v214's walls and balustrades (24 runs) and its hedges and fences (80 hex edges) as map lines (2026-12-19).
- Capture mode: the opponent's Victory-Meter tickets reach 0 (default 350; setup 250 / 350 / 500 for both sides,
  `victory.json` ticket_choices, 2026-12-27). No turn limit, no HQ-kill or resource win (v59).
  Settlement at every side's turn start (D2-9, `data/balance/victory.json`, v214 values): the side behind on VPs loses
  2 / 5 / 10 tickets for a lead of 1 / 2 / 3+, +1 per 6 consecutive settlements with the same leader (a shrinking lead halves
  the streak); at VP parity a resource-control gap of 4 (fuel / munition / manpower points 2 each) costs the weaker side 1.
  Both at 0: more VPs wins.
- Annihilation mode (2026-11-26): win by destroying the enemy HQ or by eliminating every enemy unit (passengers included);
  no HQ capture, no "cannot deploy" clause; optional round cap (v202; setup none / 20 / 30, `victory.json`
  round_cap_choices, 2026-12-27). Checked at each side's turn start; both sides out at
  once: the side whose turn starts wins; after the round cap the higher surviving unit value wins, equal is a draw.
- Buildings by class (2026-11-28): HQ, tier buildings (production), neutral buildings (houses, church); no doctrine buildings.
  Every building covers 2 hexes or more (2026-12-21; the maps' one-hex houses and tier sites took a free hex beside them).
  Tiers stop at T3 (by faction); a tier may split into branches (T2A / T2B). Every building can be destroyed, in every mode
  (2026-11-26). Tier and HQ buildings: CoH3 armour 35 (below every tank gun's penetration) and HP in CoH3's ratio
  1500 : 2000 : 3000 scaled so a Sherman 75 mm needs at least 8 hits: T1–T2 1000 HP (8 hits), T3 1375 (11), HQ 2000 (16)
  (`data/rules/terrain.json`). Neutral buildings on
  the same scale, armour 35: small house 625 (5), house 1000 (8), large house 1375 (11), church 2000 (16). Explosives hit
  every building and map feature at full damage; other damage scales by penetration ÷ armour (2026-11-28). Capture mode
  is still won by VP tickets only. A destroyed HQ pays
  no base income, produces nothing and links no sector; the side's engineers may rebuild it on its own footprint (one HQ
  per side at a time): 500 MP (CoH3 HQ cost) when work starts, 2 turns of work within 2 hexes, it stands again at 50 % HP
  (design values, confirmed 2026-11-28). An engineer's Buildings tray (apart from the Fortifications tray, 2026-12-11) lists the side's tier sites and destroyed tier
  buildings / HQ even while work cannot start, with the reason (too far, tier below first, cost, footprint taken); the first
  tap shows the site in blue, the second starts work (2026-12-11).
  A destroyed production building produces nothing and pauses its research; engineers rebuild it like the HQ (2026-11-28,
  recommended: T1–T2 200 MP / 20 fuel over 2 turns, T3 300 MP / 60 fuel over 3 turns, back at 50 % HP).
- Start resources, standard: 600 MP / 10 munitions / 20 fuel; the side moving second gets +40 MP / +10 munitions once (editable in setup) (v206;
  in the rewrite 2026-12-03, skirmish only, `economy.json` second_side_bonus; the user: only temporary bonuses, nothing lasting).
  Larger presets (v206; setup 2026-12-27, `economy.json` start_resources): Reinforced 2000, Heavy 3500, Total war 6000 MP,
  each with 60 munitions and fuel 7 % of the manpower (140 / 250 / 420). Setup sets the second side's bonus in steps of
  10 MP / 5 munitions / 5 fuel, at most 200 / 100 / 100 (`second_side_bonus_limits`, v206).
- Turn-start order: strikes → status → capture tick → mission (objectives, triggers; mission mode, 2026-11-30) → victory settlement → income (v59).

## 3. Points, economy, production
- A point is captured by holding its zone (VP radius 2, resource points radius 1) through turn-start ticks, never by stepping on a hex (v59).
  A point is one hex (2026-12-21; the two-hex "twin" middle points of 2026-12-02 are gone). An even-sized balanced map has
  no middle hex, so its lone VP sits beside the middle on a hex as far from both HQs (skirmish, test32, greybox); the
  zone is then not an exact mirror image.
- Capture by squad (2026-11-28, `data/balance/economy.json`): at each of the side's own turn starts the capturing squads'
  CoH3 capture rates add up (riflemen / grenadiers 1.25; per squad, not per man); 2 points neutralise an enemy point or
  capture a neutral one; the steps enemy → neutral → own are separate (at most one step per tick, the rest is not carried
  over): one rifle squad takes a neutral point in 2 turns, two squads in 1; enemy → neutral → own takes twice as long.
  Both sides armed in the zone = contested, progress frozen; leaving the zone loses the progress (v59).
- Who counts: armed, un-pinned infantry / crews capture; pinned infantry and armed vehicles only contest; unarmed vehicles and passengers are ignored (v59).
- Sectors: a captured point takes its sector; resources pay only while the sector links to the HQ sector through own sectors; VPs always count (v131).
  A map that sets no `sectors` gets one per HQ and per resource point (VPs sit inside one): each hex takes the nearest of
  them on the ground, HQ sectors reach 1 hex further (3.5 on maps 40+ columns wide), out-of-bounds hexes none, mirrored on
  maps that are their own 180° turn (legacy v131; 2026-12-11, `logic/terrain` autoSectors, at map build). `sectors: []` = none.
  Drawn (2026-12-11, legacy v132 / v135): borders run through the midpoints between neighbouring tile centres, each stretch
  between two three-sector corners straightened (tolerance one hex radius), so no hex outline shows; a thin light line
  between sectors; a side's territory (sectors held: the resource point's owner, the HQ sector its HQ's side) is outlined
  just inside it in its side's colour, not along borders between two of its own sectors.
- Income per own turn: HQ 60 MP + 5 fuel + 10 munitions (none while the HQ is destroyed); manpower points 70 MP; fuel points 12 fuel + 10 MP; munition points
  11 munitions + 10 MP; VPs pay nothing; a map may set a point's own yield (`yield`) (D2-8, confirmed 2026-11-26).
  Sectors (when the map defines them) as above.
- Upkeep (D2-8): each active unit 2 % of its manpower price, at most 20 MP per unit, the excess / 3 paid in fuel; net MP income
  never below 25 % of gross.
- No kill bounty (removed 2026-11-22).
- Production (D2-8, 2026-11-28): the HQ and each own tier building (map `production` type = tier slot `t1`–`t3`, branches
  `t2a` / `t2b` …, mapped per faction to its CoH3 building in `data/rules/production.json`; a slot the faction has no
  building for takes its fallback — t2a / t2b → t2, t2 → t2a, t3a / t3b → t3, t3 → t3b — so every map slot gives every
  faction a building, 2026-12-01 D6-3) offer what that CoH3 building
  spawns (as coh3stats' explorer lists it; generated by `tools/coh3/production.js`). Each building's units are base
  (from the start), doctrine-unlocked or research-unlocked (in that building); only base units can be produced until
  doctrines and research exist. The HQ makes only base engineers (CoH3 combat_engineer) and recon units; mid-game and elite
  engineers (Guastatori, Fallschirmpioneers, Assault Engineers, Sturmpioneers) and its other CoH3 squads come from tier
  buildings (2026-11-28); with tiers built (2026-12-03) the HQ makes the CoH3 tier-0 squads of the user's tech trees:
  DAK also the 250 light carrier (its Panzergrenadiers in T1, user 2026-12-03), British also the Vickers MG team (North Africa version) (`production.json` `place`). Slots: US T1 Barracks, T2A Weapon
  Support Center, T2B Motor Pool, T3 Tank Depot · Wehrmacht T1 Infanterie Kompanie, T2A Support Armory, T2B Mechanized
  Kompanie, T3 Panzer Armory · DAK T1 Infanterie Support, T2 Mechanized Kompanie, T3A Heavy Weapon Kompanie, T3B Panzer
  Kompanie · British T1 Barracks, T2 Motor Platoon, T3 Armoured Platoon. The unit is paid at once, stands on a free hex
  beside the building and can act in the turn it is produced (2026-11-28, user); it faces the enemy's rally point (v214: each
  side faced the other; 2026-12-02).
- Tier buildings are built (2026-12-03, user, D6): a skirmish starts with only the HQ; each map tier slot is an empty site
  (dashed outline) the side's engineers build like a rebuild — the faction's CoH3 building price when work starts
  (`data/rules/production.json` `build`, from CoH3 `time_cost`), its CoH3 build time in turns (seconds ÷ 10, rounded up:
  e.g. US Barracks 100 MP / 15 fuel / 2 turns, Tank Depot 300 MP / 140 fuel / 8), one turn of work per Rebuild order from
  within 2 hexes with the footprint clear, standing at full HP. A tier needs a standing own building of the tier below
  (T1 needs only the HQ; t2a / t2b are tier 2). Missions keep their buildings standing. No support upgrades; production
  stays instant (user, 2026-12-03). Population cap 300 per side (sum of squad pop).
- Paradrop (2026-11-28): squads a CoH3 paradrop call-in flies in (paratroopers, Fallschirmjäger, Folgore, commandos, the
  airborne HMG / 57 mm / pack howitzer; trait `paradrop`) are produced like the rest but land on any free hex of the map
  they can stand on (CoH3 `can_target_in_fow`), not beside the building.
- No reinforcing while engaged (v158). Reinforcing (2026-12-03, user): a squad or team weapon within 5 hexes of its own
  standing HQ (`data/balance/economy.json` reinforce.range_hex) buys back one lost man per order, its action, at full HP,
  for the squad's price ÷ its full size × its CoH3 reinforce cost_ratio (Riflemen 270 ÷ 6 × 0.67 = 30 MP).
- Buildings at CoH3 prices; T1 builds in 1 turn, T2 / T3 in 2 with an engineer-type unit within 2 hexes; a site starts at 50 % HP and produces nothing (v140, v212).
- Build range: engineers build everything (trench, sandbag, mine, bunker, building, emplacement) 1–2 hexes away, never on their own hex;
  a footprint may not include the engineer's hex; no overlap with buildings, units, emplacements, bunkers or points (v151, v212).
- Fortified positions (2026-11-28, `logic/build`): a squad builds the unit-structures on its CoH3 build menu (fighting
  positions, bunkers, gun pits, emplacements) with Build: paid at once, 1–2 hexes away on open ground (no unit, building or
  point), its action. The site starts at 50 % HP, can be shot and does nothing; at each of the side's turn starts it gets
  one more turn of work while an own unit that could build it stands within 2 hexes (no command; the builder keeps its
  action; 2026-11-30, user); after the CoH3 build turns it is finished at full HP (damage kept) and a hold
  for garrisons (a squad or a small team weapon). A site shot to nothing leaves no wreck.
- Field fortifications (2026-12-11, user; `Fortify { unit, kind, hex }`, `logic/build` fortify, `logic/terrain` fortify,
  `data/balance/fortify.json`): a unit whose CoH3 build menu holds a sandbag wall, barbed wire, tank trap or mine places it
  1–2 hexes away as its action, at once, at the CoH3 cost (sandbags, wire and tank traps free; mines 30 munitions; legacy
  charged 60 for sandbags). Sandbags and wire go on the target hex's three edges facing away from the builder (directional
  edge cover; wire costs infantry 2 to cross and vehicles crush it); a tank trap fills an open hex (heavy cover, no vehicle
  passes); a mine goes on an open hex and is never shown to the enemy. Their HP is the side's CoH3 entity; they are shot,
  blown and crushed like the map's own. An enemy that steps onto a mine (a move or a retreat walk) sets it off and stops
  there: the two weakest men of a squad take 200 each, a vehicle's hull takes 200 and its engine is damaged; that move cannot be
  undone. Own mines never go off for their side. Mines a map places (its `mines` layer: side and hex) are laid for that
  side when the match starts and follow the same rules (2026-12-27).
  Sweeping (2026-12-11, user; CoH3 minesweepers, `Sweep { unit, hex }`, fortify.json `sweep`): engineers and pioneers carry a
  detector (their CoH3 detect-mines ability) that shows their side every enemy mine within 2 hexes (amber, crossed) while
  they are active on the map; a unit with a CoH3 defuse ability clears a shown mine next to it as its action, free. A shown
  mine still goes off when stepped on. The AI clears found mines beside its sweepers and, with no enemy in sight, lays
  mines just outside an own point toward the enemy and sandbags on it (ai.json fortify).
- Bridges (2026-12-11, user; Burning Bridges): a `bridge` structure (`data/rules/terrain.json`) spans deep water; its deck
  is open ground (cost 1 for infantry and vehicles, no cover). Only explosives damage it (1500 HP, armour 50; design
  values). When it falls, everyone on the deck dies (passengers too) and the hexes are river again. An engineer of either
  side within 2 hexes rebuilds it like the HQ: 150 MP / 30 munitions when work starts, 2 turns of work, back at 50 % HP.
  A standing, damaged bridge is mended like any structure (§7 Repair). The AI rebuilds fallen bridges within 8 hexes of a
  builder with no tier site to build, and blows a bridge an enemy stands on (first when it is down to half HP). Map `river`: two bridges and a slow central ford.
- CP milestones: CP2 field fortification (build −15 %), CP5 heavy tanks. The CP3 "2 counters" research is gone; every unit counters once per turn (v212).
- Prices: 105 mm howitzer 320 MP / 60 fuel, 150 mm sFH 18 340 / 60 (v212).

## 4. Combat
- Attack = one damage value + penetration per band + accuracy per band; each shot rolls hit, then penetration (v126, v161).
- A hit lands on one squad member and never carries to the next (no overkill); HE adds splash (v162).
- Squads lose firepower per lost man and take −30 % received accuracy × lost men / (N − 1) (v140).
- Tank main gun vs infantry / crews: one attack value; "persons reached" per shell decides damage (v199):
  shared hit table near / mid / far 75 / 60 / 45 % × target size; cover removes persons (yellow ×0.7, green ×0.45);
  persons: Sherman 2, Chaffee 1.5, Easy Eight 1.25, Pershing 2.5, Dozer 3.5, M3 GMC 2.5, M18 0.75 ·
  Pz IV 2, Pz IV cmd 2, Panther 1.25, Tiger 2, Brummbär 3.5, Stummel 3, StuG 1.25, Marder 0.75.
- M3 GMC and Stummel are curved-fire support half-tracks: role anti-infantry, cover never reduces persons, minimum range 2 (v199).
- Vehicles take no terrain cover (v140).
- Cover vs suppression (soft targets): yellow ×0.5, hard ×0.3; garrisoned 0; indirect fire ignores cover (v145, v212).
- Range view (v206; in the rewrite the selected unit's attack mode and arc, since a long press now opens the inspect card) paints only hexes the unit can really hit: direct fire needs a clear line; mortars, howitzers and rockets fire over cover (v206).
- Engaged mark: set by attacking (or an attack ability), not by taking damage; cleared at the end of an own turn without an attack and by retreat (retreat flag instead) (v158).
- Retreat: ×1.6 movement toward the rally point (HQ or a designated outpost), received accuracy ×0.5, no return fire; not after attacking this turn;
  walks on by itself each turn start until within 3 hexes of the rally point (v140); reaching it at its turn start, it may
  still act that turn (its move is spent) (2026-11-28).

## 5. Crew weapons (MG, mortar, AT / AA / field guns, rockets)
- Packed: can move and turn the arc, cannot fire. Emplaced: cannot move or turn, fires from the turn after emplacing (v159).
- A team weapon with fewer living crew than `min_crew_to_move` (2, `data/balance/crew.json`; the gun itself not counted) cannot move, pack up
  or retreat: it stays where it is. A retreating towed gun that falls below it is left `DECREWED` on its hex (capturable, destroyable) and its
  crew retreats on as its own unit; with no free hex beside it, or a carried MG / mortar, it stops where it is (user 2026-12-06).
- Towed guns go on vehicles only (an own vehicle whose hold takes heavy weapons; packed): `towed_gun_slots` light 1, heavy 2. Heavy guns (the gun
  entity has no CoH3 move: 88 mm Flak 36, Cannone da 105, 3-inch M5, 17-pdr) never move or retreat on their crew (user 2026-12-06).
- Emplaced: received damage −10 %, suppression −20 %; emplacing spends the remaining move; a crew that fired cannot pack up; only MGs emplace inside buildings (v159).
- Packed crews stay packed until the player emplaces them (playtest 2026-12-11; v206 set them up by themselves). Crews at game start begin emplaced, new / unloaded crews begin packed (v159).
- Watch fire (toggle, default on): an emplaced direct-fire crew with a limited arc fires once per enemy turn, without return fire, at a visible enemy moving into range and arc (v159).
  AT weapons have no watch fire (v198). MG cover fire is gone (v159).
- Concealment: an emplaced crew in cover that spends a whole own turn without firing becomes concealed (seen from 2 hexes, lost on moving / firing) (v159).
- Crews turn for free while packed (no mortars / artillery / Nebelwerfer); turning lives in the turn stage, 거치 / 거치 해제 stay in the skill tray (v189).
- Indirect fire (mortars, howitzers, SPG artillery, rocket launchers) may target hexes out of own sight inside range and arc:
  blind barrage = the unit's shells (rof, at least 1) land at random within radius 1 (7 hexes) of the aimed hex and hit whatever stands there;
  first tap marks, second tap fires; no return fire, the log names no target. Targets in sight keep the aimed shot (v212).
  Built 2026-12-11 (`AttackHex { unit, hex }`, `logic/combat` blind fire): indirect weapons without `needs_sight` fire at a hex
  their side does not see, in range and arc; accuracy ÷ the weapon's CoH3 fog multipliers (angle × distance, imported per weapon
  2026-12-11; most 1.25 × 1.25 → ×0.64) and the spread one hex wider (`data/balance/indirect.json` blind); ammo, action and reload
  as an attack; no counter fire. Attack mode outlines those hexes red; the first tap shows the landing area, the second fires.
  A seen hex is attacked through its target as before. The AI fires blind when it has no attack: first at hexes enemy guns
  fired from (counter-battery), then at the nearest enemy-held point it cannot see. Counter-battery (built 2026-12-11,
  `logic/vision` sound.js): the hex an indirect weapon fires from is marked for the opponent during its next turn (an amber
  dashed ring); fire at a marked hex has no blind penalty and aimed spread.
- Indirect fire from CoH3 data (v214, `js/0125` generated by `tools/coh3_indirect.py`, applied in `js/0145`):
  damage ×0.36, penetration ×0.12, AoE falloff (averaged over a 5 m squad spread) and scatter from the game JSON; range = the game's current range.
  Raw HE rule: a direct hit lands on one man (at most his HP), the falloff splashes the others up to the member cap; a miss splashes half.
  Accuracy (one rule for every weapon that hits by scatter, 2026-12-07) = CoH3 accuracy a + (1 − a) × the chance a missed
  shell still lands on the target hex (scatter ellipse at each band's distance); CoH3 artillery mostly has a = 0.
  Of the shells that land on a squad's hex only the share a ÷ that accuracy (weapon `attack.direct_share`) strikes a man
  for full damage; the rest land among the squad and hurt up to the CoH3 member cap by blast (falloff at the 2.5 m spread)
  only — a mortar shell no longer kills a man outright (2026-12-08, D6). Vehicles take whatever lands on their hex.
  Turn values — shells per attack / reload own turns / member cap: 81 mm 1/0/4 · 75 mm pack 1/0/4 · Scott 1/0/3 · 105 mm 1/1/4 · Priest 1/1/4 ·
  Whizbang 2/1/4 · 150 mm sFH 18 and Hummel 1/1/5 · Wespe 1/1/4 · 210 mm 1/2/3 · Nebelwerfer 2/2/5. A reloading unit cannot fire or return fire.
- 105 mm concentrated barrage ability: 6 shells (CoH3 HE barrage), cooldown 4 turns (v214).
- Rocket volley ability (Whizbang, Nebelwerfer): 5 rockets, radius 2, all land in the turn it is fired (v212).
  Delayed barrages (built 2026-12-18, user; v214 concentrated fire): a barrage ability whose weapon is of a `delayed` indirect
  class (`data/balance/indirect.json`: mortar, light gun, SPG, heavy howitzer — 42 abilities) is paid, cools down, spends
  the action and reveals and sound-ranges its gun when ordered, but its shells land at the start of the firing side's next
  own turn (the `strikes` phase), each as the gun fired it, even if the gun has died, moved or packed up since. The area
  (aimed hex + spread) is shown to both sides as red hatched hexes until then. Rocket volleys, assault guns, grenades and
  normal indirect fire land at once. Forward-observer abilities are not built. The AI scores a delayed barrage at a target
  that can walk away (not a structure, set-up team weapon or garrison) × `ai.json` attack.delayed_factor (0.5).
- Emplacements: large (7 hexes: centre + 6 neighbours, all open ground) = 105 mm howitzer pit 320/60, 210 mm 360/60, 88 mm Flak 320/65;
  Pak bunker, 20 mm Flak, mortar pit stay 1 hex. Any footprint hex selects the emplacement and blocks movement (v134, v212).
- Marks: packed = yellow badge, emplacing this turn = yellow tripod, emplaced = no mark (v206).

## 6. Vehicles: facing, turret, reverse
- Hull facing changes only by moving or by a turn action: up to 120° costs 1 move, wider turns 2 (up to 180°) (v197).
  A turn points the unit at any angle (vehicles and team weapons alike; a move faces the step's direction) (playtest 2026-12-11, v130 free aim).
- Turning: long-press drag or the 선회 tile opens the turn stage; the tray shows only "선회 확정" (no ✔ icon); empty-spot tap cancels;
  the red fire tiles follow the proposed arc while dragging; no text prompts (v185, v189, v190).
- Vehicles may turn after attacking (v191). Emplace then pack in the same turn keeps the new direction (v191).
- Split turrets (turret aims, hull stays; hit zones follow the hull): Sherman, Grant (upper turret), Chaffee, Stuart, Easy Eight, Pershing,
  Dozer, M18, M8 Greyhound, M16 · Pz IV, Pz IV cmd, Pz III L, Panther, Tiger, Puma, Wirbelwind (v183, v191, v192, v195).
- Turret hold: while engaged the turret keeps its absolute aim when the hull moves or turns; at the end of the owner's turn every
  unengaged turret swings back to the hull; no manual realign tile (v194).
- Fixed guns, 120° arc around the hull, attacking turns the hull to the target at no move cost but only inside the arc:
  StuG, Brummbär, Marder III, Wanze, Stummel, Sd.Kfz. 221 sPzB · M3 GMC (v185, v186, v187, v191, v193).
- Artillery has no firing arc (v188).
- Reverse ("후진" toggle, every vehicle): move tiles inside ±60° behind the hull at +1 move per hex; the hull keeps its facing;
  the toggle switches off after one move (v196, v197).
- Movement animation by weight class (v207; 2026-12-28): infantry, crew-carried and pushed crew weapons, and ultra light /
  light / medium / heavy vehicles by their CoH3 move class; each has its time per hex and turning speed (a turn is
  animated, not snapped), and a whole move plays within its class's cap (`presentation/animation/motion.js`).

## 7. Support actions
- Repair: every engineer-type unit and recovery vehicles; full amount even when engaged (v140, v158).
  The repaired vehicle carries the repair mark until its side's next turn: received hit chance ×2 (cap 100 %), received damage ×2.
  The repairer cannot attack or use abilities in the turn it repairs, and cannot start repairing after attacking (v158).
  Built 2026-12-11 (`logic/lifecycle` repair, `data/balance/economy.json` repair, `combat.json` repaired_received): a unit
  whose CoH3 abilities hold a repair ability (engineers, pioneers, sappers, recovery vehicles) repairs an own vehicle within
  1 hex as its action (so never after attacking, and no attack or ability after it), free: the first critical it suffered,
  else each living member +12 % of its full HP (recovery vehicles +24 %; legacy 30 / 60 of a 259 HP Sherman). Tray: a
  wrench tile per vehicle it could fix now; the first tap shows the vehicle in blue, the second repairs. The AI repairs too
  (`data/balance/ai.json` repair): a repairer fixes the own vehicle in reach with a critical, else the lowest HP share below
  80 %; with none in reach it walks to the worst one within 6 hexes (ai.json repair.walk_range), and it mends a damaged
  own building or bridge in reach.
  Structures (legacy L6, 2026-12-11, `RepairStructure { unit, structure }`): a repairer squad mends a standing, damaged
  structure it could rebuild (own HQ and tier buildings, neutral bridges; not houses) with any hex within 2 hexes: +100 HP
  per order up to full, its action, free (economy.json repair.structure_hp). Tray: a wrench tile in the Buildings tray per
  structure it could mend now.
- Healing out of combat at turn start: HQ +20 within 3 hexes, medical vehicles / medic bunkers +15 within 3 (v140); none while engaged (v158).
  Built 2026-12-11 (`logic/lifecycle` heal, `data/balance/economy.json` heal): at its side's turn start an own infantry squad
  or crew that is not engaged (and not riding in a transport) gains 20 HP from its standing HQ within 3 hexes and 15 from each
  own unit with the CoH3 `healer` tag (medical trucks, ambulances, medical half-tracks) within 3; at most max(36, 20 % of its
  full HP) per turn (legacy v127 cap). The weakest living man takes it first; dead men stay dead (reinforce brings them
  back); a crew's gun is not healed (vehicles are repaired, §7 Repair). A unit's own upgrades heal it too (2026-12-28, item 7):
  Medical Supplements 32 HP a turn out of combat; the Stuart survival package repairs its vehicle 92 HP a turn (within the
  cap) on a turn after it did not move.
- Conversion (2026-11-26, replaces v208): CoH3 field conversions to another blueprint (`data/rules/conversions.json`), anywhere,
  out of combat (not engaged), for the listed cost and the unit's action; in place, keeping id, hex, facing and veterancy;
  each member keeps its HP share (dead men stay dead, new members start at the unit's share). CoH3's battlegroup-tied
  conversions (M1919 → M2HB, Scouts → Pathfinders …) are base and their targets upgrade-only (2026-12-11, user); the global
  M4A1 → M4A1(76) is research-unlocked. The Panzer III gun swap (37 mm → 50 mm L → 75 mm), the StuG III short ↔ long gun
  and the US halftrack exchangeable parts (Quad / 75 mm / Medical / Assault) are conversions at CoH3's upgrade cost
  (2026-12-28, user: `coh3_upgrade` names the upgrade). Weapon upgrades on the same blueprint (221 Panzerbüchse 41, Demo
  Sappers) are upgrades, not conversions. Squads reached only by conversion are not produced by buildings.
- Weapon kits (2026-11-28): a squad buys an upgrade from its CoH3 upgrade list (cost, limit per squad, its action; also
  while engaged, 2026-12-11, user); each kit's weapon replaces one model's main weapon (e.g. riflemen BAR: one Garand becomes a BAR). Requirements
  are CoH3's (research / battlegroup unlocks, or a building of a type): held in `teams[t].unlocks`, which research and
  doctrines will fill (not built; `?unlock=all` in the greybox for testing). Build time not modelled yet.
- Upgrades beyond kits (2026-12-28, item 7, docs/upgrades-plan.md): CoH3 squad upgrades whose effects the published data
  leaves out get them by hand in `data/rules/upgrades.json` (each quoting coh3stats); bought like a kit. A kit may arm
  several men (Thompsons, StG 44, bazookas: `members`); on a vehicle an upgrade's weapon is one more mount (pintle and hull
  MGs); `replace_weapon` swaps a weapon (221: MG 34 → Panzerbüchse 41; Panzerjäger: two Panzerbüchse → one Panzerschreck);
  `stat` adds to or multiplies the stats veterancy uses (side skirts +80 HP, spotting scopes +10 m sight, communication
  cables capture ×1.33, Long War Veterans XP gain ×1.25 and an XP grant by weight class); `add_members` adds men at full HP
  (Commando bolster); `heal` (§7 Healing). Upgrades made only of weapons are under Weapons in the menu, the rest under
  Upgrades (⚙). Still pending: upgrades with no published number (Wehrmacht and 4×4 side skirts, 221 radio, 4×4 Scout
  Commander), packages whose ability is not imported. Doctrine passives stay out (a doctrine brings units only). Not drawn
  on the vehicle models (3D work paused); the AI buys those a duel can measure (§2 Computer player, Refits).

## 8. UI conventions
- Tile colours: green = move (selected path a little darker, blinking), red = attack range (smoke and grenades too), yellow = buff / heal only,
  blue = deploy / unload / drop / spawn (v30, v31, v32, v175; skill colours: `SKRGB` in `0300_17b_v30.js`). Each also has a shape
  (2026-11-28, art direction §3.1): move thin solid, targets corner chevrons, area diagonal hatch, blue dashed; no state by colour alone.
- Two-tap actions: first tap previews (path + move cost, or skill result), a second tap on the same hex executes, anywhere else cancels (v30, v175).
  A tap off the map or on a hex the selected unit cannot use drops the mode, else the selection (2026-12-11).
- Interaction phases (2026-11-28): selecting a unit shows its move tiles and red outlines on the enemies it can attack now (2026-12-11); preparing anything else (attack, skill,
  deploy, disembark) hides them and shows that step's tiles; an empty tap goes back to moving. Attack: red outlines on the
  targets. Skill (incl. mortars and artillery that attack only by skill): red outlines on the castable range (or targets);
  the first tap on one shows the area in orange (where the shells may land, or the smoke), a second tap casts. Deploy
  (production, building, paradrop) and disembark (a unit inside, or a passenger picked from its transport): blue outlines
  on the valid hexes, one tap places. Boarding: a selected unit taps its own transport (or a building to garrison), or a
  selected transport marks adjacent own units that can board with a B icon and blue outline; a tap boards that unit.
  Resupply: a selected supply vehicle marks adjacent own units short of ammo with an S icon (before B); a tap resupplies.
- Firing arcs (2026-11-28, `data/balance/combat.json` weapon_arcs_deg): only machine-gun teams (120°), anti-tank heavy weapon
  teams (AT guns, 60°) and fixed-turret vehicles' guns (casemates: StuG, Jagdpanzer, Marder …, 60°) have one; every other
  weapon fires all round, and indirect fire (mortars, field guns, artillery, self-propelled guns) always does, whatever
  carries it (CoH3's per-weapon arcs are not used). Indirect fire has a minimum range (mortars 2–3, towed field guns 2,
  rockets, SPGs and heavy artillery 3; `data/balance/indirect.json`), except short-barrelled self-propelled guns and
  assault tanks (Brummbär, Stummel, Scott, M3 75 mm GMC, Semovente 75/18): none (2026-11-28). A selected unit with an arc shows it as a thin yellow solid
  line out to that weapon's range, the hexes inside the fan within range tinted yellow: its attack range (2026-12-11). Turning: the Rotate tile (heavy weapons: in Set up / rotate) opens the turn stage — drag
  on the map to point the unit (the arc follows), then Confirm (or Cancel); vehicles pay their hull-turn cost (v188).
- Tray (2026-11-28, docs/ui-ux-plan.md §4.4): direct orders, abilities and Rotate in the primary tray; Weapons,
  Construction, Set up / rotate (heavy weapons), Production and Research behind a category button; units described by role,
  strength against infantry and armour and best range, not every weapon number.
- Resupply (2026-11-28, v127 values, `data/balance/ammo.json` supply): supply vehicles are logistics vehicles that are not
  medics (trucks, Kettenkrad, Weasel); each carries 20 supplies. One supply fills an adjacent own squad or team weapon to
  full ammo, or gives a vehicle or structure +4; no action is spent. A supply vehicle next to its own HQ at its own turn
  start restocks to 20.
- HP preview: the banner HP bar shows the expected loss as a black section fading in and out; no numbers (v33).
- Flow (2026-11-28, D3-3e): an attack preview shows a panel at the top centre (shooter → target, expected HP loss %,
  expected kills when any, suppression, range band and cover; taps pass through it to the map, 2026-12-11); Undo (↶, above Next unit) takes back moves the store allows
  (no reveal, never attacks); a long press (450 ms) shows a unit (own or a seen enemy, expanded, read-only; its range with its
  longest weapon tinted yellow, a circle or its firing arc, 2026-12-11) or a hex
  (terrain, cover, infantry / vehicle move cost, elevation, smoke left) in the card without selecting, and the next tap only
  closes it; back (Esc, Android back) steps out: card / sheet → mode → category → selection; two-finger twist turns the map
  60°; PC keys Space end turn, Tab next, A attack, Z undo, L roster, Esc back, Q / E turn map, + / − zoom.
- Roster (2026-12-27, v214's drawer): a tab on the left edge with the number of the side's own units opens a list of every
  own unit (its map banner, name, men, state: ready, move left, moved, fired, done, overwatch, aboard, in building, morale)
  in the order made, then its standing production buildings (research under way); a row selects that unit or building and
  brings it into view; a tap on the map, Back or the tab closes it. Only the side playing, never while the computer plays
  or events play; enemies are never listed. Next unit also brings the unit it picks into view.
- Playback (2026-11-30, D3-4): a command applies at once, then its events play on the map — a unit walks hex by hex,
  a volley flies as one streak and bursts on a hit, a destroyed unit fades where it stood, a killed man falls and lies
  where he fell, a squad kneels at work while it builds, rebuilds or clears a wreck; meanwhile input waits except
  camera moves, speed (1× / 2×) and skip (»); the camera glides to an off-screen event and back afterwards. Hot-seat:
  ending a turn raises a full-screen curtain ("Red — your turn", the turn, own losses, enemy units destroyed, points
  taken / lost since that side's last turn); a tap lifts it.
- Map UI (2026-11-28, D3-3d): unit banners (CoH3 style: a 3:4 shield with a 130° point at the bottom, no outlines, dark parts
  slightly see-through; everything on it opaque; set-up, cover and action as larger outlined icons
  outside the shield, no circles) show one continuous HP line for the whole unit in the faction colour; round status icons
  along the top (concealed, damaged, ammo, building), veterancy stars under them, the class icon
  in the middle, men alive top-left (black on a white circle ringed in black), a set-up team weapon as a circle in the top row, cover bottom-left (one shield: green heavy / trench / garrison, yellow light, red negative, none without cover), the most urgent engagement state bottom-right
  (retreating > pinned > suppressed > reloading > fired > overwatch; CoH3 signs: suppressed a yellow and pinned a red
  inverted triangle with an exclamation mark, retreating a red down arrow with a white one), move points left at the bottom (own units), kit weapons below the banner, outside it; a banner keeps its size and every mark at every zoom (2026-11-28, user). Each faction has its own colour, changeable at any time (`presentation/render/colours.js`); when both sides
  share a colour they fall back to blue / red. Capture and territory colours (points, sector borders) are never the
  faction's: blue for the side that moves first, red for the other (2026-12-11, user; CoH3-like); fog of war tints hexes the
  side does not see and hides enemy units it cannot see; the move preview draws its path with a pip per hex and the destination's cover as the banner's icons: its
  ground cover at the centre and a shield inside each covering edge, lit where a seen enemy that reaches it (else the
  nearest) would shoot through, faint otherwise; while an own unit that takes cover is selected, the cover-giving edges
  around it are drawn on the ground as three-tone bands in the cover colours (2026-12-28, `docs/map-presentation-plan.md`); the attack preview draws the sight line (solid clear, dotted
  obscured, cross blocked).
- No instructional text on the map or in prompts ("tap again to …", landing labels) (v31, v188).
- Sound (2026-12-11, `presentation/audio`): short synthesised cues as events play (shot, unit destroyed, enemy spotted,
  unit ready, rank, point captured, turn start) and a tick on taps; at most three a batch; volume in Settings (Off / 30 / 60 / 100 %).
  Full screen: the ⛶ button in the top bar (landscape lock where the browser allows; hidden where full screen is not offered).
- Angular UI: border-radius ≤ 2 px; frame order cream edge > matte grey shade > blue-grey plate; unit card, tray buttons and combat previews use the same plate (v204).
- Turn-end button: icon only; no idle-unit popup; briefing / log reachable from the settings menu (v205; the rewrite's log is in the pause menu, §2).
- Theme presets taken from CoH3 UI colours only (v205).

## 9. Visual direction
- Name "Burning Front" (v210). Battlefields of several eras and places, not only the Ardennes 1944: game-wide UI (lobby, title) names no single setting; place and date belong to each map's briefing (v211).
- Art direction (2026-11-28): `docs/art-direction.md` — stylized authenticity (CoH3 mood, Into the Breach readability):
  readability wins over historical accuracy (by light, value, colour and markings; models stay true to scale: every squad
  member drawn, vehicles at blueprint dimensions); ground low contrast, cover medium, units highest; sides by plates (blue side
  steel blue, red side rust, neutral bone), factions by uniform, silhouette and mark; charcoal UI (2026-12-28, was gunmetal + navy); illustrated 2D
  icons on NATO map-symbol shapes.
- No flags or antennas drawn on vehicles (v181, v183).
- Camera (2026-11-28): quarter view — the map turned 45° and seen from 35° above the ground (ground depth × sin 35°); raised
  ground lifted by its elevation (the painted ground: one continuous surface, each level a slope about two hexes wide with
  hillshade, no cliffs, 2026-12-20; the rules keep the whole-number elevation; the greybox keeps raised hexes); units upright. The greybox uses it now (`presentation/greybox` createView yaw /
  pitch); the real renderer (D3) follows it. The angle stays fixed; the map turns (buttons / Q E 60°, a two-finger twist by its own angle) and zooms (×0.5–3,
  buttons, mouse wheel, two-finger pinch), both gliding smoothly with the screen middle kept on the same ground point;
  one finger (or a mouse) dragging pans the board, and a drag is no tap; in the turn stage a drag aims instead (2026-11-28; 2026-12-11 mouse too).
- Terrain (2026-12-18): the ground is painted as continuous land in each map theatre's looks (`data/art/terrain.json`;
  North Africa when a map names no theatre), not as tiles; roads, streets and trenches run as smooth lines through the hex
  edges, roads at real width (2026-12-21, S6: an Italian or winter road ≈ 4.5 m of gravel with shoulder, ruts and crown,
  a desert track ≈ 3.2 m with two ruts, a street ≈ 4.8 m with kerbs); trenches are cuts with depth (2026-12-26, S7: ≈ 1.4 m
  wide with spoil on both lips, the wall facing the light lit, fire bays and traverses; the map's and the ones engineers
  dig alike; a run of sandbags on each fire bay's outer lip), men at rest in a trench hex stand along it sunk to the waist,
  and a set-up team weapon stands in a round gun pit ringed with sandbags, open behind and, for a long barrel, in front
  (S7 batch 2; look only); so do the gun emplacements, their guns manned by two men (four on the 88 and the 210 mm
  Obice, structure batch 2), and the fighting positions as a pit alone (S7 batch 3; look only: an emplacement's crew is
  not a squad); a gun too big for a pit in its hex gets a horseshoe of bags, open where its trails, legs or men pass the
  ring, and the 88 is set up on its cross with the bogies taken away; a team weapon set up in a trench hex stands in the
  trench, with no pit (S7 batch 4, look only); a set-up gun stands in the middle of its pit, the 88 on the centre of its
  cross with all its men inside the ring (2026-12-26, look only); the British and Afrikakorps base defences are MG nests
  (structure batch 1); the German bunkers and base defence are Tobruks, concrete roofs flush with the ground round a
  neck or an octagonal pit with the MG gunner or mortar crew standing in it, the command bunker with a periscope and
  aerial, the relay point with a crank mast, and the anti-tank bunker a PaK 40 behind a concrete parapet (structure
  batch 3, look only); the 25-pounder emplacements are the gun on its round firing platform in a gun pit, the BL 5.5-inch
  ones the gun with its wheels and trails out through its pit's ring, four gunners on each (structure batch 4, look
  only); the Pantherturm is a Panther's turret on its ring in a concrete roof flush with the ground and the Tourelle a
  French fortress turret, a steel drum with two short 75 mm barrels in its armoured collar, each turning on its own
  (structure batch 5, look only); the Hardpoint is a 2 cm Flakvierling 38 turning in a ring of dry stone and sandbags
  open behind, its gunner on the seat and two loaders beside, the tunnel entrances a plank collar round a dug opening
  with steps down to a door set into the earth over the gallery and the spoil heap beside (the Network's bigger), and
  the dead drop crates, jerrycans and flimsies, the back half under a camouflage net (structure batch 6, look only), so
  no unit structure is a token any more; a dune is ground, not an object on it:
  rippled sand risen into a soft ridge about a metre high (a snowdrift in winter; S8, look only: its cover, sight and cost
  stay the object's); soft patches, craters and tyre
  tracks dress the ground (look only, seeded by the map); the hex grid is a faint
  overlay shown only while an order is being chosen (tiles on the board; 2026-12-21, S5), so the ground shows no hex
  outline otherwise: props spread over their hex, capture points ringed round, a building's owner tinted softly under it
  (docs/terrain-asset-plan.md, docs/scale-terrain-plan.md).
- One human scale (2026-12-20, user; was 2026-12-11 for squads only): every man is drawn 1.5× life size
  (`data/art/infantry.json` figure_scale) so he reads on a phone. Squad soldiers keep their formation spots; team weapons and
  vehicles are drawn 1.5× as a whole with their crews, riders and crew spots, so a tank or a heavy gun may reach past its
  hex (docs/scale-terrain-plan.md S1). Open-topped vehicles show their crew in their seats (a turret's crew turns with
  it); closed tanks show none (S2). The cover men use grows with them: walls, sandbags, fences, hedges and wire 1.5× along
  their edges, man-made props (crates, drums, carts, hedgehogs) 1.5×, buildings 1.5× taller on their own hexes (storeys,
  doors, roofs); bridges and the jetty keep their decks, trees and rocks their size (S3).

## 10. Decided, not in the code yet
Confirmed 2026-11-25 (rewrite):
- Per-unit ammunition stays: each attack spends ammo; supply trucks / supply sources refill it. Capacities
  (`data/balance/ammo.json`) raised ×1.5 on 2026-11-28 after the G-4 time-to-kill report.
- Per-unit fuel consumption is removed: vehicles move without spending unit fuel. Fuel remains a faction resource (prices, upkeep, income).
- Release scope: North Africa and Italy only (factions: Afrikakorps, British Forces, US Forces, Wehrmacht); free web release.
- Campaign: veterancy does not carry over between missions.
- Data authority: all unit stats, weapon values and mechanics come from the CoH3 data (`data/source/coh3`), converted and tuned
  for turns and hexes. v214 is a gameplay reference only, not a data baseline; differences from v214 are reported, not errors.
- Unit state: every unit is in one state on each of six axes (action, stance, location, morale, lifecycle, visibility);
  behaviour comes from these state machines (`docs/unit-state.md`). Critical conditions are a set on an active vehicle.
- Fire rate (replaces the §1 fraction carry-over): the CoH3 rate per range band comes from CoH3 timings (aim, wind-up / down,
  burst, cooldown, reload; the last shot of a magazine waits max(reload, cooldown), 2026-12-08) over a 6 s fire window; the game uses whole shots, and expected damage per turn stays the CoH3 rate:
  · small arms (volley): whole damage per shot (≥ CoH3 damage ÷ 6) and whole shots, the largest damage that keeps every
    band within 5 % where possible; suppression per shot scaled the same way (Kar98k: 5 / 4 / 4 shots at 5);
  · tank guns, AT guns, infantry AT (and small arms slower than one shot per turn): one shot per turn, damage × rate
    (Sherman 75 mm 120 → 125);
  · artillery (mortars, howitzers, heavy artillery): CoH3 damage per shell kept; rate rounded up as shells per turn or
    reload turns, accuracy × (CoH3 rate ÷ game rate) (81 mm: 1 shell, accuracy ×0.58 — its 7 s cooldown counted since 2026-12-08; 105 mm: 1 shell every 2 turns,
    accuracy ×0.83); further balance through reload, scatter and accuracy overrides. Artillery too slow for normal fire is
    fired by abilities only;
  · grenades and mines: one shot per use at CoH3 damage. Settings: `data/balance/fire-rate.json`.
- Numbers are whole wherever possible (rounded): shots, damage per shot, HP, cost. Small arms pick a whole damage per shot
  and whole shots together (Kar98k: 5 / 4 / 4 shots at 5; Garand: 13 / 9 / 7 at 3); single-shot damage is rounded
  (57 mm AT 202 / 201 / 199). Only ratios (accuracy, multipliers) keep two decimals.
- Factions and data sets: Wehrmacht, US Forces, Afrikakorps from their CoH3 sets. British Forces are one faction
  (2026-12-03, user; was British and British North Africa): CoH3 `british_africa`'s buildings, squads, doctrines and
  research, plus the CoH3 `british` (Italy) squads with no North Africa version — 2-pounder AT gun
  (`production.json` `races`, `exclude` drops the Italy duplicates). Saves from before load as British.
- Roster: units CoH3 produces, builds, spawns by upgrade or calls in, plus units restored from v214 (Fallschirmjäger,
  Fallschirmpioniere, medical half-track, Stummel, recovery vehicle, medical truck; US ambulance, recovery vehicle).
  British North Africa: every CoH3 `british_africa` squad, incl. Commandos, Crusader 57 mm, Priest. Missing stats come
  from comparable units (`clone` in roster.json). Cut by design (2026-12-11, user; `cut` in roster.json, with the reason):
  duplicates and unnamed squads — US Sherman Bulldozer ×2, second 4×4, 6×6 and medical 4×4 trucks, the three partisan
  squads; German 222 specialist, tank-hunter Panzergrenadiers; British CWT 15 flatbed and Australian supply truck, the
  unnamed T1 squads (sniper, SAS, Indian infantry, officer, medic), commando Vickers, Marmon-Herrington, Valentine.
  Afrikakorps' Goliath is cut too (2026-12-14, user).
  Afrikakorps' Stuka and 88 half-tracks are made only in the Heavy Weapon Kompanie (T3A), not both T3 branches.
  Every unit coh3stats.com lists with an English name is in the roster too (e.g. Assault Grenadiers, Guastatori, Folgore,
  Panzer IV for Afrikakorps); squad price, population and build time come from coh3stats where it has the unit.
- No battlegroup call-ins and no doctrine buildings (2026-11-26, 2026-11-28): units no CoH3 production building makes
  (doctrine / battlegroup units, restored v214 units) join a tier building — of their CoH3 tier tag when they have one, the
  most similar one otherwise. Doctrine-unlocked: CoH3 battlegroup units (only called in by an ability, only listed on
  coh3stats, or a CoH3 building makes them only once a battlegroup is picked: the squad's production requirement names a
  battlegroup upgrade, e.g. Easy 8, Panther, Churchill; 2026-12-11). Squads only a CoH3
  campaign company unlocks are left out (M5 Stuart, Stuart "Blade"); the British 2-pounder is kept by hand (`unlock`). Research-unlocked: heroes, heavy armour and pricier variants that no CoH3
  building makes, and targets of research conversions. Everything else is base.
  Non-tank support vehicles (trucks, ambulances, medical and recovery vehicles) are produced in the faction's Tier 2 building.
  Research (2026-11-28, `data/rules/research.json`, `node tools/coh3/research.js`): a production building researches one item
  at a time, paid at start; it finishes after its turns (counted at the side's turn starts, paused while the building is
  destroyed) and the side holds it from then on. Items: the CoH3 research upgrades the building lists that abilities or
  weapon kits require (CoH3 cost and time, e.g. US Riflemen grenades 100 MP / 10 fuel, 3 turns), and the building's research
  units (half the unit's price, 2 turns; data/balance/economy.json). A researched unit is produced there and opens the
  conversions to it.
- Doctrines (2026-11-28, `data/rules/doctrines.json`, `node tools/coh3/doctrines.js`): four per faction, three for
  Afrikakorps and British, who have fewer units (2026-12-11, user: fewer choices), each made of one or more CoH3 battlegroups (`merge`), one theme each — infantry, mechanized, airborne,
  anchor (holds a line: anti-tank, artillery, defences), roamer (mobile flanking and raids), special operations:
  US Infantry (the only way to Rangers: no Riflemen → Rangers conversion), Airborne, Mechanized (Armored + the Priests),
  Special Operations; Wehrmacht Mechanized (+ Breakthrough,
  Siegebreakers, Terror), Blocking Force (+ Defense), Coastal (+ Last Stand), Luftwaffe (+ Fallschirmjäger and
  Fallschirmpioniere, no longer base, and the LG 40 recoilless gun, air-dropped like them); Afrikakorps Armoured (Armored Support + Elite Forces + Panzerjäger Kommand +
  Subterfuge), Italian Combined Arms (+ the L6/40s), Italian Infantry (+ Kriegsmarine, Italian Airborne); British
  Armoured (+ Royal Engineers without the captured German vehicles, Polish Cavalry), Commonwealth Defence (Australian Defense + Indian
  Artillery + Canadian Shock + Canadian Vanguard), Special Services (+ Air and Sea). The US French,
  Brazilian and Partisans battlegroups are gone with their squads, US Heavy Weapons is gone.
  A doctrine brings units only (2026-12-11, user): what enhances or transforms a unit is base — CoH3 battlegroup
  conversions (M1919 → M2HB, Pioneers → Sturmpioneers, Tiger → Tiger Ace …) need no doctrine and
  their targets are upgrade-only (`upgrade_only` in conversions.json: never produced); the importer drops battlegroup
  requirements from weapon kits and unit abilities (Grenadier flamethrower, Riflemen M1919A6, Priest airburst …).
  A side picks one per match, in any own turn, free; it unlocks at once the battlegroup's units (produced in their
  tier building), its CoH3 upgrades (abilities and kits that require them) and the conversions to its units. No command
  points and no battlegroup tree: the whole battlegroup opens (recommended values). A unit CoH3 names in two battlegroups
  comes with either; a squad's production requirement names its battlegroup first, then the battlegroup whose
  abilities or upgrades name it; units CoH3 names in none are placed by hand (`assign`).
- Hero units (CoH3 unique units: Major Russo, SSF Commando "Torch", Tiger Ace, boss Tiger, Torch Obice) are in the roster;
  at most one of each per side (`data/rules/roster.json` heroes).
- Abilities (2026-11-28, `logic/skills`): UseSkill fires the ability's CoH3 weapon `shells` times at a hex (each shell lands
  there or within the spread and hits whatever stands where it lands; no return fire) or at an enemy unit in sight (it fires
  back as after an attack). Paid in resources (no ammo), spends the action, then cools down for its CoH3 recharge in turns
  (barrages: their class cadence). Needs its CoH3 requirements: research (`teams[t].unlocks`), the squad's upgrades,
  veterancy rank. Hex targets must be seen unless CoH3 lets the ability fire into the fog. Built: grenades, satchels,
  Panzerfausts, special shots and barrages with published shells (125); buffs, toggles and off-map strikes are not.
- Smoke (2026-11-28, recommended): a smoke ability (48: smoke grenades, rifle and mortar smoke, smoke shots, vehicle
  dischargers) covers the target hex (its own hex for dischargers) and the hexes within CoH3 reticule radius ÷ 7 m rounded
  down (grenades 1 hex, mortars 7, heavy guns 19) for 2 turns (`data/balance/vision.json` smoke_turns). No sight line passes
  through, into or out of a smoked hex (neighbours still see each other); indirect fire at a hex is unaffected.
- Barrage abilities take their attack power from CoH3 ability data: the ability's weapon item → weapon (damage, AoE,
  penetration, scatter) × NUM_SHOTS shells; recharge ÷ 10 s → turns (e.g. 81 mm barrage 6 × 100, 2 turns; 105 mm howitzer
  6 × 160, 6 turns; Hummel 6 × 200, 5 turns). Off-map strikes: CoH3 does not publish their shells; set in doctrine design.
- Indirect fire for turn play (`data/balance/indirect.json`), normal fire and barrages alike: one volley every N turns —
  mortars 1, Priest / Hummel / Wespe (and Bishop) 1, light guns 1, 105 mm / 155-class howitzers and Obice 2, Nebelwerfer
  and other rockets 2. Shells per volley = CoH3 damage rate over N turns ÷ CoH3 damage per shell, rounded up (barrages:
  CoH3 shells × N × 10 s ÷ (CoH3 recharge + the time the shells take to fire, 2026-12-08), never more than CoH3), so a faster cadence fires fewer shells; shell damage stays
  CoH3; accuracy × carries the rounding. Range = CoH3 metres ÷ 7 capped (v214 ranges, 2026-11-28): mortar 10, light 10, SPG 14, rockets 12, heavy 15, assault 6.
  Spread: mortars and light guns land on the aimed hex; SPGs and heavy howitzers put each shell on a random hex within 1
  (7 hexes), rockets within 2 (19 hexes); on the hex where it lands the shell rolls accuracy against the units there.
  Examples: 81 mm barrage 2 shells every turn at ×0.72 (6 shells over 22 s firing + 20 s recharge); 105 mm barrage 2 shells every 2 turns over 7 hexes; Hummel barrage 2 shells
  every turn at accuracy ×0.67.
- Minimum range: indirect weapons cannot fire at targets closer than round(CoH3 min ÷ CoH3 max × our range) hexes, at least
  the class floor (mortar 2, light 2, SPG 3, heavy 3, rocket 3); direct fire keeps CoH3 min ÷ 7 (almost always 0).
- Rocket volleys in normal fire are capped at 3 rockets (as their barrage); their damage per turn is then below CoH3.
- Fire beyond sight: indirect weapons without `needs_sight` may target any hex in range, seen or not. Blind fire: accuracy ÷
  CoH3 scatter fog multipliers (angle × distance, usually 1.25 × 1.25 → ×0.64) and spread one hex wider.
- Counter-barrage: the hex an indirect weapon fires from is sound-ranged for the opponent until the end of the opponent's next
  turn (status flag `sound_ranged`); fire at a sound-ranged hex has no blind penalty, even out of sight.
- Weapon operation rules come from CoH3 weapon behaviour (`data/rules/weapon-flags.json`): ignores blockers, needs sight,
  anti-air, emplace required / faces target, friendly fire, piercing, hits all on miss / hit, attack ground, targets garrison,
  sniper kill, replaceable by upgrades, fire on move, reveals on fire.
- Status flags (`data/rules/status-flags.json`): stored or derived from the six state axes; e.g. reloading, low / out of ammo,
  repairing / being repaired, emplaced / setting up / packed, overwatch, engaged, criticals, decrewed, hero.
- Recrew and capture (approved 2026-11-25, `docs/unit-state.md` §6): a team weapon whose crew dies stays on its hex,
  decrewed, and any side may attack and destroy it (CoH3); a carried HMG or mortar leaves its CoH3 weapon entity (180 HP, armour 60,
  no wreck; lost with a crew killed inside a building or vehicle; 2026-12-27); an infantry squad with enough men spends its action to recrew
  own or enemy team weapons; destroyed vehicles leave wrecks (cover, obstacle, cleared by engineers).
  Vehicles are always standalone: never abandoned, bailed out or captured (2026-11-26).
  Dropped weapon pickups (later): only upgrade / slot weapons, never team weapons or base armament (2026-11-26).
- Unit turn: one move and one action (fire, ability, emplace, build, repair, board) in either order; firing after moving
  uses the weapon's moving accuracy; weapons that cannot fire on the move must fire first or not move.
  The move is a pool of move points: Move and hull Turn spend from it, in as many steps as it lasts (D2).
- Terrain (`data/rules/terrain.json`, v214 values): a hex has a ground (cost per move class: infantry / vehicle) and at most
  one object (crater, trench, bush, dune, rubble, debris, three forest densities, rock, tank trap) whose cost replaces the
  ground's. New grounds and objects (2026-12-18, user; design values, infantry / vehicle): hardpan 1 / 1 (gravel plain),
  wadi 1 / 2 with light cover (dry streambed), mud 2 / 3, marsh 3 / impassable with water's negative cover; scree 2 /
  impassable, light cover; olive grove 1 / 2, light cover, partial sight; vineyard 1 / 3, light cover; a line on a hex edge (hedge, fence, stone wall, low wall, balustrade, sandbag row, wire) adds a crossing cost;
  null = impassable. Buildings are structures with a footprint: nobody walks in (garrisoning is a command). Wrecks: infantry
  cross them, vehicles cannot. Units pass through friendly units but never stop on them; enemies block (D2).
  Shots that miss fly on into the line on the target's covering edge; shells damage what stands on the hex they land on.
- Overwatch is for machine-gun teams only (HMG team weapons, e.g. M1919 / MG42 / Vickers teams). An emplaced MG team that
  holds (does not fire in its turn) fires once in the enemy turn at the first enemy that moves into its arc, range and sight.
  Infantry with LMGs, vehicles with MGs and every other weapon never overwatch; this replaces crew watch fire (§5).
  Counter fire stays for all units (§4).
- Suppression has two states: suppressed (move −50 %, accuracy ×0.5) and pinned (no move except retreat, cannot capture);
  it decays at the own turn start, faster in cover. Values are tuned in data.
  D2 values (`data/balance/status.json`, 0–100): suppressed at 30, pinned at 80, back to normal below 20; decay 35 per own turn
  start, 50 in cover. Emplacing spends the rest of the move and the action; a packed crew stays packed until emplaced
  (2026-12-11). Veterancy XP = share of the victim's HP destroyed × its price; ranks at the CoH3 thresholds of each squad.
  Rank effects come by class (2026-12-10, `data/balance/veterancy.json`): infantry, AT infantry, engineers, snipers, MGs,
  indirect teams, AT guns, emplacements, artillery vehicles, transports, tank destroyers, heavy, medium and light vehicles
  (kind, role and CoH3 tags; first match wins), each reinforcing what the class is for. Effects stack by product over
  ranks, `_add` keys by sum: accuracy, received accuracy, attack speed (more shots, rounded), damage (× and + per CoH3 hit),
  received damage, suppression (×, then + per shot), penetration (×), armour (+ front and side), scatter (only shells that
  land by scatter: ÷ scatter²), splash members (+), weapon and ability range (base × multiplier + whole hexes, rounded;
  accuracy bands stay on the base range), sight (+ hexes), detection (a concealed unit is seen from + hexes further), move
  (×, rounded down), ability cooldown (×, rounded, at least 1 turn), ability cost (×, rounded), capture rate (×), build
  speed (work per turn ×, the fastest builder by the site) and HP (+ per model: a rank-up adds it to each living model, a
  reinforced man arrives with it). A rank-3 squad's power per cost stays within `power_gain` of its rank 0 (each class's
  tested squads, `tools/greybox/veterancy.js`). Balance (D6): units of one class, price
  and tier have comparable stats across factions: power per cost within the tolerance of the class mean (class groups in
  `data/balance/greybox.json`); the three 81 mm mortar teams share gun, barrage and kit. Weapon kits of one kind (the
  line-infantry LMGs) keep the kitted squad's power per cost (squad + kit price) within the same tolerance. Unit ammo lasts
  each role's longest expected fight (the top of its time-to-kill range, `greybox.json` `ranges`).
- Edge cover is directional: hedges, walls, fences and sandbags on a hex edge protect only against fire that crosses that edge.
- Vehicle criticals: a penetrating hit can roll engine damaged (move −50 %), immobilised, main gun damaged or crew shocked
  (no action next turn); chances from data.
- Destruction: tanks crush hedges and fences; HE damages buildings into ruins (cover changes); heavy shells leave craters (light cover).
  Craters (2026-12-27, `docs/craters-plan.md`): every shell of a cratering indirect class (`data/balance/indirect.json`
  `craters`: heavy guns, self-propelled guns, rockets; not mortars, light guns or assault guns), normal fire and barrages
  alike, digs a crater on the bare hex it lands on when its ground takes one (`data/rules/terrain.json` `craters.ground`:
  plains, field, hardpan, wadi; never roads or water, nor soft sand, snow or mud, where a crater's move cost would make the
  hex cheaper to cross). An airburst (CoH3 mid-air detonation, weapon `airburst`) digs none. A crater stays for the match.
- Map features (2026-11-26, `docs/map-design.md` §5): garrisonable buildings have HP by size (hundreds to thousands, HP bar on
  hover / select); when one collapses, every garrisoned infantry man dies and garrisoned team weapons are destroyed. Natural
  cover (fences, hedges, walls, debris) has HP and is destructible but shows no HP bar. Defensive structures (sandbags, wire,
  tank traps, bunkers) take HP and armour per faction from CoH3; they fall to explosives, fire, AT weapons and vehicle crush
  (tank traps cannot be crushed). Destroyed vehicles and emplacements leave wreck objects: heavy cover (green) for infantry.
  Every building, the HQ included, can be destroyed (§2). A weapon's CoH3 multiplier for the kind of feature it hits
  scales the damage (2026-12-27, `terrain.json` `coh3_target`): sandbags (`sandbag`: hand grenades × 3.75, rifle grenades
  × 2.5), wire (`barbed_wire`: grenades × 2.5), map buildings (`ambient_building`: mortars × 0.6, AVRE and Sturmtiger × 3)
  and HQ and production buildings (`building`); its penetration multiplier counts against the armour. Other features × 1.
- Walls, hedges, fences, sandbags and wire are drawn as free lines; a line occupies the hex edge between two hexes when it
  crosses the segment joining their centres (`docs/map-design.md` §2 B).
- Smoke blocks sight for 1–2 turns. A unit that fires is visible to the enemy until its next turn.
- Attack resolution (D2, `data/balance/combat.json`): every living member fires its main / secondary weapons (carried team
  weapons fire the crew weapon once; towed guns fire the gun; smoke launchers, grenades and ability weapons do not).
  Each shot: hit = CoH3 accuracy[band] × target size × weapon cover / target-morale modifiers × attacker morale (suppressed
  ×0.5, pinned ×0.25) × moving accuracy after a move × (1 + 0.3 × lost men ÷ (N − 1)) × retreating ×0.5 × obscured ×0.85 (≤ 1);
  then penetration = penetration ÷ armour of the face hit (front within 60°, side within 120°, else rear), else CoH3
  deflection damage; damage × cover and target-type modifiers × directional damage; emplaced targets take ×0.9 damage, ×0.8
  suppression. AoE weapons splash squads at the falloff for a 2.5 m spread (miss: half). Penetrating hits on vehicles roll
  criticals (chances in data). An attack spends one volley of ammo (indirect: one per shell). Suppression = CoH3 amount × 100
  per shot ÷ the volley multiplier × cover / morale modifiers; vehicles and structures take none.
  G-5 (2026-11-28): CoH3's splash cap −1 means every member of the squad; weapons CoH3 gives models at spawn (a bazooka team's
  bazookas, Panzerjäger AT rifles …: coh3stats loadout) are fired by that many models instead of their main weapon; a
  direct-fire weapon with CoH3 accuracy 0 (StuG III D short 75 mm …) hits by scatter like artillery (the rule above).
- Sight (D2, v214 v144 rules, `data/balance/vision.json`): a line is blocked where ground or a `block` object / edge rises above
  the line from the viewer's eye (infantry and crews 1.5, vehicles 2, structures 3) to 1 above the target's ground; `partial`
  objects obscure (hit ×0.85); low objects (height ≤ 2) beside the viewer are ignored; neighbours always see each other.
  Units in bush or light forest are seen from 2 hexes, dense forest and buildings from 1; an emplaced crew in cover that
  neither moved nor fired conceals at its turn end (seen from 2); CoH3 camouflage units use their `detected_hex`.
- Turn flow (D2-7, `logic/commands/phases.js`): `StartMatch` opens turn 1 for the first side; `EndTurn` runs the side's
  turn-end hooks (concealment, unused move / action lapse, engaged cleared without an attack, teardowns finished,
  served crew shock cleared, unengaged turrets swing back), then the next side's turn start (strikes → status → capture →
  mission → victory → income; status = setup / teardown timers, suppression decay, retreat walk or a fresh budget, and the other
  side's counter fire armed). Retreating units walk on by themselves at their turn start and spend that turn, unless they arrive.
- Counter fire (D2-7, `data/balance/turn.json`): one per enemy turn; the attacked unit fires back at the attacker with every
  weapon that can reach it from where it stands (sight, range, arc, ammo), so an attack from outside its arc draws none.
  Pinned, retreating and reloading units and crews setting up or packing up do not counter; suppressed units do
  (2026-11-28); overwatch and counter fire draw no
  counter fire. Reload: a weapon that fires one volley every N turns (`indirect.usage_turns`) cannot fire or counter fire
  for the N − 1 own turns after the turn it fired in (`timers.reload`).
  Counter fire, overwatch fire and ground attacks set engaged.
- Overwatch reaction (D2-7, confirmed 2026-11-28): a move that steps into an overwatching MG's arc, range and sight draws one
  burst, an ordinary attack with its suppression; no separate stop rule: the mover stops only because it died or the added
  suppression pinned it (only the steps taken are paid). Such a move cannot be undone.
- Spotting stops a move (playtest 2026-12-11): a mover that comes to see an enemy its side did not see when the move began
  stops on that hex, keeps the rest of its move points and waits for the next order; such a move cannot be undone.
- Abandon and crews without guns (D2-7): a towed-gun crew may abandon its gun (CoH3 `can_manual_abandon`): the crew steps
  onto a free neighbouring hex as its own unit, the gun stays decrewed. A crew whose gun is gone fights with its small arms
  and may recrew. Recrew: an infantry squad on or next to the gun gives the gun's CoH3 `min_crew` men (1–3: an HMG 1, a mortar 2; its last ones; fewer: all, and the
  squad is gone) and keeps the rest, who can reinforce the men who left; a crew on foot gives all its men (user 2026-12-06).
  The gun becomes the capturing faction's blueprint from CoH3 `recrew.by_faction` (17-pdr → Pheasant for the British).
- Garrisons and transports (2026-11-28, `logic/transport`): capacity counts squads, an infantry squad takes 1 slot, a carried
  (small) team weapon (HMG, mortar) 1 as well; a towed gun 1, a heavy gun 2, on vehicles only (§5); vehicles never go inside. Garrison / Board: from a hex next to the
  building or own transport, ends the unit's move. A building holds its `garrison` slots (data/rules/terrain.json), takes
  squads and MG teams (an MG may set up inside), never units of both sides; garrisoned units fire all round with garrison
  cover and can be shot. A transport holds its CoH3 hold slots (heavy weapon teams only if CoH3 accepts them); passengers
  ride along, cannot fire, be shot or counter fire. Exit: onto a free hex beside the container, one move point. Unload (the
  transport): every passenger out where there is room, costs nothing. A destroyed transport puts its passengers out beside
  the wreck keeping CoH3 `percent_unload_on_death` (0.5) of their models; with no room outside they are lost.
- Wreck clearing (D2-7, `data/rules/terrain.json`): engineers (squad role `engineer`) spend their action on or next to a
  wreck; vehicle wrecks go after 2 turns of work, emplacement wrecks after 1.

Confirmed 2026-11-22:
- Delete the Wehrmacht Panzerschreck squad (`at_inf`, duplicates Jäger).

From the v211+ planning (code is still v208 behaviour):
- Add CoH3 stats for units missing from the list (Grant, Pz III, Flak 36 / 38, 150 mm sFH 18 as a stand-in from similar real guns, Obice, …);
  DAK / British stats from the uploaded CoH3 JSON + coh3stats 3.0.1.
- Multi-hex buildings: a unit inside is seen when any hex of the building is visible.
- Lower the flamethrower bonus vs units in buildings.
- Hide hexes blocked by cover while a firing-arc unit is being turned.
- Balance: emplacement protection, MG suppression (or counters), indirect fire rate / kill speed.
- v215-based re-apply plan, still open: MG suppression 40 · indirect crew weapons do not return fire · green cover values ·
  rocket 7-hex random barrage for normal fire · Whizbang more rockets · Nebel incendiary · Whizbang → M4A1 Sherman conversion ·
  emplacement build turns. Missing from this code line: Flak 36 move 2 (v213), multi-hex building garrison sight (v214),
  flamethrower vs buildings lowered (v215).

## 11. Code differs from an earlier request (confirm which is right)
None open. Resolved 2026-11-22: capture 2 ticks per step (v139) is correct; upkeep since v141 is correct (new values in section 10);
Panzerschreck squad deletion confirmed; annihilation HQ capture comes with the dedicated HQ building (section 10).
