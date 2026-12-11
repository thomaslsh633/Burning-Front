# src/presentation/input/

**Layer 1 — Input / Presentation** — Turns raw pointer and keyboard events into intents.

## Owns
- the single pointer handler on the canvas
- gesture recognition: tap, long press, drag, pan, pinch
- keyboard shortcuts

## Public API (exported from `index.js`)
- `attach(canvas, toHex, onIntent)` — done: tap → `tapHex` (off the map → `tapOutside`), drag → `dragHex` and, past 10 px, `pan { dx, dy }` (no tap after it; the board scrolls by it outside the turn stage), a 450 ms still press → `longPress` (no tap), mouse wheel and two-finger pinch → `zoom`, two-finger twist → `rotate`
- `attachKeys(target, onIntent)` — done: PC keys (docs/ui-ux-plan.md §5.3) → intents; ignored while typing in a field
- `intents: tapHex(c, r) · longPressHex · dragFacing · pan · pinch · tapButton(id) · key(name)`

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- decide what an intent means (that is the controller)
- call any logic rule
