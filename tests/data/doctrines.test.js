// Doctrine choice stays small (2026-12-11, user): 3 to 6 per faction (3 for the factions with fewer units), and every doctrine unit has one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../helpers/game-data.js';

test('each faction offers 3 to 6 doctrines; every doctrine-unlocked squad belongs to one', () => {
  const { rules } = gameData();
  for (const [f, docs] of Object.entries(rules.doctrines.factions)) {
    const n = Object.keys(docs).length;
    assert.ok(n >= 3 && n <= 6, `${f}: ${n} doctrines`);
    const inDoc = new Set(Object.values(docs).flatMap(d => d.units));
    for (const b of Object.values(rules.production.factions[f].buildings)) for (const id of b.doctrine) assert.ok(inDoc.has(id), `${f}: ${id} in no doctrine`);
  }
});

test('a doctrine brings units only: no conversion is doctrine-locked; upgrade-only targets are never produced', () => {
  const { rules } = gameData();
  const produced = JSON.stringify(rules.production.factions);
  for (const c of rules.conversions.conversions) {
    assert.notEqual(c.unlock, 'doctrine', `${c.from} → ${c.to}`);
    if (c.upgrade_only) assert.ok(!produced.includes(`"${c.to}"`), `${c.to} produced`);
  }
});
