// Field manual (docs/field-manual-plan.md §3): the rules a player needs, in tabs. Every number is read from the game's
// data when it opens (data/balance, data/rules/terrain.json, the PC keys), so the manual follows the rules; the words
// are data/i18n manual.*. A block: { h } heading, { p } paragraph, { list: [text] }, { table: { head, rows } }.
import { nameOf } from './card.js';
import { KEYS } from '../input/index.js';

const cost = (t, n) => (n == null ? t('manual.impassable') : String(n));
const coverName = (t, c) => (c ? nameOf(t, `ui.cover.${c}`, c) : t('ui.cover.none'));

function victoryTab(state, data, t) {
  const v = data.balance.victory, m = state.match, blocks = [];
  if (state.mission) blocks.push({ h: t('manual.victory.mission_h') }, { p: t('manual.victory.mission') });
  else if (m.mode === 'annihilation') {
    blocks.push({ h: t('manual.victory.annihilation_h') }, { p: t('manual.victory.annihilation') });
    if (m.roundCap) blocks.push({ p: t('manual.victory.round_cap', { n: m.roundCap }) });
  } else {
    const last = v.bleed_by_vp_lead.length - 1, w = Object.values(v.parity.weights);
    blocks.push({ h: t('manual.victory.capture_h') },
      { p: t('manual.victory.capture', { tickets: m.order.map(s => `${t(`ui.side.${s}`)} ${state.teams[s].tickets}`).join(' · ') }) },
      { table: { head: [t('manual.victory.lead'), t('manual.victory.loss')],
        rows: v.bleed_by_vp_lead.slice(1).map((b, i) => [i + 1 === last ? `${i + 1}+` : String(i + 1), `−${b}`]) } },
      { p: t('manual.victory.momentum', { n: v.momentum_every }) },
      // shortcut: the resource kinds weigh the same today, so the gap reads as points; say the weights once they differ
      ...(new Set(w).size === 1 ? [{ p: t('manual.victory.parity', { n: Math.ceil(v.parity.control_gap / w[0]), bleed: v.parity.bleed }) }] : []));
  }
  blocks.push({ h: t('manual.victory.sectors_h') }, { p: t('manual.victory.sectors') });
  return blocks;
}

function terrainTab(data, t) {
  const r = data.rules.terrain, name = id => nameOf(t, `terrain.${id}`, id);
  const head = [t('manual.terrain.kind'), t('ui.terrain.cost_inf'), t('ui.terrain.cost_veh'), t('manual.terrain.cover')];
  return [
    { p: t('manual.terrain.intro') },
    { table: { head, rows: Object.entries(r.ground).map(([id, g]) => [name(id), cost(t, g.cost.infantry), cost(t, g.cost.vehicle), coverName(t, g.cover)]) } },
    { table: { head: [...head, t('manual.terrain.sight')],
      rows: Object.entries(r.objects).map(([id, o]) => [name(id), cost(t, o.cost.infantry), cost(t, o.cost.vehicle), coverName(t, o.cover), t(`manual.sight.${o.sight ?? 'none'}`)]) } },
    { h: t('manual.cover_h') },
    { list: ['light', 'heavy', 'garrison', 'water', 'edge', 'vehicles'].map(k => t(`manual.cover.${k}`)) },
  ];
}

function combatTab(data, t) {
  const s = data.balance.status.suppression, acc = data.balance.combat.attacker_morale_accuracy, mv = data.balance.movement.multipliers;
  return [
    { list: [t('manual.combat.preview'), t('manual.combat.armour'), t('manual.combat.moving'), t('manual.combat.cover')] },
    { h: t('manual.suppression_h') },
    { table: { head: [t('manual.suppression.state'), t('manual.suppression.from'), t('manual.suppression.effect')], rows: [
      [t('ui.morale.suppressed'), String(s.suppressed_at), t('manual.suppression.suppressed', { move: mv.suppressed, acc: acc.SUPPRESSED })],
      [t('ui.morale.pinned'), String(s.pinned_at), t('manual.suppression.pinned', { acc: acc.PINNED })]] } },
    { p: t('manual.suppression.decay', { below: s.recover_below, n: s.decay_per_turn, cover: s.decay_in_cover, max: s.max }) },
    { h: t('manual.retreat_h') },
    { p: t('manual.retreat', { speed: mv.retreating, received: data.balance.combat.retreating_received_accuracy }) },
  ];
}

function ordersTab(data, t) {
  return [{ list: [t('manual.orders.turn'), t('manual.orders.move'), t('manual.orders.counter', { n: data.balance.turn.counter.per_enemy_turn }),
    t('manual.orders.overwatch'), t('manual.orders.setup'), t('manual.orders.inside'), t('manual.orders.undo'), t('manual.orders.end')] }];
}

/** The PC keys from presentation/input KEYS (one row per action; '=' is a second '+'). */
function keyRows(t) {
  const label = i => (i.type === 'tapButton' ? t(`manual.key.${i.id}`) : i.type === 'back' ? t('manual.key.back')
    : i.type === 'rotate' ? t(i.step < 0 ? 'manual.key.rotate_left' : 'manual.key.rotate_right') : t(i.factor > 1 ? 'manual.key.zoom_in' : 'manual.key.zoom_out'));
  const rows = new Map();
  for (const [key, intent] of Object.entries(KEYS)) {
    const l = label(intent), shown = key === ' ' ? t('manual.key.space') : key.length === 1 ? key.toUpperCase() : key;
    rows.set(l, rows.has(l) ? `${rows.get(l)} / ${shown}` : shown);
  }
  return [...rows].map(([l, k]) => [k, l]);
}

function controlsTab(t) {
  return [
    { h: t('manual.controls.touch_h') },
    { list: ['select', 'move', 'attack', 'inspect', 'pan', 'zoom', 'turn', 'back'].map(k => t(`manual.controls.${k}`)) },
    { h: t('manual.controls.keys_h') },
    { table: { head: [t('manual.controls.key'), t('manual.controls.does')], rows: keyRows(t) } },
  ];
}

/** → { tabs: [{ id, title, blocks }] } for the battle in `state`. */
export function manualModel(state, data, t) {
  const tabs = [['victory', victoryTab(state, data, t)], ['terrain', terrainTab(data, t)], ['combat', combatTab(data, t)],
    ['orders', ordersTab(data, t)], ['controls', controlsTab(t)]];
  return { tabs: tabs.map(([id, blocks]) => ({ id, title: t(`manual.tab.${id}`), blocks })) };
}
