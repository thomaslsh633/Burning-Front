# Burning Front — UI / UX Design Plan

Status: **[Proposed 2026-11-28]** — the plan for every screen and interaction from D3-3 (HUD) to the public release.
Rules already decided live in SPEC §8–9 and `docs/art-direction.md`; this plan builds on them and does not restate their
numbers. A rule here that the game must follow moves into SPEC when it is built.

---

## 1. Goals and principles

1. **Battlefield first.** During planning ≥ 72 % of the screen is map (art direction §6.4). Panels appear when needed and
   leave when done.
2. **Two-second read** (art direction §0): my units, enemies, cover, who can still act.
3. **Preview before commit.** First tap shows the outcome (path and cost, hit / penetration odds and expected loss, the
   skill's area); a second tap on the same target executes; anything else cancels (SPEC §8).
4. **One step at a time.** Only the current step's tiles show (SPEC §8 interaction phases).
5. **Show, don't tell.** No instructional text on the map (SPEC §8); meaning comes from shapes, colours and previews.
   Explanations live behind a long press.
6. **Progressive disclosure.** Map → banner (core state) → unit card (collapsed) → unit card (expanded: every number).
7. **Thumbs.** Primary actions in the bottom corners; nothing important in the top corners except the menu.
8. **Forgiving.** Undo for what can be undone (moves that revealed nothing), autosave every turn, confirm only what is
   irreversible and costly (surrender, quitting a match).

## 2. Players, devices, context

| Context | Design consequence |
| --- | --- |
| Phone, landscape, 6-inch (≈ 800 × 360 dp), outdoors, sessions of 10–40 min with interruptions | large targets, high contrast, autosave each turn, resume on launch; portrait shows a "turn your phone" screen |
| Tablet | same layout, more map |
| PC browser (secondary) | mouse: hover shows the preview the first tap would show (click once to execute); keys (§5.3) |
| 1 vs 1 against the AI (main), hot-seat 1 vs 1 on one device | hot-seat needs a turn curtain so the next player does not see the other's units |

## 3. Screen map

```text
Launch ─▶ Title ─▶ Main menu ─┬─▶ Skirmish setup ─▶ Battle ─▶ Result ─▶ After-action report ─▶ Main menu
          (resume?)           ├─▶ Campaign (D8): chapter map ─▶ Briefing ─▶ Deployment ─▶ Battle ─▶ AAR
                              ├─▶ Load game
                              ├─▶ Settings
                              └─▶ Credits / licences
Battle ─▶ Pause menu: resume · save · battle log · field manual · restart · quit to menu · settings (built 2026-12-28; load, briefing, surrender later)
```

| Screen | Content | Phase |
| --- | --- | --- |
| Title | name, "tap to start", resume last autosave if any | D3-5 |
| Main menu | Campaign (locked until D8), Skirmish, Load, Settings, Credits | D3-5 |
| Skirmish setup | map (thumbnail, size, theatre), mode (VP capture / annihilation), each side: faction, human / AI, start resources; advanced: seed, unlock-all (testing) | D3-5 |
| Battle | §4 | D3-3 / D3-4 |
| Turn curtain (hot-seat) | full-screen plate "Blue — your turn", turn number, what happened since your last turn (losses, points changed); tap to continue | D3-4 |
| Result | winner, reason (tickets, HQ destroyed, annihilation, round cap) | D3-5 |
| After-action report | per side: units produced / lost, kills by class, points held over time, MVP unit (most XP), turns | D3-5 |
| Settings | §10 | D3-5 |
| Briefing, deployment, chapter map | missions and campaign | D4, D8 |

## 4. Battle screen

### 4.1 Layout (landscape phone, dp)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ ≡  T12 · BLUE   MP 640 +95  MUN 30 +21  FUEL 25 +17   VP ▓▓▓▓▓░░░ 98:84   ⛭ │ top bar 40
│                       ┌──────────── combat preview (only while previewing) ┐ │
│                       │ hit 62% · pen 81% · expected −1.8 men · counter ⚠  │ │
│                       └────────────────────────────────────────────────────┘ │
│                                                                              │
│                                   MAP                                        │
│                                                                              │
│ ┌──────────────────────┐                          ┌──┬──┬──┬──┐  ┌────────┐ │
│ │▣ Riflemen  ▮▮▮▮▮▯ 5/6 │                          │⚔ │💣│⛺│⋯ │  │  ▶ 3   │ │ action tray 56
│ │ ⛊ light  ▸▸ ammo 22  │ unit card 168×64         └──┴──┴──┴──┘  │  END   │ │ end turn 64
│ └──────────────────────┘                                          └────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
  safe-area padding on every edge
```

- **Top bar** (40 dp): menu ≡, turn and side, resources with income per turn (+N), VP meter (tickets as a bar and
  numbers), settings. Tap a resource: income breakdown sheet. Tap VP: point list.
- **Unit card**, bottom-left: collapsed 168 × 64 dp, expands upward to ≈ 300 × 240 dp on tap (§4.3).
- **Action tray**, bottom-right inside the thumb arc: up to 4 buttons of 48 dp + "more" (⋯) opening a sheet of the rest.
- **End turn**, bottom-right corner, 64 dp, icon only (SPEC §8); above it **Next unit** (▶ with the count of own units
  that can still act). End turn never asks "units can still act?" (SPEC §8 v205): the count is the warning.
- **Roster tab**, left edge, middle: the number of own units; opens a drawer below the top bar listing every own unit
  (banner, name, men, state) and production building; a row selects and brings it into view (2026-12-27, v214's drawer).
- **Combat preview**, top-centre under the bar, only while previewing an attack or skill.
- **Messages**: refusals as a short toast above the tray (icon + 2–4 words from i18n `reason.<code>`), 2 s, never on the map.
- **Battle log**: in the pause menu (built 2026-12-28, `docs/field-manual-plan.md`): this session's events by turn,
  newest first, fog as the turn curtain, Copy to the clipboard. Later: the last 3 events as fading lines at the top-left
  during playback only.
- **Field manual**: in the pause menu (built 2026-12-28): five tabs (victory, terrain, combat, orders, controls), numbers
  from the rules data. The pause choices sit in two columns so they fit a landscape phone.
- **Left-handed setting** mirrors card and tray.

### 4.2 Map layer

| Element | Rule |
| --- | --- |
| Unit | true-scale models (art direction §4.2) on a side-colour plate; selection ring |
| Banner | CoH3 style: class icon, one continuous HP line, corner badges, status circles, stars (SPEC §8 "Map UI"); the same size at every zoom |
| Overlays | move / target / area / blue tiles with their shapes (art direction §3.1), one step at a time |
| Path preview | line along the path, destination ring, move cost as pips, not numbers |
| Cover preview | while choosing a move destination: the banner's cover icons, the ground's cover at the centre and a shield on each covering edge, lit toward seen enemies that reach it (map-design §2); while ordering, cover edges near the unit as three-tone bands (done 2026-12-28) |
| Line of sight | on attack preview: shooter → target line, solid clear / dotted obscured / cross blocked |
| Fog of war | hexes the side does not see: cool desaturated tint; last-known enemy position as a hollow silhouette until seen again |
| Icons over units | B board, S supply (SPEC §8); later heal, repair |

### 4.3 Unit card

- **Collapsed** (always when a unit is selected): class symbol, name, members alive / total, HP bar, cover icon,
  morale chevrons, ammo, budget pips (move left, action left).
- **Expanded** (tap the card): portrait (D7), rank and XP bar, each weapon (range min–max, shots, damage, penetration by
  band), armour front / side / rear, sight, suppression value, criticals, upgrades, passengers / garrison, ability
  cooldowns. Everything the greybox debug panel shows today, in plates.
- Enemy units: same card, read-only, fields the side cannot know hidden.
- Buildings (tap own production building): the card becomes the **building panel**: produce list (cost, pop, locked
  reason), research list (cost, turns, progress), doctrine-locked units greyed with the doctrine name.

### 4.4 Action tray

- **Built (2026-11-28): a legacy-style tile tray in two levels.** The primary tray holds what a unit does directly:
  **Attack**, abilities, Overwatch, Retreat, Board / Garrison / Get out / Unload, Rebuild, Work on site. Categories with
  many items are a button that switches the tray to their items (a back tile first): **Weapons** (kits, conversions),
  **Construction**, **Set up / rotate** (heavy weapons: set up or pack and rotate), and for a building **Production** and
  **Research**. **Rotate** (vehicles: primary tray) opens the turn stage: drag on the map to point the unit, its arc
  follows, then Confirm or Cancel (the tray shows only those two).
- Each tile: 60 px, icon (art direction §6.2) + cost badge; cooldown or turns as a small line; no counts (population,
  units) on tiles. Locked shows a lock, refused is dimmed; the first tap shows the detail above the tray (a unit as a
  short summary: role, vs infantry, vs armour, best range — not every number), the second tap acts. Disabled tiles stay
  visible (people learn what exists).
- Doctrine: until chosen, a ★ button at the start of the tray opens the doctrine sheet (battlegroup cards: name, its
  units, its abilities); choosing asks once for confirmation (irreversible).

### 4.5 Enemy turn and playback

- Events play through the animation player (D3-4); input locked except speed (1× / 2× / skip) and pause.
- The camera follows events that happen off-screen (smooth pan), then returns to where the player left it.
- Own units reacting (counter fire, overwatch) are highlighted when they fire.

## 5. Interaction model

### 5.1 UI modes (controller `ui.mode`, SPEC §8)

```text
Idle ──tap own unit──▶ Selected(move tiles)
Selected ──tap green hex──▶ MovePreview ──tap same──▶ (move) ──▶ Selected
Selected ──tap enemy / Attack──▶ Attack(targets) ──tap target──▶ AttackPreview ──tap same──▶ (fire)
Selected ──ability──▶ Skill(range) ──tap──▶ SkillArea ──tap same──▶ (cast)
Building ──produce / build──▶ Place(blue tiles) ──tap blue──▶ (place)
Selected(inside) ──exit──▶ Exit(blue tiles) ──tap blue──▶ (exit)
Selected(transport / supply) ──tap marked unit──▶ (board / resupply)
any mode ──tap empty / back──▶ Selected or Idle
```

### 5.2 Gestures

| Gesture | Meaning |
| --- | --- |
| Tap | select / preview / confirm (two-tap) |
| Long press (450 ms) on a unit | expanded card for that unit (own or enemy) without selecting it |
| Long press on a hex | terrain info: ground, cover, move cost, elevation, smoke turns left |
| Long press on a button | what it does and why it is locked |
| One-finger drag | pan the map |
| Pinch | zoom ×0.5–3 |
| Two-finger twist, or the ⟲ ⟳ buttons | turn the map 60° |
| Back (Android) / Esc | leave the current mode, then deselect, then pause menu |

### 5.3 Keyboard and mouse (PC)

Hover = preview; click = execute. Keys: `Space` end turn, `Tab` next unit, `A` attack, `1`–`4` abilities, `H` hold,
`R` retreat, `L` roster, `Q` / `E` turn map, `+` / `−` zoom, `Z` undo, `Esc` back.

## 6. Feedback and motion

- Timings, hit-stop and shake from art direction §5.5; 1× / 2× speed for everything.
- Every confirmed command gets an immediate response under 100 ms (sound + the first animation frame), even if the
  animation is long.
- Haptics (setting, default on for phones that support it): a short tick on confirm, a stronger one when an own unit is
  destroyed.
- Sounds per action class (rifle, MG, tank gun, mortar, artillery, UI tick); UI sounds never louder than gunfire.

## 7. Content and language

- All text from `data/i18n` (Korean and English, `services/i18n`); layouts allow +30 % length; numbers formatted per
  language.
- One glossary for the whole UI (squad, team weapon, vehicle, suppressed, pinned, retreating, overwatch, emplaced …),
  kept in `data/i18n` keys `term.*`, used in cards, previews and help.
- Refusal reasons: every `validate` reason code has `reason.<code>` text and an icon; no raw codes on screen. The text is
  kept complete by `tests/presentation/ui/reasons.test.js` (2026-12-28); the icons are not made yet.

## 8. Errors and edge states

| Case | Behaviour |
| --- | --- |
| Command refused | toast with the reason (§4.1); the mode stays so the player can pick another target |
| Storage unavailable (private mode) | notice once on the title: "saving is off in this browser" |
| Save failed (quota) | warning toast; offer "export save file" |
| Incompatible / newer save | load list shows it disabled with the reason |
| iPhone storage cleared by the system | settings offers export / import of save files (dev-plan risk table) |
| Data failed to load | error screen with retry, never a blank page |

## 9. Onboarding

- No text walls and no on-map instructions (SPEC §8). Learning comes from tutorial missions (D8) and from previews.
- First launch only: one "controls" card in the main menu (tap, two-tap, long press, pinch, drag) that can be reopened in
  settings.
- Long press is the universal "what is this?" — taught on that card.

## 10. Settings

Language · text size (100 / 115 / 130 %) · animation speed (1× / 2×) · reduce motion · colour-blind palette ·
high-contrast overlays · grid lines (off / faint / on) · haptics · sound / music volume · left-handed layout ·
confirm end turn (off by default) · export / import saves · controls card · credits and licences.

## 11. Accessibility

Touch targets ≥ 48 dp; colour + shape for every state (art direction §3.1, §7); text ≥ 4.5 : 1 contrast; text size;
reduce motion; colour-blind palette; HUD is DOM (`presentation/ui`) with labelled buttons so screen readers reach menus
and the tray (the map canvas is not screen-reader accessible; its state is mirrored in the unit card and log).

## 12. Usability testing

| When | Test | Pass |
| --- | --- | --- |
| End of D3 | the developer plays a full 1 vs 1 on a real phone outdoors at 50 % brightness | the 2-second read holds; no mis-taps in 10 min |
| Alpha (dev-plan §8) | 5 new players, think-aloud, no help: select, move, attack, use an ability, produce, end turn | 4 of 5 do all six in the first 15 min |
| Each alpha session | note every hesitation > 5 s, every mis-tap, every "what is this?" | each recurring problem becomes a task |

## 13. Implementation plan

The HUD is DOM over the canvas (`presentation/ui`, `mount(root, { onIntent })` / `update(state, ui, data, i18n)`), styled
by CSS theme tokens; it emits `tapButton` intents to the controller and holds no game state.

| Task | Content |
| --- | --- |
| **D3-3a** shell ✅ | theme tokens (SPEC §8 plates, art direction §2.4 side colours), layout zones, safe areas, landscape lock screen, phone default zoom (hex ≥ 48 dp) |
| **D3-3b** top bar + unit card ✅ | resources with income, VP meter, turn / side; collapsed and expanded card (moves the greybox debug numbers into plates); building panel |
| **D3-3c** action tray ✅ (legacy tile tray; production and research moved into it) | buttons with icons, costs, cooldown rings, locks, "more" sheet, doctrine button; refusal toasts with `reason.*` text |
| **D3-3d** map UI ✅ (last-known enemy ghosts and the cover on every covered edge later) | overlay shapes (chevrons, hatch, dashes), side colours, banners with declutter, path pips, LOS line, cover preview, fog tint |
| **D3-3e** flow ✅ (skill preview panel and counter-fire warning later) | combat preview panel, next unit, undo, long-press info, gestures (drag pan, twist, back) |
| **D3-4** playback ✅ (enemy-turn replay waits for the AI; HP drop, hit-stop and sounds later) | animation player, enemy-turn camera, speed / skip, turn curtain (hot-seat) |
| **D3-5** screens ✅ (human / AI choice, credits, export / import saves, text size and the other §10 settings later) | title, main menu, skirmish setup, pause, settings, result, AAR; autosave and resume; PWA |
| **D3-6** gate (rehearsal ✅ `tools/greybox/phone.js`; the real-phone match is the developer's, `docs/d3-gate.md`) | phone match, usability check (§12 first row) |

Controller additions (logic stays untouched): `ui.card` (collapsed / expanded / unit id), `ui.sheet` (more, doctrine,
building), long-press intents, `next unit`, `undo` (store undo).

## 14. Defaults chosen (change any of them)

- Portrait is not supported in battle (a rotate screen); menus work in both.
- No damage numbers on the map; the HP bar shows the loss (SPEC §8 v33). Exact numbers are in the expanded card and log.
- Undo covers moves and turns that revealed nothing (the rule the store already has); attacks are never undone.
- Hot-seat uses a turn curtain; against the AI there is none.
- Haptics on by default on phones.
