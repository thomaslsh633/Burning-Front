// presentation/models — the bake engine, unit meshes and baked sprites (D7).
export { Mesh, viewFor, lightFor, renderMesh, bakeSprite, BUST, bustFrame, bakeBust } from './bake.js';
export { teamWeapon, vehicle, build } from './mesh.js';
export { VEHICLES } from './vehicles.js';
export { BLUEPRINT_VEHICLES } from './blueprint-vehicles.js';
export { TEAM_WEAPONS, paletteOf } from './team-weapons.js';
export { EMPLACEMENTS, WORKS } from './emplacements.js';
export { createModels } from './sprites.js';
export { PROPS, propMesh, createPropSprites } from './props.js';
export { LINES, lineMesh, createLineSprites } from './lines.js';
export { STRUCTURES, structureMesh, createStructureSprites } from './structures.js';
export { formation, memberWeapons, poseOf, squadFigures, crewFigures, crewSlots, emplacementCrew, packedNow, riderFigures, gunScale, casualtyFigure, leaderFigure } from './squad.js';
export { poseBones, skinMesh, figureMesh, manFor, solveLimb, rotation, tintOf, partColour } from './skin.js';
export { dressedMesh, toneOn, headFit, wornFigure } from './garment.js';
export { headgearShell } from './headgear.js';
export { euler, roundBox, lathe, prism, strapOn, girthAt, fitAt } from './gear.js';
export { weaponFor, addWeapon } from './weapons.js';
export { soldierFor } from './infantry.js';
export { poseFor, variantsOf } from './poses.js';
