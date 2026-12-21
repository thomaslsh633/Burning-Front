// Ground relief (S4, v214 v137): the flat painted ground already on the canvas lifted onto the continuous height surface.
// The view only moves a raised point straight up the screen, so each pixel column is redrawn front to back: a source pixel
// goes up by its height × lift, fills down to what is already drawn in front (slopes that face the camera stretch, a crest
// hides what lies behind it) and is shaded by its slope's normal (v137 hillshade, v154 clamp: no black slopes).

const S = 4;   // height and shade on a 4 px lattice, bilinear between (v137)
const L = [-0.62, 0.26, 0.74], LN = Math.hypot(...L), LAM0 = L[2] / LN;   // v137 V99L in screen axes: from the left, a little toward the viewer
const GAIN = 2.4, SH = [0.74, 1.16];   // v137 shade 3.2 at its 0.45-radius level, here a level is 0.6 radius; v154 clamp

/**
 * Lift the canvas pixels in box ({ x, y, w, h }, canvas px) onto the surface. heightAt(x, y) → height in levels of the
 * ground point painted at canvas point (x, y); lift: px a level raises a point; elevPx: a level in px of ground; squash:
 * sin(pitch); peak: the highest level (the box is read that far below its bottom edge, where its raised pixels come from).
 */
export function liftGround(ctx, box, heightAt, { lift, elevPx, squash, peak }) {
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const x0 = Math.max(0, Math.floor(box.x)), y0 = Math.max(0, Math.floor(box.y)), x1 = Math.min(cw, Math.ceil(box.x + box.w)), y1 = Math.min(ch, Math.ceil(box.y + box.h));
  const w = x1 - x0, hr = Math.min(ch, y1 + Math.ceil(peak * lift) + 1) - y0;
  if (w <= 0 || y1 <= y0) return;
  const gw = Math.floor((w - 1) / S) + 2, gh = Math.floor((hr - 1) / S) + 2, H = new Float32Array(gw * gh), F = new Float32Array(gw * gh);
  let raised = false;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if ((H[j * gw + i] = heightAt(x0 + i * S, y0 + j * S))) raised = true;
  if (!raised) return;   // level ground in the box: nothing moves (no canvas read)
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const hx = (H[j * gw + Math.min(gw - 1, i + 1)] - H[j * gw + Math.max(0, i - 1)]) / (2 * S), hy = (H[Math.min(gh - 1, j + 1) * gw + i] - H[Math.max(0, j - 1) * gw + i]) / (2 * S);
    const ex = elevPx * hx * GAIN, ey = elevPx * squash * hy * GAIN, lam = (-ex * L[0] - ey * L[1] + L[2]) / (Math.hypot(ex, ey, 1) * LN);
    F[j * gw + i] = Math.max(SH[0], Math.min(SH[1], 1 + (lam - LAM0) * 1.6));
  }
  const img = ctx.getImageData(x0, y0, w, hr), out = img.data, src = out.slice(), out32 = new Uint32Array(out.buffer), src32 = new Uint32Array(src.buffer);
  // the lattice rows interpolated across to every pixel column, so a pixel reads two values per field
  const HI = new Float32Array(gh * w), FI = new Float32Array(gh * w);
  for (let j = 0; j < gh; j++) for (let i = 0; i < w; i++) {
    const gi = (i / S) | 0, a = i / S - gi, q = j * gw + gi;
    HI[j * w + i] = H[q] * (1 - a) + H[q + 1] * a; FI[j * w + i] = F[q] * (1 - a) + F[q + 1] * a;
  }
  const tops = new Int32Array(w).fill(hr);   // per column: the highest row drawn so far; everything below it is final
  for (let j = hr - 1; j >= 0; j--) {   // front to back, a row at a time (row order: cache-friendly)
    const gj = (j / S) | 0, b = j / S - gj, r0 = gj * w, r1 = r0 + w;
    for (let i = 0; i < w; i++) {
      const top = tops[i], d = Math.round(j - (HI[r0 + i] * (1 - b) + HI[r1 + i] * b) * lift);
      if (d >= top) continue;   // behind ground already drawn in front
      const f = FI[r0 + i] * (1 - b) + FI[r1 + i] * b;
      tops[i] = d;
      if (Math.abs(f - 1) < 0.002) {   // unshaded: the pixel as a word, and where it does not move it is already there
        if (d === j && top === j + 1) continue;
        const px = src32[j * w + i];
        for (let k = Math.max(0, d); k < top; k++) out32[k * w + i] = px;
        continue;
      }
      const o = 4 * (j * w + i), r = src[o] * f, g = src[o + 1] * f, bl = src[o + 2] * f, al = src[o + 3];
      for (let k = Math.max(0, d); k < top; k++) { const p = 4 * (k * w + i); out[p] = r; out[p + 1] = g; out[p + 2] = bl; out[p + 3] = al; }
    }
  }
  ctx.putImageData(img, x0, y0, 0, 0, w, y1 - y0);   // only the box: the rows read below it lack their own sources
}
