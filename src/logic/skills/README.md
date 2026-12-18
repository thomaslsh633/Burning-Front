# src/logic/skills/

**Layer 2 — Game Logic** — Abilities (SPEC §10).

## Owns
- `cooldowns` (own turns left per ability), who may use which ability now (requirements, cost)
- the ability's weapon as combat fires it (`abilityWeapon`, with its veteran reach `abilityRange`), the veteran price and cooldown (`abilityCost`, `startCooldown`), the hexes a smoke ability covers (`smokeHexes`; terrain stores the smoke)
- delayed barrages on their way: `state.map.changes.strikes` (`isDelayed`, `orderStrike`, `strikesOf`, `clearStrikes`, `strikeUse`, `strikeHexes`; SPEC §5)

## Public API (`index.js`)
- `abilitiesOf`, `abilityWeapon`, `abilityRange`, `useOf`, `isSmoke`, `smokeHexes`, `skillReady`, `validateUseSkill`, `startCooldown`, `tickCooldowns`
  (route `UseSkill`: pay, `steps.fire` with the use — or `steps.orderStrike` for a delayed barrage — cooldown, the action)
- `isDelayed`, `orderStrike`, `strikesOf`, `clearStrikes`, `strikeUse`, `strikeHexes` (turn-start phase `strikes`: `steps.landStrikes`)

## Must not
- resolve hits (combat), pay (economy) or spend the budget (turn): the route sequences them.

## Not built
- buffs, toggles, passives, off-map strikes, forward-observer calls, doctrine choice

## May import
- `logic/*` only (other systems through their `index.js`)
