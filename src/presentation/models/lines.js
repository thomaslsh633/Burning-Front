// Line meshes (docs/terrain-asset-plan.md T5, §7): the runs that stand on hex edges and map polylines, one builder per
// model id of data/art/terrain.json's line looks, built in metres along x from -L/2 to L/2 (y across, z up, the ground at
// z 0). A run is intact or broken (its segment below half HP: a gap, fallen stones, toppled bags, cut wire); a segment
// that is gone is not drawn. Ported from v214: the low wall and the balustrade (legacy 0710, now any length), the gate
// pillar (0820) and sandbag rows (0590). New: a trench or gun pit lip (S7), sangar, mud-brick wall, wall rubble, dry-stone terrace wall, log wall,
// palm-frond fence, wooden fence, hedge, tamarisk windbreak, concertina wire.
import { Mesh, bakeSprite } from './bake.js';
import { createBakeBudget } from './budget.js';
import { palette, snowOn, obox, beam, cylZ, tint, sunlit, clump, limb, unit, ball, around, ellipsoidNormal, BAKES, bakeScale } from './props.js';

const LEAF = [[40, 56, 30], [64, 86, 44], [102, 124, 60]];

/** Where a broken run has its gap: centre c, from a to b (an intact run has none). */
function gapOf(rnd, L, broken) {
  if (!broken) return { c: 0, a: 0, b: 0, in: () => false };
  const c = (rnd() - .5) * L * .4, w = Math.min(L * .3, .7 + rnd() * .4);
  return { c, a: c - w, b: c + w, in: x => Math.abs(x - c) < w };
}
const side = rnd => (rnd() < .5 ? -1 : 1);
/** A stone knocked off a wall, lying beside it. */
const fallen = (M, rnd, x, w, m, s = 1) => obox(M, x + (rnd() - .5) * .4, side(rnd) * (w / 2 + .15 + rnd() * .45), 0, rnd() * 3, .16 * s, .14 * s, .16 * s, .04, m);

/** v214's low wall (0710) for any length and height: courses of stones offset half a stone, each course narrower. */
function drystone(M, P, rnd, L, broken, { courses, thick, deep, ivy = 0 }) {
  const g = gapOf(rnd, L, broken);
  for (let crs = 0, z = 0; crs < courses; crs++, z += .44) {
    const top = crs === courses - 1, w = thick * (1 - .1 * crs);
    for (let x = -L / 2 + (crs % 2 ? .3 : 0); x < L / 2;) {
      const l = .45 + rnd() * .35, h = top ? .3 + rnd() * .22 : .42 + rnd() * .08, cx = Math.min(L / 2 - l / 2, x + l / 2), m = rnd() < .5 ? P.main : P.mainD;
      x += l + .03;
      if (broken && (g.in(cx) ? crs > 0 || deep : top && rnd() < .5)) { if (rnd() < .5) fallen(M, rnd, cx, w, P.mainD); continue; }
      obox(M, cx, (rnd() - .5) * .08, z, (rnd() - .5) * .14, l / 2, w / 2, h, .06, m);
    }
  }
  const pal = tint(P, LEAF);
  for (let k = 0; k < ivy; k++) { const x = (rnd() - .5) * L * .8; if (!g.in(x)) clump(M, [x, side(rnd) * thick * .45, .3 + rnd() * .2], ball(.32 + rnd() * .2, .8), P.foliage, sunlit(pal, .4 + rnd() * .4), rnd); }
}

/** Builders: (M, P, rnd, L, broken, v); P from props.js palette (P.main: the look's colour). */
export const LINES = {
  // ---------- v214 ----------
  low_wall(M, P, rnd, L, broken, v) { drystone(M, P, rnd, L, broken, { courses: 2, thick: .6, deep: true, ivy: v % 3 }); },
  balustrade(M, P, rnd, L, broken) {
    const L2 = L / 2, g = gapOf(rnd, L, broken);
    M.box(-L2, L2, -.24, .24, 0, .2, P.main);
    for (let x = -L2 + .2; x <= L2 - .19; x += .34) {
      if (g.in(x)) { if (rnd() < .5) fallen(M, rnd, x, .5, P.mainD, .7); continue; }
      M.lathe('z', [x, 0, .2], [[0, 0], [0, .07], [.12, .09], [.3, .05], [.48, .1], [.62, .05], [.68, .07], [.68, 0]], 6, P.main);
    }
    for (const [a, b] of broken ? [[-L2, g.a], [g.b, L2]] : [[-L2, L2]]) if (b - a > .3) M.box(a, b, -.16, .16, .88, 1.0, P.main);
    M.box(L2 - .22, L2 + .02, -.22, .22, 0, 1.12, P.main);
  },
  gatepost(M, P, rnd, L, broken) {   // 0820: plinth, coursed stones, cap and ball finial; broken: the top courses and the cap down
    const h = (2.05 + rnd() * .25) * (broken ? .55 : 1);
    M.box(-.48, .48, -.48, .48, 0, .3, P.mainD);
    for (let z = .3, k = 0; z < h - .05; k++) { const t = Math.min(.36 + rnd() * .12, h - z), s = .38 + (k % 2) * .015; M.box(-s, s, -s, s, z, z + t - .025, rnd() < .5 ? P.main : P.mainD); z += t; }
    if (broken) { obox(M, .9, .4, 0, rnd() * 3, .5, .5, .14, .02, P.mainL); for (let k = 0; k < 4; k++) fallen(M, rnd, 0, 1, P.main, 1.4); return; }
    M.box(-.5, .5, -.5, .5, h, h + .14, P.mainL);
    M.lathe('z', [0, 0, h + .14], [[0, .26], [.16, .24], [.32, .15], [.4, 0]], 8, P.mainL);
  },
  sandbags(M, P, rnd, L, broken) {   // 0590's bag rows: four high, two bags deep at the bottom
    const g = gapOf(rnd, L, broken), n = Math.max(1, Math.round(L / .62));
    for (let r = 0; r < 4; r++) for (const y of r < 2 ? [-.19, .19] : [0]) for (let k = 0; k < n; k++) {
      const t = (k + .5 + (r % 2 ? .5 : 0)) / n;
      if (t > 1) continue;
      const x = -L / 2 + L * t;
      if (broken && (g.in(x) ? r > 0 : r === 3 && rnd() < .5)) { if (rnd() < .6) obox(M, x + (rnd() - .5) * .4, side(rnd) * (.5 + rnd() * .4), 0, rnd() * 3, .31, .18, .2, .07, P.mainD); continue; }
      obox(M, x, y + (rnd() - .5) * .03, r * .21, (rnd() - .5) * .12, .31, .18, .24, .07, rnd() < .3 ? P.mainD : P.main);
    }
  },
  // ---------- new ----------
  trench_lip(M, P, rnd, L) {   // S7: a trench bay's or gun pit's lip, two courses of bags one deep, the top one half a bag along and set back
    const n = Math.max(1, Math.round(L / .62));
    for (let r = 0; r < 2; r++) for (let k = 0; k < n - r; k++) obox(M, -L / 2 + (L * (k + .5 + r * .5)) / n, (rnd() - .5) * .05 - r * .04, r * .21, (rnd() - .5) * .16, .31, .18, .24, .07, rnd() < .3 ? P.mainD : P.main);
  },
  stone_wall(M, P, rnd, L, broken) { drystone(M, P, rnd, L, broken, { courses: 4, thick: .8, deep: false }); },   // a terrace wall, 1.6 m
  sangar(M, P, rnd, L, broken) {   // uncoursed dry stone piled 1 m high, 1.2 m wide at the foot
    const g = gapOf(rnd, L, broken);
    [[0, 1.2, .32], [.3, 1, .3], [.56, .8, .28], [.8, .62, .26]].forEach(([z0, w, h], k) => {
      for (let x = -L / 2; x < L / 2;) {
        const l = .3 + rnd() * .35, cx = Math.min(L / 2 - l / 2, x + l / 2);
        x += l + .02;
        for (const s of w > .9 ? [-1, 1] : [0]) {
          if (broken && (g.in(cx) ? k > 0 : k === 3 && rnd() < .6)) { if (rnd() < .4) fallen(M, rnd, cx, w, P.mainD, 1.3); continue; }
          obox(M, cx, (s * w) / 4 + (rnd() - .5) * .1, z0 - .02, (rnd() - .5) * .5, l / 2, (s ? w / 4 : w / 2) * (.8 + rnd() * .25), h * (.85 + rnd() * .35), .08, rnd() < .5 ? P.main : P.mainD);
        }
      }
    });
  },
  mud_brick_wall(M, P, rnd, L, broken, v) {   // plastered mud brick 1.2 m high, an eroded top, pilasters, bare brick where the plaster fell
    const g = gapOf(rnd, L, broken), n = Math.max(1, Math.round(L / .5)), l = L / n;
    for (let i = 0; i < n; i++) {
      const cx = -L / 2 + (i + .5) * l, h = g.in(cx) ? .15 + rnd() * .35 : 1.15 + Math.sin(i * 1.7 + v) * .05 + (rnd() - .5) * .06;
      obox(M, cx, 0, 0, 0, l / 2 + .002, .2, h, .03, P.main);
      if (h > .6 && rnd() < .25) obox(M, cx + (rnd() - .5) * l * .5, side(rnd) * .2, .3 + rnd() * .5, 0, .12, .015, .16, 0, P.mainD);
    }
    for (let x = -L / 2 + 1; x < L / 2; x += 2) if (!g.in(x)) obox(M, x, 0, 0, 0, .14, .27, 1.22, .03, P.main);
    for (let k = 0; broken && k < 10; k++) obox(M, g.c + (rnd() - .5) * (g.b - g.a), side(rnd) * (.3 + rnd() * .7), 0, rnd() * 3, .12 + rnd() * .1, .07 + rnd() * .05, .08 + rnd() * .06, .02, rnd() < .6 ? P.mainD : P.main);
  },
  wall_rubble(M, P, rnd, L, broken) {   // what a fallen wall leaves: a low ridge of stones (each on the ground, taller mid-ridge) and a few stubs
    for (let i = 0, n = Math.max(2, Math.round(L * 5 * (broken ? .5 : 1))); i < n; i++) {
      const y = (rnd() - .5) * .9, z = Math.max(0, .25 - Math.abs(y) * .4) * rnd();
      obox(M, (rnd() - .5) * L, y, -.02, rnd() * 3, .1 + rnd() * .18, .08 + rnd() * .12, .1 + z * .8 + rnd() * .18, .04, rnd() < .5 ? P.main : P.mainD);
    }
    for (let i = 0; !broken && i < 2; i++) obox(M, (rnd() - .5) * L * .8, 0, 0, (rnd() - .5) * .2, .2 + rnd() * .25, .2, .35 + rnd() * .35, .05, P.main);
  },
  log_wall(M, P, rnd, L, broken) {   // five logs stacked between stakes, 1.4 m
    const g = gapOf(rnd, L, broken), log = (z, a, b) => { const r = .13 + rnd() * .02; M.lathe('x', [a, (rnd() - .5) * .04, z], [[0, 0], [0, r], [b - a, r * .92], [b - a, 0]], 7, rnd() < .5 ? P.main : P.mainD); };
    for (let k = 0; k < 5; k++) {
      const z = .14 + k * .26;
      if (!broken || k < 3) log(z, -L / 2, L / 2);
      else for (const [a, b] of [[-L / 2, g.a], [g.b, L / 2]]) if (b - a > .4) log(z, a, b);
    }
    if (broken) for (let k = 0; k < 2; k++) log(.13, g.a + rnd() * .3, g.b - rnd() * .3);   // fallen to the foot of the wall: as long as the gap, on the ground
    for (let x = -L / 2 + 1; x < L / 2; x += 2) for (const s of [-1, 1]) cylZ(M, x, s * .2, -.05, 1.5 + rnd() * .15, .08, P.bark, 6);
  },
  palm_fence(M, P, rnd, L, broken) {   // dried palm fronds lashed upright to two rails, 1.6–1.9 m
    const g = gapOf(rnd, L, broken), n = Math.max(1, Math.round(L / 1.8));
    for (let i = 0; i < n; i++) { const x = -L / 2 + (i * L) / n; if (!g.in(x)) cylZ(M, x, 0, -.05, 1.75, .06, P.bark, 6); }
    for (const z of [.45, 1.25]) for (const [a, b] of broken ? [[-L / 2, g.a], [g.b, L / 2]] : [[-L / 2, L / 2]]) if (b - a > .2) beam(M, [a, .07, z], [b, .07, z], .025, P.bark);
    for (let x = -L / 2 + .05; x < L / 2; x += .09 + rnd() * .05) {
      const m = rnd() < .3 ? P.mainD : rnd() < .5 ? P.mainL : P.main;
      if (g.in(x)) { if (rnd() < .2) obox(M, x, .3 + rnd() * .5, 0, rnd() * 3, .7, .03, .02, 0, m); continue; }   // a frond down on the ground
      obox(M, x, .1, 0, (rnd() - .5) * .3, .03, .01, 1.5 + rnd() * .35, .02, m);
    }
  },
  wood_fence(M, P, rnd, L, broken) {   // split rails on posts every 2 m, 1.25 m; broken: rails down, a post knocked over
    const g = gapOf(rnd, L, broken), n = Math.max(1, Math.round(L / 2));
    for (let i = 0; i < n; i++) { const x = -L / 2 + (i * L) / n; if (!g.in(x)) obox(M, x, 0, -.05, rnd() * .3, .055, .055, 1.25 + rnd() * .1, .01, P.mainD); }
    for (const z of [.35, .7, 1.05]) for (const [a, b] of broken ? [[-L / 2, g.a], [g.b, L / 2]] : [[-L / 2, L / 2]]) if (b - a > .3) beam(M, [a, .07, z + (rnd() - .5) * .04], [b, .07, z + (rnd() - .5) * .04], .03, P.main);
    if (broken) { beam(M, [g.a, .35, .04], [g.b, .6, .04], .03, P.main); obox(M, g.c, .7, 0, .4, .6, .055, .11, 0, P.mainD); }
  },
  hedge(M, P, rnd, L, broken) {   // a dense hedge 1.7–2 m high, 1.1 m thick: stems and leaf clumps shaded as one mass
    const g = gapOf(rnd, L, broken), H = 1.7 + rnd() * .3, W = .55, pal = tint(P, LEAF);
    const toCrown = q => unit([0, q[1] / W, ((q[2] - H * .55) / (H * .55)) * .8 + .25]);
    for (let k = 0, n = Math.max(1, Math.round(L / 1.2)); k < n; k++) {   // stems evenly along the piece, snapped low in a gap
      const x = -L / 2 + ((k + .5) * L) / n;
      limb(M, [x, 0, -.05], [x + (rnd() - .5) * .3, (rnd() - .5) * .2, H * (g.in(x) ? .25 : .6)], .06, .03, P.bark, 5);
    }
    for (let i = 0, n = Math.round(L * 14); i < n; i++) {
      const x = -L / 2 + rnd() * L, low = g.in(x);
      if (low && rnd() < .7) continue;
      const s = .3 + rnd() * .18, z = low ? s * .6 : Math.max(s * .6, rnd() * (H - s * .4)), q = [x, (rnd() - .5) * W * 1.5, z], nz = toCrown(q)[2];
      clump(M, q, ball(s, .9), P.foliage, sunlit(pal, .35 + .3 * nz + (.3 * z) / H + (rnd() - .5) * .25), rnd, toCrown, .55);
    }
  },
  tamarisk_hedge(M, P, rnd, L, broken) {   // a windbreak of tamarisks 2.2–2.9 m high: feathery grey-green plumes
    const g = gapOf(rnd, L, broken), pal = tint(P, [[66, 76, 56], [100, 110, 84], [140, 146, 116]]);
    for (let k = 0, n = Math.max(1, Math.round(L / 1.25)); k < n; k++) {   // one tamarisk per 1.25 m, at least one
      const x = -L / 2 + ((k + .5 + (rnd() - .5) * .3) * L) / n;
      if (g.in(x) && n > 1) continue;
      const H = 2.2 + rnd() * .7, c = [x, 0, H * .58], r = [.75, .65, H * .45], toCrown = ellipsoidNormal(c, r);
      for (let k = 0; k < 3; k++) limb(M, [x, 0, -.05], [x + (rnd() - .5) * .6, (rnd() - .5) * .5, H * .7], .05, .02, P.bark, 4);
      for (let i = 0; i < 16; i++) {
        const q = around(rnd, c, r);
        q[2] = Math.max(q[2], .55);
        clump(M, q, ball(.2 + rnd() * .12, 1.7), P.foliage, sunlit(pal, .4 + .35 * toCrown(q)[2] + (.25 * (q[2] - c[2])) / r[2] + (rnd() - .5) * .25), rnd, toCrown, .5);
      }
    }
  },
  concertina(M, P, rnd, L, broken) {   // a coil 0.85 m across on angle-iron pickets; broken: cut, the ends sagging, loose loops on the ground
    const g = gapOf(rnd, L, broken), R = .42, zc = .46, n = Math.max(2, Math.round(L / .2));
    for (let x = -L / 2 + .4; x < L / 2; x += 2.4) if (!g.in(x)) beam(M, [x, 0, -.05], [x + (rnd() - .5) * .08, (rnd() - .5) * .08, 1.05], .025, P.steelD);
    let prev = null;
    for (let i = 0; i <= n * 10; i++) {
      const t = i / (n * 10), x = -L / 2 + L * t, a = 2 * Math.PI * n * t, d = Math.abs(x - g.c) - (g.b - g.a) / 2;
      if (g.in(x)) { prev = null; continue; }
      const k = broken ? Math.min(1, d / .8) : 1, p = [x, Math.cos(a) * R * (.5 + .5 * k), Math.max(.03, zc * (.35 + .65 * k) + Math.sin(a) * R * (.5 + .5 * k) * .95)];
      if (prev) beam(M, prev, p, .014, P.main);
      prev = p;
    }
    for (let i = 0; broken && i < 30; i++) { const a = (i / 30) * 2 * Math.PI * 3, x = g.c + (i / 30 - .5) * (g.b - g.a) * .8, p = [x, .3 + Math.cos(a) * .3, .03 + (Math.sin(a) + 1) * .04]; if (prev) beam(M, prev, p, .014, P.main); prev = p; }
  },
};

/** A line piece's mesh: length L m, broken or intact, variant v (its seed), snow (the look's) on its upward faces. */
export function lineMesh(id, colour, { length = 0, broken = false, v = 0, snow = 0 } = {}) {
  if (!LINES[id]) return null;
  let seed = 23 + v * 7919 + id.length * 131;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const M = new Mesh(), P = palette(M, colour);
  LINES[id](M, P, rnd, length, broken, v);
  if (snow > 0) snowOn(M, snow);
  return M;
}

// frame cache cap (oldest dropped first); bake scales as props (props.js bakeScale)
const FRAMES = 1500;

/**
 * Line sprites: a piece (id, colour, length to 0.1 m, broken, v, snow) baked at its exact angle to 1° — a run turned 180°
 * is the same run —, the view's pitch and the zoom's bake scale, once, then scaled to the zoom. → { draw(ctx, id, colour, x, y, { angle, length,
 * broken, v, snow, scale, pitch, bake = true }) → false when there is no builder } (angle: degrees on screen, the run's
 * direction plus the view's yaw; (x, y): the piece's middle on the ground; bake false: the nearest angle already baked
 * within 30° at any bake scale, or nothing; bakes: how sprites get baked, budget.js — a refused bake draws as bake false;
 * jobs.line(job): a sprite from a bake job, what the bake worker runs).
 */
export function createLineSprites(makeCanvas, { grow = 1, bakes = createBakeBudget({ ms: Infinity }) } = {}) {   // grow: the human scale (infantry.json figure_scale)
  const meshes = new Map(), frames = new Map();
  const run = ({ id, colour, len, broken, v, snow, a, pitch, scale }) => {
    const mk = `${id}|${colour}|${len}|${broken ? 1 : 0}|${v}|${snow}`;
    if (!meshes.has(mk)) meshes.set(mk, lineMesh(id, colour, { length: len, broken, v, snow }));
    return Object.assign(bakeSprite(meshes.get(mk), { yaw: (a * Math.PI) / 180, pitch, scale, makeCanvas }), { scale });
  };
  return {
    jobs: { line: run },
    draw(ctx, id, colour, x, y, { angle, length = 0, broken = false, v = 0, snow = 0, scale, pitch, bake = true }) {
      if (!LINES[id]) return false;
      scale *= grow;   // built 1/grow as long and drawn grow times: the run keeps its length, its stones, bags and posts grow with the men
      const len = Math.round((length / grow) * 10) / 10, mk = `${id}|${colour}|${len}|${broken ? 1 : 0}|${v}|${snow}`, a = ((Math.round(angle) % 180) + 180) % 180;
      const want = bakeScale(scale), fk = (b, s) => `${mk}|${s}|${pitch}|${b}`;
      let f = frames.get(fk(want, a));
      if (!f && bake) {
        const job = { kind: 'line', key: fk(want, a), id, colour, len, broken, v, snow, a, pitch, scale: want };
        f = bakes.bake(() => run(job), job);
        if (f) { if (frames.size >= FRAMES) frames.delete(frames.keys().next().value); frames.set(job.key, f); }
      }
      for (const b of f ? [] : [want, ...BAKES]) for (let d = 0; !f && d <= 30; d++) f = frames.get(fk(b, (a + d) % 180)) ?? frames.get(fk(b, (a + 180 - d) % 180));
      if (!f) return true;
      const k = scale / f.scale;
      ctx.drawImage(f.canvas, x - f.ox * k, y - f.oy * k, f.canvas.width * k, f.canvas.height * k);
      return true;
    },
  };
}
