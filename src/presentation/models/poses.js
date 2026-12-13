// Key poses (D7-2f, docs/character-plan.md §3): a body pose from data/art/poses.json, the weapon of the handling
// class placed on a bone, both hands put on its anchors by two-bone IK with the hand turned to hold it, fingers
// curled, and the figure set down so its lowest point touches the ground.
import { poseBones, skinMesh, solveLimb, rotation } from './skin.js';
import { euler } from './gear.js';

const mul = (R, v) => [0, 1, 2].map(r => R[r * 3] * v[0] + R[r * 3 + 1] * v[1] + R[r * 3 + 2] * v[2]);
const mul3 = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const tr3 = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Rotation whose columns are the frame (f, p, f × p) of two directions, p made square to f. */
const basis = (f, p) => { const a = unit(f), b = unit(sub(p, a.map(x => x * dot(p, a)))), c = cross(a, b); return [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]]; };

const BIND_PALM = [0, 0, -1];   // the imported T-pose has both palms down
const ARM = { hand_r: ['upperarm_r', 'lowerarm_r', 'hand_r'], hand_l: ['upperarm_l', 'lowerarm_l', 'hand_l'] };
const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const bone = (fig, n) => fig.bones.findIndex(b => b.name === n);

/** The lowest skinned point of the posed figure (z, model space). */
function lowest(fig, pose, build, girth) {
  const X = poseBones(fig, pose, build, girth);
  let lo = Infinity;
  for (const m of fig.meshes) { const { P } = skinMesh(fig, m, X); for (let i = 2; i < P.length; i += 3) lo = Math.min(lo, P[i]); }
  return lo;
}
const ELBOW = { hand_r: [-0.3, -0.9, -1], hand_l: [-0.3, 0.9, -1] };   // reach: elbows back, out and down unless the pose says

/** The palm centre of `hand` (hand_r | hand_l) relative to its wrist in bind space, and the hand's bind fingers direction. */
function palmOf(fig, hand) {
  const s = hand.slice(-2), w = fig.bones[bone(fig, hand)].head, m = fig.bones[bone(fig, `middle_01${s}`)].head;
  return { palm: sub(m.map((x, i) => (x + w[i]) / 2 + BIND_PALM[i] * 0.015), w), fingers: unit(sub(m, w)) };
}

/**
 * Pose `name` of `poses` (data/art/poses.json) for handling class `cls` (L, T, P, F, U) on the built skeleton
 * (build = look.build, girth = man.girth); a pose with `frames` (a cycle or a motion) takes frame `frame`, whose body
 * angles go over the pose's and whose hold replaces it. A hold's `tool` (binoculars, mine detector) is held instead of
 * the class's weapon; `ref` (a small-arms.json model) replaces the class's stand-in weapon. → { pose (for dressedMesh / poseBones, with its ground offset), weapon:
 * { R, h } the weapon frame (x along the bore, origin at the grip) in model space or null, hands: { hand: [x, y, z]
 * where its palm centre must be } }; `variant` k > 0 takes the pose's variants[k − 1]: its body angles go over the pose's
 * (a cycle's frame still over both) and its hold fields (bone, at, anchor, aim, up) over the class's hold; `only` limits it to
 * those classes (variantsOf lists the ones a class may take). `reach` { hand: { at, elbow? } } (a crewman at his gun, after
 * v214's crew poses) puts that palm by IK on `at`, metres in the figure's frame from the ground under its pelvis (x forward,
 * y left), with no weapon held; the `reach` option replaces the pose's (a slot's grip on its gun, crewFigures). `tool`: the held tool's
 * name, drawn by the small-arms model of that name.
 */
export const variantsOf = (poses, name, cls) => [0, ...(poses.poses[name].variants ?? []).flatMap((v, k) => (!v.only || v.only.includes(cls) ? [k + 1] : []))];

export function poseFor(fig, poses, name, cls, { build = {}, girth = 1, frame = 0, variant = 0, ref: model, reach: grip } = {}) {
  const def = poses.poses[name];
  if (!def) throw new Error(`no pose ${name}`);
  const fr = def.frames ? def.frames[frame] : frame === 0 ? {} : undefined;
  if (!fr) throw new Error(`pose ${name} has no frame ${frame}`);
  const v = variant ? def.variants?.[variant - 1] : {};
  if (!v || (v.only && !v.only.includes(cls))) throw new Error(`pose ${name} has no variant ${variant} for class ${cls}`);
  const holds = fr.hold ?? def.hold, hold = holds?.[cls] && { ...holds[cls], ...v.hold?.[cls] };
  if (holds && !hold) throw new Error(`pose ${name} has no hold for class ${cls}`);
  let pose = {};
  for (const [b, e] of Object.entries({ ...def.body, ...v.body, ...fr.body })) { if (bone(fig, b) < 0) throw new Error(`pose ${name}: no bone ${b}`); pose[b] = euler(e); }
  let weapon = null;
  const hands = {};
  if (hold) {
    const ref = hold.tool ? poses.reference[hold.tool] : model ?? poses.reference[cls], X = poseBones(fig, pose, build, girth), k = bone(fig, hold.bone);
    if (!ref || k < 0) throw new Error(`pose ${name}: no reference ${hold.tool ?? cls} or bone ${hold.bone}`);
    // bore along `aim`, weapon up toward `up` (model space); the anchor `anchor` sits at `at` from the bone head (bind space, moving with the bone)
    const a = unit(hold.aim), u0 = hold.up ?? [0, 0, 1], up = unit(sub(u0, a.map(x => x * dot(u0, a)))), y = cross(up, a);
    const R = [a[0], y[0], up[0], a[1], y[1], up[1], a[2], y[2], up[2]], an = ref.anchors[hold.anchor ?? 'grip'];
    if (!an) throw new Error(`pose ${name}: reference ${cls} has no anchor ${hold.anchor}`);
    const pin = mul(X[k].R, hold.at).map((d, i) => X[k].h[i] + d);
    weapon = { R, h: sub(pin, mul(R, an)) };
    for (const [hand, h] of Object.entries(hold.hands ?? {})) {
      const a = ref.anchors[h.on] && [ref.anchors[h.on][0] + (h.slide ?? 0), ref.anchors[h.on][1], ref.anchors[h.on][2]];   // slide: along the bore from the anchor
      if (!ARM[hand] || !a) throw new Error(`pose ${name}: no hand ${hand} or anchor ${h.on}`);
      const { palm, fingers } = palmOf(fig, hand), W = mul3(mul3(R, basis(h.fingers, h.palm)), tr3(basis(fingers, BIND_PALM)));
      const into = unit(mul(R, h.palm)), at = mul(R, a).map((d, i) => weapon.h[i] + d - into[i] * (ref.radius ?? 0.015));   // the palm lies on the weapon's surface
      hands[hand] = at;
      pose = solveLimb(fig, pose, ARM[hand], sub(at, mul(W, palm)), h.elbow ?? [0, 0, -1], build, girth);   // elbow: pole in model space
      const P = poseBones(fig, pose, build, girth)[bone(fig, ARM[hand][1])].R;
      pose[hand] = mul3(tr3(P), W);
      const curl = rotation(cross(fingers, BIND_PALM), ((h.curl ?? 70) * Math.PI) / 180);
      for (const f of FINGERS) for (const j of ['01', '02', '03']) pose[`${f}_${j}${hand.slice(-2)}`] = curl;
    }
  }
  const reach = grip ?? fr.reach ?? def.reach;
  if (reach) {
    const lo0 = lowest(fig, pose, build, girth);   // the points are measured from the ground the legs put the figure on
    for (const [hand, r] of Object.entries(reach)) {
      if (!ARM[hand]) throw new Error(`pose ${name}: no hand ${hand}`);
      const at = [r.at[0], r.at[1], r.at[2] + lo0], sh = poseBones(fig, pose, build, girth)[bone(fig, ARM[hand][0])].h, d = unit(sub(at, sh)), s = hand.slice(-2);
      const curl = rotation(cross(palmOf(fig, hand).fingers, BIND_PALM), (60 * Math.PI) / 180);
      for (const f of FINGERS) for (const j of ['01', '02', '03']) pose[`${f}_${j}${s}`] = curl;
      let wrist = at.map((x, i) => x - d[i] * 0.05);   // first try: the wrist 5 cm short of the point, then moved by how far the palm missed
      for (let k = 0; k < 3; k++) {
        pose = solveLimb(fig, pose, ARM[hand], wrist, r.elbow ?? ELBOW[hand], build, girth);
        const X = poseBones(fig, pose, build, girth), w = X[bone(fig, hand)].h, m = X[bone(fig, `middle_01${s}`)].h, R = X[bone(fig, hand)].R;
        const palm = w.map((x, i) => (x + m[i]) / 2 - [R[2], R[5], R[8]][i] * 0.015);
        wrist = wrist.map((x, i) => x + at[i] - palm[i]);
      }
      const X = poseBones(fig, pose, build, girth), w = X[bone(fig, hand)].h, m = X[bone(fig, `middle_01${s}`)].h, R = X[bone(fig, hand)].R;
      hands[hand] = w.map((x, i) => (x + m[i]) / 2 - [R[2], R[5], R[8]][i] * 0.015);   // where the palm ended up
    }
  }
  // set the figure down: its lowest skinned point on the ground
  const lo = lowest(fig, pose, build, girth), offset = [0, 0, -lo];
  if (weapon) weapon.h[2] -= lo;
  for (const h of Object.values(hands)) h[2] -= lo;
  return { pose: { ...pose, offset }, weapon, hands, ...(hold?.tool ? { tool: hold.tool } : {}) };
}
