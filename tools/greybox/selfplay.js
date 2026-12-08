// AI against AI (dev plan D5-4): the computer player (logic/ai) on both sides of skirmish matches — every ordered faction
// pair on each map, a few seeds — and of every mission. Reports finishes, errors and broken invariants, how often the
// side that moves first wins, faction results, mission results, and per squad a cost-weighted win rate (each squad
// counts by its share of its side's spending in that match) and damage dealt per 100 cost: the D6 balance check (no squad
// above a 60 % cost-weighted win rate). Sides start with no units on the map and build their own faction's from the
// buildings, so faction results are not skewed by the map's placements. Sides start with the game's own tickets (victory.json).
// usage: node tools/greybox/selfplay.js [seeds=2] [maps=greybox,test32] [missionSeeds=7] → reports/greybox/selfplay.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGameData } from '../lib/game-data.js';
import { createStore } from '../../src/logic/store/index.js';
import { createMatch, checkUnit } from '../../src/logic/state/index.js';
import { unitValue } from '../../src/logic/status/index.js';
import { aiTurn } from '../../src/logic/ai/index.js';
import { createRng } from '../../src/services/rng/index.js';
import { playMission } from './missions.js';

export const FACTIONS = ['american', 'british', 'german', 'afrika_korps'];

/** One AI-vs-AI skirmish. → { blue, red, map, seed, winner, reason, turns, ms, fielded: { team: { sbps: n } }, damage / taken: { sbps: hp dealt / received }, invariants, error } */
export function selfplayMatch(data, { blue, red, map, seed = 1, tickets = data.balance.victory.tickets, maxTurns = 150 }) {   // the game's own ticket count (SPEC: 350)
  const resources = { manpower: 600, munition: 30, fuel: 40 };
  const state = createMatch({ map: { id: map }, mode: 'capture', order: ['blue', 'red'], rng: seed, units: [], skirmish: true,   // no placed units: each side fields only its own faction's
    teams: { blue: { faction: blue, resources, tickets }, red: { faction: red, resources, tickets } } }, data);
  const store = createStore(state, data, { rngFrom: s => createRng({ state: s }) });
  const fielded = { blue: {}, red: {} }, damage = {}, taken = {}, invariants = [], add = (team, sbps) => { fielded[team][sbps] = (fielded[team][sbps] ?? 0) + 1; };
  for (const u of Object.values(state.units)) if (u.team) add(u.team, u.sbps);
  let shooter = null;
  const prevSbps = {};   // squads removed in the same command still count the damage that killed them
  store.subscribe(s => { for (const u of Object.values(s.units)) prevSbps[u.id] = u.sbps; });   // damage goes to the squad whose Fired event came last (the events of one volley follow it)
  store.subscribe((s, events) => {
    for (const e of events) {
      if (e.type === 'UnitProduced') add(e.team, e.sbps);
      if (e.type === 'Fired') shooter = s.units[e.unit]?.sbps ?? null;
      if (e.type === 'Damaged' && shooter) damage[shooter] = (damage[shooter] ?? 0) + e.amount;
      if (e.type === 'Damaged') { const v = s.units[e.unit]?.sbps ?? prevSbps[e.unit]; if (v) taken[v] = (taken[v] ?? 0) + e.amount; }
    }
  });
  const t0 = Date.now();
  let error = null;
  try {
    store.dispatch({ type: 'StartMatch', side: null });
    while (!store.getState().match.over && store.getState().match.turn <= maxTurns) {
      for (const cmd of aiTurn(store.getState, store.getState().match.side, data)) store.dispatch(cmd);
      for (const u of Object.values(store.getState().units)) for (const bad of checkUnit(u)) invariants.push(`${u.id} ${u.sbps}: ${bad}`);
    }
  } catch (e) { error = `${e.message} @ ${e.stack.split('\n')[1]?.trim()}`; }
  const end = store.getState();
  return { blue, red, map, seed, winner: end.match.over?.winner ?? null, reason: end.match.over?.reason ?? (error ? 'error' : 'turn limit'), turns: end.match.turn,
    ms: Date.now() - t0, fielded, damage, taken, invariants, error };
}

/** Per squad over many matches: matches fielded, cost-weighted win rate (a draw or no result counts half), damage dealt and
 * taken per 100 cost, and the exchange (dealt ÷ taken). */
export function squadStats(results, data) {
  const out = {};
  for (const r of results) for (const team of ['blue', 'red']) {
    const counts = r.fielded[team], spend = id => counts[id] * unitValue({ sbps: id }, data), total = Object.keys(counts).reduce((n, id) => n + spend(id), 0);
    const score = r.winner === team ? 1 : r.winner ? 0 : 0.5;
    for (const id of Object.keys(counts)) {
      const x = (out[id] ??= { matches: 0, weight: 0, won: 0, spent: 0, damage: 0, taken: 0 }), w = total ? spend(id) / total : 0;
      x.matches++; x.weight += w; x.won += w * score; x.spent += spend(id);
    }
  }
  for (const r of results) {
    for (const [id, hp] of Object.entries(r.damage)) if (out[id]) out[id].damage += hp;
    for (const [id, hp] of Object.entries(r.taken ?? {})) if (out[id]) out[id].taken += hp;
  }
  return Object.fromEntries(Object.entries(out).map(([id, x]) => [id, { matches: x.matches, winRate: x.weight ? x.won / x.weight : 0,
    damagePer100: x.spent ? (100 * x.damage) / x.spent : 0, takenPer100: x.spent ? (100 * x.taken) / x.spent : 0, exchange: x.taken ? x.damage / x.taken : 0 }]));
}

const pct = x => `${Math.round(100 * x)} %`;

export function markdown(results, missions, data, args) {
  const errors = [...results, ...missions].filter(r => r.error), broken = [...results, ...missions].filter(r => r.invariants.length);
  const decided = results.filter(r => r.winner), blueWins = decided.filter(r => r.winner === 'blue').length;
  const mirrors = decided.filter(r => r.blue === r.red), mirrorBlue = mirrors.filter(r => r.winner === 'blue').length;
  const L = ['# AI against AI', '', `Generated by \`node tools/greybox/selfplay.js ${args}\`: ${results.length} skirmish matches (every ordered faction pair, mirrors included, on each map, capture mode, ${data.balance.victory.tickets} tickets a side) and ${missions.length} missions, the computer player (logic/ai) on both sides.`, '',
    '## Summary', '',
    `- Matches: ${results.length + missions.length}; errors: ${errors.length}; matches with broken invariants: ${broken.length}.`,
    `- Skirmish: ${decided.length} decided, ${results.length - decided.length} at the turn limit; average ${Math.round(results.reduce((n, r) => n + r.turns, 0) / (results.length || 1))} turns, ${Math.round(results.reduce((n, r) => n + r.ms / (2 * Math.max(1, r.turns)), 0) / (results.length || 1))} ms per side turn.`,
    `- The side that moves first (blue) won ${decided.length ? pct(blueWins / decided.length) : '—'} of the decided matches; ${mirrors.length ? pct(mirrorBlue / mirrors.length) : '—'} of the ${mirrors.length} decided mirror matches (same faction both sides: only the first move differs).`, '',
    '## Factions', '', 'Mirror matches left out.', '', '| Faction | Matches | Won | Lost | Win rate |', '| --- | ---: | ---: | ---: | ---: |'];
  for (const f of FACTIONS) {
    const mine = results.filter(r => r.blue !== r.red && (r.blue === f || r.red === f)), won = mine.filter(r => r.winner && r[r.winner] === f).length, lost = mine.filter(r => r.winner && r[r.winner] !== f).length;
    L.push(`| ${f} | ${mine.length} | ${won} | ${lost} | ${won + lost ? pct(won / (won + lost)) : '—'} |`);
  }
  L.push('', '## Missions (the AI on both sides)', '', '| Mission | Seed | Result | Stars | Turns |', '| --- | ---: | --- | --- | ---: |');
  for (const r of missions) L.push(`| ${r.id} | ${r.seed} | ${r.winner ?? '—'} (${r.reason}) | ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)} | ${r.turns} |`);
  const byMission = Object.groupBy(missions, r => r.id);
  L.push('', ...Object.entries(byMission).map(([id, rs]) => `- ${id}: the player side (AI) won ${rs.filter(r => r.winner === data.missions[id].player).length} of ${rs.length}.`));
  const stats = Object.entries(squadStats(results, data)).sort((a, b) => b[1].winRate - a[1].winRate);
  L.push('', '## Squads', '', 'Cost-weighted win rate: each squad counts by its share of its side\'s spending in a match (a draw counts half). Flagged: above 60 % in at least 5 matches (the D6 target).', '',
    '| Squad | Matches | Cost-weighted win rate | Damage dealt per 100 cost | Taken per 100 cost | Exchange | |', '| --- | ---: | ---: | ---: | ---: | ---: | --- |');
  for (const [id, x] of stats) L.push(`| ${id} | ${x.matches} | ${pct(x.winRate)} | ${x.damagePer100.toFixed(0)} | ${x.takenPer100.toFixed(0)} | ${x.exchange.toFixed(2)} | ${x.matches >= 5 && x.winRate > 0.6 ? '⚠ above 60 %' : ''} |`);
  L.push('', '## Results', '', '| Map | Blue | Red | Seed | Winner | Reason | Turns |', '| --- | --- | --- | ---: | --- | --- | ---: |');
  for (const r of results) L.push(`| ${r.map} | ${r.blue} | ${r.red} | ${r.seed} | ${r.winner ?? '—'} | ${r.reason} | ${r.turns} |`);
  if (errors.length || broken.length) L.push('', '## Problems', '', ...errors.map(r => `- error ${r.id ?? `${r.map} ${r.blue}/${r.red} #${r.seed}`}: ${r.error}`),
    ...broken.map(r => `- invariants ${r.id ?? `${r.map} ${r.blue}/${r.red} #${r.seed}`}: ${r.invariants.slice(0, 3).join('; ')}`));
  return L.join('\n') + '\n';
}

/** Balance is measured on balanced maps only (historical maps are uneven by design): throws naming any other map. */
export function balancedOnly(data, maps) {
  const uneven = maps.filter(m => data.maps[m]?.kind !== 'balanced');
  if (uneven.length) throw new Error(`selfplay measures balance on balanced maps only; not balanced: ${uneven.map(m => `${m} (${data.maps[m]?.kind ?? 'no such map'})`).join(', ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), data = loadGameData(root);
  const seeds = Number(process.argv[2] ?? 2), maps = (process.argv[3] ?? 'greybox,test32').split(','), missionSeeds = Number(process.argv[4] ?? 7);
  const results = [];
  balancedOnly(data, maps);
  for (const map of maps) for (const blue of FACTIONS) for (const red of FACTIONS) for (let seed = 1; seed <= seeds; seed++) {   // mirrors too: they measure the first move
    const r = selfplayMatch(data, { blue, red, map, seed });
    results.push(r);
    console.log(`${map} ${blue} vs ${red} #${seed}: ${r.winner ?? '—'} (${r.reason}) turn ${r.turns}${r.error ? ` ERROR ${r.error}` : ''}`);
  }
  const missions = Object.keys(data.missions).sort().flatMap(id => Array.from({ length: missionSeeds }, (_, i) => ({ ...playMission(data, id, { seed: i + 1, player: 'ai' }), seed: i + 1 })));
  fs.mkdirSync(path.join(root, 'reports/greybox'), { recursive: true });
  fs.writeFileSync(path.join(root, 'reports/greybox/selfplay.md'), markdown(results, missions, data, process.argv.slice(2).join(' ')));
  console.log(`${results.length + missions.length} matches → reports/greybox/selfplay.md`);
}
