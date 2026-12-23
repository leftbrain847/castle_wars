import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createView } from '../src/render/view_math.js';
import { VIEW } from '../src/config/view.js';
import { attackSpot } from '../src/ui/map_logic.js';

// a ridge 22 m high, 14 to 34 m behind the castle as the camera first stands (yaw 0 looks along +z, so the eye is at -z)
const ridge = { size: 400, waterLevel: -9, height: (x, z) => (z < -14 && z > -34 && Math.abs(x) < 60 ? 22 : 0) }, flat = { size: 400, waterLevel: -9, height: () => 0 };
const settle = (v) => { for (let i = 0; i < 300; i++) v.step(1 / 60); return v.eye({}); };
/** Does the ground touch the line from the eye to a point 2 m over (x, z)? */
const hidden = (map, e, x, z) => { for (let k = 1; k < 200; k++) { const t = k / 200; if (map.height(e.ex + (x - e.ex) * t, e.ez + (z - e.ez) * t) > e.ey + (2 - e.ey) * t) return true; } return false; };

test('after founding the camera finds a side from which the castle can be seen', () => {
  const v = createView(ridge); v.goTo(0, 0, { dist: VIEW.dist.start, clear: true }); const e = settle(v);
  assert.equal(hidden(ridge, e, 0, 0), false); assert.notEqual(v.yaw, 0);
});
test('panning behind a ridge lifts the camera over it without turning', () => {
  const v = createView(ridge); v.goTo(0, 0, { dist: VIEW.dist.start }); const e = settle(v); assert.equal(v.yaw, 0); assert.equal(hidden(ridge, e, 0, 0), false);
});
test('on open ground nothing changes: same side, same tilt', () => {
  const v = createView(flat), before = v.drawn.pitch; v.goTo(0, 0, { dist: VIEW.dist.start, clear: true }); settle(v); assert.equal(v.yaw, 0); assert.ok(Math.abs(v.drawn.pitch - before) < 1e-6);
});
test('the tilt never jumps while it clears a hill', () => {
  const v = createView(ridge); let was = v.drawn.pitch; for (let i = 0; i < 400; i++) { v.goTo(0, -60 + i * 0.3); v.step(1 / 60); assert.ok(Math.abs(v.drawn.pitch - was) < 0.05, `step ${i}: ${v.drawn.pitch - was}`); was = v.drawn.pitch; }
});
test('a tap on the attack notice goes to the nearest enemy, or to where the next come from', () => {
  const s = { sides: [{ castleId: 1 }], castles: [{ id: 1, x: 0, z: 0 }], squads: [{ side: 0, n: 9, x: 1, z: 1 }, { side: 1, n: 5, x: 90, z: 0 }, { side: 1, n: 5, x: 0, z: 40 }, { side: 1, n: 0, x: 2, z: 2 }], director: { coming: { points: [{ x: 7, z: 8 }] } } };
  assert.deepEqual(attackSpot(s), { x: 0, z: 40 }); s.squads.length = 1; assert.deepEqual(attackSpot(s), { x: 7, z: 8 }); s.director.coming = null; assert.equal(attackSpot(s), null);
});
test('the heading asked for before founding is the one the camera then takes', () => {
  const v = createView(ridge), yaw = v.clearYaw(0, 0, VIEW.dist.start); v.goTo(0, 0, { dist: VIEW.dist.start, clear: true }); assert.equal(v.yaw, yaw); assert.equal(createView(flat).clearYaw(0, 0), VIEW.yaw);
});
test('asked to show a wall ring, the camera stands back until all of it is in the picture', () => {
  for (const [w, h] of [[430, 932], [932, 430]]) for (const r of [15, 32, 45]) {
    const v = createView(flat); v.goTo(0, 0, { dist: v.distFor(r, w, h) }); settle(v);
    for (let a = 0; a < 6.3; a += 0.3) { const p = v.project(Math.sin(a) * r, 0, Math.cos(a) * r, w, h, {}); assert.ok(p.visible, `r ${r} at ${w}x${h}, angle ${a.toFixed(1)}`); }
  }
});
