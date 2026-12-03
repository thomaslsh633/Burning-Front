// The figure every soldier is built on (D7-2b, docs/character-plan.md §2): a skeleton posed from data/art/poses.json,
// arms and legs solved by two-bone IK, and natural body volumes from data/art/body.json swept along the bones (bake.js
// Mesh). Model space: x forward, y left, z up, metres, origin on the ground under the pelvis at rest.
import { Mesh } from './bake.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => mul(a, 1 / (len(a) || 1));
const lerp = (a, b, t) => a + (b - a) * t;

/** Turn about z (twist) after tilting forward about y (lean, top toward +x). */
const rot = (lean, twist) => p => {
  const x = p[0] * Math.cos(lean) + p[2] * Math.sin(lean), z = -p[0] * Math.sin(lean) + p[2] * Math.cos(lean), c = Math.cos(twist), s = Math.sin(twist);
  return [x * c - p[1] * s, x * s + p[1] * c, z];
};

/**
 * Two-bone IK: the middle joint for a chain root → target with bone lengths l1, l2, bent toward `hint`. A target out of
 * reach is pulled in (the limb straightens). → { mid, end }
 */
export function ik(root, target, l1, l2, hint) {
  const v = sub(target, root), d = Math.min(Math.max(len(v), Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4), dir = unit(v);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along)), perp = unit(sub(hint, mul(dir, dot(hint, dir))));
  return { mid: add(add(root, mul(dir, along)), mul(perp, h)), end: add(root, mul(dir, d)) };
}

/**
 * The skeleton of `pose` (data/art/poses.json) on `body` (data/art/body.json): joint positions and the frames the volumes
 * hang on. → { torso(p) (rest point → posed), spine(z) (the turn at that height), chest(v) (rest vector → posed), head, shoulders, hips, elbows, wrists, knees, ankles, feet }
 */
export function skeleton(body, pose) {
  const J = body.joints, P0 = [0, 0, J.pelvis], P = pose.pelvis, B = body.bones;
  const waist = 1.05, top = J.neck, span = top - waist;
  // the spine bends gradually: below the waist the pelvis's lean and twist, above it the chest's added in over the ribcage
  const at = z => { const k = Math.min(1, Math.max(0, (z - waist) / span)), s = k * k * (3 - 2 * k); return rot(pose.lean + pose.chest.lean * s, pose.twist + pose.chest.twist * s); };
  const torso = p => add(P, at(p[2])(sub(p, P0)));
  const chest = rot(pose.lean + pose.chest.lean, pose.twist + pose.chest.twist), pelvis = rot(pose.lean, pose.twist);
  const fwd = pelvis([1, 0, 0]), back = chest([-1, 0, 0]);
  const shoulders = [1, -1].map(sy => torso([0, sy * body.shoulder, J.shoulder])), hips = [1, -1].map(sy => add(P, pelvis([0, sy * body.hip, 0])));
  const arms = shoulders.map((s, i) => ik(s, pose.hands[i], B.upper_arm, B.forearm, add(back, chest([0, (i ? -1 : 1) * 0.35, -0.3]))));
  const legs = hips.map((h, i) => ik(h, pose.feet[i].at, B.thigh, B.shin, fwd));
  const neck = torso([0, 0, top]), head = rot(pose.lean + pose.chest.lean + (pose.head?.pitch ?? 0), pose.twist + pose.chest.twist + (pose.head?.turn ?? 0));
  return { torso, spine: at, chest, head, neck, shoulders, hips, elbows: arms.map(a => a.mid), wrists: arms.map(a => a.end), knees: legs.map(l => l.mid), ankles: legs.map(l => l.end), feet: pose.feet };
}

/** An ellipsoid with radii r along the axes x, y, z (unit vectors), as rings up z. */
function ellipsoid(M, c, r, x, y, z, m, n = 9) {
  M.sweep(Array.from({ length: n }, (_, i) => { const u = -1 + (2 * (i + 0.5)) / n, k = Math.sqrt(1 - u * u);
    return { c: add(c, mul(z, u * r[2])), f: x, s: y, a: r[1] * k, b: r[0] * k }; }), m, 14, true);
}

/** Rings along a bone a → b from a profile [[t, half-width, half-depth, forward offset], …], facing `ref` (forward). */
function bone(a, b, profile, ref) {
  const dir = unit(sub(b, a)), f = unit(sub(ref, mul(dir, dot(ref, dir)))), s = unit(cross(dir, f));
  return profile.map(([t, w, d, off = 0]) => ({ c: add(add(a, mul(sub(b, a), t)), mul(f, off)), f, s, a: w, b: d }));
}

/**
 * The base figure (no clothing yet): a Mesh of the posed body. mats: { body: [r, g, b], skin: [r, g, b] }.
 * shortcut: one body colour; uniforms, headgear and gear come as outfit layers (D7-2e).
 */
export function figure(body, pose, { body: cloth = [150, 150, 146], skin = [205, 160, 130] } = {}) {
  const M = new Mesh(), k = skeleton(body, pose), J = body.joints, B = body.bones;
  const cl = M.mat(cloth, { spec: 0.04, noise: 0.6, dirt: 0.6 }), sk = M.mat(skin, { spec: 0.1, noise: 0.2, dirt: 0, recv: false });
  // torso: sections up the body, the spine line bent by the pose
  M.sweep(body.torso.map(([z, w, f, bk]) => ({ c: k.torso([(f - bk) / 2, 0, z]), f: k.spine(z)([1, 0, 0]), s: k.spine(z)([0, 1, 0]), a: w, b: (f + bk) / 2 })), cl, 16);
  // neck and head on the chest, turned and pitched by the head
  const neckTop = add(k.neck, k.head([0, 0, J.chin - J.neck + 0.04]));
  M.sweep(bone(k.neck, neckTop, body.neck, k.head([1, 0, 0])), sk, 10, false);
  for (const part of ['cranium', 'jaw', 'nose']) {   // the head: rounded skull, jaw and nose (ellipsoids) turned with the head
    const { at, radii } = body.head[part], c = add(k.neck, k.head([at[0], at[1], J.chin - J.neck + at[2]]));
    ellipsoid(M, c, radii, k.head([1, 0, 0]), k.head([0, 1, 0]), k.head([0, 0, 1]), sk);
  }
  // arms and hands
  for (const i of [0, 1]) {
    const s = k.shoulders[i], e = k.elbows[i], w = k.wrists[i], fwd = k.chest([1, 0, 0]);
    M.sweep(bone(s, e, body.upper_arm, fwd), cl, 12, 'round');
    M.sweep(bone(e, w, body.forearm, fwd), cl, 12, 'round');
    const hd = unit(sub(w, e));
    M.sweep(bone(w, add(w, mul(hd, B.hand)), body.hand, fwd), sk, 8, 'round');
  }
  // legs and feet: the sole flat on the foot's own ground, turned by yaw and tipped by pitch about the ankle
  for (const i of [0, 1]) {
    const h = k.hips[i], n = k.knees[i], a = k.ankles[i], fwd = rot(pose.lean, pose.twist)([1, 0, 0]);
    M.sweep(bone(add(h, [0, 0, 0.05]), n, body.thigh, fwd), cl, 12, 'round');
    M.sweep(bone(n, a, body.shin, fwd), cl, 12, 'round');
    const ft = k.feet[i], foot = p => add(a, rot(0, ft.yaw ?? 0)(rot(ft.pitch ?? 0, 0)([p[0], p[1], p[2] - J.ankle])));
    const fx = foot([1, 0, J.ankle]), up = foot([0, 0, J.ankle + 1]), dirX = sub(fx, a), dirZ = sub(up, a);
    M.sweep(body.foot.map(([t, w, hh]) => ({ c: foot([lerp(-B.heel, B.toe, t), 0, hh]), f: unit(dirZ), s: unit(cross(dirZ, dirX)), a: w, b: hh })), cl, 10, 'round');
  }
  return M;
}
