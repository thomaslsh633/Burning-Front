// Roster drawer (docs/roster-panel-plan.md, v214's unit list, feature gap L4): every unit and standing production building
// of the side whose turn it is, as plain data for the HUD. A row: the unit's map banner (render bannerModel), its name, men
// alive of full and one or two state tags from its state axes (docs/unit-state.md). Units keep the order they were made in.
// Enemy units are never listed, so fog of war is not touched; decrewed weapons belong to nobody.
import { bannerModel } from '../render/index.js';
import { producers } from '../../logic/economy/index.js';
import { nameOf } from './card.js';

/** The tags of an own unit: where it is, what it may still do this turn, its morale when not normal. */
function tagsOf(u, t) {
  const tags = [];
  if (u.fsm.location === 'LOADED') tags.push(t('ui.roster.aboard'));
  if (u.fsm.location === 'GARRISONED') tags.push(t('ui.roster.in_building'));
  if (u.fsm.life === 'CONSTRUCTING') tags.push(t('ui.roster.constructing'));
  else if (u.fsm.action === 'EXHAUSTED') tags.push(t('ui.roster.done'));
  else if (u.fsm.action === 'OVERWATCH') tags.push(t('ui.roster.overwatch'));
  else if (!u.budget.moved && !u.budget.fired) tags.push(t('ui.roster.ready'));
  else tags.push([u.budget.move > 0 ? t('ui.roster.move', { n: u.budget.move }) : t('ui.roster.moved'), ...(u.budget.fired ? [t('ui.roster.fired')] : [])].join(' · '));
  if (u.fsm.morale !== 'NORMAL') tags.push(t(`ui.morale.${u.fsm.morale.toLowerCase()}`));
  return tags;
}

/** → { open, count, units: [{ id, name, banner, alive, total, tags, done }], buildings: [{ id, slot, name, tags }] }, or null with no side playing. */
export function rosterModel(state, ui, data, t) {
  const side = state.match.side;
  if (!side || state.match.over) return null;
  const own = Object.values(state.units).filter(u => u.team === side && u.fsm.life !== 'DECREWED');   // state.units keeps the order units were made in
  const units = own.map(u => {
    const banner = bannerModel(u, state, data, true);
    return { id: u.id, name: nameOf(t, `unit.${u.sbps}.name`, u.sbps), banner, alive: u.members.filter(m => m.hp > 0).length, total: u.members.length, tags: tagsOf(u, t), done: banner.dim };
  });
  const research = state.teams[side].research ?? [];
  const buildings = producers(state, data).filter(b => b.team === side)
    .map(b => ({ id: b.id, slot: b.type, name: t(`ui.slot.${b.type}`), tags: research.some(r => r.building === b.id) ? [t('ui.roster.researching')] : [] }));
  return { open: !!ui.roster, count: units.length, units, buildings };
}
