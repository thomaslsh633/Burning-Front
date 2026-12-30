# src/app/

**Composition root (outside the layers)** — Composition root: boots the game and wires the layers together. No rules, no drawing.

## Owns
- boot order
- creating services, store, controller, renderer, animator, audio, ui
- wiring: input → controller → store; store events → animation, audio, ui, log, autosave
- screen flow: lobby → setup → play → AAR
- frame loop

Done (D3-5): `menu.js` `bootMenu(document)` — title, menus, setup, load, settings; `game.js` `bootGame(document)` — the
battle with playback, curtain, autosave, pause and result; game.html runs the battle when the URL has `?map=` or
`?resume=`, else the menus. The pause menu's battle log, field manual and Restart (2026-12-28): `game.js` keeps the
session's events, the battle's start address (saved as `setup` in the save's meta; a restart loads it again) and the
clipboard copy; the models are `presentation/ui` logModel / manualModel. `boot.js`: `startMatch`, `mountBoard` (starts the bake worker when the browser runs module workers with OffscreenCanvas, else the page bakes within its budget; redraws when a sprite comes back), `appStorage`, `appSaves`.

Done: `greybox.js` `bootGreybox(document)` — the greybox (dev plan G-2): fetch data, start a 1v1, wire input → controller →
store → view. URL options `?map=&blue=&red=&mode=&seed=`.

## Public API (planned, exported from `index.js`)
- `boot(window)`

## May import
- anything

## Must not
- contain logic that belongs to a system (if wiring needs an if, the rule belongs somewhere else)
