# Roster panel: plan (2026-12-27)

**Done 2026-12-27:** as planned, with four changes found while building it. The PC key is L, not R: the UI plan keeps R
for Retreat. Against the computer the side playing during its turn is the computer's, so `hudModel` takes a `computer`
flag from the page and shows no roster then (nor while events play). A tap on the map with the drawer open only closes it;
dragging the map still pans with it open. Building rows show a slot badge (HQ, T1 …) and no HP, like the building card.

In battle the only way to find a unit is to look for it on the map, or to tap Next unit (▶ with a count), which steps
through the own units that can still act. It selects the unit but leaves the camera where it is, so the unit may be off
screen. v214 had a roster drawer: a tab on the left edge with the number of own units opened a list of every unit and
building, and a tap on a row selected that unit and brought it into view (`docs/feature-gap.md` L4). This plan brings
the drawer back, drawn with the rewrite's own HUD pieces.

## What v214 had and what this plan does

| v214 | This plan |
| --- | --- |
| Tab on the left edge, middle: "부대" and the number of own units | The same: a tab with the number of the side's own units. Shown only while a side is playing (not while the computer plays, not on the turn curtain) |
| Drawer from the left, below the top bar, about 272 px or 46 % of the screen wide; ✕ to close | The same size and place, over the map; ✕, Back (Esc / Android back), a tap on the map or the tab again closes it |
| A row per unit: portrait, name with veterancy stars, HP bar, state tags | A row per unit: the unit's own banner from the map, drawn small (class icon, stars, HP line in the faction colour), its name, men alive of full, and one or two state tags |
| Tags: waiting, moved / move points left, fired, aboard, suppressed, pinned | Tags from the unit's state axes (`docs/unit-state.md`): Ready (nothing spent yet), Move N (move points left), Done (nothing left this turn), Overwatch, Aboard (in a transport) or In building, and its morale when not normal (Suppressed, Pinned, Retreating). Done rows are dimmed |
| Units in the order they were made | The same order, so a unit keeps its place in the list during the turn |
| A second section: own buildings with HP, under construction, crippled | A second section: the side's standing production buildings (HQ and tier buildings) from `logic/economy` producers, with research under way shown as a tag. Unbuilt sites are left out |
| A tap on a row: select the unit or building and centre the map on it; the drawer closes | The same. A unit inside a building or transport is selected itself: a tap on a blue hex then gets it out, as today |
| Idle button selected the next idle unit and centred on it | Next unit also brings the unit it picks into view (today it only selects) |

The roster lists only the side whose turn it is. Enemy units are never listed, so fog of war and concealment are not
touched. Decrewed weapons belong to nobody and are not listed.

## How it works

- `presentation/ui/roster.js` (new): `rosterModel(state, ui, data, t)` → `{ open, count, units: [{ id, name, banner,
  alive, total, tags, done }], buildings: [{ id, name, tags }] }`, plain data, tested in Node. `banner` is
  `bannerModel` from `presentation/render` (exported through its `index.js`), the same data the map draws.
- `presentation/ui/hud.js`: `hudModel` adds `roster`; `mountHud` draws the tab and the drawer (textContent only, one small
  canvas per row for `drawBanner`), and turns taps into intents: `tapButton` `roster` (open / close) and `select:<id>` /
  `building:<id>` for a row. `hud.css`: the tab, drawer and rows, with 44 px touch targets; the drawer scrolls.
- `presentation/controller/controller.js`: `ui.roster` (open or not) like `ui.sheet`; `tapButton` `roster` toggles it,
  `select:<id>` selects an own unit and `building:<id>` an own production building (as a map tap does), both close it;
  Back and a map tap close it first. Only the side's own units and buildings can be selected this way.
- `app/game.js`: after Next unit or a roster row, the board brings the selected unit or building into view.
  `app/boot.js` mountBoard: `show(hex)` scrolls smoothly when the hex is outside the middle of the screen (the part of
  `follow` that playback uses, without remembering where the player was looking).
- PC: the `L` key opens and closes the roster (`presentation/input` KEYS; R is kept for Retreat).
- `data/i18n` en / ko: the tab label, section heads, tags ("Ready", "Move {n}", "Done", "Overwatch", "Aboard",
  "In building", "Researching"); morale reuses `ui.morale.*`.

No rules change: `src/logic` is untouched, SPEC gets one line for the panel (§8 UI conventions, next to Next unit).

## Steps

1. `rosterModel` and its tests; the controller's `roster`, `select:` and `building:` taps and their tests.
2. The drawer in `mountHud` and `hud.css`, the `L` key, the board's `show`, i18n en / ko.
3. Sheet and docs.

## Check

- Tests: the model lists only the side's own units in their order, with the right tags (fresh, moved, done, overwatch,
  aboard, suppressed), its buildings with research under way, no enemies and no decrewed weapons; the count matches;
  `select:` refuses an enemy or a unit of the other side; Back and a map tap close the drawer before anything else.
- `npm run check`, `npm test`.
- Sheet: the real game page at phone size (844 × 390), drawer closed and open, a row tapped (unit selected, map centred,
  drawer closed), a few units after moving and firing (tags and dimmed rows), Next unit bringing an off-screen unit into
  view; English and Korean.

## Docs

SPEC §8 UI conventions (the panel), `docs/feature-gap.md` L4, `docs/ui-ux-plan.md` §4.1, `src/presentation/ui/README.md`,
`src/presentation/controller/README.md`, CHANGELOG, `docs/handover.md`, `docs/roadmap.md` item 3.

## Left out

- v214's baked unit portraits: the banner already says what the unit is, and baking a portrait per row costs time on a
  phone. The unit card keeps its portrait.
- Sorting or filtering the list (by kind, by state): the order they were made, as in v214.
- Enemy units, even seen ones.
- A left-handed layout: the HUD has no left-handed setting yet; when it gets one, the tab moves to the right edge with
  the card.
