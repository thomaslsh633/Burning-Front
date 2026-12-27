# Machine guns and mortars left on the ground: plan (2026-12-27)

**Done 2026-12-27:** as planned, with four changes found while building it. There are 10 weapon entities, not 13 (several
squads share one, e.g. both MG 42 teams). The entity category `weapons` has its own word list (`entity_category`): squads
keep `unit_category`. A dropped weapon is drawn set up, not packed: the packed form is a shoulder load that floats 9–20 cm
or more above the ground, and the mortar's bomb hangs over the muzzle; mesh.js builds a `left` form without what the
crew holds. `recrew` reads the capture blueprint from the old blueprint, not from the members, which also fixes a crash
when a gun is captured as another faction's version through the command (a US pack howitzer taken by the British).

SPEC §10 says a team weapon whose crew dies stays on its hex, decrewed, for any side to recrew or destroy (CoH3). Towed
guns do this already. Machine guns and mortars do not: they vanish with their crew (`docs/handover.md` §5). The reason is
in the importer. It keeps no entity for a carried weapon: the crew "carries" it, so nothing is left when the crew dies.

CoH3 does have that entity. Each machine-gun and mortar squad's loadout lists one weapon entity beside the crew
(`w_mg42_hmg_ger` for the MG 42), with its own HP and recrew table. This plan imports it and leaves it on the hex when
the crew dies.

**What CoH3 says** (16 squads, 10 weapon entities, `data/source/coh3`):

| | |
| --- | --- |
| HP | 180, every one |
| Armour | 60 on every side; target size 20 |
| Wreck | none |
| Men to recrew (`min_capture_crew_size`) | machine gun 1, mortar 2 |
| Captured as | mostly its own blueprint. The DAK mortar becomes the Wehrmacht mortar for every side. A Vickers or British mortar taken by a non-British side becomes its `_recrew_uk` blueprint |
| Abandon by order | allowed for all but the DAK MG 34 |

**Rules** (recommended defaults, for you to confirm):

| Question | Proposal |
| --- | --- |
| When | The last man of a machine-gun or mortar team dies while the team stands on the map |
| What stays | The weapon on its hex, decrewed and ownerless, keeping the team's facing, set-up state and ammo, as a towed gun does |
| How tough | CoH3's 180 HP and armour 60. Rifles and machine guns barely hurt it, anti-tank and tank guns destroy it in one or two hits, and mortar shells wear it down |
| Destroyed | Removed; no wreck (CoH3) |
| Recrew | As for towed guns: an infantry squad on or next to its hex spends its action. A squad gives 1 man (machine gun) or 2 (mortar), its last ones, and keeps the rest. A gun crew that has lost its gun gives all its men. The team comes back on the squad's side as the blueprint CoH3 names (table above), packed |
| Inside a building or vehicle | The weapon is lost with its crew: there is no hex to leave it on |
| Computer player | It already goes for crewless guns it sees nearby and recrews them; dropped weapons join that list with no AI change |

**Steps**
1. Importer (`tools/import-coh3`): import each carried weapon's CoH3 entity as a unit-entity record (HP, armour, target
   size, recrew table) in a new entity category, `weapons`. Its own profile requires a recrew table and forbids move,
   sight and weapons, because a weapon on the ground does none of those. The squad gets `team_weapon.carried_entity`.
   Re-run the import for the four factions, then `npm run build:data`. Update the profile, the squad schema and the
   data-link check to match.
2. `logic/lifecycle`: when the crew dies, `checkDeaths` adds the weapon to the unit's members at full HP (through
   combat's `setMembers`, the owner of members) and makes the unit decrewed. When the weapon is destroyed, no wreck is
   placed. Recrew accepts a dropped weapon: the new crew carries it again, as the blueprint expects.
3. Presentation:
   - the soldier table skips `w_` entities, as it already skips `tw_` guns; without that, drawing a weapon with no side
     throws;
   - a packed weapon with no living man to carry it is drawn on the ground. Today it would vanish with its carrier.

**Check**
- Logic tests:
  - an MG 42 whose crew dies is left decrewed and ownerless, with 180 HP;
  - rifles barely hurt it, a PaK 38 destroys it, and it leaves no wreck;
  - a team killed inside a building leaves nothing;
  - a US rifle squad recrews the MG 42 and gets a one-man team on the US side that fires;
  - a mortar takes 2 men, and a Vickers captured by the Germans becomes `hmg_vickers_recrew_uk`;
  - the AI's crewless-gun list includes a dropped weapon.
- Data: 10 new entity records and 16 squads with `carried_entity`, and no other change in `data/base`.
- `npm run check` and `npm test`.
- The sheet: an MG 42 team and a mortar team before and after their crews die (the weapon on the ground, the fallen
  men around it), then the MG 42 recrewed by a US squad, rendered.

**Docs:** SPEC §10 (the carried-weapon lines; recrew takes 1–3 men), `docs/unit-state.md` §5.5 and §6, the lifecycle
README, the CHANGELOG, `docs/handover.md` §5 and `docs/roadmap.md` (item 1 done).

**Left out:**
- Abandoning a carried weapon by order (CoH3 allows it for all but the MG 34). It is a separate change, made on request.
- The dropped weapon's damage is forgotten once a crew carries it again. Dropped a second time, it is back at 180 HP.
- The dropped weapon has no side, so it is drawn in the default paint, as a crewless towed gun is.
