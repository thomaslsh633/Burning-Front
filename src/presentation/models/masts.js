// Capture point masts (docs/terrain-asset-plan.md T6 batch 2, §7: v214 0800 v155), one hex each, standing on the point's
// hex: a victory point is a steel lattice radio mast with a platform, lamps and an aerial, on a concrete pad inside a ring
// of sandbags, with three hedgehogs and a toppled signal plate around it; a resource point is a wooden pole leaning a
// little on a cairn of field stones, held by three guy ropes to stakes. v214's ring and hedgehogs are pulled in to fit a
// 7 m hex. Builders take the structure builder's arguments (structures.js); a mast is never damaged.
import { obox, beam } from './props.js';

export const MASTS = {
  mast_vp(M, K, B, rnd) {
    M.lathe('z', [0, 0, 0], [[0, 0], [0, 1.7], [.35, 1.6], [.35, 0]], 8, K.con);   // pad
    for (let row = 0; row < 2; row++) for (let i = 0; i < 16; i++) { const a = ((i + row * .5) / 16) * 6.283; if (a > 4.2 && a < 5.1) continue; obox(M, Math.cos(a) * 2.35, Math.sin(a) * 2.35, row * .26, a + Math.PI / 2, .42, .2, .26, .07, K.bag); }
    const leg = h => 1.25 * (1 - h / 11) + .28 * (h / 11), H = 10;
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], i, A) => {
      beam(M, [sx * leg(0), sy * leg(0), .35], [sx * leg(H), sy * leg(H), H], .07, K.steel);
      const [tx, ty] = A[(i + 1) % 4];
      for (let k = 0; k < 5; k++) {
        const h0 = .35 + k * 1.95, h1 = h0 + 1.95;
        beam(M, [sx * leg(h0), sy * leg(h0), h0], [tx * leg(h1), ty * leg(h1), h1], .035, K.steel);
        beam(M, [sx * leg(h1), sy * leg(h1), h1], [tx * leg(h1), ty * leg(h1), h1], .03, K.steel);
      }
    });
    M.box(-1.05, 1.05, -1.05, 1.05, 6.3, 6.42, K.steel);   // platform and rail
    for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) beam(M, [sx * 1.05 - sy * 1.05, sy * 1.05 + sx * 1.05, 7.1], [sx * 1.05 + sy * 1.05, sy * 1.05 - sx * 1.05, 7.1], .025, K.steel);
    for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) beam(M, [sx * 1.0, sy * 1.0, 6.42], [sx * 1.0, sy * 1.0, 7.1], .025, K.steel);   // rail posts
    M.box(-.35, .35, -.35, .35, H, H + .5, K.steel); beam(M, [0, 0, H + .5], [0, 0, 13.2], .045, K.steel);   // aerial
    for (const [x, y] of [[.6, .4], [-.5, .6]]) M.lathe('z', [x, y, 6.42], [[0, 0], [0, .16], [.22, .16], [.22, 0]], 6, K.mark);   // lamps
    for (const [x, y, a] of [[2.8, 1.25, .3], [-2.55, 1.9, 1.1], [-.6, -2.95, 2.2]]) {   // hedgehogs
      const c = Math.cos(a), s = Math.sin(a);
      for (const [ax, ay, az] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const dx = (ax * c - ay * s) * .6, dy = (ax * s + ay * c) * .6, dz = az * .6; beam(M, [x - dx, y - dy, .38 - dz * .63], [x + dx, y + dy, .38 + dz * .63], .05, K.steel); }
    }
    M.hex8([[1.3, -1.75, 0], [2.3, -1.3, 0], [2.3, -1.15, .1], [1.3, -1.6, .1], [1.1, -1.6, 1.2], [2.1, -1.15, 1.2], [2.1, -1.0, 1.3], [1.1, -1.45, 1.3]], K.steel);   // toppled signal plate
  },
  mast_res(M, K, B, rnd) {
    for (let i = 0; i < 11; i++) {   // cairn
      const a = (i / 11) * 6.283 + rnd() * .3, d = i < 8 ? .75 : .3, r = .28 + rnd() * .14;
      M.lathe('z', [Math.cos(a) * d, Math.sin(a) * d, (i < 8 ? 0 : .32) - r * .2], [[0, 0], [0, r * .9], [r * .9, r], [r * 1.5, r * .55], [r * 1.7, 0]], 6, rnd() < .5 ? K.stoneL : K.stoneD);
    }
    const top = [.45, .2, 7.4]; beam(M, [0, 0, 0], top, .09, K.woodD);   // leaning pole
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283 + .5, gx = Math.cos(a) * 2.6, gy = Math.sin(a) * 2.6;
      beam(M, [top[0] * .82, top[1] * .82, 6.1], [gx, gy, .05], .012, K.woodD); beam(M, [gx, gy, -.05], [gx, gy, .35], .04, K.wood);
    }
  },
};
