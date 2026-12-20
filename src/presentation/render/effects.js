// Terrain effects (T7, docs/terrain-asset-plan.md, art-direction §5.5): what a shot throws up where it lands and what a
// vehicle raises as it drives, by the ground there (presentation/terrain effectAt: dust, snow, mud or water), and the
// scorch an explosion or a flame leaves. Stateless: every particle is worked out from the effect's age (ms, from the event
// player) and a seed, so a frame redraws the same; ballistic paths, no simulation. Plain filled circles and ellipses (no
// gradients). Budget: at most 60 particles per burst and `budget.left` (200) on screen.

const G = 9.8, WHITE = { water: '#E6EEF2', snow: '#F4F6F8' };
// the weapons whose round lands as a shell (a burst of earth without fire) when it is not explosive
const CANNON = new Set(['tank_gun', 'anti_tank_gun', 'anti_air_gun', 'infantry_anti_tank_weapon']);

/** 0–1 from two integers (the same every call). */
const h01 = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** How a weapon's rounds land: { kind: blast | shell | spurt | flame, size (m), scorch (m, 0 = none) } | null (smoke). */
export function impactOf(weapon) {
  if (!weapon) return { kind: 'spurt', size: 0.3, scorch: 0 };
  if (weapon.category === 'smoke') return null;
  if (weapon.damage_type === 'flame' || weapon.class === 'flame') return { kind: 'flame', size: 1, scorch: 1.1 };
  if (weapon.damage_type === 'explosive') {
    const size = Math.min(6, Math.max(1.5, weapon.aoe?.distance_m?.far ?? 2.5));
    return { kind: 'blast', size, scorch: Math.min(2.2, Math.max(0.6, size * 0.4)) };
  }
  if (CANNON.has(weapon.category)) return { kind: 'shell', size: 1.6, scorch: 0 };
  return { kind: 'spurt', size: 0.3, scorch: 0 };
}

/** Where an impact's rounds land, in metres from the hex centre, and when (ms after it lands): hits near the middle. */
export function landings(impact, look) {
  const n = look.kind === 'spurt' ? Math.min(impact.shots, 10) : look.kind === 'flame' ? 1 : Math.min(impact.shots, look.kind === 'blast' ? 3 : 2);
  const gap = look.kind === 'spurt' ? 28 : 150;
  return Array.from({ length: n }, (_, i) => {
    const hit = i < impact.hits, r = hit ? 1.2 * h01(impact.seed, i * 7 + 1) : 1.5 + 2 * h01(impact.seed, i * 7 + 1), a = 2 * Math.PI * h01(impact.seed, i * 7 + 2);
    return { dx: r * Math.cos(a), dy: r * Math.sin(a), t0: i * gap, i };
  });
}

/**
 * env: { at(hex) → { x, y } (the hex centre on screen), px (px per metre on the ground), up (px per metre of height),
 * squash, effectAt(hex) → { kind, earth, dust }, weaponOf(id) → weapon data, budget: { left } }.
 */
function dot(ctx, env, x, y, r, colour, alpha) {
  if (env.budget.left <= 0 || alpha <= 0.01 || r <= 0) return;
  env.budget.left--;
  ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
}
const shade = (hex, t, to) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map(b => Math.round(((n >> b) & 255) * (1 - t) + to * t)).join(',')})`; };
const TONES = new Map();   // colour → [shadow, lit]: a cloud reads by its volume even on ground of its own colour
const tones = c => { if (!TONES.has(c)) TONES.set(c, [shade(c, 0.35, 0), shade(c, 0.3, 255)]); return TONES.get(c); };
function puff(ctx, env, x, y, r, colour, alpha) {   // a soft cloud: a shaded underside, then lit discs stacked toward the top
  if (env.budget.left <= 0 || alpha <= 0.01) return;
  env.budget.left--;
  const [dark, lit] = tones(colour);
  ctx.fillStyle = dark; ctx.globalAlpha = alpha * 0.35; ctx.beginPath(); ctx.arc(x, y + r * 0.22, r * 0.9, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = lit;
  for (const f of [1, 0.72, 0.45]) { ctx.globalAlpha = alpha * 0.4; ctx.beginPath(); ctx.arc(x, y - r * (1 - f) * 0.35, r * f, 0, 2 * Math.PI); ctx.fill(); }
}

/** One round landing: ground point (x, y) on screen, t ms since it landed, s seed. */
function burst(ctx, env, look, fx, x, y, t, s) {
  const { px, up } = env, water = fx.kind === 'water', white = WHITE[fx.kind];
  const debris = k => (water ? WHITE.water : fx.kind === 'snow' ? (k % 2 ? white : fx.earth) : k % 3 === 0 && fx.kind !== 'mud' ? fx.dust : k % 3 === 1 ? '#3A3026' : fx.earth);
  const cloud = water ? WHITE.water : fx.kind === 'snow' ? white : fx.dust;
  if (look.kind === 'spurt') {   // a little kick of sand, snow, mud or spray; rings on water
    const life = 420;
    if (t > life) return;
    if (water) { const k = t / life; ctx.globalAlpha = 0.6 * (1 - k); ctx.strokeStyle = WHITE.water; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, (0.2 + 0.6 * k) * px, (0.2 + 0.6 * k) * px * env.squash, 0, 0, 2 * Math.PI); ctx.stroke(); }
    for (let j = 0; j < 4; j++) {
      const ts = t / 1000, vz = 3 + 2.5 * h01(s, j), vx = (h01(s, j + 9) - 0.5) * 1.8, vy = (h01(s, j + 19) - 0.5) * 1.8, z = Math.max(0, vz * ts - (G / 2) * ts * ts);
      const r = (0.14 + 0.1 * h01(s, j + 29)) * (1 + 1.5 * t / life) * px;
      dot(ctx, env, x + vx * ts * px, y + vy * ts * px * env.squash - z * up, r, water || fx.kind === 'snow' ? white : j % 2 ? fx.dust : fx.earth, 0.9 * (1 - t / life));
    }
    return;
  }
  const big = look.kind === 'blast', sc = big ? look.size / 2.5 : 1, cs = Math.min(sc, 1.6) * (water ? 0.6 : 1), life = 1000, k = t / life, ts = t / 1000;
  if (t > life) return;
  if (water) { ctx.globalAlpha = 0.55 * (1 - k); ctx.strokeStyle = WHITE.water; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, (0.5 + 2.5 * k) * sc * px, (0.5 + 2.5 * k) * sc * px * env.squash, 0, 0, 2 * Math.PI); ctx.stroke(); }
  // the cloud rolls out low and rises; an explosion's dark smoke climbs out of it
  const nc = big ? 8 : 5;
  for (let j = 0; j < nc; j++) {
    const a = 2 * Math.PI * (j / nc + 0.3 * h01(s, j + 79)), d = (0.4 + 1.6 * Math.sqrt(k)) * cs * (0.6 + 0.6 * h01(s, j + 83));
    puff(ctx, env, x + d * Math.cos(a) * px, y + d * Math.sin(a) * px * env.squash - (0.5 + 1.2 * k) * cs * up, (0.7 + 1.5 * Math.sqrt(k)) * cs * px, cloud, (water ? 0.4 : 0.7) * (1 - k) * Math.min(1, t / 80));
  }
  if (big && !water) for (let j = 0; j < 2; j++) puff(ctx, env, x + (j - 0.5) * 0.8 * cs * px, y - (1.2 + 3.5 * Math.sqrt(k)) * cs * up, (0.5 + 1.1 * k) * cs * px, '#4A443E', 0.55 * (1 - k) * Math.min(1, t / 150));
  // ejecta: a fountain of earth (a near-vertical column of spray on water) thrown up and falling back
  const n = big ? 24 : 14;
  for (let j = 0; j < n; j++) {
    const spread = (water ? 0.14 : 0.5) * h01(s, j + 3), a = 2 * Math.PI * h01(s, j + 41), v = (water ? 10 : 7) + 6 * h01(s, j + 53) * (water ? 1 - 0.5 * (j % 2) : 1);
    const vz = v * Math.cos(spread) * Math.sqrt(sc), vh = v * Math.sin(spread) * Math.sqrt(sc), z = vz * ts - (G / 2) * ts * ts;
    if (z < 0) continue;   // fallen back
    const r = (water ? 0.26 : 0.16) * (1 + 1.2 * h01(s, j + 67)) * Math.sqrt(sc) * px;
    dot(ctx, env, x + vh * Math.cos(a) * ts * px, y + vh * Math.sin(a) * ts * px * env.squash - z * up, r, debris(j), 0.95);
  }
  if (t < (big ? 90 : 70)) {   // the flash: an orange glow round a white-hot core
    dot(ctx, env, x, y - 0.5 * up, (big ? 1.1 : 0.7) * cs * px, '#FFB04A', 0.55);
    dot(ctx, env, x, y - 0.5 * up, (big ? 0.5 : 0.35) * cs * px, '#FFF4D6', 0.95);
  }
}

/** The bursts of the shots that have landed and are still young (drawn over the units). */
export function drawImpacts(ctx, impacts, env) {
  ctx.save();
  for (const im of impacts) {
    const look = impactOf(env.weaponOf(im.weapon));
    if (!look || look.kind === 'flame' || im.ms >= 1300) continue;
    const c = env.at(im.hex), fx = env.effectAt(im.hex);
    for (const l of landings(im, look)) if (im.ms >= l.t0) burst(ctx, env, look, fx, c.x + l.dx * env.px, c.y + l.dy * env.px * env.squash, im.ms - l.t0, im.seed * 31 + l.i);
  }
  ctx.restore();
}

/** Scorch left on the ground by explosions and flames (not on water), fading in as the burst begins (drawn under the units). */
export function drawScorches(ctx, impacts, env) {
  ctx.save();
  for (const im of impacts) {
    const look = impactOf(env.weaponOf(im.weapon));
    if (!look?.scorch || env.effectAt(im.hex).kind === 'water') continue;
    const c = env.at(im.hex);
    for (const l of landings(im, look)) {
      if (im.ms < l.t0) continue;
      const k = Math.min(1, (im.ms - l.t0) / 200), x = c.x + l.dx * env.px, y = c.y + l.dy * env.px * env.squash, rot = Math.PI * h01(im.seed, l.i + 97);
      for (const [f, a] of [[1, 0.14], [0.72, 0.16], [0.42, 0.2]]) {
        const r = look.scorch * f * (0.85 + 0.3 * h01(im.seed, l.i + 101)) * env.px;
        ctx.globalAlpha = a * k; ctx.fillStyle = '#1E1A16';
        ctx.beginPath(); ctx.ellipse(x, y, r, r * env.squash * (0.8 + 0.3 * h01(im.seed, l.i + 103)), rot, 0, 2 * Math.PI); ctx.fill();
      }
    }
  }
  ctx.restore();
}

/**
 * Dust (or snow spray) behind a driving vehicle: puffs born along each step as it is driven, rising and fading.
 * trailOf(trail) → { a: { x, y }, b: { x, y }, fx: { kind, dust } } for a vehicle step, else null.
 */
export function drawTrails(ctx, trails, env, trailOf) {
  const life = 800, n = 6;
  ctx.save();
  for (const t of trails) {
    const tr = trailOf(t);
    if (!tr || !['dust', 'snow'].includes(tr.fx.kind)) continue;
    // snow trails use the theatre's slush tone too: white spray would vanish on white ground
    const colour = tr.fx.dust, s = (t.unit.length * 131 + t.to.c * 17 + t.to.r) | 0;
    for (let i = 0; i < n; i++) {
      const born = (i / n) * t.dur, age = t.ms - born;
      if (age < 0 || age > life) continue;
      const k = age / life, u = i / n, j = (h01(s, i) - 0.5) * 1.2, jy = (h01(s, i + 11) - 0.5) * 1.2;
      puff(ctx, env, tr.a.x + (tr.b.x - tr.a.x) * u + j * env.px, tr.a.y + (tr.b.y - tr.a.y) * u + jy * env.px * env.squash - (0.3 + 0.9 * k) * env.up, (0.7 + 1.3 * k) * env.px, colour, 0.6 * (1 - k) * Math.min(1, age / 60));
    }
  }
  ctx.restore();
}
