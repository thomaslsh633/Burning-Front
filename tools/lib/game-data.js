// The game data the rules read (src/logic), from disk: the same file list the browser loads (services/data gameFiles).
// Shared by tests (tests/helpers/game-data.js) and tools that run the rules engine (tools/greybox).
import fs from 'node:fs';
import path from 'node:path';
import { gameFiles, assembleGameData } from '../../src/services/data/index.js';

/** root: repo root → { units, balance, rules, maps, missions } (not frozen). */
export function loadGameData(root) {
  const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const all = dir => { const d = path.join(root, dir); return fs.existsSync(d) ? Object.fromEntries(fs.readdirSync(d).filter(f => f.endsWith('.json') && f !== 'index.json')
    .map(f => [path.basename(f, '.json'), read(`${dir}/${f}`)])) : {}; };   // index.json lists them for the menus
  return assembleGameData(Object.fromEntries(gameFiles().map(f => [f, read(f)])), all('data/generated/maps'), all('data/generated/missions'));
}
