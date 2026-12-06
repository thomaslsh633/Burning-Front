import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { soldierFor, dressedMesh, toneOn } from '../../../src/presentation/models/index.js';

const read = f => JSON.parse(fs.readFileSync(new URL(`../../../data/${f}`, import.meta.url)));
const table = read('art/infantry.json'), wardrobe = read('art/outfits.json'), look = read('art/body.json'), fig = read(`art/figure/${look.figure}.json`);

test('soldierFor: guns are skipped, outfit rules and classes take the first match, a cap only where the class gives one, an unknown faction fails', () => {
  const t = { outfits: { a: 'o1' }, skip: '^tw_', outfit_rules: [{ match: '_x$', outfit: 'o2' }],
    classes: [{ match: 'radio', kit: ['radio'] }, { match: 'officer', kit: [], cap: 'cap' }, { match: '', kit: ['pack'] }] };
  assert.equal(soldierFor(t, 'a', 'tw_gun'), null);
  assert.deepEqual(soldierFor(t, 'a', 'rifle'), { outfit: 'o1', kit: ['pack'] });
  assert.deepEqual(soldierFor(t, 'a', 'officer_radio_x'), { outfit: 'o2', kit: ['radio'] });
  assert.deepEqual(soldierFor(t, 'a', 'officer'), { outfit: 'o1', kit: [], cap: 'cap' });
  assert.throws(() => soldierFor(t, 'b', 'rifle'), /no outfit/);
  assert.throws(() => soldierFor({ ...t, classes: [] }, 'a', 'rifle'), /no class/);
});

test('every produced soldier entity is dressed: its outfit, kit and cap exist and its mesh builds', () => {
  const units = read('generated/units.json'), seen = new Set();
  for (const [f, fac] of Object.entries(units.factions))
    for (const kind of ['infantry', 'team_weapons'])
      for (const sq of Object.values(fac.sbps?.[kind] ?? {}))
        for (const { entity } of sq.members ?? []) {
          const s = soldierFor(table, f, entity), key = `${f}:${entity}`;
          if (!s || seen.has(key)) continue;
          seen.add(key);
          assert.ok(wardrobe.outfits[s.outfit], `${key}: outfit ${s.outfit}`);
          for (const g of s.kit) assert.ok(wardrobe.gear[g], `${key}: gear ${g}`);
          if (s.cap) assert.ok(wardrobe.headgear[s.cap], `${key}: cap ${s.cap}`);
          assert.ok(dressedMesh(fig, look, wardrobe, s.outfit, s).P.length > 0, key);
        }
  assert.ok(seen.size > 40, `${seen.size} soldiers`);
});

// Mark colours are military tones (docs/squad-colour-plan.md; user 2026-12-05: no neon, no rainbow). CIE L*C*h from sRGB (D65).
const lch = hex => {
  const [r, g, b] = [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; });
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), fy = f(0.2126 * r + 0.7152 * g + 0.0722 * b), fz = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  const A = 500 * (fx - fy), B = 200 * (fy - fz);
  return { L: 116 * fy - 16, C: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
};
/** Why a colour is not a military tone, or null: chroma ≤ 38; above C* 12 only red-brown, ochre, olive (h ≤ 135 or ≥ 345) or a slate blue up to C* 16. */
const notMilitary = hex => {
  const { C, h } = lch(hex);
  if (C > 38) return `C* ${C.toFixed(0)} > 38 (neon)`;
  if (C > 12 && !(h <= 135 || h >= 345 || (h >= 250 && h <= 280 && C <= 16))) return `hue ${h.toFixed(0)}° outside the military families`;
  return null;
};

test('mark colours: the reverted bright set fails the military-tone rule, the plan palette passes', () => {
  for (const hex of ['#E0782E', '#4DB84A', '#2FC0D8', '#8E5BD8', '#D94FA0', '#3B74D8', '#22B39A']) assert.ok(notMilitary(hex), hex);
  for (const hex of ['#E2DDCB', '#2B2824', '#C4766C', '#6E2A24', '#BA8590', '#4E2436', '#94A3B4', '#33435A', '#BE8A5E', '#5E4426', '#A7B28A', '#36412D', '#C9AD6C', '#6A5A22'])
    assert.equal(notMilitary(hex), null, hex);
});

test('marks: each names a produced infantry squad and a tone of the palette, worn on the whole helmet or its band; the palette is military tones (at most 7 × 2); the line squads stay plain', () => {
  const units = read('generated/units.json'), infantry = new Set(Object.values(units.factions).flatMap(f => Object.keys(f.sbps?.infantry ?? {})));
  const tones = Object.values(table.mark_palette).flatMap(p => [p.light, p.deep]);
  for (const hex of tones) assert.equal(notMilitary(hex), null, hex);
  assert.ok(new Set(tones).size <= 14, 'a palette, not a rainbow');
  for (const [id, m] of Object.entries(table.marks)) { assert.ok(infantry.has(id), id); assert.ok(table.mark_palette[m.tone], `${id}: tone ${m.tone}`); assert.ok(m.from, id); }
  for (const id of ['riflemen_us', 'grenadier_ger', 'panzergrenadier_ak', 'tommy_uk', 'tommy_africa_uk']) assert.equal(table.marks[id], undefined, id);
});

test('mark_palette: every two tones stand 15 ΔE apart; each mark contrasts ≥ 20 L* with the helmet it is worn on; whole helmets are never skin-coloured', () => {
  const lab = hex => { const { L, C, h } = lch(hex), r = (h * Math.PI) / 180; return [L, C * Math.cos(r), C * Math.sin(r)]; };
  const P = Object.entries(table.mark_palette);
  for (const shade of ['light', 'deep']) for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++)
    assert.ok(Math.hypot(...lab(P[i][1][shade]).map((x, e) => x - lab(P[j][1][shade])[e])) >= 15, `${shade} ${P[i][0]} / ${P[j][0]}`);
  for (const o of Object.values(wardrobe.outfits)) for (const under of [o.headgear?.colour, o.paint?.cap].filter(Boolean))
    for (const [tone, p] of P) assert.ok(Math.abs(lch(toneOn(p, under)).L - lch(under).L) >= 20, `${tone} on ${under}`);
  // a whole helmet in a skin-like tone reads as a bare head at map size: those tones go on bands only
  const skins = read('art/body.json').variation.skin.map(c => `#${c.map(x => x.toString(16).padStart(2, '0')).join('')}`);
  for (const [id, m] of Object.entries(table.marks)) if (m.on === 'helmet') for (const shade of ['light', 'deep']) for (const sk of skins)
    assert.ok(Math.hypot(...lab(table.mark_palette[m.tone][shade]).map((x, e) => x - lab(sk)[e])) >= 20, `${id}: ${m.tone} ${shade} against skin ${sk}`);
});
