// The figure every soldier is built on (D7-2b, docs/character-plan.md §2): a skeleton posed from data/art/poses.json,
// arms and legs solved by two-bone IK, and one body surface from data/art/body.json: muscle and bone volumes placed on the
// skeleton and smooth-blended into each other (signed distances), meshed by bake.js Mesh.surface, so the shoulders, hips,
// neck and joints flow without seams. Model space: x forward, y left, z up, metres, origin on the ground under the pelvis.
import { Mesh } from './bake.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => mul(a, 1 / (len(a) || 1));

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
 * hang on. → { torso(p) (rest point → posed), spine(z) (the turn at that height), chest(v) (rest vector → posed), head, neck, shoulders, hips, elbows, wrists, knees, ankles, feet, fronts: { arms (the side each arm bends away from), legs } }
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
  const hints = [0, 1].map(i => add(back, chest([0, (i ? -1 : 1) * 0.35, -0.3]))), arms = shoulders.map((s, i) => ik(s, pose.hands[i], B.upper_arm, B.forearm, hints[i]));
  const legs = hips.map((h, i) => ik(h, pose.feet[i].at, B.thigh, B.shin, fwd));
  const neck = torso([0, 0, top]), head = rot(pose.lean + pose.chest.lean + (pose.head?.pitch ?? 0), pose.twist + pose.chest.twist + (pose.head?.turn ?? 0));
  return { torso, spine: at, chest, head, neck, shoulders, hips, elbows: arms.map(a => a.mid), wrists: arms.map(a => a.end), knees: legs.map(l => l.mid), ankles: legs.map(l => l.end), feet: pose.feet, fronts: { arms: hints.map(h => mul(h, -1)), legs: fwd } };
}

/** Signed distance to an ellipsoid: centre c, unit axes [X, Y, Z], radii r (iq's bound, exact on the surface). */
function ellipsoid(c, [X, Y, Z], [ra, rb, rc]) {
  return (x, y, z) => {
    const qx = x - c[0], qy = y - c[1], qz = z - c[2], u = (qx * X[0] + qy * X[1] + qz * X[2]) / ra, v = (qx * Y[0] + qy * Y[1] + qz * Y[2]) / rb, w = (qx * Z[0] + qy * Z[1] + qz * Z[2]) / rc;
    const k0 = Math.sqrt(u * u + v * v + w * w), k1 = Math.sqrt((u * u) / (ra * ra) + (v * v) / (rb * rb) + (w * w) / (rc * rc));
    return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(ra, rb, rc);
  };
}

/** Signed distance to a capsule tapering from radius r1 at a to r2 at b (iq's round cone). */
function capsule(a, b, r1, r2) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], t = px * bx + py * by + pz * bz, u = t - l2;
    const wx = px * l2 - bx * t, wy = py * l2 - by * t, wz = pz * l2 - bz * t, x2 = wx * wx + wy * wy + wz * wz, y2 = t * t * l2, z2 = u * u * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(u) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - r1;
  };
}

/** Smooth union: the two surfaces merge with a fillet about k wide (polynomial smooth minimum). */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** A frame along a bone a → b: points [t, forward, out] → world, axes [along, forward, out]; out = +1 / -1 mirrors the side. */
function boneFrame(a, b, front, out) {
  const dir = unit(sub(b, a)), F = unit(sub(front, mul(dir, dot(front, dir)))), O = mul(unit(cross(dir, F)), out);
  return { pt: v => add(add(a, mul(sub(b, a), v[0])), add(mul(F, v[1]), mul(O, v[2]))), ax: () => [dir, F, O] };
}

/**
 * The body's parts (data/art/body.json) on the posed skeleton. → { groups: { torso, head, arm: [l, r], leg: [l, r] } of
 * [{ d(x, y, z), k, skin, c, r (bounding sphere) }], joins: [{ group, at }] (where each limb blends into the torso), soles }
 */
function bodyParts(body, pose) {
  const k = skeleton(body, pose), J = body.joints, B = body.bones, ax = f => [f([1, 0, 0]), f([0, 1, 0]), f([0, 0, 1])];
  const shape = (f, p) => p.at
    ? { d: ellipsoid(f.pt(p.at), f.ax(p.at), p.radii), c: f.pt(p.at), r: Math.max(...p.radii) }
    : { d: capsule(f.pt(p.from), f.pt(p.to), ...p.r), c: mul(add(f.pt(p.from), f.pt(p.to)), 0.5), r: len(sub(f.pt(p.from), f.pt(p.to))) / 2 + Math.max(...p.r) };
  const make = (group, frames) => body.parts[group].flatMap(p => {
    const flip = v => [v[0], -v[1], v[2]], ps = p.mirror ? [p, { ...p, at: p.at && flip(p.at), from: p.from && flip(p.from), to: p.to && flip(p.to) }] : [p];
    return ps.map(q => ({ ...shape(frames(q), q), k: q.k ?? body.blend[group], skin: !!q.skin, carve: !!q.carve }));
  });
  const torso = { pt: v => k.torso(v), ax: v => ax(k.spine(v[2])) }, head = { pt: v => add(k.neck, k.head(v)), ax: () => ax(k.head) };
  const soles = [], arm = [0, 1].map(i => {
    const s = k.shoulders[i], e = k.elbows[i], w = k.wrists[i], o = i ? 1 : -1, f = k.fronts.arms[i];
    const bones = { upper_arm: boneFrame(s, e, f, o), forearm: boneFrame(e, w, f, o), hand: boneFrame(w, add(w, mul(unit(sub(w, e)), B.hand)), f, o) };
    return make('arm', p => bones[p.on]);
  });
  const leg = [0, 1].map(i => {
    const ft = k.feet[i], a = k.ankles[i], R = p => rot(0, ft.yaw ?? 0)(rot(ft.pitch ?? 0, 0)(p)), sy = i ? -1 : 1;
    const foot = { pt: v => add(a, R([v[0], v[1] * sy, v[2] - J.ankle])), ax: () => [R([1, 0, 0]), R([0, sy, 0]), R([0, 0, 1])] };
    soles.push({ at: foot.pt([0, 0, 0]), up: R([0, 0, 1]) });
    const bones = { thigh: boneFrame(k.hips[i], k.knees[i], k.fronts.legs, -sy), shin: boneFrame(k.knees[i], a, k.fronts.legs, -sy), foot };
    return make('leg', p => bones[p.on]);
  });
  return {
    groups: { torso: make('torso', () => torso), head: make('head', () => head), arm, leg },
    joins: [{ group: 'head', at: k.neck }, ...[0, 1].flatMap(i => [{ group: 'arm', i, at: k.shoulders[i] }, { group: 'leg', i, at: k.hips[i] }])],
    soles,
    detail: head.pt(body.detail.at),
  };
}

/**
 * The base figure (no clothing yet): a Mesh of the posed body's surface. mats: { body: [r, g, b], skin: [r, g, b] }.
 * shortcut: one body colour; uniforms, headgear and gear come as outfit layers (D7-2e).
 */
export function figure(body, pose, { body: cloth = [150, 150, 146], skin = [205, 160, 130] } = {}) {
  const M = new Mesh(), cl = M.mat(cloth, { spec: 0.04, noise: 0.6, dirt: 0.6 }), sk = M.mat(skin, { spec: 0.1, noise: 0.2, dirt: 0, recv: false });
  const { groups, joins, soles, detail } = bodyParts(body, pose);
  // carve parts cut a soft groove instead (spine, eye sockets): the smooth union's mirror, a smooth subtraction
  const blend = ps => (x, y, z) => { let d = ps[0].d(x, y, z); for (let i = 1; i < ps.length; i++) { const e = ps[i].d(x, y, z); d = ps[i].carve ? -smin(-d, e, ps[i].k) : smin(d, e, ps[i].k); } return d; };
  const torso = blend(groups.torso);
  // each limb blends into the torso only near its joint, so arms, legs and head never web into each other or the body elsewhere
  const limbs = joins.map(({ group, i, at }) => {
    const d = blend(i === undefined ? groups[group] : groups[group][i]), [kj, reach] = body.join[group], sole = group === 'leg' ? soles[i] : null;
    return { at, kj, reach, d: sole ? (x, y, z) => Math.max(d(x, y, z), -((x - sole.at[0]) * sole.up[0] + (y - sole.at[1]) * sole.up[1] + (z - sole.at[2]) * sole.up[2])) : d };
  });
  const field = (x, y, z) => {
    const t = torso(x, y, z);
    let d = Infinity;
    for (const L of limbs) {
      const e = L.d(x, y, z), kk = L.kj * (1 - Math.hypot(x - L.at[0], y - L.at[1], z - L.at[2]) / L.reach);
      d = Math.min(d, kk > 1e-6 ? smin(t, e, kk) : Math.min(t, e));
    }
    return d;
  };
  const all = [groups.torso, groups.head, ...groups.arm, ...groups.leg].flat(), m = 0.03 + 2 * body.voxel;
  const lo = [0, 1, 2].map(a => Math.min(...all.map(p => p.c[a] - p.r)) - m), hi = [0, 1, 2].map(a => Math.max(...all.map(p => p.c[a] + p.r)) + m);
  const mat = (x, y, z) => { let best = Infinity, mt = cl; for (const p of all) { if (p.carve) continue; const e = p.d(x, y, z); if (e < best) { best = e; mt = p.skin ? sk : cl; } } return mt; };
  // the face needs finer samples than the body: the head sphere is meshed apart at its own spacing. The two meshes overlap
  // across a band past the sphere and cross there: the body rises from 3 mm under the head mesh as the head mesh sinks
  // 3 mm under the body, so each mesh's cut edge stays hidden under the other and the seam has no ledge
  const { radius: R, voxel: hv } = body.detail, c = detail, out = (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]), band = 0.02, r = R + band;
  const sink = o => 0.003 * Math.min(1, Math.max(0, (o - R) / band));
  M.surface((x, y, z) => { const o = out(x, y, z); return Math.max(field(x, y, z) + 0.003 - sink(o), R - o); }, lo, hi, body.voxel, mat, field);
  const hm = r + 2 * hv;
  M.surface((x, y, z) => { const o = out(x, y, z); return Math.max(field(x, y, z) + sink(o), o - r); }, c.map(v => v - hm), c.map(v => v + hm), hv, mat, field);
  return M;
}
