# src/presentation/terrain/

**Layer 1 — Input / Presentation** — Paints the map's ground into the terrain cache that `presentation/render`'s
terrain pass draws (docs/terrain-asset-plan.md, docs/art-direction.md §11).

## Owns
- the ground painter: one merged region per ground look, painted in world space through the view (no per-hex sprites),
  procedural materials, macro noise tint, noise-perturbed biome borders, terraces (plan step T1)
- linear features by the edge-midpoint rule: roads, tracks, streets, trenches, water banks (T2)
- flat decals: patches, craters, tracks, scorch (T3)
- seeded placement of props and line segments: where each instance of a `data/art/terrain.json` model goes in a hex
  or along a line, from the hex key (T4, T5); the meshes themselves are `presentation/models`
- reading `data/art/terrain.json`: the look of a terrain id in the map's theatre (`default_theatre` when the map has none)

## Public API (exported from `index.js`)
- `createGround(art, makeCanvas, { pxPerRadius = 12 })` → `{ imageFor(state, data), lookAt(state, data, id), colourOf(state, data, h), faceOf(state, data, h) }`
  — T1 (2026-12-18): the map's ground as one world image (`{ canvas, k, u0, v0 }`, k px per hex radius, made once per map,
  shared by every camera; ~0.5 s for 48 × 48), drawn by `presentation/render` through its view transform
- `groundField({ cols, rows, colourAt, seed })` → (u, v) → [r, g, b]: noise-warped hex lookup (≤ 0.2 radius), smoothstep
  border blend over 15 % of the radius, macro tint and material noise; `hexOfPoint(u, v)`, `lookOf(art, theatre, id)`,
  `valueNoise(seed)`, `hexRgb`, `rgbCss`
- `featureNetworks(m, rules, lookAt)` → [{ id, look, width, pieces }] (features.js, T2): roads, streets and trenches by the
  edge-midpoint rule (roads join streets, bridges carry the road, a rim dead end runs off the map); `linksOf` drops one
  link of every triangle (a branch keeps its straightest link); `drawFeatures(g, networks, image, rgb)` draws them into
  the ground image (berms, surface, ruts; a trench's spoil, cut and bottom), each layer one stroke; `midpoint(h, d)`
- `decalsOf(m, { groundOf, lookAt, landAt, decals, seed, rgb })` → { patches, craters, tracks } (decals.js, T3): patches of a
  neighbouring ground's colour only where every hex they reach is land, 1–3 craters per crater hex, tyre tracks over open
  land through the edge midpoints, all seeded by the map; `decalPainter(decals, seed)` → (u, v, rgb) → rgb paints patches
  and craters per pixel (no light side); `drawTracks(g, tracks, image)`; `trackLine(path)`; `hash01(c, r, salt, seed)`
- `valueNoise(seed)` → (x, y) → [-1, 1] (noise.js), shared by the ground and the decals

## May import
- `presentation/models` (props, lines, structures), `logic/hex/index.js`, `logic/terrain/index.js`

## Must not
- change what a hex is: cover, sight, cost and HP come from `data/rules/terrain.json` through logic
- draw units, overlays or the grid (render's passes)
- copy, trace or convert foreign art (Burning Bridges, CoH3, reference folders)
