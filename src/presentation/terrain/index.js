// presentation/terrain public API: the ground painter (T1), linear features (T2), decals (T3), prop placement (T4), line
// pieces (T5), the continuous ground height (S4), trenches with depth (S7).
export { createGround, groundField, hexOfPoint, lookOf, hexRgb, rgbCss } from './ground.js';
export { heightField, moundAt } from './height.js';
export { valueNoise } from './noise.js';
export { decalsOf, decalPainter, drawTracks, trackLine, hash01 } from './decals.js';
export { featureNetworks, drawFeatures, midpoint, linksOf } from './features.js';
export { trenchLines, drawTrenches, trenchSpots, trenchLips, pitRing, drawPit } from './trenches.js';
export { propsOf } from './props.js';
export { linePieces } from './lines.js';
export { structurePieces } from './structures.js';
export { pointPieces } from './points.js';
export { decorPieces } from './decor.js';
