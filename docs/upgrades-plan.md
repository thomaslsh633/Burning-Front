# Upgrades beyond weapon kits: plan (2026-12-28)

**Done 2026-12-28.** Built with your four recommended answers, with these changes:
- 34 upgrades, not 42. Held back: the 3 pintles the base loadout already has (CoH3 hardpoint slot 0), 4 with no published
  number (Wehrmacht and 4×4 side skirts, 221 radio, 4×4 Scout Commander: so no `reveal` effect yet), and 2 whose ability
  is not imported (the Scout package, the Semovente's Improved Artillery Rounds).
- Effect names follow the existing schema: `stat` instead of `modify`, `members` instead of `num`. Side skirts are `hp`
  (+80, as coh3stats gives), not a new `armor` key; no `barrage_range`. `heal` is per second in the file (CoH3 units)
  and HP per turn in the game; `stationary` covers the Stuart's repair. Long War Veterans also grant XP (`add_xp`).
- The importer now skips a battlegroup upgrade from another faction's tree: the Afrikakorps Medical Supplements had been
  listed on 40 US and British squads.
- A new ⚙ Upgrades row in the menu, and one detail line per effect before buying. Weapon names for the new upgrades are
  in `data/i18n`; older kits still show some weapon ids.

Roadmap item 7 (`docs/roadmap.md`). It covers:
- the Panzerbüchse 41 and radio antenna on the 221;
- the Panzer III / StuG gun swap;
- CoH3 squad upgrades;
- global and doctrine upgrades.

## Where things stand

- **Bought today.** 51 upgrades can be bought, all of them weapon kits: one effect, `add_weapon`, read by
  `firingWeapons` (`logic/combat/weapons.js`).
- **Not imported.** CoH3 lists 86 more squad upgrades on our squads. The importer leaves them in each squad's
  `upgrades.pending`, because their effect lives in CoH3's state trees, which the published data does not include
  (`convertUpgrade`: "effect not in CoH3 data (state tree): write by hand").
  - Their cost, limit and requirements *are* in the data.
  - coh3stats has a description of each with the numbers (e.g. "+60 health", "+25% rate of fire").
- **Global upgrades.** CoH3 has about 100 global (player) upgrades: 36 US, 16 Wehrmacht, 40 Afrikakorps and 7
  British. We import only the 9 that a kit or an ability needs as research.
- **Doctrine upgrades.** A doctrine brings units only (SPEC §7, your 2026-12-11 decision). Battlegroup passives such
  as Rapid Training are not built.

## The 86 squad upgrades, sorted

| Group | Count | Examples | What it takes |
| --- | --- | --- | --- |
| A. Already conversions | 21 | Halftrack → Stummel / Quad / 75mm / Medical, M1919 → M2HB, Crusader II → III, Tiger → Tiger Ace, the 2-pdr LRDG truck | Nothing new. Mark them as conversions so they leave `pending`. The 4 US "exchangeable parts" (one halftrack variant to another) become 12 more conversion rows (optional, question 4) |
| B. Mounted machine guns | 14 | .50 cal on the Sherman, Easy 8, Hellcat and Greyhound; MG 42 / MG 34 on the Panzer IV, StuG, Tiger and King Tiger; the M13/40 hull MGs; the Weasel's .30 cal | The vehicle gets one more weapon. CoH3 has the weapon itself (e.g. `w_50cal_sherman_us`) but not the link from the upgrade to it, so I write that link by hand |
| C. Weapon swaps | 10 | **221 Panzerbüchse 41** (MG 34 → anti-tank cannon), Churchill 6-pdr → NA 75 mm, Humber 37 mm, L6/40 flamethrower, Panzerjäger tank buster (2 Panzerbüchse → 1 Panzerschreck), Thompson packages, StG 44 Stormtroopers, Skirmisher, Paratrooper bazookas | A weapon replaces another one, on one or more men or on the vehicle |
| D. Stat upgrades | 14 | Side skirts (4), spotting scopes (2), **221 radio antenna** (reveals enemies in the fog while it stands still), 4×4 Scout Commander, Kettenkrad cables (capture speed), Long War Veterans (more XP), Commando bolster (+2 men), M13/40 Advanced Munitions (+20 % penetration), Semovente barrages, Sniper spotting gear, Medical Supplements (heals out of combat) | A stat changes while the unit has the upgrade |
| E. Packages that open abilities | 19 | Scout utility package (rifle grenade), Stuart survival package (smoke), Canadian 2-inch mortar, Tulip rockets: their abilities are already in the data and already require the upgrade | 4 of the 19 work as soon as the upgrade can be bought. The other 15 open CoH3 abilities we don't have (hull-down, Borgward charge, recon mode, commander auras), or give engineers the mine detector they already carry for free (SPEC §5, 2026-12-11). These stay pending |
| F. Out | 8 | The six Torch hero perk picks (`torch_*_dummy`), Wehrmacht camouflage netting (no stealth system), Marking Fire (no mark debuff) | Not built |

Groups B, C and D (38 upgrades) plus the 4 working packages of E come to 42 new upgrades you can buy.

## How it works (the upgrade-effects system)

There is no new logic folder. Each effect is read by the system that already owns that stat.

**1. Data**
- A new hand-written file, `data/rules/upgrades.json`, with its schema and an entry in the index. It gives the effects of each CoH3
  upgrade whose effect is not in the published data.
- Each entry cites its coh3stats description. Example:
  `"radio_armored_car_ger": { "effects": [{ "type": "reveal", … }], "source": "coh3stats: Radio Antenna" }`.
- The importer reads it in the same way it reads `roster.json`. Cost, limit, requirements and build time still come from CoH3.
- The upgrade then lands in `data/base` like any kit, so `data/base` stays importer output only.

**2. Effect types**
- `add_weapon { weapon, num? }`
  - Today it is a kit that replaces one man's main weapon. `num` (a count, or `all`) covers the Thompson, StG 44,
    Skirmisher and bazooka packages.
  - On a vehicle it adds the weapon as one more mount (group B).
- `replace_weapon { from, to, num? }`: the weapon `from` is removed, and `num` men get `to`. The 221: its MG 34 becomes
  the Panzerbüchse 41.
- `modify { key: value }`: the same keys veterancy uses (`hp_add`, `sight_add`, `detection_add`,
  `weapon_penetration`, `capture_rate` …), plus three new ones:
  - `armor` (side skirts);
  - `xp_gain` (Long War Veterans);
  - `barrage_range` (Semovente).
- `add_members { num }`: the Commando bolster. The men join at once, at full HP. In CoH3 the squad does not refill
  itself; in ours the two men arrive with the upgrade.
- `reveal { radius }`: the 221 radio and the 4×4 Scout Commander. While the unit did not move, enemies within the radius
  are shown at the start of its turn. This sets the vision system's existing `revealedUntil` timer on them, the same
  timer that shows a unit after it fires.
- `heal { amount }`: Medical Supplements. Out of combat, the unit heals at the start of its turn, using the existing
  `healedMembers`.

**3. Who reads each effect**
- Weapons: `firingWeapons` (combat), which already reads `add_weapon`.
- Stats: `rankMods` (`logic/status/xp.js`) becomes `unitMods`, which multiplies veterancy and upgrade `modify` effects
  together. Its 13 readers (attack, sight, movement, capture, build, skills) change one name. I keep it in status,
  because a separate upgrades folder would have to import status, and status would have to import it back.
- Members: `addUpgrade` (combat).
- Reveal and heal: the turn-start handlers that already reveal and heal.

**4. Buying an upgrade**
- `validateUpgrade` and the Upgrade command stay as they are. Like kits, an upgrade is fitted at once: CoH3's build time
  is still not modelled.
- In the action menu, weapon kits stay under "weapons". Groups B–E go under a new "upgrades" row.
- Names and descriptions go in `data/i18n` (Korean and English), as `upgrade.<id>.name` / `.desc`.

**5. What you see**
- 3D model work is paused, so a pintle gun or side skirts are not drawn on the vehicles.
- The unit card already lists the upgrades a unit has bought.
- Infantry swaps (Thompsons, StG 44, bazookas) do show. The soldier models read the kits themselves
  (`memberWeapons`, `presentation/models/squad.js`), so they get the same `num` and `replace_weapon` change.

**6. The AI**
The AI does not buy kits today, and it won't buy these either. That would be a separate step.

## Build steps

1. **Data and import:**
   - `upgrades.json`, its schema and index entry;
   - the importer path;
   - groups A–C and the 4 working packages of E;
   - Korean and English names;
   - `npm run build:data`.
2. **Logic:**
   - `add_weapon` with `num` and on vehicles;
   - `replace_weapon`;
   - `unitMods`;
   - the three new modify keys;
   - `add_members`, `reveal` and `heal`;
   - one Node test per effect;
   - each apply test ends with `assertOwnsOnly`.
3. **Menu, models, browser check:**
   - the upgrades row in the action menu;
   - `memberWeapons` follows `num` and `replace_weapon`;
   - a browser check: a 221 buying the Panzerbüchse and radio, a Sherman buying the .50 cal, a Greyhound buying side
     skirts;
   - a before/after sheet.
4. **Docs:**
   - SPEC §7 (the upgrade lines; the conversions line if question 2 is yes);
   - CHANGELOG;
   - roadmap item 7;
   - the feature-gap and handover lines;
   - the READMEs.

## Questions for you

1. **Doctrine upgrades.** SPEC says a doctrine brings units only (your 2026-12-11 decision), so battlegroup passive
   upgrades such as Rapid Training or Lessons of Chouigui stay out. The squad upgrades CoH3 ties to a battlegroup
   (side skirts, Long War Veterans) are base here, like kits. Keep it that way? *Recommended: yes.*
2. **Panzer III / StuG gun swap.** CoH3 itself has separate squads for these: Panzer III 37 mm, 50 mm L and 75 mm,
   and StuG III D (short gun) and StuG III G (long gun). All of them are already in our roster. The simplest swap is a
   **conversion** between them (37 → 50 L → 75, StuG short ↔ long), at CoH3's upgrade cost. SPEC §7 says today that
   the gun swap is "not a conversion"; that line would change. *Recommended: make it a conversion.*
3. **Global upgrades** (the ~100 player upgrades: tungsten cores, improved vehicle machine guns, vehicle self-repair…).
   Most of them are battlegroup tree nodes, and their effects are also missing from the data. They would reuse the same
   effects, applied to every matching unit of the side once researched. That is a large data job, so it would get its
   own plan after this one. *Recommended: a later plan.*
4. **US halftrack exchangeable parts** (one variant to another, e.g. Quad → Medical): add the 12 conversions?
   *Recommended: yes; data only.*

## Not in this plan

- Build time for upgrades.
- The AI buying upgrades.
- Drawing upgrades on the models (3D work is paused).
- The abilities the 15 packages of group E would open.
- Camouflage, marking and the hero perk picks.
- Global research effects (question 3).
