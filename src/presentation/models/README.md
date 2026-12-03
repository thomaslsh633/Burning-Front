# src/presentation/models/

**Layer 1 — Input / Presentation** — Unit meshes and the sprites baked from them (docs/art-direction.md §4.2, §5).

## Owns
- meshes (`mesh.js`): primitives (`prism`: a side profile extruded across the width; `barrel`), class templates (`tank`)
  built from a model's blueprint sizes in `data/art/models.json`, and `project`: the map camera's projection with Bake
  Rig A (key light from screen upper-left at 50°, sky fill), back faces dropped, far faces first
- the sprite cache (`sprites.js`): each part (hull, turret) baked once per 15° direction (24 frames) at 32 px per metre
  and per faction paint; drawn scaled to the zoom, the turret on its pivot in its own direction

## Public API (`index.js`)
- `createModels(art, makeCanvas)` → `{ has(sbps), draw(ctx, unit, faction, x, y, { angle, turret, scale, pitch, alpha }) }` — done (D7-1)
- `prism`, `barrel`, `tank`, `build(model, paint)`, `project(faces, angle, pitch, scale)` — done (D7-1)

## Not built
- rim light and ambient-occlusion band (§4.1), other class templates (half-track, armoured car, truck, guns: D7-3),
  infantry figures (D7-2)

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- know unit stats or rules (which squads a model draws comes from data/art/models.json)
