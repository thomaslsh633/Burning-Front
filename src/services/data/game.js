// The game data the rules read, from data/generated and data/balance / data/rules. One list of files for every loader:
// the browser fetches them (app), tools and tests read them from disk (tools/lib/game-data.js).
import { indexUnits } from './units.js';

// fire-rate.json is import-time only (tools/lib/config.js): the game never reads it, so it is not shipped.
export const BALANCE_FILES = ['scale', 'indirect', 'ammo', 'movement', 'vision', 'combat', 'status', 'crew', 'turn', 'economy', 'fortify', 'victory', 'ai', 'veterancy'];
export const RULE_FILES = ['vocab', 'roster', 'weapon-flags', 'status-flags', 'terrain', 'production', 'conversions', 'research', 'doctrines'];

/** Art files: vehicle models, the figure and its body, clothes, poses, small arms and who wears what (presentation/models). */
const ART_FILES = ['models', 'figure/male', 'body', 'outfits', 'patterns', 'poses', 'small-arms', 'infantry'].map(n => `data/art/${n}.json`);

/** Paths (relative to the repo root) of every file the game reads, besides the compiled maps. */
export const gameFiles = () => ['data/generated/units.json', 'data/generated/power.json', ...ART_FILES, ...BALANCE_FILES.map(n => `data/balance/${n}.json`), ...RULE_FILES.map(n => `data/rules/${n}.json`)];

/** files: { path: parsed json } (gameFiles()), maps / missions: { id: compiled } → { units, power, art, balance, rules, maps, missions } */
export function assembleGameData(files, maps, missions = {}) {
  const pick = (dir, names) => Object.fromEntries(names.map(n => [n.replace('-', '_'), files[`data/${dir}/${n}.json`]]));
  return { units: indexUnits(files['data/generated/units.json']).units, power: files['data/generated/power.json'].squads, art: { ...files['data/art/models.json'], figure: files['data/art/figure/male.json'], look: files['data/art/body.json'], wardrobe: { ...files['data/art/outfits.json'], patterns: files['data/art/patterns.json'].patterns }, poses: files['data/art/poses.json'], arms: files['data/art/small-arms.json'], infantry: files['data/art/infantry.json'] }, balance: pick('balance', BALANCE_FILES), rules: pick('rules', RULE_FILES), maps, missions };
}
