# Forest fire: plan (2026-12-27)

`docs/handover.md` §5 lists "Forest burning" as the last open map follow-up, and `docs/map-design.md` says "forest burns
later". No rule exists yet. Flame weapons only damage units and buildings; trees ignore them. v214 had no burning terrain
(only a 1.2 s flame effect on the target hex). This plan lets fire take hold in growth on the map.

**Rules** (recommended defaults, for you to confirm):

| Question | Proposal |
| --- | --- |
| What burns | Forest (light, normal, dense), bush, olive grove and vineyard. Each of these objects gets a `burns` entry in `data/rules/terrain.json` that says what it leaves |
| What lights it | Any shot from a flame weapon at such a hex, hit or miss. The flame weapons are those with damage type `flame`: the 11 flamethrowers and the DAK 81 mm incendiary mortar. There is no roll |
| How long | 2 rounds, like smoke (`fire_turns` in a new `data/balance/fire.json`) |
| While it burns | No cover. Sight is blocked: the fire smokes the hex, and the existing smoke rule handles that. No unit may enter. A unit inside at the start of its own turn takes 20 damage per man (infantry and gun crews; vehicles take none), so it should leave |
| Spread | None for now: a fire stays on its hex |
| Afterwards | The fire thins what grew there by one step: dense forest → forest → light forest → bare ground. A bush, olive grove or vineyard burns away. A thinned forest can burn again |
| How it looks | Flames and smoke on the burning hex. The smoke is the existing smoke drawing; the flames loop the flamethrower's flame particles. Afterwards the hex shows the existing lighter trees. No new models |

**Steps**
1. Data: `burns` on the six objects; `data/balance/fire.json` (`fire_turns`, `damage_per_man`) with its schema and
   index entry.
2. `logic/terrain` `fire.js`, beside `smoke.js`. It holds `isBurning` and `ignite`: igniting records the round the
   fire goes out and smokes the hex. When the fire goes out, the object thins. `damageHex` lights a burnable hex when a
   flame weapon hits it.
3. `logic/combat`: a flame weapon's shot at a unit also hits the unit's hex, so the fire reaches `damageHex`. Today
   direct fire hits only the cover edge, and only when it misses.
4. Turn start: units on a burning hex take the damage (deaths as usual), and fires that are out thin their hex.
5. `logic/movement`: a burning hex cannot be entered.
6. Presentation: flames on burning hexes.

**Check**
- Logic tests: a flamethrower lights a forest, but not a road or a house hex. The hex has no cover, blocks sight and
  cannot be entered. A squad inside loses 20 per man at its turn start. After 2 rounds dense forest becomes forest, and
  a bush becomes bare ground. A rifle shot lights nothing.
- `npm run check` and `npm test`.
- The sheet: a flamethrower squad lighting a wood edge, rendered while it burns and after.

**Docs:** SPEC §10 (the rule), the CHANGELOG, and `docs/handover.md` §5 (the open item).

**Left out:** fire spreading to the next hex, fields and buildings catching fire (buildings already take flame damage),
burnt-tree models, and the AI choosing to set fires.
