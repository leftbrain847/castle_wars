// The player's camera as plain numbers (no three, no DOM). x, z, yaw, dist are what the hand asked for; `drawn` is
// what is on screen. A finger moves both at once so the ground sticks to it; wheel, keys and goTo only move the
// asked-for values and `drawn` eases after them. Yaw uses the game's headings: 0 looks along +z.
import { VIEW } from '../config/view.js';
import { LAND_LOOK } from '../config/render.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt); // the same share of the gap per second at any frame rate
const rad = (deg) => (deg * Math.PI) / 180;
const waterOf = (map) => map.water?.level ?? map.waterLevel ?? LAND_LOOK.waterLevel;

// The camera's own axes for a pose, built the way three's lookAt builds them (no roll). Reused scratch.
const axes = { fx: 0, fy: 0, fz: 0, rx: 0, rz: 0, ux: 0, uy: 0, uz: 0 };
function aim(c) {
  const dx = c.tx - c.ex, dy = c.ty - c.ey, dz = c.tz - c.ez, l = Math.hypot(dx, dy, dz);
  const fx = dx / l, fy = dy / l, fz = dz / l, flatLen = Math.hypot(fx, fz), rx = -fz / flatLen, rz = fx / flatLen;
  axes.fx = fx; axes.fy = fy; axes.fz = fz; axes.rx = rx; axes.rz = rz;
  axes.ux = -rz * fy; axes.uy = rz * fx - rx * fz; axes.uz = rx * fy;
  return axes;
}

// Direction (not unit length) through a screen pixel.
const dir = { x: 0, y: 0, z: 0 };
function ray(c, px, py, w, h, fov) {
  const a = aim(c), tan = Math.tan(rad(fov) / 2), sx = ((2 * px) / w - 1) * tan * (w / h), sy = (1 - (2 * py) / h) * tan;
  dir.x = a.fx + a.rx * sx + a.ux * sy;
  dir.y = a.fy + a.uy * sy;
  dir.z = a.fz + a.rz * sx + a.uz * sy;
  return dir;
}

const seen = { ex: 0, ey: 0, ez: 0, tx: 0, ty: 0, tz: 0 };
/** The first ground (or water) seen at a pixel of `view`'s picture, written into `out`; null for sky or off the map. */
export function rayGround(px, py, w, h, map, out, view) {
  const c = view.eye(seen), d = ray(c, px, py, w, h, view.fovFor(w, h)), len = Math.hypot(d.x, d.y, d.z);
  const dx = d.x / len, dy = d.y / len, dz = d.z / len, water = waterOf(map), far = view.C.far;
  const above = (t) => c.ey + dy * t - Math.max(map.height(c.ex + dx * t, c.ez + dz * t), water);
  for (let lo = 0, t = 0.6; t <= far; lo = t, t += Math.max(0.6, t * 0.006)) {
    if (above(t) > 0) continue;
    let hi = t;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (above(mid) > 0) lo = mid; else hi = mid; }
    const x = c.ex + dx * hi, z = c.ez + dz * hi;
    if (Math.abs(x) > map.size / 2 || Math.abs(z) > map.size / 2) return null;
    const o = out ?? {};
    o.x = x; o.y = c.ey + dy * hi; o.z = z;
    return o;
  }
  return null;
}

export function createView(map, C = VIEW) {
  const half = Math.max(0, map.size / 2 - C.edge), water = waterOf(map);
  const surface = (x, z) => Math.max(map.height(x, z), water); // what is seen: ground, or the water over it
  const level = (x, z) => surface(x, z) + C.ground.lift;
  const pitchAt = (dist) => {
    const t = clamp(Math.log(dist / C.dist.min) / Math.log(C.dist.max / C.dist.min), 0, 1); // log: each pinch tilts alike
    return C.pitch.near + (C.pitch.far - C.pitch.near) * t;
  };
  // three's fov is vertical, so an upright phone would see a thin strip: widen it there
  const fovFor = (w, h) => (w >= h || !(w > 0) ? C.fov
    : clamp((2 * Math.atan(Math.tan(rad(C.portrait.hfov) / 2) / (w / h)) * 180) / Math.PI, C.fov, C.portrait.max));

  // scratch, so nothing is allocated while playing
  const cam = { ex: 0, ey: 0, ez: 0, tx: 0, ty: 0, tz: 0 }, under = { x: 0, z: 0 }, over = { x: 0, z: 0, r: 0 };
  const drawn = { x: 0, y: level(0, 0), z: 0, yaw: C.yaw, dist: C.dist.start, pitch: pitchAt(C.dist.start) };
  let vx = 0, vz = 0, travelling = false, lastW = 1, lastH = 1; // last picture size seen, for focus()
  const hold = { on: false, x: 0, z: 0, px: 0, py: 0, w: 1, h: 1 }; // the ground point an easing zoom or turn pivots on

  /** The least pitch that keeps the ground between the eye and (x, z) out of the way; the usual one where nothing is. */
  function clearPitch(x, z, yaw, dist) {
    const K = C.clear, usual = pitchAt(dist), y0 = surface(x, z), back = dist * Math.cos(usual), sin = Math.sin(yaw), cos = Math.cos(yaw); let steep = 0;
    for (let s = K.from; s <= back; s += K.step) { const rise = surface(x - sin * s, z - cos * s) - y0; if (rise > 0.5) steep = Math.max(steep, rise / s + K.over); }
    return steep ? clamp(Math.atan(steep), usual, K.most) : usual;
  }

  function pose(x, y, z, yaw, dist, out) {
    const p = Math.max(pitchAt(dist), drawn.pitch), back = dist * Math.cos(p);
    out.tx = x; out.ty = y; out.tz = z;
    out.ex = x - Math.sin(yaw) * back; out.ez = z - Math.cos(yaw) * back;
    out.ey = Math.max(y + dist * Math.sin(p), surface(out.ex, out.ez) + C.ground.clear);
    return out;
  }

  // Where a pixel meets flat ground, measured from the look point. s is `drawn` or the view itself.
  function offset(s, yaw, dist, px, py, w, h) {
    lastW = w; lastH = h;
    pose(s.x, drawn.y, s.z, yaw, dist, cam);
    const d = ray(cam, px, py, w, h, fovFor(w, h));
    const t = (drawn.y - C.ground.lift - cam.ey) / Math.min(d.y, -0.05); // a ray near the horizon must not fly off
    under.x = cam.ex + d.x * t - s.x; under.z = cam.ez + d.z * t - s.z;
    return under;
  }

  function move(s, dx, dz) { s.x = clamp(s.x + dx, -half, half); s.z = clamp(s.z + dz, -half, half); }

  // A hand on the map ends any easing: what is on screen becomes what is asked for.
  function settle() {
    view.x = drawn.x; view.z = drawn.z; view.yaw = drawn.yaw; view.dist = drawn.dist;
    vx = vz = 0; travelling = false; hold.on = false;
  }

  // Change dist and/or yaw while the ground under (px, py) stays there.
  function pivot(factor, turn, px, py, w, h, soft) {
    if (!soft) settle(); else { vx = vz = 0; travelling = false; }
    const about = px !== undefined && w > 0 && h > 0;
    let gx = 0, gz = 0;
    if (about) { const a = offset(drawn, drawn.yaw, drawn.dist, px, py, w, h); gx = drawn.x + a.x; gz = drawn.z + a.z; }
    view.dist = clamp(view.dist / factor, C.dist.min, C.dist.max);
    view.yaw += turn;
    if (soft) {
      hold.on = about;
      if (about) { hold.x = gx; hold.z = gz; hold.px = px; hold.py = py; hold.w = w; hold.h = h; }
      return;
    }
    const above = drawn.pitch - pitchAt(drawn.dist); drawn.dist = view.dist; drawn.yaw = view.yaw; drawn.pitch = pitchAt(drawn.dist) + above; // what a hill added stays; step() eases it
    if (about) pin(gx, gz, px, py, w, h);
  }

  function pin(gx, gz, px, py, w, h) {
    const b = offset(drawn, drawn.yaw, drawn.dist, px, py, w, h);
    drawn.x = clamp(gx - b.x, -half, half); drawn.z = clamp(gz - b.z, -half, half);
    view.x = drawn.x; view.z = drawn.z;
  }

  const view = {
    C, x: 0, z: 0, yaw: C.yaw, dist: C.dist.start, drawn, fovFor,
    get gliding() { return vx !== 0 || vz !== 0; },

    /** A drag of (dx, dy) pixels ending at (atX, atY): the ground that was under the finger is still under it. */
    panBy(dx, dy, w, h, atX = w / 2, atY = h / 2, soft = false) {
      if (!soft) settle(); else { vx = vz = 0; travelling = false; hold.on = false; }
      const s = soft ? view : drawn, yaw = soft ? view.yaw : drawn.yaw, dist = soft ? view.dist : drawn.dist;
      const a = offset(s, yaw, dist, atX - dx, atY - dy, w, h), ax = a.x, az = a.z;
      const b = offset(s, yaw, dist, atX, atY, w, h);
      move(s, ax - b.x, az - b.z);
      if (!soft) { view.x = drawn.x; view.z = drawn.z; }
    },
    /** factor > 1 comes closer (pinch spread now / before). The ground under (atX, atY) stays put. */
    zoomBy(factor, atX, atY, w, h, soft = false) { if (factor > 0) pivot(factor, 0, atX, atY, w, h, soft); },
    /** Positive turns the picture clockwise; give a screen point to turn about it instead of the look point. */
    turnBy(angle, atX, atY, w, h, soft = false) { pivot(1, angle, atX, atY, w, h, soft); },

    /** Carry on at the finger's speed (pixels a second) and slow down. */
    flick(vxPx, vyPx, w, h, atX = w / 2, atY = h / 2) {
      settle();
      const e = 0.01; // a hundredth of a second of finger travel turns screen speed into ground speed
      const a = offset(drawn, drawn.yaw, drawn.dist, atX, atY, w, h), ax = a.x, az = a.z;
      const b = offset(drawn, drawn.yaw, drawn.dist, atX + vxPx * e, atY + vyPx * e, w, h);
      vx = (ax - b.x) / e; vz = (az - b.z) / e;
      const speed = Math.hypot(vx, vz);
      if (speed > C.glide.max) { vx *= C.glide.max / speed; vz *= C.glide.max / speed; }
      if (speed < C.glide.min) vx = vz = 0;
    },
    stopGlide() { settle(); },

    /** The heading, near the present one, from which nothing stands between the eye and (x, z). */
    clearYaw(x, z, dist = view.dist) {
      const K = C.clear, usual = pitchAt(dist); let best = Infinity, turn = 0;
      for (let i = 0; i < K.sides; i++) {
        const t = ((i + 1) >> 1) * (i & 1 ? 1 : -1) * ((2 * Math.PI) / K.sides), yaw = view.yaw + t, sx = Math.cos(yaw) * K.wide, sz = -Math.sin(yaw) * K.wide, cost = Math.max(clearPitch(x, z, yaw, dist), clearPitch(x + sx, z + sz, yaw, dist), clearPitch(x - sx, z - sz, yaw, dist)) - usual + (Math.abs(t) / (Math.PI / 2)) * K.turnCost;
        if (cost < best - 1e-6) { best = cost; turn = t; }
      }
      return view.yaw + turn;
    },
    /** How far back the camera must be for a circle of r metres to fit in a w by h picture, HUD margins included. */
    distFor(r, w = lastW, h = lastH) {
      const up = Math.tan(rad(fovFor(w, h)) / 2), across = up * (w / Math.max(1, h));
      return clamp((r * C.fit) / Math.min(across, up), C.dist.min, C.dist.max);
    },
    /** clear: also turn to the side from which no hill stands in the way. */
    goTo(x, z, { dist = view.dist, clear = false } = {}) {
      vx = vz = 0; hold.on = false; travelling = true;
      view.x = clamp(x, -half, half); view.z = clamp(z, -half, half);
      view.dist = clamp(dist, C.dist.min, C.dist.max);
      if (clear) view.yaw = view.clearYaw(view.x, view.z, view.dist);
    },

    step(dt) {
      if (!(dt > 0)) return;
      // values set straight on the view are held to the same limits
      view.x = clamp(view.x, -half, half); view.z = clamp(view.z, -half, half);
      view.dist = clamp(view.dist, C.dist.min, C.dist.max);
      if (vx !== 0 || vz !== 0) {
        const k = C.glide.friction, run = ease(k, dt) / k, nx = drawn.x + vx * run, nz = drawn.z + vz * run;
        move(drawn, vx * run, vz * run);
        view.x = drawn.x; view.z = drawn.z;
        const slow = Math.exp(-k * dt);
        vx = drawn.x === nx ? vx * slow : 0; vz = drawn.z === nz ? vz * slow : 0; // stop dead against the edge
        if (Math.hypot(vx, vz) < C.glide.min) vx = vz = 0;
      }
      const a = ease(travelling ? C.travel : C.smooth, dt);
      const above = drawn.pitch - pitchAt(drawn.dist);
      drawn.dist += (view.dist - drawn.dist) * a;
      drawn.yaw += (view.yaw - drawn.yaw) * a;
      const usual = pitchAt(drawn.dist); drawn.pitch = usual + above + (clearPitch(drawn.x, drawn.z, drawn.yaw, drawn.dist) - usual - above) * ease(C.clear.ease, dt);
      if (hold.on) {
        pin(hold.x, hold.z, hold.px, hold.py, hold.w, hold.h);
        if (Math.abs(view.dist - drawn.dist) < 0.01 && Math.abs(view.yaw - drawn.yaw) < 0.001) hold.on = false;
      } else {
        drawn.x += (view.x - drawn.x) * a; drawn.z += (view.z - drawn.z) * a;
        if (travelling && Math.hypot(view.x - drawn.x, view.z - drawn.z) < 0.05) travelling = false;
      }
      drawn.y += (level(drawn.x, drawn.z) - drawn.y) * ease(C.ground.ease, dt);
    },

    /** Camera position (e) and the point it looks at (t), written into `out`. */
    eye(out) { return pose(drawn.x, drawn.y, drawn.z, drawn.yaw, drawn.dist, out); },

    /** A world point in CSS pixels of a w by h picture. visible: in front of the camera and inside the frame. */
    project(x, y, z, w, h, out = {}) {
      lastW = w; lastH = h;
      const c = pose(drawn.x, drawn.y, drawn.z, drawn.yaw, drawn.dist, cam), a = aim(c), tan = Math.tan(rad(fovFor(w, h)) / 2);
      const qx = x - c.ex, qy = y - c.ey, qz = z - c.ez, depth = qx * a.fx + qy * a.fy + qz * a.fz, d = Math.max(depth, C.near) * tan;
      out.x = (((qx * a.rx + qz * a.rz) / (d * (w / h)) + 1) * w) / 2;
      out.y = ((1 - (qx * a.ux + qy * a.uy + qz * a.uz) / d) * h) / 2;
      out.visible = depth > C.near && out.x >= 0 && out.x <= w && out.y >= 0 && out.y <= h;
      return out;
    },

    /** What the camera is over, for the minimap: the look point and roughly how many metres the picture spans. */
    focus() {
      over.x = drawn.x; over.z = drawn.z;
      over.r = 2 * drawn.dist * Math.tan(rad(fovFor(lastW, lastH)) / 2) * Math.max(1, lastW / lastH);
      return over;
    },
  };
  return view;
}
