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

test('most-squads gear (docs/infantry-art-plan.md §8): every belt carries a canteen and a bayonet; officers a holster, map case and binoculars; observers and scouts binoculars', () => {
  const parts = g => wardrobe.gear[g].map(p => p.part);
  for (const o of Object.values(wardrobe.outfits)) for (const belt of o.kit ?? []) {
    assert.ok(parts(belt).some(p => p.startsWith('canteen')), `${belt}: canteen`);
    assert.ok(parts(belt).some(p => p.startsWith('bayonet')), `${belt}: bayonet`);
  }
  for (const [entity, want] of [['captain_us', ['holster', 'map_case', 'binoculars']], ['coastal_officer_ger', ['holster', 'map_case', 'binoculars']],
    ['officer_tommy_africa_uk', ['holster', 'map_case', 'binoculars']], ['artillery_observer_us', ['binoculars']], ['scout_us', ['binoculars']]]) {
    const kit = soldierFor(table, 'american', entity).kit.flatMap(parts);
    for (const p of want) assert.ok(kit.includes(p), `${entity}: ${p}`);
  }
});

test('class gear (docs/infantry-art-plan.md §8): engineers carry tools on the back and no pack; stormtroopers stick grenades; assault engineers and Rangers the assault vest; US airborne the musette bag and leg knife, pathfinders the panel roll; German MG crews belts', () => {
  const parts = g => wardrobe.gear[g].map(p => p.part);
  for (const e of ['engineer_us', 'pioneer_ger', 'sapper_uk', 'panzerpioneer_ak']) {
    const kit = soldierFor(table, 'american', e).kit;
    assert.ok(kit.flatMap(parts).includes('pick_mattock'), `${e}: tools`);
    assert.ok(!kit.includes('pack'), `${e}: no pack`);
  }
  for (const [sq, g] of [['stormtrooper_ger', 'stick_grenades'], ['assault_engineer_us', 'assault_vest'], ['ranger_us', 'assault_vest']])
    assert.ok(table.squads[sq].gear.includes(g) && wardrobe.gear[g], `${sq}: ${g}`);
  for (const [sq, g] of [['paratrooper_us', 'jump_knife'], ['pathfinder_us', 'jump_knife'], ['pathfinder_us', 'panel_roll']])
    assert.ok(table.squads[sq].gear.includes(g) && wardrobe.gear[g], `${sq}: ${g}`);
  assert.deepEqual(soldierFor(table, 'american', 'paratrooper_us').kit, ['musette'], 'paratroopers: the musette bag, no pack');
  for (const e of ['crew_hmg_ger', 'crew_hmg_ak']) assert.ok(soldierFor(table, 'german', e).kit.includes('mg_belts'), `${e}: MG belts`);
  assert.ok(!soldierFor(table, 'american', 'crew_hmg_us').kit.includes('mg_belts'), 'US crews: no draped belts');
});

// Mark colours are WWII camouflage dyes (docs/squad-colour-plan.md §1; user 2026-12-05: no neon, no rainbow; 2026-12-06: no
// desaturated pinks, sky blues or purples, no low-saturation colours, take them from WWII camouflage patterns; then: khaki,
// brown or grey from military colour codes instead of green on helmets). CIE Lab (D65).
const lab = hex => {
  const [r, g, b] = [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; });
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), fy = f(0.2126 * r + 0.7152 * g + 0.0722 * b), fz = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};
const lch = hex => { const [L, a, b] = lab(hex); return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 }; };
const dE = (p, q) => Math.hypot(...lab(p).map((x, e) => x - lab(q)[e]));
const dyes = Object.values(read('art/patterns.json').patterns).filter(p => p.period).flatMap(p => p.colours);
/** Why a mark shade is no WWII camouflage dye, or null. code: the military colour code it is named by (colour_codes), if any:
 * a coded khaki, brown or grey (C* ≤ 20, warm hue when tinted) is allowed though its chroma is low (user 2026-12-06). */
const notDye = (hex, code) => {
  const { L, C, h } = lch(hex);
  if (code) {
    const c = table.colour_codes[code];
    if (!c || c.hex !== hex) return `${hex} is not the colour of code ${code}`;
    if (C <= 20 && (C <= 6 || (h >= 40 && h <= 100))) return null;   // otherwise a coded colour still has to be a dye
  }
  if (C <= 6) return L >= 85 || L <= 22 ? null : `grey L* ${L.toFixed(0)}: low saturation (only chalk white, black or a coded grey)`;
  if (C < 30) return `C* ${C.toFixed(0)} < 30: low saturation, washed out`;
  if (C > 50) return `C* ${C.toFixed(0)} > 50: neon`;
  if (h < 30 || h > 100) return `hue ${h.toFixed(0)}°: pink, purple, blue or green, no helmet-mark dye`;
  if (h < 60 && L > 52) return `light red (L* ${L.toFixed(0)}, h ${h.toFixed(0)}°) reads pink / salmon`;
  const near = Math.min(...dyes.map(d => dE(hex, d)));
  return near > 25 ? `ΔE ${near.toFixed(0)} from every WWII pattern colour` : null;
};

test('mark colours: the reverted bright set, the washed-out set and the greens fail the camouflage-dye rule, the palette passes', () => {
  assert.ok(dyes.length >= 12, 'WWII pattern colours to compare against');
  for (const hex of ['#E0782E', '#4DB84A', '#2FC0D8', '#8E5BD8', '#D94FA0', '#3B74D8', '#22B39A']) assert.ok(notDye(hex), `bright ${hex}`);
  for (const hex of ['#D58C80', '#C08C97', '#4E2436', '#94A3B4', '#33435A', '#C29A78', '#A7B28A', '#36412D']) assert.ok(notDye(hex), `washed-out ${hex}`);
  for (const hex of ['#72923F', '#3E5A22', '#6A8A3A']) assert.ok(notDye(hex), `green ${hex}`);
  assert.ok(notDye('#909A92', 'BS 381C 694'), 'a code must be in colour_codes');
  for (const p of Object.values(table.mark_palette)) for (const s of ['light', 'deep']) assert.equal(notDye(p[s], p.codes?.[s]), null, p[s]);
});

test('marks: each names a produced infantry squad and a tone of the palette, worn on the whole helmet or its band; at most 7 tones; the line squads stay plain', () => {
  const units = read('generated/units.json'), infantry = new Set(Object.values(units.factions).flatMap(f => Object.keys(f.sbps?.infantry ?? {})));
  assert.ok(Object.keys(table.mark_palette).length <= 7, 'a palette, not a rainbow');
  for (const [id, m] of Object.entries(table.marks)) { assert.ok(infantry.has(id), id); assert.ok(table.mark_palette[m.tone], `${id}: tone ${m.tone}`); assert.ok(m.from, id); }
  for (const id of ['riflemen_us', 'grenadier_ger', 'panzergrenadier_ak', 'tommy_uk', 'tommy_africa_uk']) assert.equal(table.marks[id], undefined, id);
});

test('mark_palette: every two tones stand 15 ΔE apart; each mark stands ≥ 30 ΔE from the helmet or cap its men wear; whole helmets are never skin-coloured', () => {
  const P = Object.entries(table.mark_palette);
  for (const shade of ['light', 'deep']) for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++)
    assert.ok(dE(P[i][1][shade], P[j][1][shade]) >= 15, `${shade} ${P[i][0]} / ${P[j][0]}`);
  const units = read('generated/units.json');
  let worn = 0;
  for (const [f, fac] of Object.entries(units.factions)) for (const [id, sq] of Object.entries(fac.sbps?.infantry ?? {})) {
    const m = table.marks[id];
    if (!m) continue;
    for (const { entity } of sq.members ?? []) {
      const s = soldierFor(table, f, entity);
      if (!s) continue;
      const q = table.squads?.[id], o = wardrobe.outfits[q?.outfit ?? s.outfit], cap = q?.cap ?? s.cap;
      const under = cap ? q?.cap_colour ?? o.paint?.cap ?? o.headgear?.colour : o.headgear?.colour;   // a squad's own beret or knit cap
      if (!under) continue;
      worn++;
      assert.ok(dE(toneOn(table.mark_palette[m.tone], under), under) >= 30, `${id}: ${m.tone} on ${under}`);
    }
  }
  assert.ok(worn > 40, `${worn} marked soldiers checked`);
  // a whole helmet in a skin-like tone reads as a bare head at map size: those tones go on bands only
  const skins = read('art/body.json').variation.skin.map(c => `#${c.map(x => x.toString(16).padStart(2, '0')).join('')}`);
  for (const [id, m] of Object.entries(table.marks)) if (m.on === 'helmet') for (const shade of ['light', 'deep']) for (const sk of skins)
    assert.ok(dE(table.mark_palette[m.tone][shade], sk) >= 20, `${id}: ${m.tone} ${shade} against skin ${sk}`);
});
