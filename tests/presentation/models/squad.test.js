import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../../helpers/game-data.js';
import { createUnit } from '../../../src/logic/state/index.js';
import { formation, memberWeapons, poseOf, squadFigures, casualtyFigure, riderFigures, build, createModels, variantsOf, leaderFigure, bustFrame, renderMesh, dressedMesh, poseFor, poseBones, BUST } from '../../../src/presentation/models/index.js';

const data = gameData(), rifles = (id = 'u7') => createUnit({ id, team: 'blue', sbps: 'riflemen_us', pos: { q: 0, r: 0 } }, data);
const kill = (u, i) => ({ ...u, members: u.members.map((m, k) => (k === i ? { ...m, hp: 0 } : m)) });

test('formation: every squad size fits the hex with men at least 0.8 m apart, the same per unit id, varied between units', () => {
  const ids = Array.from({ length: 40 }, (_, i) => `u${i}`);
  for (let n = 1; n <= 6; n++) for (const id of ids) {
    const a = formation(n, id);
    assert.equal(a.length, n);
    assert.deepEqual(formation(n, id), a);
    for (const [x, y] of a) assert.ok(Math.hypot(x, y) <= 2.6 + 1e-9, `${n} ${id}: inside the 7 m hex`);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1]) > 0.75, `${n} ${id}: slots ${i} and ${j} apart`);
  }
  assert.deepEqual(formation(1, 'u7').map(p => p.map(Math.abs)), [[0, 0]], 'one man stands on the centre');
  const shapeKey = (n, id) => formation(n, id).map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ');
  for (const n of [4, 6]) assert.ok(new Set(ids.map(id => shapeKey(n, id))).size > 5, `${n} men: many different layouts`);
  const spread = n => Math.max(...ids.map(id => Math.max(...formation(n, id).map(([x, y]) => Math.hypot(x, y)))));
  assert.ok(spread(2) < spread(4) && spread(4) < spread(6), 'larger squads spread wider');
});

test('memberWeapons: a kit goes to the first living member, the rest carry their main weapon, the dead none', () => {
  const u = rifles();
  assert.deepEqual(memberWeapons(u, data.units), ['thompson_riflemen_leader_us', ...Array(5).fill('garand_rifleman_us')]);
  const bar = { ...kill(u, 0), upgrades: ['bar_rifleman_squad_us'] };
  assert.deepEqual(memberWeapons(bar, data.units), [null, 'bar_riflemen_us', ...Array(4).fill('garand_rifleman_us')]);
});

test('memberWeapons follows upgrades as firingWeapons does: a kit for `members` men, replace_weapon on a loadout weapon', () => {
  const make = (sbps, up) => ({ ...createUnit({ id: 'u1', team: 'blue', sbps, pos: { q: 0, r: 0 } }, data), upgrades: [up] });
  assert.deepEqual(memberWeapons(make('paratrooper_us', 'bazooka_paratrooper_us'), data.units),
    [...Array(3).fill('bazooka_paratroopers_us'), ...Array(3).fill('carbine_paratrooper_us')]);
  assert.deepEqual(memberWeapons(make('panzerjaeger_inf_ak', 'tank_buster_package_panzerjager_ak'), data.units),
    ['panzerschreck_panzerjager_ak', ...Array(3).fill('kar98k_panzerjaeger_ak')]);
});

test('poseOf: firing men aim, moving men walk, pinned lie in cover, suppressed crouch, otherwise ready', () => {
  const u = rifles(), as = morale => ({ ...u, fsm: { ...u.fsm, morale } });
  assert.deepEqual(poseOf(u), ['ready']);
  assert.deepEqual(poseOf(as('SUPPRESSED')), ['crouch']);
  assert.deepEqual(poseOf(as('PINNED')), ['prone-cover']);
  assert.deepEqual(poseOf(u, { fire: true }), ['aim-stand', 'hip-fire', 'ready']);
  assert.deepEqual(poseOf(as('SUPPRESSED'), { fire: true }), ['aim-kneel', 'crouch']);
  assert.deepEqual(poseOf(as('PINNED'), { fire: true }), ['aim-prone', 'prone-cover']);
  assert.deepEqual(poseOf(u, { move: 0.3 }), ['walk', 'ready']);
  assert.deepEqual(poseOf(as('RETREATING'), { move: 0.3 }), ['run', 'walk', 'ready']);
  assert.deepEqual(poseOf(u, { flinch: true }), ['flinch', 'ready']);
  assert.deepEqual(poseOf(as('PINNED'), { flinch: true }), ['prone-cover'], 'pinned men are already down');
  assert.deepEqual(poseOf(u, { work: 0.2 }), ['work', 'ready']);
});

test('squadFigures: a working squad kneels at work, every man through the cycle with the work', () => {
  const t = squadFigures(rifles(), data.units, data.art, 'american', { work: 0.6 });
  assert.ok(t.every(f => f.pose === 'work' && f.frame === 1));
  const s = squadFigures(rifles(), data.units, data.art, 'american', { work: 0.6, sweep: true });   // clearing a mine
  assert.deepEqual(s.map(f => f.pose), ['work', 'sweep', ...s.slice(2).map(() => 'work')]);
  assert.deepEqual([s[1].cls, s[1].model, s[1].frame], ['U', null, 1], 'the sweeper holds the detector, through its cycle');
});

test('squadFigures: while the squad throws, one man (not the leader) goes through the throw unarmed; at rest some leaders use binoculars', () => {
  const u = rifles(), t = squadFigures(u, data.units, data.art, 'american', { throw: 0.5 });
  assert.deepEqual(t.map(f => f.pose), ['ready', 'throw', 'ready', 'ready', 'ready', 'ready']);
  assert.deepEqual([t[1].cls, t[1].model, t[1].frame], ['U', null, 1]);
  assert.equal(squadFigures(kill(u, 1), data.units, data.art, 'american', { throw: 0 })[1].pose, 'throw', 'the next man throws when he is dead');
  const leaders = Array.from({ length: 20 }, (_, i) => squadFigures(rifles(`s${i}`), data.units, data.art, 'american')[0].pose);
  assert.ok(leaders.includes('binoculars') && leaders.includes('ready'), leaders.join());
  assert.ok(Array.from({ length: 20 }, (_, i) => squadFigures(rifles(`s${i}`), data.units, data.art, 'american', { fire: true })[0].pose).every(p => p !== 'binoculars'), 'not while firing');
});

test('squadFigures: each man takes the first pose his weapon has a hold for; a walk frame follows the step', () => {
  const u = rifles(), pinned = { ...u, fsm: { ...u.fsm, morale: 'PINNED' }, upgrades: ['bar_rifleman_squad_us'] };
  assert.deepEqual(squadFigures(u, data.units, data.art, 'american', { fire: true }).map(f => f.pose), Array(6).fill('aim-stand'));
  assert.deepEqual(squadFigures(pinned, data.units, data.art, 'american', { fire: true }).map(f => f.pose), Array(6).fill('aim-prone'));
  assert.deepEqual(squadFigures(u, data.units, data.art, 'american', { move: 0.6 }).map(f => [f.pose, f.frame])[1], ['walk', 2]);
});

test('squadFigures: men of one squad take different variants of a pose, each the one his slot and weapon allow, the same every draw', () => {
  const vs = id => squadFigures(rifles(id), data.units, data.art, 'american').map(f => f.variant);
  assert.deepEqual(vs('u7'), vs('u7'));
  assert.ok(new Set(['u1', 'u2', 'u3', 'u4', 'u5'].flatMap(vs)).size >= 3, 'several variants across squads');
  for (const f of squadFigures(rifles(), data.units, data.art, 'american', { move: 0.2 })) assert.ok(variantsOf(data.art.poses, f.pose, f.cls).includes(f.variant));
});

test('casualtyFigure: the fallen man in his slot, dressed, unarmed, in the dead pose', () => {
  const u = kill(rifles(), 2), f = casualtyFigure(u, 2, data.art, 'american');
  assert.deepEqual([f.slot, f.outfit, f.model, f.pose], [formation(6, u.id)[2], 'us_m41', null, 'dead']);
  assert.ok(variantsOf(data.art.poses, 'dead', 'L').includes(f.variant));
  assert.deepEqual([0, 0.4, 0.6, 1].map(k => { const g = casualtyFigure(u, 2, data.art, 'american', k); return `${g.pose}${g.frame}`; }), ['fall0', 'fall0', 'fall1', 'dead0'], 'falls first');
});

test('squadFigures: a rifle squad that loses a man shows one figure fewer, the others keep their slots', () => {
  const u = rifles(), all = squadFigures(u, data.units, data.art, 'american'), less = squadFigures(kill(u, 2), data.units, data.art, 'american');
  assert.equal(all.length, 6);
  assert.equal(less.length, 5);
  assert.deepEqual(less.map(f => f.slot), all.filter((_, i) => i !== 2).map(f => f.slot));
  const firing = squadFigures(u, data.units, data.art, 'american', { fire: true });
  assert.deepEqual([firing[0].model, firing[1].model, firing[1].outfit, all[1].pose], ['thompson', 'garand', 'us_m41', 'ready']);
});

test('createModels: squad soldiers are drawn figure_scale times their size, in the same spots', () => {
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
  const blits = grow => {
    const out = [], ctx = { drawImage: (img, x, y, w) => out.push({ w }), set globalAlpha(v) {} };
    const art = { ...data.art, infantry: { ...data.art.infantry, figure_scale: grow } };
    createModels(art, canvas, data.units, { budget: Infinity }).draw(ctx, rifles(), 'american', 0, 0, { angle: 100, scale: 5, pitch: 35 });
    return out;
  };
  const one = blits(1), two = blits(2);
  assert.equal(one.length, 6);
  one.forEach((b, i) => assert.ok(Math.abs(two[i].w - 2 * b.w) < 1e-9, `man ${i}: twice as wide`));
  assert.equal(data.art.infantry.figure_scale, 1.5, 'the shipped size');
});

test('createModels: in a trench each man stands on his spot, drawn depth lower and cut at the trench\'s near lip (S7)', () => {
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
  const draw = opts => {
    const out = [], clips = [];
    const ctx = { drawImage: (img, x, y, w, h) => out.push({ x, y, h, oy: img.oy }), set globalAlpha(v) {}, save() {}, restore() {}, beginPath() {}, rect: (x, y, w, h) => clips.push(y + h), clip() {} };
    const models = createModels(data.art, canvas, data.units, { budget: Infinity });
    models.draw(ctx, rifles(), 'american', 0, 0, { angle: 100, scale: 5, pitch: 35, ...opts });
    return { out, clips };
  };
  const spots = n => Array.from({ length: n }, (_, i) => [10 * i, 50 + i]);
  const free = draw({}), dug = draw({ spots, sink: 1, lip: 3 }), down = 1 * data.art.infantry.figure_scale * Math.cos((35 * Math.PI) / 180) * 5;
  assert.equal(free.clips.length, 0, 'out of a trench: no cut');
  assert.equal(dug.out.length, 6); assert.deepEqual(dug.clips.sort((a, b) => a - b), [50, 51, 52, 53, 54, 55].map(y => y + 3), 'each cut at his spot plus the lip');
  const level = draw({ spots }).out;   // on the spots, not sunk
  level.forEach((b, i) => assert.ok(Math.abs(dug.out[i].y - b.y - down) < 1e-9, `man ${i}: drawn a man's metre (× the human scale) lower`));
});

test('createModels: a squad draws one baked figure per living member, baked once per look and direction', () => {
  let baked = 0, blits = 0;
  const canvas = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
  const ctx = { drawImage: () => blits++, set globalAlpha(v) {} };
  const models = createModels(data.art, (w, h) => { baked++; return { ...canvas(), width: w, height: h }; }, data.units, { budget: Infinity });
  assert.equal(models.has('riflemen_us'), true);
  const u = rifles(), draw = unit => { blits = 0; models.draw(ctx, unit, 'american', 0, 0, { angle: 100, scale: 5, pitch: 35 }); return blits; };
  assert.equal(draw(u), 6);
  const after = baked;
  assert.equal(draw(kill(u, 2)), 5);
  assert.equal(baked, after, 'nothing re-baked: the same looks at the same direction');
  blits = 0; models.drawFallen(ctx, kill(u, 2), 2, 'american', 0, 0, { angle: 100, scale: 5, pitch: 35 });
  assert.equal(blits, 1, 'one casualty figure');
  assert.equal(createModels(data.art, canvas).has('riflemen_us'), false, 'without unit data only vehicle models');
  const bust = models.portrait(u, 'american');
  assert.deepEqual([bust.width, bust.height], [320, 400]);
  assert.equal(models.portrait(rifles('u9'), 'american'), bust, 'baked once per look');
  assert.equal(models.portrait({ ...u, sbps: 'sherman_us' }, 'american'), null, 'no portrait for a vehicle');
});

test('createModels: new soldier looks bake within the frame budget; a man keeps his last look until his new one is ready', () => {
  let t = 0, blits = 0;
  const canvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }) });
  globalThis.ImageData ??= class { constructor(d, width, height) { Object.assign(this, { data: d, width, height }); } };
  const ctx = { drawImage: () => blits++, set globalAlpha(v) {} };
  const models = createModels(data.art, canvas, data.units, { budget: 8, now: () => (t += 50) });   // every look takes 50 ms here
  const u = rifles('b1'), frame = act => { blits = 0; models.startFrame(); models.draw(ctx, u, 'american', 0, 0, { angle: 0, scale: 5, pitch: 35, act }); return blits; };
  const first = frame();
  assert.ok(first >= 1 && first < 6 && models.pending(), `first frame: one new look baked, ${first} men shown`);
  let n = 0;
  while (models.pending() && n < 20) { frame(); n++; }
  assert.equal(frame(), 6, 'all six once their looks are baked');
  assert.equal(frame({ fire: true }), 6, 'aiming looks not baked yet: every man still shown in his last look');
  assert.ok(models.pending());
});

test('leaderFigure: the first soldier at full strength with his loadout weapon, ready; a gun squad shows its first crewman', () => {
  const u = kill(rifles(), 0), f = leaderFigure({ ...u, upgrades: ['bar_rifleman_squad_us'] }, data.units, data.art, 'american');
  assert.deepEqual([f.member, f.outfit, f.model, f.pose], [0, 'us_m41', 'thompson', 'ready'], 'the leader, alive again and without the BAR');
  const gun = createUnit({ id: 'g1', team: 'blue', sbps: 'at_gun_57mm_us', pos: { q: 0, r: 0 } }, data), c = leaderFigure(gun, data.units, data.art, 'american');
  assert.equal(c.member, 1, 'member 0 is the gun');
});

test('bustFrame: head and shoulders fill the frame, the head centred across with a margin above it', () => {
  const { art } = data, f = leaderFigure(rifles(), data.units, art, 'american'), W = 80, H = 100;
  const p = poseFor(art.figure, art.poses, f.pose, f.cls, { build: art.look.build, ref: art.arms.models[f.model] });
  const M = dressedMesh(art.figure, art.look, art.wardrobe, f.outfit, { pose: p.pose, kit: f.kit, cap: f.cap });
  const head = poseBones(art.figure, p.pose, art.look.build)[art.figure.bones.findIndex(b => b.name === 'Head')].h;
  const { img } = renderMesh(M, { ...bustFrame(head, { ...BUST, W, H }), ss: 1 }), on = (x, y) => img[(y * W + x) * 4 + 3] > 0;
  const rows = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => on(x, y)).filter(Boolean).length);
  const top = rows.findIndex(n => n > 0);
  assert.ok(top >= 2 && top < H * 0.15, `helmet top at row ${top}`);
  const crown = Array.from({ length: W }, (_, x) => on(x, top + 3)).map((v, x) => (v ? x : null)).filter(x => x !== null);
  assert.ok(Math.abs((crown[0] + crown.at(-1)) / 2 - W / 2) < W * 0.15, 'head centred across');
  assert.ok(rows[H - 1] > W * 0.6, 'shoulders and chest fill the bottom');
});

test('squadFigures: every man of a marked squad wears its tone and style, other squads none', () => {
  const ranger = createUnit({ id: 'r1', team: 'blue', sbps: 'ranger_us', pos: { q: 0, r: 0 } }, data), p = data.art.infantry.mark_palette.tan;
  const want = { light: p.light, deep: p.deep, on: 'band' };
  assert.ok(squadFigures(ranger, data.units, data.art, 'american').every(f => assert.deepEqual(f.mark, want) ?? true));
  assert.ok(squadFigures(rifles(), data.units, data.art, 'american').every(f => f.mark === undefined));
  assert.deepEqual(leaderFigure(ranger, data.units, data.art, 'american').mark, want);
});

test('squads: every entry names a squad, outfit and gear that exist; its men wear the outfit, carry the gear and a net', () => {
  const { infantry, wardrobe: outfits } = data.art;
  for (const [id, s] of Object.entries(infantry.squads)) {
    assert.ok(data.units.sbps[id], id);
    if (s.outfit) assert.ok(outfits.outfits[s.outfit], `${id}: ${s.outfit}`);
    for (const g of s.gear ?? []) assert.ok(outfits.gear[g], `${id}: ${g}`);
  }
  const men = sbps => squadFigures(createUnit({ id: 's1', team: 'red', sbps, pos: { q: 0, r: 0 } }, data), data.units, data.art, 'german');
  assert.ok(men('stormtrooper_ger').every(f => f.outfit === 'wh_splinter' && !f.net));
  assert.ok(men('sniper_ger').every(f => f.outfit === 'wh_splinter' && f.net));
  assert.ok(men('sturmpioneer_ger').every(f => f.kit.includes('goggles_m40')) && men('pioneer_ger').every(f => !f.kit.some(g => g.startsWith('goggles')) && f.outfit !== 'wh_splinter'));
  for (const [id, s] of Object.entries(infantry.squads)) if (s.cap) assert.ok(outfits.headgear[s.cap], `${id}: ${s.cap}`);
  const uk = sbps => squadFigures(createUnit({ id: 's1', team: 'red', sbps, pos: { q: 0, r: 0 } }, data), data.units, data.art, 'british');
  assert.ok(uk('ssb_africa_uk').every(f => f.cap === 'beret' && f.capColour === '#3F5A3A' && !f.net), 'SSB: green beret, no net');
  assert.ok(uk('polish_lancer_africa_uk').every(f => f.cap === 'beret' && f.capColour === '#2C2C2E'), 'Polish lancers: black beret');
  assert.ok(uk('commando_africa_uk').every(f => f.cap === 'knit'), 'commandos: cap comforter');
  assert.ok(men('grenadier_ger').every(f => !f.cap && !f.capColour), 'line squads keep the helmet');
});

test('squadFigures: with the local figures each man wears a body of his outfit\'s base and a face of its pool, mates differing, the same every draw', () => {
  const o = data.art.wardrobe.outfits.us_m41, art = { ...data.art, bases: { [o.base]: ['b1', 'b2'] }, faces: { [o.faces]: ['f1', 'f2', 'f3'] } };
  const men = squadFigures(rifles(), data.units, art, 'american');
  assert.deepEqual([new Set(men.map(f => f.body)).size, new Set(men.map(f => f.face)).size], [2, 3]);
  men.slice(1).forEach((f, i) => assert.notEqual(f.face, men[i].face, 'neighbours differ'));
  assert.deepEqual(squadFigures(rifles(), data.units, art, 'american').map(f => [f.body, f.face]), men.map(f => [f.body, f.face]));
  assert.ok(squadFigures(rifles(), data.units, data.art, 'american').every(f => !('body' in f) && !('face' in f)), 'no local figures: the committed one');
});

test('riderFigures: a vehicle\'s riders in their slots, dressed for the faction, palms on their grips; baked into its hull', () => {
  const { art } = data, m = art.models.r75_sidecar, figs = riderFigures(m, art, 'afrika_korps', 'r75_sidecar');
  assert.deepEqual(figs.map(f => [f.pose, f.outfit, f.model, ...f.slot, f.z]), m.riders.map(s => [s.pose, art.infantry.outfits.afrika_korps, null, ...s.at]));
  for (const [k, f] of figs.entries()) {
    const p = poseFor(art.figure, art.poses, f.pose, f.cls, { build: art.look.build, reach: f.reach });
    m.riders[k].grip.forEach((g, h) => { const at = p.hands[h ? 'hand_l' : 'hand_r'].map((v, e) => v + [...f.slot, f.z][e]);
      assert.ok(Math.hypot(...at.map((v, e) => v - g[e])) < 0.02, `rider ${k} hand ${h} on its grip`); });
  }
  const bare = build(m, art.paints.afrika_korps).hull, hull = createModels(art, () => ({}), data.units).mesh('r75_sidecar', 'afrika_korps').hull;
  assert.ok(hull.M.length > bare.M.length + 1000, 'the riders are in the hull mesh');
  assert.ok(hull.C.some(c => c >= 0), 'with their vertex colours');
  assert.equal(createModels({ ...art, figure: undefined }, () => ({})).mesh('r75_sidecar', 'afrika_korps').hull.M.length, bare.M.length, 'without the figure art, the bare vehicle');
});

test('riders in a turret: baked into the turret part (they turn with it), cut where the turret ends; open-topped crews wear the vehicle crew dress', () => {
  const { art } = data, m = art.models.m18_hellcat, bare = build(m, art.paints.american), parts = createModels(art, () => ({}), data.units).mesh('m18_hellcat', 'american');
  assert.ok(m.riders.length && m.riders.every(r => r.part === 'turret'), 'the M18\'s crew stands in its turret');
  assert.equal(parts.hull.M.length, bare.hull.M.length, 'nothing added to the hull');
  assert.ok(parts.turret.M.length > bare.turret.M.length + 1000, 'the crew is in the turret mesh');
  const low = P => P.reduce((lo, v, i) => (i % 3 === 2 && v < lo ? v : lo), Infinity);
  assert.ok(low(parts.turret.P) >= low(bare.turret.P) - 1e-9, 'no leg below the turret: the hull would not hide it under the turret sprite');
  const [f] = riderFigures(m, art, 'american', 'm18_hellcat');
  assert.equal(f.part, 'turret');
  assert.equal(riderFigures(art.models.r75_sidecar, art, 'afrika_korps', 'r75_sidecar')[0].part, 'hull', 'hull by default');
  const crew = art.infantry.classes.find(c => new RegExp(c.match).test('crew_vehicle_gunner'));
  assert.deepEqual([crew.kit, crew.cap], [[], 'cap'], 'no kit, a field cap');
});
