# src/presentation/controller/

**Layer 1 — Input / Presentation** — Gives intents a meaning: owns UiState and the UI mode machine, sends commands to the store.

## Owns
- UiState: selection, mode, preview, camera target, open panel
- modes: idle → unitSelected → movePreview / attackPreview / skillTargeting / deployPlacement / buildPlacement / turnStage (one file per mode)
- UI rules from SPEC §8: two-tap confirm, tap elsewhere cancels (off the map or an unusable hex: `tapOutside` → mode, then selection), turn tray (any angle), long-press range view, red outlines on attackable enemies

## Public API (exported from `index.js`)
- `createController({ store, data, onUiChange })` → `{ ui(), actions(), highlights(), canUndo(), onIntent(intent) }` (intents: tapHex, dragHex, longPress, back, rotate, zoom, tapButton, pickButton) — done for the greybox;
  `ui.mode` (attack / skill / place / exit) and `highlights()` (move / blue / target / aoe tiles, board and supply icons) follow
  SPEC §8 interaction phases; select, two-tap
  move and attack, buttons end / emplace / pack / hold / retreat, camera (`ui.camera`: yaw in 60° steps, zoom 0.5–3, angle fixed), production (tap an own HQ / tier building → `actions()` lists its base units → tap a free hex beside it) and conversions (`actions()` for the selected unit, locked ones with the reason); one file per mode follows with the real screen (D3)

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- change GameState except through store.dispatch(command)
- compute a rule result itself (ask logic: canAttack, previewAttack, reachable …)
