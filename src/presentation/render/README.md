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
  presentation/terrain; capture-point masts the same way from `ground.pointsOf`; one mesh over the whole footprint, intact, damaged or ruined; the owner's plot tinted under it, so
  the structure pass adds no team fill over a mesh; a ruin's hexes drop the rubble marks it leaves), or a flat stand-in
  mark (wrecks, a model with no mesh); without it grey steps by cover; hex-edge lines of the map and placed sandbags / wire, a cross on tank traps), the side's own mines (`hl.mines`), sector borders (`borders.js`: straightened lines through the midpoints between tile centres; a side's territory outlined in its side colour), overlayPass (move green / attack red / skill yellow / deploy blue), structurePass, unitPass (sprites, banners, HP bars, marks), fxPass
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
