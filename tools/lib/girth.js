// A figure's girth (docs/infantry-art-plan.md §5): for each torso bone and the head, the outer surface's distance from the
// bone's head in 16 directions around z, at that bone's height (bind pose). Gear and headgear authored on one figure are
// moved by the difference to sit as far off another figure's surface (presentation/models gear.js, garment.js).

export const GIRTH_BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'Head'];
export const SECTORS = 16;
const SLAB = 0.04, REACH = 0.32, LEVEL = { Head: 0.1 }, HEAD_PARTS = /^(skin|hair|brows|eyes)$/;   // the head is measured across the skull, not the jaw

/** fig: an imported figure (bones, meshes) → { <bone>: { z (the measured height), r: [SECTORS radii, m, from angle 0 = +x], top? (Head: the crown) } } */
export function measureGirth(fig) {
  const out = {};
  for (const name of GIRTH_BONES) {
    const b = fig.bones.find(x => x.name === name);
    if (!b) continue;
    const [hx, hy] = b.head, hz = b.head[2] + (LEVEL[name] ?? 0), r = new Array(SECTORS).fill(0);
    let top = hz;
    for (const m of name === 'Head' ? fig.meshes.filter(x => HEAD_PARTS.test(x.part)) : fig.meshes) for (let q = 0; q < m.P.length / 3; q++) {   // the head alone: a pack or blanket roll behind it is no skull
      const x = m.P[q * 3] - hx, y = m.P[q * 3 + 1] - hy, z = m.P[q * 3 + 2], d = Math.hypot(x, y);
      if (name === 'Head' && d < 0.15) top = Math.max(top, z);
      if (Math.abs(z - hz) > SLAB || d > REACH) continue;
      const s = ((Math.round(Math.atan2(y, x) / ((2 * Math.PI) / SECTORS)) % SECTORS) + SECTORS) % SECTORS;
      r[s] = Math.max(r[s], d);
    }
    if (!r.some(Boolean)) continue;
    for (let s = 0; s < SECTORS; s++) if (!r[s]) {   // an empty sector: its nearest filled neighbours' mean
      let a = 1; while (!r[(s - a + SECTORS) % SECTORS]) a++;
      let c = 1; while (!r[(s + c) % SECTORS]) c++;
      r[s] = (r[(s - a + SECTORS) % SECTORS] + r[(s + c) % SECTORS]) / 2;
    }
    out[name] = { z: Math.round(hz * 1e4) / 1e4, r: r.map(v => Math.round(v * 1e4) / 1e4), ...(name === 'Head' ? { top: Math.round(top * 1e4) / 1e4 } : {}) };
  }
  return out;
}
