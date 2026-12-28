# Refused-order messages: plan (2026-12-27)

**Done 2026-12-28:** as planned. The count was wrong: 18 codes had no text, not 19 (`action_moving` and
`action_attacking` share a row). Checked in the game page: a squad aboard a half-track told to attack showed "loaded"
before and now "Aboard: get out first" / "탑승 중: 먼저 하차", in the message and under the greyed Retreat button.

When the game refuses an order, the logic returns a reason code (`validate` → `'held_by_enemy'`) and the HUD shows its
text from `data/i18n` (`reason.<code>`) as the toast, or under a greyed tray button. A code with no text is shown as the
code with spaces ("held by enemy"), in English even when the game is in Korean. `docs/ui-ux-plan.md` §7 asks for "no raw
codes on screen". This plan gives every reason code its text in English and Korean, fixes the texts that say the wrong
thing, and adds a test so a new reason code cannot reach the screen without text.

## What is missing today

93 reason texts exist in both languages. Searching every order check in `src/logic` (the `validate…` / `can…` /
`…Check` functions the command routes call, and the refusals of the six unit state machines) finds 18 codes without text:

| Code | Where it comes from | English | Korean |
| --- | --- | --- | --- |
| `empty` | Unload with nobody aboard | Nobody aboard | 탑승 인원 없음 |
| `full` | Board / Garrison with too few free places | Full | 자리 부족 |
| `held_by_enemy` | Garrison a building the enemy is in | Held by the enemy | 적이 점거 중 |
| `full_ammo` | Resupply a unit with full ammunition | Ammunition full | 탄약 가득 |
| `no_room` | Leave the gun with no free hex next to it | No room to get out | 내릴 자리 없음 |
| `no_room_outside` | Get out with no free hex next to the building or transport | No room outside | 나갈 자리 없음 |
| `no_such_doctrine` | A doctrine the faction does not offer | Doctrine not offered | 선택할 수 없는 교리 |
| `no_target` | A skill that needs a unit, used without one | Pick a target | 대상을 고르세요 |
| `no_wreck` | Clear a wreck where there is none | No wreck there | 치울 잔해 없음 |
| `decrewed` | Any order to a weapon whose crew is gone | No crew | 운용 인원 없음 |
| `life_decrewed` | The same, for orders not on that list (Reinforce, Resupply) | No crew | 운용 인원 없음 |
| `under_construction` | Any order to a structure still being built | Still being built | 건설 중 |
| `life_constructing` | The same, for orders not on that list (Reinforce, Resupply) | Still being built | 건설 중 |
| `loaded` | Any order but getting out, while aboard a vehicle | Aboard: get out first | 탑승 중: 먼저 하차 |
| `action_overwatch` | Attack, Pack, a skill, getting in or out … while on overwatch (only Move and Turn had text) | On overwatch | 경계 사격 중 |
| `action_exhausted` | Retreat, Reinforce, Resupply with nothing left (the other orders have text) | No actions left | 행동 없음 |
| `action_moving`, `action_attacking` | Only inside a move or an attack, never between orders (text for completeness) | Busy | 행동 중 |

(`needs_${unlock}` builds `needs_research` / `needs_doctrine`, which have text. The generated `<axis>_<state>` codes
come from `logic/fsm` `permits` when a state lists the orders it allows and the order is not among them.)

## Texts that say the wrong thing

| Code | Today | When it happens | New English | New Korean |
| --- | --- | --- | --- | --- |
| `no_room_inside` | No room inside / 자리 없음 | Nothing to go into at that hex (a full building is `full`) | Nothing to enter | 들어갈 곳 없음 |
| `cannot_convert` | Not possible / 불가 | The unit has no conversion to that unit | Cannot convert to that | 그 부대로 전환 불가 |
| `cannot_upgrade` | Not possible / 불가 | The upgrade is not one this unit can take | Upgrade not offered | 받을 수 없는 업그레이드 |
| `no_such_ability` | Not possible / 불가 | The unit has no such ability | No such ability | 없는 능력 |
| `cannot_sweep` | This unit has no mine detector (a sentence) | The unit has no detector | No mine detector | 지뢰 탐지기 없음 |

The other texts stay as they are (2–4 words, the UI plan's toast length).

## The test

`tests/presentation/ui/reasons.test.js` (the HUD is what shows reasons) fails when a reason code has no text in English
or Korean:

- every refusal of the unit state machines (`MACHINES` from `logic/commands`: each `denies` reason, and
  `<axis>_<state>` for each state that lists the orders it allows) — exact;
- every quoted code that a `validate…`, `can…` or `…Check` function in `src/logic` returns (a scan of the source, like
  `tools/vocab` reads words) — a few arguments the scan also catches (`'building'`, `'infantry'`) are listed in the test
  as not reasons.

The scan is a guard, not a proof: a code built at run time or returned by a helper with another name would slip through.
It covers every code found today.

## Steps

1. The 18 texts and 5 fixes in `data/i18n/en.json` and `ko.json`, the test, `npm run build:data`.
2. Check in the browser: a few refusals as toasts in English and Korean (e.g. Unload an empty half-track, Resupply a
   full unit, an order to a decrewed gun), and a before / after sheet (today's raw code against the new text).

## Check

`npm run check`, `npm test` (the new test plus all others), the browser run above.

## Docs

`docs/ui-ux-plan.md` §7 (the test that keeps the rule), `CHANGELOG.md`, `docs/handover.md`, `docs/roadmap.md` item 4,
and a Done note here.

## Left out

- An icon in the toast (the UI plan wants icon + words): no reason icons exist yet; a later UI pass.
- Messages with numbers ("needs 30 fuel more", "2 turns to set up"): the toast shows the code's text only.
- Splitting codes that cover several causes (`cannot_build` is used for a unit that cannot build at all and for a
  structure it cannot build): the text fits both today.
- The computer's refused orders: never shown.
