# src/logic/combat/

**Layer 2 — Game Logic** — Attack resolution as formulas.

## Owns
- bands, hit chance, penetration chance, damage, persons reached
- suppression amounts, counter fire, overwatch fire (MG teams only), critical rolls (applied by logic/lifecycle)
- indirect fire, scatter, AoE falloff
- attack preview (same formulas as resolve)
- veterancy in combat: rank accuracy, damage (× and +), received damage, suppression, penetration, armour, scatter, splash
  members and range (`weaponRange`); the HP a rank-up adds (`raiseRankHp`)

## Public API (exported from `index.js`)
- `band`, `armorFace`, `penChance`, `splashFactor`, `targetMods`, `hitChance`, `wholeDamage` — done
- `firingWeapons(unit, data)`, `weaponReach(state, data, unit, weapon, hex)`, `weaponRange(unit, weapon, data)` (veteran range) — done;
  upgrades (2026-12-28): kits arm `members` men, a vehicle mounts an upgrade's weapon as one more weapon, `replace_weapon` swaps one
- `addUpgrade(state, unitId, upgradeId, data)` — fits a bought upgrade: writes `upgrades`, raises living men's HP by the HP it adds,
  adds the men it adds (`add_members`) at full HP
- `canAttack`, `volleyModel`, `previewAttack`, `resolveAttack` (direct and indirect fire) — done; counter fire and overwatch fire use `resolveAttack` (who may react: `logic/turn`); barrages and blind fire follow with `skills`
- `blindWeapons`, `canAttackHex`, `blindTargets` (route `AttackHex`: indirect fire at an unseen hex, `resolveAttack` with `use { hex, own, blind }`: ammo spent, accuracy ÷ fog multipliers, spread + 1; SPEC §5) — done 2026-12-11
- `setMembers` (crew changes: abandon, recrew) — done (D2-7); a crew without its towed gun fires its own small arms
- `raiseRankHp(state, unitId, fromRank, data)` — each living member gains the rise in its full HP after a rank-up (2026-12-10)

## May import
- `logic/*` only (other systems through their `index.js`)

## Must not
- hard-code a number a designer would tune (it comes from data/balance)
