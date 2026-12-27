# src/presentation/terrain/

**Layer 1 — Input / Presentation** — Paints the map's ground into the terrain cache that `presentation/render`'s
terrain pass draws (docs/terrain-asset-plan.md, docs/art-direction.md §11).

## Owns
- the ground painter: one merged region per ground look, painted in world space through the view (no per-hex sprites),
  flat (S4: `presentation/render` lifts it onto the height surface); per pixel it is v214's painter (legacy `v99Paint`): warped borders softened by jittered
  samples, a surface per look (`SURFACES`), bank relief, macro tone and grain
- linear features by the edge-midpoint rule: roads, tracks, streets, water banks (T2); trenches as cuts with depth (S7)
- flat decals: patches, craters, tracks, scorch (T3)
- seeded placement of props and line segments: where each instance of a `data/art/terrain.json` model goes in a hex
  or along a line, from the hex key (T4, T5); the meshes themselves are `presentation/models`
- the continuous ground height (`height.js`, S4, v214 v137): each hex's elevation level on a half-radius lattice, box-blurred
  3 nodes × 2 passes, read bilinearly; hexes, props, lines, buildings, borders and units stand on it
- reading `data/art/terrain.json`: the look of a terrain id in the map's theatre (`default_theatre` when the map has none)

## Public API (exported from `index.js`)
- `createGround(art, makeCanvas, { pxPerRadius = 12 })` → `{ imageFor(state, data), lookAt(state, data, id), propsAt(state, data, h, id), linesOf(state, data), colourOf(state, data, h), surfaceOf(state, data), effectAt(state, data, h), trenchesOf(state, data), lipsOf(state, data) }` (linesOf: the map's line pieces and the trench lips); effectAt → `{ kind: dust | snow | mud | water, earth, dust }` from the theatre's `effects` (T7)
  — T1 (2026-12-18): the map's ground as one world image (`{ canvas, k, u0, v0 }`, k px per hex radius, made once per map,
  shared by every camera; ~0.5 s for 48 × 48), drawn by `presentation/render` through its view transform
- `createGround(…, { pxPerRadius })`: without it the image gets as many px per hex radius as a 3 M pixel budget allows
  (12–32; Faymonville 21, ~1.4 s on a desktop)
- `groundField({ cols, rows, hexAt, tones, seed })` → (u, v) → [r, g, b] (2026-12-18, ported from v214 `v99Paint`):
  hexAt(c, r) → { rgb, surface }; the hex lookup is domain-warped (≤ 0.5 radius) and its colour averaged with three
  jittered samples 0.35 radius away (skipped inside a hex whose neighbours all match); the surface adds grain and its
  pattern (`SURFACES`: plain, meadow dry patches toward `tones.dry`, furrows, sand ripples, ruts and puddles, vine rows of
  `tones.leaf` over `tones.soil`, forest floor, shallow and deep water, snow drifts with trodden patches toward
  `tones.dry`, ice with cracks and snow dusting); a bank facing the light is lit or shaded by the
  surfaces' relief; macro tone ±10 %, per-pixel grain. The slow noise fields sit on a 4-unit lattice. A ground look's
  `surface` paints its hex; an object look's (forest, vineyard) paints over its ground. `hexOfPoint(u, v)`,
  `lookOf(art, theatre, id)`, `valueNoise(seed)`, `hexRgb`, `rgbCss`
- `heightField({ cols, rows, levelAt, riseAt })` → `{ at(u, v), flat, max }` (2026-12-20, S4): the ground's height in levels at a
  world point in hex radii; hexes off the map take the nearest map hex's level. `ground.surfaceOf(state, data)` makes it
  once per map from the hexes' `elev`. Water is not lowered yet (a bridge deck would sink). S8: `riseAt(c, r)` adds the
  hex's mound after the blur, `rise` levels high (the hex's object's look, class `ground`: a dune 0.4, a snowdrift 0.35);
  `moundAt(du, dv)` → its shape, 0–1: a soft ridge about 16 m long, gentle to windward, steeper in its lee, every crest
  north-east with the lee to the south-east. The dune hex is painted with the dune look (surface `dune`: sharper ripples,
  wind-scoured streaks) like any ground; it has no props and no stand-in mark.
- `featureNetworks(m, rules, lookAt)` → [{ id, look, width, pieces }] (features.js, T2): roads and streets by the
  edge-midpoint rule (roads join streets, bridges carry the road, a rim dead end runs off the map); `linksOf` drops one
  link of every triangle (a branch keeps its straightest link), then one link of every loop that goes round road hexes
  only (doubled hexes, a road two hexes deep; first a link that leaves no new dead end, then the one that bends most; a
  ring road round a block stays; S6);
  `drawFeatures(g, networks, { k, u0, v0, soil, makeCanvas }, rgb)` draws them into the ground image in their look's
  `style` (S6, v214's layers at the look's `width`, edge to edge in hex radii): gravel (dirt shoulder in the theatre's soil
  tone, edge, gravel, ruts, middle, grain, crown), track (soft edge, thin surface, ruts, hump), street (kerb, setts,
  grain); each layer one stroke, the grain a generated speckle tile; `midpoint(h, d)`
- `trenchLines({ cols, rows }, isTrench, seed)` → [{ hex, pts, bays }] (trenches.js, S7): each trench hex's line in hex radii, on
  `linksOf` links through the shared edge midpoints (a dead end runs on 0.8 radius past the centre, or off the map at the
  rim; a lone trench is a fire trench 1.6 radius long across its hex, turned by its key; a junction one line per link),
  stepping a fire bay 0.16 radius aside and back once per hex (a clipped triangle wave, zero at both ends and odd about the
  middle, so neighbours meet without a kink whichever way their links were listed); `createGround(…).trenchesOf(state,
  data)` gives them for the map's trenches and the ones the sides dug (again when the hexes change);
  `drawTrenches(ctx, lines, { at, px, squash, turn }, look, rgb)` draws them through the view: spoil on both lips (one
  path), then per line the cut (walls in shadow, foreshortened across the view), the wall facing the view's light (relief.js
  L) segment by segment and a dark floor; `trenchSpots(lines, n)` → where n men stand along a hex's trench
- S7 batch 2: `trenchLips(lines, width)` → a run of sandbags on the outer lip of each fire bay (`bays`: where the line stands
  fully aside, side +1 to its left), half the cut and half a bag out, 1.3 times the bay long, facing out (`n`);
  `createGround(…).lipsOf(state, data)` gives them as line pieces (model `trench_lip`) in the look the trench look's `lip`
  names (`sandbag_row`), kept while the trenches stay; `pitRing([u, v], r, facing, { front, open })` → a gun pit's ring of runs
  about 1.1 m long round a circle of r m (6–16 runs), the one behind left open and, with `front`, the two either side of
  straight ahead (a long barrel's way out); `open` ([turn, half-width] radians from the facing, S7 batch 4): the runs over
  them left out too, where the gun's parts or men pass the ring; `drawPit(ctx, { x, y, r, squash }, look, rgb)` → its scrape: spoil round it, a bowl
  darker on the slope under the light (relief.js L)
- `decalsOf(m, { groundOf, lookAt, landAt, decals, seed, rgb, objectOf })` → { patches, craters, tracks } (decals.js, T3): patches of a
  neighbouring ground's colour only where every hex they reach is land, 1–3 craters per crater hex (`craterBowls`; the
  map's and, through `objectOf`, those shells dug), tyre tracks over open land through the edge midpoints, all seeded by
  the map; `decalPainter(decals, seed)` → (u, v, rgb) → rgb paints patches and craters per pixel (no light side);
  `shadeCraters(image, bowls)` shades a crater dug in play into the painted image in place (ground.js `imageFor`, 2026-12-27);
  `drawTracks(g, tracks, image)`; `trackLine(path)`; `hash01(c, r, salt, seed)`
- `valueNoise(seed)` → (x, y) → [-1, 1] (noise.js), shared by the ground and the decals
- `propsOf(h, look, seed)` → [{ model, u, v, turn, variant }] (props.js, T4): `look.per_hex` [min, max] instances of
  `look.models` (spread over the hex on a sunflower spiral out to 0.75 radius, a lone one off the middle, so no hex lattice
  shows, S5), turned by a
  multiple of 60° (six frames per model serve every camera 60° apart), variant 0–2, all seeded by the hex and the map;
  a look with `rows` [along, across] metres instead (an olive grove, T8): one lattice of trees across the map at the look's
  `turn`, every other row shifted half a step, each tree in the hex its spot falls in, so rows run on unbroken;
  `createGround(…).propsAt` gives a hex's props with the map's seed
- `linePieces(state, data, lookAt)` → [{ id, kind, look, model, u, v, angle, length, broken, variant }] (lines.js, T5): the
  map's lines (polylines and single hex edges) and the lines sides placed, cut into pieces no longer than a hex edge, in
  the kind the map changes left (a destroyed wall → its rubble; gone → nothing), broken below half the segment's full HP;
  a look's second model (gate pillars) at both ends of a polyline; `createGround(…).linesOf` gives them in the map's theatre
- `structurePieces(state, data, lookAt)` → [{ id, kind, look, model, u, v, angle, cells, hexes, state, variant }]
  (structures.js, T6): one per map building, its model (`look.models`, else the owner faction's `by_faction` list, else
  the first list; picked by the id) laid along the hex axis its footprint is longest on (a bridge: the axis with land at
  both ends), its hex centres in the model frame, `intact` / `damaged` (half HP or less) / `ruin` (collapsed); an unbuilt
  tier site gives nothing; `createGround(…).structuresOf` gives them in the map's theatre
- `pointPieces(state, data, lookAt)` → the same shape (points.js, T6 batch 2): a mast on each capture point's hex, the
  theatre's `points.vp` look for a VP, else `points.resource`, turned by 60° steps seeded by the
  id; `createGround(…).pointsOf` gives them in the map's theatre
- `decorPieces(state, data, lookAt)` → the same shape plus `prop` (decor.js, T8): the map's `decor` entries in the
  theatre's `decor` looks, on their hex (plus `at` metres), turned toward `to` (cells `[[0, 0], [7, 0]]`: a jetty runs out
  over that hex), else by `angle`, else a seeded 60° step; `prop` when the look is a prop look (drawn with the prop
  meshes); `createGround(…).decorOf` gives them in the map's theatre

## May import
- `presentation/models` (props, lines, structures), `logic/hex/index.js`, `logic/terrain/index.js`

## Must not
- change what a hex is: cover, sight, cost and HP come from `data/rules/terrain.json` through logic
- draw units, overlays or the grid (render's passes)
- copy, trace or convert foreign art (Burning Bridges, CoH3, reference folders)
