# Session handover — team-weapon crews (D7-2h)

Start here when a new session picks up this work. It assumes no memory of earlier sessions.
The project-wide handover is `docs/handover.md`; this file covers the current slice and how to continue it.

Last updated 2026-12-06. Branch `claude/serene-fermat-1ih1m8`. Last code commit `5b867c4`.
At that commit `npm test` gave 475 pass and `npm run check` was ok.

---

## 1. Project overview and status

- **Game:** Burning Front, a turn-based hex tactics game for mobile in landscape, shipped as one HTML file.
  - Turn and combat mechanics follow Burning Bridges; unit and weapon numbers come from CoH3 (`data/source/coh3`).
  - 1 hex = 7 m.
- **Code:** the game is being rewritten in `src/`, in three layers that call downward only.
  - presentation → logic, and presentation → services; logic → logic only; services → services only.
  - `src/app/` wires the layers and holds no rules.
  - `legacy/` is the frozen v214 game, kept as a gameplay and number reference.
- **Stage:** D7 (art).
  - D7-2h draws squads on the map as baked 3D figures. The current slice is team-weapon crews (MGs, mortars, AT guns, howitzers, flak).
  - D7-2f (poses) holds the crew poses.
- **Status:** in progress; the §3 decisions are answered and applied (heavy guns towed, retreat stops, guns captured as the
  capturer's variant); MG tripods fold when carried; the AI captures crewless guns and tows heavy ones. Open: §3 items 7–11.

## 2. Completed work

| Commit | What was done |
| --- | --- |
| `5b867c4` | **Moving guns** (user's movement spec). See below. |
| `d158d6c` | **Crew roles** (user, CoH3 screenshots). See below. |
| `37b08f5` | **Crew poses and packed formations.** See below. |
| `a9a2430` | v214's 12 team-weapon mesh builders ported unchanged (vertices equal v214's) to `team-weapons.js`. All 45 team-weapon squads mapped in `data/art/models.json`; models borrowed for another weapon are noted in `stands_in`. |
| `6497591` | Work animation (building, rebuilding, clearing a wreck) and fall animation (2 frames over 300 ms, then the dead pose). |
| earlier | D7-2j / D7-2k squad marks and gear (WWII camouflage palette, bands on faction-coloured helmets), webbing per outfit, the Fallschirmjäger bandolier. |

**`5b867c4` — moving guns**
- **Trails stay open on the move.** `tow { axle: [x, z], pitch }` in `models.json`: the packed mesh is the set-up mesh (trails open), pitched about the axle so the rear goes up and the muzzle dips.
  - Pitch is chosen so the trail handspikes reach about 0.74 m.
  - Code: `mesh.js teamWeapon`, using `Mesh.add`.
- **Light guns:** two men, one on each trail end, facing along the trail.
- **Heavy guns (c105, g3in, g17pdr, flak36):** the same two, plus two pushing at the wheels.
- **Rule:** a team weapon that still has its gun and has fewer living crew than `crew.min_crew_to_move` (2; the gun itself is not counted) cannot Move or Pack.
  - The error is `too_few_crew`; Emplace is still allowed.
  - Code: `src/logic/crew/stance.js validateCrewMove`, wired in `src/logic/commands/routes.js`.
  - Also changed: SPEC §5, `data/balance/crew.json` and its schema, i18n `reason.too_few_crew` (en / ko).

**`d158d6c` — crew roles**
- **Set up:** two men work the gun (four on the c105, g75p and le.IG 18 howitzers and the 88). The rest are armed guards on a ring outside the gun's footprint (flanks, rear), facing outward, standing (`ready`) or kneeling (`crouch`).
- **Packed:** the men moving the gun come first, then guards on both flanks and one ahead.
- **While walking:** guards face ahead (`turn` 0).

**`37b08f5` — crew poses and packed formations**
- `poseFor` has a `reach` field: IK puts each palm on a target in the figure's frame, measured from the ground.
  - Three wrist corrections; fingers curled 60°.
- 14 crew poses after v214's crew poses:
  - gun-layer, gun-loader (kneeling and standing), mortar-loader, mg-feeder;
  - mg-gunner-kneel / -sit / -sit50, mg-belt, gun-seat;
  - push (4 frames), push-trail (4), lift-trail (4, knees bent, for grips under .7 m), carry-heavy (4, `load` reference).
  - Men moving a gun hold it: each packed mover slot has `grip` [right, left] on the packed mesh (trail end, towbar, wheel),
    `crewFigures` turns it into the pose's `reach` (2026-12-06, user: hands must grip the trail, never float).
  - A squad whose weapon is not the builder's is drawn at `gunScale` = `barrels[sbps]` ÷ `barrel` (CoH3 barrel lengths,
    user 2026-12-06): mesh, crew spots and grips scaled; trail movers take `lift-trail` when a scaled grip is under .7 m.
- MGs and mortars are carried on the first man's shoulder: the gun mesh is added to his figure and not drawn on the ground. The mortar uses `carry_turn [0, 55, 0]`.
- `crewSlots(gun, unit)` gives `packed` while the stance is MOBILE, otherwise `crew`.

**Current team-weapon models**

| model | builder (borrowed for) | men at the gun (set up) | men moving it (packed) | carry / tow |
| --- | --- | --- | --- | --- |
| g57 | 57 mm M1 (6-pdr) | 2 | 2 at the trails | tow axle [0, .37], pitch 6.2 |
| g2pdr | 2-pdr: three legs set up, on its wheels packed | 2 | 2 at the handspike (lift-trail) | packed = spread 0 |
| g3in | 3-inch M5 | 2 (slots 0, 2) | 2 at the trails + 2 at the wheels | tow [0, .515], 6.1 |
| g17pdr | 17-pdr Mk I | 2 (slots 0, 2) | 2 at the trails + 2 at the wheels | tow [0, .45], 6 |
| c105 | Cannone da 105/28 (Schneider pattern: wooden wheels, box trail) | 4 (the squad has 4 men, so no guards) | 2 at the trail (lift-trail) + 2 at the wheels | tow [0, .62], 6 |
| g75p | 75 mm pack howitzer | 4 | 2 at the trail (box trail, y ±.28) | tow [0, .335], 10 |
| pak40 | Pak 40 | 2 | 2 at the trails | tow [0, .40], 6.5 |
| pak38 | Pak 38 | 2 | 2 at the trails (lift-trail) | tow [0, .37], 6.5 |
| lg40 | LG 40 | 2 | 2 at the trail | none |
| flak36 | 8.8 cm Flak 36 (DAK 88); crew on the platform at z .75 | 2 (slots 0, 2) | 2 at the trail + 2 at the wheels | none |
| flak38 | 2 cm Flak 38 | 2 (seat, loader) | 2 at the trail | none |
| bofors | Bofors 40 mm (own model, 2026-12-06) | 2 (two seated layers) | 2 at the towbar | none |
| leig18 | 7.5 cm le.IG 18 (own model, 2026-12-06) | 4 (two layers, two loaders) | 2 at the trail end | pitch 10° |
| m81 / grw34 | 81 mm mortars (`de: true` = GrW 34) | 2 | carrier + assistant | carry_turn [0, 55, 0] |
| ml3in | ML 3-inch (British 81 mm squads) | 2 | carrier + assistant | carry_turn [-60, 55, 0] |
| ml42 | ML 4.2-inch; loader standing, hands on the bomb (`grip`) | 2 | 2 at the cart's T handle (`grip`) | packed = on its cart (spread 0) |
| m1919 / vickers / m2hb / mg42 / mg34 | MGs (mg42 and mg34 share the Lafette 34); the Vickers gunner holds the spade grips (`grip`) | 2 | carrier + assistant | carry_turn default (flat, barrel forward) |

**Key decisions and why**
- **Gun slots come first in each list,** so when a gunner dies the next living man takes his place.
- **Trail-end positions come from each builder's `trails()` parameters, not from the mesh vertices.** The towing eye on the left trail skews vertex-based ends.
- **Heavy = c105, g3in, g17pdr, flak36.** This was my choice (by weight) and still needs the user's confirmation.
- **The minimum crew is one balance number (2).** A per-class threshold would need a unit-data field, because `src/logic/` may not name unit ids.

## 3. Open work

**High — answered by the user 2026-12-06, applied (see the dev log)**
1. Heavy guns (88 mm Flak 36, Cannone da 105, 3-inch, 17-pdr) never move on their crew: only a vehicle tows them, in 2 hold slots.
2. The 88 is heavy and has four men at the gun.
3. The 75 mm pack howitzer stays as it is (4 at the gun, 2 moving it).
4. A gun with too few crew cannot retreat; a retreating towed gun that loses its crew is left DECREWED and the crew runs on;
   recrew takes the gun's CoH3 `min_crew` men from a squad; every towed gun rides vehicles (light 1 slot, heavy 2).

**Medium**
5. **Render check — done 2026-12-06** (dev log): guards moved inside the hex, mortar carry turned; trail-end pushers
   brought in by drawing each gun around the middle of its footprint (`centre`, 2026-12-07; the 17-pdr, 3-inch and 88
   still reach 3.8–4.7 m, their real length); MG tripods fold when carried (`leg()` in `team-weapons.js`, 2026-12-06). Was:
   - MG 42 tripod legs passing through the man carrying it;
   - wheel pushers' hands at fixed `[-0.46, ±(w + 0.28)]` rather than on the real wheels;
   - big guns placing men up to about 5 m from the centre, past the 3.5 m edge of their hex.
6. **Move UI — answered:** the highlight runs one Move check, so a refused gun shows no move tiles.
7. **Spotters — decided (user 2026-12-06):** the binocular spotters stay guards; do not bring them back.

**Low**
8. **Stand-in models:** done — every squad has its own model (the 6-pdr uses the 57 mm M1, its licence-built copy). Bofors, le.IG 18, 17-pdr, Vickers, MG 34, Pak 38, Cannone da 105 and the British 3-inch / 4.2-inch mortars done 2026-12-06 (the Pak 43 is not in CoH3 and was removed); until then each is drawn at its own barrel length (`barrels`).
9. **Smock patterns:** licensed swatches for the three patterns from the user's sheet, before release.
10. **Sweep:** wire the sweep pose once mine rules exist.
11. **Project-level next steps** (`docs/handover.md`):
    - the US win-rate lead (84 %);
    - the scatter-weapon accuracy model (done 2026-12-07: one rule, `scatterAccuracy`);
    - symmetry of the legacy maps (done 2026-12-07: skirmish symmetric, faymonville historical);
    - per-squad overrides (`docs/ui-ux-plan.md` §13);
    - D6 balance (paused by the user);
    - review of the D7-2i portraits.

## 4. Action plan for the next session

1. **Read first:**
   - `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/unit-state.md`;
   - `src/presentation/models/README.md`, `src/logic/crew/README.md`;
   - `SPEC.md` §5 (Crew weapons);
   - `docs/handover.md` §1 and §4.
2. **Check the state.** Fetch and check out the branch, then run the tests and the check (`npm test` should give 475 pass).
   ```bash
   git fetch origin claude/serene-fermat-1ih1m8
   ```
   ```bash
   git checkout claude/serene-fermat-1ih1m8
   ```
   ```bash
   npm test
   ```
   ```bash
   npm run check
   ```
3. **First task:** ask the user decisions 1–4 from §3 in one message. Change no rule until they answer.
4. **While waiting:** recreate the render script (§7) and do the 8-direction check (§3 item 5).
   - Fix only data in `data/art/models.json`: slot `at` / `turn`, `carry_turn`, `tow.pitch`.
   - Run `npm test` again afterwards.
5. **Apply the answers.**
   - **Rule changes:** `src/logic/crew/stance.js` + `data/balance/crew.json` + `data/schema/crew.schema.json` + SPEC §5, with a test in `tests/logic/crew/stance.test.js`.
   - **Visual changes:** `data/art/models.json` + `tests/presentation/models/team-weapons.test.js`.
6. **Close every change:**
   - `CHANGELOG.md`: newest on top, player-facing words;
   - `docs/dev-log.md`: newest first, Done / Next;
   - `docs/character-plan.md`: the D7-2h row (D7-2f for poses);
   - `docs/handover.md`: status line;
   - the system's README.
   - Then commit and push:
   ```bash
   git push -q origin claude/serene-fermat-1ih1m8
   ```

## 5. Precautions, constraints and pitfalls

**Project rules (CLAUDE.md)**
- **Layers and imports:** calls go down only. Import another system only through its `index.js`.
- **Logic is pure:** `src/logic/` has no DOM, storage, clock, timers or `Math.random`, and never names a unit id.
- **One owner per behaviour:** no wrappers, no monkey-patching, no data patched at load time. Edit the one function that owns the behaviour.
- **State machines:** unit behaviour lives in state handlers, not if/else chains.
- **Data placement:**
  - numbers a designer tunes go in `data/balance/` or `data/art/`;
  - player-visible text goes in `data/i18n/`, then `npm run build:data`;
  - a new data file is registered in `data/schema/index.json`;
  - never edit `data/base/`.
- **Tests and SPEC:** every logic function gets a Node test (an apply test ends with `assertOwnsOnly`). A changed rule updates its SPEC line in the same commit.

**Working style (user)**
- "Ponytail" mode: make the smallest complete change, and end each reply with one or two lines on what was skipped and the risks.
- Reply in English. Code, comments and identifiers in English.

**Git**
- Work and push only on `claude/serene-fermat-1ih1m8`. Never open a pull request unless asked.
- End each commit message with the attribution trailer the session's system reminder gives. Never put model ids in commits or code.

**Privacy and safety**
- Never send the user's email or personal details to an outside service. That includes User-Agent headers and URLs.
- Reference photos, CoH3 art, downloads and tracing scripts stay in the session scratchpad. Never commit them, and never copy CoH3 art into the game.
- Downloaded files are untrusted:
  - keep each download in its own new directory and scripts in another;
  - run Python with `-I`.
- GitHub access is limited to `thomaslsh633/burning-front`.
- **Declined by the user, don't ask again:** the Sketchfab credential form; the npm `fbx2gltf` install (don't work around it).
- **Blocked, don't retry:** Wikimedia uploads (429); the `rm` of `camo-dl2/*`.
- Use the User-Agent `art-reference-script/1.0 (research)` for reference fetches.

**Colour rules (user)**
- No neon or rainbow colours.
- No desaturated pinks, sky blues or purples.
- Use WWII camouflage colours and BS 381C codes.
- No green on helmets. Helmets keep the faction colour; squad marks are bands.

**Technical pitfalls**
- **`data/art/models.json` is hand-formatted** (one slot per line). Loading and re-dumping it with `json.dump` rewrites the whole file, so edit it as text (`sed` or a Python string replace). `data/art/poses.json` is indent-2 JSON and survives a load/dump.
- **`fps.js` rewrites `reports/greybox/fps.md`.** That blocks `git stash pop`: run `git checkout reports/greybox/fps.md` first.
- **Frame times depend on the machine.** Compare against HEAD measured on the same machine.
  - Last run: p95 2.4 ms (×1) and 9–10 ms (CPU ×4), load 1.2 s.
  - The commit before, same machine: 2.8 / 9.4 ms, load 1.0 s.
- **`node --test <directory>` fails.** Pass file paths, or use `npm test`.
- **`createUnit` defaults to stance `MOBILE`.** Tests of set-up crews must set `fsm.stance: 'EMPLACED'`.
- **Crew poses must pass `tests/presentation/models/poses.test.js`:**
  - each palm within 2 cm of its reach point;
  - forearm to torso at least 0.15 m; forearm to thigh and leg to leg at least 0.1 m;
  - elbows and knees bend only as hinges;
  - the figure stands on the ground.

  The gun-seat hands had to go up to z .62 / .64 to clear the thighs.
- **Approaches that failed:**
  - trail ends found from mesh vertices (use the `trails()` parameters);
  - a mortar `carry_turn` of `[0, 0, 0]` (the tube stands upright beside the man);
  - a `carry_turn` of `[0, -55, 0]` (tilted the wrong way).
- **Browser:** Chromium and Playwright are preinstalled. Don't run `playwright install`.
- **Scratchpad files from earlier sessions are gone** (render scripts, `box.json`, `tow.json`, reference photos). Recreate what you need from §7.

## 6. Reference context

**Frames and conventions**
- **Gun frame:** x forward (muzzle), y left, z up, in metres. The origin is on the ground at the gun's centre; the axle is near x = 0.
- **Slot `turn`:** degrees clockwise on the map, so −90 faces +y (left). A guard facing outward from centre `cx` has `turn = -atan2(y, x - cx)` in degrees.
- **Pose figure frame:** origin on the floor under the hips, x forward, y left, z up. `reach` targets are measured from the ground.

**Presentation code** (`src/presentation/models/`)

| File | What it holds |
| --- | --- |
| `team-weapons.js` | `TEAM_WEAPONS` (the 21 builders: g57, g2pdr, g3in, g17pdr, c105, g75p, m81, ml3in, ml42, m1919, vickers, m2hb, mg42, mg34 (both on `lafette34`), lg40, pak38, pak40, flak36, flak38, bofors, leig18), `paletteOf`, `trails(M, K, hx, hy, hz, len, ez, …, sp, lunette)` |
| `mesh.js` | `teamWeapon(m, paint) → { hull, packed }` (pitch from `tow`), `build(m, paint)` |
| `bake.js` | `Mesh` with `.add(m, R, t)`, `.hex8`, `.box`, `.lathe` |
| `poses.js` | `poseFor(fig, poses, name, cls, { build, girth, frame, variant, ref })`, `reach`, `lowest`, `ELBOW` |
| `squad.js` | `crewSlots`, `crewFigures(unit, units, art, faction, gun, act)`, `casualtyFigure`, `poseOf`, `squadFigures`, `formation` |
| `sprites.js` | `createModels(art, makeCanvas, units, { budget })`, `.draw(ctx, unit, faction, x, y, { angle, scale, pitch, act })`. The carried gun is added in `figureMesh`; the gun on the ground is skipped while carried. |

**Data**
- `data/art/models.json`, class `team_weapon`:
  - fields: `builder`, `de`, `stands_in`, `crew[]`, `packed[]`, `carry_turn`, `tow`, `squads`;
  - a crew slot: `at [x, y, z?]`, `turn`, `pose`, `armed`, `carry`;
  - schema: `data/schema/models.schema.json`.
- `data/art/poses.json`: reference `load`; crew poses carry `from` (their v214 source) and `reach`. Schema: `data/schema/poses.schema.json`.
- `data/balance/crew.json`: `auto_emplace_at_turn_end`, `emplace_spends_remaining_move`, `min_crew_to_move` (2).

**Logic code**
- `src/logic/crew/stance.js`:
  - `STANCE` state machine (MOBILE, SETTING_UP, EMPLACED, PACKING_UP);
  - `validateCrewMove`, `validatePack`, `validateEmplace`;
  - `emplace` / `pack`, `crewTurnStart` / `crewTurnEnd`.
- `src/logic/commands/routes.js`: Move and Pack validators.
- The AI (`src/logic/ai/ai.js`) checks each command through `validate`, so it follows the same rule.

**Tests**
- `tests/presentation/models/team-weapons.test.js`, `tests/presentation/models/poses.test.js`, `tests/logic/crew/stance.test.js`.
- Helpers: `tests/helpers/game-data.js` (`gameData`), `tests/helpers/match.js` (`testMatch`, `tweak`), `tests/helpers/ownership.js` (`assertOwnsOnly`).

**Legacy reference**
- Find old code by name: run `node legacy/tools/where.js <name>` from `legacy/`.
- v214 crew pose names: kgun, kload, kdrop, kfeed, kmg, kbelt, sgun, sload, sit19, sit50, f38sit.

**Documents**

| Document | Path |
| --- | --- |
| Working rules | `CLAUDE.md` (root), `legacy/CLAUDE.md` (frozen game) |
| Architecture, layers, folders | `docs/ARCHITECTURE.md` |
| Unit state machines and owners | `docs/unit-state.md` |
| Rules in force | `SPEC.md` (§5 crew weapons) |
| Project handover | `docs/handover.md` |
| Character / art plan | `docs/character-plan.md` (D7-2f, D7-2h rows), `docs/character-design.md`, `docs/art-direction.md` |
| Squad colours | `docs/squad-colour-plan.md` |
| Dev log, changelog | `docs/dev-log.md`, `CHANGELOG.md` |
| System guides | the `README.md` in each folder under `src/logic/`, `src/services/`, `src/presentation/` |

**Links**
- Repository: https://github.com/thomaslsh633/burning-front (branch `claude/serene-fermat-1ih1m8`)
- Cloud session environment docs: https://code.claude.com/docs/en/claude-code-on-the-web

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
npm run legacy:build
```
```bash
node tools/greybox/serve.js 8091 &
```
```bash
node tools/greybox/fps.js test32 8091
```
```bash
pkill -f "tools/greybox/serve.js 8091"
```

## 7. Render check script (recreate in the scratchpad)

Not committed. Start the server first, then run `node sheet.cjs <output dir> 8091`. It draws each listed squad three ways:
- set up;
- packed;
- packed while moving.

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
    const list = [['at_gun_57mm_us', 'american'], ['howitzer_cannone_da_105_ger', 'german'], ['hmg_mg42_ger', 'german']];
    list.forEach(([sq, fac], i) => {
      const u = S.createUnit({ id: 'u' + i, team: 'blue', sbps: sq, pos: { q: 0, r: 0 } }, { units });
      [['EMPLACED', undefined, -30], ['MOBILE', undefined, 90], ['MOBILE', { move: 0.3 }, 200]].forEach(([st, act, ang], k) => {
        models.startFrame();
        models.draw(ctx, { ...u, fsm: { ...u.fsm, stance: st } }, fac, 260 + k * 520, 170 + i * 330, { angle: ang, scale: 62, pitch: 35, act });
      });
    });
  }).catch(e => errs.push(String(e)));
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${dir}/sheet.png` });
  console.log('errors', errs);
  await b.close();
})();
```

Other squads to try:
- `at_gun_3in_m5_us`, `pack_howitzer_75mm_us`, `at_gun_75mm_ger`, `at_gun_lg40_ger`;
- `at_gun_88mm_mobile_ak`, `aa_gun_20mm_ger`;
- `mortar_81mm_us`, `mortar_81mm_ger`, `hmg_30cal_us`, `hmg_50cal_us`.

## 8. Quick-start instruction for the next session

> You are continuing Burning Front on branch `claude/serene-fermat-1ih1m8` (last code commit `5b867c4`).
> Read `docs/session-handover.md`, then do §4 steps 1–2: read the listed docs, run `npm test` (expect 475 pass) and
> `npm run check`. Confirm the state in two lines, in English.
> Then ask the user the four open decisions in §3 (High) in one message, and meanwhile start the 8-direction render check of the
> team weapons (§3 item 5) with the script in §7.
> Follow `CLAUDE.md` and §5. Use ponytail mode: smallest change, and end each reply with one or two lines on what was skipped and the risks.
