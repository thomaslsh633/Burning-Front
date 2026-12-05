# Squad-type colour plan (draft, 2026-12-05)

Status: **draft for user review.** It replaces the first set of squad-type marks, which the user reverted on 2026-12-05
because the bright colours read as neon / rainbow. Nothing below is in the game yet: `marks` in
`data/art/infantry.json` is empty until this plan is approved.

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

## 3. Palette: 7 families, a light and a deep tone each

| Family | Light tone (dark kit) | Deep tone (light kit) | Reference |
| --- | --- | --- | --- |
| command | chalk #E2DDCB (L* 88, C* 10) | black-brown #2B2824 (16, 3) | white officer / NCO helmet stripes; rank bars in the icons |
| engineer | brick #C4766C (58, 35) | oxblood #6E2A24 (27, 36) | engineer scarlet (US branch colour); sapper red-brown in the icons |
| airborne | dusty maroon #BA8590 (61, 22) | maroon #4E2436 (21, 22) | the airborne maroon beret; paratrooper red patch |
| air (Luftwaffe) | slate #94A3B4 (66, 11) | navy slate #33435A (28, 16) | Luftwaffe blue-grey |
| assault | rust #BE8A5E (62, 35) | dark tan #5E4426 (31, 24) | the Ranger diamond orange, toned down; rust accents in the icons |
| recon | sage #A7B28A (71, 22) | dark olive #36412D (26, 14) | sniper hoods and scrim |
| anti-tank | brass #C9AD6C (72, 37) | dark ochre #6A5A22 (39, 34) | tank-hunter yellow toned down to brass; Vickers brass |

- Every two families are at least 15 ΔE apart in each tone.
- Each figure takes the tone further in L* from its outfit's headgear colour. On M1, M40, FJ and Brodie green that is
  the light tone; on DAK sand, Brodie sand, Italian desert and pagri it is the deep tone.

## 4. Who wears which family (40 squads, down from 58)

Squads whose outfit or headgear already sets them apart get **no** mark:
- Jäger (mountain cap, dark green);
- Bersaglieri (plume);
- Kriegsmarine (navy);
- Gurkhas (hat);
- Indians (pagri);
- Australians (slouch hat);
- Canadians (own BD and jerkin);
- partisans and saboteurs (civilian dress);
- French, Brazilian and Polish contingents (open question 2).

Coastal reserves are a line squad, so they get no mark either.

| Faction | command | engineer | airborne | air | assault | recon | anti-tank |
| --- | --- | --- | --- | --- | --- | --- | --- |
| US | captain ×2, Brazilian lieutenant | engineer, assault engineer | paratrooper, pathfinder | — | Ranger, SSF commandos ×2 | scout, sniper, SSB sniper, artillery observers | bazooka team ×2 |
| Wehrmacht | coastal officer | pioneer, Sturmpioneer, Guastatori | — | Fallschirmjäger, Fallschirmpioneers | stormtrooper, panzergrenadier | sniper | tank hunter |
| Afrikakorps | — | Guastatori, panzerpioneer | Folgore | — | assault panzergrenadier | — | panzerjäger |
| British | officer | sapper ×2 | — | — | Guards ×2, commando ×2, SSB | SAS, sniper ×2 | — |

Two squads of one family in one faction (for example engineer and assault engineer) share the colour. The family says
the role; the banner and the card say the exact squad.

## 5. Where it goes

- **Option A (recommended first; no new code):** the whole helmet or cap, plus the armbands, in the family tone. This is
  the mechanism already in place: `dressedMesh` `mark`.
  - Risk: a whole helmet in brass or chalk hides the faction's helmet colour. The helmet silhouette (M1, M40, Brodie)
    still tells the faction.
- **Option B (if A hurts faction read):** a band around the helmet plus the armbands, keeping the faction helmet colour.
  This needs a band zone in `headgear.js`.

## 6. Implementation steps (after approval)

1. **Data:**
   - `mark_palette` in `data/art/infantry.json`: `{ family: { light, deep } }`.
   - `marks[sbps]` becomes `{ family, from }`.
   - The schema is updated in `data/schema/infantry.schema.json`.
2. **Code:** `markOf` (squad.js) picks the family's tone with the larger L* difference from the outfit's headgear (or
   cap) colour. The test checks the ≥ 20 L* rule on every marked squad.
3. **Tests:** the military-tone test already guards every colour. Add a family-distance test (ΔE ≥ 15).
4. **Sheet:** every marked squad at both map zooms on grass, sand and snow, also in greyscale (art-direction gate 1).
   This needs user review.
5. **Docs:** character-design §7.4, CHANGELOG, dev-log, handover.

## 7. Open questions for the user

1. Option A (whole helmet) or B (helmet band)?
2. National contingents (French, Brazilian, Polish): no mark, or a national tone within the palette (for example
   French slate, Polish maroon)?
3. Should Wehrmacht panzergrenadiers keep a mark (assault), or count as a line squad like the DAK ones?
