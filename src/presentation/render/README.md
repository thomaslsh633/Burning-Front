# src/presentation/render/

**Layer 1 — Input / Presentation** — Draws GameState + UiState + the animation ViewModel onto the canvas.

## Owns
- the camera: quarter view, map turned 45°, seen from 35° above the ground (SPEC §9; same projection as the greybox)
- camera / projection, hex → screen
- passes: terrainPass (cached offscreen; with `ground` (presentation/terrain) the painted world image through the view, raised hexes
  lifted onto the map's continuous height surface (`relief.js` liftGround, S4: each pixel column redrawn front to back, a
  crest hides what is behind it, v137 hillshade clamped 0.74–1.16; no cliff faces; a gliding camera lifts only the box on
  screen, and none when the box holds no raised ground), the trenches on that lifted ground (S7, `ground.trenchesOf`, drawn
  by presentation/terrain drawTrenches: the map's and the ones dug, the wall facing the view's light lit; a trench hex gets
  no stand-in mark), and back to front on each hex its props
  (T4, `props`: presentation/models createPropSprites, placed by presentation/terrain; units are drawn over them; a gliding
  camera bakes no new frame) and the line pieces it draws (T5, `lines`: presentation/models createLineSprites, cut by
  presentation/terrain; an edge piece goes with the one behind of its two hexes; across a slope it is sheared so both ends
  sit on the ground; without a mesh a flat stroke) and the buildings whose front hex it is (T6, `structures`: presentation/models createStructureSprites, laid by
  presentation/terrain, standing at the lowest ground under its footprint; capture-point masts the same way from `ground.pointsOf`, and map decor from `ground.decorOf` (a prop look's piece with the prop meshes); one mesh over the whole footprint, intact, damaged or ruined; the owner's plot tinted softly under it (a round tint per hex, no hex outline, S5), so
  the structure pass adds no team fill over a mesh; a ruin's hexes drop the rubble marks it leaves), or a flat stand-in
  mark (wrecks, a model with no mesh); without it grey steps by cover; hex-edge lines of the map and placed sandbags / wire, a cross on tank traps), the side's own mines (`hl.mines`), the hex grid (10 %, only while the board shows tiles: an order being chosen, S5; each edge once), sector borders (`borders.js`: straightened lines through the midpoints between tile centres; a side's territory outlined in its side colour), capture points as rings, overlayPass (move green / attack red / skill yellow / deploy blue), structurePass, unitPass (sprites, banners, HP bars, marks), fxPass
- terrain effects (`effects.js`, T7): from the event player's `impacts` and `trails`, by the ground there (`ground.effectAt`):
  a blast (explosive rounds: flash, a fountain of earth, a rolling cloud, dark smoke; sized by the weapon's area), a shell
  (cannon rounds: a smaller fountain), small-arms spurts, a white column and rings on water, snow over a dark core in snow;
  hits land near the hex middle, misses further out; scorch under explosions and flames (not on water) that stays; dust or
  snow spray behind a driven vehicle (none on foot, in mud or in water); stateless (worked out from each effect's age and
  seed), at most 60 particles a burst and 200 on screen; scorch and dust under the units, bursts over them
- men in a trench (S7): a squad at rest on a trench hex stands along the hex's trench (terrain trenchSpots), sunk by the
  look's `depth` and cut at the trench's near lip (models draw `spots`, `sink`, `lip`); the trench lips facing the viewer
  (`ground.lipsOf`) drawn again over them (S7 batch 2)
- gun pits (S7 batch 2): a set-up team weapon at rest (models `pitOf`) stands in its scrape (terrain drawPit, the trench
  look's earth; no shadow blob), no wider than its hex, ringed with sandbags (terrain pitRing in the trench look's `lip`
  look): the runs facing away from the viewer drawn before it, those facing it after, so they hide the gun's and the crew's
  lower parts; a muzzle reaching past three quarters of the pit opens the ring in front. S7 batch 3: an emplacement or a
  fighting position (a unit structure with a look in art `emplacements`) the same, always (no stance), and no token disc;
  `pitOf(…).bags` false: the scrape without its ring. S7 batch 4: `pitOf(unit, faction, 7/√3)` cuts the pit down to its
  hex and says where the gun's low parts or its men pass the ring (`open`), and pitRing leaves those runs out (a big gun
  gets a horseshoe open behind); a team weapon on a trench hex (the trench lines) gets no pit, the trench holds it; an
  emplacement keeps its pit there, a trench leading into it. Structure batch 3: a unit structure drawn as its own model
  (models class `structure`, a bunker) lies on its hex with no pit and no shadow blob
- colours (`colours.js`): faction colours for banners and units (`teamColour`), fixed side colours for capture and territory (`sideColour`: blue first side, red second)
- frame composition order

## Public API (exported from `index.js`)
- `createRenderer(size, { yaw, pitch, makeCanvas, cull, models, ground, props, lines, structures, bakes })` → `{ size, centre, toHex, fit, draw(ctx, state, ui, data, highlights) }` — done (bakes: the sprite makers' shared bake budget or worker queue; each draw opens and ends its frame; the terrain cache is drawn again while a prop, building or line piece is still to bake (with the worker, when one came back), over a kept copy of the ground bed so the ground is not painted again)
  (D3-2, Canvas 2D; the terrain pass is cached offscreen and redrawn only when the map or camera changes). Sprites, banners,
  HP bars and effects come with art (D7); PixiJS only if a phone misses 60 fps (`node tools/greybox/fps.js`).
  D3-3d: overlay shapes, fog (own cached layer), banners (HP segments, marks, rank; decluttered by zoom), path pips, sight
  line, destination cover (2026-12-28: the banner's icons, `drawCover`, at the centre and on each covering edge; cover
  edges as three-tone bands under the line meshes while ordering). D7-1: a unit whose squad has a model (`presentation/models`, passed as `models`) is drawn
  as its baked sprite (hull + turret), with a ground ring for selection and target; the rest stay discs.

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- change any state
- decide whether something is allowed
