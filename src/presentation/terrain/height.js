// Continuous ground height (S4, ported from v214 `0630_17z_v137-continuous-ground-height.js`): each hex's elevation level
// laid on a half-radius lattice and box-blurred twice (≈ a gaussian), so a one-level step becomes a slope about a hex wide.
// Look only: the rules keep the integer elevation.
import { hexOfPoint } from './ground.js';

const ROOT3 = Math.sqrt(3), STEP = 0.5, BLUR = 3;   // v137: step HEX_RADIUS / 2, blur 3 nodes

/**
 * The surface of a map. cols, rows: its size; levelAt(c, r) → the hex's elevation level (hexes off the map take the
 * nearest one's). → { at(u, v) → height in levels at world point (u, v) in hex radii (bilinear), flat (no relief), max (the
 * highest level) }
 */
export function heightField({ cols, rows, levelAt }) {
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
  const at = (u, v) => {
    const x = Math.max(0, Math.min(nx - 1.001, (u - u0) / STEP)), y = Math.max(0, Math.min(ny - 1.001, (v - v0) / STEP));
    const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * nx + i;
    return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + nx] * (1 - a) + g[k + nx + 1] * a) * b;
  };
  return { at, flat: max === 0, max };   // shortcut: levels below 0 (none in the maps) count as flat, lower water later
}
