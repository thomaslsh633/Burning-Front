# Silent structures: plan (2026-12-27)

**Done 2026-12-27** (8 shells for the 25-pdr, approved by the user): all three fixes as planned. A trial import moved no
other unit's numbers. Three DAK weapon files only list the same records in a new order.

All 42 unit structures now have a model, but four of the gun structures still never fire (`docs/handover.md` §5,
"Imported but cannot fire"). This plan makes them fire. The numbers come from CoH3 wherever CoH3 publishes them.
Where it does not, the fix is a designer override, as was done for the Priest.

| Structure | Why it is silent | Fix | Numbers |
| --- | --- | --- | --- |
| Goon gun pit (US, 4.2-inch mortar) `goon_gun_pit_us` | Its ids match no indirect-fire class, so the importer drops its weapon and its barrage | Add `goon_gun` to the mortar class patterns (`data/balance/indirect.json`), then re-import `american` | From CoH3: a trial run changes only the goon gun files. Weapon: 120 a shell, range 2–10 hexes, 1 shell a turn. Barrage: 6 CoH3 shells become 2 a turn, accuracy .76 / .59 / .08. Also the veteran airburst and delayed-fuze barrages |
| Hardpoint (DAK, 20 mm AA point fortification) `point_fortification_20mm_aa_ak` | CoH3 keeps its quad 20 mm (`20mm_flakvierling_fortification_ak`) in the second slot of the weapon hardpoint, and the first slot is empty. The importer reads only the first slot (later slots are upgrade swaps) | New roster rule `armed_slot` (`data/rules/roster.json`, entity → slot) that `weaponIdsOf` in the importer reads. Then re-import `afrika_korps` | From CoH3: the weapon is converted like any other |
| QF 25-pdr pit, UK and Africa UK (`howitzer_25pdr_uk`, `howitzer_25pdr_africa_uk`) | The gun is a CoH3 dummy weapon, and all five of its barrages run in state trees with no shell count | Designer override like the Priest's: one HE barrage `barrage_howitzer_25pdr_uk` in `data/units/british/shared/ability.json`, on the same gun's real weapon `25pdr_base_howitzer_uk` (already imported) | **For you to decide:** 8 shells, the count CoH3 publishes for this gun's base barrage (`barrage_base_howitzer_25pdr_uk`, which has the same 60 s recharge). The heavy class turns that into 2 shells every 2 turns, accuracy × 0.9, spread 1, range 3–15 (`reports/barrages.md`) |

**Assumption.** The Hardpoint is armed as soon as it is built. Its CoH3 name and the squad id ("20 mm AA") say so.
Its two CoH3 upgrades (supply cache and reinforced platform, 150 MP each) run in state trees, so they stay out.

**Check**
- `tests/data/firing.test.js` gets a new test: every structure fires, except garrison holds (their occupants fire)
  and logistics structures (the tunnels and the dead drop).
- One test for the roster rule in `tests/tools/import-coh3.test.js`.
- `npm run build:data`, `npm run check` and `npm test`.
- The sheet: each structure before and after. It shows the weapon, range, shells, cadence and expected damage on a
  target in the open, from `previewAttack`.

**Docs:** the SPEC §1 line on designer barrages (the Priest, now also the 25-pdr), `docs/handover.md` §5, the
CHANGELOG, and `reports/overrides.md` (regenerated).

**Left out:** the 25-pdr's airburst, AP, creeping and veteran airburst barrages, the Hardpoint's AA toggle (there are
no aircraft) and its two upgrades, and forward-observer calls.
