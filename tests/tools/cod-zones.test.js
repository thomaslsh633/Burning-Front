import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneCapture } from '../../tools/cod/zones.js';

const BONES = [['pelvis', -1, [0, 0, 0.9]], ['upperarm_l', 0, [0, 0.2, 1.4]], ['lowerarm_l', 1, [0, 0.4, 1.4]], ['hand_l', 2, [0, 0.6, 1.4]],
  ['foot_l', 7, [0, 0.1, 0.08]], ['Head', 0, [0, 0, 1.6]], ['thigh_l', 0, [0, 0.1, 0.9]], ['calf_l', 6, [0, 0.1, 0.5]]].map(([name, parent, head]) => ({ name, parent, head }));
const bone = n => BONES.findIndex(b => b.name === n);
// one triangle per case, all sharing a corner at HUB (so they are one piece), each vertex weighted wholly to one bone
const HUB = [0, 0, 1.2];
function mesh(part, tris, colour = [120, 110, 90]) {
  const m = { part, material: part, P: [], N: [], C: [], J: [], W: [], I: [] };
  for (const { at, b } of tris) for (const p of at) { m.I.push(m.P.length / 3); m.P.push(...p); m.N.push(0, 0, 1); m.C.push(...colour); m.J.push(bone(b), 0, 0, 0); m.W.push(1, 0, 0, 0); }
  return m;
}
const tri = (b, [x, y, z], hub = HUB) => ({ b, at: [hub, [x, y, z], [x + 0.01, y, z]] });
const zoneAt = (m, p) => { for (let q = 0; q < m.P.length / 3; q++) if ([0, 1, 2].every(e => Math.abs(m.P[q * 3 + e] - p[e]) < 1e-6)) return m.Z[q]; return undefined; };

test('zoneCapture: kind × band zones by height and bone, armband, belt, bare skin, pieces dropped, the face flagged with the Head bone under it, the reference hands', () => {
  const fig = { source: {}, height: 1.75, bones: BONES, meshes: [
    mesh('skin', [tri('pelvis', [0.1, 0, 1.3]), tri('pelvis', [0.1, 0, 0.95]), tri('pelvis', [0.1, 0, 0.5]), tri('pelvis', [0.1, 0, 0.15]),
      tri('upperarm_l', [0, 0.29, 1.4]), tri('hand_l', [0, 0.65, 1.4], [0, 0.6, 1.39]), tri('foot_l', [0.1, 0.1, 0.03], [0.05, 0.1, 0.04]),
      { b: 'pelvis', at: [[0.1, -0.2, 0.7], [0.11, -0.2, 0.7], [0.1, -0.21, 0.7]] },   // a separate piece: a holster
      tri('lowerarm_l', [0, 0.5, 1.41]), tri('lowerarm_l', [0, 0.63, 1.41])]),   // a sleeve before the wrist, and a cuff past it
    { ...mesh('head', Array.from({ length: 8 }, (_, k) => tri('Head', [0.04 + 0.06 * Math.cos(k), 0.02 + 0.06 * Math.sin(k), 1.7], [0.04, 0.02, 1.75])), [200, 150, 100]), material: 'fit_head' },
    mesh('bare', [tri('thigh_l', [0.05, 0.1, 0.6]), tri('thigh_l', [0.25, 0.1, 0.62])], [190, 140, 110]), mesh('bare', [tri('thigh_l', [0.03, 0.1, 0.7])], [90, 90, 90])] };   // a knee, a strap off the hip, a grey one
  // the hand and foot triangles hang wholly on their bones (their shared corner too)
  const cloth = fig.meshes[0], faceC = fig.meshes[1].C;
  faceC.splice(3, 3, 120, 120, 135); faceC.splice(12, 3, 255, 240, 230); faceC.splice(21, 3, 60, 90, 160);   // a blue cast, a blown-out highlight, an iris
  for (const q of [15, 16, 17, 18, 19, 20]) cloth.J[q * 4] = bone(q < 18 ? 'hand_l' : 'foot_l');
  const rules = { boot_top: 0.26, jacket_hem: 0.88, belt: [0.9, 1.0], armband: { bone: 'upperarm_l', from: 0.3, to: 0.6 }, webbing: true,
    islands: [{ at: [0.1, -0.2, 0.7], r: 0.05, as: 'drop' }] };
  const ref = { bones: BONES.map(b => (b.name === 'hand_l' ? { ...b, head: [0, 0.5, 1.3] } : b)),
    meshes: [mesh('skin', [{ b: 'hand_l', at: [[0, 0.55, 1.3], [0, 0.56, 1.3], [0, 0.55, 1.31]] }])] };
  const out = zoneCapture(fig, rules, ref, { parts: { skin: { base: [155, 103, 73] } } });

  assert.deepEqual(out.garments, ['uniform', 'boots']);
  assert.equal(out.webbing, true);
  const uniform = out.meshes.find(m => m.part === 'uniform'), boots = out.meshes.find(m => m.part === 'boots');
  assert.equal(uniform.zones.length, 24);
  assert.equal(zoneAt(uniform, [0.1, 0, 1.3]), 3 * 6 + 3);    // jacket cloth
  assert.equal(zoneAt(uniform, [0.1, 0, 0.95]), 3 * 6 + 5);   // belt: black in the jacket band
  assert.equal(zoneAt(uniform, [0.1, 0, 0.5]), 1 * 6 + 3);    // trouser cloth
  assert.equal(zoneAt(uniform, [0.1, 0, 0.15]), 0 * 6 + 3);   // boot band (one colour: all in its lightest third)
  assert.equal(zoneAt(uniform, [0.05, 0.1, 0.6]), 1 * 6 + 0);   // bare skin in the trouser band
  assert.equal(zoneAt(uniform, [0.25, 0.1, 0.62]), undefined);  // skin-coloured but off the leg: a strap, dropped
  assert.equal(zoneAt(uniform, [0.03, 0.1, 0.7]), undefined);   // not skin-coloured: dropped
  assert.equal(zoneAt(uniform, [0, 0.29, 1.4]), 3 * 6 + 2);   // armband: 45 % down the upper arm
  assert.equal(zoneAt(uniform, [0.1, -0.2, 0.7]), undefined); // the dropped piece
  assert.equal(zoneAt(uniform, [0, 0.65, 1.4]), undefined);   // the capture's hand
  assert.equal(zoneAt(uniform, [0, 0.5, 1.41]), 3 * 6 + 3);   // the sleeve
  assert.equal(zoneAt(uniform, [0, 0.63, 1.41]), undefined);  // the cuff past the wrist, over the reference hand
  assert.equal(boots.I.length, 3);                            // only the foot triangle
  assert.equal(zoneAt(boots, [0.1, 0.1, 0.03]), 0);
  assert.ok(uniform.S.every(s => s >= 0.55 && s <= 1.25));

  const skin = out.meshes.filter(m => m.part === 'skin');
  assert.ok(skin[0].face && !skin[1].face);
  assert.deepEqual(skin[0].C.slice(0, 3), [155, 103, 73]);    // the face's skin brought to the body texture's base
  const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], lb = lum([155, 103, 73]), texel = q => skin[0].C.slice(q * 3, q * 3 + 3);
  for (const q of [1, 4]) {   // off-hue texels take the base's hue and a brightness within 0.5–1.3 of it
    const c = texel(q), s = lum(c) / lb;
    assert.ok(c[0] > c[1] && c[1] > c[2], `texel ${q} warm like skin: ${c}`);
    assert.ok(s >= 0.5 - 0.01 && s <= 1.3 + 0.01, `texel ${q} brightness ${s}`);
  }
  assert.ok(lum(texel(4)) / lb > 1.2, 'the highlight clipped to the top of the range, not flattened');
  assert.ok(texel(7)[2] > texel(7)[0] * 1.15, `the iris keeps its blue: ${texel(7)}`);
  const hb = out.bones.find(b => b.name === 'Head').head;     // under the face's middle, at its own height
  assert.ok(Math.hypot(hb[0] - 0.04, hb[1] - 0.02) < 0.01 && hb[2] === 1.6, String(hb));
  assert.deepEqual(skin[1].P.slice(0, 3), [0, 0.65, 1.4]);    // the reference hand, moved by its wrist's offset
  assert.ok(out.girth.Head);                                   // measured on the output (no pelvis: nothing in its slab here)
});
