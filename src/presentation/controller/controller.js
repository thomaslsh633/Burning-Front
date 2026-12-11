// Gives intents a meaning (SPEC §8). Tap an own unit to select it: its move tiles show. A mode (ui.mode) replaces them while
// the player prepares something else, so each step shows only its own tiles (highlights()):
//   attack  red: enemies the unit can attack (also shown with the move tiles); first tap previews, a second tap on the same one fires
//   skill   red: the castable range (hexes, or targets); first tap on a target shows the area (aoe), a second tap casts
//   place   blue: hexes where the chosen unit can be produced or the structure built; a tap places it
//   exit    blue: hexes where a passenger can get out; a tap gets it out
// A selected unit inside (garrison or transport) shows its exit tiles instead of move tiles. A selected unit taps its own
// transport (or a building) to go inside. A selected transport or supply vehicle marks adjacent own units with an icon
// (board / supply); a tap on one boards or resupplies it. D3-3e: a long press shows a unit (own or seen enemy) or a hex in
// the card without selecting it (ui.inspect); back leaves one step (inspect / sheet → mode → category → selection);
// undo takes back the last moves (store); rotate turns the map 60°. A tap off the map or on a hex the unit cannot use drops
// the mode, else the selection (tapOutside). UiState only; game state changes go through store.dispatch.
// Rules are asked of logic (reachable, previewAttack, validate), never computed here.
import { validate } from '../../logic/commands/index.js';
import { reachable } from '../../logic/movement/index.js';
import { previewAttack, firingWeapons, weaponRange, arcOf } from '../../logic/combat/index.js';
import { reinforceCost } from '../../logic/lifecycle/index.js';
import { overwatchWeapon } from '../../logic/turn/index.js';
import { unitAt } from '../../logic/state/index.js';
import { producers, offers, priceOf, researchOffers, researchOf, doctrinesOf, canAfford, population, hasUnlock, buildingOf } from '../../logic/economy/index.js';
import { passengers } from '../../logic/transport/index.js';
import { buildable } from '../../logic/build/index.js';
import { abilitiesOf, skillReady, smokeHexes } from '../../logic/skills/index.js';
import { mapOf } from '../../logic/terrain/index.js';
import { deploying } from '../../logic/mission/index.js';
import { visibleHexes, canSee, sightLine, eyeHeight, coverAgainst } from '../../logic/vision/index.js';
import { disk, inside, key, fromKey, distance, angle, arcContains } from '../../logic/hex/index.js';

const BUTTONS = { emplace: 'Emplace', pack: 'Pack', hold: 'Hold', retreat: 'Retreat', reinforce: 'Reinforce', exit: 'Exit', unload: 'Unload' };
/** The unit a tap on this hex means: one standing there or garrisoned there (passengers are inside their transport). */
const occupant = (s, h) => unitAt(s, h) ?? Object.values(s.units).find(u => u.fsm.location === 'GARRISONED' && u.pos.c === h.c && u.pos.r === h.r);
const same = (a, b) => a && b && a.c === b.c && a.r === b.r;

/** { store, data, onUiChange(ui), zoom } → { ui(), actions(), highlights(), canUndo(), onIntent(intent) }. zoom: the starting zoom (phones: larger hexes). */
export function createController({ store, data, onUiChange = () => {}, zoom: startZoom = 1 }) {
  // camera: the view angle stays fixed (SPEC §9: 35° above the ground); yaw turns freely (buttons / keys 60°, a twist by its angle; the board eases toward it), zoom scales the hexes
  // cardOpen: the unit card expanded (kept across selections); sheet: a top-bar sheet ('income' | 'vp') or null
  // pick: the tray tile picked by a first tap (its detail shows); trayCat: the secondary tray open (a category), or null
  // inspect: a long press's subject shown in the card without selecting it ({ unit } or { hex }); the next tap closes it
  let ui = { selected: null, building: null, mode: null, preview: null, message: null, cardOpen: false, sheet: null, pick: null, trayCat: null, inspect: null, camera: { yaw: 45, zoom: startZoom } };
  const set = next => { ui = { ...ui, ...next }; onUiChange(ui); };
  const send = cmd => {
    const r = store.dispatch(cmd);
    set({ preview: null, mode: null, pick: null, message: r.error ? `${cmd.type}: ${r.error}` : null });
    if (!store.getState().units[ui.selected]) set({ selected: null });
  };
  const ok = (s, cmd) => !validate(s, cmd, data);
  const hexes = s => { const out = []; for (let r = 0; r < s.map.rows; r++) for (let c = 0; c < s.map.cols; c++) out.push({ c, r }); return out; };

  /** The command a tap on the hex means in the current mode (skill, place, exit), or null. */
  function modeCommand(s, hex) {
    const m = ui.mode, side = s.match.side, here = occupant(s, hex);
    if (m?.kind === 'skill') return data.units.ability[m.ability].target === 'unit' ? { type: 'UseSkill', side, unit: ui.selected, ability: m.ability, target: here?.id }
      : { type: 'UseSkill', side, unit: ui.selected, ability: m.ability, hex };
    if (m?.kind === 'place' && m.deploy) return { type: 'Deploy', side, sbps: m.sbps, hex };   // mission deployment (side null)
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

  /** The turn stage: a tap or drag on the map points the unit straight at that hex, any angle (shown by its arc; confirm turns it). */
  function aim(hex) {
    const sel = store.getState().units[ui.selected];
    if (ui.mode?.kind !== 'turn' || !sel || same(hex, sel.pos)) return undefined;
    const facing = (Math.round((angle(sel.pos, hex) / 60) * 1000) / 1000) % 6;
    return facing === ui.mode.facing ? undefined : set({ mode: { ...ui.mode, facing } });
  }

  function tapHex({ c, r }) {
    if (ui.mode?.kind === 'turn') return aim({ c, r });
    const s = store.getState(), side = s.match.side, hex = { c, r }, here = occupant(s, hex), sel = s.units[ui.selected];
    const mc = modeCommand(s, hex);
    if (ui.mode?.kind === 'skill') {   // first tap: the area; a second tap on it casts
      if (same(ui.mode.at, hex)) return send(mc);
      const error = validate(s, mc, data);
      return set({ mode: { ...ui.mode, at: error ? null : hex }, message: error ? `${ui.mode.ability}: ${error}` : null });   // SPEC §8: no "tap again" text
    }
    if (mc) return send(mc);
    const building = producers(s, data).find(b => b.team === side && b.hexes.includes(`${c},${r}`));
    if (building) return set({ selected: null, building: building.id, mode: null, preview: null, message: null, pick: null, trayCat: null });
    if (sel && !sel.container) {   // the selected unit taps its transport or a building: in it goes
      const st = Object.entries(mapOf(s, data).structures).find(([, x]) => x.hexes.includes(`${c},${r}`))?.[0];
      const into = here && here.id !== sel.id && here.team === side ? { type: 'Board', side, unit: sel.id, vehicle: here.id } : st ? { type: 'Garrison', side, unit: sel.id, building: st } : null;
      if (into && ok(s, into)) return send(into);
      const icon = here && here.id !== sel.id && here.team === side && iconFor(s, sel, here);
      if (icon) return send(icon.cmd);
    }
    if (here && here.team === side) return set({ selected: here.id, building: null, mode: null, preview: null, message: null, pick: null, trayCat: null });
    if (!sel) return set({ preview: null, mode: null });
    if (sel.container && !here) return send({ type: 'Exit', side, unit: sel.id, hex });   // inside: a tap on a blue tile gets out there
    if (here) {
      const cmd = { type: 'Attack', side, unit: sel.id, target: here.id };
      if (ui.preview?.cmd?.type === 'Attack' && ui.preview.cmd.target === here.id) return send(cmd);
      const error = validate(s, cmd, data);
      return set({ mode: { kind: 'attack' }, preview: error ? null : { cmd, attack: previewAttack(s, data, sel.id, here.id) }, message: error ? `Attack: ${error}` : null });
    }
    if (ui.mode) return set({ mode: null, preview: null, message: null, pick: null });   // an empty hex cancels the mode: back to moving
    const cmd = { type: 'Move', side, unit: sel.id, to: hex };
    if (ui.preview?.cmd?.type === 'Move' && same(ui.preview.cmd.to, hex)) return send(cmd);
    const error = validate(s, cmd, data);
    return error ? cancel() : set({ preview: { cmd, cost: reachable(s, data, sel.id).get(`${c},${r}`)?.cost }, message: null });   // a hex it cannot reach: deselect
  }

  /** A tap outside what can be chosen (playtest 2026-12-11): it drops the mode or preview, else the selection. */
  function cancel() {
    return ui.mode || ui.preview ? set({ mode: null, preview: null, message: null, pick: null })
      : set({ selected: null, building: null, preview: null, message: null, pick: null, trayCat: null });
  }

  // The state is immutable: vision and reach are worked out once per state (and unit), not on every redraw.
  let fogMemo = { state: null }, reachMemo = { state: null }, targetMemo = { state: null };
  /** Hex keys of the units the selected one can attack now (red outlines; attack mode and plain selection alike). */
  function targetsOf(s, id) {
    if (targetMemo.state !== s || targetMemo.id !== id) targetMemo = { state: s, id, keys: Object.values(s.units).filter(u => u.team && u.team !== s.units[id].team && ok(s, { type: 'Attack', side: s.match.side, unit: id, target: u.id })).map(u => key(u.pos)) };
    return targetMemo.keys;
  }
  function fogOf(s, side) {
    if (fogMemo.state !== s) {
      const seen = visibleHexes(s, data, side);
      fogMemo = { state: s, fog: hexes(s).map(key).filter(k => !seen.has(k)),
        hidden: Object.values(s.units).filter(u => u.team && u.team !== side && !canSee(s, data, side, u, seen)).map(u => u.id) };
    }
    return fogMemo;
  }
  function reachOf(s, id) {
    if (reachMemo.state !== s || reachMemo.id !== id) {
      const reach = reachable(s, data, id), first = [...reach.keys()].find(k => k !== key(s.units[id].pos) && reach.get(k).stop);
      // can it move at all now (set up, pinned, spent)? one Move check stands for every tile
      reachMemo = { state: s, id, reach, canMove: !!first && ok(s, { type: 'Move', side: s.match.side, unit: id, to: fromKey(first) }) };
    }
    return reachMemo;
  }

  /** Tiles and icons to draw: { move, blue, target, aoe: [hex keys], icons: [{ unit, icon }], arc, fog, hidden, path, los, cover }
   * (one mode at a time). fog: hex keys the side does not see; hidden: enemy unit ids it cannot see (not drawn); path: the move
   * preview's hexes with the cost so far; los: the attack preview's sight line ('clear' | 'obscured' | 'blocked'); cover: the
   * cover the destination gives against the nearest seen enemy.
   * arc: the selected unit's firing arc (combat.arcOf: MG teams, anti-tank teams, fixed vehicle guns) — { pos, facing, deg, range, hexes (in range and arc) };
 * in the turn stage it follows the facing being chosen. */
  function highlights() {
    const s = store.getState(), side = s.match.side, sel = s.units[ui.selected], m = ui.mode;
    const out = { move: [], blue: [], target: [], aoe: [], icons: [], arc: null, fog: [], hidden: [], path: [], los: null, cover: null }, keys = list => list.map(key);
    if (side) {   // fog of war for the side to move (hot-seat: the curtain hides the switch, D3-4)
      const f = fogOf(s, side);
      out.fog = f.fog; out.hidden = f.hidden;
    }
    const pv = ui.preview?.cmd;
    if (sel && pv?.type === 'Move') {
      const reach = reachOf(s, sel.id).reach;
      for (let k = key(pv.to); k; k = reach.get(k)?.prev) out.path.unshift({ key: k, cost: reach.get(k)?.cost ?? 0 });
      const enemies = Object.values(s.units).filter(u => u.team && u.team !== side && !out.hidden.includes(u.id) && u.fsm.location !== 'LOADED');
      const near = enemies.sort((a, b) => distance(a.pos, pv.to) - distance(b.pos, pv.to))[0];
      if (near) out.cover = { hex: pv.to, kind: coverAgainst(s, data, { ...sel, pos: pv.to }, near.pos) };
    }
    if (sel && pv?.type === 'Attack' && s.units[pv.target]) {
      const tgt = s.units[pv.target], line = sightLine(s, data, sel.pos, tgt.pos, eyeHeight(sel, data));
      out.los = { from: sel.pos, to: tgt.pos, kind: line.block ? 'blocked' : line.obscured ? 'obscured' : 'clear' };
    }
    const arced = sel ? firingWeapons(sel, data).filter(w => w.weapon.attack && arcOf(sel, w, data) < 360).sort((a, b) => b.weapon.attack.range_hex.max - a.weapon.attack.range_hex.max)[0] : null;
    if (arced) {   // hexes: the tiles inside the fan the weapon reaches (legacy isInArcDeg; playtest 2026-12-11)
      const facing = m?.kind === 'turn' ? m.facing : arced.mount === 'turret' ? sel.turretFacing : sel.facing, deg = arcOf(sel, arced, data), range = weaponRange(sel, arced, data);
      const hexes = keys(disk(sel.pos, range).filter(h => inside(h, s.map.cols, s.map.rows) && distance(sel.pos, h) >= Math.max(1, arced.weapon.attack.range_hex.min ?? 0) && arcContains(sel.pos, facing, deg, h)));
      out.arc = { pos: sel.pos, facing, deg, range, hexes };
    } else if (sel && m?.kind === 'turn') out.arc = { pos: sel.pos, facing: m.facing, deg: 60, range: 2, hexes: [] };   // no arc: a short wedge shows the hull's new facing
    if (m?.kind === 'place' || m?.kind === 'exit') out.blue = keys(hexes(s).filter(h => ok(s, modeCommand(s, h))));
    else if (m?.kind === 'skill') {
      const ab = data.units.ability[m.ability];
      out.target = ab.target === 'unit' ? Object.values(s.units).filter(u => ok(s, { type: 'UseSkill', side, unit: sel.id, ability: m.ability, target: u.id })).map(u => key(u.pos))
        : keys(hexes(s).filter(h => ok(s, modeCommand(s, h))));
      if (m.at) out.aoe = keys(ab.category === 'smoke' ? smokeHexes(s, { unit: sel.id, ability: m.ability, hex: m.at }, data)
        : disk(m.at, ab.spread_hex ?? 0).filter(h => inside(h, s.map.cols, s.map.rows)));
    } else if (m?.kind === 'attack') out.target = targetsOf(s, sel.id);
    else if (sel) {
      if (sel.team === side) out.target = targetsOf(s, sel.id);   // enemies in range show with the move tiles (playtest 2026-12-11)
      if (sel.container) out.blue = keys(hexes(s).filter(h => ok(s, { type: 'Exit', side, unit: sel.id, hex: h })));
      else {
        const r = reachOf(s, sel.id);
        out.move = r.canMove ? [...r.reach].filter(([k, v]) => v.stop && k !== key(sel.pos)).map(([k]) => k) : [];   // cannot move now (set up, pinned, spent)
      }
      if (!sel.container) for (const u of Object.values(s.units)) {
        const i = u.id !== sel.id && u.team === side && distance(u.pos, sel.pos) <= 1 && u.fsm.location === 'ON_MAP' && iconFor(s, sel, u);
        if (i) out.icons.push({ unit: u.id, icon: i.icon });
      }
      if (out.icons.length) out.blue = out.icons.map(i => key(s.units[i.unit].pos));
    }
    return out;
  }

  /** Long press: the unit there (own, or an enemy the side sees) or else the hex, shown in the card without selecting. */
  function inspect({ c, r }) {
    const s = store.getState(), side = s.match.side, here = occupant(s, { c, r });
    const seen = here && (!side || here.team === side || !fogOf(s, side).hidden.includes(here.id));
    return set({ inspect: seen ? { unit: here.id } : { hex: { c, r } } });
  }

  /** Back (Esc / Android back): close a sheet or the inspect card, else leave the mode, else the category, else deselect. */
  function back() {
    if (ui.inspect || ui.sheet) return set({ inspect: null, sheet: null });
    if (ui.mode || ui.preview) return set({ mode: null, preview: null, message: null, pick: null });
    if (ui.trayCat || ui.pick) return set({ trayCat: null, pick: null });
    return ui.selected || ui.building ? set({ selected: null, building: null, message: null }) : undefined;
  }

  function tapButton(id) {
    const s = store.getState(), side = s.match.side;
    if (id === 'undo') return store.undo() ? set({ mode: null, preview: null, pick: null, message: null }) : undefined;   // moves only (store)
    if (id === 'rotateLeft' || id === 'rotateRight') return set({ camera: { ...ui.camera, yaw: (ui.camera.yaw + (id === 'rotateLeft' ? -60 : 60) + 360) % 360 } });
    if (id === 'zoomIn' || id === 'zoomOut') return zoom(id === 'zoomIn' ? 1.25 : 0.8);
    if (id === 'end') { set({ selected: null, building: null }); return send(s.match.side == null ? { type: 'StartMatch', side: null } : { type: 'EndTurn', side }); }
    if (id === 'card') return set({ cardOpen: !ui.cardOpen });
    if (id.startsWith('sheet:')) return set({ sheet: ui.sheet === id.slice(6) ? null : id.slice(6) });
    if (id === 'next') {   // the next own unit (after the selected one) that can still act
      const ready = Object.values(s.units).filter(u => u.team === side && u.fsm.life === 'ACTIVE' && u.fsm.action !== 'EXHAUSTED');
      const next = ready[(ready.findIndex(u => u.id === ui.selected) + 1) % (ready.length || 1)];
      return next ? set({ selected: next.id, building: null, mode: null, preview: null, message: null, pick: null, trayCat: null }) : undefined;
    }
    if (BUTTONS[id] && ui.selected) return send({ type: BUTTONS[id], side, unit: ui.selected });
    if (id === 'attack' && ui.selected) return set({ mode: { kind: 'attack' }, preview: null, message: null });
    if (id.startsWith('produce:') && ui.building) {
      return set({ mode: { kind: 'place', sbps: id.slice(8) }, message: null });   // paradrop squads: the blue tiles cover the map
    }
    if (id.startsWith('doctrine:')) return send({ type: 'ChooseDoctrine', side, doctrine: id.slice(9) });
    if (id.startsWith('research:') && ui.building) return send({ type: 'Research', side, building: ui.building, research: id.slice(9) });
    if (id.startsWith('deploy:')) return set({ mode: { kind: 'place', sbps: id.slice(7), deploy: true }, message: null });
    if (id.startsWith('build:') && ui.selected) return set({ mode: { kind: 'place', sbps: id.slice(6) }, message: null });
    if (id.startsWith('exit:') && ui.selected) return set({ mode: { kind: 'exit', unit: id.slice(5) }, message: null });
    if (id.startsWith('skill:') && ui.selected && data.units.ability[id.slice(6)].target === 'self') return send({ type: 'UseSkill', side, unit: ui.selected, ability: id.slice(6) });
    if (id.startsWith('skill:') && ui.selected) return set({ mode: { kind: 'skill', ability: id.slice(6), at: null }, preview: null, message: null });
    if (id === 'turn' && ui.selected) return set({ mode: { kind: 'turn', facing: s.units[ui.selected].facing }, preview: null, message: null });
    if (id === 'turn:confirm' && ui.mode?.kind === 'turn') return send({ type: 'Turn', side, unit: ui.selected, facing: ui.mode.facing });
    if (id === 'turn:cancel') return set({ mode: null, pick: null });
    if (id.startsWith('rebuild:') && ui.selected) return send({ type: 'Rebuild', side, unit: ui.selected, structure: id.slice(8) });
    if (id.startsWith('convert:') && ui.selected) return send({ type: 'Convert', side, unit: ui.selected, to: id.slice(8) });
    if (id.startsWith('upgrade:') && ui.selected) return send({ type: 'Upgrade', side, unit: ui.selected, upgrade: id.slice(8) });
    if (id.startsWith('garrison:') && ui.selected) return send({ type: 'Garrison', side, unit: ui.selected, building: id.slice(9) });
    if (id.startsWith('board:') && ui.selected) return send({ type: 'Board', side, unit: ui.selected, vehicle: id.slice(6) });
    return undefined;
  }

  /**
   * The tray's items for the current selection (docs/ui-ux-plan.md §4.4; legacy v214 tile tray): what the selected unit can
   * order, what the selected building produces and researches, or (nothing selected) the doctrines. Each item:
   * { id (the tapButton id), group: act | tgl | mun | wpn | bld | rec | res, kind (icon), ref: { type, id } (name lookup),
   *   cat? (the secondary tray it sits in: build, weapons, rotate, emplace, production, research; none: the primary tray),
   *   cost?, sub?: { cooldown | turns | left }, why (reason code or null), targeted (picks a hex / unit next), instant (one tap), locked,
   *   label and disabled (the greybox's text buttons) }. Logic decides every why; this only lists.
   */
  function actions() {
    const s = store.getState(), side = s.match.side;
    const costText = c => Object.entries(c ?? {}).map(([k, v]) => `${v} ${k.slice(0, 3)}`).join(' ') || 'free';
    const why = cmd => validate(s, { side, ...cmd }, data);
    const item = (id, group, kind, ref, x = {}) => ({ id, group, kind, ref, why: null, targeted: false, locked: false, ...x,
      label: `${ref.id}${x.cost ? ` (${costText(x.cost)})` : ''}${x.why ? ` [${x.why}]` : ''}`, disabled: !!x.why });
    if (deploying(s) && !ui.selected) {   // mission deployment: the allowed units, bought with the budget into the zone
      const m = data.missions[s.mission.id], team = m.player;
      return m.sides[team].allowed.map(id => item(`deploy:${id}`, 'rec', data.units.sbps[id].kind, { type: 'unit', id },
        { cost: priceOf(id, data), targeted: true, why: canAfford(s, team, priceOf(id, data)) ? null : 'cannot_afford' }));
    }
    if (ui.building) {
      const b = producers(s, data).find(x => x.id === ui.building), team = b?.team;
      if (!b) return [];
      const lists = buildingOf(s, data, b.id)?.lists ?? {}, cap = data.balance.economy.population_cap, pop = population(s, data, team);
      const produce = offers(s, data, b.id).map(id => {
        const cost = priceOf(id, data), unitPop = data.units.sbps[id].pop ?? 0;
        return item(`produce:${id}`, 'rec', data.units.sbps[id].kind, { type: 'unit', id }, { cat: 'production', cost, targeted: true,
          why: !canAfford(s, team, cost) ? 'cannot_afford' : pop + unitPop > cap ? 'population_cap' : null });
      });
      const locked = [...(lists.research ?? []).map(id => [id, 'needs_research']), ...(lists.doctrine ?? []).map(id => [id, 'needs_doctrine'])]
        .filter(([id]) => data.units.sbps[id] && !hasUnlock(s, team, id))
        .map(([id, reason]) => item(`locked:${id}`, 'rec', data.units.sbps[id].kind, { type: 'unit', id }, { cat: 'production', cost: priceOf(id, data), why: reason, locked: true }));
      const research = researchOffers(s, data, b.id).map(id => {
        const r = researchOf(s, data, b.id, id);
        return item(`research:${id}`, 'res', 'research', { type: r.unlocks === 'unit' ? 'unit' : 'upgrade', id }, { cat: 'research', cost: r.cost, sub: { turns: r.turns },
          why: why({ type: 'Research', building: b.id, research: id }) });
      });
      return [...produce, ...locked, ...research];
    }
    const u = s.units[ui.selected];
    if (u && ui.mode?.kind === 'turn') return [   // the turn stage: only confirm and cancel
      item('turn:confirm', 'act', 'confirm', { type: 'action', id: 'turn_confirm' }, { instant: true, why: why({ type: 'Turn', unit: u.id, facing: ui.mode.facing }) }),
      item('turn:cancel', 'act', 'cancel', { type: 'action', id: 'turn_cancel' }, { instant: true })];
    // nothing selected: the side picks its doctrine once (CoH3 battlegroups)
    if (!u) return side && !s.teams[side].doctrine ? Object.entries(doctrinesOf(s, data, side))
      .map(([id]) => item(`doctrine:${id}`, 'act', 'doctrine', { type: 'doctrine', id })) : [];
    if (u.team !== side) return [];
    const order = (id, type, kind, x = {}) => item(id, 'act', kind, { type: 'action', id }, { why: why({ type, unit: u.id, ...x.cmd }), ...x });
    const act = [order('attack', 'Attack', 'attack', { targeted: true, why: u.budget.action > 0 ? null : 'no_action_left' })];
    // heavy weapons: set up / pack and rotate in one category; vehicles: rotate in the primary tray. Rotate opens the turn
    // stage: drag on the map to point the unit, then confirm (legacy v188)
    if (u.kind === 'team_weapon') act.push(u.fsm.stance === 'MOBILE' ? order('emplace', 'Emplace', 'emplace', { cat: 'emplace' }) : order('pack', 'Pack', 'pack', { cat: 'emplace' }));
    if (['team_weapon', 'vehicle'].includes(u.kind)) act.push(item('turn', 'tgl', 'turn', { type: 'action', id: 'turn' }, { targeted: true, ...(u.kind === 'team_weapon' ? { cat: 'emplace' } : {}) }));
    if (overwatchWeapon(u, data)) act.push(order('hold', 'Hold', 'hold'));
    if (['squad', 'team_weapon'].includes(u.kind)) act.push(order('retreat', 'Retreat', 'retreat'));
    if (u.members.some(m => m.hp <= 0) && why({ type: 'Reinforce', unit: u.id }) !== 'cannot_reinforce') act.push(order('reinforce', 'Reinforce', 'reinforce', { cost: reinforceCost(u, data) }));
    // go inside: every building or own transport the logic would let this unit enter now
    for (const [type, field, id] of [...Object.keys(mapOf(s, data).structures).map(id => ['Garrison', 'building', id]), ...Object.keys(s.units).filter(id => id !== u.id).map(id => ['Board', 'vehicle', id])]) {
      if (!why({ type, unit: u.id, [field]: id })) act.push(item(`${type.toLowerCase()}:${id}`, 'act', type.toLowerCase(), { type: 'action', id: type.toLowerCase() }));
    }
    if (u.container) act.push(order('exit', 'Exit', 'exit'));
    if (passengers(s, u.id).length) act.push(order('unload', 'Unload', 'unload'),
      ...passengers(s, u.id).map(p => item(`exit:${p.id}`, 'act', 'exit', { type: 'unit', id: p.sbps }, { targeted: true })));
    for (const id of Object.keys(mapOf(s, data).structures)) if (!why({ type: 'Rebuild', unit: u.id, structure: id })) act.push(item(`rebuild:${id}`, 'act', 'build', { type: 'action', id: 'rebuild' }));
    const mun = abilitiesOf(u, data).map(id => {
      const ab = data.units.ability[id];
      return item(`skill:${id}`, 'mun', ab.category === 'smoke' ? 'smoke' : ab.target === 'unit' ? 'skill_unit' : 'skill', { type: 'ability', id },
        { cost: ab.cost, sub: { cooldown: u.cooldowns[id] ?? 0 }, targeted: ab.target !== 'self', why: skillReady(s, u, id, data) });
    });
    const wpn = [
      ...(data.units.sbps[u.sbps].upgrades?.list || []).map(id => item(`upgrade:${id}`, 'wpn', 'upgrade', { type: 'upgrade', id },
        { cat: 'weapons', cost: data.units.upgrade[id]?.cost, why: why({ type: 'Upgrade', unit: u.id, upgrade: id }) })),
      ...data.rules.conversions.conversions.filter(c => c.from === u.sbps).map(c => item(`convert:${c.to}`, 'wpn', 'convert', { type: 'unit', id: c.to },
        { cat: 'weapons', cost: c.cost, why: why({ type: 'Convert', unit: u.id, to: c.to }) })),
    ];
    const bld = buildable(u, data).map(id => item(`build:${id}`, 'bld', 'structure', { type: 'unit', id }, { cat: 'build', cost: priceOf(id, data), sub: { turns: data.units.sbps[id].build_turns ?? 1 }, targeted: true }));
    return [...act, ...mun, ...wpn, ...bld];
  }

  /** A tray tile tapped (two-tap, legacy v214): the first tap picks it (its detail shows; a targeted one shows its tiles at once),
   * a second tap on a picked untargeted one does it. A locked or refused tile only shows its detail. */
  function pickButton(id) {
    if (id.startsWith('cat:')) return set({ trayCat: id === 'cat:back' ? null : id.slice(4), pick: null, mode: null, preview: null });
    const a = actions().find(x => x.id === id);
    if (!a) return undefined;
    if (a.instant) return a.why ? set({ pick: id }) : tapButton(id);
    if (ui.pick === id && !a.targeted && !a.why) return tapButton(id);
    set({ pick: id, message: null });
    return a.targeted && !a.why ? tapButton(id) : undefined;
  }

  function zoom(factor) {
    set({ camera: { ...ui.camera, zoom: Math.round(Math.min(3, Math.max(0.5, ui.camera.zoom * factor)) * 100) / 100 } });
  }

  return {
    ui: () => ui,
    actions,
    highlights,
    canUndo: () => store.canUndo(),
    onIntent(intent) {
      if (ui.inspect && ['tapHex', 'tapButton', 'pickButton'].includes(intent.type)) {   // a tap first closes the inspect card
        ui = { ...ui, inspect: null };
        if (intent.type === 'tapHex') return onUiChange(ui);
      }
      if (intent.type === 'tapHex') return tapHex(intent);
      if (intent.type === 'tapOutside') return ui.inspect ? onUiChange(ui = { ...ui, inspect: null }) : cancel();
      if (intent.type === 'longPress') return inspect(intent);
      if (intent.type === 'back') return back();
      if (intent.type === 'rotate') return set({ camera: { ...ui.camera, yaw: (((ui.camera.yaw + (intent.deg ?? 60 * intent.step)) % 360) + 360) % 360 } });
      if (intent.type === 'zoom') return zoom(intent.factor);
      if (intent.type === 'tapButton') return tapButton(intent.id);
      if (intent.type === 'pickButton') return pickButton(intent.id);
      if (intent.type === 'dragHex') return aim(intent);
      return undefined;
    },
  };
}
