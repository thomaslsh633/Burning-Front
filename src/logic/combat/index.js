// logic/combat public API: formulas, weapon selection and reach, attack check / preview / resolve, crew changes.
export { band, armorFace, penChance, splashFactor, targetMods, hitChance, wholeDamage } from './formulas.js';
export { firingWeapons, weaponReach, weaponRange, arcOf } from './weapons.js';
export { canAttack, volleyModel, previewAttack, resolveAttack, canAttackFeature, resolveFeatureAttack, blindWeapons, canAttackHex, blindTargets } from './attack.js';
export { setMembers, addUpgrade, raiseRankHp, mineMembers } from './members.js';
export { isSupplier, suppliesOf, maxAmmo, validateResupply, resupply, restockAtHq } from './supply.js';
