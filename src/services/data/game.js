// The game data the rules read, from data/generated and data/balance / data/rules. One list of files for every loader:
// the browser fetches them (app), tools and tests read them from disk (tools/lib/game-data.js).
import { indexUnits } from './units.js';

// fire-rate.json is import-time only (tools/lib/config.js): the game never reads it, so it is not shipped.
export const BALANCE_FILES = ['scale', 'indirect', 'ammo', 'movement', 'vision', 'combat', 'status', 'crew', 'turn', 'economy', 'fortify', 'victory', 'ai', 'veterancy'];
export const RULE_FILES = ['vocab', 'roster', 'weapon-flags', 'status-flags', 'terrain', 'production', 'conversions', 'research', 'doctrines'];

/** Art files: vehicle models, the figure and its body, clothes, poses, small arms and who wears what (presentation/models). */
const ART_FILES = ['models', 'figure/male', 'body', 'outfits', 'patterns', 'poses', 'small-arms', 'infantry', 'terrain'].map(n => `data/art/${n}.json`);

/** Paths (relative to the repo root) of every file the game reads, besides the compiled maps. */
export const gameFiles = () => ['data/generated/units.json', 'data/generated/power.json', 'data/generated/upgrade-power.json', ...ART_FILES, ...BALANCE_FILES.map(n => `data/balance/${n}.json`), ...RULE_FILES.map(n => `data/rules/${n}.json`)];

/**
 * Local-only figures (docs/infantry-art-plan.md §1): data/art/local/ is git-ignored and never published. Its index lists
 * each base's variants (one figure file each: a captured soldier) and each face pool's variants; an outfit with `base`
 * and `faces` dresses its men on those bodies and faces when they are present, on the committed figure otherwise. The game loads them when they exist (app/boot.js); tests and tools never do.
 */
export const LOCAL_FIGURES = 'data/art/local';

/**
 * files: { path: parsed json } (gameFiles()), maps / missions: { id: compiled }, local: { figures: { <variant>: figure }, bases: { <base>: [variant] }, faces: { <pool>: [variant] } }
 * → { units, power, upgradePower, art, balance, rules, maps, missions }. art.wardrobe.fit_girth is the committed figure's girth: gear
 * and headgear are authored on it and fitted to any other figure by the difference (garment.js, gear.js).
 */
export function assembleGameData(files, maps, missions = {}, local = {}) {
  const pick = (dir, names) => Object.fromEntries(names.map(n => [n.replace('-', '_'), files[`data/${dir}/${n}.json`]]));
  return { units: indexUnits(files['data/generated/units.json']).units, power: files['data/generated/power.json'].squads, upgradePower: files['data/generated/upgrade-power.json'].squads, art: { ...files['data/art/models.json'], figure: files['data/art/figure/male.json'], figures: local.figures ?? {}, bases: local.bases ?? {}, faces: local.faces ?? {}, look: files['data/art/body.json'], wardrobe: { ...files['data/art/outfits.json'], patterns: files['data/art/patterns.json'].patterns, fit_girth: files['data/art/figure/male.json'].girth }, poses: files['data/art/poses.json'], arms: files['data/art/small-arms.json'], infantry: files['data/art/infantry.json'], terrain: files['data/art/terrain.json'] }, balance: pick('balance', BALANCE_FILES), rules: pick('rules', RULE_FILES), maps, missions };
}
