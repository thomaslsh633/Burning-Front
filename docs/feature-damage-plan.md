# Weapons against sandbags, wire and buildings: plan (2026-12-27)

**Done 2026-12-27:** as planned. The re-import only added `vs_target` entries (33 base files, nothing removed). Two old
terrain tests now expect an 81 mm shell to do 0.6 of its damage to a house.

CoH3 gives many weapons a damage multiplier for the kind of object they hit. The importer drops three of these kinds,
because they are not in the vocab (`docs/handover.md` §5): `sandbag`, `barbed_wire` and `ambient_building`. Map
damage (`src/logic/terrain/durability.js`) also ignores the kinds it does keep, such as `building`. As a result, a
grenade does no more to a sandbag wall than a tank shell of the same damage would. In CoH3, grenades are how
infantry clears sandbags and wire.

**What CoH3 gives** (48 weapons in the game):

| Kind | Weapons | Multipliers |
| --- | ---: | --- |
| `sandbag` | 46 | hand grenades × 3.75 (bundle × 4), rifle grenades × 2.5, the rest × 1 |
| `barbed_wire` | 46 | grenades × 2.5, the rest × 1 |
| `ambient_building` (map buildings) | 22 | mortars × 0.6, AVRE and Sturmtiger × 3, Borgward charge × 2.5 |
| `building` (HQ, production) | already imported | e.g. grenades × 0.75 |

**Steps**
1. Add the three kinds to the vocab's `unit_tags` list. Then re-import the four factions, so the weapons keep them in
   `vs_target`.
2. Each map feature names its CoH3 kind with a new `coh3_target` key in `data/rules/terrain.json` (schema updated):

   | Feature | `coh3_target` |
   | --- | --- |
   | `sandbag_row` | `sandbag` |
   | `wire` | `barbed_wire` |
   | small house, house, large house, church | `ambient_building` |
   | HQ, production buildings | `building` |

   Walls, hedges, fences, the bridge, hex objects and wrecks have no key, so they stay × 1. Sandbags and wire that
   units build with Fortify use the same features, so the multipliers apply to them too.
3. `durability.js`: the damage a feature takes is multiplied by the weapon's `vs_target` damage for that kind. The
   penetration multiplier applies before the armour check.

**Check**
- Durability tests: a grenade breaks a sandbag segment in fewer hits than the same damage with no multiplier, a
  mortar does 0.6 of its damage to a house, and a wall is unchanged.
- A data test: a known grenade keeps its CoH3 `sandbag` 3.75 after the import.
- `npm run build:data`, `npm run check` and `npm test`.
- The sheet: hits needed to break a sandbag segment, a wire segment and a house, before and after. It compares a hand
  grenade, a rifle grenade, an 81 mm mortar, a tank gun and the AVRE.

**Docs:** the SPEC §10 "Map features" line, the CHANGELOG, and `docs/handover.md` §5 (the open item is removed).

**Left out:** CoH3's `mine` multiplier (shooting mines to clear them is not modelled), and accuracy multipliers
(features are hit by the shot that misses the unit, not aimed at).
