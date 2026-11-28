// Unit card, building panel and top-bar sheets (D3-3b, docs/ui-ux-plan.md §4.1, §4.3) as plain data for the HUD.
// Collapsed card: name, members, HP, morale, cover, and for own units move / action left and ammo. Expanded (ui.cardOpen):
// rank and XP, weapons by band, armour, sight, suppression, criticals, upgrades, passengers, ability cooldowns. An enemy
// card hides what the side cannot know (budget, ammo, cooldowns). Rules and numbers come from logic; text from i18n.
import { firingWeapons, maxAmmo } from '../../logic/combat/index.js';
import { sightRange, hexCover } from '../../logic/vision/index.js';
import { passengers } from '../../logic/transport/index.js';
import { offers, priceOf, canAfford, population, producers, researchOffers, researchOf, validateResearch, doctrinesOf, hasUnlock,
  incomeSources, upkeep, netIncome } from '../../logic/economy/index.js';

/** Text for a key, or the id made readable when the key has no text yet. */
export const nameOf = (t, key, id) => { const s = t(key); return s === key ? id.replace(/_/g, ' ') : s; };
const unitName = (t, sbps) => nameOf(t, `unit.${sbps}.name`, sbps);
const costText = (t, cost) => Object.entries(cost).map(([r, v]) => `${v} ${t(`ui.res.${r}`)}`).join(' · ');
const band = b => `${b.near}/${b.mid}/${b.far}`;

/** The selected unit's card, or null. */
export function unitCardModel(state, ui, data, t) {
  const u = state.units[ui.selected];
  if (!u) return null;
  const def = data.units.sbps[u.sbps], own = u.team === state.match.side;
  const card = { kind: 'unit', id: u.id, team: u.team, name: unitName(t, u.sbps), alive: u.members.filter(m => m.hp > 0).length, total: u.members.length,
    hp: u.members.reduce((n, m) => n + m.hp, 0), hpMax: u.members.reduce((n, m) => n + (data.units.ebps[m.ebps]?.hp ?? m.hp), 0),
    morale: t(`ui.morale.${u.fsm.morale.toLowerCase()}`), cover: t(`ui.cover.${hexCover(state, data, u.pos)}`), open: !!ui.cardOpen,
    ...(own ? { move: u.budget.move, action: u.budget.action, ammo: `${u.ammo}/${maxAmmo(u, data)}` } : {}) };
  if (!card.open) return card;
  const seen = new Map();
  for (const w of firingWeapons(u, data).filter(x => x.weapon.attack)) {
    const a = w.weapon.attack, row = seen.get(w.id) ?? { name: nameOf(t, `weapon.${w.id}.name`, w.id), count: 0,
      range: `${a.range_hex.min ?? 0}–${a.range_hex.max}`, shots: band(a.shots_per_turn), damage: band(a.damage_per_shot),
      pen: `${w.weapon.penetration.near}/${w.weapon.penetration.far}`, acc: band(a.accuracy) };
    seen.set(w.id, { ...row, count: row.count + 1 });
  }
  const armor = data.units.ebps[u.members[0]?.ebps]?.armor, vet = data.units.veterancy[def.veterancy?.set];
  const armoured = armor && Object.values(armor).some(v => v > 1);   // infantry carry 1 / 1 / 1: no armour to show
  return { ...card, weapons: [...seen.values()], armour: armoured ? `${armor.front} / ${armor.side} / ${armor.rear}` : null,
    rank: u.rank, xp: u.xp, xpNext: vet?.xp[u.rank] ?? null, sight: sightRange(u, state, data), suppression: u.suppression,
    criticals: u.criticals.map(c => t(`crit.${c}`)), upgrades: u.upgrades.map(id => nameOf(t, `upgrade.${id}.name`, id)),
    inside: passengers(state, u.id).map(p => unitName(t, p.sbps)),
    ...(own ? { cooldowns: Object.entries(u.cooldowns).map(([id, n]) => ({ name: nameOf(t, `ability.${id}.name`, id), turns: n })) } : {}) };
}

/** The selected production building's panel: units to produce (cost, pop, why not), locked units (research / doctrine),
 * research offered (cost, turns, why not) and under way. */
export function buildingModel(state, ui, data, t) {
  const b = producers(state, data).find(x => x.id === ui.building);
  if (!b) return null;
  const team = b.team, faction = state.teams[team].faction, f = data.rules.production.factions[faction], lists = f?.buildings[f.slots[b.type]] ?? {};
  const doctrines = Object.entries(doctrinesOf(state, data, team));
  const cap = data.balance.economy.population_cap, pop = population(state, data, team);
  const produce = offers(state, data, b.id).map(id => {
    const cost = priceOf(id, data), unitPop = data.units.sbps[id].pop ?? 0;
    const why = !canAfford(state, team, cost) ? 'cannot_afford' : pop + unitPop > cap ? 'population_cap' : null;
    return { id, name: unitName(t, id), cost: costText(t, cost), pop: t('ui.building.pop', { n: unitPop }), why: why && t(`reason.${why}`) };
  });
  const locked = [
    ...(lists.research ?? []).filter(id => data.units.sbps[id] && !hasUnlock(state, team, id)).map(id => ({ name: unitName(t, id), why: t('ui.building.needs_research') })),
    ...(lists.doctrine ?? []).filter(id => data.units.sbps[id] && !hasUnlock(state, team, id)).map(id => ({ name: unitName(t, id),
      why: t('ui.building.doctrine', { name: doctrines.filter(([, d]) => d.units.includes(id)).map(([n]) => nameOf(t, `doctrine.${n}.name`, n)).join(', ') || '—' }) })),
  ];
  const research = researchOffers(state, data, b.id).map(id => {
    const r = researchOf(state, data, b.id, id), why = validateResearch(state, { side: team, building: b.id, research: id }, data);
    const name = r.unlocks === 'unit' ? unitName(t, id) : nameOf(t, `upgrade.${id}.name`, id);
    return { id, name, cost: costText(t, r.cost), turns: t('ui.card.turns', { n: r.turns }), why: why && t(`reason.${why}`) };
  });
  const underway = (state.teams[team].research ?? []).filter(r => r.building === b.id).map(r => ({ name: nameOf(t, `upgrade.${r.id}.name`, r.id), left: t('ui.building.left', { n: r.left }) }));
  return { kind: 'building', id: b.id, team, name: t(`ui.slot.${b.type}`), produce, locked, research, underway };
}

/** Top-bar sheets: income (sources, upkeep, net) or VP (points and owners, tickets). */
export function sheetModel(state, ui, data, t) {
  const side = state.match.side;
  if (!side || !ui.sheet) return null;
  const res = y => Object.entries(y).filter(([, v]) => v).map(([r, v]) => `${v > 0 ? '+' : ''}${v} ${t(`ui.res.${r}`)}`).join(' · ') || '—';
  if (ui.sheet === 'income') {
    const up = upkeep(state, data, side);
    return { kind: 'income', title: t('ui.sheet.income'), rows: [
      ...incomeSources(state, data, side).map(s => ({ label: t(`ui.point.${s.kind}`), value: res(s.yield) })),
      { label: t('ui.sheet.upkeep'), value: res({ manpower: -up.manpower, fuel: -up.fuel }) },
      { label: t('ui.sheet.net'), value: res(netIncome(state, data, side)) }] };
  }
  const defs = Object.fromEntries(data.maps[state.map.id].points.map(p => [p.id, p]));
  return { kind: 'vp', title: t('ui.sheet.points'), rows: [
    ...state.points.map(p => ({ label: t(`ui.point.${defs[p.id].kind}`), value: p.owner ? t(`ui.side.${p.owner}`) : t('ui.point.neutral'), team: p.owner })),
    { label: t('ui.sheet.tickets'), value: `${state.teams.blue?.tickets ?? 0} : ${state.teams.red?.tickets ?? 0}` }] };
}
