# Burning Front — Art Direction Bible

Status: **[Decided 2026-11-28]**, extends SPEC §8–9 and `docs/game-design.md` §14. Every asset, overlay and UI screen
follows this document; a rule here that changes the game's behaviour has its line in SPEC as well.
Half of it is philosophy (§0–§4), half enforceable specs (§5–§9). Numbers in this document are the defaults; values a
designer tunes later go in `data/art/` (created with the first art, D7) and this document is updated in the same change.

---

## 0. North Star: stylized authenticity over realistic camouflage

> Real camouflage exists to hide soldiers and tanks. Our art exists to **reveal** them.

- When historical accuracy and instant identification conflict, **readability wins, without exception**.
- Environments and equipment carry the period: materials, vehicles, uniforms, buildings of 1940–45. Interactive things
  (units, cover, objectives) are simplified, slightly exaggerated in proportion and separated by value and colour
  temperature from the ground they stand on.
- The test for every screen: **on a 6-inch phone in landscape, a player reads the whole battlefield in 2 seconds** —
  where my units are, where the enemy is, where cover is, what can act.

## 1. Locked project variables

| Variable | Decision | Consequence |
| --- | --- | --- |
| Camera and scale | **Hex wargame at squad scale**: quarter view, map turned 45°, seen from 35° above the ground (SPEC §9); the map turns in 60° steps, zoom ×0.5–3. One unit (squad, gun, vehicle) per hex. Maps 32×24 (target), up to 48×48. | Units are read as tokens first, models second: strong silhouette and base, little surface detail. Size range of units is compressed (§4.2). |
| Pipeline | **2.5D**: vehicles, guns and buildings are 3D meshes written in code (legacy TankBaker way), baked at run time into sprites with one light rig; infantry from the legacy soldier rig, baked to frames; terrain procedural + CC0 textures; drawn with Canvas 2D (D3-2; PixiJS only if a phone misses 60 fps). | No run-time shaders: "master shader" means **one bake rig** (§5.1). Rim light, internal gradient and contact shadows are baked, not computed per frame. |
| Mood / era reference (one) | **Company of Heroes 3** — materials, uniforms, vehicle proportions, the Mediterranean light. Reference only: no CoH3 or Burning Bridges assets, ever (dev-plan §6). | Artists may not pull in a second mood reference (no Band of Brothers grading, no Valkyria watercolour). |
| Readability reference (one) | **Into the Breach** — tile-anchored telegraphs, one clear shape per state, a calm board during planning. | Every state and intent is a shape on a tile or a unit base, never a floating label. |

Mixing in any further primary reference needs a change to this table first.

## 2. Value, colour and figure-ground

### 2.1 Three-tier contrast budget

Lightness below is CIE L* (0 black – 100 white), measured on the final sprite or tile in the theatre's light.

| Tier | Contents | Value range | Saturation | Edges / texture |
| --- | --- | --- | --- | --- |
| **T1 Ground** | ground, roads, fields, sand, snow, water | L* 30–65 (snow theatre: 65–88, §2.3) | low (chroma ≤ 25) | low-frequency only: no texture detail with local contrast above ±6 L* inside a hex |
| **T2 Cover and props** | hedgerows, walls, sandbags, wire, wrecks, buildings, trees | ground ±10–20 L* (darker in light theatres, lighter in snow) | low–medium (chroma ≤ 35) | crisp geometric outer edges; a cover line must read as a line without any overlay |
| **T3 Units, objectives, VFX** | units, team plates, capture points, muzzle flash, tracers, the selection | the full range: the only owners of L* > 85 highlights and L* < 15 contact shadow | highest (team colours, objectives) | the sharpest silhouette on screen |

Rules:
- A T1 tile never contains anything that looks like a T3 element (no bright specks, no dark blobs the size of a soldier).
- A unit's average value differs from the ground under it by **≥ 20 L***, or its rim and contact shadow carry the
  separation (§4.1). Checked by the validation gate (§9).
- Smoke and weather sit on top of T1/T2 but never over T3: units inside smoke are dimmed by the rules (they are hidden),
  not by a grey wash over the sprite.

### 2.2 Colour temperature, not black

- Light is warm, shadow is cool. Shadows are a **tinted** colour (the theatre's shadow tint, §2.3) at ≤ 45 % opacity;
  pure black (#000) is never used for shadows, fog or panel backgrounds on the map.
- Terrain hue and unit hue are separated by temperature: warm ground → units lean cooler and darker; cool or green ground
  → units keep their warm metal and leather accents; snow → units go dark and saturated.

### 2.3 Theatre palettes

Each theatre has one light setup (key colour, shadow tint) and a ground family. Hex values are starting swatches.

| Theatre | Mood | Key light | Shadow tint | Ground (T1) | Cover / props (T2) |
| --- | --- | --- | --- | --- | --- |
| **North Africa** | sun-bleached ochre, hard noon | #FFE6B8 | #5B5F7A slate-violet | sand #B59A6E, hardpan #A08560, track #C2AE86, scrub #7D7A55 | rock #7E6E58, stone wall #8F8370, sandbag #A89470, wreck #4E4A44 |
| **Italy** | dry stone and terracotta | #FFE9C6 | #56607A | grass #8A8D5E, earth #9B7E5E, road #B3A68D | stone #A49E93, roof terracotta #A8664A, olive #5E6B45 |
| **Normandy / NW Europe** | green fields, slate-blue rain | #E8ECEF | #4E5A72 | field #6F7F52, meadow #7C8A5A, mud #6E5F4C, road #8E8A7C | hedgerow #4F5E3C, orchard #55663F, brick #7E5B4A |
| **Ardennes winter** | high-key snow, cold overcast | #F2F5F8 | #6C7896 | snow #D9DDE2, trodden snow #C3C7CC, road slush #A9AAA6 | pine #3E4A3F, log wall #5E5048, snow sandbag #B8B4AA |

Snow is the one theatre where T1 sits above L* 65: there units rely on **dark values** (L* 20–45) and saturated team
plates, and T2 goes darker than the ground.

### 2.4 Sides and factions

Side colour and faction identity are two different jobs:

- **Side colour** (who owns it) is carried by the team plate under every unit, banners, capture rings and structure marks:
  - blue side (the player against the AI; first player in hot-seat): **steel blue #3F86D1**, cool family;
  - red side: **rust #C8553D**, warm family;
  - neutral (uncaptured points, civilians, map gimmicks): **bone #E6D8A8**, outside both families.
  Blue / orange-red is the colour-blind-safe axis; it stays distinct under deuteranopia and protanopia.
  No neon glow, no full-sprite tint: the side colour lives on plates, rings and markings only.
- **Faction identity** (US, Wehrmacht, Afrikakorps, British) is carried by uniform and vehicle colour, helmet and hull
  silhouette and the faction mark (US star, Balkenkreuz, roundel) on the banner:
  | Faction | Uniform / vehicle base | Accent |
  | --- | --- | --- |
  | US Forces | olive drab #5D5B3A | sage #8A9070, brass #B08D45 |
  | Wehrmacht | feldgrau #5E6355, panzer grey #4F5459 | tan-ochre camo #A88A52 |
  | Afrikakorps | DAK tan #B49A64, vehicle sand #C2A671 | rust-brown #7A4E32 |
  | British Forces | khaki #8C7853 (Italy), khaki drill #BFA676 (desert) | Caunter blue-grey #6F7B85 |
- Desert factions wear the ground's colour (DAK tan, khaki drill on sand). They must still pass §2.1: their sprites get a
  darker ambient occlusion band (−15 L*) on the lower body and the full rim (§4.1); the team plate does the rest.
- No flags or antennas on vehicles (SPEC §9, v181, v183): faction marks appear on banners and cards, small on hulls.

## 3. Turn-based feedback and pacing

### 3.1 Redundant encoding: colour + shape + anchor

No state is shown by colour alone. Every state has a **colour**, a **distinct shape** and a **fixed anchor**.

| State / intent | Colour | Shape | Anchor |
| --- | --- | --- | --- |
| Move range | green #7FD07F | thin solid inset outline | tile |
| Move path / destination | darker green | path line + filled destination ring, blinking (SPEC §8) | tile |
| Attack targets, skill range | red #FF6A4A | outline + **corner chevrons** on each target tile | tile |
| Skill area (shells, smoke) | orange #FF8C3C | **diagonal hatch** fill, 40 % | tile |
| Deploy, board, exit, resupply | blue #4AA8FF | **dashed** outline | tile; B / S badge on the unit (SPEC §8) |
| Buff / heal | yellow #F2C94C | outline + plus marks | tile |
| Threat (enemy overwatch arc, danger) | red | **chevron hatch** along the arc, never a solid red wash | tile edges |
| Cover: light / heavy / garrison / negative | white plate, grey for negative | half shield / full shield / house / broken shield, plus **tick marks on the covered hex edges** | unit base + tile edges |
| Flanked (rear armour exposed) | red | open-back shield | unit base, facing the attacker |
| Suppressed / pinned / retreating | amber / red / white | one chevron / two chevrons / arrow back | unit plate |
| Low ammo / out of ammo | amber / red | half / empty magazine | unit plate |
| Reloading | grey | circular arrow | unit plate |
| Overwatch | amber | eye with arc | unit plate + arc chevrons on the map |
| Packed / setting up / emplaced | yellow badge / yellow tripod / none (SPEC §8, v206) | — | unit plate |
| Garrisoned / carrying passengers | team colour | house / "+N" | unit plate |
| Veterancy rank | gold | 1–3 chevrons | banner |
| Hidden / revealed | — | dashed silhouette (own hidden units) / eye | unit |
| Line of sight on preview | white | solid line clear, dotted line obscured, cross blocked | from shooter to target |

Overlay strokes: 2 px at zoom 1, scaled with zoom, never below 1.5 device-independent px.

### 3.2 Calm planning, dense execution

- **Planning** (the player's input): idle animation subtle (§5.5), no ambient particles over the grid except the smoke
  that rules require, overlays translucent and only for the current step (SPEC §8 interaction phases).
- **Execution** (the animation player plays events): all the impact goes here — muzzle flash, tracers, hit-stop, shake,
  debris, the HP bar falling. Every command must feel weighty within its time budget (§5.5).

### 3.3 Diegetic information

- On the map a unit shows only: team plate (base), a compact banner (class symbol, HP bar, up to 3 status marks), the
  selection ring. Numbers are not on the map by default (SPEC §8: HP preview as a black fading section, no numbers).
- Banners declutter with zoom: below ×0.8 only plate + HP bar; ×0.8–1.5 add class symbol and status marks; above ×1.5
  add rank chevrons. Banners never overlap: a banner that would overlap shifts up one row; the selected unit's banner
  is always on top.
- No instructional text on the map (SPEC §8).

## 4. Units: silhouette, proportion, light

### 4.1 Gradient and rim instead of outlines

- No thick black cartoon outlines. Each unit sprite has:
  - an **internal value gradient**: head, helmet, turret and upper hull +10–15 L* brighter than boots, tracks and lower
    hull;
  - a **rim highlight** along the upper silhouette: 1 px (2 px at DPR 2), L* ≥ 85, warm, baked;
  - a **contact shadow**: an ellipse under the unit in the theatre shadow tint at 35–45 % opacity, darkest at the centre.
- A 1 px dark edge (L* ≤ 20, 60 % opacity) is allowed on the lower silhouette only, to cut a desert unit from sand.

### 4.2 Proportion and size range

- Size range compressed for a one-unit-per-hex board: the largest vehicle (Tiger, Churchill) is at most **1.6×** the length
  of the smallest vehicle (jeep, Kettenkrad); a vehicle's long axis is 0.8–1.1 hex; an infantry squad fits 0.8 hex.
- Infantry figures are drawn at heroic scale (1.3× against vehicles) and squads show **3 figures** whatever the squad size;
  losses show on the HP bar, not by removing figures below 3 (one figure per living member only for teams of 1–2).
- Exaggerate what tells classes apart: gun barrel length (+20 %), turret size (+15 %), MG on tripod, mortar tube, AT gun
  shield. Remove what does not: rivets, tools, stowage, antennas.

### 4.3 Class silhouettes must differ at 25 % scale

Rifle squad, MG team, mortar, AT gun, howitzer, light vehicle / half-track, light tank, medium tank, heavy tank, tank
destroyer, truck, emplacement, building: each class has one distinctive shape (barrel, tripod, tube, shield, turret
height). Checked by the gate (§9).

## 5. Technical budgets

### 5.1 One bake rig (our "master shader")

- **Bake Rig A** for every mesh: key light from screen upper-left, **50° elevation**, fixed in screen space (it does not
  turn with the map, so light is consistent at every map yaw); fill = sky light from above at 30 % in the theatre shadow
  tint; baked rim (§4.1); contact shadow drawn separately so it can sit under the plate.
- Per-theatre changes are parameters only: key colour and shadow tint (§2.3). No per-asset lighting, filters or post
  effects.
- Material ranges: matte everywhere (no specular hotspots on uniforms); metal gets one controlled highlight band; no
  value outside the tier budgets (§2.1).

### 5.2 Directions and resolution

- **Vehicles and guns: 24 directions** (15° steps). Map yaw is 45° + 60° steps and facings are 60° steps, so every screen
  angle a unit can show is a multiple of 15°: 24 frames cover them exactly (replaces the 32 of dev-plan §6).
- Infantry: 8 directions, nearest frame.
- Pixel density (texel-density rule): units baked at **2×** the display scale, props and buildings at **1.5×**, terrain at
  **1×**. The eye goes to the sharpest thing: the units.
- Atlas budget: one atlas per faction ≤ 2048×2048, terrain atlas ≤ 2048×2048 per theatre; total image memory on a phone
  ≤ 48 MB. Sprites are baked once per session and cached (`presentation/models`).

### 5.3 Shadows and sun

- One sun for every theatre: 50° elevation (inside the 45–60° band), screen upper-left; shadows fall to the lower right,
  at most 0.25 hex long, never onto the next hex's unit.
- Shadow opacity ≤ 45 %, tinted; building shadows may cross hexes but stay ≤ 30 % so units under them still pass §2.1.

### 5.4 Terrain

- Terrain tiles: low-frequency noise only (Poly Haven / Kenney CC0 + procedural), one hue family per theatre.
- The terrain layer is cached and drawn once (D3-2); anything that animates (water, smoke) is a separate overlay pass.
- Elevation is shown by lifted hexes and their front faces (30–45 L* darker than the top), never by texture alone.

### 5.5 Animation and VFX

| Item | Budget |
| --- | --- |
| Idle | one subtle loop per unit, ≥ 4 s, amplitude ≤ 1 px; no idle for vehicles except exhaust puff every 6 s |
| Move | 0.25 s per hex at 1× (0.12 s at 2×), ease in / out on the whole path |
| Attack | anticipation 80–120 ms → muzzle flash 1–2 frames (≤ 80 ms) → tracer / shell flight ≤ 300 ms → impact |
| Hit-stop | 60 ms small arms volley, 90 ms tank gun / artillery hit |
| Screen shake | heavy hits and explosions only, ≤ 4 px, ≤ 200 ms; off under "reduce motion" |
| Death / wreck | ≤ 600 ms, ends on the wreck object the rules place |
| Speed | every timing scales with the 1× / 2× toggle; "reduce motion" removes shake and flashes over 3 per second |
| Particles | ≤ 60 live particles per effect, ≤ 200 on screen; smoke tiles are gameplay (SPEC §10) and use the hatch-free soft fill |

## 6. UI, icons and type

### 6.1 Frame style (SPEC §8–9, kept)

Gunmetal and navy UI; angular plates (border radius ≤ 2 px); frame order cream edge > matte grey shade > blue-grey
plate; the unit card, tray buttons and combat previews share one plate. Text sits on dark plates only.

### 6.2 Icons: historical essence, modern silhouette

- Vector (SVG), **2 value steps**, at most **3–4 sub-shapes**, readable at 24 dp.
- Sources of shape: NATO / APP-6 tactical map symbols for unit classes (infantry cross, armour oval, artillery dot, recon
  slash, engineer bridge, AT inverted V, HQ flag staff), ammunition-crate stencils for resources, field-manual diagrams
  for actions. No embroidered patches, no detailed insignia inside icons.
- One icon = one meaning across map, card and tray.

### 6.3 Typography

| Use | Font (licence) | Rule |
| --- | --- | --- |
| Body, labels, all tactical numbers (HP, damage, hit %, range, cost) | **Noto Sans KR** (OFL), tabular figures | ≥ 14 sp body, ≥ 16 sp bold for numbers on plates, never below 12 sp |
| Condensed numbers in tight spaces (resource bar) | **Barlow Condensed** (OFL) | semibold, ≥ 14 sp |
| Titles, chapter names, stamps | **Saira Stencil One** (OFL, Latin); Korean titles in Noto Sans KR Black with the stamp treatment | headers only, ≥ 24 sp |

- Contrast: text ≥ 4.5 : 1 against its plate, tactical numbers ≥ 7 : 1. A heavy shadow or dark plate under every text on
  the map; thin light text on parchment or camouflage is forbidden.
- All text comes from `data/i18n` (Korean and English); layouts allow +30 % string length.

### 6.4 Touch, layout, thumbs

- Landscape phone first. **Battlefield ≥ 72 % of the screen** during planning.
- Layout: top bar ≤ 40 dp (turn, side, resources, VP tickets); **bottom-left**: unit card (collapsed 64 dp, tap to
  expand); **bottom-right**: action tray and End Turn (icon only, SPEC §8) in the thumb arc; nothing interactive in the
  top corners except the menu.
- Touch targets ≥ **48 × 48 dp**, including map hexes: at the default phone zoom a hex's short width is ≥ 48 dp
  (hex radius ≥ 28 dp); taps resolve to the nearest hex centre. (The greybox default, radius 22 px, is below this: the
  D3-3 HUD sets the phone default zoom.)
- Safe areas: CSS `env(safe-area-inset-*)` padding on every edge; nothing under notches, punch-holes or the home bar.
- Progressive disclosure: the map shows core state only (§3.3); the expanded unit card shows weapons, armour, ranges and
  the debug-level numbers.

## 7. Accessibility

- Colour-blind: every overlay and state has its shape (§3.1); side colours on the blue / orange-red axis (§2.4); a
  colour-blind palette option swaps green move tiles for teal #3FBFAF.
- Settings: text size (100 / 115 / 130 %), reduce motion, 1× / 2× speed, high-contrast overlays (stroke 3 px).
- Readable at 50 % screen brightness outdoors (gate check 4).

## 8. Production rules (anti-drift)

- **One source per decision**: colours from this document (later `data/art/palette.json`), one bake rig, the fonts above,
  the icon grammar in §6.2. A new colour, font or light setup is added here first, then used.
- Every asset has its licence in `assets/LICENSES.md` (dev-plan §6); CC-BY assets are credited in game.
- Code-built meshes keep to the silhouette rules: low polygon counts are fine; detail that does not survive 25 % scale is
  not modelled.
- Art never encodes a rule: what a unit can do comes from logic; art only shows it.

## 9. Validation gate (pre-merge checklist)

Every new or changed asset (unit sprite set, terrain set, building, icon set, overlay, UI screen) passes four checks
before it is merged; the result goes in the pull request.

| # | Check | How | Pass |
| --- | --- | --- | --- |
| 1 | **Greyscale value** | the asset over every theatre's ground swatches (§2.3), desaturated | unit mean ≥ 20 L* from ground, or rim + contact shadow clearly visible |
| 2 | **Silhouette at 25 %** | the class line-up (§4.3) at 25 % scale, filled black | every class named correctly by someone who did not make it |
| 3 | **Colour-blind** | deuteranopia and protanopia (and tritanopia) simulation of a full board screenshot | sides, overlays and states all distinguishable |
| 4 | **Outdoor brightness** | a real phone at 50 % brightness, daylight | the 2-second read (§0) still works |

Checks 1–3 will be one tool (`tools/art/check.js`, built with the first art in D7: renders the asset or board in headless
Chromium and writes a contact sheet); check 4 is by hand on a phone and signed in `docs/dev-log.md`.

## 10. What changes in the current code

- Overlays today are colour-only outlines (D3-2 renderer): the shapes of §3.1 (chevrons, hatch, dashes) come with the
  D3-3 HUD work.
- Greybox team colours (#4a8fd8 / #d85a4a) move to the side colours of §2.4 in the same change.
- dev-plan §6: vehicles bake 24 directions, not 32 (§5.2).
- Phone default zoom so a hex is ≥ 48 dp (§6.4), D3-3.
