import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createView, rayGround } from '../src/render/view_math.js';
import { VIEW } from '../src/config/view.js';
import { fakeMap } from './fixtures/fake_state.mjs';

const flat = { size: 640, height: () => 3 };
const SCREENS = [[430, 932], [932, 430]]; // iPhone 14 Plus, both ways up
const YAWS = [0, 0.9, 2.4, -1.7], DISTS = [16, 78, 230];
const blank = () => ({ ex: 0, ey: 0, ez: 0, tx: 0, ty: 0, tz: 0 });
const ground = (v, px, py, w, h, map = flat) => rayGround(px, py, w, h, map, {}, v);

// An independent pinhole projection (world to pixels), so the camera maths is not checked against itself.
function project(view, p, w, h) {
  const c = view.eye(blank());
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const e = [c.ex, c.ey, c.ez], f = unit(sub([c.tx, c.ty, c.tz], e)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
  const q = sub([p.x, p.y, p.z], e), tan = Math.tan((view.fovFor(w, h) * Math.PI) / 360), depth = dot(q, f);
  return { x: ((dot(q, r) / (depth * tan * (w / h)) + 1) * w) / 2, y: ((1 - dot(q, u) / (depth * tan)) * h) / 2 };
}
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
const samePixel = (p, x, y, tol, what) => { near(p.x, x, tol, `${what} x`); near(p.y, y, tol, `${what} y`); };
function each(fn) {
  for (const [w, h] of SCREENS) for (const yaw of YAWS) for (const dist of DISTS) {
    const v = createView(flat);
    v.turnBy(yaw); v.zoomBy(v.dist / dist);
    fn(v, w, h, `${w}x${h} yaw ${yaw} dist ${dist}`);
  }
}

test('rayGround agrees with projecting a known ground point', () => {
  each((v, w, h, what) => {
    for (const [px, py] of [[w / 2, h / 2], [w * 0.1, h * 0.85], [w * 0.9, h * 0.3]]) {
      const g = ground(v, px, py, w, h);
      assert.ok(g, what);
      near(g.y, 3, 1e-3, what);
      samePixel(project(v, g, w, h), px, py, 0.05, what);
    }
  });
});

test('the ground under the finger stays under the finger while panning', () => {
  each((v, w, h, what) => {
    const x = w * 0.3, y = h * 0.7, g = ground(v, x, y, w, h);
    let fx = x, fy = y;
    for (let i = 0; i < 12; i++) { fx += 9; fy -= 7; v.panBy(9, -7, w, h, fx, fy); }
    samePixel(project(v, g, w, h), fx, fy, 0.1, what);
  });
});

test('the pinch centre stays put while zooming and while turning', () => {
  each((v, w, h, what) => {
    const x = w * 0.72, y = h * 0.63, g = ground(v, x, y, w, h);
    v.zoomBy(v.dist > 40 ? 1.7 : 0.6, x, y, w, h);
    samePixel(project(v, g, w, h), x, y, 0.1, `zoom ${what}`);
    v.turnBy(0.8, x, y, w, h);
    samePixel(project(v, g, w, h), x, y, 0.1, `turn ${what}`);
  });
});

test('an easing wheel zoom keeps the cursor on its ground point every frame', () => {
  const v = createView(flat), g = ground(v, 120, 600, 430, 932);
  v.zoomBy(2, 120, 600, 430, 932, true);
  near(v.drawn.dist, VIEW.dist.start, 1e-9, 'not jumped yet');
  for (let i = 0; i < 90; i++) { v.step(1 / 60); samePixel(project(v, g, 430, 932), 120, 600, 0.1, `frame ${i}`); }
  near(v.drawn.dist, VIEW.dist.start / 2, 0.01, 'arrived');
});

test('a positive turn swings the picture clockwise', () => {
  const v = createView(flat), g = ground(v, 350, 466, 430, 932);
  v.turnBy(0.2);
  assert.ok(project(v, g, 430, 932).y > 466, 'a point right of centre moves down');
});

test('an upright phone gets a wider lens, within its limit, and never sees sky', () => {
  const v = createView(flat);
  assert.equal(v.fovFor(932, 430), VIEW.fov);
  assert.equal(v.fovFor(800, 800), VIEW.fov);
  assert.equal(v.fovFor(430, 932), VIEW.portrait.max);
  assert.ok(v.fovFor(700, 800) >= VIEW.fov && v.fovFor(700, 800) < VIEW.portrait.max);
  v.zoomBy(1000);
  assert.ok(ground(v, 215, 0, 430, 932), 'the very top of the closest, lowest view is still ground');
});

test('project matches a pinhole camera and says what is out of view', () => {
  each((v, w, h, what) => {
    const p = { x: 2, y: 9, z: -3 }, got = v.project(p.x, p.y, p.z, w, h, {}), want = project(v, p, w, h);
    const c = v.eye(blank()), ahead = (p.x - c.ex) * (c.tx - c.ex) + (p.y - c.ey) * (c.ty - c.ey) + (p.z - c.ez) * (c.tz - c.ez);
    if (ahead > 0) samePixel(got, want.x, want.y, 1e-6, what);
    const mid = v.project(c.tx, c.ty, c.tz, w, h, {});
    samePixel(mid, w / 2, h / 2, 1e-6, what);
    assert.ok(mid.visible);
    assert.equal(v.project(2 * c.ex - c.tx, 2 * c.ey - c.ty, 2 * c.ez - c.tz, w, h, {}).visible, false, 'behind');
  });
  const v = createView(flat);
  assert.equal(v.project(300, 3, 0, 430, 932, {}).visible, false, 'off to the side');
});

test('focus gives the look point and a span that grows with distance', () => {
  const v = createView(flat);
  v.panBy(0, 120, 932, 430);
  const f = v.focus();
  assert.equal(f.x, v.drawn.x); assert.equal(f.z, v.drawn.z);
  const r = f.r;
  assert.ok(r > v.dist && r < v.dist * 3, `${r}`);
  v.zoomBy(0.5);
  near(v.focus().r, r * 2, 1e-6, 'twice as far, twice the span');
});

test('a flick carries the map the way the finger went, slows and stops', () => {
  const v = createView(flat), g = ground(v, 215, 466, 430, 932);
  v.flick(0, 900, 430, 932);
  assert.ok(v.gliding);
  let y = 466, travel = Infinity;
  for (let i = 0; i < 6; i++) {
    const z = v.z; v.step(0.1);
    const now = project(v, g, 430, 932).y;
    assert.ok(now > y, 'still moving down the screen');
    y = now;
    assert.ok(Math.abs(v.z - z) < travel, 'slower each step');
    travel = Math.abs(v.z - z);
  }
  for (let i = 0; i < 300; i++) v.step(1 / 60);
  assert.equal(v.gliding, false);
  v.flick(0, 900, 430, 932); v.stopGlide();
  const z = v.z; v.step(0.5);
  assert.equal(v.z, z);
});

test('glide, easing and ground following end alike at 30 and 120 steps a second', () => {
  const map = fakeMap();
  const run = (hz, start) => {
    const v = createView(map);
    start(v);
    for (let i = 0; i < hz * 2; i++) v.step(1 / hz);
    return v.eye(blank());
  };
  for (const start of [
    (v) => v.flick(600, 700, 430, 932),
    (v) => v.goTo(80, -130, { dist: 40 }),
    (v) => v.zoomBy(2.5, 90, 700, 430, 932, true),
    (v) => v.turnBy(1.2, undefined, undefined, undefined, undefined, true),
  ]) {
    const a = run(30, start), b = run(120, start);
    for (const k of Object.keys(a)) near(a[k], b[k], 0.15, k);
  }
});

test('goTo eases there and stays', () => {
  const v = createView(flat);
  v.goTo(100, -60, { dist: 30 });
  v.step(1 / 60);
  assert.ok(v.drawn.x > 0 && v.drawn.x < 20, 'eased, not jumped');
  for (let i = 0; i < 240; i++) v.step(1 / 60);
  near(v.drawn.x, 100, 0.01, 'x'); near(v.drawn.z, -60, 0.01, 'z'); near(v.drawn.dist, 30, 0.01, 'dist');
});

test('the camera is low close in and high far out', () => {
  const pitch = (dist) => {
    const v = createView(flat); v.zoomBy(v.dist / dist);
    const c = v.eye(blank());
    return Math.atan2(c.ey - c.ty, Math.hypot(c.tx - c.ex, c.tz - c.ez));
  };
  near(pitch(VIEW.dist.min), VIEW.pitch.near, 1e-6, 'near');
  near(pitch(VIEW.dist.max), VIEW.pitch.far, 1e-6, 'far');
  assert.ok(pitch(60) > pitch(30));
});

test('everything stays inside the map edge and the zoom limits', () => {
  const v = createView(flat), lim = flat.size / 2 - VIEW.edge;
  const inside = () => { for (const s of [v, v.drawn]) { assert.ok(Math.abs(s.x) <= lim && Math.abs(s.z) <= lim); assert.ok(s.dist >= VIEW.dist.min && s.dist <= VIEW.dist.max); } };
  for (let i = 0; i < 100; i++) v.panBy(400, 400, 430, 932, 215, 466);
  inside();
  v.goTo(9999, -9999, { dist: 5000 }); for (let i = 0; i < 300; i++) v.step(1 / 60);
  inside();
  v.zoomBy(1e6, 10, 900, 430, 932); inside();
  v.zoomBy(1e-6, 10, 900, 430, 932); inside();
  v.flick(-5000, 5000, 430, 932); for (let i = 0; i < 300; i++) v.step(1 / 60);
  inside();
  v.x = 1e5; v.dist = 0; v.step(0.1); inside();
});

test('the eye never goes under the ground and the look point follows it softly', () => {
  const map = fakeMap(), v = createView(map);
  const clear = () => {
    const c = v.eye(blank());
    assert.ok(c.ey >= Math.max(map.height(c.ex, c.ez), map.waterLevel) + VIEW.ground.clear - 1e-9);
  };
  for (let x = -280; x <= 280; x += 40) for (let z = -280; z <= 280; z += 40) for (const yaw of YAWS) {
    v.goTo(x, z, { dist: VIEW.dist.min }); v.yaw = yaw;
    for (let i = 0; i < 3; i++) { v.step(0.2); clear(); }
  }
  // a cliff right behind the look point: the eye is lifted over it
  const cliff = createView({ size: 640, height: (x, z) => (z < -5 ? 40 : 0) });
  cliff.zoomBy(cliff.dist / VIEW.dist.min);
  assert.ok(cliff.eye(blank()).ey >= 40 + VIEW.ground.clear);
  const hill = createView({ size: 640, height: (x) => (x > 50 ? 20 : 0) });
  hill.x = 100; for (let i = 0; i < 40; i++) hill.step(1 / 60);
  const y = hill.drawn.y;
  assert.ok(y > VIEW.ground.lift + 1 && y < 20 + VIEW.ground.lift, 'on the way up');
  for (let i = 0; i < 200; i++) hill.step(1 / 60);
  near(hill.drawn.y, 20 + VIEW.ground.lift, 0.05, 'arrived');
});

test('rayGround finds hills and water, and gives null off the map', () => {
  const map = fakeMap(), v = createView(map);
  for (const [x, z] of [[0, 0], [80, -130], [-120, 10]]) {
    v.goTo(x, z, { dist: 90 }); for (let i = 0; i < 400; i++) v.step(1 / 60);
    for (const [px, py] of [[215, 466], [60, 800], [380, 200]]) {
      const g = ground(v, px, py, 430, 932, map);
      assert.ok(g);
      near(g.y, Math.max(map.height(g.x, g.z), map.waterLevel), 0.01, 'on the surface');
      samePixel(project(v, g, 430, 932), px, py, 0.05, 'pixel');
    }
  }
  const small = { size: 20, height: () => 0 }, s = createView(small, { ...VIEW, edge: 0 });
  s.zoomBy(0.001);
  assert.equal(ground(s, 5, 5, 932, 430, small), null);
});
