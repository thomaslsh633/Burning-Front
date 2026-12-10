// Veterancy gain per class (D6, 2026-12-10): how much stronger rank 3 makes a class's `tested` squads (data/balance/veterancy.json).
// gain = rank-3 power per cost with the class effects ÷ rank 3 without them (√(fire × life), the power table's duels: the
// squad ranked, the references green), on the side (infantry or armour) the squad is stronger against. Both sides are at
// rank 3 so abilities CoH3 unlocks at a rank (a mortar pit's) count in neither: the gain is the class effects alone. tests/data/veterancy.test.js checks
// every class's mean gain against power_gain, and that this file was written from the current table.
//
// usage: node tools/greybox/veterancy.js [seeds] [class …]   → data/generated/veterancy-gain.json (the other classes kept)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGameData } from '../lib/game-data.js';
import { powerTable } from './report.js';
import { r2 } from '../lib/coh3.js';

/** One squad's rank-3 gain. */
export function gainOf(data, id, criteria, seeds) {
  const opts = rank => ({ seeds, maxTurns: criteria.max_turns, pinWeight: criteria.power.pin_weight, references: criteria.power.references, rank });
  const plain = { ...data, balance: { ...data.balance, veterancy: { ...data.balance.veterancy, classes: data.balance.veterancy.classes.map(c => ({ ...c, ranks: [{}, {}, {}] })) } } };
  const [p0, p3] = [plain, data].map(d => powerTable(d, { targets: criteria.targets, rows: [{ id }] }, opts(3))[id]);
  const score = (p, k) => Math.sqrt(p.fire[k] * p.life[k]);
  const side = score(p0, 'infantry') >= score(p0, 'armour') ? 'infantry' : 'armour';
  return { side, gain: r2(score(p3, side) / score(p0, side)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const seeds = Number(process.argv[2] ?? 40), only = process.argv.slice(3);
  const data = loadGameData(root), criteria = JSON.parse(fs.readFileSync(path.join(root, 'data/balance/greybox.json'), 'utf8'));
  const out = path.join(root, 'data/generated/veterancy-gain.json');
  const old = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).classes : {};
  const classes = {};
  for (const c of data.balance.veterancy.classes) {
    if (only.length && !only.includes(c.id)) { if (old[c.id]) classes[c.id] = old[c.id]; continue; }
    if (!c.tested.length) continue;
    const squads = Object.fromEntries(c.tested.map(id => [id, gainOf(data, id, criteria, seeds)]));
    classes[c.id] = { ranks: c.ranks, squads, gain: r2(Object.values(squads).reduce((a, s) => a + s.gain, 0) / c.tested.length) };
    console.log(c.id.padEnd(20), classes[c.id].gain, Object.entries(squads).map(([id, s]) => `${id} ${s.gain} (${s.side})`).join(', '));
  }
  fs.writeFileSync(out, `${JSON.stringify({ about: `Rank-3 power per cost with ÷ without the class effects, for each veterancy class's tested squads (tools/greybox/veterancy.js ${seeds}; never hand-edited). ranks: the class effects it was measured with.`, classes }, null, 1)}\n`);
}
