# Structure models plan (2026-12-26, draft for the user's review)

25 of the 42 unit structures (kind `structure`) are still drawn as discs. This plan groups them by the model they need,
says what can be reused, and orders the work. Look only: no rule changes (`src/presentation/models/`, `data/art/`).

Rules, as for the vehicles (`docs/vehicle-references.md`): every new model is built in code from published data; the user
reviews each reference before it is used, and reference files stay outside the repository; no CoH3 meshes, textures or
screenshots; generated textures only; no part in the air; the one human scale (× 1.5). Each batch ends with a before /
after sheet and the user's approval.

## 1. Where they are now

- Drawn (S7 batch 3): 11 gun emplacements as their gun in a pit with its crew, 6 fighting positions as a pit; structure
  batches 1 and 2 (2026-12-26) added 4 MG nests and the Obice, so 20 structures remain discs; batch 3 (2026-12-27) the
  8 German bunkers, so 12 remain; batch 4 (2026-12-27) the 5 British howitzer emplacements, so 7 remain; batch 5 (2026-12-27) the 2 turrets, so 5 remain; batch 6 (2026-12-27) the 5 small works, so none remain.
- On a map today: only the MG 42 bunker (`skirmish`, twice). The rest reach play later:
  - engineer build lists (the build menu, `logic/build`, is not built yet): bunker, command bunker, Luftwaffe relay point
    and Pantherturm (German pioneers); the Tourelle and the partisan tunnel (US engineers, riflemen, scouts);
  - HQ base defences (not spawned yet), bunker upgrades (MG, AT, mortar) and battlegroup abilities (howitzer pits,
    Siege Camp, Hardpoint, dead drop);
  - Campaign 1 missions (paused): the Tobruk garrison's 25-pdr pits and Vickers posts, the Axis heavy artillery, DAK nests.

## 2. Inventory, by the model each needs

| Group | Structures (squad ids) | Weapon | Proposed look | Reuse | Reference needed |
| --- | --- | --- | --- | --- | --- |
| A. German field bunker (8) | `bunker_ger`, `bunker_command_ger`, `hmg_mg42_bunker_ger`, `base_defense_ger`, `anti_tank_bunker_ger`, `mortar_bunker_ger`, `mortar_bunker_autobuild_ger` (Siege Camp), `luftwaffe_relay_point_ger` | none / none / MG 42 / MG 42 / 75 mm AT gun / 81 mm mortar / 81 mm mortar / none | one small field bunker (timber, earth and concrete, roof about 1.2 m above the ground), its opening toward the unit's facing; variants: an MG slit, a PaK embrasure, a mortar pit beside it, a command antenna, a radio mast | MG 42, PaK 40, GrW 34 models; the S7 sandbags | one German field bunker type (scale drawing or plan and section) |
| B. MG nests (4) | `base_defense_uk`, `base_defense_africa_uk` (Vickers), `base_defense_ak`, `hmg_bunker_ak` (HMG Nest; MG 34) | MG | B1: the gun and its crew in the sandbag pit, as `base_defense_us` and `hmg_nest_africa_uk` already are; B2: a dry-stone sangar ring instead of sandbags (desert posts where the ground is too hard to dig) | Vickers, MG 34 models and crews | B1 none; B2 photos of a sangar |
| C. Turrets on a base (2) | `pantherturm_emplacement_ger`, `tourelle_emplacement_us` | 75 mm / 75 mm | the turret on a low concrete or steel-box base, turning with the unit's facing like a vehicle turret | Panther Ausf. A turret (`panther_a`); for the Tourelle the 75 mm Sherman or M8 Scott turret, if that is its basis | the Pantherturm's base; the Tourelle's real basis (its CoH3 name only: not identified yet) |
| D. Howitzer pits (6) | `howitzer_obice_210_ger`; `howitzer_25pdr_uk`, `howitzer_25pdr_africa_uk`, `howitzer_base_25pdr_africa_uk`; `howitzer_bl_5_5_uk`, `howitzer_bl_5_5_africa_uk` | howitzers (barrage) | the gun set up in its pit with its crew, as the batch 3 emplacements; the 25-pdr on its round firing platform | v214 `buildObice210` (traced from an illustration, v122/v123; `legacy/js/0410_…`), ported like the other v214 guns | none for the Obice; scale drawings and published data for the QF 25-pdr and the BL 5.5-inch (new team weapon models) |
| E. Small works (5) | `point_fortification_20mm_aa_ak` (Hardpoint), `partisan_tunnel_us`, `partisan_tunnel_constructed_us`, `partisan_tunnel_main_us`, `dead_drop_rendezvous_uk` | none | Hardpoint: a sandbag-and-stone strongpoint (the Flak 38 inside once its 20 mm AA is in); tunnels: a timber-framed dug entrance with its spoil, the network's main one larger; dead drop: crates and jerrycans under a camouflage net | Flak 38 model; T4 props (crate, drum) | photos for the look only |

## 3. Batches

1. **B1, data only (4):** the base defences and the DAK HMG nest as MG nests (`emplacements` entries, as batch 3). No
   new model, no reference. (B2 stone sangars can come later.) Done 2026-12-26: the British base defences man a Vickers
   (`crew_hmg_uk`, `crew_hmg_africa_uk`), the Afrikakorps base defence and HMG nest an MG 34 (`crew_hmg_mg34_ak`).
2. **D1, the Obice (1):** port v214's Obice da 210/22 as a team weapon model, its emplacement in a pit. No reference:
   the v214 model is reused. Done 2026-12-26: ported unchanged (`obice210`, vertices equal v214's), manned by four of
   v214's six crew spots (four men work a howitzer), dressed as the leIG crew; an emplacement's gun only (`squads` [],
   no `packed` slots). Its spade blades are dug in; its trails and front wheels leave the ring, and its barrel, at 20°,
   reaches about 7 m from its hex centre: in play it holds one hex until large emplacements (SPEC §6, seven hexes) are
   built.
3. **A, the German field bunker (8):** after the user picks the bunker reference. First because the MG 42 bunker is
   the only disc on a map today. Done 2026-12-27 (the Tobruk family, A1): six models built in code
   (`emplacements.js`, model class `structure`), each a hull drawn on its hex centre: the Vf 58c Ringstand bare (bunker),
   with an MG 42 on its ring rail and its gunner (MG 42 bunker, German base defence), with a periscope and frame aerial
   (command bunker), with a 9 m crank mast on guy ropes (Luftwaffe relay point); the mortar Tobruk with a GrW 34 and two
   crew (mortar bunker, Siege Camp); a PaK 40 behind a concrete parapet with Type 630's embrasure and two crew (anti-tank
   bunker; no room in one hex for the 58c beside it). The pits are drawn only as deep as the map's 35° view sees past the
   roof's nearest edge, and the men in them are cut at that floor.
4. **D2, the 25-pdr and BL 5.5-inch (5):** two new gun models after their references; then their pits. Needed for
   Campaign 1 (Tobruk artillery).
   Done 2026-12-27: two team weapon models built from published data (`g25pdr` on its No. 1 platform, `bl55`), drawn
   by the five emplacements in gun pits, four Royal Artillery gunners on each.
5. **C, turrets (2):** the Pantherturm, and the Tourelle once its basis is known. Done 2026-12-27: the Pantherturm as
   option (b), the `panther_a` turret on its ring in an octagonal concrete roof; the Tourelle de 75 mm R mle 1905 raised,
   in its collar and the fort's round roof; each a model of class `structure` with a `pivot`, its turret turning on its own.
6. **E, small works (5).** Done 2026-12-27: the Hardpoint (the Sd.Kfz. 7/1's Flakvierling 38 in a sangar of dry stone
   and sandbags), the Tunnel Hideout (both forms) and the Tunnel Network (a plank collar round a dug entrance, its spoil
   heap) and the Dead Drop Rendezvous (stores under a camouflage net), each a model of class `structure`.

References for batches 3–6, for the user's review: `docs/structure-references.md` (2026-12-27). It recommends the
Tobruk family for the German bunkers (the only dimensioned type that fits one hex), names the Tourelle (the French
Tourelle de 75 mm R modèle 1905) and lists the published data of each gun, turret and small work.

## 4. Code

- `data/art/models.json` `emplacements`: gun entries stay `{ model, crew }`; a new form `{ structure, variant }` names a
  code-built mesh from a new `presentation/models/emplacements.js` (like `team-weapons.js`), drawn by `models.draw` as a
  hull; a turret on a base uses the vehicle turret path (pivot, turret frames). `models.schema.json` gets the new form.
- Tests (`tests/presentation/models/`): every model on the ground, nothing below it or in the air; inside its hex at the
  human scale; its opening or gun toward the unit's facing; garrisoned men hidden inside a bunker.
- Docs per batch: models README, art direction, SPEC (§9 line on emplacements), CHANGELOG.

## 5. Questions for the user

1. Start with batches 1 and 2 (no references needed)?
2. B1 sandbag nests now, or wait for B2 stone sangars?
3. Which German field bunker type to draw (one shape, with variants, for all 8)? Candidates:
   `docs/structure-references.md`.
4. What the Tourelle is (which turret, on what base)? Found: `docs/structure-references.md`, batch 5.
5. References for the QF 25-pdr and the BL 5.5-inch: user-supplied, or published scale drawings and data found for the
   user's review? Data found, no free scale drawing: `docs/structure-references.md`, batch 4.
