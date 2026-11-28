// Gives intents a meaning (SPEC §8). Tap an own unit to select it: its move tiles show. A mode (ui.mode) replaces them while
// the player prepares something else, so each step shows only its own tiles (highlights()):
//   attack  red: enemies the unit can attack; first tap previews, a second tap on the same one fires
//   skill   red: the castable range (hexes, or targets); first tap on a target shows the area (aoe), a second tap casts
//   place   blue: hexes where the chosen unit can be produced or the structure built; a tap places it
//   exit    blue: hexes where a passenger can get out; a tap gets it out
// A selected unit inside (garrison or transport) shows its exit tiles instead of move tiles. A selected unit taps its own
// transport (or a building) to go inside. A selected transport or supply vehicle marks adjacent own units with an icon
// (board / supply); a tap on one boards or resupplies it. UiState only; game state changes go through store.dispatch.
// Rules are asked of logic (reachable, previewAttack, validate), never computed here.
import { validate } from '../../logic/commands/index.js';
import { reachable } from '../../logic/movement/index.js';
import { previewAttack } from '../../logic/combat/index.js';
import { unitAt } from '../../logic/state/index.js';
import { producers, offers, priceOf, conversionOf, researchOffers, researchOf, doctrinesOf } from '../../logic/economy/index.js';
import { passengers } from '../../logic/transport/index.js';
import { buildable } from '../../logic/build/index.js';
import { abilitiesOf, skillReady, smokeHexes } from '../../logic/skills/index.js';
import { mapOf } from '../../logic/terrain/index.js';
import { disk, inside, key, fromKey, distance } from '../../logic/hex/index.js';

const BUTTONS = { emplace: 'Emplace', pack: 'Pack', hold: 'Hold', retreat: 'Retreat', exit: 'Exit', unload: 'Unload' };
/** The unit a tap on this hex means: one standing there or garrisoned there (passengers are inside their transport). */
const occupant = (s, h) => unitAt(s, h) ?? Object.values(s.units).find(u => u.fsm.location === 'GARRISONED' && u.pos.c === h.c && u.pos.r === h.r);
const same = (a, b) => a && b && a.c === b.c && a.r === b.r;

/** { store, data, onUiChange(ui), zoom } → { ui(), actions(), highlights(), onIntent(intent) }. zoom: the starting zoom (phones: larger hexes). */
export function createController({ store, data, onUiChange = () => {}, zoom: startZoom = 1 }) {
  // camera: the view angle stays fixed (SPEC §9: 35° above the ground); yaw turns in 60° steps, zoom scales the hexes
  // cardOpen: the unit card expanded (kept across selections); sheet: a top-bar sheet ('income' | 'vp') or null
  let ui = { selected: null, building: null, mode: null, preview: null, message: null, cardOpen: false, sheet: null, camera: { yaw: 45, zoom: startZoom } };
  const set = next => { ui = { ...ui, ...next }; onUiChange(ui); };
  const send = cmd => {
    const r = store.dispatch(cmd);
    set({ preview: null, mode: null, message: r.error ? `${cmd.type}: ${r.error}` : null });
    if (!store.getState().units[ui.selected]) set({ selected: null });
  };
  const ok = (s, cmd) => !validate(s, cmd, data);
  const hexes = s => { const out = []; for (let r = 0; r < s.map.rows; r++) for (let c = 0; c < s.map.cols; c++) out.push({ c, r }); return out; };

  /** The command a tap on the hex means in the current mode (skill, place, exit), or null. */
  function modeCommand(s, hex) {
    const m = ui.mode, side = s.match.side, here = occupant(s, hex);
    if (m?.kind === 'skill') return data.units.ability[m.ability].target === 'unit' ? { type: 'UseSkill', side, unit: ui.selected, ability: m.ability, target: here?.id }
      : { type: 'UseSkill', side, unit: ui.selected, ability: m.ability, hex };
    if (m?.kind === 'place') return ui.building ? { type: 'Produce', side, building: ui.building, sbps: m.sbps, hex } : { type: 'Build', side, unit: ui.selected, sbps: m.sbps, hex };
    if (m?.kind === 'exit') return { type: 'Exit', side, unit: m.unit, hex };
    return null;
  }

  /** What a selected transport / supply vehicle does to an adjacent own unit: resupply it, else board it. → { icon, cmd } | null */
  function iconFor(s, sel, other) {
    const side = s.match.side, supply = { type: 'Resupply', side, unit: sel.id, target: other.id }, board = { type: 'Board', side, unit: other.id, vehicle: sel.id };
    if (ok(s, supply)) return { icon: 'supply', cmd: supply };
    return ok(s, board) ? { icon: 'board', cmd: board } : null;
  }

  function tapHex({ c, r }) {
    const s = store.getState(), side = s.match.side, hex = { c, r }, here = occupant(s, hex), sel = s.units[ui.selected];
    const mc = modeCommand(s, hex);
    if (ui.mode?.kind === 'skill') {   // first tap: the area; a second tap on it casts
      if (same(ui.mode.at, hex)) return send(mc);
      const error = validate(s, mc, data);
      return set({ mode: { ...ui.mode, at: error ? null : hex }, message: error ? `${ui.mode.ability}: ${error}` : null });   // SPEC §8: no "tap again" text
    }
    if (mc) return send(mc);
    const building = producers(s, data).find(b => b.team === side && b.hexes.includes(`${c},${r}`));
    if (building) return set({ selected: null, building: building.id, mode: null, preview: null, message: null });
    if (sel && !sel.container) {   // the selected unit taps its transport or a building: in it goes
      const st = Object.entries(mapOf(s, data).structures).find(([, x]) => x.hexes.includes(`${c},${r}`))?.[0];
      const into = here && here.id !== sel.id && here.team === side ? { type: 'Board', side, unit: sel.id, vehicle: here.id } : st ? { type: 'Garrison', side, unit: sel.id, building: st } : null;
      if (into && ok(s, into)) return send(into);
      const icon = here && here.id !== sel.id && here.team === side && iconFor(s, sel, here);
      if (icon) return send(icon.cmd);
    }
    if (here && here.team === side) return set({ selected: here.id, building: null, mode: null, preview: null, message: null });
    if (!sel) return set({ preview: null, mode: null });
    if (sel.container && !here) return send({ type: 'Exit', side, unit: sel.id, hex });   // inside: a tap on a blue tile gets out there
    if (here) {
      const cmd = { type: 'Attack', side, unit: sel.id, target: here.id };
      if (ui.preview?.cmd?.type === 'Attack' && ui.preview.cmd.target === here.id) return send(cmd);
      const error = validate(s, cmd, data);
      return set({ mode: { kind: 'attack' }, preview: error ? null : { cmd, attack: previewAttack(s, data, sel.id, here.id) }, message: error ? `Attack: ${error}` : null });
    }
    if (ui.mode) return set({ mode: null, preview: null, message: null });   // an empty hex cancels the mode: back to moving
    const cmd = { type: 'Move', side, unit: sel.id, to: hex };
    if (ui.preview?.cmd?.type === 'Move' && same(ui.preview.cmd.to, hex)) return send(cmd);
    const error = validate(s, cmd, data);
    return set(error ? { preview: null, message: null } : { preview: { cmd, cost: reachable(s, data, sel.id).get(`${c},${r}`)?.cost }, message: null });
  }

  /** Tiles and icons to draw: { move, blue, target, aoe: [hex keys], icons: [{ unit, icon }] } (one mode at a time). */
  function highlights() {
    const s = store.getState(), side = s.match.side, sel = s.units[ui.selected], m = ui.mode;
    const out = { move: [], blue: [], target: [], aoe: [], icons: [] }, keys = list => list.map(key);
    if (m?.kind === 'place' || m?.kind === 'exit') out.blue = keys(hexes(s).filter(h => ok(s, modeCommand(s, h))));
    else if (m?.kind === 'skill') {
      const ab = data.units.ability[m.ability];
      out.target = ab.target === 'unit' ? Object.values(s.units).filter(u => ok(s, { type: 'UseSkill', side, unit: sel.id, ability: m.ability, target: u.id })).map(u => key(u.pos))
        : keys(hexes(s).filter(h => ok(s, modeCommand(s, h))));
      if (m.at) out.aoe = keys(ab.category === 'smoke' ? smokeHexes(s, { unit: sel.id, ability: m.ability, hex: m.at }, data)
        : disk(m.at, ab.spread_hex ?? 0).filter(h => inside(h, s.map.cols, s.map.rows)));
    } else if (m?.kind === 'attack') out.target = Object.values(s.units).filter(u => ok(s, { type: 'Attack', side, unit: sel.id, target: u.id })).map(u => key(u.pos));
    else if (sel) {
      if (sel.container) out.blue = keys(hexes(s).filter(h => ok(s, { type: 'Exit', side, unit: sel.id, hex: h })));
      else {
        out.move = [...reachable(s, data, sel.id)].filter(([k, v]) => v.stop && k !== key(sel.pos)).map(([k]) => k);
        if (out.move.length && !ok(s, { type: 'Move', side, unit: sel.id, to: fromKey(out.move[0]) })) out.move = [];   // cannot move now (set up, pinned, spent)
      }
      if (!sel.container) for (const u of Object.values(s.units)) {
        const i = u.id !== sel.id && u.team === side && distance(u.pos, sel.pos) <= 1 && u.fsm.location === 'ON_MAP' && iconFor(s, sel, u);
        if (i) out.icons.push({ unit: u.id, icon: i.icon });
      }
      if (out.icons.length) out.blue = out.icons.map(i => key(s.units[i.unit].pos));
    }
    return out;
  }

  function tapButton(id) {
    const s = store.getState(), side = s.match.side;
    if (id === 'rotateLeft' || id === 'rotateRight') return set({ camera: { ...ui.camera, yaw: (ui.camera.yaw + (id === 'rotateLeft' ? -60 : 60) + 360) % 360 } });
    if (id === 'zoomIn' || id === 'zoomOut') return zoom(id === 'zoomIn' ? 1.25 : 0.8);
    if (id === 'end') { set({ selected: null, building: null }); return send(s.match.side == null ? { type: 'StartMatch', side: null } : { type: 'EndTurn', side }); }
    if (id === 'card') return set({ cardOpen: !ui.cardOpen });
    if (id.startsWith('sheet:')) return set({ sheet: ui.sheet === id.slice(6) ? null : id.slice(6) });
    if (id === 'next') {   // the next own unit (after the selected one) that can still act
      const ready = Object.values(s.units).filter(u => u.team === side && u.fsm.life === 'ACTIVE' && u.fsm.action !== 'EXHAUSTED');
      const next = ready[(ready.findIndex(u => u.id === ui.selected) + 1) % (ready.length || 1)];
      return next ? set({ selected: next.id, building: null, mode: null, preview: null, message: null }) : undefined;
    }
    if (BUTTONS[id] && ui.selected) return send({ type: BUTTONS[id], side, unit: ui.selected });
    if (id === 'attack' && ui.selected) return set({ mode: { kind: 'attack' }, preview: null, message: 'Attack: tap a red target' });
    if (id.startsWith('produce:') && ui.building) {
      const drop = (data.units.sbps[id.slice(8)].traits || []).includes('paradrop');
      return set({ mode: { kind: 'place', sbps: id.slice(8) }, message: `${id.slice(8)}: tap a blue hex${drop ? ' (paradrop: anywhere)' : ''}` });
    }
    if (id.startsWith('doctrine:')) return send({ type: 'ChooseDoctrine', side, doctrine: id.slice(9) });
    if (id.startsWith('research:') && ui.building) return send({ type: 'Research', side, building: ui.building, research: id.slice(9) });
    if (id.startsWith('build:') && ui.selected) return set({ mode: { kind: 'place', sbps: id.slice(6) }, message: `${id.slice(6)}: tap a blue hex` });
    if (id.startsWith('exit:') && ui.selected) return set({ mode: { kind: 'exit', unit: id.slice(5) }, message: `${id.slice(5)}: tap a blue hex to get out` });
    if (id.startsWith('skill:') && ui.selected && data.units.ability[id.slice(6)].target === 'self') return send({ type: 'UseSkill', side, unit: ui.selected, ability: id.slice(6) });
    if (id.startsWith('skill:') && ui.selected) return set({ mode: { kind: 'skill', ability: id.slice(6), at: null }, preview: null, message: `${id.slice(6)}: tap a red ${data.units.ability[id.slice(6)].target === 'unit' ? 'target' : 'hex'}` });
    if (id.startsWith('rebuild:') && ui.selected) return send({ type: 'Rebuild', side, unit: ui.selected, structure: id.slice(8) });
    if (id.startsWith('work:') && ui.selected) return send({ type: 'Build', side, unit: ui.selected, site: id.slice(5) });
    if (id.startsWith('convert:') && ui.selected) return send({ type: 'Convert', side, unit: ui.selected, to: id.slice(8) });
    if (id.startsWith('upgrade:') && ui.selected) return send({ type: 'Upgrade', side, unit: ui.selected, upgrade: id.slice(8) });
    if (id.startsWith('garrison:') && ui.selected) return send({ type: 'Garrison', side, unit: ui.selected, building: id.slice(9) });
    if (id.startsWith('board:') && ui.selected) return send({ type: 'Board', side, unit: ui.selected, vehicle: id.slice(6) });
    return undefined;
  }

  /** Context buttons: what the selected building produces, or the selected unit's conversions (with why one is locked). */
  function actions() {
    const s = store.getState(), cost = c => Object.entries(c).map(([k, v]) => `${v} ${k.slice(0, 3)}`).join(' ') || 'free';
    if (ui.building) {
      const research = researchOffers(s, data, ui.building).map(id => {
        const r = researchOf(s, data, ui.building, id), error = validate(s, { type: 'Research', side: s.match.side, building: ui.building, research: id }, data);
        return { id: `research:${id}`, label: `⚗ ${id} (${cost(r.cost)}, ${r.turns} turns)${error ? ` [${error}]` : ''}`, disabled: !!error };
      });
      return [...offers(s, data, ui.building).map(id => ({ id: `produce:${id}`, label: `${id} (${cost(priceOf(id, data))})` })), ...research];
    }
    const u = s.units[ui.selected];
    // nothing selected: the side picks its doctrine once (CoH3 battlegroups)
    if (!u) return s.match.side && !s.teams[s.match.side].doctrine ? Object.entries(doctrinesOf(s, data, s.match.side))
      .map(([id, bg]) => ({ id: `doctrine:${id}`, label: `★ doctrine ${id} (${bg.units.length} units, ${bg.upgrades.length} upgrades)` })) : [];
    const conversions = data.rules.conversions.conversions.filter(c => c.from === u.sbps).map(c => {
      const error = validate(s, { type: 'Convert', side: s.match.side, unit: u.id, to: c.to }, data);
      return { id: `convert:${c.to}`, label: `→ ${c.to} (${cost(conversionOf(data, c.from, c.to).cost)})${error ? ` [${error}]` : ''}`, disabled: !!error };
    });
    const upgrades = (data.units.sbps[u.sbps].upgrades?.list || []).map(id => {
      const error = validate(s, { type: 'Upgrade', side: s.match.side, unit: u.id, upgrade: id }, data);
      return { id: `upgrade:${id}`, label: `+ ${id} (${cost(data.units.upgrade[id]?.cost ?? {})})${error ? ` [${error}]` : ''}`, disabled: !!error };
    });
    // go inside: every building or own transport the logic would let this unit enter now
    const enter = [...Object.keys(mapOf(s, data).structures).map(id => ['Garrison', 'building', id]), ...Object.keys(s.units).filter(id => id !== u.id).map(id => ['Board', 'vehicle', id])]
      .filter(([type, field, id]) => !validate(s, { type, side: s.match.side, unit: u.id, [field]: id }, data))
      .map(([type, , id]) => ({ id: `${type.toLowerCase()}:${id}`, label: `${type} ${id}` }));
    const inside = u.container ? [{ id: 'exit', label: `Exit ${u.container} (or tap a blue hex)` }] : [];
    const carried = passengers(s, u.id).length ? [{ id: 'unload', label: `Unload all (${passengers(s, u.id).map(p => p.id).join(', ')})` },
      ...passengers(s, u.id).map(p => ({ id: `exit:${p.id}`, label: `Exit ${p.id} ${p.sbps} (choose a hex)` }))] : [];
    const builds = buildable(u, data).map(id => ({ id: `build:${id}`, label: `Build ${id} (${cost(priceOf(id, data))}, ${data.units.sbps[id].build_turns ?? 1} turns)` }));
    const sites = Object.values(s.units).filter(x => x.fsm.life === 'CONSTRUCTING' && !validate(s, { type: 'Build', side: s.match.side, unit: u.id, site: x.id }, data))
      .map(x => ({ id: `work:${x.id}`, label: `Work on ${x.id} ${x.sbps} (${x.timers.build} left)` }));
    const skills = abilitiesOf(u, data).map(id => {
      const ab = data.units.ability[id], why = skillReady(s, u, id, data);
      const what = ab.category === 'smoke' ? `smoke radius ${ab.radius_hex}` : `${ab.shells}× ${ab.weapon}`;
      return { id: `skill:${id}`, label: `◎ ${id} (${cost(ab.cost ?? {})}, ${what}, cooldown ${ab.cooldown_turns})${why ? ` [${why}]` : ''}`, disabled: !!why };
    });
    const rebuilds = Object.keys(mapOf(s, data).structures).filter(id => !validate(s, { type: 'Rebuild', side: s.match.side, unit: u.id, structure: id }, data))
      .map(id => ({ id: `rebuild:${id}`, label: `Rebuild ${id}` }));
    const attack = { id: 'attack', label: 'Attack (show targets)' };
    return [attack, ...skills, ...enter, ...inside, ...carried, ...rebuilds, ...sites, ...builds, ...upgrades, ...conversions];
  }

  function zoom(factor) {
    set({ camera: { ...ui.camera, zoom: Math.round(Math.min(3, Math.max(0.5, ui.camera.zoom * factor)) * 100) / 100 } });
  }

  return {
    ui: () => ui,
    actions,
    highlights,
    onIntent(intent) {
      if (intent.type === 'tapHex') return tapHex(intent);
      if (intent.type === 'zoom') return zoom(intent.factor);
      if (intent.type === 'tapButton') return tapButton(intent.id);
      return undefined;
    },
  };
}
