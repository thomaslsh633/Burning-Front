import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attach, attachKeys } from '../../../src/presentation/input/index.js';

/** A canvas stand-in that records listeners; the view maps every pixel to hex (x / 10, y / 10). */
function fake() {
  const on = {};
  const canvas = { width: 100, height: 100, addEventListener: (k, f) => (on[k] = f), removeEventListener: k => delete on[k],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) };
  const intents = [];
  attach(canvas, (x, y) => ({ c: Math.floor(x / 10), r: Math.floor(y / 10) }), i => intents.push(i));
  const ev = (id, x, y, type) => ({ pointerId: id, clientX: x, clientY: y, type, preventDefault() {} });
  return { on, intents, ev };
}

test('a quick press is a tap; a held press is a long press and no tap', async () => {
  const { on, intents, ev } = fake();
  on.pointerdown(ev(1, 25, 35)); on.pointerup(ev(1, 25, 35, 'pointerup'));
  assert.deepEqual(intents, [{ type: 'tapHex', c: 2, r: 3 }]);
  intents.length = 0;
  on.pointerdown(ev(1, 25, 35));
  await new Promise(r => setTimeout(r, 500));
  on.pointerup(ev(1, 25, 35, 'pointerup'));
  assert.deepEqual(intents, [{ type: 'longPress', c: 2, r: 3 }]);
});

test('two fingers twisting turn the map by the twist angle, continuously', () => {
  const { on, intents, ev } = fake();
  on.pointerdown(ev(1, 50, 50)); on.pointerdown(ev(2, 80, 50));
  on.pointermove(ev(2, 50 + 30 * Math.cos(0.2), 50 + 30 * Math.sin(0.2)));   // ≈ 11.5°
  on.pointermove(ev(2, 50 + 30 * Math.cos(0.7), 50 + 30 * Math.sin(0.7)));   // ≈ 40° in all
  const turns = intents.filter(i => i.type === 'rotate');
  assert.equal(turns.length, 2);
  assert.ok(Math.abs(turns.reduce((n, i) => n + i.deg, 0) - 40.1) < 0.2);
  on.pointerup(ev(2, 0, 0, 'pointerup')); on.pointerup(ev(1, 0, 0, 'pointerup'));
  assert.ok(!intents.some(i => i.type === 'tapHex'), 'lifting after a twist is not a tap');
});

test('keys map to intents; typing in a field is ignored', () => {
  const on = {}, intents = [];
  attachKeys({ addEventListener: (k, f) => (on[k] = f), removeEventListener() {} }, i => intents.push(i));
  const key = (k, tag = 'BODY') => on.keydown({ key: k, target: { tagName: tag }, preventDefault() {} });
  key('Escape'); key('Z'); key('e'); key('z', 'INPUT'); key('x');
  assert.deepEqual(intents, [{ type: 'back' }, { type: 'tapButton', id: 'undo' }, { type: 'rotate', step: 1 }]);
});

test('a one-finger drag pans by each step once past the still distance, aims at each new hex, and is no tap', () => {
  const { on, intents, ev } = fake();
  on.pointerdown(ev(1, 20, 20)); on.pointermove(ev(1, 24, 20));
  assert.ok(!intents.some(i => i.type === 'pan'), 'within the still distance: no pan yet');
  on.pointermove(ev(1, 40, 20)); on.pointermove(ev(1, 45, 26)); on.pointerup(ev(1, 45, 26, 'pointerup'));
  assert.deepEqual(intents.filter(i => i.type === 'pan'), [{ type: 'pan', dx: 16, dy: 0 }, { type: 'pan', dx: 5, dy: 6 }]);
  assert.deepEqual(intents.filter(i => i.type === 'dragHex').map(i => [i.c, i.r]), [[2, 2], [4, 2]]);
  assert.ok(!intents.some(i => i.type === 'tapHex'));
});
