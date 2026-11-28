// Combat preview panel (D3-3e, docs/ui-ux-plan.md §4.1): while an attack is previewed (first tap on a target), the top
// centre shows shooter → target, the expected HP loss, expected kills (when any), suppression, and range band and cover of
// the first weapon. Numbers come from logic (combat.previewAttack, kept in ui.preview by the controller); text from i18n.
import { nameOf } from './card.js';

/** → { title, loss (0–100), lines: [text] } | null */
export function previewModel(state, ui, data, t) {
  const cmd = ui.preview?.cmd, p = ui.preview?.attack;
  if (cmd?.type !== 'Attack' || !p) return null;
  const att = state.units[cmd.unit], tgt = state.units[cmd.target];
  if (!att || !tgt) return null;
  const name = u => nameOf(t, `unit.${u.sbps}.name`, u.sbps);
  const hpMax = tgt.members.reduce((n, m) => n + (data.units.ebps[m.ebps]?.hp ?? m.hp), 0);
  const loss = hpMax ? Math.round((100 * p.hpLoss.reduce((n, x) => n + x, 0)) / hpMax) : 0, w = p.weapons[0];
  return { title: `${name(att)} → ${name(tgt)}`, loss, lines: [
    t('ui.preview.loss', { n: loss }),
    ...(p.expectedKills > 0 ? [t('ui.preview.kills', { n: p.expectedKills })] : []),
    ...(p.suppression > 0 ? [t('ui.preview.suppression', { n: p.suppression })] : []),
    ...(w ? [`${nameOf(t, `ui.band.${w.band}`, w.band)} · ${t('ui.card.cover')} ${nameOf(t, `ui.cover.${w.cover}`, w.cover)}`] : []),
  ] };
}
