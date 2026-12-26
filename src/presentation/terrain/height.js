// Continuous ground height (S4, ported from v214 `0630_17z_v137-continuous-ground-height.js`): each hex's elevation level
// laid on a half-radius lattice and box-blurred twice (≈ a gaussian), so a one-level step becomes a slope about a hex wide;
// a hex that rises (a dune, S8) adds a soft dome after the blur, which would flatten one hex's bump to a fifth. Look only:
// the rules keep the integer elevation.
import { hexOfPoint } from './ground.js';

const ROOT3 = Math.sqrt(3), STEP = 0.5, BLUR = 3;   // v137: step HEX_RADIUS / 2, blur 3 nodes
// a hex's mound (S8, a dune): a soft ridge across the wind, gentle to windward and steeper in its lee (half-lengths in hex
// radii along the crest, to windward, to lee); every crest runs north-east, its lee to the south-east (Libya's north-west
// wind), which at the default view faces the camera: a steeper lee read as a hard dark band under the S4 hillshade
const MOUND = { along: 2, wind: 1.4, lee: 1, dir: [Math.SQRT1_2, -Math.SQRT1_2] };
const REACH = Math.hypot(MOUND.along, (MOUND.wind + MOUND.lee) / 2);

/** A mound's height (0–1) at (du, dv) hex radii from its hex's centre: (1 − x²)² along the crest times (1 − y²)² across it. */
export function moundAt(du, dv) {
  const [cx, cy] = MOUND.dir, a = du * cx + dv * cy, b = dv * cx - du * cy - (MOUND.wind - MOUND.lee) / 2;   // the crest sits toward the lee so the mound stays centred
  const x = a / MOUND.along, y = b / (b < 0 ? MOUND.wind : MOUND.lee);
  return x * x < 1 && y * y < 1 ? ((1 - x * x) * (1 - y * y)) ** 2 : 0;
}

/**
 * The surface of a map. cols, rows: its size; levelAt(c, r) → the hex's elevation level (hexes off the map take the
 * nearest one's); riseAt(c, r) → how high the hex's own mound (moundAt) rises, in levels (0: none). → { at(u, v) → height in levels at world point (u, v) in hex radii (bilinear), flat (no relief), max
 * (the highest point) }
 */
export function heightField({ cols, rows, levelAt, riseAt = () => 0 }) {
  const u0 = -1.5 * ROOT3, v0 = -2, nx = Math.ceil(((cols + 3) * ROOT3) / STEP) + 2, ny = Math.ceil((rows * 1.5 + 4) / STEP) + 2;
  const g = new Float32Array(nx * ny), tmp = new Float32Array(nx * ny), clamp = (x, n) => Math.max(0, Math.min(n - 1, x));
  let max = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const h = hexOfPoint(u0 + i * STEP, v0 + j * STEP), z = levelAt(clamp(h.c, cols), clamp(h.r, rows));
    g[j * nx + i] = z;
    if (z > max) max = z;
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let s = 0, n = 0;
      for (let k = Math.max(0, i - BLUR); k <= Math.min(nx - 1, i + BLUR); k++) { s += g[j * nx + k]; n++; }
      tmp[j * nx + i] = s / n;
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let s = 0, n = 0;
      for (let k = Math.max(0, j - BLUR); k <= Math.min(ny - 1, j + BLUR); k++) { s += tmp[k * nx + i]; n++; }
      g[j * nx + i] = s / n;
    }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const rise = riseAt(c, r), cu = ROOT3 * (c + (r & 1) / 2), cv = 1.5 * r;
    if (rise) for (let j = Math.max(0, Math.floor((cv - REACH - v0) / STEP)); j <= Math.min(ny - 1, Math.ceil((cv + REACH - v0) / STEP)); j++) {
      for (let i = Math.max(0, Math.floor((cu - REACH - u0) / STEP)); i <= Math.min(nx - 1, Math.ceil((cu + REACH - u0) / STEP)); i++) g[j * nx + i] += rise * moundAt(u0 + i * STEP - cu, v0 + j * STEP - cv);
    }
  }
  for (const z of g) if (z > max) max = z;
  const at = (u, v) => {
    const x = Math.max(0, Math.min(nx - 1.001, (u - u0) / STEP)), y = Math.max(0, Math.min(ny - 1.001, (v - v0) / STEP));
    const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * nx + i;
    return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + nx] * (1 - a) + g[k + nx + 1] * a) * b;
  };
  return { at, flat: max === 0, max };   // shortcut: levels below 0 (none in the maps) count as flat, lower water later
}
