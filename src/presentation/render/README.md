# src/presentation/render/

**Layer 1 — Input / Presentation** — Draws GameState + UiState + the animation ViewModel onto the canvas.

## Owns
- the camera: quarter view, map turned 45°, seen from 35° above the ground (SPEC §9; same projection as the greybox)
- camera / projection, hex → screen
- passes: terrainPass (cached offscreen; with `ground` (presentation/terrain) the painted world image through the view, raised hexes
  back to front with cliff faces and their clipped tops, a 10 % grid overlay, and on each hex in the same order its props
  (T4, `props`: presentation/models createPropSprites, placed by presentation/terrain; units are drawn over them; a gliding
  camera bakes no new frame) and the line pieces it draws (T5, `lines`: presentation/models createLineSprites, cut by
  presentation/terrain; an edge piece goes with the higher of its two hexes, else the one behind; without a mesh a flat
  stroke) and the buildings whose front hex it is (T6, `structures`: presentation/models createStructureSprites, laid by
  presentation/terrain; capture-point masts the same way from `ground.pointsOf`, and map decor from `ground.decorOf` (a prop look's piece with the prop meshes); one mesh over the whole footprint, intact, damaged or ruined; the owner's plot tinted under it, so
  the structure pass adds no team fill over a mesh; a ruin's hexes drop the rubble marks it leaves), or a flat stand-in
  mark (wrecks, a model with no mesh); without it grey steps by cover; hex-edge lines of the map and placed sandbags / wire, a cross on tank traps), the side's own mines (`hl.mines`), sector borders (`borders.js`: straightened lines through the midpoints between tile centres; a side's territory outlined in its side colour), overlayPass (move green / attack red / skill yellow / deploy blue), structurePass, unitPass (sprites, banners, HP bars, marks), fxPass
- terrain effects (`effects.js`, T7): from the event player's `impacts` and `trails`, by the ground there (`ground.effectAt`):
  a blast (explosive rounds: flash, a fountain of earth, a rolling cloud, dark smoke; sized by the weapon's area), a shell
  (cannon rounds: a smaller fountain), small-arms spurts, a white column and rings on water, snow over a dark core in snow;
  hits land near the hex middle, misses further out; scorch under explosions and flames (not on water) that stays; dust or
  snow spray behind a driven vehicle (none on foot, in mud or in water); stateless (worked out from each effect's age and
  seed), at most 60 particles a burst and 200 on screen; scorch and dust under the units, bursts over them
- colours (`colours.js`): faction colours for banners and units (`teamColour`), fixed side colours for capture and territory (`sideColour`: blue first side, red second)
- frame composition order

## Public API (exported from `index.js`)
- `createRenderer(size, { yaw, pitch, makeCanvas, cull, models, ground, props, lines, structures })` → `{ size, centre, toHex, fit, draw(ctx, state, ui, data, highlights) }` — done
  (D3-2, Canvas 2D; the terrain pass is cached offscreen and redrawn only when the map or camera changes). Sprites, banners,
  HP bars and effects come with art (D7); PixiJS only if a phone misses 60 fps (`node tools/greybox/fps.js`).
  D3-3d: overlay shapes, fog (own cached layer), banners (HP segments, marks, rank; decluttered by zoom), path pips, sight
  line, destination cover. D7-1: a unit whose squad has a model (`presentation/models`, passed as `models`) is drawn
  as its baked sprite (hull + turret), with a ground ring for selection and target; the rest stay discs.

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- change any state
- decide whether something is allowed
