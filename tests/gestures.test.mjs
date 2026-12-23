import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attachGestures } from '../src/render/gestures.js';
import { createView, rayGround } from '../src/render/view_math.js';
import { VIEW } from '../src/config/view.js';

// A stand-in canvas: an EventTarget with a box, offset from the page corner to catch client/local mix-ups.
function rig() {
  const el = new EventTarget();
  el.style = { touchAction: 'auto' };
  el.getBoundingClientRect = () => ({ left: 20, top: 30, width: 430, height: 932 });
  el.setPointerCapture = () => {};
  const map = { size: 640, height: () => 0 }, view = createView(map);
  const log = { taps: [], drags: 0 };
  let t = 1000;
  const g = attachGestures(el, view, { onTap: (x, y) => log.taps.push([x, y]), onDragStart: () => log.drags++, now: () => t });
  const fire = (type, props = {}) => {
    const e = new Event(type, { cancelable: true });
    for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { value: v });
    el.dispatchEvent(e);
    return e;
  };
  const ptr = (type, id, x, y, more = {}) => fire(type, { pointerId: id, clientX: x + 20, clientY: y + 30, button: 0, pointerType: 'touch', ...more });
  return {
    el, view, log, g, fire,
    wait: (ms) => { t += ms; },
    down: (id, x, y, more) => ptr('pointerdown', id, x, y, more),
    move: (id, x, y, more) => ptr('pointermove', id, x, y, more),
    up: (id, x, y, more) => ptr('pointerup', id, x, y, more),
    cancel: (id, x, y) => ptr('pointercancel', id, x, y),
    ground: (x, y) => rayGround(x, y, 430, 932, map, {}, view),
  };
}
const same = (a, b, tol = 0.05) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) <= tol, `${a.x},${a.z} vs ${b.x},${b.z}`);

test('a short still touch is a tap; far or slow is not', () => {
  const r = rig();
  r.down(1, 100, 200); r.wait(120); r.move(1, 103, 202); r.up(1, 103, 202);
  assert.deepEqual(r.log.taps, [[103, 202]]);
  assert.equal(r.view.x, 0, 'a wobble does not pan');
  r.down(1, 100, 200); r.wait(VIEW.tap.ms + 50); r.up(1, 100, 200);
  r.down(1, 100, 200); r.move(1, 100, 200 + VIEW.tap.px + 5); r.up(1, 100, 200 + VIEW.tap.px + 5);
  assert.equal(r.log.taps.length, 1);
  assert.equal(r.log.drags, 1);
});

test('one finger pans with the ground stuck to it, then glides on', () => {
  const r = rig(), g = r.ground(200, 600);
  r.down(1, 200, 600);
  for (let i = 1; i <= 8; i++) { r.wait(16); r.move(1, 200 + i * 8, 600 - i * 10); }
  same(r.ground(264, 520), g);
  r.wait(8); r.up(1, 264, 520);
  assert.ok(r.view.gliding);
  assert.equal(r.log.taps.length, 0);
  // catching the glide stops it and is not a tap
  r.down(2, 50, 50); r.up(2, 50, 50);
  assert.equal(r.view.gliding, false);
  assert.equal(r.log.taps.length, 0);
});

test('a finger that rests before lifting throws nothing', () => {
  const r = rig();
  r.down(1, 200, 600);
  for (let i = 1; i <= 5; i++) { r.wait(16); r.move(1, 200, 600 - i * 12); }
  r.wait(VIEW.flick.rest + 40); r.up(1, 200, 540);
  assert.equal(r.view.gliding, false);
});

test('two fingers zoom about the middle and pan together; a tap never follows', () => {
  const r = rig();
  r.down(1, 150, 500); r.down(2, 250, 500);
  const g = r.ground(200, 500), d = r.view.dist;
  for (let i = 1; i <= 10; i++) { r.move(1, 150 - i * 5 + i * 3, 500 + i * 4); r.move(2, 250 + i * 5 + i * 3, 500 + i * 4); }
  assert.ok(Math.abs(r.view.dist - d / 2) < 1e-6, 'twice the spread, half the distance');
  same(r.ground(230, 540), g, 0.2);
  assert.ok(Math.abs(r.view.yaw) < 1e-9);
  r.up(1, 130, 540); r.up(2, 330, 540);
  assert.equal(r.log.taps.length, 0);
  assert.equal(r.log.drags, 1);
  // even two quick still fingers are not a tap
  r.down(1, 150, 500); r.down(2, 250, 500); r.up(2, 250, 500); r.up(1, 150, 500);
  assert.equal(r.log.taps.length, 0);
});

test('a twist turns only past the deadzone, without a jump', () => {
  const r = rig();
  const at = (a) => { r.move(1, 215 - 100 * Math.cos(a), 466 - 100 * Math.sin(a)); r.move(2, 215 + 100 * Math.cos(a), 466 + 100 * Math.sin(a)); };
  r.down(1, 115, 466); r.down(2, 315, 466);
  for (let a = 0.01; a < VIEW.turnDeadzone * 0.8; a += 0.01) at(a);
  assert.ok(Math.abs(r.view.yaw) < 0.005);
  at(VIEW.turnDeadzone + 0.02);
  assert.ok(r.view.yaw > 0 && r.view.yaw < 0.04, `${r.view.yaw}`);
  for (let i = 1; i <= 30; i++) at(VIEW.turnDeadzone + 0.02 + i * 0.02);
  assert.ok(Math.abs(r.view.yaw - 0.62) < 0.03, `${r.view.yaw}`);
});

test('lifting one of two fingers carries on as a pan with no jump', () => {
  for (const [gone, gx, kept, kx] of [[1, 150, 2, 280], [2, 280, 1, 150]]) {
    const r = rig();
    r.down(1, 150, 500); r.down(2, 280, 500);
    const before = [r.view.x, r.view.z, r.view.dist];
    r.up(gone, gx, 500);
    assert.deepEqual([r.view.x, r.view.z, r.view.dist], before);
    const g = r.ground(kx, 500);
    r.move(kept, kx, 500);
    same(r.ground(kx, 500), g);
    r.wait(16); r.move(kept, kx + 40, 560);
    same(r.ground(kx + 40, 560), g);
    r.up(kept, kx + 40, 560);
    assert.equal(r.view.gliding, false, 'too little travel since the lift to throw');
    assert.equal(r.log.taps.length, 0);
  }
});

test('a cancelled pointer neither taps nor flicks, and a third finger is ignored', () => {
  const r = rig();
  r.down(1, 100, 100); r.cancel(1, 100, 100);
  r.down(1, 100, 600);
  for (let i = 1; i <= 5; i++) { r.wait(16); r.move(1, 100, 600 - i * 20); }
  r.cancel(1, 100, 500);
  assert.equal(r.log.taps.length, 0);
  assert.equal(r.view.gliding, false);
  r.down(1, 100, 500); r.down(2, 300, 500);
  const s = [r.view.x, r.view.z, r.view.dist];
  r.down(3, 200, 200); r.move(3, 300, 800); r.up(3, 300, 800);
  assert.deepEqual([r.view.x, r.view.z, r.view.dist], s);
  r.cancel(1, 100, 500); r.cancel(2, 300, 500);
  r.down(4, 60, 60); r.up(4, 60, 60);
  assert.deepEqual(r.log.taps, [[60, 60]], 'works again afterwards');
});

test('wheel zooms about the cursor; right and shift drags turn without panning', () => {
  const r = rig(), g = r.ground(100, 700);
  const e = r.fire('wheel', { deltaY: -300, deltaMode: 0, clientX: 120, clientY: 730 });
  assert.ok(e.defaultPrevented);
  for (let i = 0; i < 90; i++) r.view.step(1 / 60);
  assert.ok(r.view.drawn.dist < VIEW.dist.start * 0.7);
  same(r.ground(100, 700), g);
  for (const more of [{ button: 2 }, { button: 0, shiftKey: true }]) {
    const yaw = r.view.yaw, x = r.view.x;
    r.down(9, 100, 100, { pointerType: 'mouse', ...more }); r.move(9, 200, 130, { pointerType: 'mouse' }); r.up(9, 200, 130, { pointerType: 'mouse' });
    assert.ok(Math.abs(r.view.yaw - yaw - 100 * VIEW.mouseTurn) < 1e-9);
    assert.equal(r.view.x, x);
  }
  assert.ok(r.fire('contextmenu').defaultPrevented);
});

test('Q and E turn, arrows move the view, eased', () => {
  const r = rig();
  r.fire('keydown', { key: 'e' });
  assert.ok(r.view.yaw > 0 && r.view.drawn.yaw === 0);
  r.fire('keydown', { key: 'Q' });
  assert.ok(Math.abs(r.view.yaw) < 1e-9);
  r.fire('keydown', { key: 'ArrowUp' });
  assert.ok(r.view.z > 0, 'forward is +z at yaw 0');
  r.fire('keydown', { key: 'ArrowRight' });
  assert.ok(r.view.x < 0, 'screen right is -x at yaw 0');
  const z = r.view.z;
  r.fire('keydown', { key: 'ArrowUp', metaKey: true });
  assert.equal(r.view.z, z);
});

test('touch-action is off while attached and detach removes everything', () => {
  const r = rig();
  assert.equal(r.el.style.touchAction, 'none');
  r.g.detach();
  assert.equal(r.el.style.touchAction, 'auto');
  r.down(1, 10, 10); r.up(1, 10, 10);
  r.fire('keydown', { key: 'e' });
  assert.equal(r.log.taps.length, 0);
  assert.equal(r.view.yaw, 0);
});
