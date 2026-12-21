import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liftGround } from '../../../src/presentation/render/relief.js';

/** A canvas whose pixels are rows of grey: row j has value j, so each pixel says which source row it came from. */
const fakeCtx = (width, height) => {
  const px = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) px.set([j, j, j, 255], 4 * (j * width + i));
  return {
    canvas: { width, height }, px,
    getImageData: (x, y, w, h) => { const d = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) d.set(px.subarray(4 * ((y + j) * width + x), 4 * ((y + j) * width + x + w)), 4 * j * w); return { data: d }; },
    putImageData: (img, dx, dy, sx, sy, sw, sh) => { for (let j = sy; j < sy + sh; j++) for (let i = sx; i < sx + sw; i++) for (let k = 0; k < 4; k++) px[4 * ((dy + j) * width + dx + i) + k] = img.data[4 * (j * sw + i) + k]; },
  };
};
const at = (ctx, x, y) => ctx.px[4 * (y * ctx.canvas.width + x)];
const opts = { lift: 10, elevPx: 13, squash: Math.sin((35 * Math.PI) / 180) };

test('relief: level ground at height 1 moves up by one lift, unshaded; only the box is redrawn', () => {
  const ctx = fakeCtx(20, 80);
  liftGround(ctx, { x: 0, y: 0, w: 20, h: 50 }, () => 1, { ...opts, peak: 1 });
  for (const y of [0, 17, 49]) assert.equal(at(ctx, 7, y), y + 10, `row ${y} shows source row ${y + 10}`);
  assert.equal(at(ctx, 7, 60), 60, 'below the box: untouched');
});

test('relief: a crest in front hides the ground behind it; the back ground stays where it was', () => {
  const ctx = fakeCtx(12, 80);
  liftGround(ctx, { x: 0, y: 0, w: 12, h: 80 }, (x, y) => (y >= 40 ? 2 : 0), { ...opts, peak: 2 });
  for (const y of [0, 10, 19]) assert.equal(at(ctx, 5, y), y, 'behind, out of reach of the raised ground: as painted');
  for (let y = 24; y < 60; y++) assert.ok(at(ctx, 5, y) >= 40, `row ${y}: the raised front ground`);
  for (let y = 0; y < 80; y++) assert.ok(at(ctx, 5, y) < 20 || at(ctx, 5, y) >= 30, `row ${y}: the ground just behind the crest is hidden`);
});

test('relief: a slope facing the camera is lit, one facing away is darker (v137 hillshade, clamped)', () => {
  const up = fakeCtx(12, 120), down = fakeCtx(12, 120);
  liftGround(up, { x: 0, y: 0, w: 12, h: 60 }, (x, y) => (120 - y) * 0.02, { ...opts, peak: 3 });   // higher toward the back
  liftGround(down, { x: 0, y: 0, w: 12, h: 60 }, (x, y) => y * 0.02, { ...opts, peak: 3 });   // higher toward the front
  // row 30 shows source row 45 (y − (120 − y) × 0.2 = 30) going up, row 37.5 (y − 0.2 y = 30) going down
  assert.ok(at(up, 6, 30) > 45, `lit: ${at(up, 6, 30)}`);
  assert.ok(at(down, 6, 30) < 37 && at(down, 6, 30) >= 0.74 * 37, `shaded, never past the v154 clamp: ${at(down, 6, 30)}`);
});
