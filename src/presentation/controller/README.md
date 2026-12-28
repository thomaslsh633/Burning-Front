# src/presentation/controller/

**Layer 1 — Input / Presentation** — Gives intents a meaning: owns UiState and the UI mode machine, sends commands to the store.

## Owns
- UiState: selection, mode, preview, camera target, open panel
- modes (`ui.mode`), one file each, looked up in `MODES` by `controller.js`; each is `{ tap, tiles, drag? }` and owns what a map
  tap means and which tiles show in that mode (2026-12-11):
  `move.js` (no mode: select, go inside, board / resupply, move preview; its `tapMap` is shared with attack), `attack.js`,
  `skill.js`, `place.js` (place: produce / deploy / build; exit), `turn.js` (the turn stage); `shared.js` holds their helpers
- `controller.js`: UiState, buttons, the tray (`actions()`; upgrades made only of weapons under Weapons, the rest under Upgrades; builders' Buildings tray (apart from Fortifications) lists the side's tier sites and destroyed buildings with their reason, the picked one shown in blue), the tiles every mode shares (fog, arc, move path, sight line), back / cancel / inspect, camera
- UI rules from SPEC §8: two-tap confirm, tap elsewhere cancels (off the map or an unusable hex: `tapOutside` → mode, then selection), turn tray (any angle), long-press range view, red outlines on attackable enemies

## Public API (exported from `index.js`)
- `createController({ store, data, onUiChange })` → `{ ui(), actions(), highlights(), canUndo(), onIntent(intent) }` (intents: tapHex, dragHex, longPress, back, rotate, zoom, tapButton, pickButton) — done for the greybox;
  `ui.mode` (attack / skill / place / exit) and `highlights()` (move / blue / target / aoe tiles, board and supply icons; `bands`: cover edges near a selected own unit that takes cover; `cover`: the move preview's shields, centre and edges lit toward seen enemies, worked out once per state and preview) follow
  SPEC §8 interaction phases; select, two-tap
  move and attack, buttons end / emplace / pack / hold / retreat, camera (`ui.camera`: yaw in 60° steps, zoom 0.5–3, angle fixed), production (tap an own HQ / tier building → `actions()` lists its base units → tap a free hex beside it) and conversions (`actions()` for the selected unit, locked ones with the reason)
- Roster (2026-12-27, `docs/roster-panel-plan.md`): `ui.roster` (drawer open); tapButton `roster` toggles it, `select:<id>` an
  own unit and `building:<id>` an own production building (both close it); a tap on the map, a long press or Back closes it
  first and does nothing else; End and Next unit close it.

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- change GameState except through store.dispatch(command)
- compute a rule result itself (ask logic: canAttack, previewAttack, reachable …)
