// Greybox data check (dev plan G-4): time to kill. Every armed squad fires at each reference target in the open at mid-band
// range, once per own turn (reload respected, ammo spent), over many seeds, with the real rules engine (src/logic).
// No counter fire, no movement, no cover: a clean duel number to compare units by. Criteria: data/balance/greybox.json.
// The power table's duels (skills: true) also throw a weapon ability (grenade, anti-tank grenade, Panzerfaust) when it
// beats the weapons, as the AI does; the TTK report checks weapons alone.
//
// It also writes the combat power the computer player buys by (powerTable → data/generated/power.json): the same duels,
// plus every reference squad firing at each squad.
//
// usage: node tools/greybox/report.js [seeds]   → reports/greybox/ttk.md, reports/greybox/ttk.json, data/generated/power.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGameData } from '../lib/game-data.js';
import { compileMap } from '../../src/logic/terrain/index.js';
import { createMatch, putUnit } from '../../src/logic/state/index.js';
import { firingWeapons, resolveAttack, previewAttack, raiseRankHp, weaponRange, addUpgrade } from '../../src/logic/combat/index.js';
import { abilitiesOf, isSmoke, useOf, validateUseSkill, startCooldown, tickCooldowns } from '../../src/logic/skills/index.js';
import { applySuppression, unitValue } from '../../src/logic/status/index.js';
import { createRng } from '../../src/services/rng/index.js';
import { r2 } from '../lib/coh3.js';

const alive = m => m.hp > 0;
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

/** Mid-band distance of a unit's longest weapon (thirds of the range), at least its minimum range; band 'near' / 'far': the middle of that third. */
export function duelDistance(unit, data, band = 'mid') {
  const ws = firingWeapons(unit, data);
  const max = Math.max(...ws.map(w => w.weapon.attack.range_hex.max)), min = Math.max(0, ...ws.map(w => w.weapon.attack.range_hex.min ?? 0));
  return Math.max(1, min, band === 'near' ? Math.round(max / 6) : band === 'far' ? Math.round((max * 5) / 6) : Math.ceil(max / 2));
}

/** Reach of a squad at a veterancy rank, with weapon kits: its longest weapon's range and the hexes it moves a turn (0: a structure, it cannot close). */
export function reachOf(data, sbps, rank = 0, upgrades = []) {
  const cols = 24, map = compileMap({ meta: { id: 'duel', cols, rows: 3 } }, data.rules.terrain).map;
  const d2 = { ...data, maps: { ...data.maps, duel: map } };
  const u = createMatch({ map: { id: 'duel' }, order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
    units: [{ id: 'a', team: 'blue', sbps, pos: { c: 0, r: 1 }, stance: 'EMPLACED' }] }, d2).units.a;
  const ws = firingWeapons({ ...u, upgrades }, d2);
  return { range: ws.length ? Math.max(...ws.map(w => weaponRange({ ...u, rank }, w, d2))) : 0,
    move: Math.min(...data.units.sbps[sbps].members.map(m => data.units.ebps[m.entity]?.move?.hex ?? 0)) };
}

/** Own turns the outranged `shooter` walks before it can fire at `target` (a structure never closes: Infinity). */
export function approachTurns(shooter, target) {
  const gap = target.range - shooter.range;
  return gap <= 0 ? 0 : shooter.move > 0 ? Math.ceil(gap / shooter.move) : Infinity;
}

/** A target is down when no member lives, or a team weapon's crew is gone. */
const down = (u, data) => {
  const tw = data.units.sbps[u.sbps].team_weapon;
  return !u.members.some(alive) || (tw && !u.members.some(m => m.ebps === tw.crew_entity && alive(m)));
};

const loss = p => p.hpLoss.reduce((a, b) => a + b, 0);

/**
 * The weapon ability the attacker would throw this turn instead of firing, as the AI does (logic/ai bestAttack: grenades,
 * anti-tank grenades, Panzerfausts): ready (cooldown, research), in reach, more expected HP loss than its weapons.
 * shortcut: munitions are not counted (cooldowns limit use), upgrade when duels track a munition income.
 */
function bestSkill(s, d) {
  let best = null, top = loss(previewAttack(s, d, 'a', 't'));
  for (const id of abilitiesOf(s.units.a, d).filter(x => !isSmoke(d, x) && d.units.ability[x].target !== 'self')) {
    const cmd = { unit: 'a', ability: id, ...(d.units.ability[id].target === 'unit' ? { target: 't' } : { hex: s.units.t.pos }) };
    if (validateUseSkill(s, cmd, d)) continue;
    const use = useOf(s, cmd, d), l = loss(previewAttack(s, d, 'a', 't', use));
    if (l > top) { top = l; best = { id, use }; }
  }
  return best;
}

/**
 * One duel series: attacker vs target, `seeds` runs of at most `maxTurns` own turns. ranks: { a, t } veterancy ranks (full
 * HP at that rank; the duel distance stays on the base range); upgrades: { a, t } upgrades fitted (combat.addUpgrade).
 * → { distance, turns: [turns to kill or null], pins: [turns until the target is first pinned or null], outOfAmmo }
 */
export function duel(data, attackerSbps, targetSbps, { seeds = 100, maxTurns = 20, band = 'mid', skills = false, ranks = {}, upgrades = {} } = {}) {
  const cols = 24;
  const map = compileMap({ meta: { id: 'duel', cols, rows: 3 } }, data.rules.terrain).map;
  const d2 = { ...data, maps: { ...data.maps, duel: map } };
  const probe = createMatch({ map: { id: 'duel' }, order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american' }, red: { faction: 'german' } },
    units: [{ id: 'a', team: 'blue', sbps: attackerSbps, pos: { c: 0, r: 1 }, stance: 'EMPLACED' }] }, d2);
  const dist = Math.min(cols - 1, duelDistance({ ...probe.units.a, upgrades: upgrades.a ?? [] }, d2, band));
  let start = createMatch({ map: { id: 'duel' }, order: ['blue', 'red'], rng: 1, teams: { blue: { faction: 'american', resources: { munition: 1e6 } }, red: { faction: 'german' } },
    units: [{ id: 'a', team: 'blue', sbps: attackerSbps, pos: { c: 0, r: 1 }, facing: 0, stance: 'EMPLACED' },
      { id: 't', team: 'red', sbps: targetSbps, pos: { c: dist, r: 1 }, facing: 3, stance: 'EMPLACED' }] }, d2);
  for (const [id, ups] of Object.entries(upgrades)) for (const up of ups) start = addUpgrade(start, id, up, d2).state;   // fitted as bought: HP and men it adds count
  for (const [id, rank] of Object.entries(ranks)) if (rank) start = raiseRankHp(putUnit(start, { ...start.units[id], rank }), id, 0, d2).state;
  const reload = Math.max(0, ...firingWeapons(start.units.a, d2).map(w => (w.weapon.indirect?.usage_turns ?? 1) - 1));
  const turns = [], pins = [];
  let outOfAmmo = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const rng = createRng(seed);
    let s = { ...start, match: { ...start.match, turn: 1, side: 'blue' } }, killed = null, pinned = null;
    for (let t = 1, wait = 0; t <= maxTurns && killed == null; t++) {
      if (wait > 0) { wait--; continue; }
      if (s.units.a.ammo <= 0) { outOfAmmo++; break; }
      s = tickCooldowns(s, 'a').state;
      const skill = skills && bestSkill(s, d2);
      const r = resolveAttack(s, d2, 'a', 't', rng, skill?.use ?? null);
      s = skill ? startCooldown(r.state, 'a', skill.id, d2).state : r.state;
      if (r.suppression.t) s = applySuppression(s, 't', r.suppression.t, d2).state;
      s = putUnit(s, { ...s.units.a, budget: { ...s.units.a.budget, fired: true } });
      wait = reload;
      if (pinned == null && s.units.t.fsm.morale === 'PINNED') pinned = t;
      if (down(s.units.t, d2)) killed = t;
    }
    turns.push(killed); pins.push(pinned ?? killed);
  }
  return { distance: dist, turns, pins, outOfAmmo };
}

/** Squads that fight: not a structure, and a weapon that can fire (trucks, ambulances and recovery vehicles do not). */
export function armedSquads(data) {
  return Object.keys(data.units.sbps).filter(id => {
    const sq = data.units.sbps[id];
    if (sq.kind === 'structure') return false;
    const probe = { sbps: id, kind: sq.kind, criticals: [], members: sq.members.flatMap(m => Array(m.count).fill({ ebps: m.entity, hp: 1 })) };
    return firingWeapons(probe, data).length > 0;
  });
}

/** A duel series as a table cell: median turns to kill (null when half the runs or fewer kill), kill rate, time to pin. */
function cellOf(r) {
  const kills = r.turns.filter(x => x != null), pins = r.pins.filter(x => x != null);
  return { median: kills.length > r.turns.length / 2 ? median(r.turns.map(x => x ?? Infinity)) : null, killRate: kills.length / r.turns.length,
    pin: pins.length > r.pins.length / 2 ? median(r.pins.map(x => x ?? Infinity)) : null, distance: r.distance, outOfAmmo: r.outOfAmmo };
}

/** criteria: data/balance/greybox.json; targets: reference squad ids → rows with TTK per target and the flags. */
export function ttkTable(data, criteria, { seeds = 100, attackers } = {}) {
  const targets = criteria.targets.filter(id => data.units.sbps[id]);
  const ids = attackers ?? armedSquads(data);
  const rows = [];
  for (const id of ids) {
    const row = { id, faction: data.units.faction[id], kind: data.units.sbps[id].kind, role: data.units.sbps[id].role,
      cost: unitValue({ sbps: id }, data), ttk: {}, flags: [] };
    for (const t of targets) row.ttk[t] = cellOf(duel(data, id, t, { seeds, maxTurns: criteria.max_turns }));
    for (const rule of criteria.ranges) {
      if (rule.role !== row.role) continue;
      const tgtKind = t => data.units.sbps[t].kind;
      const what = rule.measure ?? 'kill';
      const vals = targets.filter(t => tgtKind(t) === rule.target_kind).map(t => row.ttk[t][what === 'pin' ? 'pin' : 'median']);
      if (!vals.length) continue;
      const best = Math.min(...vals.map(v => v ?? Infinity));
      if (best < rule.turns[0] || best > rule.turns[1]) row.flags.push(`${rule.role} vs ${rule.target_kind}: best ${what === 'pin' ? 'time to pin' : 'TTK'} ${Number.isFinite(best) ? best : '—'} outside ${rule.turns[0]}–${rule.turns[1]}`);
    }
    if (row.flags.length && criteria.exceptions?.[id]) { row.accepted = criteria.exceptions[id]; row.flags = []; }
    rows.push(row);
  }
  return { targets, rows };
}

/**
 * Combat power of each squad, for the computer player's production: fire = reference squads' cost it destroys per own
 * turn, life = own turns the reference squads need to destroy it (each the mean over the infantry references and over the
 * armour references, and over the near, mid and far thirds of the shooter's range: fights happen at every range, and the
 * mid-range duel alone overrated close-range squads, D6). A pair that kills in half the runs or fewer counts max_turns /
 * kill rate turns (at most 3 × max_turns); pinning the target in t turns counts as killing it in t × pinWeight (machine
 * guns, 2026-12-03). Reach (2026-12-08, D6): the outranged side first walks the range gap (approachTurns), so a mortar
 * outranging rifles lives longer and a squad an AT gun outranges kills later. Life averages kill rates (1 / turns) over
 * the references, as fire does: a reference that cannot kill the squad (an AT gun against infantry) adds no losses instead
 * of 60 turns that hid every other difference. → { <squad id>: { fire: { infantry, armour }, life: { infantry, armour } } }
 */
export function powerTable(data, { targets: ttkTargets, rows }, { seeds = 100, maxTurns = 20, pinWeight = Infinity, references, rank = 0 } = {}) {
  const targets = (references ?? ttkTargets).filter(id => data.units.sbps[id]);   // armies field AT guns too (2026-12-03)
  const turns = c => Math.min(c.median ?? maxTurns / Math.max(c.killRate, 1 / 3), c.pin != null ? c.pin * pinWeight : Infinity);   // a pin counts as 1 / pinWeight of a kill
  const memo = new Map(), reach = (id, r = 0, ups = []) => { const k = `${id}:${r}:${ups}`; if (!memo.has(k)) memo.set(k, reachOf(data, id, r, ups)); return memo.get(k); };
  // rank: the rows' veterancy, row.upgrades: its weapon kits (the references stay green and bare)
  const bands = (a, t, ranks, upgrades) => mean(['near', 'mid', 'far'].map(band => turns(cellOf(duel(data, a, t, { seeds, maxTurns, band, skills: true, ranks, upgrades })))))
    + approachTurns(reach(a, ranks.a, upgrades.a), reach(t, ranks.t, upgrades.t));
  const split = (f, avg = mean) => ({ infantry: r2(avg(targets.filter(t => data.units.sbps[t].kind !== 'vehicle').map(f))),
    armour: r2(avg(targets.filter(t => data.units.sbps[t].kind === 'vehicle').map(f))) });
  const byRate = xs => 1 / mean(xs.map(x => 1 / x));   // mean kill rate → turns
  return Object.fromEntries(rows.map(row => [row.key ?? row.id, {
    fire: split(t => unitValue({ sbps: t }, data) / bands(row.id, t, { a: rank }, { a: row.upgrades ?? [] })),
    life: split(t => bands(t, row.id, { t: rank }, { t: row.upgrades ?? [] }), byRate),
  }]));
}

export function markdown({ targets, rows }, criteria, seeds) {
  const cell = c => `${c.median == null ? `— (${Math.round(c.killRate * 100)} %)` : `${c.median}${c.outOfAmmo ? ' ⚠ammo' : ''}`}${c.pin != null && c.pin !== c.median ? ` · pin ${c.pin}` : ''}`;
  const L = ['# Greybox: time to kill', '',
    `Generated by \`node tools/greybox/report.js ${seeds}\`: ${seeds} seeds per pair, at most ${criteria.max_turns} own turns, attacker fires once per`,
    'own turn at mid-band range of its longest weapon, target in the open, no counter fire. Cell: median own turns to kill;',
    '— = killed in half the runs or fewer within the limit (kill rate in brackets); ⚠ammo = ran out of ammunition in some runs;',
    'pin N = median own turns until the target is first pinned (shown when it differs from the kill).',
    `Criteria: \`data/balance/greybox.json\`. ${rows.filter(r => r.flags.length).length} of ${rows.length} armed squads are flagged;`,
    `${rows.filter(r => r.accepted).length} more are outside the ranges with a recorded reason (\`exceptions\`).`, '',
    `| Squad | Faction | Role | Cost | Dist | ${targets.map(t => `\`${t}\``).join(' | ')} | Flags |`,
    `| --- | --- | --- | --- | --- | ${targets.map(() => '---').join(' | ')} | --- |`];
  for (const r of [...rows].sort((a, b) => a.faction.localeCompare(b.faction) || a.role.localeCompare(b.role) || a.id.localeCompare(b.id))) {
    L.push(`| \`${r.id}\` | ${r.faction} | ${r.role} | ${r.cost} | ${r.ttk[targets[0]]?.distance ?? ''} | ${targets.map(t => cell(r.ttk[t])).join(' | ')} | ${r.flags.length ? r.flags.join('; ') : r.accepted ? `accepted: ${r.accepted}` : ''} |`);
  }
  return `${L.join('\n')}\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const seeds = Number(process.argv[2] ?? 100);
  const data = loadGameData(root), criteria = JSON.parse(fs.readFileSync(path.join(root, 'data/balance/greybox.json'), 'utf8'));
  const t0 = process.hrtime.bigint();
  const table = ttkTable(data, criteria, { seeds });
  fs.mkdirSync(path.join(root, 'reports/greybox'), { recursive: true });
  fs.writeFileSync(path.join(root, 'reports/greybox/ttk.md'), markdown(table, criteria, seeds));
  fs.writeFileSync(path.join(root, 'reports/greybox/ttk.json'), `${JSON.stringify(table, null, 1)}\n`);
  const squads = powerTable(data, table, { seeds, maxTurns: criteria.max_turns, pinWeight: criteria.power.pin_weight, references: criteria.power.references });
  fs.writeFileSync(path.join(root, 'data/generated/power.json'), `${JSON.stringify({ about: `Combat power per armed squad for the computer player's production (tools/greybox/report.js ${seeds}; never hand-edited). fire: reference squads' cost destroyed per own turn; life: own turns the reference squads need to destroy it; each vs infantry and vs armour references (data/balance/greybox.json targets).`, squads }, null, 1)}\n`);
  console.log(`ttk: ${table.rows.length} squads × ${table.targets.length} targets, ${table.rows.filter(r => r.flags.length).length} flagged, ${Number(process.hrtime.bigint() - t0) / 1e9 | 0} s`);
}
