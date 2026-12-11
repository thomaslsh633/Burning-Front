# src/logic/build/

**Layer 2 — Game Logic** — Construction.

## Owns
- who may build what, where, at what price (the map change itself is `logic/terrain`'s)
- rebuilding a destroyed HQ on its footprint (one HQ per side at a time) — done; also neutral structures (bridges) by either side's engineers (2026-12-11)
- building the unit-structures on a squad's build menu (fighting positions, bunkers, emplacements): where, price, site HP,
  `timers.build` (work turns left) — done; multi-hex footprints — later
- field fortifications: sandbags, wire, tank traps and mines from the CoH3 build menus (`data/balance/fortify.json`) — done 2026-12-11

## Public API (exported from `index.js`)
- `rebuildOf`, `validateRebuild`, `rebuildCost` (route `Rebuild`: pay, `terrain.rebuildStructure`, the action) — done; also builds a skirmish's tier sites (CoH3 price and turns, `tierReady`: the tier below standing) — D6, 2026-12-03
- `buildable`, `validateBuild`, `startSite`, `work` (1 turn × the fastest builder's veterancy build speed), `isBuilt`, `siteMembers` (route `Build`), `hasBuilder` (the site's turn
  start in `commands/phases`: one turn of work while a builder is within 2 hexes) — done

- `fortifyKinds`, `fortifyEdges`, `validateFortify` (route `Fortify`: pay, `terrain.placeFortification`, the action; a mine goes off in the move step, `commands/steps`) — done 2026-12-11

## May import
- `logic/*` only (other systems through their `index.js`)
