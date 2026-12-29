# Performance plan: load time and frame spikes (2026-12-28)

The D3 gate asks for a battle that loads in under 5 s and plays at 60 fps on a mid-range phone (docs/d3-gate.md). The
emulated phone (`node tools/greybox/phone.js`: Pixel 7 landscape, CPU slowed 4×, 4G) passed on 2026-11-30 (2.4 s load).
Since then the soldiers, terrain, props and structures have been drawn as baked 3D sprites, and the rehearsal on
2026-12-28 failed on two counts:

| Check (test32, CPU ×4) | 2026-11-30 | 2026-12-28 before | 2026-12-28 after step 0 |
| --- | --- | --- | --- |
| Cold load to the first battle frame | 2.4 s | 29.0 s | 25.6 s |
| Frame work while events play (median / 95th percentile) | 1.2 / 2.2 ms | 17.1 / 607.8 ms | 20.1 / 634.0 ms |
| Page errors | 0 | 2 (a 404 for the local-figure index) | 0 |

## Where the time goes (CPU profile, CPU ×4)

- **Load (about 25 s, all in the first draw):**
  - painting the ground image: 5–8 s (`presentation/terrain/ground.js` imageFor, about 2.5 million pixels on test32);
  - building and baking the vehicle and gun sprites in view, riders included: about 5 s;
  - baking the props in view (trees, rocks, crates): about 3.5 s;
  - dressing and baking the first soldier looks: about 3 s.
- **Play (spikes):** two things bake on the main thread while events play:
  - every new soldier look (a new pose, walk frame, kit or direction). The bake budget allows at least one look a
    frame, and one look took about 85 ms on a desktop core before step 0, so about 340 ms on the emulated phone;
  - vehicle and gun sprites at a new 15° step, and a vehicle's mesh with its riders (each rider is a dressed
    soldier). These have no budget at all: a new half-track with riders is built in one frame.
  Step 0 halved the dressing but left the 95th percentile where it was, so the vehicle and gun bakes matter as much.

## Step 0, done (2026-12-28): the same pixels, less work

- A kit item, small arm or helmet moved each corner of each triangle anew, about six times per vertex, through
  short-lived arrays. Now each vertex is moved once (`gear.js` addGear, `weapons.js` addWeapon, `garment.js`
  addHeadgear). A kit shape's geometry is built once per shape record, not once per look (`gear.js` solid).
- The ground painter's decal lookup used a string key for every pixel; it now uses a number (`decals.js`).
- Checked against the old code: 192 dressed figures and weapon models (1.7 million triangles) and 8.9 million decal
  samples are the same to the last bit.
- Result: soldier dressing during play went from 17.9 s to 9.0 s of profile time, and the rehearsal's load from 29.0 s
  to 25.6 s. That is not enough to pass the gate.

## Next steps (your choice)

| Step | What changes | Look | Size |
| --- | --- | --- | --- |
| 1. One budget for every bake | Props, structures, vehicles and guns bake within the per-frame budget, as soldiers already do (an unbaked prop already has a flat stand-in; a vehicle keeps its last frame). The first frame waits only for the ground, and no frame builds a whole vehicle with its riders. | Same once filled in; things appear over the first seconds. | Small |
| 2. Bake in a worker | Dressing and rasterising (`bake.js` renderMesh is pure typed arrays) run in a Web Worker; the page only draws. A man keeps his last look until the new one arrives, so the spikes go away and the page never freezes. | Same | Medium |
| 3. Keep sprites between visits | Baked sprites are stored in the browser (Cache API or IndexedDB), keyed by a hash of the art data; a second visit skips most baking. | Same | Medium |
| 4. Lighter ground | Paint a coarse ground first and the full one later (or in the worker); or 24 px per hex radius instead of 32 (44 % fewer pixels). | Coarse version is softer up close | Small |
| 5. Lighter sprites on phones | Supersampling 2× → 1.5× when baking on a phone (44 % fewer pixels per sprite). | Slightly softer edges | Small |

Recommendation: 1 then 2. Both keep the look. Step 1 should cap a frame at about one bake and bring the first frame
down to the ground paint; step 2 takes even that bake off the frame. Then measure on your phone: the emulator's CPU ×4
is a rough stand-in. Steps 3–5 only if the phone still needs them. Steps 4 and 5 change the look, so they need your eye.
