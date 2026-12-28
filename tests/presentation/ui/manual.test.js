import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { manualModel } from '../../../src/presentation/ui/index.js';
import { gameData } from '../../helpers/game-data.js';

const t = (k, p) => (p ? `${k}:${Object.entries(p).map(([a, b]) => `${a}=${b}`).join(',')}` : k);
const match = (over = {}) => ({ match: { mode: 'capture', order: ['blue', 'red'], roundCap: 0, ...over }, teams: { blue: { tickets: 350 }, red: { tickets: 340 } }, mission: null });
const blocks = (m, id) => m.tabs.find(x => x.id === id).blocks;
const texts = b => b.flatMap(x => x.p ?? x.h ?? x.list ?? x.table?.rows.flat() ?? []);

test('field manual: five tabs; the numbers come from the data, so a changed balance value changes the text', () => {
  const data = gameData(), m = manualModel(match(), data, t);
  assert.deepEqual(m.tabs.map(x => x.id), ['victory', 'terrain', 'combat', 'orders', 'controls']);
  const v = data.balance.victory, bleed = blocks(m, 'victory').find(b => b.table).table.rows;
  assert.deepEqual(bleed.map(r => r[1]), v.bleed_by_vp_lead.slice(1).map(n => `−${n}`), 'ticket loss per lead from victory.json');
  assert.equal(bleed.at(-1)[0], `${v.bleed_by_vp_lead.length - 1}+`);
  assert.ok(texts(blocks(m, 'victory')).includes('manual.victory.capture:tickets=ui.side.blue 350 · ui.side.red 340'));
  const terrain = blocks(m, 'terrain').filter(b => b.table);
  assert.equal(terrain[0].table.rows.length, Object.keys(data.rules.terrain.ground).length);
  assert.deepEqual(terrain[0].table.rows.find(r => r[0] === 'deep water').slice(1, 3), ['manual.impassable', 'manual.impassable'], 'null cost: cannot be entered');
  assert.equal(terrain[1].table.rows.length, Object.keys(data.rules.terrain.objects).length);
  // a different balance: the same tabs read the new values
  const s = data.balance.status.suppression, other = { ...data, balance: { ...data.balance,
    status: { ...data.balance.status, suppression: { ...s, pinned_at: 77, decay_per_turn: 11 } }, turn: { ...data.balance.turn, counter: { per_enemy_turn: 2 } } } };
  const o = manualModel(match(), other, t), combat = texts(blocks(o, 'combat'));
  assert.ok(combat.includes('77') && combat.some(x => x.includes('n=11')), 'pinned threshold and decay from status.json');
  assert.ok(texts(blocks(o, 'orders')).includes('manual.orders.counter:n=2'), 'return fire from turn.json');
});

test('field manual: annihilation with a round limit and missions explain their own victory; the keys table comes from the PC keys', () => {
  const data = gameData();
  assert.deepEqual(texts(blocks(manualModel(match({ mode: 'annihilation', roundCap: 20 }), data, t), 'victory')).slice(0, 3),
    ['manual.victory.annihilation_h', 'manual.victory.annihilation', 'manual.victory.round_cap:n=20']);
  assert.equal(texts(blocks(manualModel({ ...match(), mission: { id: 'x' } }, data, t), 'victory'))[1], 'manual.victory.mission');
  const keys = blocks(manualModel(match(), data, t), 'controls').find(b => b.table).table.rows;
  assert.ok(keys.some(([k, l]) => k === 'manual.key.space' && l === 'manual.key.end'));
  assert.ok(keys.some(([k, l]) => k === '+ / =' && l === 'manual.key.zoom_in'), 'two keys for one action share a row');
});

test('field manual: every manual.* text exists in English and Korean', () => {
  const src = fs.readFileSync(new URL('../../../src/presentation/ui/manual.js', import.meta.url), 'utf8');
  const strings = l => JSON.parse(fs.readFileSync(new URL(`../../../data/i18n/${l}.json`, import.meta.url), 'utf8')).strings;
  const en = strings('en'), ko = strings('ko');
  const used = [...src.matchAll(/'(manual\.[a-z_.]+)'/g)].map(m => m[1]);
  const built = [...src.matchAll(/`manual\.([a-z_]+)\.\$\{/g)].map(m => m[1]);   // `manual.tab.${id}` and friends: every key under that prefix
  assert.ok(used.length > 20 && built.length >= 3);
  for (const k of used) assert.ok(en[k] && ko[k], k);
  for (const p of built) assert.ok(Object.keys(en).filter(k => k.startsWith(`manual.${p}.`)).every(k => ko[k]), p);
  assert.ok(['victory', 'terrain', 'combat', 'orders', 'controls'].every(id => en[`manual.tab.${id}`] && ko[`manual.tab.${id}`]));
  assert.ok(['none', 'partial', 'block'].every(s => en[`manual.sight.${s}`] && ko[`manual.sight.${s}`]));
});
