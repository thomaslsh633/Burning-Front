// Helmets and other rigid headgear (D7-2e, docs/character-plan.md §2 Headgear): a shell turned about the head's
// vertical axis from front, side and back profiles traced from photos of the real helmet (data/art/outfits.json
// headgear), with a rim of real thickness and a dark underside; rigid on the Head bone.

const RING = 32;   // steps around the axis

/**
 * The headgear's shell in head space (x forward, y left, z up, metres, crown at the origin; dressedMesh puts it at the
 * shape's `at` above the Head bone). shape = { thickness, under, front, side, back: [[r, z], …] } (same count, crown
 * first, r = distance from the axis); between the profiles r and z blend by cos² / sin² of the angle from the front.
 * → { P, N, I, shade, seg } flat arrays; shade is 1 outside and `under` (default 0.4) on the underside; seg (per triangle)
 * is the outer profile segment it lies on (0 at the crown), -1 inside.
 */
export function headgearShell(shape) {
  const { thickness = 0.004, under = 0.4, front, side, back } = shape;
  if (!front?.length || front.length !== side?.length || front.length !== back?.length) throw new Error('headgear: front, side and back profiles must match');
  const prof = (c, s) => { const e = c >= 0 ? front : back, a = c * c, b = s * s; return e.map((p, i) => [p[0] * a + side[i][0] * b, p[1] * a + side[i][1] * b]); };
  const P = [], N = [], I = [], shade = [], seg = [], n = front.length * 2;
  for (let j = 0; j < RING; j++) {
    const t = (j / RING) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), out = prof(c, s);
    const norm = i => { if (!out[i][0]) return [0, 1];   // the crown faces straight up
      const p = out[Math.max(0, i - 1)], q = out[Math.min(out.length - 1, i + 1)], dr = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dr, dz) || 1; return [-dz / l, dr / l]; };
    // outer profile crown → rim, then the inner one back up, offset inward by the thickness
    const full = [...out.map((p, i) => [p, norm(i), 1]), ...out.map((p, i) => { const m = norm(i); return [[Math.max(0, p[0] - m[0] * thickness), p[1] - m[1] * thickness], [-m[0], -m[1]], under]; }).reverse()];
    for (const [[r, z], [nr, nz], sh] of full) { P.push(r * c, r * s, z); N.push(nr * c, nr * s, nz); shade.push(sh); }
  }
  for (let j = 0; j < RING; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = ((j + 1) % RING) * n + i;
    I.push(a, b, a + 1, a + 1, b, b + 1);
    const s = i < front.length - 1 ? i : -1;
    seg.push(s, s);
  }
  return { P, N, I, shade, seg };
}
