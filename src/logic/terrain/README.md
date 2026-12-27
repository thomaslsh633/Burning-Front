# src/logic/terrain/

**Layer 2 — Game Logic** — The map: what each hex and hex edge is made of, and how that changes in a match
(`docs/map-design.md`).

## Owns
- map geometry: hex centres, polyline lines → hex edges (a line takes the edge between two hexes when it crosses the
  segment joining their centres)
- the map compiler `compileMap(def, rules)` (pure; used by `tools/build-data.js` and tests), and the sector shapes a map leaves out
- map lookups for every other system: `hexAt`, `edgeAt`, `elevation`, `structureAt`
- the match's change overlay `GameState.map.changes`: feature HP, destroyed line segments, collapsed buildings, craters, wrecks,
  placed fortifications (lines, objects, mines); bridges (a structure with a `deck` over water: crossed while it stands, river again when it falls,
  everyone on it lost)
- feature durability: who may damage what (explosives, fire, AT weapons, crush), destruction and what it leaves

## Public API (exported from `index.js`)
- `hexCentre`, `segmentsCross`, `lineEdges` — geometry
- `compileMap(def, rules) → { map, errors }`; `autoSectors` (the sectors a map leaves out: one per HQ and resource point, nearest seed, mirrored on balanced maps)
- `mapOf`, `hexAt`, `edgeAt`, `elevation`, `structureAt`, `hexCover` (a hex's cover class, no direction), `asCover`
- `canDamage`, `damageHex` (a bare hex hit by a cratering shell takes a crater, `rules.terrain.craters`, 2026-12-27), `damageEdge`, `damageStructure`, `crushEdge`, `placeWreck`, `clearWreck` (one turn of work; gone after the wreck's `clear_turns`), `rebuildStructure` (HQ rebuilding work)
- `isCollapsed`, `hqDestroyed`
- `placeFortification` (sandbags / wire as placed edge lines `segments['placed:<edgeKey>']`, tank traps as hex objects with a team, mines in `changes.mines`), `mineAt`, `mineKeys` (a side's own mines), `removeMine` — done 2026-12-11

## May import
- `logic/*` only (other systems through their `index.js`)

## Must not
- know units' rules (movement costs, sight lines and cover per shot stay in movement and vision; deaths of a collapsed
  building's garrison are lifecycle's: terrain reports who was inside)
