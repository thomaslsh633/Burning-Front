import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRenderer } from '../../../src/presentation/render/index.js';

test('ground points survive any turn and zoom (the board keeps the screen middle on the same spot)', () => {
  const a = createRenderer(22, { yaw: 45 }); a.fit(12, 10);
  const g = a.toGround(300, 180), back = a.fromGround(g);
  assert.ok(Math.abs(back.x - 300) < 1e-9 && Math.abs(back.y - 180) < 1e-9);
  const hex = a.centre({ c: 5, r: 4 }), on = a.toGround(hex.x, hex.y);
  for (const [yaw, zoom] of [[87.3, 1], [200, 2.4], [45, 0.5]]) {
    const b = createRenderer(22 * zoom, { yaw }); b.fit(12, 10);
    const p = b.fromGround(on), q = b.centre({ c: 5, r: 4 });
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-6, `yaw ${yaw} zoom ${zoom}`);
  }
});
