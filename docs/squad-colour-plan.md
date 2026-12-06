# Squad-type colour plan (draft, 2026-12-05)

Status: **in the game since 2026-12-06** (user answers in §7). It replaces the first set of squad-type marks, which the
user reverted on 2026-12-05 because the bright colours read as neon / rainbow. Data: `data/art/infantry.json`
`mark_palette` and `marks`; band segments in `data/art/outfits.json` headgear `band`.

## 1. Rules (user decision 2026-12-05)

- **No neon and no rainbow.** Marks use high-tone military colours: chalk, brass, khaki, sage, brick, maroon, slate.
- **Chroma:** every mark colour is CIE C* ≤ 38. Above C* 12, a colour must be in one of these hue families:
  - red-brown, ochre or olive (h ≤ 135° or ≥ 345°);
  - slate blue, only up to C* 16 (h 250–280°).
- **Count:** at most 14 colours in all (7 families × a light and a deep tone).
- **Enforced** by the test `marks: … in a military tone` in `tests/presentation/models/infantry.test.js`. The test
  also checks that the reverted set fails and this palette passes.
- **Visibility comes from value, not saturation.** On the outfit's headgear, a mark must stand ≥ 20 L* away from the
  colour it sits on. Light tones are L* ≥ 57 for the dark kits (US, Wehrmacht, British BD: helmets L* 35–43). Deep
  tones are for the light kits (DAK sand, khaki drill, pagri: L* 61–80).
- Unchanged from §7.4: line squads, team-weapon crews and the side colour.
  - Line squads have no mark.
  - Team-weapon crews have no mark.
  - The side colour stays on the plates.

## 2. Comparison with the CoH3 Stats icons

Measured from all 92 coh3stats squad icons fetched for D7-2j. Only opaque portrait pixels count; the class symbol and
skin are left out. The numbers below are CIE Lab.

| | coh3stats icons | reverted marks | this plan |
| --- | --- | --- | --- |
| Chroma C*, median | 14 (pixels) | 57 | 22 |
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

## 3. Palette: 7 tones, a light and a deep shade each

Tuned on 2026-12-06 so that every rule of §1 and §5 holds (the tests check them):

| Tone | Light shade (dark kit) | Deep shade (light kit) | Role and reference |
| --- | --- | --- | --- |
| chalk | #E2DDCB (L* 88) | #2B2824 (16) | command: white officer / NCO helmet stripes, rank bars in the icons |
| brick | #D58C80 (65) | #5A201C (21) | engineers: engineer scarlet, sapper red-brown in the icons |
| maroon | #C08C97 (64) | #4E2436 (21) | airborne: the maroon beret, paratrooper red patch |
| slate | #94A3B4 (66) | #33435A (28) | Luftwaffe blue-grey; French bleu horizon; SAS wings |
| rust | #C29A78 (66) | #4C361F (25) | assault: the Ranger diamond toned down, rust accents in the icons |
| sage | #A7B28A (71) | #36412D (26) | recon and snipers: hoods and scrim |
| brass | #C9AD6C (72) | #6A5A22 (39) | anti-tank: tank-hunter yellow toned to brass; Brazilian gold |

- Every two tones are at least 15 ΔE apart in each shade.
- Each mark takes the shade further in L* from what it covers (`toneOn`): the headgear for the helmet or band, the
  uniform under the armband. Against every headgear colour of the outfits the difference is ≥ 20 L*.

## 4. Who wears what (45 squads)

`on: band` paints the headgear's `band` segments (the middle of the dome on a helmet, the hat band on a cap) and keeps
the faction's helmet colour; `on: helmet` paints the whole helmet or cap. Both also colour the armbands.

| Faction | Whole helmet | Band |
| --- | --- | --- |
| US | slate: artillery observers; sage: snipers ×2 | chalk: captains, Brazilian lieutenant; brick: engineers, assault engineers; maroon: paratroopers, pathfinders; rust: Rangers, SSF ×2; sage: scouts; brass: bazooka teams ×2; national: slate French, brass Brazilian |
| Wehrmacht | slate: Fallschirmjäger; sage: sniper | chalk: coastal officer; brick: pioneers, Sturmpioneers, Guastatori; rust: stormtroopers, panzergrenadiers; brass: tank hunters; slate: Fallschirmpioneers |
| Afrikakorps | — | brick: Guastatori, panzerpioneers; rust: assault panzergrenadiers; brass: panzerjäger; maroon: Folgore |
| British | sage: snipers ×2 | chalk: officers; brick: sappers ×2; maroon: Guards ×2 (national: Guards red), Polish lancers (national: crimson); rust: commandos ×2, SSB; slate: SAS |

No mark:
- line squads;
- crews;
- squads whose dress already sets them apart: Jäger, Bersaglieri, Kriegsmarine, Gurkhas, Indians, Australians,
  Canadians, partisans and saboteurs.

## 5. Helmet or band: why

- **Whole helmet only in tones far from skin.** A whole helmet in brick, maroon, rust, brass or chalk read as a bare
  head on the first sheet; those tones are bands. The test requires a whole-helmet tone to be ≥ 20 ΔE from every skin
  tone in `body.json`.
- **Bands sit on the middle of the dome.** The map camera looks down at 35°, so a band low on the dome hardly shows.
  The bands are M1 segments 5–10, M40 and Brodie 5–9, cap 3–5. They read at the closest zoom and faintly at the
  default one.
- **Squads that share a tone and style in one faction** are told apart by gear (§6): engineers / assault engineers,
  paratroopers / pathfinders, Rangers / SSF, pioneers / Sturmpioneers / Guastatori, stormtroopers / panzergrenadiers,
  Guards / Polish lancers, commandos / SSB.

## 6. Gear and camouflage (user 2026-12-06: differences may come from gear, not only colour)

In the game (D7-2k, `data/art/infantry.json` `squads`):
- **Goggles on the helmet:** Sturmpioneers, US assault engineers, pathfinders, DAK assault panzergrenadiers and
  panzerpioneers.
- **Helmet netting:** paratroopers, SSF ×2, snipers ×4, SSB.
- **Heer splinter 31 smock** (`splinter_31` in `data/art/patterns.json`, from a Commons scan of a Zeltbahn): stormtroopers,
  the German sniper.

Still to do (the Commons downloads were rate-limited, HTTP 429):
- Luftwaffe splinter 41: Fallschirmjäger, Fallschirmpioneers;
- telo mimetico: Guastatori, Folgore;
- Denison brushstroke: commandos (a wartime source is still to be found);
- web gear / harness parts.

  Each pattern keeps its source, author and licence. The Wikimedia Commons swatches found so far are CC BY-SA 3.0 /
  4.0, so each derived pattern file carries that licence.

## 7. User answers (2026-12-06)

1. Both whole-helmet paint and bands, chosen per squad (§4, §5).
2. The faction's palette first, with muted national tones in part: French slate, Brazilian brass, Guards and Polish
   maroon. All are bands, except the Polish lancers', and all are in the same military palette.
3. Wehrmacht panzergrenadiers take the assault tone (rust band).
