// Helmets and other rigid headgear (D7-2e, docs/character-plan.md §2 Headgear): a shell turned about the head's
// vertical axis from a front and a back profile (data/art/outfits.json headgear), oval by `long`, with a rim of real
// thickness and a dark underside; rigid on the Head bone.

const RING = 32;   // steps around the axis

/**
 * The headgear's shell in head space (x forward, y left, z up, metres, origin at the shape's `at` above the Head
 * bone). shape = { long, thickness, front: [[r, z], …], back: [[r, z], …] } (same count, crown first, r = half-width).
 * → { P, N, I, shade } flat arrays; shade is 1 outside and `under` (default 0.4) on the underside.
 */
export function headgearShell(shape) {
  const { long = 1, thickness = 0.004, under = 0.4, front, back } = shape;
  if (!front?.length || front.length !== back?.length) throw new Error('headgear: front and back profiles must match');
  // outer profile crown → rim, then the inner one back up, offset inward by the thickness
  const prof = th => front.map((f, i) => [f[0] + (back[i][0] - f[0]) * th, f[1] + (back[i][1] - f[1]) * th]);
  const P = [], N = [], I = [], shade = [], n = front.length * 2;
  for (let j = 0; j < RING; j++) {
    const a = (j / RING) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), out = prof((1 - c) / 2);
    const norm = i => { if (!out[i][0]) return [0, 1];   // the crown faces straight up
      const p = out[Math.max(0, i - 1)], q = out[Math.min(out.length - 1, i + 1)], dr = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dr, dz) || 1; return [-dz / l, dr / l]; };
    const full = [...out.map((p, i) => [p, norm(i), 1]), ...out.map((p, i) => { const m = norm(i); return [[Math.max(0, p[0] - m[0] * thickness), p[1] - m[1] * thickness], [-m[0], -m[1]], under]; }).reverse()];
    for (const [[r, z], [nr, nz], sh] of full) {
      P.push(r * c * long, r * s, z);
      const v = [(nr * c) / long, nr * s, nz], l = Math.hypot(...v) || 1;
      N.push(v[0] / l, v[1] / l, v[2] / l);
      shade.push(sh);
    }
  }
  for (let j = 0; j < RING; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = ((j + 1) % RING) * n + i;
    I.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { P, N, I, shade };
}
