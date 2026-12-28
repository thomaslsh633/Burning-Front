# Field manual, restart, battle log: plan (2026-12-28)

**Done 2026-12-28.** Built as planned, with these changes: the copy result shows on the Copy button (Copied / This
browser does not allow copying) instead of a toast; the log on screen is newest first and the copied text oldest first;
point lines name the point's kind (Taken: Fuel point); the six pause choices sit in two columns (one column ran off a
390 px tall screen); any other pause choice disarms an armed Restart. The SPEC line is §2 Screens (where the pause menu
is), not §8.

Roadmap item 5 (`docs/feature-gap.md` L13). The pause menu (≡, or Back with nothing left to step back from) today has
Resume, Save, Quit and the settings. v214's pause menu also had a field manual (a sheet of rule pages), a two-tap
"restart operation" and a battle log tab. This plan adds the three to the pause menu, built from the rewrite's own data
and events.

## 1. Restart battle

- A **Restart** button in the pause menu. The first tap turns it into "Tap again to restart" (v214's two-tap guard, as
  progress is lost); the second starts the same battle again from turn 1. Resume or closing the menu disarms it.
- The battle's setup is its address (`?map=…&mode=…&funds=…&seed=…` or `?mission=…`, see `app/boot.js`), so a restart
  loads that address again: the same map, sides, resources, options and seed.
- A game continued from a save (`?resume=auto`) does not have that address. The save's meta gains `setup`, the address
  the battle started from, so a continued game can restart too. Saves made before this change have none: Restart is not
  shown for them.
- The autosave is not touched until the restarted battle's first command saves over it, as today.

## 2. Battle log

- A **Battle log** button in the pause menu opens a list, newest first, of what happened this battle, one line each:
  - a header per turn ("Turn 3 · Blue");
  - own units lost and enemy units destroyed, by name;
  - victory points taken and lost;
  - own units produced, own units promoted, own guns recrewed;
  - mission messages and objectives done or failed;
  - the battle's end (winner and reason).
- The same rule as the turn curtain, so fog of war stays: the log shows only what the side playing knows. No enemy
  production, moves or attacks on enemy-only targets; an enemy unit is named only when it is destroyed (the curtain
  already does this). In a battle against the computer the log is the human side's; in hot-seat the side whose turn it is.
- **Copy** puts the whole list as plain text on the clipboard (the browser's clipboard, for a bug report or to share);
  the toast says "Battle log copied", or that copying is not allowed in this browser.
- The page already keeps every event of the session (`app/game.js` `log`, used by the result screen). Like the result
  screen, a continued game's log starts at the moment it was continued; the log is not saved.
- `presentation/ui/log.js` `logModel(events, side, t)` → `{ lines: [{ turn, side, text }], text }` builds the lines from
  events; it shares the curtain's rules for what a side may see. A Node test covers each line kind, the fog rule (no
  enemy production, no enemy names but the destroyed ones) and the copied text.

## 3. Field manual

- A **Field manual** button in the pause menu opens a sheet with tabs, like v214's:
  1. **Victory**: the mode being played (victory points: tickets, the bleed per point lead and the momentum step;
     annihilation: lose every unit and the HQ; the round limit when set), sectors and supply lines.
  2. **Terrain and cover**: a table of the ground types with infantry and vehicle move cost, and the cover kinds
     (none, light, heavy, garrison, negative) with what they do.
  3. **Combat**: the attack preview and the second tap to fire, armour faces and penetration, suppression and pinning
     thresholds, retreat.
  4. **Orders**: move, action and return-fire budget, overwatch, setting up heavy weapons, getting in and out, Undo.
  5. **Controls**: touch (tap, two taps, long press, drag, two-finger turn) and PC keys.
- Every number comes from the game's data when the sheet opens (`data/balance/victory.json`, `status.json`, `turn.json`,
  `data/rules/terrain.json` …), so the manual cannot drift from the rules. Text in `data/i18n` (`manual.*`, English
  and Korean), short paragraphs and lists.
- `presentation/ui/manual.js` `manualModel(state, data, t)` → `{ tabs: [{ id, title, blocks }] }`; a block is a heading,
  a paragraph, a list or a table. A Node test checks that the tables and numbers come from the data (change a balance
  value in the test data and the text follows) and that every `manual.*` key has English and Korean text.

## Pause menu after this change

Resume · Save · Battle log · Field manual · Restart · Quit, then the settings, as today. The log and the manual open
over the pause menu with ✕ and Back to return to it.

## Steps

1. Restart: save meta `setup`, the two-tap button, `app/game.js` page intents, i18n.
2. Battle log: `log.js` and its test, the sheet with Copy, i18n.
3. Field manual: `manual.js` and its test, the tabbed sheet, i18n (en, ko).
4. Check in the browser (each part in English and Korean, phone size), before / after sheet, docs.

## Check

`npm run check`, `npm test`, the browser run: restart from a fresh battle and from a continued save, the log after a
few turns against the computer (no enemy production in it), Copy, each manual tab.

## Docs

SPEC §8 UI line (pause menu), `docs/ui-ux-plan.md` §3 (pause menu list), `docs/feature-gap.md` L13, the UI and app
READMEs, `CHANGELOG.md`, `docs/handover.md`, `docs/roadmap.md` item 5, and a Done note here.

## Left out

- The field manual on the main menu (v214 had it in the lobby): only in battle for now.
- A full log of every move and shot (v214 logged everything, with an "all / combat only" filter); saving the log with
  the game.
- Unit pages in the manual (every unit's numbers): the long-press card already shows a unit.
- Briefing in the pause menu (missions show their briefing before the battle; `docs/ui-ux-plan.md` lists it): a later
  step with mission work, which is paused.
