# Architecture audit: data / code separation and module independence (2026-12-11)

How independent each part of the rewrite (`src/`, `data/`) is, measured rather than assumed. Re-run the numbers with
`npm run check` (layers, cycles, unit ids, data schemas) and by running a system's test folder on its own
(`node --test tests/logic/<system>/*.test.js`).

## Verdict

Data and code are separated, and the systems are independent modules: each has one folder, one public `index.js`,
its own tests that pass on their own, and imports that only go down the layers. Two defects were found and fixed in
this audit (an import cycle and untranslated refusal messages). Two parts are wide by design and worth watching:
`logic/commands` (the router) and `presentation/controller`.

## 1. Data and code

| Check | Result |
| --- | --- |
| Designer numbers in `src/logic` | none. The only literals left are hex geometry (directions, 60°/360°), float tolerances, the AI's hash constants, a 1.5 m eye-height fallback and the AI's 4-commands-per-unit loop limit. Everything tunable is read from `data/balance/*.json`. |
| Unit ids in `src/logic` | none (`check-layers` rejects any string that is a squad, entity, weapon or upgrade id); rules go by tags, traits and classes from data. |
| Unit data pipeline | CoH3 import → `data/base` (never hand-edited) → `data/units/<faction>/<squad>` overrides (22 fields) → `mods/` → `data/generated` (`npm run build:data`), schema-checked. |
| Every data file has a schema | yes: 34 rule / balance / text files validated against `data/schema/index.json`; the merged unit data (4 factions, 294 squads, 4 maps, 3 missions) checked by `build-data --check`. |
| Player-visible text | from `data/i18n` (en, ko). **Fixed:** refusal toasts showed raw codes ("Move: out_of_reach"); the controller now keeps the code and the HUD shows `reason.<code>` from i18n; 56 missing reason texts added in both languages. Left in code: the title "Burning Front" and icon glyphs (↶ » ≡ ⛶ ⏭ ★). |

## 2. Module independence

37 systems: 22 in `logic`, 9 in `presentation`, 6 in `services`, plus `app` (wiring only).

| Check | Result |
| --- | --- |
| Layer direction (presentation → logic / services; logic → logic; services → services) | 0 violations |
| Imports into another system's private files (not its `index.js`) | 0 |
| Import cycles between systems | **was 1** (`logic/vision` ↔ `logic/status`: sight reads veterancy bonuses, suppression decay read a hex's cover). Fixed: `hexCover` is a terrain lookup and moved to `logic/terrain`. `npm run check` now rejects any cycle. |
| Pure logic (no DOM, storage, clock, timers, `Math.random`) | enforced by `check-layers`; 0 violations |
| Each unit field written by one system | enforced by `assertOwnsOnly` at the end of every system's apply test |
| Each system's tests run alone | yes: every folder under `tests/logic`, `tests/presentation`, `tests/services` passes on its own (535 tests in all) |
| Services know nothing of the game | the 6 services import no other system |

### Coupling (logic systems: how many other systems each imports / is imported by)

| System | Imports | Used by | Note |
| --- | --- | --- | --- |
| hex, fsm, events | 0 | 17 / 7 / 13 | foundations |
| state | 1 | 19 | unit and match records |
| terrain | 2 | 14 | the map |
| crew | 3 | 3 | |
| status, movement, build, vision | 4–5 | 3–12 | |
| combat, capture, economy, skills, turn | 6 | 2–9 | |
| mission, transport | 7 | 4–5 | |
| lifecycle | 9 | 3 | deaths, criticals, crews leaving guns |
| ai | 15 | 1 | a consumer: reads every rule it plays by, owns none |
| commands | 19 | 3 | the router: each command's validate / apply chains the owning systems; holds no rules |

`presentation/controller` imports 14 logic systems because it asks logic which taps are legal (reach, attack, skills,
build, exit…). It computes no rules itself. Split by mode (2026-12-11): `move.js`, `attack.js`, `skill.js`, `place.js`
(place, exit) and `turn.js` each own their taps and tiles, looked up in a mode table instead of an if / else chain;
`controller.js` keeps UiState, buttons, the tray and the shared tiles (286 lines, was 363).

## 2b. Runtime checks (run, not read)

| Check | How | Result |
| --- | --- | --- |
| Each system loads alone | `import` of each of the 36 `index.js` files in a fresh Node process, no browser | all load; none adds a global |
| Logic plays a whole match without the screen | AI vs AI, US vs Wehrmacht, test32, 40 turns (`selfplayMatch`), with a module hook recording every `src/` file loaded | only `logic/*`, `services/data` and `services/rng` load: no `presentation/` or `app/` file; 0 errors, 0 broken invariants |
| Deterministic | the same seed twice | identical result hash; another seed differs |
| Behaviour comes from data | the same match with two numbers changed in `data/balance/status.json` (no suppression decay) | a different result, no code changed |
| Code and data agree | every `data.balance.<file>.<key>` the code reads vs the loaded data | 39 paths read, 0 missing |
| Presentation computes no rules | every `data.balance` / `data.rules` read under `presentation/` and `app/` | 4 reads, all for display (ammo-low mark, population cap shown, conversion list, terrain name fallback); whether an action is allowed always comes from logic `validate` |
| Data-only changes | `mods/` (one example mod) and `data/units/` overrides use the same merge (`npm run build:data`) | units, weapons and text change or are added with no code |

Found and fixed: `fire-rate.json` was shipped to the browser although only the CoH3 importer reads it (it is baked
into unit data at import); it is no longer in the runtime file list. `scale.json` and `ammo.by_*` stay shipped: part of
them is read at runtime (`scale.emplace`, `ammo.low_ammo_share`), the rest is import-time conversion data kept beside it.

## 3. What "independent" does not cover yet

- Swapping a system for another implementation is possible only behind the same `index.js` API; there is no plug-in
  registry, and none is needed now.
- `app/` wires every layer by hand (`boot.js`, `game.js`); that is its job and it holds no rules.
- `presentation/models` (2 160 lines) depends only on `services/rng`, but is the largest single part of the build; the
  web build grew to 4.8 MB and the emulated phone load to 7.9 s (target 5 s) — a size problem, not a coupling one.
