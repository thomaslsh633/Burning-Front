import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { poseFor, variantsOf, poseBones, skinMesh } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/art/${f}`, import.meta.url)));
const look = read('body.json'), fig = read(`figure/${look.figure}.json`), poses = read('poses.json'), arms = read('small-arms.json');
const ix = n => fig.bones.findIndex(b => b.name === n);
// every pose × variant × class × frame with the stand-in weapon: [name, cls, frame, variant], then again with each small-arms
// model of the class: [name, cls, frame, variant, model]
const holdOf = ([name, cls, f]) => { const d = poses.poses[name]; return (d.frames?.[f].hold ?? d.hold)?.[cls]; };
const stand = Object.entries(poses.poses).flatMap(([name, def]) => (def.frames ?? [{}]).flatMap((fr, f) => Object.keys(fr.hold ?? def.hold ?? { U: 1 })
  .flatMap(cls => variantsOf(poses, name, cls).map(v => [name, cls, f, v]))));
const every = [...stand, ...Object.entries(arms.models).flatMap(([id, m]) => stand.filter(pc => pc[1] === m.class && !holdOf(pc)?.tool).map(pc => [...pc, id]))];
const posed = ([name, cls, frame, variant, model]) => { const p = poseFor(fig, poses, name, cls, { build: look.build, frame, variant, ref: arms.models[model] }); return { p, X: poseBones(fig, p.pose, look.build) }; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Least distance between segments p1q1 and p2q2 (sampled every 5 %). */
const segments = (p1, q1, p2, q2) => {
  let best = Infinity;
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) best = Math.min(best, dist(p1.map((x, e) => x + ((q1[e] - x) * i) / 20), p2.map((x, e) => x + ((q2[e] - x) * j) / 20)));
  return best;
};

test('poses: every held weapon has each hand\'s palm within 2 cm of its anchor, the hand turned as the pose says', () => {
  for (const pc of every) {
    const { p, X } = posed(pc);
    if (!p.weapon) continue;   // a crew pose's hands: its reach test
    for (const [hand, at] of Object.entries(p.hands)) {
      const s = hand.slice(-2), w = X[ix(hand)].h, m = X[ix(`middle_01${s}`)].h, R = X[ix(hand)].R;
      const palm = w.map((x, i) => (x + m[i]) / 2 - [R[2], R[5], R[8]][i] * 0.015);   // the bind palm faces −z
      assert.ok(dist(palm, at) < 0.02, `${pc}: ${hand} ${dist(palm, at).toFixed(3)} m off`);
      const def = poses.poses[pc[0]], want = (def.frames?.[pc[2]].hold ?? def.hold)[pc[1]].hands[hand].fingers, f = [0, 1, 2].map(r => p.weapon.R[r * 3] * want[0] + p.weapon.R[r * 3 + 1] * want[1] + p.weapon.R[r * 3 + 2] * want[2]);
      const got = m.map((x, i) => x - w[i]), cos = (got[0] * f[0] + got[1] * f[1] + got[2] * f[2]) / Math.hypot(...got) / Math.hypot(...f);
      assert.ok(cos > 0.95, `${pc}: ${hand} fingers ${cos.toFixed(2)}`);
    }
  }
});

test('poses: a hand\'s slide moves its anchor along the bore (the firing hand on the stock wrist)', () => {
  const p = poseFor(fig, poses, 'ready', 'L', { build: look.build, ref: arms.models.garand }), h = poses.poses.ready.hold.L.hands.hand_r;
  const { R } = p.weapon, bore = [R[0], R[3], R[6]], grip = arms.models.garand.anchors[h.on], at = [0, 1, 2].map(r => p.weapon.h[r] + R[r * 3] * grip[0] + R[r * 3 + 1] * grip[1] + R[r * 3 + 2] * grip[2]);
  const d = p.hands.hand_r.map((v, e) => v - at[e]);
  assert.ok(h.slide < 0 && Math.abs(d[0] * bore[0] + d[1] * bore[1] + d[2] * bore[2] - h.slide) < 1e-6);
});

test('poses: a crew pose puts each palm within 2 cm of its reach point (from the ground), holding nothing', () => {
  for (const [name, def] of Object.entries(poses.poses)) for (let f = 0; f < (def.frames?.length ?? 1); f++) {
    if (!def.reach) continue;
    const { p, X } = posed([name, 'U', f, 0]);
    assert.equal(p.weapon, null, name);
    for (const [hand, r] of Object.entries(def.reach)) {
      const s = hand.slice(-2), w = X[ix(hand)].h, m = X[ix(`middle_01${s}`)].h, R = X[ix(hand)].R, palm = w.map((x, i) => (x + m[i]) / 2 - [R[2], R[5], R[8]][i] * 0.015);
      assert.ok(dist(palm, r.at) < 0.02, `${name} ${f}: ${hand} ${dist(palm, r.at).toFixed(3)} m off`);
    }
  }
});

test('poses: the figure stands on the ground (lowest skinned point at 0) and no joint is below it', () => {
  for (const pc of every) {
    const { X } = posed(pc);
    let lo = Infinity;
    for (const m of fig.meshes) { const { P } = skinMesh(fig, m, X); for (let i = 2; i < P.length; i += 3) lo = Math.min(lo, P[i]); }
    assert.ok(Math.abs(lo) < 1e-6, `${pc}: lowest point ${lo}`);
    for (const b of X.slice(1)) assert.ok(b.h[2] > 0.005, `${pc}: a joint at ${b.h[2].toFixed(3)} m`);   // [0] is the root, under the body
  }
});

test('poses: no limb through a limb (forearms clear the torso and thighs, the legs clear each other)', () => {
  const S = { torso: ['spine_01', 'neck_01'], fa_l: ['lowerarm_l', 'hand_l'], fa_r: ['lowerarm_r', 'hand_r'], th_l: ['thigh_l', 'calf_l'], th_r: ['thigh_r', 'calf_r'], ca_l: ['calf_l', 'foot_l'], ca_r: ['calf_r', 'foot_r'] };
  const gaps = [['fa_l', 'torso', 0.15], ['fa_r', 'torso', 0.15], ['fa_l', 'th_l', 0.1], ['fa_r', 'th_r', 0.1], ['fa_l', 'th_r', 0.1], ['fa_r', 'th_l', 0.1], ['ca_l', 'ca_r', 0.1], ['ca_l', 'th_r', 0.1], ['ca_r', 'th_l', 0.1]];
  for (const pc of every) {
    const { X } = posed(pc), h = n => X[ix(n)].h;
    for (const [a, b, min] of gaps) { const d = segments(h(S[a][0]), h(S[a][1]), h(S[b][0]), h(S[b][1])); assert.ok(d >= min, `${pc}: ${a} / ${b} ${d.toFixed(3)} m`); }
  }
});

test('poses: cycles have the frame counts of the plan (§3.2), the walk alternates its feet, a pose without frames has only frame 0', () => {
  const counts = Object.fromEntries(Object.entries(poses.poses).map(([n, d]) => [n, d.frames?.length ?? 1]));
  assert.deepEqual([counts.walk, counts.run, counts.throw, counts.work, counts.sweep, counts.fall], [4, 4, 3, 2, 2, 2]);
  const ahead = f => { const { X } = posed(['walk', 'L', f]); return X[ix('foot_l')].h[0] - X[ix('foot_r')].h[0]; };
  assert.ok(ahead(0) > 0.15 && ahead(2) < -0.15, `left foot ahead by ${ahead(0).toFixed(2)}, then ${ahead(2).toFixed(2)}`);
  assert.throws(() => poseFor(fig, poses, 'walk', 'L', { frame: 4 }), /no frame 4/);
  assert.throws(() => poseFor(fig, poses, 'ready', 'L', { frame: 1 }), /no frame 1/);
});

test('poses: an unknown pose, class, bone or anchor fails', () => {
  assert.throws(() => poseFor(fig, poses, 'nope', 'L'), /no pose nope/);
  assert.throws(() => poseFor(fig, poses, 'aim-prone', 'T'), /no hold for class T/);
  assert.throws(() => poseFor(fig, poses, 'ready', 'L', { variant: 9 }), /no variant 9/);
  assert.deepEqual(variantsOf({ poses: { p: { variants: [{}, { only: ['T'] }] } } }, 'p', 'L'), [0, 1]);
  const bad = structuredClone(poses);
  bad.poses.ready.body.nobone = [0, 0, 0];
  assert.throws(() => poseFor(fig, bad, 'ready', 'L'), /no bone nobone/);
  const bad2 = structuredClone(poses);
  bad2.poses.ready.hold.L.hands.hand_l.on = 'nowhere';
  assert.throws(() => poseFor(fig, bad2, 'ready', 'L'), /anchor nowhere/);
});

test('poses: elbows and knees are hinges: the forearm bends only forward, the calf only backward, never sideways', () => {
  const app = (M, v) => [0, 1, 2].map(r => M[r * 3] * v[0] + M[r * 3 + 1] * v[1] + M[r * 3 + 2] * v[2]);
  const rest = (a, b) => { const p = fig.bones[ix(a)].head, q = fig.bones[ix(b)].head, l = dist(p, q); return [0, 1, 2].map(i => (q[i] - p[i]) / l); };
  const joints = [['lowerarm_l', 'hand_l', 1, 2], ['lowerarm_r', 'hand_r', 1, 2], ['calf_l', 'foot_l', -1, 1], ['calf_r', 'foot_r', -1, 1]];   // [bone, child, flex sign along x, sideways axis]
  for (const pc of every) {
    const { p } = posed(pc);
    for (const [b, c, sign, side] of joints) {
      const r = app(p.pose[b] ?? [1, 0, 0, 0, 1, 0, 0, 0, 1], rest(b, c));   // the bone's direction after its own bend, in its parent's rest frame
      assert.ok(r[0] * sign > -0.05, `${pc}: ${b} bends the wrong way (${r.map(x => x.toFixed(2))})`);
      assert.ok(Math.abs(r[side]) < 0.2, `${pc}: ${b} bends sideways (${r.map(x => x.toFixed(2))})`);
    }
  }
});
