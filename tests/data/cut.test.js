// Squads cut by design (data/rules/roster.json `cut`) are gone everywhere: unit data, production, doctrines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameData } from '../helpers/game-data.js';

const json = f => JSON.parse(fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'));

test('cut squads are in no unit data, production list or doctrine', () => {
  const cut = Object.keys(json('data/rules/roster.json').cut);
  assert.ok(cut.length);
  const sbps = gameData().units.sbps;
  const lists = JSON.stringify([json('data/rules/production.json').factions, json('data/rules/doctrines.json').factions]);
  for (const id of cut) {
    assert.ok(!sbps[id], `${id} in unit data`);
    assert.ok(!lists.includes(`"${id}"`), `${id} in production or doctrines`);
  }
});
