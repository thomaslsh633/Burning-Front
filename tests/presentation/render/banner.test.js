import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bannerModel, drawBanner } from '../../../src/presentation/render/banner.js';
import { testMatch, tweak } from '../../helpers/match.js';

const H = (c, r) => ({ c, r });
const units = [
  { team: 'blue', sbps: 'riflemen_us', pos: H(2, 2), id: 'rifle' }, { team: 'blue', sbps: 'hmg_30cal_us', pos: H(3, 3), id: 'hmg' },
  { team: 'blue', sbps: 'sherman_us', pos: H(5, 5), id: 'tank' }, { team: 'blue', sbps: 'mortar_81mm_us', pos: H(6, 6), id: 'mortar' },
  { team: 'blue', sbps: 'at_gun_57mm_us', pos: H(7, 7), id: 'atg' }, { team: 'red', sbps: 'grenadier_ger', pos: H(9, 8), id: 'gren' },
];

test('banner model: class icon, men, deploy and move by unit kind', () => {
  const { state, data } = testMatch(units);
  const m = id => bannerModel(state.units[id], state, data, state.units[id].team === 'blue');
  assert.deepEqual(['rifle', 'hmg', 'tank', 'mortar', 'atg'].map(id => m(id).icon), ['infantry', 'hmg', 'tank', 'mortar', 'at_gun']);
  assert.equal(m('rifle').men, state.units.rifle.members.length);
  assert.equal(m('tank').men, null);
  assert.equal(m('tank').cover, null);
  assert.equal(m('hmg').deploy, 'packed');
  assert.equal(m('rifle').deploy, null);
  assert.equal(m('rifle').hp, 1);
  assert.equal(m('rifle').move, state.units.rifle.budget.move);
  assert.equal(m('gren').move, null, 'the enemy\'s move points are not shown');
});

test('banner model: one HP share for the whole unit, status and action from state', () => {
  const { state: s0, data } = testMatch(units);
  const u = s0.units.rifle, half = u.members.map((x, i) => (i === 0 ? { ...x, hp: 0 } : x));
  const state = tweak(s0, 'rifle', { members: half, timers: { ...u.timers, reload: 1 }, fsm: { ...u.fsm, morale: 'PINNED' }, budget: { ...u.budget, fired: true } });
  const m = bannerModel(state.units.rifle, state, data, true);
  assert.ok(Math.abs(m.hp - (u.members.length - 1) / u.members.length) < 1e-9);
  assert.equal(m.men, u.members.length - 1);
  assert.equal(m.action, 'pinned', 'pinned outranks reloading and fired');
  const act = patch => { const r = tweak(state, 'rifle', patch(state.units.rifle)); return bannerModel(r.units.rifle, r, data, true).action; };
  assert.equal(act(x => ({ fsm: { ...x.fsm, morale: 'RETREATING' } })), 'retreat');
  assert.equal(act(x => ({ fsm: { ...x.fsm, morale: 'NORMAL' } })), 'reload');
  assert.equal(act(x => ({ fsm: { ...x.fsm, morale: 'NORMAL' }, timers: { ...x.timers, reload: 0 } })), 'fired');
});

test('banners draw without throwing', () => {
  const { state, data } = testMatch(units);
  const calls = [];
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push(k); return { addColorStop() {} }; }), set: (o, k, v) => ((o[k] = v), true) });
  globalThis.Path2D ??= class {};
  for (const u of Object.values(state.units)) drawBanner(ctx, bannerModel(u, state, data, true), 50, 50, 28, 1);
  assert.ok(calls.includes('fill'));
});

test('faction colours: each side by its faction, changeable, side defaults in a mirror match', async () => {
  const { FACTION_COLOURS, setFactionColour, teamColour } = await import('../../../src/presentation/render/colours.js');
  const { state } = testMatch(units);
  const keep = { ...FACTION_COLOURS };
  assert.equal(teamColour(state, 'blue'), FACTION_COLOURS.american);
  setFactionColour('german', '#123456');
  assert.equal(teamColour(state, 'red'), '#123456');
  const mirror = { ...state, teams: { ...state.teams, red: { ...state.teams.red, faction: 'american' } } };
  assert.notEqual(teamColour(mirror, 'blue'), teamColour(mirror, 'red'));
  Object.assign(FACTION_COLOURS, keep);
});
