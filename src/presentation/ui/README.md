# src/presentation/ui/

**Layer 1 — Input / Presentation** — DOM panels and screens. Each component renders (state, ui, data, i18n) and emits intents.

## Owns
- HUD: resource bar, unit card, attack / counter preview, skill tray, turn tray, VP meter, battle log
- menus: production, build, research, doctrine
- screens: lobby, setup, briefing, turn curtain, AAR, settings
- theme tokens (CSS variables)

## Public API (exported from `index.js`)
- `hudModel(state, ui, data, t, actions)` → `{ top, card, tray, toast, next }` (plain data, tested in Node) and
  `mountHud(root, { onIntent, t })` → `{ update(model) }` (DOM, textContent only) — D3-3a shell done: top bar (turn, side,
  resources with net income, VP), unit card (name, members, HP), tray (the controller's actions as text, until D3-3c),
  Next unit (count) and End turn, toast; theme tokens in `hud.css`; portrait shows a rotate screen. Page: `game.html`.
- `unitCardModel`, `buildingModel`, `sheetModel`, `nameOf` (card.js) — D3-3b done: collapsed / expanded unit card (enemy
  card hides budget, ammo, cooldowns), building panel (produce with cost / pop / why not, locked research and doctrine
  units, research offered and under way), top-bar sheets (income sources, upkeep, net; points and tickets).

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- call logic commands directly (buttons emit tapButton intents)
- hold game state of its own
