// logic/terrain public API: geometry, map compiler, lookups over the change overlay, feature durability.
export { hexCentre, mapPoint, segmentsCross, lineEdges } from './geometry.js';
export { compileMap, edgesAround } from './compile.js';
export { autoSectors } from './sectors.js';
export { mapOf, structureAt, hexAt, elevation, edgeAt, isCollapsed, isUnbuilt, hqDestroyed, asCover, hexCover } from './access.js';
export { isSmoked, placeSmoke } from './smoke.js';
export { canDamage, featureHp, damageEdge, crushEdge, damageStructure, damageHex, placeWreck, clearWreck, rebuildStructure, repairStructure } from './durability.js';
export { placeFortification, mineAt, mineKeys, removeMine } from './fortify.js';
