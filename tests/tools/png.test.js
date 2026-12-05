import { test } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { decodePng } from '../../tools/lib/png.js';

// a 3×4 RGB image written with every PNG row filter (0 none, 1 sub, 2 up, 3 average, 4 Paeth)
const W = 3, H = 5, CH = 3, px = Uint8Array.from({ length: W * H * CH }, (_, i) => (i * 37 + 11) & 255);
const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
function encode() {
  const rows = [];
  for (let y = 0; y < H; y++) {
    const f = y % 5, row = [f];
    for (let x = 0; x < W * CH; x++) {
      const v = px[y * W * CH + x], a = x >= CH ? px[y * W * CH + x - CH] : 0, b = y ? px[(y - 1) * W * CH + x] : 0, c = x >= CH && y ? px[(y - 1) * W * CH + x - CH] : 0;
      row.push((v - [0, a, b, (a + b) >> 1, paeth(a, b, c)][f]) & 255);
    }
    rows.push(...row);
  }
  const chunk = (tag, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(tag, 4, 'ascii'); d.copy(b, 8); return b; };   // CRC not checked by the decoder
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.from(rows))), chunk('IEND', Buffer.alloc(0))]);
}

test('png: decodes every row filter back to the pixels', () => {
  const r = decodePng(encode());
  assert.deepEqual([r.w, r.h, r.ch], [W, H, CH]);
  assert.deepEqual([...r.px], [...px]);
});

test('png: refuses what it cannot read', () => {
  assert.throws(() => decodePng(Buffer.from('not a png at all')), /not a PNG/);
});
