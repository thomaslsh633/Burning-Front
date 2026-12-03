// Meshes and the bake projection (D7-1, docs/art-direction.md §4.2, §5.1). Pure: numbers in, polygons out; the canvas work
// is in sprites.js. Model space in metres: x forward, y to the right (the map's y runs down the screen), z up, origin on
// the ground under the hull's centre.
// A face is { pts: [[x, y, z], …] (a convex polygon), c: [r, g, b] }.

const DEG = Math.PI / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mean = pts => pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length, m[2] + p[2] / pts.length], [0, 0, 0]);

/** Newell normal, unit length. */
function normal(pts) {
  const n = [0, 0, 0];
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); });
  const l = Math.hypot(...n) || 1;
  return n.map(v => v / l);
}

/** Faces of a convex solid, each turned to face away from the solid's centre (so culling and light know outside). */
const outward = (faces, centre) => faces.map(f => (dot(normal(f.pts), sub(mean(f.pts), centre)) < 0 ? { ...f, pts: [...f.pts].reverse() } : f));

/** A side profile [[x, z], …] (convex) extruded across y0 … y1: hulls, tracks, turrets, shields. */
export function prism(profile, y0, y1, c) {
  const a = profile.map(([x, z]) => [x, y0, z]), b = profile.map(([x, z]) => [x, y1, z]);
  const sides = profile.map((_, i) => { const j = (i + 1) % profile.length; return { pts: [a[i], a[j], b[j], b[i]], c }; });
  return outward([{ pts: a, c }, { pts: b, c }, ...sides], mean([...a, ...b]));
}

/** A cylinder along x from x0, length len, radius r, centred at (y, z): barrels, wheels (n sides). */
export function barrel(x0, y, z, len, r, c, n = 8) {
  const ring = x => Array.from({ length: n }, (_, i) => [x, y + r * Math.cos((2 * Math.PI * i) / n), z + r * Math.sin((2 * Math.PI * i) / n)]);
  const a = ring(x0), b = ring(x0 + len);
  return outward([{ pts: a, c }, { pts: b, c }, ...a.map((_, i) => { const j = (i + 1) % n; return { pts: [a[i], a[j], b[j], b[i]], c }; })], [x0 + len / 2, y, z]);
}

/**
 * The tank template: tracks, hull with a glacis, turret, gun, from a model's blueprint sizes (data/art/models.json).
 * → { hull: faces, turret: faces around its pivot (0, 0, its ring height), pivot: [x, y, z] on the hull }
 */
export function tank(m, paint) {
  const L = m.length, W = m.width, H = m.height, t = m.turret, track = [0.45 * paint[0], 0.45 * paint[1], 0.42 * paint[2]];
  const tw = W * 0.2, th = H * 0.32, hh = H - t.height, gl = m.glacis ?? 0.9;
  const tr = y0 => prism([[-L / 2, th * 0.55], [-L / 2 + 0.35, 0], [L / 2 - 0.35, 0], [L / 2, th * 0.55], [L / 2 - 0.15, th], [-L / 2 + 0.15, th]], y0, y0 + tw, track);
  const body = prism([[-L / 2 + 0.1, th * 0.45], [L / 2 - 0.25, th * 0.45], [L / 2, hh * 0.62], [L / 2 - gl, hh], [-L / 2 + 0.1, hh]], -W * 0.47, W * 0.47, paint);
  const tl = t.length, tL = -tl / 2, tR = tl / 2;
  const turret = [
    ...prism([[tL, 0], [tR, 0], [tR - (t.slope ?? 0.25), t.height], [tL + 0.1, t.height]], -t.width / 2, t.width / 2, paint),
    ...barrel(tR - 0.1, 0, t.height * 0.45, m.gun.length, m.gun.radius, track),
  ];
  return { hull: [...tr(-W / 2), ...tr(W / 2 - tw), ...body], turret, pivot: [t.x ?? 0, 0, hh] };
}

const TEMPLATES = { tank };

/** A model record (data/art/models.json) built in a paint: { hull, turret?, pivot? }. */
export const build = (m, paint) => TEMPLATES[m.class](m, paint);

/** Key light (art direction §5.1, Bake Rig A): from screen upper-left, 50° up, fixed in screen space. */
const KEY = (() => { const e = 50 * DEG, h = Math.cos(e) / Math.SQRT2; return [-h, -h, Math.sin(e)]; })();

/**
 * Faces seen at screen direction `angle` (deg: the model's forward on the ground, the map's yaw included) by the map camera
 * (`pitch` deg above the ground), at `scale` px per metre: back faces dropped, far first, lit by the key light plus sky
 * fill. → [{ pts: [[x, y], …] px around the model's origin, fill: 'rgb(…)' }]
 */
export function project(faces, angle, pitch, scale) {
  const ca = Math.cos(angle * DEG), sa = Math.sin(angle * DEG), sp = Math.sin(pitch * DEG), cp = Math.cos(pitch * DEG), view = [0, cp, sp];
  const turn = ([x, y, z]) => [x * ca - y * sa, x * sa + y * ca, z];   // the map's turn (renderer.project): X right, Y toward the viewer, z up
  return faces.map(f => {
    const pts = f.pts.map(turn), n = normal(pts);
    if (dot(n, view) <= 0) return null;
    const k = Math.min(1.15, 0.42 + 0.58 * Math.max(0, dot(n, KEY)) + 0.12 * Math.max(0, n[2]));
    return { depth: mean(pts)[1] * cp + mean(pts)[2] * sp, pts: pts.map(([X, Y, z]) => [X * scale, (Y * sp - z * cp) * scale]),
      fill: `rgb(${f.c.map(v => Math.min(255, Math.round(v * k))).join(',')})` };
  }).filter(Boolean).sort((a, b) => a.depth - b.depth);
}
