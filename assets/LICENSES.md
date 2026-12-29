# Licences and credits

This file records every asset the game ships, with its source, author and licence (docs/art-direction.md §8,
docs/dev-plan.ko.md §6). The in-game **Credits** screen (main menu) lists the works by others. It reads
`data/art/credits.json` and `data/art/patterns.json`, so add a new work there and here together
(`tests/presentation/ui/credits.test.js` checks that both name it).

## Made for this game

| What | Where | Notes |
| --- | --- | --- |
| Vehicles, guns, structures, props, small arms, kit, headgear | `src/presentation/models` | Built in code from published dimensions and photos. No meshes or textures are imported, and the reference images are not shipped. |
| Ground, decals, roads, trenches | `src/presentation/terrain` | Painted in code. |
| Sound | `src/presentation/audio` | Made by Web Audio while the game runs. There are no sound files. |
| Icons | `icons/icon.svg`, `icon-192.png`, `icon-512.png` | Made for this game (D3-5, 2026-11-30). |
| Helmet net print (`net`) | `data/art/patterns.json` | Generated. CC0. |
| Fonts | none shipped | The CSS asks for Noto Sans KR and Barlow Condensed (SIL OFL 1.1) when the device has them, else the system font. If they are bundled later, ship their OFL text with them and list them here. |

Game mechanics follow Burning Bridges. No Burning Bridges images, maps or levels are used.

## Works by others

### Soldier figure: `data/art/figure/male.json` (CC0 1.0)

| Part | Work | Author | Source | Changes |
| --- | --- | --- | --- | --- |
| Body, hair | Universal Base Characters (Standard, free): Superhero_Male_FullBody, Hair_Buzzed | Quaternius | https://quaternius.com | Converted to geometry, bone weights and vertex colours sampled from its texture. No texture is shipped. |
| Boots | Modular Character Outfits - Fantasy (Standard, free): Male_Peasant_Feet | Quaternius | https://quaternius.com | Fitted to the body. Vertex colours only. |
| Uniform | Rigged Lowpoly WW2 Soldier | 3dmodelscc0 | https://opengameart.org/content/rigged-lowpoly-ww2-soldier | The static mesh is fitted over the body and split into colour zones. Vertex colours only. |

CC0 asks for no credit; the Credits screen names them anyway. The import record and commands are in
`data/art/figure/LICENSE`.

### Camouflage prints: `data/art/patterns.json`

| Print | Author | Source | Licence | Changes |
| --- | --- | --- | --- | --- |
| Buntfarbenmuster 31 (Heer Splittertarnmuster) | Mediatus (scan of an original Zeltbahn) | https://commons.wikimedia.org/wiki/File:Buntfarbenmuster_31_(Splittertarn)_(cropped).jpg | CC BY-SA 3.0 (or GFDL 1.2+) | Scaled to 128 px wide and reduced to its four printed colours. |
| Denison smock brushstroke (British airborne and commandos) | Airborne Museum Hartenstein (Collectie Gelderland) | https://www.europeana.eu/item/2021648/resource_document_collectiegelderland_YLMZQCNH2NF7G3XSLOHLYV5QCS5KM2C7ZNDIZWL53NU4XCEHP34A | CC BY-SA 4.0 | A crop of the smock front, scaled to 144 px and reduced to 3 colours. |

Both are credited in the game, with their licence and a note that they were changed. Share-alike: the two tiles in
`patterns.json` (their `rows` and `colours`) are offered under the same licence as their source.

### Unit data: `data/source/coh3` (no licence stated)

Company of Heroes 3 game data by Relic Entertainment, extracted by the cohstats project
(https://github.com/cohstats/coh3-data, pinned to commit 75191d886c976bbf841c858c19f200ee8b185212 in
`data/source/coh3/SOURCE.json`). Burning Front takes unit, weapon and upgrade numbers and unit names from it
(`tools/import-coh3` → `data/base`, `data/generated`). No CoH3 models, textures, sounds or art are used. Burning Front
is a fan project, not made with or approved by Relic Entertainment or SEGA.

## Open before a public release

| Item | Why | Who decides |
| --- | --- | --- |
| Replace 3 camouflage prints: Splinter pattern with rain strokes (Luftwaffe style; identified by eye); Telo mimetico (Italian M1929); Tan marsh pattern (Sumpf type) with red-brown blotches | They came from a reference sheet with no source or licence, so the Credits screen leaves them out. | The developer supplies licensed swatches (roadmap, release step 6). |
| Unit data from CoH3 | No licence is stated, and the game data belongs to Relic Entertainment. | The developer: keep it, ask for permission, or replace it with our own numbers. |
| The game's own licence | The game's own code and art have no licence file yet. | The developer. |
| The name "Burning Front" | The name has not been checked yet. | The developer (roadmap, release step 6). |
