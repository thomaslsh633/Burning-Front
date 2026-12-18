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
- none yet: T0 (2026-12-18) set the rules and the data form; T1 adds the ground painter

## May import
- `presentation/models` (props, lines, structures), `logic/hex/index.js`, `logic/terrain/index.js`

## Must not
- change what a hex is: cover, sight, cost and HP come from `data/rules/terrain.json` through logic
- draw units, overlays or the grid (render's passes)
- copy, trace or convert foreign art (Burning Bridges, CoH3, reference folders)
