# src/presentation/ui/

**Layer 1 — Input / Presentation** — DOM panels and screens. Each component renders (state, ui, data, i18n) and emits intents.

## Owns
- HUD: resource bar, unit card, attack / counter preview, skill tray, turn tray, VP meter, battle log
- menus: production, build, research, doctrine
- screens: lobby, setup, briefing, turn curtain, AAR, settings, credits (`credits.js`: works by others, `assets/LICENSES.md`)
- theme tokens (CSS variables)

## Public API (exported from `index.js`)
- `hudModel(state, ui, data, t, actions)` → `{ top, card, tray, toast, next }` (plain data, tested in Node) and
  `mountHud(root, { onIntent, t, portrait })` → `{ update(model) }` (DOM, textContent only; `portrait(unit id)` → the bust canvas the open unit card floats top right on the plate, D7-2i) — D3-3a shell done: top bar (turn, side,
  resources with net income, VP), unit card (name, members, HP), tray (the controller's actions as text, until D3-3c),
  Next unit (count) and End turn, toast; theme tokens in `hud.css`; portrait shows a rotate screen. Page: `game.html`.
- `unitCardModel`, `buildingModel`, `sheetModel`, `nameOf` (card.js) — D3-3b done: collapsed / expanded unit card (enemy
  card hides budget, ammo, cooldowns), building card (name, research under way), top-bar sheets (income sources, upkeep,
  net; points and tickets).
- `trayModel`, `itemName` (tray.js) — D3-3c done: one tile tray as in legacy v214 in two levels: direct orders and
  abilities in the primary tray, categories (weapons, upgrades, build, rotate, emplace, production, research) behind a button with a
  back tile; groups with a coloured bottom edge, cost badge, cooldown / turns line, lock or dim when refused; two-tap
  (rotation tiles one tap). Glyph icons until the SVG set (D7). An upgrade's detail has one line per effect (2026-12-28).
- `previewModel` (preview.js), `curtainModel` (curtain.js), `resultModel` (result.js), `mountMenu` (menu.js),
  `DEFAULT_SETTINGS` / `withDefaults` / `mountSettings` (settings.js) — D3-3e to D3-5
- `setupRows` (menu.js): the skirmish setup's rule rows from `data/balance` (starting resources, tickets, round limit, fog,
  the second side's bonus steppers); the screen shows tickets in victory-point mode only, the round limit in annihilation
  only — 2026-12-27
- `unitSummary`, `summaryLines` (summary.js): a unit as role, vs infantry, vs armour, best range (card and tray detail).
- `rosterModel` (roster.js): the roster drawer — the side's own units in the order made (map banner, name, men, state tags)
  and its standing production buildings; `hudModel` gives none while the computer plays (`computer`) or events play;
  `mountHud` draws the tab and drawer (rows rebuilt only when they change) — 2026-12-27
- `logModel` (log.js): the battle log — this session's events as lines the reading side may see (the curtain's fog
  rules), grouped by turn, newest first, and the same as plain text oldest first for Copy; `manualModel` (manual.js): the
  field manual's five tabs as blocks (heading, paragraph, list, table), numbers from `data/balance`, `data/rules/terrain`
  and the PC keys (`presentation/input` KEYS); `mountHud` draws both over the pause menu (`pause.sheet`) and the
  Restart button (`pause.restart`, `pause.armed`) — 2026-12-28
- `creditsModel` (credits.js): the Credits screen (main menu) — the soldier figure and unit data from
  `data/art/credits.json`, the licensed camouflage prints from `data/art/patterns.json` (own and unknown-source prints
  left out), by part; names and licences as written, headings from `data/i18n` — 2026-12-28

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- call logic commands directly (buttons emit tapButton intents)
- hold game state of its own
