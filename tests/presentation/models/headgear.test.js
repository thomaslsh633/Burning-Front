import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { headgearShell, dressedMesh } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/art/${f}`, import.meta.url)));
const look = read('body.json'), fig = read(`figure/${look.figure}.json`), wardrobe = read('outfits.json');

test('headgear shell: a closed lathe with an outer skin facing out and a dark underside facing in, blending its profiles', () => {
  const s = headgearShell({ thickness: 0.005, front: [[0, 0], [0.08, -0.04], [0.12, -0.1]], side: [[0, 0], [0.07, -0.04], [0.1, -0.12]], back: [[0, 0], [0.08, -0.05], [0.14, -0.14]] });
  assert.equal(s.P.length / 3, 32 * 6);
  assert.equal(s.I.length, 32 * 5 * 6);
  assert.ok(s.I.every(i => i < s.P.length / 3));
  const at = (j, i) => j * 6 + i, P = (j, i) => s.P.slice(at(j, i) * 3, at(j, i) * 3 + 3);   // ring j, profile point i (0–2 outer, 3–5 inner reversed)
  assert.deepEqual([s.shade[at(0, 0)], s.shade[at(0, 5)]], [1, 0.4]);
  assert.ok(s.N[at(0, 0) * 3 + 2] > 0.99 && s.N[at(0, 5) * 3 + 2] < -0.99, 'crown faces up outside, down inside');
  const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
  assert.ok(near(P(0, 2), [0.12, 0, -0.1]) && near(P(8, 2), [0, 0.1, -0.12]) && near(P(16, 2), [-0.14, 0, -0.14]), 'rims from the front, side and back profiles');
  assert.throws(() => headgearShell({ front: [[0, 0]], side: [[0, 0]], back: [] }), /must match/);
});

test('headgear: every helmet and cap clears the scalp and hair, and its side rim clears the head at the rim\'s height; an unknown shape fails', () => {
  const H = fig.bones.find(b => b.name === 'Head'), head = fig.meshes.filter(m => m.part === 'skin' || m.part === 'hair');
  let top = 0;
  for (const m of head) for (let i = 2; i < m.P.length; i += 3) top = Math.max(top, m.P[i]);
  const halfWidth = z => { let w = 0; for (const m of head) for (let i = 2; i < m.P.length; i += 3) if (Math.abs(m.P[i] - z) < 0.01) w = Math.max(w, Math.abs(m.P[i - 1])); return w; };
  for (const [id, hg] of Object.entries(wardrobe.headgear)) {
    const t = hg.thickness ?? 0.004, crown = H.head[2] + hg.at[2] - t, [r, z] = hg.side.at(-1), w = halfWidth(H.head[2] + hg.at[2] + z);
    assert.ok(crown > top + 0.005, `${id}: inner crown ${crown.toFixed(3)} vs head top ${top.toFixed(3)}`);
    assert.ok(r - t > w + 0.005, `${id}: rim half-width ${r} vs head ${w.toFixed(3)} at the rim`);
  }
  for (const [id, o] of Object.entries(wardrobe.outfits)) if (o.headgear) assert.ok(wardrobe.headgear[o.headgear.shape], id);
  const bad = { ...wardrobe, outfits: { x: { name: 'x', wear: {}, headgear: { shape: 'none', colour: '#000000' } } } };
  assert.throws(() => dressedMesh(fig, look, bad, 'x'), /no headgear none/);
});
