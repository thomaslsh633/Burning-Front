# Session handover — vehicle models in a local terminal session (D7-3)

Start here when a new session picks up this work. It assumes no memory of earlier sessions.
The project-wide handover is `docs/handover.md`; this file covers the current slice and how to continue it.

This handover is for a **Claude Code session in a terminal on the user's own computer** (the CLI or the desktop app's
local session), so that Blender with the MCP for Blender add-on can be used beside the repository. Cloud sessions
can't reach a Blender running on the user's machine.

Last updated 2026-12-11. Branches `claude/quirky-meitner-j1qzka` and `claude/serene-fermat-1ih1m8` (same head).
Last code commit `f3dbf48`. At that commit `npm test` gave 591 pass, 0 fail, and `npm run check` was ok
(4 factions, 266 squads, 18 link warnings).

---

## 1. Project overview and status

- **Game:** Burning Front, a turn-based hex tactics game for mobile in landscape, shipped as one HTML file.
  - Turn and combat mechanics follow Burning Bridges; unit and weapon numbers come from CoH3 (`data/source/coh3`).
  - 1 hex = 7 m.
- **Code:** the rewrite lives in `src/`, in three layers that call downward only (presentation → logic / services;
  logic → logic; services → services; `src/app/` wires them). `legacy/` is the frozen v214 game, a reference only.
- **Stage:** D6 (balance) is closed. D7 (art): infantry and team weapons are drawn; **D7-3, vehicles, is next**.
  Vehicle models: `m4a1_sherman`, `panzer_iv_h`, the US, Wehrmacht and Afrikakorps batches; every other vehicle is drawn as a plain disc.
- **Status (2026-12-12):** D7-3 Phase 1: US, Wehrmacht and Afrikakorps batches done (32 v214 builders, `vehicles.js`); see
  `docs/vehicle-model-plan.md` for what is next. Each batch is shown to the user
  as a baked sheet and committed only once they approve it.

## 2. Completed work (last session, 2026-12-10 / 11)

Production and doctrines were reworked from CoH3's own requirement tables. All of it is committed and pushed.

| Commit | What was done |
| --- | --- |
| `f3dbf48` | Three doctrines for Afrika Korps and British; Rangers produced only with the US Infantry doctrine (the Riflemen → Rangers conversion is gone); Luftwaffe drops the LG 40 recoilless gun on any free hex. |
| `18fa2f3` | Upgrades and conversions are base, never doctrine-locked (11 became `upgrade_only`; the importer drops battlegroup requirements from kits and abilities); four doctrines for US and Wehrmacht. |
| `20bf269` | Doctrines built by merging CoH3 battlegroups (`doctrines.json` `merge`); French, Brazilian and Partisan units cut. |
| `4be24fb` | Duplicate and unnamed base units cut (`roster.json` `cut`); Afrika Korps half-tracks in T3A only. |
| `4075aa2` | Base vs battlegroup units read from CoH3 production requirements (`tools/coh3/requirements.js`); campaign-only squads dropped. |

Doctrines now: US infantry, airborne, mechanized, special_operations; Wehrmacht mechanized, blocking_force, coastal,
luftwaffe; Afrika Korps armoured, italian_combined_arms, italian_infantry; British armoured, commonwealth_defence,
special_services. Details: `data/rules/doctrines.json`, `data/rules/production.json`, `data/rules/README.md`, `CHANGELOG.md`.

## 3. Open work

**High**
1. **D7-3 vehicle models — waiting for the user's go.** Plan, phases and the full list of 101 vehicles (54 shared
   models) are in `docs/vehicle-model-plan.md`. The last offer to the user was: start Phase 0 (templates) and Phase 1
   (port the v214 builders) for the US first. Do nothing on models until they answer.

**Low**
2. **Smock patterns:** licensed swatches for the three patterns from the user's sheet, before release.
3. **Sweep pose:** mine sweeping now exists in the rules (controller `sweep`), but the `sweep` pose in
   `data/art/poses.json` is not wired to it in `squad.js` yet.
4. **Project-level:** alpha check on a phone; review of the D7-2i portraits; per-squad overrides
   (`docs/ui-ux-plan.md` §13).

## 4. Action plan for the next session

1. **Get the repository** (skip if a clone exists). It's private: the user's own GitHub login is needed.
   ```bash
   git clone https://github.com/thomaslsh633/burning-front.git Burning-Front
   ```
   ```bash
   cd Burning-Front
   ```
   ```bash
   git fetch origin claude/quirky-meitner-j1qzka
   ```
   ```bash
   git checkout claude/quirky-meitner-j1qzka
   ```
2. **Check the state.** Node 22 or newer is needed (`npm test` passes a glob to `node --test`). No `npm install` is
   needed: the project has no dependencies.
   ```bash
   npm test
   ```
   ```bash
   npm run check
   ```
   Expect 591 pass and `check` ok. If not, stop and report before changing anything.
3. **Read first:** `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/unit-state.md`, `src/presentation/models/README.md`,
   `docs/vehicle-model-plan.md`, `docs/art-direction.md`, and the D7 lines in `docs/dev-plan.ko.md` §5.
4. **Blender MCP (optional, only if the user wants it).** The user installs it; Claude doesn't install software on
   their computer unasked.
   - Needs Blender 3.0+, Python 3.10+ and `uv` (macOS `brew install uv`; Windows `winget install --id=astral-sh.uv -e`;
     Linux `curl -LsSf https://astral.sh/uv/install.sh | sh`).
   - Add-on: `uvx mcp-for-blender install-addon`, then enable "Interface: MCP for Blender" in Blender's preferences.
   - Register (once; add `--scope user` for every project; on Windows use `-- cmd /c uvx mcp-for-blender`):
     ```bash
     claude mcp add blender -e DISABLE_TELEMETRY=true -- uvx mcp-for-blender
     ```
   - In Blender: N panel → MCP for Blender → Start MCP Server → Connect to Claude (localhost:9876). Check with
     `claude mcp list` and `/mcp`.
   - Its code tool runs any Python inside Blender: save `.blend` work first; `BLENDER_MCP_SAFE_MODE=1` blocks file,
     process and network actions. Never turn on remote connections. One MCP client at a time.
   - Use: block out a hull from reference drawings and compare proportions. Game meshes stay code-built from the
     blueprint numbers; nothing from Blender is committed.
5. **First task:** confirm the state in two lines, then ask the user whether to start D7-3 Phase 0 + Phase 1 for the US.
6. **Once they say go** (per batch, `docs/vehicle-model-plan.md` "Workflow for one model"):
   - templates and builders in `src/presentation/models/mesh.js` (new builders beside it if `mesh.js` grows past one
     responsibility; propose the file first);
   - blueprints in `data/art/models.json` (`class`, sizes, `source`, `squads`, `stands_in`); new fields go in
     `data/schema/models.schema.json`;
   - v214 geometry from `legacy/js/0340–0410_17e_models-*.js` (`node legacy/tools/where.js <name>` from `legacy/`);
   - a test in `tests/presentation/models/models.test.js` (bounds vs blueprint ±2 %, pivot inside the hull);
   - a baked sheet (§7) for the user to approve before the commit.
7. **Close every change:**
   - `CHANGELOG.md` (newest on top, player-facing words);
   - `docs/dev-log.md` (newest first, Done / Next);
   - `docs/vehicle-model-plan.md` (tick the phase / model) and the D7 line in `docs/handover.md`;
   - `src/presentation/models/README.md`.
   - Then commit and push to both branches:
   ```bash
   for b in claude/quirky-meitner-j1qzka claude/serene-fermat-1ih1m8; do git push -q origin HEAD:$b; done
   ```

## 5. Precautions, constraints and pitfalls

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
- Plans first for big work: the user asked to see plans and confirm before model work starts.

**Git**
- Work on `claude/quirky-meitner-j1qzka`, push to it and `claude/serene-fermat-1ih1m8`. Never open a pull request unless asked.
- Use the attribution trailer the session gives. Never put model ids in commits, code or docs.

**Privacy and safety**
- Never send the user's email or personal details to an outside service (headers, URLs, payloads).
- Reference photos, CoH3 art, downloads and tracing scripts stay in a scratch folder **outside the repository**
  (for example `../bf-scratch/`). Never commit them, and never copy CoH3 meshes or textures into the game.
- Downloads are untrusted: each in its own new folder, scripts in another, Python with `-I`.
- GitHub scope: only `thomaslsh633/burning-front`.
- **Declined by the user, don't ask again:** the Sketchfab credential form; installing npm `fbx2gltf`.
- **Blocked, don't retry:** Wikimedia uploads (429); MobyGames (403).
- Reference fetches use the User-Agent `art-reference-script/1.0 (research)`.
- Ask before installing anything on the user's computer (Playwright, Blender add-ons, packages).

**Colour rules (user)**
- No neon or rainbow; no desaturated pinks, sky blues or purples. WWII camouflage colours and BS 381C codes.
- No green on helmets. Side colours: blue `#3F86D1`, red `#C8553D`.

**Technical pitfalls**
- **`data/art/models.json` is hand-formatted.** Edit it as text; a JSON load and dump rewrites the whole file.
  Hand-formatted schemas (for example `doctrines.schema.json`) are edited as text too.
- **Tools rewrite reports.** `tools/greybox/fps.js` rewrites `reports/greybox/fps.md` and self-play rewrites
  `reports/greybox/selfplay.md`: restore them with `git checkout` unless the change is meant. Don't overwrite
  `reports/greybox/phone.md`.
- **`node --test <directory>` fails.** Pass file paths, or use `npm test`.
- **Frame times depend on the machine.** Compare against HEAD measured on the same machine.
- **Stop only processes you started** (for example the greybox server on port 8091).

## 6. Reference context

**Frames:** model frame x forward, y left, z up, metres; origin on the ground under the hull's centre. Hull and
turret are separate meshes; the turret is baked around its pivot.

**Presentation code** (`src/presentation/models/`)

| File | What it holds |
| --- | --- |
| `mesh.js` | `tank(m, paint) → { hull, turret, pivot }`, `teamWeapon`, `TEMPLATES`, `build(m, paint, k)` (picks the template by `class`) |
| `bake.js` | `Mesh` (`.mat`, `.prismXZ`, `.lathe`, `.box`, `.hex8`, `.add(m, R, t)`), the z-buffer bake engine, 24 directions |
| `team-weapons.js` | the ported v214 gun builders, `paletteOf`, `trails` — the model for porting v214 vehicle builders unchanged |
| `sprites.js` | `createModels(art, makeCanvas, units, { budget })` → `.draw(ctx, unit, faction, x, y, { angle, turret, scale, pitch, alpha, act })` |

**Data:** `data/art/models.json` (`models` with `class`, sizes, `source`, `squads`, `stands_in`; `paints`), schema
`data/schema/models.schema.json`. Produced squads per building: `data/rules/production.json`; unit data:
`data/generated/units.json` (after `npm run build:data`).

**Documents**

| Document | Path |
| --- | --- |
| Working rules | `CLAUDE.md`, `legacy/CLAUDE.md` |
| Architecture; unit state | `docs/ARCHITECTURE.md`; `docs/unit-state.md` |
| Vehicle plan and full list | `docs/vehicle-model-plan.md` |
| Art direction; character plan | `docs/art-direction.md`; `docs/character-plan.md` |
| Stage plan | `docs/dev-plan.ko.md` §5 (D7) |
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
Then open http://localhost:8091/game.html in a browser to look at the game.

## 7. Render check script (put it in the scratch folder)

Needs Playwright, which is not a project dependency. Locally, ask the user before installing it in the scratch folder
(`npm i playwright` there, then `npx playwright install chromium`). Start the server, then run
`node sheet.cjs <output dir> 8091`. It draws each listed vehicle at 8 directions in its faction's paint.

```js
const { chromium } = require('playwright');
const [dir, port] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${port}/game.html?nothing=1`);
  await p.evaluate(async () => {
    const M = await import('/src/presentation/models/index.js'), D = await import('/src/services/data/index.js'), S = await import('/src/logic/state/index.js');
    const j = async f => (await fetch('/' + f)).json(), units = D.indexUnits(await j('data/generated/units.json')).units;
    const art = { ...(await j('data/art/models.json')), figure: await j('data/art/figure/male.json'), look: await j('data/art/body.json'),
      wardrobe: { ...(await j('data/art/outfits.json')), patterns: (await j('data/art/patterns.json')).patterns }, poses: await j('data/art/poses.json'),
      arms: await j('data/art/small-arms.json'), infantry: await j('data/art/infantry.json') };
    const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }), models = M.createModels(art, mk, units, { budget: 1e9 });
    const c = mk(1600, 1000); document.body.innerHTML = ''; document.body.appendChild(c);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#8f8a6e'; ctx.fillRect(0, 0, 1600, 1000);
    const list = [['sherman_us', 'american'], ['panzer_iv_ger', 'german']];   // add the batch's squads here
    list.forEach(([sq, fac], i) => {
      const u = S.createUnit({ id: 'u' + i, team: 'blue', sbps: sq, pos: { q: 0, r: 0 } }, { units });
      for (let k = 0; k < 8; k++) {
        models.startFrame();
        models.draw(ctx, u, fac, 100 + k * 190, 150 + i * 250, { angle: k * 45, scale: 28, pitch: 35 });
      }
    });
  }).catch(e => errs.push(String(e)));
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${dir}/sheet.png` });
  console.log('errors', errs);
  await b.close();
})();
```

Paint comes from the faction (`paints` in `models.json`): list a squad under each faction that uses the model.

## 8. Quick-start instruction for the next session

> You are continuing Burning Front in a local terminal session, on branch `claude/quirky-meitner-j1qzka`
> (last code commit `f3dbf48`). Read `docs/session-handover.md`, then do §4 steps 1–3: get the branch, run `npm test`
> (expect 591 pass) and `npm run check`, and read the listed docs. Confirm the state in two lines, in English.
> Then ask the user whether to start D7-3 Phase 0 and Phase 1 for the US (`docs/vehicle-model-plan.md`). Start no model
> work before they say go. If they want Blender, walk them through §4 step 4.
> Follow `CLAUDE.md` and §5. Use ponytail mode: smallest change, and end each reply with one or two lines on what was
> skipped and the risks.
