// Doctrine choice stays small (2026-12-11, user): 4 to 6 per faction, and every doctrine unit has one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../helpers/game-data.js';

test('each faction offers 4 to 6 doctrines; every doctrine-unlocked squad belongs to one', () => {
  const { rules } = gameData();
  for (const [f, docs] of Object.entries(rules.doctrines.factions)) {
    const n = Object.keys(docs).length;
    assert.ok(n >= 4 && n <= 6, `${f}: ${n} doctrines`);
    const inDoc = new Set(Object.values(docs).flatMap(d => d.units));
    for (const b of Object.values(rules.production.factions[f].buildings)) for (const id of b.doctrine) assert.ok(inDoc.has(id), `${f}: ${id} in no doctrine`);
  }
});
