// Weapon kits compared across factions (D6, 2026-12-10): power per cost of a squad with its kit (√(fire × life), the power
// table's duels; cost = squad price + kit price, 1:1), for the kit groups in data/balance/greybox.json `classes.kits`.
// tests/data/comparable.test.js checks each group against classes.tolerance and that this file matches the groups.
//
// usage: node tools/greybox/kits.js [seeds]   → data/generated/kit-power.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGameData } from '../lib/game-data.js';
import { powerTable } from './report.js';
import { r2 } from '../lib/coh3.js';

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const seeds = Number(process.argv[2] ?? 100);
  const data = loadGameData(root), criteria = JSON.parse(fs.readFileSync(path.join(root, 'data/balance/greybox.json'), 'utf8'));
  const groups = {};
  for (const [name, g] of Object.entries(criteria.classes.kits)) {
    const rows = Object.entries(g.kits).map(([id, up]) => ({ id, key: `${id}:${up}`, upgrades: [up] }));
    const p = powerTable(data, { targets: criteria.targets, rows }, { seeds, maxTurns: criteria.max_turns, pinWeight: criteria.power.pin_weight, references: criteria.power.references });
    groups[name] = { against: g.against, kits: g.kits, power: Object.fromEntries(rows.map(r => [r.key, p[r.key]])) };
    console.log(name, JSON.stringify(Object.fromEntries(rows.map(r => [r.key, p[r.key].fire[g.against] && r2(Math.sqrt(p[r.key].fire[g.against] * p[r.key].life[g.against]))]))));
  }
  fs.writeFileSync(path.join(root, 'data/generated/kit-power.json'), `${JSON.stringify({ about: `Power of squads with their weapon kits (tools/greybox/kits.js ${seeds}; never hand-edited): fire and life as in power.json, per kit group of data/balance/greybox.json classes.kits.`, groups }, null, 1)}\n`);
}
