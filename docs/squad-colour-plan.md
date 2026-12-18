# Squad-type colour plan (draft, 2026-12-05)

Status: **in the game since 2026-12-06** (user answers in §7); palette replaced the same day by WWII camouflage dyes (§1, §3). It replaces the first set of squad-type marks, which the
user reverted on 2026-12-05 because the bright colours read as neon / rainbow. Data: `data/art/infantry.json`
`mark_palette` and `marks`; band segments in `data/art/outfits.json` headgear `band`.

## 1. Rules (user decisions 2026-12-05 and 2026-12-06)

- **No neon and no rainbow** (2026-12-05).
- **No desaturated pinks, sky blues or purples; no low-saturation colours; colours from WWII camouflage patterns**
  (2026-12-06). The tones are sampled near the dye colours of the WWII patterns in `data/art/patterns.json` (splinter,
  telo mimetico, marsh, Denison).
- **The camouflage-dye rule** (CIE L*C*h, D65); every light and deep shade must pass it:
  - chroma C* 30–50: below 30 is washed out, above 50 is neon;
  - hue 30°–100°: oxide red, orange tan, ochre and sand; pink, purple, blue and green are out (no green on helmets, user
    2026-12-06);
  - a red-to-orange hue (below 60°) only at L* ≤ 52: a light red reads pink or salmon;
  - within ΔE 25 of a colour of a WWII pattern (a pattern with a `period`);
  - exceptions: a neutral (C* ≤ 6) that is chalk white (L* ≥ 85) or black (L* ≤ 22), for officer stripes; and a khaki,
    brown or grey named by a military colour code (`colour_codes` in `data/art/infantry.json`: C* ≤ 20, a warm hue
    when tinted), whose shade must be that code's colour.
- **Count:** at most 7 tones, each a light and a deep shade.
- **Visibility:** each mark stands ≥ 30 ΔE from the helmet or cap its squad's men actually wear (the shade `toneOn` picks: the one further
  in ΔE). Saturated reds read by hue on olive kit, so contrast is measured in ΔE, not only in lightness.
- **Enforced** by the tests in `tests/presentation/models/infantry.test.js`. They also check that the reverted bright set
  and the washed-out set of 2026-12-06 fail the rule.
- Unchanged from §7.4: line squads, team-weapon crews and the side colour.
  - Line squads have no mark.
  - Team-weapon crews have no mark.
  - The side colour stays on the plates.

## 2. Comparison with the CoH3 Stats icons

Measured from all 92 coh3stats squad icons fetched for D7-2j. Only opaque portrait pixels count; the class symbol and
skin are left out. The numbers below are CIE Lab.

| | coh3stats icons | reverted marks | this plan |
| --- | --- | --- | --- |
| Chroma C*, median | 14 (pixels) | 57 | 22 (first set; the camouflage-dye palette: 47) |
| Chroma C*, high end | 95 % of pixels ≤ 37; 1.8 % above 48 | min 12, max 76; floor was 48 | max 37 |
| Accent per icon (top 5 % chroma) | mostly C* 25–45: brick and oxblood reds, rust, brass, khaki-gold, dusty slate | — | the same families |
| Hue bands (30° each) | reds, oranges, ochres, olives; a few dusty blues | 12 (cyan, lime, violet, magenta …) | 6 |
| Lightness L*, median | 28 (dark, low-key portraits) | 62 | light tones 58–88, deep tones 16–39 |

What the icons do: the portraits are low-key and almost unsaturated. Their few accents (commando red #A72322, Vickers
brass #C79848, tank-hunter yellow, partisan rust #CB6445, Polish crimson #AF5069) stay in warm military families and
read by **lightness against a dark figure**, not by hue.

The reverted set did the opposite:
- it pushed every colour to C* ≥ 48, a level that only 1.8 % of icon pixels reach;
- it spread the colours around the whole hue wheel.

This plan follows the icons: the icon accents' hue families, at or below their chroma, and lifted in value where they
sit on dark kit.

Sheet: `palette-compare.png` in the session scratchpad (not committed). It shows:
- the icon accents, the reverted set and this palette;
- the tone each family would get on every helmet colour of §7.1.

## 3. Palette: 6 tones, a light and a deep shade each (2026-12-06, second version)

The first military-tone set (chalk, brick, maroon, slate, rust, sage, brass; light shades C* 13–26) read as pink,
sky blue and purple on the sheets and was replaced the same day.

| Tone | Light shade (dark kit) | Deep shade (light kit) | Role and dye reference |
| --- | --- | --- | --- |
| chalk | #F8F6EE BS 4800 22-B-15 Pearl grey | #24221E | command: officer stripes; the neutral exception |
| brick | #963C2A (L* 38, C* 47) | #7A1E14 | engineers, Polish red: telo mimetico red-brown |
| tan | #C47C3E (59, 50) | #8E4A24 | assault: marsh-pattern orange tan, Denison red-brown |
| ochre | #B49A44 (64, 48) | #574408 | anti-tank, Guards brass, Brazilian gold: telo mimetico yellow |
| grey | #A0A9AA BS 381C 626 Camouflage grey | #59493E BS 381C 499 Service brown | recon, snipers, observers (replaced green, user 2026-12-06) |
| sand | #D4B97D BS 381C 361 Light stone (76, 34) | #50280A | airborne (SAS sand beret): Denison and marsh sand; chocolate on light kit |

- Every two tones are at least 15 ΔE apart in each shade.
- The code colours are the W3Schools screen approximations of the standard chips
  (https://www.w3schools.com/colors/colors_british.asp); real paint chips vary.

## 4. Who wears what (44 squads)

`on: band` paints the headgear's `band` segments (the middle of the dome on a helmet, the hat band on a cap) and keeps
the faction's helmet colour; `on: helmet` paints the whole helmet or cap. Both also colour the armbands.

| Faction | Whole helmet | Band |
| --- | --- | --- |
| US | — | grey: artillery observers, snipers ×2; chalk: captains, Brazilian lieutenant; brick: engineers, assault engineers; sand: paratroopers, pathfinders; tan: Rangers, SSF ×2; grey: scouts; ochre: bazooka teams ×2, Brazilians |
| Wehrmacht | — | grey: sniper; chalk: coastal officer; brick: pioneers, Sturmpioneers, Guastatori; tan: stormtroopers, panzergrenadiers; ochre: tank hunters; sand: Fallschirmjäger, Fallschirmpioneers |
| Afrikakorps | — | brick: Guastatori, panzerpioneers; tan: assault panzergrenadiers; ochre: panzerjäger; sand: Folgore |
| British | — | grey (service brown on khaki drill): snipers ×2; chalk: officers; brick: sappers ×2, Polish lancers; ochre: Guards ×2; tan: commandos ×2, SSB; sand: SAS |

No mark:
- line squads;
- crews;
- squads whose dress already sets them apart: Jäger, Bersaglieri, Kriegsmarine, Gurkhas, Indians, Australians,
  Canadians, partisans and saboteurs;
- the French infantry (their slate band was a sky blue; no camouflage dye stands for them).

## 5. Helmet or band: why

- **Whole helmet only in tones far from skin.** A whole helmet in brick, tan, ochre, sand or chalk reads as a bare
  head, and a whole grey helmet read as white (user 2026-12-06: no white-toned helmets, keep the faction colour). Every
  mark is a band now; `on: helmet` stays in the code but no squad uses it. The test requires a whole-helmet tone to be ≥ 20 ΔE from every skin
  tone in `body.json`.
- **Bands sit on the middle of the dome.** The map camera looks down at 35°, so a band low on the dome hardly shows.
  The bands are M1 segments 5–10, M40 and Brodie 5–9, cap 3–5. They read at the closest zoom and faintly at the
  default one.
- **Squads that share a tone and style in one faction** are told apart by gear (§6): engineers / assault engineers,
  paratroopers / pathfinders, Rangers / SSF, pioneers / Sturmpioneers / Guastatori, stormtroopers / panzergrenadiers,
  Fallschirmjäger / Fallschirmpioneers, sappers / Polish lancers, commandos / SSB.

## 6. Gear and camouflage (user 2026-12-06: differences may come from gear, not only colour)

In the game (D7-2k, `data/art/infantry.json` `squads`):
- **Goggles on the helmet** (`goggles_m1`, `goggles_m40`: rubber cups, metal bezels, domed glass, a nose bridge, strap
  tabs and a strap round the helmet): Sturmpioneers, US assault engineers, pathfinders, DAK assault panzergrenadiers
  and panzerpioneers.
- **Helmet netting:** paratroopers, snipers ×4.
- **Soft caps of their own** (`squads` `cap`, `cap_colour`; 2026-12-18): SSF ×2 wool watch caps, scouts knit caps,
  commandos cap comforters, the commando LMG team and SSB green berets, Polish lancers black berets (character-design §4).
- **Camouflage smocks printed from pattern images** (`data/art/patterns.json`):

  | Pattern | Source | Squads |
  | --- | --- | --- |
  | Heer splinter 31 | Commons scan of a Zeltbahn, CC BY-SA 3.0 | stormtroopers, the German sniper |
  | splinter with rain strokes | user sheet, panel 1 | Fallschirmjäger |
  | tan marsh pattern | user sheet, panel 5 | Fallschirmpioneers |
  | telo mimetico | user sheet, panel 4 | Guastatori ×2, Folgore |
  | Denison | Airborne Museum Hartenstein photo (Europeana), CC BY-SA 4.0 | commandos ×2 |

  The user sheet (2026-12-06) came without a source or licence, so its three patterns say so and must be replaced
  with licensed swatches before release. Wikimedia Commons refuses scripted downloads from the build machine
  (robot policy, HTTP 429).
- Not used from the sheet:
  - Flecktarn: postwar (1990);
  - Erbsenmuster: Waffen-SS only, which no faction has;
  - panel 3 (Heer marsh 43) and panel 6 (Leibermuster): no squad needs them yet.

- **Webbing per outfit** (`outfits.json` outfit `kit`, worn by every soldier in it):
  - US: M1923 cartridge belt, eight pockets (`belt_us`);
  - German and DAK: black leather three-cell K98 pouches each side of the buckle (`belt_wh`);
  - British: 1937 pattern basic pouches on the chest (`webbing_37`).

  Positions are measured by rays on the bind-pose uniform (a scratch script; values in the data).

- **Fallschirmjäger bandolier** (`bandolier_fj`: a band round the neck and six two-clip pockets down each side of the
  chest): Fallschirmjäger and Fallschirmpioneers.

## 7. User answers (2026-12-06)

1. Both whole-helmet paint and bands, chosen per squad (§4, §5).
2. The faction's palette first, with muted national tones in part: Brazilian gold and Guards brass (ochre), Polish red
   (brick). All are bands. The French slate band was dropped with the sky blues.
3. Wehrmacht panzergrenadiers take the assault tone (tan band since the second palette; rust before).
4. Second answer of 2026-12-06: no desaturated pinks, sky blues or purples; no low-saturation colours; use the colours
   of WWII camouflage patterns (§1). Goggles in more detail; camouflage printed from pattern images (§6).
5. Third answer of 2026-12-06: no light or dark green on helmets; khaki, brown or grey from military colour codes
   instead (the `grey` tone; codes in §3).
6. Fourth answer of 2026-12-06: no white-toned helmets; helmets keep the faction colour (snipers and observers wear
   the grey as a band).
