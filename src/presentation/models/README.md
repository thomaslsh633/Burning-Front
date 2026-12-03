# src/presentation/models/

**Layer 1 — Input / Presentation** — The bake engine, unit meshes and the sprites baked from them (docs/art-direction.md
§4, §5; docs/character-plan.md).

## Owns
- the bake engine (`bake.js`, D7-2a, ported from v214's TankBaker): `Mesh` (box, prismXZ, lathe, and `surface`: the
  zero surface of a signed-distance field, meshed by surface nets with smooth normals, optionally from another field), the map camera (`viewFor`), Bake Rig A's light (`lightFor`), a z-buffer renderer (`renderMesh`: shadow
  map, sky light, material noise and ground dirt, ambient occlusion; no outline; inner depth edges a 1.5 px line at any scale) and `bakeSprite` (fitted canvas, cast
  ground shadow, warm rim); model space x forward, y left, z up (v214's, so its vehicles port unchanged)
- vehicle templates (`mesh.js`): `tank` from blueprint sizes in `data/art/models.json`
- the figure (`rig.js`, D7-2b): `skeleton(body, pose)` (spine bent between pelvis and chest, two-bone IK for arms and
  legs), `figure(body, pose)` (one body surface from `data/art/body.json`: muscle and bone volumes — pelvis,
  gluteus, ribcage, pectorals, latissimus, trapezius, deltoid, biceps, triceps, quadriceps, hamstrings, calf, skull, jaw…
  — smooth-blended into each other, `carve` parts cutting soft grooves (eye sockets); proportions matched to an anatomy
  reference's front and side silhouettes; head, arms and legs blend into the torso only around their joints, never into
  each other; flat-soled feet; a face (brow, eyes in soft sockets, cheekbones, nose, lips, jaw, chin, ears) matched to the
  reference heads' outlines and feature lines; the body sampled at 1.5 cm, the head sphere at 4 mm laid over it, the two
  crossing under each other at the neck so the seam has no ledge; ~1.4 s and ~51k triangles per pose), poses from `data/art/poses.json` (ready, walk ×4 so far)
- the sprite cache (`sprites.js`): each vehicle part baked once per 15° direction (24 frames) at 32 px per metre and per
  faction paint; drawn scaled to the zoom, the turret on its pivot in its own direction

## Public API (`index.js`)
- `createModels(art, makeCanvas)` → `{ has(sbps), draw(ctx, unit, faction, x, y, { angle, turret, scale, pitch, alpha }) }`
- `Mesh`, `viewFor`, `lightFor`, `renderMesh`, `bakeSprite`; `tank`, `build`; `ik`, `skeleton`, `figure`

## Not built
- the rest of the pose set and weapon anchors (D7-2c), small arms (D7-2d), outfits and gear (D7-2e), figures on the
  map (D7-2f), other vehicle classes and v214's vehicle models (after D7-2)

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- know unit stats or rules (which squads a model draws comes from data/art/models.json)
