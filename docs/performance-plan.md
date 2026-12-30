# Performance plan: load time and frame spikes (2026-12-28, steps 1–2 done 2026-12-29)

The D3 gate asks for a battle that loads in under 5 s and plays at 60 fps on a mid-range phone (docs/d3-gate.md). The
emulated phone (`node tools/greybox/phone.js`: Pixel 7 landscape, CPU slowed 4×, 4G) passed on 2026-11-30 (2.4 s load).
Since then the soldiers, terrain, props and structures have been drawn as baked 3D sprites, and the rehearsal on
2026-12-28 failed on two counts:

| Check (test32, CPU ×4) | 2026-11-30 | 2026-12-28 before | after step 0 | after step 1 | after step 2 |
| --- | --- | --- | --- | --- | --- |
| Cold load to the first battle frame | 2.4 s | 29.0 s | 25.6 s | 10.1 s | 7.9 s |
| Frame work while events play (median / 95th percentile) | 1.2 / 2.2 ms | 17.1 / 607.8 ms | 20.1 / 634.0 ms | 11.7 / 466.5 ms | 14.2 / 16.0 ms* |
| Frame interval while events play (headless, 95th percentile) | 50.0 ms | 1066.7 ms | 533.4 ms | 383.3 ms | 116.7 ms |
| Page errors | 0 | 2 (a 404 for the local-figure index) | 0 | 0 | 0 |

\* Measured with a frame shown between the 30 timed draws (`tools/greybox/phone.js`, 2026-12-29). Before, they ran
back to back and the canvas rasterised about twenty of them inside one draw, so the earlier 95th percentiles include
that; the interval row is measured the same way in every column.

The same page at CPU ×4 on a fast network (a scratch check, test32, the 20 s after the first frame): with the worker the
page's longest task is 80 ms and its long tasks add up to 4.3 s; baking on the page (step 1 alone, as in a browser without
module workers or OffscreenCanvas) they reach 923 ms and 16.0 s. After 20 s both show the same picture to the pixel.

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

## Step 1, done (2026-12-29): one budget for every bake

- Props, buildings, line pieces, vehicles and guns bake within the same per-frame budget as the soldiers
  (`presentation/models/budget.js` createBakeBudget, shared by every sprite maker). A sprite not baked yet shows the
  nearest angle already baked, a man his last look, else nothing until a later frame; no frame builds a whole vehicle
  with its riders.
- The terrain cache is drawn again while a prop or building is still to bake, over a kept copy of the ground bed (the
  painted ground lifted onto its slopes), so the ground is not painted again for each one.
- The first frame now waits for little more than the ground paint: load 25.6 → 10.1 s.

## Step 2, done (2026-12-29): bake in a worker

- Every sprite is built and rasterised in a Web Worker (`presentation/models/bake-worker.js`) with the same sprite
  makers on OffscreenCanvas; it sends back an ImageBitmap. The page keeps only what it needs to draw (a vehicle's
  pivot, centre and pit, not its meshes).
- The page posts a few jobs at a time (`createBakeQueue`): two slots for units, one for props, buildings and line
  pieces. A frame posts only what it still shows, so a walk frame already gone by is never baked, and the ground's
  things never wait behind a stream of soldier looks.
- A browser without module workers or OffscreenCanvas (Safari before 16.4) bakes on the page within step 1's budget;
  a job the worker fails is baked on the page, so its error shows as before.
- Load 10.1 → 7.9 s; frame work 14.2 / 16.0 ms (median / 95th percentile); the frame interval's 95th percentile
  383 → 117 ms.

## Next steps (your choice)

| Step | What changes | Look | Size |
| --- | --- | --- | --- |
| 1. One budget for every bake | Done (above). | Same once filled in | Small |
| 2. Bake in a worker | Done (above). | Same | Medium |
| 3. Keep sprites between visits | Baked sprites are stored in the browser (Cache API or IndexedDB), keyed by a hash of the art data; a second visit skips most baking. | Same | Medium |
| 4. Lighter ground | Paint a coarse ground first and the full one later (or in the worker); or 24 px per hex radius instead of 32 (44 % fewer pixels). | Coarse version is softer up close | Small |
| 5. Lighter sprites on phones | Supersampling 2× → 1.5× when baking on a phone (44 % fewer pixels per sprite). | Slightly softer edges | Small |

What is left on the emulated phone: the first frame still waits for the ground paint (`ground.js` imageFor, 5–8 s at
CPU ×4), and the ground is painted again when the map changes (a building destroyed, a crater: about 0.5 s at CPU ×4).
Both are step 4's. Recommendation: measure on your phone first (the emulator's CPU ×4 is a rough stand-in). If the load
is still too slow there, step 4 by painting the ground in the worker too: the look is unchanged, the first frame shows the
plain ground colour for a moment. Steps 3 and 5 only if the phone still needs them; step 5 changes the look, so it needs
your eye.
