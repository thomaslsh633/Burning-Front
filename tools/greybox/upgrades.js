// Combat power of each armed squad bare and with each of its upgrades a duel can show (a weapon, a swap, HP, men,
// penetration), from the same run: the computer player buys the upgrade that adds the most power per cost (logic/ai refit,
// docs/ai-upgrades-plan.md). Fire and life as in power.json (report.js powerTable); upgrades are fitted as bought
// (combat.addUpgrade). Upgrades a duel cannot show (sight, capture, XP, healing, abilities) get no row: the AI skips them.
//
// usage: node tools/greybox/upgrades.js [seeds]   → data/generated/upgrade-power.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGameData } from '../lib/game-data.js';
import { powerTable, armedSquads } from './report.js';

const SHOWN_STATS = ['hp', 'weapon_penetration'];
const shown = e => ['add_weapon', 'replace_weapon', 'add_members'].includes(e.type) || (e.type === 'stat' && SHOWN_STATS.includes(e.stat));

/** [{ sbps, upgrade }]: each armed squad's upgrades with an effect a duel shows. */
export function measurablePairs(data) {
  return armedSquads(data).flatMap(sbps => (data.units.sbps[sbps].upgrades?.list || [])
    .filter(up => (data.units.upgrade[up]?.effects || []).some(shown)).map(upgrade => ({ sbps, upgrade })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const seeds = Number(process.argv[2] ?? 100);
  const data = loadGameData(root), criteria = JSON.parse(fs.readFileSync(path.join(root, 'data/balance/greybox.json'), 'utf8'));
  const t0 = Date.now(), pairs = measurablePairs(data), squads = [...new Set(pairs.map(p => p.sbps))];
  const rows = [...squads.map(id => ({ id, key: id })), ...pairs.map(p => ({ id: p.sbps, key: `${p.sbps}:${p.upgrade}`, upgrades: [p.upgrade] }))];
  const power = powerTable(data, { targets: criteria.targets, rows }, { seeds, maxTurns: criteria.max_turns, pinWeight: criteria.power.pin_weight, references: criteria.power.references });
  const out = Object.fromEntries(squads.map(id => [id, { base: power[id],
    upgrades: Object.fromEntries(pairs.filter(p => p.sbps === id).map(p => [p.upgrade, power[`${id}:${p.upgrade}`]])) }]));
  fs.writeFileSync(path.join(root, 'data/generated/upgrade-power.json'), `${JSON.stringify({ about: `Combat power of armed squads bare and with each upgrade a duel shows, from one run (tools/greybox/upgrades.js ${seeds}; never hand-edited): fire and life as in power.json. The computer player buys upgrades by the power they add per cost (logic/ai refit).`, squads: out }, null, 1)}\n`);
  console.log(`upgrade power: ${pairs.length} pairs on ${squads.length} squads, ${(Date.now() - t0) / 1000 | 0} s`);
}
