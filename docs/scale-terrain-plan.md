# Unit scale and terrain fixing plan (2026-12-20)

User request 2026-12-20: one enlarged human scale, big vehicles may overflow a hex, crews in open-topped vehicles; softer hex
borders, slopes between elevations, cover objects scaled to the men, real roads, trenches with depth, dunes cleaned up.
Each step ends with a before / after sheet and the user's approval, as before. Rules are untouched: every step is
presentation and art data only (`src/presentation/`, `data/art/`).

## 1. What we have now, and what v214 did

| Topic | Now (src/) | v214 (legacy/) | Gap |
| --- | --- | --- | --- |
| Men | squad soldiers × 1.5 (`data/art/infantry.json` `figure_scale`, `sprites.js` `GROW`) | one human scale for every man: × 1.25–1.4 of the map by zoom (`0540_17q_v117-one-human-scale.js`, `v117Hs`) | gun crews, the R75 riders and the fallen crew are drawn × 1.0: two human sizes on one screen |
| Vehicles, guns | × 1.0 (true size, `render.js` `scale: W / 7`) | × 1.0–1.15 (`v117Vs`); small open cars at the human scale | a × 1.5 man does not fit a × 1.0 gun or vehicle |
| Open-topped crews | only the R75 has riders (`models.json` `riders`) | gun crews only | 25 open-topped models show no one: jeep, Kettenkrad, Dingo, Sd.Kfz. 250 / 251 family, M3 half-track family, M7 Priest, Wespe, Bishop, Marder III H / M, M18, M3 GMC |
| Elevation | raised hexes with vertical cliff faces and clipped tops (`render.js` terrain pass) | v137: continuous ground height, slopes about one hex wide, hillshade, no cliff faces (`0630_17z_v137-continuous-ground-height.js`) | not ported |
| Hex borders | v214's painter ported (warped borders, jittered samples; `terrain/ground.js`) and a 10 % grid overlay | same painter, grid on demand | to check side by side: the grid overlay, cliff edges and per-hex props are the likely hard edges |
| Cover objects | sandbags, walls, wire, buildings at true size | v148 `SCALE_REF.model`: walls and balustrades × 1.6–1.65 high, trees × 2–2.4 (`0730_17x_v148-v149-scale-reference.js`) | sandbags and walls reach a × 1.5 man's knee |
| Roads | `terrain.json` width 0.2 × hex radius ≈ 0.8 m, one stroke per piece (`terrain/features.js`) | ≈ 1.2 radius ≈ 4.8 m gravel road with a dirt shoulder, five strokes: shoulder, edge, surface, ruts, crown (`0440_17g_v99-realistic-map-pass.js` `v99Flats`, `V149.roadW`) | 6 × too narrow; pieces drawn one by one overlap at joins |
| Trenches | a flat stroke (spoil, cut, bottom) plus the `trench_lip` model | also flat (zig-zag line and sandbags) | depth is new work, no v214 code to port |
| Dunes | `dune` prop meshes (`dune_long`, `dune_barchan`, `dune_low`) 1–2 per hex | none | the meshes read as objects on the map, not ground |

## 2. Steps

**S1 — One human scale.** One factor `human_scale` in `data/art/` (proposal 1.5, the size soldiers have now) used by
every human figure: squads, gun crews, riders, the fallen, crews of open vehicles. Team weapons and vehicles get
`unit_scale`; a crew must fit its gun and seats, so both use the same factor. A 6 m tank becomes 9 m, about 1.3 hexes,
which the request allows. Formation slots and crew slots scale with it; banners and selection rings move with the sprite
size. Check: every unit's sprite size on test32 and Faymonville at the closest and farthest zoom; nothing crosses more
than one neighbouring hex except vehicles and heavy guns.

**S2 — Crews in open-topped vehicles.** The 25 models above get crew seats (`riders` with seat positions and poses, as
the R75 has): driver, commander, gunner or loader by the model's open positions, drawn at the human scale. Closed tanks
get none (closed hatches). A crew member killed by a critical is removed from his seat (not yet: seats are baked once per
model).
- Batch 1 (2026-12-20): 19 models seated — Sd.Kfz. 251, 251/1 Stuka zu Fuß, 251/9 Stummel; M3 half-track,
  assault carrier, 75 mm GMC, M16; M18, M8 Scott, Wirbelwind (turret crews: `part: "turret"`, they turn
  with the turret and are cut where the turret ends, `Mesh.above`); M7 Priest, Kangaroo, Marder III M / H, Wespe, Hummel;
  Kettenkrad, jeep, M29. The Wanze, M8 Greyhound and 251/16 Flamm keep none (user 2026-12-20). Hull crews stand on a step below the floor so the sides hide them to the chest. The
  Sd.Kfz. 251 and M3 ambulances keep none (roofed). Crew dress: entity `crew_vehicle_*` (field cap, no kit).
- Batch 2 (2026-12-20): 11 models seated — Sd.Kfz. 250, 250/3, 250/7; Sd.Kfz. 7/1 (cab crew, the Flakvierling's
  gunner in its mount, two loaders on the platform), Sd.Kfz. 9 (cab crew); Archer, Nashorn; Crusader AA (turret crew);
  LRDG truck and LRDG 2-pdr (cab crew, gunners on the bed), CMP AA (gunner on the bed). None for the closed or roofed:
  Sd.Kfz. 250/9 (wire screen over the turret, as the 221), 254, Sd.Kfz. 7 (canvas tilt), Dingo II, Bishop, CMP 15cwt
  and its ambulance.

**S3 — Cover and building scale.** The objects men use follow the human scale, as v148 did: sandbags, walls, wire,
hedges, fences, `trench_lip` and gun-pit parapets × 1.5 high (and as thick as the edge allows); buildings keep their hex
footprint but doors, windows, floor heights and roofs grow to the human scale (one storey ≈ 4.5 m on the map), so a
storey still fits a man. Trees stay as they are (already larger than life).
- Done (2026-12-20): line pieces are built 1/1.5 as long and drawn 1.5×, so a run keeps its length on the edge and its
  stones, bags, posts and wire grow (`createLineSprites(…, { grow })`); man-made props listed in `terrain.json`
  `human_scale` (hay, log, cart, lamp, pots, pile, crate, drum, tyre, hedgehog) drawn 1.5×; buildings, bases and masts
  stretched 1.5× upward on their footprint (`Mesh.taller`): a storey ≈ 4.5 m, doors and windows taller (not wider).
  Bridges, the Bailey bridge and the jetty keep their heights so their decks still meet the banks. `trench_lip` has no
  mesh yet (S7) and gun pits are not drawn, so neither changes here.

**S4 — Slopes instead of cliffs.** Port v137: a height field on a half-hex lattice, blurred so a one-level step becomes a
slope about one hex wide; the ground image painted on that surface with hillshade from the slope; units, props, lines,
roads and borders placed on the surface height. Cliff faces are removed. Rules keep the integer elevation. Hill 209
(1-1-3) and the 1-1-1 knoll are the test maps.
- Done (2026-12-20): `terrain/height.js` heightField (v137 numbers: half-radius lattice, blur 3 nodes × 2 passes; a lone
  level-1 hex peaks at 0.19, a long step ramps over 2.2 hex widths, Hill 209 at 0.86, the knoll at 0.56, Faymonville's level-2 hills keep 2), `ground.surfaceOf`;
  `render/relief.js` liftGround redraws the flat ground image column by column onto it with v137's hillshade and v154's
  clamp; hex corners, the grid, fog, overlays, sector borders, props, line pieces (sheared along the slope), buildings (at
  the lowest ground under their footprint) and units (moving along the surface) all use it; cliff faces and `faceOf` are
  gone (the greybox keeps its terraces). Cost: +16 ms for a full Tobruk redraw, +160 ms Faymonville (once per camera);
  while gliding +30 ms a frame over Faymonville's hills (22 ms of it reading the canvas back), nothing where the screen
  holds no raised ground. Water is not lowered (a bridge would sink).

**S5 — Softer hex borders.** Side-by-side renders of the same map in v214 and now, then: the grid overlay (now always on at 10 %,
`render.js` `GRID`) shown only while an order is being chosen, border warp and sample spread tuned to v214's look, per-hex props moved off
the hex outline, patches and decals across borders. Done when a screenshot without the grid shows no hex outline.
- Done (2026-12-21): the grid is drawn per frame over the cached terrain, only while the board shows tiles (move, deploy /
  board / supply, targets, area), each edge once (+7 ms a frame on Faymonville; the first try, every hex closed on its
  own, cost +47 ms). Props spread over their hex on a sunflower spiral (out to 0.75 radius, a lone prop off the middle)
  instead of a clump in the middle; capture points are rings, a building's owner plot a soft round tint. The painter
  already used v214's numbers (warp ≤ 0.5 radius, samples 0.35 out); a wider warp (0.7 + 0.45) was tried and dropped:
  a hex centre then showed its neighbour's ground. Patches and decals already crossed borders (noise-edged, 1–3 hexes).

**S6 — Roads.** Width ≈ 1.1 × radius (≈ 4.5 m) for roads, ≈ 0.8 (≈ 3.2 m) for tracks, in `terrain.json`; drawn as v214
did in layers — shoulder, edge, gravel surface, two wheel ruts, a pale crown — each layer one continuous path per network
(round joins), so pieces no longer overlap or double their alpha where hexes meet; generated grain (no CC0 textures, per
the user's rule). Paved white roads in Italy, sand-track look in the desert.

- Done (2026-12-21): `terrain.json` feature looks carry `width` (edge to edge, hex radii) and `style`: Italy and winter
  roads gravel 1.1, North Africa roads track 0.8, streets 1.2; `features.js` LAYERS draws each style as v214 did (V149
  shares of the width), one path per layer, plus a generated speckle tile for gravel and setts. The pieces were already
  one path per layer (no doubled alpha at joins). Wide roads showed a ladder where road hexes are doubled (Faymonville's
  crossroads at 28,23): `linksOf` now also cuts every loop that goes round network hexes only, of any length, and keeps rings round
  ground (3 links on Faymonville, none elsewhere; 6 ms there).
  Italy's road is v214's gravel hue at the T1 band's top lightness (#A59D8B), not v214's lighter gravel.

**S7 — Trenches with depth.** A trench becomes a cut in the ground: in the ground image a dark floor, the wall facing the
light lit and the other in shadow, a spoil berm on the enemy side; zig-zag traverses every few metres; the `trench_lip`
sandbags on the parapet at the human scale. Men in a trench hex are drawn sunk to the waist (their lower body clipped
by the cut). Gun pits the same way, round.

- Batch 1 done (2026-12-26): trenches left the world ground image for `presentation/terrain/trenches.js`, drawn through
  the view in the terrain pass on the lifted ground, so the ones engineers dig show too (they were a stand-in mark, and a
  lone map trench showed nothing) and the lit wall follows the view's light (relief.js) instead of a world-fixed one. The
  cut is 0.34 radius (≈ 1.4 m) at the top with spoil on **both** lips: map trenches carry no facing and a dug one has no
  front, so the enemy side is not known to the painter (a parapet / parados difference would need a facing in the map
  data). Each hex steps one fire bay aside and back (a straight run: a bay each side every ≈ 7 m). Men at rest in a trench
  hex stand along its line, drawn the look's `depth` (1 m of a man) lower and cut at the near lip.
- Batch 2 done (2026-12-26): `trench_lip` (two courses of bags one deep, `presentation/models/lines.js`) on the outer lip of
  each fire bay, in the theatre's `sandbag_row` colour (the trench look's `lip`), drawn with the line pieces; the runs
  facing the viewer drawn again over the men in the trench. A set-up team weapon (stance not MOBILE) stands in a round
  scrape ringed with the same bags: radius from its set-up gun's low parts and crew spots (mesh.js `pit`), at most one hex
  radius; the run behind left open, and the two in front when the muzzle reaches past three quarters of the pit; the runs
  behind the gun drawn before it, those in front after it. Guns are not sunk: a muzzle over the near bags would be cut by a
  clip, so the bags hide the lower parts instead (a shallow scrape and a built-up ring, as desert sangars were).
  Emplacements (unit structures) have no models yet and stay discs; their pits come with their models.
- Batch 3 done (2026-12-26, user: "proceed emplacement pits"): `data/art/models.json` `emplacements` gives 17 of the 42
  unit structures a look: 11 gun emplacements drawn as their team weapon's model, always set up (the rules keep a
  structure's stance at MOBILE), in its pit, manned at the gun's working slots (two men, four on the 88) dressed as a crew
  entity named per emplacement (they are not squad members: the unit data's member is the emplacement itself, which
  the outfit rules would otherwise dress as one rifleman); six fighting positions as the ringed scrape alone (radius
  2.2 m, the gun pit 2.6 m, × the human scale); the 88 without sandbags in a bare scrape. Bunkers, turrets, tunnels,
  howitzer pits, the dead drop and the point fortification stay discs (no models).
- Batch 4 done (2026-12-26, the pit limits listed after batch 3): a pit stays no wider than its hex, so nine big guns
  (57 mm/6-pdr, 2-pdr, 3-inch, 17-pdr, 105 mm, PaK 38, PaK 40, Bofors, 88) overran its ring; the ring now leaves out the
  runs where the set-up gun's low parts (mesh.js `rim`, per 5°) or its men (`spots`; an emplacement's shown men only) pass
  it, so their trails leave by the open back and their cover men stand in the gaps, not on the bags: a horseshoe. The 88
  is drawn set up on its cross (bogies and drawbar taken away, outriggers out, four jacks on pads; packed unchanged). A
  team weapon set up on a trench hex gets no pit (the trench holds it); an emplacement keeps its pit there. Left: the 88
  stays bigger than its hex at the human scale (its rear arm and loaders reach out behind the ring); its centre still
  sits between its set-up and packed footprints (the drawbar), so set up it stands a little back in its pit.
- The 88 in its pit done (2026-12-26): each form of a team weapon is drawn by its own middle: set up, the middle of what
  its pit holds (mesh.js `centre`: nearest its low parts and crew spots), packed, its whole footprint's (`packedCentre`).
  The 88 now stands on the centre of its cross, not 1.7 m back; 15 other guns move 0.1–1.3 m forward in rings up to
  0.8 m smaller (the 2-pdr now fits its hex); machine guns and the German mortar do not move. Its three riflemen stand
  inside the ring; only the ends of its front and rear arms pass the bags, through the ring's front and back openings.

**S8 — Dunes.** The dune meshes are dropped from the map props. Dunes become ground: a sand look with ripple surface and,
after S4, a low height bump (visual only) with a soft crest. Kept only as distant decor outside the play area, if at all.
- Done (2026-12-26): the meshes are removed completely (decision 3: the renderer draws nothing outside the play area). The
  `dune` look is class `ground` with surface `dune` (sharper ripples, wind-scoured streaks) and a `rise` (0.4 levels ≈ 1 m;
  winter: a snowdrift, 0.35); `heightField`'s `riseAt` adds a mound after the blur: a soft ridge 2 × 2 hex radii along its
  crest, 1.4 to windward, 1 to lee. A steeper lee (tried: 0.75, 0.5 levels high) read as a hard dark band under the S4
  hillshade, whose clamp is reached by any slope over ≈ 6°; the crests run north-east so the lee faces the default
  camera. Italy has none. The rules keep the dune object (cover, sight, cost).

## 3. Order and size

S1 → S2 → S3 (one scale change, shown together on one sheet), then S4, S5, S6, S7, S8. S4 (slopes) is the biggest; S5 is
partly a tuning pass after S4. Every step: `npm run check`, `npm test`, a before / after sheet, the user's approval, then
commit.

## 4. Decisions for the user

1. The human scale: 1.5, the soldiers' current size (user 2026-12-20).
2. Vehicles and guns at the same scale as men (crews fit; tanks ≈ 1.3 hexes long) — the plan's choice, used for S1
   (user: "start S1", 2026-12-20) — or smaller (≈ 1.15, crews would not fit open seats).
3. Dunes: remove the meshes completely, or keep a few outside the play area — removed completely (S8, 2026-12-26: there is
   no drawn area outside play).
