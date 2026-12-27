import test from 'node:test';
import assert from 'node:assert/strict';
import { gameData } from '../../helpers/game-data.js';
import { createUnit } from '../../../src/logic/state/index.js';
import { Mesh, TEAM_WEAPONS, paletteOf, build, crewFigures, crewSlots, gunScale, casualtyFigure, soldierFor, variantsOf, poseFor, poseBones } from '../../../src/presentation/models/index.js';

const data = gameData(), models = Object.entries(data.art.models).filter(([, m]) => m.class === 'team_weapon');
const soldiers = sq => data.units.sbps[sq].members.reduce((t, m) => t + (soldierFor(data.art.infantry, 'american', m.entity) ? m.count : 0), 0);

test('the 88 (S7 batch 4): set up, its bogies and drawbar gone, its jacks on their pads on the ground, its outriggers out; packed, on its bogies', () => {
  const P = paletteOf([79, 84, 89]), set = TEAM_WEAPONS.flak36(P), packed = TEAM_WEAPONS.flak36(P, { spread: 0 });
  const pts = M => Array.from({ length: M.P.length / 3 }, (_, i) => [M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]]);
  const ahead = M => Math.max(...pts(M).map(p => p[0])), wide = M => Math.max(...pts(M).filter(p => p[2] < 0.8).map(p => Math.abs(p[1])));
  assert.ok(ahead(packed) > 5.4 && ahead(set) < 4, 'the drawbar only packed (the barrel set up reaches 3.9)');
  assert.ok(pts(set).every(p => p[2] >= -1e-9), 'nothing under the ground');
  const feet = pts(set).filter(p => p[2] < 0.01);
  for (const [x, y] of [[-3.0, 0], [2.68, 0], [0.02, 1.60], [0.02, -1.60]]) assert.ok(feet.some(p => Math.hypot(p[0] - x, p[1] - y) < 0.2), `a pad on the ground at ${x}, ${y}`);
  assert.ok(feet.every(p => [[-3.0, 0], [2.68, 0], [0.02, 1.60], [0.02, -1.60]].some(([x, y]) => Math.hypot(p[0] - x, p[1] - y) < 0.2)), 'no wheel left on the ground: only the pads');
  assert.ok(pts(packed).filter(p => p[2] < 0.01).some(p => Math.abs(p[0] - 2.11) < 0.6), 'packed: the wheels on the ground');
  assert.ok(wide(set) > 1.7 && wide(packed) < 1.25, 'the outriggers swung out low only set up');
});

test('team weapons: every builder (ported from v214) builds a set-up and a packed mesh of real size, in its side\'s paint', () => {
  for (const [id, make] of Object.entries(TEAM_WEAPONS)) for (const o of [{}, { spread: 0 }, { crew: 0 }]) {
    const M = make(paletteOf([79, 84, 89]), o), n = M.P.length / 9;
    assert.ok(n > 500 && M.M.length === n && M.P.every(Number.isFinite), `${id} ${JSON.stringify(o)}`);
    const ax = k => M.P.filter((_, i) => i % 3 === k);
    assert.ok(Math.max(...ax(0).map(Math.abs)) < 7 && Math.max(...ax(1).map(Math.abs)) < 3 && Math.min(...ax(2)) > -0.6 && Math.max(...ax(2)) < 4.5, `${id}: within a gun's size`);
  }
  const { hull, packed } = build(data.art.models.g57, [93, 91, 58]);
  assert.ok(hull.mats[0].c.join() === '93,91,58' && packed.P.length === hull.P.length && packed.P.some((v, i) => v !== hull.P[i]), 'packed: on the move (trails open, pitched)');
});

test('team weapons: every team-weapon squad has a model whose crew slots seat all its soldiers, in poses they can take', () => {
  const served = models.flatMap(([, m]) => m.squads);
  for (const [sq, s] of Object.entries(data.units.sbps)) if (s.kind === 'team_weapon') assert.ok(served.includes(sq), `${sq} has a model`);
  for (const [id, m] of models) {
    for (const sq of m.squads) {
      assert.equal(data.units.sbps[sq]?.kind, 'team_weapon', `${id}: ${sq}`);
      assert.ok(soldiers(sq) <= m.crew.length, `${id}: a slot for each of ${sq}'s ${soldiers(sq)} men`);
    }
    for (const s of [...m.crew, ...(m.packed ?? [])]) {
      const p = data.art.poses.poses[s.pose], hold = p?.hold ?? p?.frames?.[0]?.hold;
      assert.ok(p, `${id}: pose ${s.pose}`);
      assert.ok(s.armed ? hold && Object.keys(hold).some(c => c !== 'U') : !hold || 'U' in hold, `${id}: ${s.pose} ${s.armed ? 'holds a weapon' : 'needs no weapon'}`);
    }
  }
});

test('crewFigures: set up, the living soldiers man the slots in order in their crew poses; a cover man keeps his weapon', () => {
  const gun = data.art.models.mg42, u0 = createUnit({ id: 'u3', team: 'red', sbps: 'hmg_mg42_ger', pos: { q: 0, r: 0 } }, data), u = { ...u0, fsm: { ...u0.fsm, stance: 'EMPLACED' } };
  const f = crewFigures(u, data.units, data.art, 'german', gun);
  assert.deepEqual(f.map(x => [x.slot, x.pose, x.turn]), gun.crew.map(s => [[s.at[0], s.at[1]], s.pose, s.turn ?? 0]));
  assert.deepEqual(f.map(x => x.pose).slice(0, 2), ['mg-gunner-kneel', 'mg-belt'], 'two men on the gun (v214\'s gunner on the Lafette, belt feeder), the rest on guard');
  assert.ok(f[0].model === null && f[0].cls === 'U' && f[2].model && f[2].cls !== 'U', 'gunner unarmed, cover man armed');
  assert.ok(variantsOf(data.art.poses, f[2].pose, f[2].cls).includes(f[2].variant));
  const less = crewFigures({ ...u, members: u.members.map((m, i) => (i === 0 ? { ...m, hp: 0 } : m)) }, data.units, data.art, 'german', gun);
  assert.deepEqual(less.map(x => [x.member, x.slot]), [[1, f[0].slot], [2, f[1].slot], [3, f[2].slot]], 'the next man takes the gun');
  const dead = casualtyFigure(u, 1, data.art, 'german', 1, crewSlots(gun, u));
  assert.deepEqual([dead.slot, dead.pose], [[gun.crew[1].at[0], gun.crew[1].at[1]], 'dead'], 'a crewman lies at his slot');
  const flak = createUnit({ id: 'u4', team: 'red', sbps: 'at_gun_88mm_mobile_ak', pos: { q: 0, r: 0 } }, data), on = st => crewFigures({ ...flak, fsm: { ...flak.fsm, stance: st } }, data.units, data.art, 'german', data.art.models.flak36)[0].z;
  assert.deepEqual([on('EMPLACED'), on('MOBILE')], [0.75, 0], 'on the platform only while set up');
});

test('crewFigures: packed (MOBILE), a machine gun is carried on the shoulder and a towed gun pushed, the rest walk with their weapons', () => {
  const mg = createUnit({ id: 'u3', team: 'red', sbps: 'hmg_mg42_ger', pos: { q: 0, r: 0 } }, data), gun = data.art.models.mg42;
  const idle = crewFigures(mg, data.units, data.art, 'german', gun), walking = crewFigures(mg, data.units, data.art, 'german', gun, { move: 0.5 });
  assert.deepEqual([idle[0].pose, idle[0].frame, idle[0].carry], ['carry-heavy', 0, { builder: 'mg42', de: false, turn: [0, 0, 0], faction: 'german', scale: 1 }]);
  assert.deepEqual(walking.map(x => [x.pose, x.frame]), [['carry-heavy', 2], ['walk', 2], ['walk', 2], ['walk', 2]]);
  assert.ok(walking.slice(1).every(x => x.model && !x.carry), 'the others carry their own weapons');
  assert.ok(idle.slice(2).every(x => x.turn !== 0) && walking.every(x => x.turn === 0), 'guards face out at a halt, ahead on the move');
  const at = createUnit({ id: 'u5', team: 'blue', sbps: 'at_gun_57mm_us', pos: { q: 0, r: 0 } }, data);
  assert.deepEqual(crewFigures(at, data.units, data.art, 'american', data.art.models.g57, { move: 0.3 }).map(x => x.pose), ['push-trail', 'push-trail', 'walk', 'walk', 'walk'], 'two men move an AT gun');
  const how = createUnit({ id: 'u6', team: 'red', sbps: 'howitzer_cannone_da_105_ger', pos: { q: 0, r: 0 } }, data);
  assert.deepEqual(crewFigures(how, data.units, data.art, 'german', data.art.models.c105, { move: 0.3 }).map(x => x.pose), ['lift-trail', 'lift-trail', 'push', 'push'], 'a heavy gun: two at the trails, two at the wheels');
});

test('team weapons: packed formations seat every man; machine guns and mortars are carried by their first man, towed guns pushed', () => {
  for (const [id, m] of models) {
    assert.ok(m.squads.length ? m.packed?.length : !m.packed && Object.values(data.art.emplacements).some(e => e.model === id), `${id}: a squad's gun, packed to move, or an emplacement's, always set up`);
    for (const sq of m.squads) assert.ok(soldiers(sq) <= m.packed.length, `${id}: a packed slot for each of ${sq}'s men`);
    const carry = (m.packed ?? []).flatMap((s, i) => (s.carry ? [i] : []));
    assert.deepEqual(carry, ['m81', 'ml3in', 'm1919', 'vickers', 'm2hb', 'mg42', 'mg34'].includes(m.builder) ? [0] : [], `${id}: carried by the first man, or pushed`);
    for (const s of m.packed ?? []) assert.ok(data.art.poses.poses[s.pose], `${id}: pose ${s.pose}`);
  }
});

test('team weapons (CoH3): two men work the gun, four a howitzer or the 88; the rest guard it with their weapons, facing out from it', () => {
  const out = (s, c) => { const a = Math.atan2(s.at[1], s.at[0] - c), t = (-(s.turn ?? 0) * Math.PI) / 180; return Math.cos(a - t) > 0.5; };   // turn: degrees clockwise
  for (const [id, m] of models) {
    const n = ['c105', 'g75p', 'leig18', 'flak36', 'obice210', 'g25pdr', 'bl55'].includes(m.builder) ? 4 : 2, guards = m.crew.slice(n);
    assert.ok(m.crew.slice(0, n).every(s => !s.armed) && guards.every(s => s.armed), `${id}: ${n} on the gun, then guards`);
    for (const s of guards) assert.ok(out(s, -1) && Math.hypot(...s.at) > 1.4, `${id}: guard at ${s.at} faces out`);
  }
});

test('team weapons on the move: a towed gun keeps its trails open, pitched about its axle (rear up, muzzle down); one man per trail end', () => {
  const ax = (P, k) => P.filter((_, i) => i % 3 === k);
  for (const [id, m] of models.filter(([, m]) => m.tow)) {
    const { hull, packed } = build(m, [90, 90, 90]), rear = P => { const x = ax(P, 0), lo = Math.min(...x); return Math.max(...ax(P, 2).filter((_, i) => x[i] < lo + 0.3)); };
    assert.ok(Math.abs(Math.min(...ax(packed.P, 2))) < 0.03, `${id}: still on its wheels`);
    assert.ok(rear(packed.P) > rear(hull.P) + 0.2 && Math.max(...ax(packed.P, 1)) > Math.max(...ax(hull.P, 1)) - 0.05, `${id}: trails open, lifted`);
    const [a, b] = m.packed, trail = s => ['push-trail', 'lift-trail'].includes(s.pose);
    assert.ok(trail(a) && trail(b) && a.at[1] > 0 && b.at[1] < 0, `${id}: the first two hold the trails`);
  }
  for (const [id, m] of models) if (m.packed && !m.packed[0].carry) {
    const heavy = ['c105', 'g3in', 'g17pdr', 'flak36'].includes(m.builder), movers = m.packed.filter(s => !s.armed).map(s => (s.pose === 'lift-trail' ? 'push-trail' : s.pose));
    assert.deepEqual(movers, heavy ? ['push-trail', 'push-trail', 'push', 'push'] : ['push-trail', 'push-trail'], `${id}: ${heavy ? 'four' : 'two'} move it`);
  }
});

test('machine guns carried (spread 0): the tripod legs fold in along the gun and off the ground; set up they stand open', () => {
  for (const id of ['m1919', 'm2hb', 'mg42']) {
    const P = o => TEAM_WEAPONS[id](paletteOf([90, 90, 90]), { crew: 0, ...o }).P, ax = (Q, k) => Q.filter((_, i) => i % 3 === k);
    const open = P({}), folded = P({ spread: 0 }), wide = Q => Math.max(...ax(Q, 1).map(Math.abs));
    assert.ok(Math.min(...ax(open, 2)) < 0.01 && Math.min(...ax(folded, 2)) > 0.08, `${id}: feet on the ground set up, lifted when carried`);
    assert.ok(wide(folded) < wide(open) * 0.6, `${id}: legs swung in`);
  }
});

test('Mesh.add: another mesh\'s triangles turned and moved, with its materials', () => {
  const a = new Mesh(), b = new Mesh();
  a.box(0, 1, 0, 1, 0, 1, a.mat([1, 2, 3])); b.box(0, 1, 0, 1, 0, 1, b.mat([4, 5, 6]));
  a.add(b, [0, -1, 0, 1, 0, 0, 0, 0, 1], [10, 0, 0]);   // 90° about z, then 10 m along x
  assert.deepEqual([a.M.length, a.mats.length, a.M.at(-1)], [24, 2, 1]);
  assert.deepEqual(a.P.slice(108, 111).map(v => Math.round(v * 1e9) / 1e9), [10 - b.P[1], b.P[0], b.P[2]]);
});

/** Distance from p to the nearest triangle of a flat triangle list (Ericson 5.1.5). */
function toMesh(P, p) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], at = (a, u, s) => a.map((x, i) => x + u[i] * s);
  let best = Infinity;
  for (let i = 0; i < P.length; i += 9) {
    const a = P.slice(i, i + 3), b = P.slice(i + 3, i + 6), c = P.slice(i + 6, i + 9), ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp), cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp), vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    const q = d1 <= 0 && d2 <= 0 ? a : d3 >= 0 && d4 <= d3 ? b : vc <= 0 && d1 >= 0 && d3 <= 0 ? at(a, ab, d1 / (d1 - d3)) : d6 >= 0 && d5 <= d6 ? c
      : vb <= 0 && d2 >= 0 && d6 <= 0 ? at(a, ac, d2 / (d2 - d6)) : va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0 ? at(b, sub(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6)))
        : at(at(a, ab, vb / (va + vb + vc)), ac, vc / (va + vb + vc));
    best = Math.min(best, Math.hypot(...sub(p, q)));
  }
  return best;
}

test('team weapons on the move: the men moving a gun grip it — palms on the trail end, towbar or wheel, not in the air', () => {
  const movers = ['push', 'push-trail', 'lift-trail'], art = data.art, X0 = n => art.figure.bones.findIndex(b => b.name === n);
  for (const [id, m] of models) {
    if (!m.packed || m.packed[0].carry) continue;   // an emplacement's gun never moves
    for (const sq of new Set([m.squads[0], ...Object.keys(m.barrels ?? {})])) {   // each gun size the model is drawn at
    const P = build(m, [90, 90, 90], gunScale(m, sq)).packed.P, xmin = Math.min(...P.filter((_, i) => i % 3 === 0));
    const u0 = createUnit({ id: 'u1', team: 'blue', sbps: sq, pos: { q: 0, r: 0 } }, data), u = { ...u0, fsm: { ...u0.fsm, stance: 'MOBILE' }, members: u0.members.map(x => ({ ...x, hp: 1 })) };
    const figs = crewFigures(u, data.units, art, 'german', m, { move: 0 });
    for (const [k, s] of crewSlots(m, u).entries()) {
      if (!movers.includes(s.pose) || k >= figs.length) continue;   // a smaller squad leaves the last slots empty
      const id = `${sq} (${m.builder} ×${gunScale(m, sq).toFixed(2)})`;
      assert.ok(s.grip, `${id}: slot ${k} has a grip`);
      for (const g of s.grip) assert.ok(toMesh(P, g) < 0.03 * gunScale(m, sq), `${id}: slot ${k} grip ${g} on the gun (${toMesh(P, g).toFixed(3)} m)`);
      if (s.pose !== 'push') assert.ok(s.grip.every(g => g[0] < xmin + gunScale(m, sq)), `${id}: slot ${k} holds the rear end`);
      const f = figs[k];
      assert.ok(f && f.reach, `${id}: slot ${k} posed with its grip`);
      const p = poseFor(art.figure, art.poses, f.pose, f.cls, { build: art.look.build, frame: f.frame, reach: f.reach }), B = poseBones(art.figure, p.pose, art.look.build);
      for (const h of ['hand_r', 'hand_l']) { const want = f.reach[h].at, got = p.hands[h]; assert.ok(Math.hypot(got[0] - want[0], got[1] - want[1], got[2] - want[2]) < 0.02, `${id}: slot ${k} ${h} reaches its grip`); }
      const seg = (a, b) => Array.from({ length: 11 }, (_, i) => B[X0(a)].h.map((x, e) => x + (B[X0(b)].h[e] - x) * i / 10));
      for (const [fa, th] of [[seg('lowerarm_l', 'hand_l'), seg('thigh_l', 'calf_l')], [seg('lowerarm_r', 'hand_r'), seg('thigh_r', 'calf_r')]]) {
        const d = Math.min(...fa.flatMap(a => th.map(b => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]))));
        assert.ok(d > 0.08, `${id}: slot ${k} forearm clear of the thigh (${d.toFixed(3)} m)`);
      }
    }
    }
  }
});

test('team weapons: a squad\'s gun is drawn at its barrel ÷ the builder\'s barrel, its crew spots with it', () => {
  const g57 = { ...data.art.models.g57, barrels: { at_gun_6pdr_uk: 2.1 } }, u = createUnit({ id: 'u1', team: 'blue', sbps: 'at_gun_6pdr_uk', pos: { q: 0, r: 0 } }, data), u0 = { ...u, fsm: { ...u.fsm, stance: 'MOBILE' } };
  assert.equal(gunScale(g57, 'at_gun_6pdr_uk'), 2.1 / 2.8);   // no squad borrows a model now: a made-up barrels entry
  assert.equal(gunScale(data.art.models.g57, 'at_gun_6pdr_uk'), 1);
  assert.deepEqual(crewSlots(g57, u0)[0].at, g57.packed[0].at.map(v => v * (2.1 / 2.8)));
  const P = build(g57, [90, 90, 90]).hull.P, Q = build(g57, [90, 90, 90], 2).hull.P;
  assert.ok(Q.every((v, i) => Math.abs(v - 2 * P[i]) < 1e-9));
});

test('team weapons set up: a crew slot with a grip (the Vickers gunner on the spade grips) has his palms on the gun', () => {
  const art = data.art;
  let n = 0;
  for (const [id, m] of models) {
    if (!m.squads.length) continue;   // an emplacement's gun: no squad of its own
    const P = build(m, [90, 90, 90]).hull.P, u0 = createUnit({ id: 'u1', team: 'blue', sbps: m.squads[0], pos: { q: 0, r: 0 } }, data);
    const u = { ...u0, fsm: { ...u0.fsm, stance: 'EMPLACED' }, members: u0.members.map(x => ({ ...x, hp: 1 })) }, figs = crewFigures(u, data.units, art, 'german', m);
    for (const [k, s] of m.crew.entries()) {
      if (!s.grip || k >= figs.length) continue;
      n++;
      for (const g of s.grip) assert.ok(toMesh(P, g) < 0.03, `${id}: slot ${k} grip ${g} on the gun`);
      const f = figs[k], p = poseFor(art.figure, art.poses, f.pose, f.cls, { build: art.look.build, reach: f.reach });
      for (const h of ['hand_r', 'hand_l']) assert.ok(Math.hypot(...p.hands[h].map((x, e) => x - f.reach[h].at[e])) < 0.02, `${id}: slot ${k} ${h} reaches its grip`);
    }
  }
  assert.ok(n > 0);
});

test('team weapons: each form sits on its hex by its own middle: set up, the spot on its axis nearest its pit\'s contents (low parts, crew spots); packed, nearest its whole footprint', () => {
  const nearest = (pts, cx) => { const far = c => Math.max(...pts.map(([x, y, r]) => Math.hypot(x - c, y) + r)); return far(cx) <= Math.min(far(0), far(cx - 0.05), far(cx + 0.05)) + 1e-6; };
  for (const [id, m] of models) {
    const g = build(m, [90, 90, 90]), inPit = m.crew.map(s => [s.at[0], s.at[1], 0.35]), onMove = (m.packed ?? []).map(s => [s.at[0], s.at[1], 0.25]);
    for (let i = 0; i < g.hull.P.length; i += 3) if (g.hull.P[i + 2] < 0.5) inPit.push([g.hull.P[i], g.hull.P[i + 1], 0.15]);
    for (let i = 0; i < g.packed.P.length; i += 3) onMove.push([g.packed.P[i], g.packed.P[i + 1], 0]);
    assert.ok(nearest(inPit, g.centre), `${id}: set up, in the middle of its pit (nearer than the axle or a step either way)`);
    assert.ok(nearest(onMove, g.packedCentre), `${id}: packed, in the middle of its footprint`);
  }
  assert.ok(build(data.art.models.g17pdr, [90, 90, 90]).centre < -1, '17-pdr: well behind the axle (a 3.9 m trail)');
});

test('the Obice (structure batch 2): v214\'s gun set up on its firing base, only its spade blades in the ground; its four men inside a ring cut down to its hex, opened for its wheels and trails', () => {
  const g = build(data.art.models.obice210, [90, 90, 90]), grow = data.art.infantry.figure_scale, cap = 7 / Math.sqrt(3);
  const pts = Array.from({ length: g.hull.P.length / 3 }, (_, i) => [g.hull.P[i * 3], g.hull.P[i * 3 + 1], g.hull.P[i * 3 + 2]]);
  assert.ok(pts.every(p => p[2] >= -0.161 && (p[2] >= -1e-9 || p[0] < -4.1)), 'nothing under the ground but the spade blades at the trail ends');
  for (const [x, y] of [[-0.55, 0.8], [-0.55, -0.8], [0.56, 0.8], [0.56, -0.8], [-2.1, 0.6], [-0.9, -0.6]]) assert.ok(pts.some(p => Math.abs(p[2]) < 0.01 && Math.hypot(p[0] - x, p[1] - y) < 0.2), `on the ground at ${x}, ${y} (wheels, firing plate)`);
  assert.ok(g.spots.length === 4 && g.spots.every(([, d]) => d * grow <= cap), 'its four men inside the ring');
  const sector = 360 / g.rim.length, open = g.rim.flatMap((d, i) => (d * grow > cap ? [(i + 0.5) * sector] : []));
  assert.ok(open.length && open.every(a => a < 25 || a > 335 || Math.abs(a - 138) < 20 || Math.abs(a - 222) < 20), `the ring opens only for its wheels ahead and its trails behind: ${open}`);
});

test('the 88 in its pit: set up, it stands on its cross\'s centre with its men inside a ring cut down to its hex; only the arms\' ends pass it, ahead and behind', () => {
  const g = build(data.art.models.flak36, [90, 90, 90]), grow = data.art.infantry.figure_scale, cap = 7 / Math.sqrt(3);
  assert.ok(Math.abs(g.centre - (2.68 - 3.0) / 2) < 0.05, `between its front and rear pads: ${g.centre}`);
  assert.ok(g.packedCentre > g.centre + 0.8, 'packed, on its bogies and drawbar, its middle further ahead');
  assert.ok(g.spots.every(([, d]) => d * grow <= cap), 'every man inside the ring, with room to stand');
  const out = g.rim.flatMap((d, i) => (d * grow > cap ? [(i + 0.5) * (360 / g.rim.length)] : []));
  assert.ok(out.length && out.every(a => a < 10 || a > 350 || Math.abs(a - 180) < 10), `only the arms' ends, ahead and behind: ${out}`);
});

test('team weapons (S7 batch 2): a gun pit holds the set-up gun\'s low parts and every crew spot; reach is how far the muzzle is ahead of the centre', () => {
  for (const [id, m] of models) {
    const g = build(m, [90, 90, 90]), P = g.hull.P;
    let low = 0, ahead = -Infinity;
    for (let i = 0; i < P.length; i += 3) { if (P[i + 2] < 0.5) low = Math.max(low, Math.hypot(P[i] - g.centre, P[i + 1])); ahead = Math.max(ahead, P[i] - g.centre); }
    for (const s of m.crew) assert.ok(Math.hypot(s.at[0] - g.centre, s.at[1]) + 0.35 <= g.pit + 1e-9, `${id}: crew spot ${s.at} inside with room`);
    assert.ok(g.pit >= low + 0.15 - 1e-9, `${id}: carriage and trails inside`);
    assert.ok(Math.abs(g.reach - ahead) < 1e-9, `${id}: reach`);
  }
  const pit = id => build(data.art.models[id], [90, 90, 90]);
  assert.ok(pit('grw34').pit < pit('pak40').pit, 'a mortar\'s pit is smaller than an AT gun\'s');
  assert.ok(pit('g17pdr').reach > pit('g17pdr').pit, 'the 17-pdr\'s muzzle reaches past its pit');
});

/** Parts of a mesh (triangles joined by shared corners) that neither reach the ground nor touch, within 2 cm, a part that does. */
function floating(P) {
  const T = P.length / 9, par = [...Array(T).keys()], f = x => (par[x] === x ? x : (par[x] = f(par[x]))), seen = new Map(), box = {};
  for (let t = 0; t < T; t++) for (let o = t * 9; o < t * 9 + 9; o += 3) {
    const k = [0, 1, 2].map(j => Math.round(P[o + j] * 1000)).join();
    if (seen.has(k)) par[f(t)] = f(seen.get(k)); else seen.set(k, t);
  }
  for (let t = 0; t < T; t++) for (let o = t * 9; o < t * 9 + 9; o += 3) {
    const b = (box[f(t)] ??= [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]);
    for (let j = 0; j < 3; j++) b[j] = [Math.min(b[j][0], P[o + j]), Math.max(b[j][1], P[o + j])];
  }
  const parts = Object.values(box), near = (a, b) => a.every((r, j) => r[0] <= b[j][1] + 0.02 && b[j][0] <= r[1] + 0.02);
  const held = new Set(parts.filter(b => b[2][0] <= 0.02));
  for (let grew = true; grew;) { grew = false; for (const b of parts) if (!held.has(b) && [...held].some(a => near(a, b))) { held.add(b); grew = true; } }
  return parts.length - held.size;
}

test('a carried weapon its crew left stands set up on the ground, nothing in the air; towed guns have no such form', () => {
  const paint = data.art.paints.default;
  for (const [id, m] of Object.entries(data.art.models).filter(([, m]) => m.class === 'team_weapon')) {
    const { left } = build(m, paint);
    if (m.packed?.some(s => s.carry)) assert.equal(floating(left.P), 0, `${id}: parts in the air`);
    else assert.equal(left, null, id);
  }
  assert.equal(floating(build(data.art.models.m81, paint).hull.P), 1, 'manned, the bomb the loader holds over the muzzle');
});
