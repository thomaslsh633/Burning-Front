# Burning Front — Art Direction Bible

Status: **[Decided 2026-11-28]**, extends SPEC §8–9 and `docs/game-design.md` §14. Every asset, overlay and UI screen
follows this document; a rule here that changes the game's behaviour has its line in SPEC as well.
Half of it is philosophy (§0–§4), half enforceable specs (§5–§9). Numbers in this document are the defaults; values a
designer tunes later go in `data/art/` (created with the first art, D7) and this document is updated in the same change.

---

## 0. North Star: stylized authenticity over realistic camouflage

> Real camouflage exists to hide soldiers and tanks. Our art exists to **reveal** them.

- When historical accuracy and instant identification conflict, **readability wins, without exception** — won by light,
  value, colour and markings, never by changing a model's shape or size.
- Environments and equipment carry the period: materials, vehicles, uniforms, buildings of 1940–45, every soldier drawn
  and every vehicle at its real dimensions (§4.2). Interactive things (units, cover, objectives) are separated by value,
  colour temperature, rim light and team plates from the ground they stand on.
- The test for every screen: **on a 6-inch phone in landscape, a player reads the whole battlefield in 2 seconds** —
  where my units are, where the enemy is, where cover is, what can act.

## 1. Locked project variables

| Variable | Decision | Consequence |
| --- | --- | --- |
| Camera and scale | **Hex wargame at squad scale**: quarter view, map turned 45°, seen from 35° above the ground (SPEC §9); the map turns in 60° steps, zoom ×0.5–3. One unit (squad, gun, vehicle) per hex; a hex is 7 m across (`data/balance/scale.json`). Maps 32×24 (target), up to 48×48. | **True scale** (§4.2): every squad member is drawn, vehicles are built to their real dimensions. At the default phone zoom a soldier is about 12 dp tall, so identification at a glance comes from the team plate, the banner's class symbol and value separation (§2, §3.3); the models carry authenticity and reward zooming in. |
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

Each theatre has one light setup (key colour, shadow tint) and a ground family. Hex values are starting swatches. The values in use are in `data/art/terrain.json` (2026-12-18): North Africa sand and track, Italy grass and road
were moved into the T1 band (sand #B39A72, track #AD9B77, grass #888B60, road #A69B84, 2026-12-21 the gravel hue #A59D8B; checked by `tests/data/terrain-art.test.js`).

| Theatre | Mood | Key light | Shadow tint | Ground (T1) | Cover / props (T2) |
| --- | --- | --- | --- | --- | --- |
| **North Africa** | sun-bleached ochre, hard noon | #FFE6B8 | #5B5F7A slate-violet | sand #B59A6E, hardpan #A08560, track #C2AE86, scrub #7D7A55 | rock #7E6E58, stone wall #8F8370, sandbag #A89470, wreck #4E4A44 |
| **Italy** | dry stone and terracotta | #FFE9C6 | #56607A | grass #8A8D5E, earth #9B7E5E, road #B3A68D | stone #A49E93, roof terracotta #A8664A, olive #5E6B45 |
| **Normandy / NW Europe** | green fields, slate-blue rain | #E8ECEF | #4E5A72 | field #6F7F52, meadow #7C8A5A, mud #6E5F4C, road #8E8A7C | hedgerow #4F5E3C, orchard #55663F, brick #7E5B4A |
| **Ardennes winter** | high-key snow, cold overcast | #F2F5F8 | #6C7896 | snow #D9DDE2, trodden snow #C3C7CC, road slush #A9AAA6 | pine #3E4A3F, log wall #5E5048, snow sandbag #B8B4AA |

Snow is the one theatre where T1 sits above L* 65: there units rely on **dark values** (L* 20–45) and saturated team
plates, and T2 goes darker than the ground. In `data/art/terrain.json` the `winter` theatre (2026-12-19) sets its band to
L* 50–88 (`t1_lightness`): snow 85–88, slush roads and frozen ground 63–83, open water down to 50.

### 2.4 Sides and factions

Side colour and faction identity are two different jobs:

- **Side colour** (who owns it) is carried by the team plate under every unit, banners, capture rings and structure marks:
  - blue side (the player against the AI; first player in hot-seat): **steel blue #3F86D1**, cool family;
  - red side: **rust #C8553D**, warm family;
  - neutral (uncaptured points, civilians, map gimmicks): **bone #E6D8A8**, outside both families.
  Blue / orange-red is the colour-blind-safe axis; it stays distinct under deuteranopia and protanopia.
  Update 2026-11-28 (user): each faction picks its own colour (`src/presentation/render/colours.js`, changeable at any
  time; defaults US #3F86D1, Germany #C8553D, Afrikakorps #D9A23A, British #7FA04E; one British faction since 2026-12-03). When both sides would show the same
  colour they fall back to the blue / rust pair above. Not every faction pair is colour-blind safe (sand against olive).
  No neon glow, no full-sprite tint: the side colour lives on plates, rings and markings only. Squad-type marks are military tones, never neon or rainbow (character-design §7.4, user 2026-12-05).
- **Faction identity** (US, Wehrmacht, Afrikakorps, British) is carried by uniform and vehicle colour, helmet and hull
  silhouette and the faction mark (US star, Balkenkreuz, roundel) on the banner:
  | Faction | Uniform / vehicle base | Accent |
  | --- | --- | --- |
  | US Forces | olive drab #5D5B3A | sage #8A9070, brass #B08D45 |
  | Wehrmacht | feldgrau #5E6355, panzer grey #4F5459 | tan-ochre camo #A88A52 |
  | Afrikakorps | DAK tan #B49A64, vehicle sand #C2A671 | rust-brown #7A4E32 |
  | British Forces | khaki #8C7853 (Italy), khaki drill #BFA676 (desert) | Caunter blue-grey #6F7B85 |
- Per-garment infantry colours (helmet, top, bottom, legwear, boots per outfit) are in `docs/character-design.md` §7;
  the table above stays the faction family and the vehicle base.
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

- On the map a unit shows only: team plate (base), a CoH3-style banner (class icon, one continuous HP line, corner badges,
  status circles, stars; layout in SPEC §8 "Map UI", code `src/presentation/render/banner.js`), the selection ring. Numbers are not on the map by default (SPEC §8: HP preview as a black fading section, no numbers).
- Banners keep one size and every mark at every zoom (2026-11-28, user; replaces the zoom declutter). Banners never overlap: a banner that would overlap shifts up one row; the selected unit's banner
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

### 4.2 True scale: every soldier, real vehicles (2026-11-28)

- **One scale for everything:** 1 hex = 7 m across the flats. Soldiers, guns, vehicles and buildings are all drawn at that
  scale; nothing is enlarged or shrunk for readability (readability comes from §2, §3 and §4.1 instead).
- **Every squad member is drawn.** A squad shows one figure per living member (a 6-man rifle squad shows 6 soldiers, a
  4-man MG team its crew and the gun); a member who dies disappears (and becomes a casualty figure for the death
  animation, §5.5). Each figure uses its member's entity (`members[].ebps`): weapon, helmet, uniform of that model.
- **Formation inside the hex:** figures stand in a formation by class (rifle squads: loose wedge; MG / mortar teams
  around the weapon; AT gun crews behind the shield), spaced 1–1.5 m, turned to the unit's facing, kept inside the hex.
  Positions are fixed per member slot (seeded by unit id), so figures do not jitter between frames.
- **Vehicles and guns are realistic models scaled to their blueprints:** length (hull and with gun), width and height
  from published technical data, recorded per model with its source (`data/art/models/<model id>.json`, with the first
  models in D7). Examples at 7 m per hex: Willys jeep 3.3 m ≈ 0.47 hex; Sherman 5.8 m ≈ 0.84 hex; Tiger I 6.3 m hull,
  8.5 m with gun ≈ 1.2 hex. A vehicle longer than a hex overhangs into neighbours; depth sorting (§5.4) keeps it right.
- Geometry follows the blueprint; small surface detail (rivets, tools, stowage) is modelled only where it is still visible
  at zoom ×3. No flags or antennas (SPEC §9).

### 4.3 Class identification

Rifle squad, MG team, mortar, AT gun, howitzer, light vehicle / half-track, light tank, medium tank, heavy tank, tank
destroyer, truck, emplacement, building. At the default phone zoom the **model** must show its class (gun barrel, tripod,
tube, shield, turret height, member count); at any smaller scale the **banner's class symbol** (§6.2) carries it.
Checked by the gate (§9).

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

### 5.4 Terrain (summary; full rules in §11)

- No per-hex terrain tiles: the ground is painted as continuous world-space layers into the cached terrain canvas (D3-2).
- No grid lines baked into the terrain; the grid is a separate, toggleable overlay.
- Depth: everything (terrain faces, props, units, overhanging vehicles) drawn back to front by projected depth; props sit in
  the terrain cache, so units are drawn over them (§10, T4).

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

Charcoal UI (2026-12-28; it was gunmetal and navy): page #1E1F21, plate #343638, deep plate #26282A, shade #505254
(`--backdrop`, `--plate`, `--plate-deep`, `--plate-shade` in `hud.css`); angular plates (border radius ≤ 2 px); frame
order cream edge > matte grey shade > charcoal plate; the unit card, tray buttons, menus and combat previews share one
plate. Text sits on dark plates only. Side colours (blue, red) and tray group colours stay as they were.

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
| 2 | **Class read** | the class line-up (§4.3) at the default phone zoom (models), and at 25 % (banners), filled black | every class named correctly by someone who did not make it |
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
- Units are discs today: squads become one figure per member and vehicles true-scale models with the first art (D7).
  D7-1 (2026-12-03): the bake rig and the first models (M4A1 Sherman, Panzer IV H) are in; models live in one file,
  `data/art/models.json` (sizes, source, squads; paints per faction), not one file per model.
- Terrain (2026-12-18, docs/terrain-asset-plan.md T1): the ground is painted in world space (`presentation/terrain`),
  perturbed and blended borders, macro tint, slopes with hillshade (S4), the grid a 10 % overlay only while an order is chosen (S5). Still to come:
  material variants inside a ground, perturbed cliff lips, light per turn, props (T4–T6). Roads, streets and trenches (T2) follow
  §11.2 (edge midpoints, widths, one curve per hex); shallow water is a ground region with a perturbed bank, not a 30 % stream.
  Decals (T3): soft patches of a neighbouring ground (the theatre's `decals` in `data/art/terrain.json`), craters with a
  light rim, faint tyre tracks; none has a light side, so they read the same at every turn. Scorch comes with T7.
  Ground painter (2026-12-18): the per-pixel painter is now v214's (`v99Paint`), ported to world space: borders warped up
  to half a hex and softened by jittered samples, a surface per look (meadow dry patches, furrows, sand ripples, mud ruts,
  vine rows, forest floor, water), bank relief toward a world-fixed light, grain. The image gets up to 32 px per radius.
  Props (2026-12-19, T4): objects stand as code meshes (`presentation/models` props.js) baked per 15° step, placed by the
  hex key (1–6 per hex, turned by multiples of 60°) and drawn in the cached terrain pass back to front with the raised
  hexes. Units are drawn over props, not depth-sorted with them (§5.4): a tree never hides a unit. Dunes are not props
  (S8): a dune hex is painted as rippled sand and risen into a soft ridge on the ground surface, shaded by the relief like
  any slope; a winter drift the same in snow. Trees and bushes are
  natural growth (2026-12-19): tapered limbs, clustered leaf clumps shaded dark to light, no inner edge lines on foliage.
  Winter (2026-12-19): snow and ice ground surfaces, snowy spruce and bare beech; a look's `snow` whitens a prop's
  upward faces.
  Lines (2026-12-19, T5): walls, hedges, fences, sandbags and wire are code meshes (`presentation/models` lines.js) along
  the map's polylines and hex edges, cut into edge-long pieces baked at their own angle, drawn in the terrain pass with
  the props; broken below half HP (a gap, the fallen pieces beside it); a destroyed wall leaves a low rubble ridge.
  Props and lines bake at 1.4–2× the zoom's scale (8, 12 or 16 px per metre), not always at the largest.
  Structures (2026-12-19, T6): each building is one code mesh (`presentation/models` structures.js) built to fit its
  footprint, laid along a hex axis, drawn from its front hex in the terrain pass; it stays inside its hexes (a palm crown
  may overhang; a bridge's abutments reach the banks). Damaged at half HP (a roof hole, breach, charred beams, scorch);
  a ruin is low (under 3.3 m) stumps and rubble that read as passable. The owner's colour is a plot tint under the
  mesh, never a fill over it.
  Faction buildings (2026-12-19, T6 batch 2): v214's Wehrmacht and US bases keep their v214 shapes and are scaled down
  as a whole to fit their footprint (a one-hex building to about 0.5–0.66, a three-hex HQ to about 0.73): the one
  exception to §4.2's true scale, because v214 drew them for bigger hexes. Capture points carry a mast on their hex
  (a lattice tower for a VP, a pole in a cairn for a resource) so a point reads without its ring.
  Effects (2026-12-19, T7): a landed shot throws up what its ground is made of (theatre `effects`: dust and earth, snow
  over a dark core, mud, a white column on water): explosive rounds a fountain and a rolling cloud with dark smoke sized by
  the weapon's area, cannon rounds a smaller fountain, small arms short spurts; explosions and flames leave scorch that
  stays (the last 40 shots); vehicles raise dust or snow spray as they drive. Clouds are shaded (dark underside, lit top)
  so they read on ground of their own colour. Within §5.5: ≤ 60 particles a burst, ≤ 200 on screen, ≤ 1.3 s.

## 11. Seamless hex terrain (2026-11-28)

Two problems: geometry (hexes meet with no gaps or broken lines) and camouflage (the honeycomb must not show; the map
reads as geography). Sources: Red Blob Games (grid math), E. Heath Robinson / TerraTiles (modular midpoint rules), Catlike
Coding Hex Map (blend regions, perturbation, terraces), Mikkelsen 2022 (anti-repetition), Adam C. Younis (iso workflow).

### 11.1 Grid spec and seams

- **Pointy-top hexes, odd-row offset** (logic and maps): hex centre in world units `x = √3·s·(c + (r & 1)/2)`, `y = 1.5·s·r`,
  s = hex radius; a hex is 7 m across the flats. The view projects world → screen with **one affine transform** (map yaw
  45° + 60° steps, vertical × sin 35°, SPEC §9).
- **No per-hex sprites, so no integer snapping**: because the view rotates and squashes, square tile sprites could not
  meet on pixel boundaries at all yaws. Instead the ground is painted in world space through the same transform into the
  cached terrain layer; textures run continuously across hex borders and the grid has no pixels of its own.
- **No anti-aliasing seams**: two adjacent filled polygons leave a hairline where their anti-aliased edges meet. Ground is
  painted per ground type as **one merged region** (all hexes of that ground), not hex by hex; where per-hex fills are
  unavoidable they bleed 1 px past the edge.
- **No outlines baked into terrain.** The tactical grid is a separate overlay: off or faint (≤ 15 % opacity) during
  planning, stronger while placing (deploy, build); interaction tiles (§3.1) draw on top.
- **Draw order**: back to front by projected depth of the hex centre; a raised hex's cliff faces before the tops in front of
  it; props and units after the ground of their row. Checked at every yaw (6) and at zoom ×0.5, ×1, ×3.

### 11.2 Linear features through hexes (roads, tracks, streams, trenches)

Roads and water are per-hex grounds and trenches are per-hex objects (`data/rules/terrain.json`); the renderer derives
their drawing from each hex and its neighbours:

1. **Edge-midpoint rule**: a feature enters and leaves a hex at the exact midpoint of each edge it shares with a
   neighbour of the same feature. Inside the hex it may meander (seeded by the hex key: same map, same drawing).
2. **Fixed widths**, the full width edge to edge in hex radii (one radius 4.04 m; 2026-12-21, scale-terrain-plan S6, at
   v214's Faymonville road width): desert track 0.8 (≈ 3.2 m), road 1.1 (≈ 4.5 m), cobbled street 1.2 (≈ 4.8 m),
   trench 0.34 at the top (≈ 1.4 m; S7: a cut with spoil on both lips, the wall facing the view's light lit, a fire bay
   stepping aside and back in each hex, drawn through the view rather than into the ground image so dug trenches show at
   once; batch 2: two courses of sandbags on each bay's outer lip, in the theatre's sandbag colour, and a set-up gun in a
   round scrape ringed with the same bags, no wider than its hex, open behind and in front of a long barrel; batch 3:
   gun emplacements the same, their guns manned by their own crew, fighting positions as the ringed scrape alone; batch 4:
   a gun too big for its hex gets a horseshoe open where its trails, legs or men pass, the 88 set up on its cross without
   its bogies, no pit for a team weapon in a trench; each set-up gun in the middle of its pit, the 88's men inside the
   ring; structure batches 1–2: base defences as MG nests, v214's Obice da 210/22 in its pit; batch 3: the German bunkers
   as Tobruks from TM-E 30-451, a concrete roof flush with the ground round the neck or the octagonal pit, the men in it
   cut at the floor the view can see, and a PaK 40 behind a concrete parapet; batch 4: the QF 25-pounder on its round
   firing platform and the BL 5.5-inch, from published data, in gun pits; batch 5: the Pantherturm, the Panther's own
   turret on a concrete roof, and the Tourelle de 75 mm R mle 1905 in its collar, their turrets turning; batch 6: the
   Hardpoint's Flakvierling in its sangar, the tunnel entrances and the dead drop under its net), stream (shallow water) 30 % of the edge; deep water fills its hexes with a perturbed
   bank. Drawn in v214's layers by the look's `style`: a gravel road has a dirt shoulder, a dark edge, the gravel with a
   generated grain, two wheel ruts and a pale crown; a desert track a soft edge, a thin surface the sand shows through,
   two dark ruts and a lighter hump; a street a kerb and setts with grain.
3. **Topologies**: straight (180°), gentle curve (120°), sharp curve (60°) come out of one curve through the midpoints;
   three or more connections meet at a junction near the centre; a dead end runs to the centre and fades. Bridges and
   fords (road over water) are authored models.
4. **Rotational neutrality**: the map turns in 60° steps, so terrain carries no directional cue: no flow arrows,
   symmetric ripples and ruts, no baked light. Light and shadow (§5.3) are applied in screen space when the terrain cache
   is built for the current yaw.
5. Edge obstacles (walls, hedges, fences, sandbags, wire) are free polylines already (map-design §2 B): drawn as splines
   in world space, never tied to hex borders.
6. Road and stream edges use a smoothstep falloff (opaque core 0.7–1.0, fade 0.4–0.7, nothing below 0.4), not a soft
   linear fade.

### 11.3 Hiding the honeycomb

- **Plain borders**: ground textures are the low-frequency, low-contrast version of their material (§2.1 T1).
- **No focal detail in the ground**: rocks, craters, shrubs, flowers, rubble and trees are props placed on top (from the
  hex's object, positions seeded by the hex key, 1–5 instances jittered inside the hex), never part of a ground texture.
  Forests are clusters of tree props whose canopies overlap the neighbouring hexes slightly.
- **Anti-repetition**: tileable CC0 textures have a period of at least 6 hexes, and a macro noise tint (±5 L*, about
  10-hex scale) runs over the whole ground, so the same texture never visibly restarts.
- **Biome borders**: where two grounds meet, the border is perturbed with 2D noise (at most 0.2 hex radius from the true
  edge, never past the hex centre, so each hex still reads as its rules' ground) and blended over a narrow band
  (≤ 15 % of the hex radius) with a smoothstep. Authored hard edges only where the design needs them (cliffs, paved
  roads, seawalls).
- **Buffer biomes**: incompatible grounds are not neighbours: deep water → shallow water → plains / field → desert or snow.
  A map check (later, with the map tools) warns about direct contacts.

### 11.4 Elevation

- **Terraces** (decided): each elevation level is a flat terrace raised by its height; between levels a cliff face in the
  theatre's earth / rock material, 30–45 L* darker than the top, with a noise-perturbed upper lip. This is what the
  renderer draws today (lifted hexes with faces), now with perturbed lips and real material.
- Authored contour slopes (a ramp between levels) only where a map marks them; not before the map tools need them.
- **Logic and art stay apart**: walkability, elevation, cover and sight are per hex in `data/maps` and `logic/terrain`;
  taps resolve to the nearest hex centre through the inverse projection, never to the drawn art.

### 11.5 Production checklist

1. **Grid spec**: pointy-top, odd-r, 7 m (above), world-space painting through the view transform.
2. **Planning matrix per theatre**: 3–5 ground textures (base, worn, wet / dry variant), road / track / stream widths,
   prop sets (rocks, craters, shrubs, 3 tree species, rubble, wrecks), cliff material, one bridge and one ford model.
3. **Seam test**: the `test32` map in the greybox, screenshots at every yaw and at zoom ×0.5 / ×1 / ×3; the art check tool
   (§9) samples pixels along hex borders and fails on any seam line or gap.
4. **Final art**: interiors free, midpoints, widths, rotational neutrality and bleed locked.
5. **Dressing layer**: props, craters, buildings and tactical overlays as separate layers over the seamless ground.
