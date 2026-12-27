# Session handover — cloud session, no MCP (2026-12-26)

Start here when a new session picks up this work. It assumes no memory of earlier sessions.
The project-wide handover is `docs/handover.md`; this file covers the current slice and how to continue it.

This handover is for a **cloud Claude Code session**: a fresh clone of the repository, Node only, **no MCP servers**
(no Blender, no browser pane, no connectors) and none of the files that live only on the user's computer. Section 3
says what that rules out.

Branch `claude/epic-heisenberg-4ei6si` (earlier sessions: `claude/serene-fermat-1ih1m8`, `claude/quirky-meitner-j1qzka`).
At this file's last update `npm test` gave 725 pass, 0 fail, and `npm run check` was ok (4 factions, 265 squads,
8 maps, 6 missions, 18 link warnings).

---

## 1. Project overview and status

- **Game:** Burning Front, a turn-based hex tactics game for mobile in landscape, shipped as one HTML file.
  - Turn and combat mechanics follow Burning Bridges; unit and weapon numbers come from CoH3 (`data/source/coh3`).
  - 1 hex = 7 m.
- **Code:** the rewrite lives in `src/`, in three layers that call downward only (presentation → logic / services;
  logic → logic; services → services; `src/app/` wires them). `legacy/` is the frozen v214 game, a reference only.
- **Stage:** D0–D5 done; D6 (balance) paused. D7 (art) is far along and D8 (Campaign 1) has started:
  - **D7-2 infantry:** soldiers are a rigged figure (`data/art/figure/male.json`) in code-built uniforms, helmets and
    gear, posed by IK (phases A–C, `docs/infantry-art-plan.md`). On the user's computer the game can also load
    local-only base bodies (see §3); a cloud clone always uses the committed figure. More headgear and kit: stopped by
    the user until they ask again.
  - **D7-3 vehicles:** every fielded vehicle and team weapon has a model (`docs/vehicle-model-plan.md`; the 23 vehicle
    squads without one are never fielded: the British `_uk` duplicates in `data/rules/production.json` `exclude`, and
    squads no faction builds). Three draw a stand-in (`stands_in` in `data/art/models.json`: Dodge WC54 ambulance,
    German fuel truck, M4A1(76)). "No part in the air" fixed on two batches of models; about 45 older ones still to
    check (the user: later).
  - **Terrain art** T0–T8 (`docs/terrain-asset-plan.md`) and the **scale and terrain plan** S1–S8 plus its gun-pit
    batches (`docs/scale-terrain-plan.md`) are done: one human scale (1.5), crews in open-topped vehicles, cover at the
    men's scale, slopes, one-hex victory points, no hex outlines, real-width roads, trenches with depth, sandbagged
    trenches and gun pits, dunes as ground, emplacements in their pits, gun pits that fit their hex.
  - **D8 Campaign 1:** missions 1-1-1 (map `tobruk_perimeter`), 1-1-2 (`ras_el_medauar`) and 1-1-3 (`tobruk_salient`)
    are built. 1-1-2 was passed by the user for a later review and saved as built (2026-12-26). Mission making is
    paused until the user's resources are ready.

## 2. Recent work

| Commit(s) | What was done |
| --- | --- |
| `aa85426` … `a0e93c5`, then this file's update | Emplacements drawn as their gun in a pit, manned (17 of 42 structures); gun pits that fit their hex (horseshoe rings, the 88 set up on its cross, no pit in a trench); this handover; mission 1-1-2 saved as built; the 88 in its pit (each gun drawn by its own middle, set up or packed). |
| `a4f62d1`, `f4d3eed`, `e176a89` | S7 trenches with depth, sandbag lips and gun pits; S8 dunes as ground. |
| `e06bcb1` … `c6f2cc2` | One-hex VPs and 2+ hex buildings; no hex outlines on the ground; roads at real width. |
| `3c6677b` … `895668d` | The scale and terrain plan; S1 one human scale; S2 crews in open-topped vehicles; S3 cover at the men's scale; S4 slopes. |
| `8a7f311`, `03a5a4d`, `2581412` | Campaign 1 missions 1-1-1 and 1-1-3 (with the packed gun-carrier crash fix); mission making paused. |
| `86685cc` … `e89d46b` | Terrain art T0–T8: painted ground, roads, patches, props, trees, winter, lines, buildings, effects, decor. |
| `6fb13b3` … `5341ce5` | Vehicle rebuilds and phases 2–4 from the user's references; infantry phase C gear; joined loose parts. |

Details: `CHANGELOG.md` (newest on top) and the plan files named in §1.

## 3. What a cloud session cannot reach

| Missing in the cloud | What it means |
| --- | --- |
| `data/art/local/` (git-ignored) | The local base bodies and faces, built from non-free models. Never committed, never fetched, never rebuilt from anything in the cloud. `tools/cod/*` (`build-local.js`, `check-local.js`, `fit.py`, `zones.js`) run only on the user's computer; their **unit tests** (`tests/tools/cod-*.test.js`) use fixtures and run anywhere. |
| Blender and the MCP for Blender | No blockouts, no `fit.py` runs. Meshes stay code-built from blueprint numbers anyway. |
| Browser pane, Claude in Chrome | Cloud containers have Chromium and Playwright pre-installed (`require('playwright')` from any folder; never install another copy): render the game in a scratch page and screenshot it, or use the Node sheet script (§8) for soldiers. |
| The user's reference folders (`3d_blender_ref`, `../bf-scratch/`) | No blueprints or model-kit plans. A new vehicle needs references the user supplies or approves (§5). |
| **Uncommitted work on the user's computer** | MPFB tooling (`tools/mpfb/`, `tools/tailor.js`, `assets/`), if it is still there. Don't recreate it here: the cloud branch would diverge from the user's copy. |

So **local-only (leave for a session on the user's computer):** anything that needs the local bodies (their sheets,
`check-local`, the German winter greatcoat body, other German heads, face tuning) and Blender work.

## 4. Open work

Ask the user which to take before starting; none is in progress. The whole remaining roadmap, by stage: `docs/roadmap.md`.
Excluded by the user: forest fire (2026-12-27). The user stopped 3D model design (headgear, kit, new
vehicles) and paused mission making and balance: start those only when they ask.

**Ready for a cloud session**
1. **Models for the unit structures**: done 2026-12-27 (structure batches 1–6): all 42 have a look, 27 as
   `emplacements` entries in `data/art/models.json`, 15 as models of class `structure` built in code (`emplacements.js`).
   Plan and references: `docs/structure-model-plan.md`, `docs/structure-references.md`.
   **Silent structures**: done 2026-12-27 (`docs/silent-structures-plan.md`): the goon gun pit, the Hardpoint and both
   25-pdr pits fire.
   **Weapons against sandbags, wire and buildings**: done 2026-12-27 (`docs/feature-damage-plan.md`): CoH3's
   multipliers for each kind of feature scale map damage.
   **Mines on the map**: done 2026-12-27: the mines a map places are laid for their side at the start.
   **Craters from heavy shells**: done 2026-12-27 (`docs/craters-plan.md`): heavy guns, SPGs and rockets dig craters on
   bare plains, field, hardpan and wadi; airbursts dig none.
2. **"No part in the air" on the older models** (about 45 left, `docs/vehicle-model-plan.md`): deferred by the user.

**Paused by the user**
3. **Campaign 1 missions:** the user's review of 1-1-2 (saved as built; check its line points), then 1-2-1 … 1-6-3
   (`docs/game-plan.ko.md` §4 mission table); then
   **Campaign 2** (Italy, D9).
4. **Balance (D6):** its checks were closed 2026-12-10 (`docs/balance-log.md`). Open: the Wehrmacht at 24 % in the last
   AI-vs-AI run (2026-12-08), three-VP maps, per-squad tuning (`docs/roadmap.md` §3).
5. **3D models:** more headgear and kit; the three stand-ins (§1).

**Low**
6. Licensed swatches for the three smock patterns from the user's sheet, before release.
7. Phone alpha check (G-6: needs a real phone); review of the D7-2i portraits.

## 5. Action plan for the next session

1. **Check out the branch** (the cloud session usually starts on it already):
   ```bash
   git fetch origin claude/epic-heisenberg-4ei6si && git checkout claude/epic-heisenberg-4ei6si
   ```
2. **Check the state.** Node 22 or newer (`npm test` passes a glob to `node --test`). No `npm install`: the project
   has no dependencies.
   ```bash
   npm test
   ```
   ```bash
   npm run check
   ```
   Expect 725 pass (or more, if later commits added tests) and `check` ok. If not, stop and report before changing
   anything. A new session may be given a new branch name: work there, it continues this one.
3. **Read first:** `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/unit-state.md`, `src/presentation/models/README.md`,
   and the plan for the chosen task (§4).
4. **First reply:** confirm the state in two lines, say that local-only work (§3) waits for a session on the user's
   computer, and ask which §4 item to take.
5. **Every step ends with a before/after sheet** (renders of the change; §8 or a Playwright page), sent to the user,
   and commit only after they approve it; the user often asks for several steps in a row, so keep each step a separate
   commit (or snapshot each finished step with `git add -A && git write-tree` and commit the trees in order later).
   **New vehicle references:** list the sources (published sizes, drawings) for the user's review before building a
   model from them.
6. **Close every change:**
   - `CHANGELOG.md` (newest on top, player-facing words);
   - the plan file the task belongs to, and `src/presentation/models/README.md` for model code;
   - `npm test` and `npm run check`;
   - commit only with the user's approval, then push to the session's branch:
   ```bash
   git push -u origin claude/epic-heisenberg-4ei6si
   ```

## 6. Precautions, constraints and pitfalls

**Project rules (CLAUDE.md)**
- Layers and imports: calls go down only; import another system only through its `index.js`.
- `src/logic/` is pure (no DOM, storage, clock, timers, `Math.random`) and never names a unit id. Model code is
  presentation and may.
- No wrappers or monkey-patching; edit the one function that owns the behaviour.
- Data: designer numbers in `data/balance/` or `data/art/`; player text in `data/i18n/` then `npm run build:data`;
  a new data file goes in `data/schema/index.json`; never edit `data/base/` (importer output).
- Every logic function has a Node test; a changed rule updates its `SPEC.md` line in the same commit.

**Working style (user)**
- Ponytail mode: smallest complete change; end each reply with one or two lines on what was skipped and the risks.
- Reply in English (the user may write in Korean). Code, comments and identifiers in English.
- Plans first for big work; the user approves art on rendered sheets and reviews every reference before it is used.

**Git**
- Work on the session's branch (`claude/epic-heisenberg-4ei6si` at this writing) and push only there. Never open a pull
  request unless asked.
- Commit only with the user's approval. Use the attribution trailer the session gives. Never put model ids in commits,
  code or docs.

**Privacy, licences and safety**
- The repository is public. **Nothing derived from the non-free base models** (meshes, textures, colours sampled from
  them, renders of them) goes into it or into the Pages build. Never commit files, images, meshes or textures from the
  user's reference folders (`3d_blender_ref` and others): build geometry in code, never import or convert external
  meshes or textures. Never copy CoH3 meshes or textures, or Burning Bridges images, maps or levels.
- **Textures:** generate them in code; a free (CC0) texture only after the user approves that one first.
- **No part in the air:** every mesh part touches what carries it (wheels on axles, jacks on pads, crew on seats).
- Never send the user's email or personal details to an outside service (headers, URLs, payloads).
- Downloads are untrusted: each in its own new folder, scripts in another, Python with `-I`.
- GitHub scope: only `thomaslsh633/burning-front`.
- **Declined by the user, don't ask again:** the Sketchfab credential form; installing npm `fbx2gltf`.
- **Blocked, don't retry:** Wikimedia uploads (429); MobyGames (403).
- Reference fetches use the User-Agent `art-reference-script/1.0 (research)`.
- Ask before installing anything (Playwright included).

**Colour rules (user)**
- No neon or rainbow; no desaturated pinks, sky blues or purples. WWII camouflage colours and BS 381C codes.
- No green on helmets. Side colours: blue `#3F86D1`, red `#C8553D`.

**Technical pitfalls**
- **Hand-formatted JSON:** `data/art/models.json` and `data/art/outfits.json` (one value per line) are edited as text;
  a JSON load and dump rewrites the whole file. `data/art/poses.json` is plain `JSON.stringify(…, null, 2)` with CRLF.
- **Pose variants:** a variant's `hold` is shallow-merged over the class hold, so a variant's `hands` replaces the
  whole hands object. In test labels "variant N" means `variants[N-1]`. The limb-clearance test (≥ 0.1 m) is what
  keeps the kneeling variant on its own hold.
- **Skin tint amplifies off-hue colour:** skin is scaled per channel by tone / base (`skin.js`), about ×1.4 red,
  ×1.7 green, ×2 blue for the lightest tone; anything not skin-coloured on the skin gets its cast exaggerated.
- **Shadows:** the rifle's shadow falls on the helmet; a weapon close to the face shows as blotches on the dome.
- **Tools rewrite reports.** `tools/greybox/fps.js` and self-play rewrite files in `reports/greybox/`: restore them with
  `git checkout` unless the change is meant. Don't overwrite `reports/greybox/phone.md`.
- **`node --test <directory>` fails.** Pass file paths, or use `npm test`.

## 7. Reference context

**Frames:** model frame x forward, y left, z up, metres; origin on the ground under the hull's centre (vehicles) or
between the feet (soldiers).

**Presentation code** (`src/presentation/models/`; `README.md` there lists every file)

| File | What it holds |
| --- | --- |
| `bake.js` | `Mesh`, the z-buffer bake engine, `renderMesh` (shadow map with 3×3 PCF), `viewFor`, `lightFor` |
| `skin.js`, `garment.js`, `headgear.js`, `gear.js` | the figure's skinning and tone, uniforms fitted by girth, helmets, kit parts |
| `poses.js` | `poseFor(figure, poses, pose, class, { build, ref })`: hands by IK on weapon anchors (`slide` moves a hand along the bore) |
| `weapons.js` | small arms from `data/art/small-arms.json`, `addWeapon` |
| `mesh.js`, `vehicles.js`, `team-weapons.js` | vehicle templates and builders, ported v214 gun builders |
| `sprites.js` | `createModels(art, makeCanvas, units, { budget })` → `.draw(…)` |

**Documents**

| Document | Path |
| --- | --- |
| Working rules | `CLAUDE.md`, `legacy/CLAUDE.md` |
| Architecture; unit state | `docs/ARCHITECTURE.md`; `docs/unit-state.md` |
| Infantry art plan | `docs/infantry-art-plan.md` |
| Vehicle plan; references | `docs/vehicle-model-plan.md`; `docs/vehicle-references.md` |
| Structure plan; references | `docs/structure-model-plan.md`; `docs/structure-references.md` |
| Art direction; character plan | `docs/art-direction.md`; `docs/character-plan.md` |
| Project handover | `docs/handover.md` |
| Dev log, changelog | `docs/dev-log.md`, `CHANGELOG.md` |

**Commands**
```bash
npm test
```
```bash
npm run check
```
```bash
npm run build:data
```
```bash
node tools/greybox/serve.js 8091
```
The server serves `game.html`; without a browser it is only useful to Playwright.

## 8. Sheet script for soldiers (Node only, put it in a scratch folder)

Renders a grid of soldiers with the game's own code and writes a PNG, with no browser and no dependencies. In the cloud
there are no local bodies: leave `body` and `face` out, and the committed figure is used.

`node grid-sheet.mjs <repo> <cells.json> <out.png> [portrait|chest]`. `cells.json` holds rows of cells
`{ outfit, kit?, cap?, yaw?, model? }` (or `null`); `model` is a small-arm id from `data/art/small-arms.json`, held
in the ready pose. `ZOOM=2` doubles the size.

```js
import fs from 'node:fs'; import zlib from 'node:zlib';
const [root, cellsFile, out, mode] = process.argv.slice(2), portrait = mode === 'portrait', chest = mode === 'chest';
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const M = await import('file:///' + root + '/src/presentation/models/index.js');
const P = await import('file:///' + root + '/src/presentation/models/poses.js');
const arms = read(root + '/data/art/small-arms.json'), poses = read(root + '/data/art/poses.json'), male = read(root + '/data/art/figure/male.json');
const look = { ...read(root + '/data/art/body.json'), build: {} };
const wardrobe = { ...read(root + '/data/art/outfits.json'), patterns: read(root + '/data/art/patterns.json').patterns, fit_girth: male.girth };
const rows = read(cellsFile);
const K = +(process.env.ZOOM ?? 1), S = (portrait ? 1500 : chest ? 500 : 250) * K, CW = (chest ? 440 : 300) * K, CH = (portrait ? 330 : chest ? 480 : 520) * K;
const cols = Math.max(...rows.map(r => r.length)), W = CW * cols, H = CH * rows.length, buf = Buffer.alloc(W * H * 3, 150);
rows.forEach((row, r) => row.forEach((cell, c) => {
  if (!cell) return;
  const f = M.wornFigure({ figures: {}, figure: male }, cell);
  const p = P.poseFor(f, poses, 'ready', cell.model ? arms.models[cell.model].class : 'L', { build: look.build, ref: cell.model ? arms.models[cell.model] : undefined });
  const mesh = M.dressedMesh(f, look, wardrobe, cell.outfit, { pose: p.pose, kit: cell.kit ?? [], cap: cell.cap });
  if (cell.model && p.weapon) M.addWeapon(mesh, arms, cell.model, p.weapon);
  const py = portrait ? CH * 0.55 + 1.66 * S : chest ? CH * 0.5 + 1.3 * S : CH * 0.93;
  const o = M.renderMesh(mesh, { yaw: cell.yaw ?? 0.45, S, ss: 1, W: CW, H: CH, px: CW / 2, py, view: M.viewFor(0, portrait ? 0.1 : chest ? 0.2 : 0.35), L: M.lightFor(0) });
  for (let y = 0; y < o.BH; y++) for (let x = 0; x < o.BW; x++) {
    const s = (y * o.BW + x) * 4, a = o.img[s + 3] / 255; if (!a) continue;
    const t = ((r * CH + y) * W + c * CW + x) * 3; for (let e = 0; e < 3; e++) buf[t + e] = Math.round(o.img[s + e] * a + buf[t + e] * (1 - a));
  }
}));
const raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) buf.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih.set([8, 2, 0, 0, 0], 8);
fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
```

Vehicle sheets: the Playwright script in this file's history (`git show e24eb40:docs/session-handover.md`, §7) draws
vehicles at 8 directions in faction paint; it needs Playwright and Chromium, so ask before installing them.

## 9. Quick-start instruction for the next session

> You are continuing Burning Front in a cloud session with no MCP servers, on the session's branch (it continues
> `claude/epic-heisenberg-4ei6si`). Read `docs/session-handover.md`, then run `npm test` (expect 725 pass) and
> `npm run check`, and read the docs in §5
> step 3. Confirm the state in two lines, in English, note that local-only work (§3) waits for a session on the user's
> computer, and ask which §4 item to take. Start nothing before they answer.
> Follow `CLAUDE.md` and §6. Use ponytail mode: smallest change, and end each reply with one or two lines on what was
> skipped and the risks.
