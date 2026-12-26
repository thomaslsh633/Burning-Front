// data/art/terrain.json (docs/terrain-asset-plan.md): every rules terrain id has a look in every theatre, the class fits
// the rules group, 2D ground and features keep art-direction §2.1's T1 band, and no map uses an id its theatre lacks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = f => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../..', f), 'utf8'));
const art = read('data/art/terrain.json'), rules = read('data/rules/terrain.json'), vocab = read('data/rules/vocab.json');
const GROUP_CLASSES = { ground: ['ground', 'feature'], objects: ['prop', 'decal', 'feature', 'ground'], lines: ['line'], structures: ['structure'] };

// sRGB hex → [L*, chroma] (CIELAB, D65)
function lch(hex) {
  const lin = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
  const xyz = [[0.4124, 0.3576, 0.1805, 0.95047], [0.2126, 0.7152, 0.0722, 1], [0.0193, 0.1192, 0.9505, 1.08883]]
    .map(([r, g, b, w]) => (lin[0] * r + lin[1] * g + lin[2] * b) / w);
  const [fx, fy, fz] = xyz.map(t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * fy - 16, Math.hypot(500 * (fx - fy), 200 * (fy - fz))];
}

test('every theatre covers every rules terrain id with a class that fits its group', () => {
  assert.deepEqual(Object.keys(art.theatres).sort(), [...vocab.lists.theatre].sort());
  for (const [theatre, { looks }] of Object.entries(art.theatres)) {
    const ids = Object.entries(GROUP_CLASSES).flatMap(([group]) => Object.keys(rules[group]));
    assert.deepEqual(Object.keys(looks).sort(), ids.sort(), theatre);
    for (const [group, classes] of Object.entries(GROUP_CLASSES))
      for (const id of Object.keys(rules[group])) {
        const look = looks[id];
        assert.ok(look.class === 'none' || classes.includes(look.class), `${theatre}.${id}: ${look.class} in ${group}`);
        if (look.class === 'feature') assert.ok(look.width, `${theatre}.${id}: a feature needs a width`);
        if (['prop', 'line', 'structure'].includes(look.class)) assert.ok(look.models || look.by_faction, `${theatre}.${id}: no model`);
        if (look.class === 'prop') assert.ok(look.rows || look.per_hex && look.per_hex[0] <= look.per_hex[1], `${theatre}.${id}: per_hex or rows`);
        if (look.class !== 'none') assert.ok(look.colour && look.source, `${theatre}.${id}: colour and source`);
      }
  }
});

test('every theatre has a capture-point mast look for VPs and for resource points', () => {
  for (const [theatre, { points }] of Object.entries(art.theatres))
    for (const kind of ['vp', 'resource']) {
      const look = points?.[kind];
      assert.ok(look?.class === 'point' && look.models?.length && look.colour && look.source, `${theatre}.points.${kind}`);
    }
});

test('every theatre says what hits and vehicles throw up, by grounds the rules have', () => {
  for (const [theatre, { effects }] of Object.entries(art.theatres)) {
    assert.ok(effects?.ground && effects.earth && effects.dust, theatre);
    for (const id of Object.keys(effects.by_ground ?? {})) assert.ok(rules.ground[id], `${theatre}.effects.by_ground.${id}`);
  }
});

test('decal patches take colours of looks their theatre has', () => {
  for (const [theatre, { decals, looks }] of Object.entries(art.theatres))
    for (const id of decals?.patch_looks ?? []) assert.ok(looks[id]?.colour && looks[id].class !== 'none', `${theatre} patch look ${id}`);
});

test('2D ground and features stay in their theatre\'s T1 band (L* 30-65 unless set, chroma <= 25)', () => {
  for (const [theatre, { looks, t1_lightness: [lo, hi] = [30, 65] }] of Object.entries(art.theatres))
    for (const [id, look] of Object.entries(looks)) {
      if (!['ground', 'feature'].includes(look.class)) continue;
      const [L, C] = lch(look.colour);
      assert.ok(L >= lo && L <= hi && C <= 25, `${theatre}.${id} ${look.colour}: L* ${L.toFixed(1)}, chroma ${C.toFixed(1)}`);
    }
});

test('no map uses a terrain id its theatre has no look for', () => {
  const dir = 'data/generated/maps';
  for (const f of fs.readdirSync(path.join(import.meta.dirname, '../..', dir)).filter(f => f.endsWith('.json') && f !== 'index.json')) {
    const map = read(`${dir}/${f}`), theatre = map.theatre ?? art.default_theatre, looks = art.theatres[theatre].looks;
    const used = new Set([
      ...Object.values(map.hexes).flatMap(h => [h.ground, h.object]),
      ...Object.values(map.lines).map(l => l.kind),
      ...Object.values(map.structures).map(s => s.kind),
    ].filter(Boolean));
    for (const id of used) assert.notEqual(looks[id]?.class ?? 'none', 'none', `${map.id} (${theatre}) uses ${id}`);
  }
});

test('the colour check measures CIELAB correctly', () => {
  const [L, C] = lch('#808080');
  assert.ok(Math.abs(L - 53.59) < 0.05 && C < 0.01);
});
