# src/presentation/models/

**Layer 1 — Input / Presentation** — The bake engine, unit meshes and the sprites baked from them (docs/art-direction.md
§4, §5; docs/character-plan.md).

## Owns
- the bake engine (`bake.js`, D7-2a, ported from v214's TankBaker): `Mesh` (box, prismXZ, lathe), the map camera (`viewFor`), Bake Rig A's light (`lightFor`), a z-buffer renderer (`renderMesh`: shadow
  map, sky light, material noise and ground dirt, ambient occlusion; no outline; inner depth edges a 1.5 px line at any scale) and `bakeSprite` (fitted canvas, cast
  ground shadow, warm rim); model space x forward, y left, z up (v214's, so its vehicles port unchanged)
- vehicle templates (`mesh.js`): `tank` from blueprint sizes in `data/art/models.json`
- soldiers (D7-2b): not yet; the hand-built procedural figure was dropped (user, 2026-12-03) in favour of an existing
  rigged human model (docs/character-plan.md)
- the sprite cache (`sprites.js`): each vehicle part baked once per 15° direction (24 frames) at 32 px per metre and per
  faction paint; drawn scaled to the zoom, the turret on its pivot in its own direction

## Public API (`index.js`)
- `createModels(art, makeCanvas)` → `{ has(sbps), draw(ctx, unit, faction, x, y, { angle, turret, scale, pitch, alpha }) }`
- `Mesh`, `viewFor`, `lightFor`, `renderMesh`, `bakeSprite`; `tank`, `build`

## Not built
- the rest of the pose set and weapon anchors (D7-2c), small arms (D7-2d), outfits and gear (D7-2e), figures on the
  map (D7-2f), other vehicle classes and v214's vehicle models (after D7-2)

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- know unit stats or rules (which squads a model draws comes from data/art/models.json)
