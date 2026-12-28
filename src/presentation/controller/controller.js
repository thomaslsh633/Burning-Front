// Gives intents a meaning (SPEC §8): owns UiState and sends commands to the store. What a tap on the map means and which
// tiles show depend on ui.mode, one file per mode, looked up in MODES (each { tap, tiles, drag? }):
//   move.js    no mode: select, go inside, board / resupply, preview and confirm a move; an enemy starts attack mode
//   attack.js  red outlines on attackable enemies; first tap previews, a second tap on the same one fires
//   skill.js   red outlines on the castable range; first tap shows the area, a second tap casts
//   place.js   place / exit: blue tiles where a unit is produced, deployed, built or gets out; a tap does it
//   turn.js    the turn stage: tap or drag points the unit at any angle; confirm turns it
// Here: selection and buttons, the tray (actions), the tiles every mode shares (fog, arc, move path, sight line), a long
// press shows a unit or hex in the card (ui.inspect), back leaves one step (inspect / sheet → mode → category →
// selection), a tap off the map drops the mode, else the selection (tapOutside), undo, camera. Rules are asked of logic
// (reachable, previewAttack, validate), never computed here.
import { validate } from '../../logic/commands/index.js';
import { reachable } from '../../logic/movement/index.js';
import { firingWeapons, weaponRange, arcOf } from '../../logic/combat/index.js';
import { reinforceCost } from '../../logic/lifecycle/index.js';
import { overwatchWeapon } from '../../logic/turn/index.js';
import { producers, offers, priceOf, researchOffers, researchOf, doctrinesOf, canAfford, population, hasUnlock, buildingOf } from '../../logic/economy/index.js';
import { passengers } from '../../logic/transport/index.js';
import { buildable, rebuildOf, rebuildCost, fortifyKinds, canSweep, detectedMines } from '../../logic/build/index.js';
import { abilitiesOf, skillReady, strikeHexes } from '../../logic/skills/index.js';
import { mapOf, mineKeys, edgeAt, asCover } from '../../logic/terrain/index.js';
import { deploying } from '../../logic/mission/index.js';
import { visibleHexes, canSee, sightLine, eyeHeight, coverAgainst, coverEntry, receivesCover, soundHexes } from '../../logic/vision/index.js';
import { maxRange } from '../../logic/ai/index.js';
import { disk, inside, key, fromKey, distance, arcContains, neighbours, equals } from '../../logic/hex/index.js';
import { occupant, allHexes } from './shared.js';
import { move } from './move.js';
import { attack } from './attack.js';
import { skill } from './skill.js';
import { place, exit } from './place.js';
import { turn } from './turn.js';

const MODES = { move, attack, skill, place, exit, turn };
const BUTTONS = { emplace: 'Emplace', pack: 'Pack', hold: 'Hold', retreat: 'Retreat', reinforce: 'Reinforce', exit: 'Exit', unload: 'Unload' };
const WEAPON_EFFECTS = ['add_weapon', 'replace_weapon'];   // an upgrade made only of these is listed under Weapons

/** { store, data, onUiChange(ui), zoom } → { ui(), actions(), highlights(), canUndo(), onIntent(intent) }. zoom: the starting zoom (phones: larger hexes). */
export function createController({ store, data, onUiChange = () => {}, zoom: startZoom = 1 }) {
  // camera: the view angle stays fixed (SPEC §9: 35° above the ground); yaw turns freely (buttons / keys 60°, a twist by its angle; the board eases toward it), zoom scales the hexes
  // cardOpen: the unit card expanded (kept across selections); sheet: a top-bar sheet ('income' | 'vp') or null
  // pick: the tray tile picked by a first tap (its detail shows); trayCat: the secondary tray open (a category), or null
  // inspect: a long press's subject shown in the card without selecting it ({ unit } or { hex }); the next tap closes it
  // roster: the roster drawer open (docs/roster-panel-plan.md); a tap on the map or Back closes it first
  let ui = { selected: null, building: null, mode: null, preview: null, message: null, cardOpen: false, sheet: null, pick: null, trayCat: null, inspect: null, roster: false, camera: { yaw: 45, zoom: startZoom } };
  const set = next => { ui = { ...ui, ...next }; onUiChange(ui); };
  const send = cmd => {
    const r = store.dispatch(cmd);
    set({ preview: null, mode: null, pick: null, message: r.error ?? null });   // a reason code; the HUD shows its text (data/i18n reason.*)
    if (!store.getState().units[ui.selected]) set({ selected: null });
  };
  const ok = (s, cmd) => !validate(s, cmd, data);
  // what a mode file sees of the controller
  const ctl = { data, get ui() { return ui; }, set, send, cancel, ok, why: (s, cmd) => validate(s, cmd, data), reachOf, targetsOf };
  const mode = () => MODES[ui.mode?.kind ?? 'move'];
  const tapHex = ({ c, r }) => mode().tap(ctl, store.getState(), { c, r });

  /** A tap outside what can be chosen (playtest 2026-12-11): it drops the mode or preview, else the selection. */
  function cancel() {
    return ui.mode || ui.preview ? set({ mode: null, preview: null, message: null, pick: null })
      : set({ selected: null, building: null, preview: null, message: null, pick: null, trayCat: null });
  }

  // The state is immutable: vision and reach are worked out once per state (and unit), not on every redraw.
  let fogMemo = { state: null }, reachMemo = { state: null }, targetMemo = { state: null }, bandMemo = { state: null }, shieldMemo = { state: null };
  /** Hex keys of the units the selected one can attack now (red outlines; attack mode and plain selection alike). */
  function targetsOf(s, id) {
    if (targetMemo.state !== s || targetMemo.id !== id) targetMemo = { state: s, id, keys: Object.values(s.units).filter(u => u.team && u.team !== s.units[id].team && ok(s, { type: 'Attack', side: s.match.side, unit: id, target: u.id })).map(u => key(u.pos)) };
    return targetMemo.keys;
  }
  function fogOf(s, side) {
    if (fogMemo.state !== s) {
      const seen = visibleHexes(s, data, side);
      fogMemo = { state: s, fog: allHexes(s).map(key).filter(k => !seen.has(k)),
        hidden: Object.values(s.units).filter(u => u.team && u.team !== side && !canSee(s, data, side, u, seen)).map(u => u.id) };
    }
    return fogMemo;
  }
  const edgeCover = (s, h, n) => { const k = asCover(edgeAt(s, data, h, n)?.def?.cover); return k === 'light' || k === 'heavy' ? k : null; };
  /** Cover-giving edges of the unit's own hex and its move tiles, each once: [{ hex, d, kind }] (map-presentation-plan §1). */
  function bandsOf(s, sel, moveKeys) {
    if (bandMemo.state !== s || bandMemo.id !== sel.id || bandMemo.n !== moveKeys.length) {
      const edges = [], done = new Set();
      for (const k of [key(sel.pos), ...moveKeys]) {
        const h = fromKey(k);
        neighbours(h).forEach((n, d) => {
          const kind = edgeCover(s, h, n), id = [k, key(n)].sort().join('|');
          if (kind && !done.has(id)) { done.add(id); edges.push({ hex: h, d, kind }); }
        });
      }
      bandMemo = { state: s, id: sel.id, n: moveKeys.length, edges };
    }
    return bandMemo.edges;
  }
  /** The move preview's shields (§2): the destination's ground cover (centre) and its cover-giving edges, lit where a seen
   *  enemy that reaches the destination (else the nearest seen enemy) would shoot through. */
  function shieldsOf(s, sel, to, hidden) {
    if (shieldMemo.state !== s || shieldMemo.id !== sel.id || !equals(shieldMemo.to, to)) {
      const enemies = Object.values(s.units).filter(u => u.team && u.team !== s.match.side && !hidden.includes(u.id) && u.fsm.location !== 'LOADED');
      const inRange = enemies.filter(u => distance(u.pos, to) <= maxRange(u, data));
      const facing = inRange.length ? inRange : enemies.sort((a, b) => distance(a.pos, to) - distance(b.pos, to)).slice(0, 1);
      const around = neighbours(to), lit = new Set(facing.map(u => around.findIndex(n => equals(n, coverEntry(s, data, u.pos, to)))));
      const edges = around.map((n, d) => ({ d, kind: edgeCover(s, to, n), lit: lit.has(d) })).filter(e => e.kind);
      shieldMemo = { state: s, id: sel.id, to, cover: { hex: to, centre: coverAgainst(s, data, { ...sel, pos: to }, null), edges } };
    }
    return shieldMemo.cover;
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
   * (move … icons: the mode's own, see its file). fog: hex keys the side does not see; hidden: enemy unit ids it cannot see (not drawn); path: the move
   * preview's hexes with the cost so far; los: the attack preview's sight line ('clear' | 'obscured' | 'blocked'); cover: the
   * move preview's shields { hex, centre (its ground cover: coverAgainst kind), edges: [{ d, kind (light | heavy), lit }] } (lit: a
   * seen enemy that reaches it, else the nearest, would shoot through that edge; none for vehicles); bands: [{ hex, d, kind }]
   * the cover-giving edges around a selected own unit that takes cover (its hex and move tiles, plain move mode); mines: the side's own mines (hex keys); found: enemy mines its detectors show; sound: hexes enemy indirect fire came from last turn;
   * strikes: [{ team, hex }] where delayed barrages will land at their side's next turn start (both sides see them).
   * arc: the selected unit's firing arc (combat.arcOf: MG teams, anti-tank teams, fixed vehicle guns), or a long-pressed unit's range
   *   with its longest weapon (any arc) — { pos, facing, deg, range, hexes (in range and arc) };
 * in the turn stage it follows the facing being chosen. */
  function highlights() {
    const s = store.getState(), side = s.match.side, sel = s.units[ui.selected], m = ui.mode;
    const out = { move: [], blue: [], target: [], aoe: [], icons: [], arc: null, fog: [], hidden: [], path: [], los: null, cover: null, bands: [], mines: [], found: [], sound: [], strikes: strikeHexes(s, data) }, keys = list => list.map(key);
    if (side) {   // fog of war for the side to move (hot-seat: the curtain hides the switch, D3-4)
      const f = fogOf(s, side);
      out.fog = f.fog; out.hidden = f.hidden;
      out.mines = mineKeys(s, side);   // only its own mines: the enemy's stay hidden
      out.found = detectedMines(s, data, side);   // enemy mines its detectors show
      out.sound = soundHexes(s, data, side);   // hexes enemy guns fired from (counter-battery)
    }
    const pv = ui.preview?.cmd;
    if (sel && pv?.type === 'Move') {
      const reach = reachOf(s, sel.id).reach;
      for (let k = key(pv.to); k; k = reach.get(k)?.prev) out.path.unshift({ key: k, cost: reach.get(k)?.cost ?? 0 });
      if (receivesCover(sel, data)) out.cover = shieldsOf(s, sel, pv.to, out.hidden);   // vehicles take no cover: no shields
    }
    if (sel && pv?.type === 'Attack' && s.units[pv.target]) {
      const tgt = s.units[pv.target], line = sightLine(s, data, sel.pos, tgt.pos, eyeHeight(sel, data));
      out.los = { from: sel.pos, to: tgt.pos, kind: line.block ? 'blocked' : line.obscured ? 'obscured' : 'clear' };
    }
    // the range shown: a long-pressed unit's longest weapon (any arc; 2026-12-11), else the selected unit's arced weapon
    const inspected = s.units[ui.inspect?.unit], who = inspected ?? sel;
    const longest = who ? firingWeapons(who, data).filter(w => w.weapon.attack && (inspected || arcOf(who, w, data) < 360)).sort((a, b) => b.weapon.attack.range_hex.max - a.weapon.attack.range_hex.max)[0] : null;
    if (longest) {   // hexes: the tiles inside the fan the weapon reaches (legacy isInArcDeg; playtest 2026-12-11)
      const facing = !inspected && m?.kind === 'turn' ? m.facing : longest.mount === 'turret' ? who.turretFacing : who.facing, deg = arcOf(who, longest, data), range = weaponRange(who, longest, data);
      const hexes = keys(disk(who.pos, range).filter(h => inside(h, s.map.cols, s.map.rows) && distance(who.pos, h) >= Math.max(1, longest.weapon.attack.range_hex.min ?? 0) && arcContains(who.pos, facing, deg, h)));
      out.arc = { pos: who.pos, facing, deg, range, hexes };
    } else if (sel && m?.kind === 'turn') out.arc = { pos: sel.pos, facing: m.facing, deg: 60, range: 2, hexes: [] };   // no arc: a short wedge shows the hull's new facing
    mode().tiles(ctl, s, sel, out);   // the mode's own tiles
    if (sel && !m && sel.team === side && !sel.container && receivesCover(sel, data)) out.bands = bandsOf(s, sel, out.move);   // while ordering
    if (ui.pick?.startsWith('mend:')) out.blue.push(...(mapOf(s, data).structures[ui.pick.slice(5)]?.hexes ?? []));
    if (ui.pick?.startsWith('rebuild:')) out.blue.push(...(mapOf(s, data).structures[ui.pick.slice(8)]?.hexes ?? []));   // the picked site
    if (ui.pick?.startsWith('repair:') && s.units[ui.pick.slice(7)]) out.blue.push(key(s.units[ui.pick.slice(7)].pos));   // the vehicle to repair
    return out;
  }

  /** Long press: the unit there (own, or an enemy the side sees) or else the hex, shown in the card without selecting. */
  function inspect({ c, r }) {
    const s = store.getState(), side = s.match.side, here = occupant(s, { c, r });
    const seen = here && (!side || here.team === side || !fogOf(s, side).hidden.includes(here.id));
    return set({ inspect: seen ? { unit: here.id } : { hex: { c, r } } });
  }

  /** Back (Esc / Android back): close the roster, a sheet or the inspect card, else leave the mode, else the category, else deselect. */
  function back() {
    if (ui.roster) return set({ roster: false });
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
    if (id === 'end') { set({ selected: null, building: null, roster: false }); return send(s.match.side == null ? { type: 'StartMatch', side: null } : { type: 'EndTurn', side }); }
    if (id === 'card') return set({ cardOpen: !ui.cardOpen });
    if (id.startsWith('sheet:')) return set({ sheet: ui.sheet === id.slice(6) ? null : id.slice(6) });
    if (id === 'next') {   // the next own unit (after the selected one) that can still act
      const ready = Object.values(s.units).filter(u => u.team === side && u.fsm.life === 'ACTIVE' && u.fsm.action !== 'EXHAUSTED');
      const next = ready[(ready.findIndex(u => u.id === ui.selected) + 1) % (ready.length || 1)];
      return next ? set({ selected: next.id, building: null, mode: null, preview: null, message: null, pick: null, trayCat: null, roster: false }) : undefined;
    }
    if (id === 'roster') return set({ roster: !ui.roster });
    if (id.startsWith('select:')) {   // a roster row: one of the side's own units (inside a building or transport too)
      const u = s.units[id.slice(7)];
      return u && side && u.team === side ? set({ selected: u.id, building: null, mode: null, preview: null, message: null, pick: null, trayCat: null, roster: false }) : undefined;
    }
    if (id.startsWith('building:')) {   // a roster row: one of the side's standing production buildings, as a map tap on it
      const b = side && producers(s, data).find(x => x.id === id.slice(9) && x.team === side);
      return b ? set({ selected: null, building: b.id, mode: null, preview: null, message: null, pick: null, trayCat: null, roster: false }) : undefined;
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
    if (id.startsWith('fortify:') && ui.selected) return set({ mode: { kind: 'place', fortify: id.slice(8) }, message: null });
    if (id === 'sweep' && ui.selected) return set({ mode: { kind: 'place', sweep: true }, message: null });
    if (id.startsWith('exit:') && ui.selected) return set({ mode: { kind: 'exit', unit: id.slice(5) }, message: null });
    if (id.startsWith('skill:') && ui.selected && data.units.ability[id.slice(6)].target === 'self') return send({ type: 'UseSkill', side, unit: ui.selected, ability: id.slice(6) });
    if (id.startsWith('skill:') && ui.selected) return set({ mode: { kind: 'skill', ability: id.slice(6), at: null }, preview: null, message: null });
    if (id === 'turn' && ui.selected) return set({ mode: { kind: 'turn', facing: s.units[ui.selected].facing }, preview: null, message: null });
    if (id === 'turn:confirm' && ui.mode?.kind === 'turn') return send({ type: 'Turn', side, unit: ui.selected, facing: ui.mode.facing });
    if (id === 'turn:cancel') return set({ mode: null, pick: null });
    if (id.startsWith('mend:') && ui.selected) return send({ type: 'RepairStructure', side, unit: ui.selected, structure: id.slice(5) });
    if (id.startsWith('rebuild:') && ui.selected) return send({ type: 'Rebuild', side, unit: ui.selected, structure: id.slice(8) });
    if (id.startsWith('repair:') && ui.selected) return send({ type: 'Repair', side, unit: ui.selected, target: id.slice(7) });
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
    // repair: one tile per own vehicle the unit could fix now (the vehicle's name, a wrench); picking one shows it in blue
    for (const t of Object.values(s.units)) if (t.id !== u.id && !why({ type: 'Repair', unit: u.id, target: t.id })) act.push(item(`repair:${t.id}`, 'act', 'repair', { type: 'unit', id: t.sbps }));
    if (canSweep(u, data)) act.push(item('sweep', 'act', 'sweep', { type: 'action', id: 'sweep' }, { targeted: true }));
    if (passengers(s, u.id).length) act.push(order('unload', 'Unload', 'unload'),
      ...passengers(s, u.id).map(p => item(`exit:${p.id}`, 'act', 'exit', { type: 'unit', id: p.sbps }, { targeted: true })));
    const mun = abilitiesOf(u, data).map(id => {
      const ab = data.units.ability[id];
      return item(`skill:${id}`, 'mun', ab.category === 'smoke' ? 'smoke' : ab.target === 'unit' ? 'skill_unit' : 'skill', { type: 'ability', id },
        { cost: ab.cost, sub: { cooldown: u.cooldowns[id] ?? 0 }, targeted: ab.target !== 'self', why: skillReady(s, u, id, data) });
    });
    const wpn = [
      // weapon kits, mounted guns and swaps under Weapons; every other upgrade (stats, healing, packages) under Upgrades
      ...(data.units.sbps[u.sbps].upgrades?.list || []).map(id => {
        const gun = (data.units.upgrade[id]?.effects || []).every(e => WEAPON_EFFECTS.includes(e.type));
        return item(`upgrade:${id}`, 'wpn', gun ? 'upgrade' : 'upgrade_kit', { type: 'upgrade', id },
          { cat: gun ? 'weapons' : 'upgrades', cost: data.units.upgrade[id]?.cost, why: why({ type: 'Upgrade', unit: u.id, upgrade: id }) });
      }),
      ...data.rules.conversions.conversions.filter(c => c.from === u.sbps).map(c => item(`convert:${c.to}`, 'wpn', 'convert', { type: 'unit', id: c.to },
        { cat: 'weapons', cost: c.cost, why: why({ type: 'Convert', unit: u.id, to: c.to }) })),
    ];
    const bld = buildable(u, data).map(id => item(`build:${id}`, 'bld', 'structure', { type: 'unit', id }, { cat: 'build', cost: priceOf(id, data), sub: { turns: data.units.sbps[id].build_turns ?? 1 }, targeted: true }));
    const fort = fortifyKinds(u, data).map(k => item(`fortify:${k}`, 'bld', k, { type: 'fortify', id: k }, { cat: 'build', cost: data.balance.fortify.kinds[k].cost, targeted: true }));
    // the Buildings tray (2026-12-11): the side's tier sites and destroyed tier buildings / HQ / bridges, listed for builders even when work cannot start
    // yet, with the reason (too far, tier below, cost, footprint taken); picking one shows the site in blue
    const m = mapOf(s, data), sites = Object.keys(m.structures).map(id => [id, why({ type: 'Rebuild', unit: u.id, structure: id })])
      .filter(([, w]) => [null, 'too_far', 'needs_tier', 'cannot_afford', 'hex_occupied'].includes(w))
      .map(([id, w]) => item(`rebuild:${id}`, 'bld', 'build', { type: 'slot', id: m.production.find(b => b.id === id)?.type ?? m.structures[id].kind },
        { cat: 'buildings', cost: rebuildCost(s, data, id), sub: { turns: rebuildOf(s, data, id).turns }, why: w }));
    const mend = Object.keys(m.structures).filter(id => !why({ type: 'RepairStructure', unit: u.id, structure: id }))   // damaged, in reach
      .map(id => item(`mend:${id}`, 'bld', 'repair', { type: 'slot', id: m.production.find(b => b.id === id)?.type ?? m.structures[id].kind }, { cat: 'buildings', cost: {} }));
    return [...act, ...mun, ...wpn, ...bld, ...fort, ...sites, ...mend];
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
      if (ui.roster && ['tapHex', 'tapOutside', 'longPress'].includes(intent.type)) return set({ roster: false });   // a tap on the map closes the drawer, nothing more (panning keeps it)
      if (intent.type === 'tapHex') return tapHex(intent);
      if (intent.type === 'tapOutside') return ui.inspect ? onUiChange(ui = { ...ui, inspect: null }) : cancel();
      if (intent.type === 'longPress') return inspect(intent);
      if (intent.type === 'back') return back();
      if (intent.type === 'rotate') return set({ camera: { ...ui.camera, yaw: (((ui.camera.yaw + (intent.deg ?? 60 * intent.step)) % 360) + 360) % 360 } });
      if (intent.type === 'zoom') return zoom(intent.factor);
      if (intent.type === 'tapButton') return tapButton(intent.id);
      if (intent.type === 'pickButton') return pickButton(intent.id);
      if (intent.type === 'dragHex') return mode().drag?.(ctl, store.getState(), { c: intent.c, r: intent.r });
      return undefined;
    },
  };
}
