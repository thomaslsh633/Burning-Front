// logic/vision public API: sight (sight.js), cover per shot (cover.js), visibility axis (visibility.js), counter-battery marks (sound.js).
export { sightLine, eyeHeight, sightRange, hasLineOfSight, visibleHexes, detectionRange, canSee, unitSees } from './sight.js';
export { coverAgainst, receivesCover, coverEntry } from './cover.js';
export { VISIBILITY, revealOnFire, revealOnMove, visibilityTurnEnd } from './visibility.js';
export { firedIndirect, soundRange, isSoundRanged, soundHexes } from './sound.js';
