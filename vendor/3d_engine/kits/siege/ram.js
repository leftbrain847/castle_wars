// A covered battering ram: a wheeled shed with a steep roof of thick, curled hides, open sides, and a heavy log with a big
// ram's head hung on ropes from the ridge. The log swings as a pendulum on two equal ropes, so it stays level and the ropes
// stay on it. The head stands well out past the roof even at rest.
// Data and arithmetic only (no three.js): see src/beast_rig.js for how a kind is drawn. Metres, front (where it hits) +z.
import { SIEGE_SHADE } from './shade_data.js';
export const RAM = {
  length: 6, sill: { x: 1.28, y: 0.72 }, eave: { x: 1.55, y: 2.3 }, ridge: 3.66, roof: 5.0,   // m
  posts: { z: 2.38, top: { x: 1.32, y: 2.34 }, snap: 1.5 },                        // snap: the height they break at
  log: { y: 1.3, r: 0.4, back: -2.0, front: 3.05 },
  hang: { z: 1.45, top: 3.36, rope: 0.055 },                                        // the two ropes: where they hang from the ridge beam
  wheel: { r: 0.54, x: 1.57, z: 1.85 },
  shields: { z: [-1.75, 1.75], r: 0.34, y: 1.98 },
  hides: { rows: 3, cols: 5, thick: 0.055 },
  swing: { back: 0.56, forward: 0.56, drawn: 1.65, loose: 1.95 },                 // rad, rad, s: fully drawn back, s: let go
  hit: 2.34,                                                                    // s into `swing`: the head is furthest forward
  acts: { ready: { seconds: 3, loop: true, fade: 0.3 }, swing: { seconds: 3.4, loop: true, fade: 0.2 }, roll: { seconds: 1, loop: true, fade: 0.4 }, wreck: { seconds: 2.2, fade: 0 } },
};
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (k, a, b) => ease((k - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;

/** The joiner's parts the siege engines share, on a shapePen at a detail level: bevelled boards near, plain ones further off. */
export function siegeTimber(pen, level) {
  const near = level === 0, far = level === 2;
  const board = (s, x, y, z, w, h, d, o = {}) => pen.board(s, '#fff', x, y, z, w, h, d, { corners: near, ...o, b: near ? o.b ?? 0.025 : 0 });
  /** A squared timber from a to b (w across x, h the other way). */
  const beam = (s, p, q, w, h, o = {}) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), rx = Math.acos(d[1] / L), ry = Math.hypot(d[0], d[2]) < 1e-6 ? 0 : Math.atan2(d[0], d[2]); pen.turn((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, ry, 0, () => board(s, 0, 0, 0, w, L + (o.over ?? 0), h, { rx, long: 1, k: o.k })); };
  /** A bolt head standing out along 'x', '-x', 'y', 'z' or '-z'. Near only. */
  const bolt = (s, x, y, z, way, r = 0.04) => { if (near) pen.turned(s, '#fff', x, y, z, [[r, 0], [r * 0.75, r * 0.7], [0, r * 0.9]], { seg: 6, ...{ x: { rz: -Math.PI / 2 }, '-x': { rz: Math.PI / 2 }, y: {}, z: { rx: Math.PI / 2 }, '-z': { rx: -Math.PI / 2 } }[way] }); };
  /** A plank wheel with an iron tyre and hub, its axle along x, on side s (+1 or -1). */
  const wheel = (joint, x, r, z, s, w = 0.15) => {
    pen.turned(`${joint}:wood`, '#fff', x - w / 2, r, z, [[0, 0], [r - 0.03, 0], [r - 0.03, w], [0, w]], { seg: near ? 14 : far ? 7 : 10, rz: -Math.PI / 2 });
    if (far) return;
    pen.turned(`${joint}:iron`, '#fff', x - w / 2 - 0.005, r, z, [[r - 0.055, -0.004], [r, 0.012], [r, w - 0.002], [r - 0.055, w + 0.014]], { seg: near ? 14 : 9, rz: -Math.PI / 2 });
    pen.turned(`${joint}:iron`, '#fff', x + s * (w / 2 - 0.005), r, z, [[0.13, 0], [0.11, 0.07], [0.055, 0.09], [0, 0.095]], { seg: near ? 6 : 4, rz: -s * Math.PI / 2 });
    if (near) for (const e of [-0.19, 0.19]) board(`${joint}:wood_dark`, x + s * (w / 2 + 0.006), r, z + e, 0.035, Math.sqrt(r * r - e * e) * 1.75, 0.09, { b: 0 });
  };
  /** The jagged end of a snapped timber at (x, y, z): points up or down (way +1, -1) its length. They lie inside the timber until it parts. */
  const splinters = (s, x, y, z, way, axis = 'y', size = 1) => {
    if (!near) return;
    for (const [u, v, h] of [[-0.055, -0.05, 0.34], [0.05, -0.02, 0.22], [0, 0.055, 0.28]]) {
      const a = u * size, b = v * size, at = axis === 'y' ? [x + a, y, z + b] : axis === 'x' ? [x, y + a, z + b] : [x + a, y + b, z];
      pen.turned(s, '#fff', ...at, [[0.05 * size, 0], [0, h * 0.8 * Math.max(size, 0.7)]], { seg: 4, ...(axis === 'y' ? { rx: way > 0 ? 0 : Math.PI } : axis === 'x' ? { rz: way > 0 ? -Math.PI / 2 : Math.PI / 2 } : { rx: way > 0 ? Math.PI / 2 : -Math.PI / 2 }) });
    }
  };
  return { near, far, board, beam, bolt, wheel, splinters };
}

const R = RAM, L = R.hang.top - (R.log.y + R.log.r);
const JOINTS = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'chassis', parent: 'root', at: [0, R.sill.y, 0] },
  { name: 'ridge', parent: 'chassis', at: [0, R.ridge, 0] },
  // the upper halves of the posts and the plate they carry, each side in a front and a back piece, so it can snap
  { name: 'left', parent: 'chassis', at: [R.sill.x, R.posts.snap, 1.2] }, { name: 'left_back', parent: 'chassis', at: [R.sill.x, R.posts.snap, -1.2] },
  { name: 'right', parent: 'chassis', at: [-R.sill.x, R.posts.snap, 0] },
  { name: 'roof_left', parent: 'chassis', at: [R.eave.x, R.eave.y, 0] }, { name: 'roof_right', parent: 'chassis', at: [-R.eave.x, R.eave.y, 0] },
  { name: 'log', parent: 'root', at: [0, R.log.y, 0] },
  { name: 'rope_front', parent: 'root', at: [0, 0, 0] }, { name: 'rope_back', parent: 'root', at: [0, 0, 0] },
  { name: 'wheels_front', parent: 'root', at: [0, R.wheel.r, R.wheel.z] }, { name: 'wheels_back', parent: 'root', at: [0, R.wheel.r, -R.wheel.z] },
  { name: 'wheel_off', parent: 'root', at: [R.wheel.x, R.wheel.r, R.wheel.z] },          // front left: the one that comes off
];
const ID = Object.fromEntries(JOINTS.map((j, i) => [j.name, i]));

/** The ropes' angle from hanging straight, `t` seconds into one blow: forward is positive. */
export function ramSwing(t, T = RAM) {
  const S = T.swing;
  if (t <= S.drawn) return -S.back * ease(t / S.drawn);
  if (t <= S.loose) return -S.back - 0.012 * Math.sin(((t - S.drawn) / (S.loose - S.drawn)) * Math.PI * 4);   // the crew straining to hold it
  if (t <= T.hit) { const k = (t - S.loose) / (T.hit - S.loose); return -S.back + (S.back + S.forward) * k * k; }
  const u = t - T.hit, D = T.acts.swing.seconds - T.hit; return S.forward * Math.cos(u * 6) * (1 - ease(u / D));
}
/** Put the log at rope angle a, raised or dropped by dy, then hang both ropes from where the ridge beam is now. */
function hang(J, a, dy = 0, roll = 0, dx = 0, dz = 0) {
  J.move(ID.log, dx, L * (1 - Math.cos(a)) + dy, L * Math.sin(a) + dz); J.turn(ID.log, 0, 0, roll);
  J.solve(0, ID.log);
  for (const [n, z] of [['rope_front', R.hang.z], ['rope_back', -R.hang.z]]) {
    const p = J.point(ID.ridge, 0, R.hang.top, z, A), q = J.point(ID.log, 0, R.log.y + R.log.r, z, B); J.span(ID[n], q[0], q[1], q[2], p[0], p[1], p[2]); // from the log up, so it never points straight down
  }
}
const A = [0, 0, 0], B = [0, 0, 0];
const POSE = {
  ready(J, c) { hang(J, 0.018 * Math.sin((c.t / R.acts.ready.seconds) * TAU)); },
  swing(J, c) {
    const D = R.acts.swing.seconds, t = c.t % D, u = t - R.hit, a = ramSwing(t);
    // the shed leans back on its wheels as the log is hauled, lurches after it, and is thrown back off the wall
    let z = -0.07 * part(t, 0, R.swing.drawn) * (1 - part(t, R.swing.loose, R.hit)), pitch = 0, lift = 0;
    if (u > 0) {
      const fade = 1 - ease(u / (D - R.hit)), j = Math.sin(u * 17) * Math.exp(-u * 3.6) * fade;
      z -= 0.36 * j; pitch = -0.055 * j; lift = 0.1 * Math.abs(Math.sin(u * 17)) * Math.exp(-u * 4) * fade;
      J.turn(ID.roof_left, 0, 0, 0.09 * j); J.turn(ID.roof_right, 0, 0, -0.09 * j); J.turn(ID.ridge, 0, 0, 0.02 * j);
    }
    J.turn(ID.chassis, pitch); J.move(ID.chassis, 0, lift, z);
    for (const w of [ID.wheels_front, ID.wheels_back, ID.wheel_off]) J.move(w, 0, 0, z);
    hang(J, a, lift, 0, 0, z);
  },
  roll(J, c) { const b = Math.sin(c.dist * 4.3); J.turn(ID.chassis, 0.004 * b, 0, 0.006 * Math.sin(c.dist * 2.9)); hang(J, 0.06 * Math.sin(c.dist * 2.1)); },
  // the left side goes: its posts snap, its roof slides off to the ground, the near wheel flies; the right side stays up, leaning
  wreck(J, c) {
    const f = Math.min(1, c.t / 1.0) ** 2, f2 = Math.min(1, Math.max(0, c.t - 0.15) / 1.0) ** 2;
    const set = c.t > 1.15 && c.t < 2.2 ? Math.sin((c.t - 1.15) * 20) * Math.exp(-(c.t - 1.15) * 6) * 0.05 * (1 - part(c.t, 1.8, 2.2)) : 0;
    const fall = Math.min(1, c.t / 0.9) ** 2, down = Math.min(1, Math.max(0, (c.t - 0.12) / 0.6)) ** 2;
    J.turn(ID.chassis, 0.04 * fall, 0.03 * fall, -0.085 * fall); J.move(ID.chassis, 0, -0.1 * fall, 0);
    J.turn(ID.left, 0.3 * f, 0.12 * f, -1.75 * f + set); J.move(ID.left, 0.42 * f, -0.62 * f, 0.2 * f);
    J.turn(ID.left_back, -0.2 * f2, -0.3 * f2, -1.45 * f2 - set); J.move(ID.left_back, 0.5 * f2, -0.75 * f2, -0.3 * f2);
    J.turn(ID.right, 0.03 * f, 0, -0.2 * f + set * 0.5);
    J.turn(ID.roof_left, 0.06 * f, 0.09 * f, -0.14 * f - set); J.move(ID.roof_left, 0.78 * f, -1.78 * f, 0.1 * f);
    J.turn(ID.roof_right, -0.03 * f, -0.03 * f, -0.4 * f + set); J.move(ID.roof_right, 0.5 * f, -0.58 * f, -0.1 * f);
    J.turn(ID.ridge, 0.05 * fall, 0.06 * fall, -0.5 * fall + set); J.move(ID.ridge, 0.38 * fall, -1.12 * fall, 0);
    hang(J, 0.1 * part(c.t, 0, 1.2), lerp(0, R.log.r + 0.04 - R.log.y, down), 0.5 * down, -0.1 * down);
    const w = Math.min(1, c.t / 0.9), o = w * w, tip = (Math.PI / 2) * o;                       // over onto its inner face, clear of the shed
    J.turn(ID.wheel_off, 0, 0, tip); J.move(ID.wheel_off, 1.75 * w, (0.1 - R.wheel.r) * o + 0.5 * Math.sin(w * Math.PI), 0.9 * w);
  },
};

function draw(pen, level) {
  const { near, far, board, beam, bolt, wheel, splinters } = siegeTimber(pen, level), T = R, sx = T.sill.x, sy = T.sill.y, H = T.length / 2, P = T.posts, E = T.eave;
  // the chassis: two sills, cross timbers, two axles
  for (const s of [-1, 1]) {
    board('chassis:wood', s * sx, sy, 0.02 * s, 0.28, 0.3, T.length - 0.1);
    if (!far) for (const z of [-2.6, 2.6]) { board('chassis:iron', s * sx, sy, z, 0.31, 0.33, 0.09, { b: 0.01 }); bolt('chassis:iron', s * (sx + 0.155), sy, z, s > 0 ? 'x' : '-x'); }
  }
  if (!far) for (const z of [-2.82, -0.95, 0.95, 2.82]) board('chassis:wood_dark', 0, sy - 0.05, z, sx * 2 + 0.34, 0.17, 0.2);
  for (const [n, z] of [['wheels_front', T.wheel.z], ['wheels_back', -T.wheel.z]]) {
    if (!far) pen.rod(`${n}:wood_dark`, '#fff', [-T.wheel.x, T.wheel.r, z], [T.wheel.x - 0.1, T.wheel.r, z], 0.085, { seg: near ? 8 : 5 });
    for (const s of [-1, 1]) wheel(s > 0 && z > 0 ? 'wheel_off' : n, s * T.wheel.x, T.wheel.r, z, s, 0.19);
  }
  // each side: three posts in two halves (stumps on the sill, the rest snaps away), the plate they carry, braces
  for (const s of [-1, 1]) {
    const upper = (z) => (s < 0 ? 'right' : z >= 0 ? 'left' : 'left_back'), x = (y) => s * lerp(sx, P.top.x, (y - sy - 0.08) / (P.top.y - sy - 0.08));
    for (const z of far ? [-P.z, P.z] : [-P.z, 0, P.z]) {
      if (far) { beam(`${upper(z)}:wood`, [s * sx, sy + 0.08, z], [s * P.top.x, P.top.y, z], 0.23, 0.25); continue; }
      beam('chassis:wood', [s * sx, sy + 0.08, z], [x(P.snap), P.snap, z], 0.23, 0.25, { over: 0.05 });
      beam(`${upper(z)}:wood`, [x(P.snap), P.snap, z], [s * P.top.x, P.top.y, z], 0.23, 0.25, { over: 0.05 });
      splinters('chassis:wood_pale', x(P.snap), P.snap, z, 1); splinters(`${upper(z)}:wood_pale`, x(P.snap), P.snap, z, -1);
    }
    for (const e of s > 0 ? [1, -1] : [0]) {
      const half = T.length / 2 - 0.08, j = upper(e < 0 ? -1 : 0), z = e * half / 2;
      board(`${j}:wood_pale`, s * P.top.x, P.top.y, z, 0.22, 0.2, e ? half : half * 2, { k: 0.95 });
      if (e) { splinters(`${j}:wood_pale`, s * P.top.x, P.top.y, e * 0.02, -e, 'z'); }
    }
    if (far) continue;
    for (const e of [-1, 1]) {
      beam('chassis:wood_dark', [s * (sx + 0.01), sy + 0.1, e * (P.z - 0.72)], [x(P.snap - 0.1), P.snap - 0.1, e * (P.z - 0.04)], 0.13, 0.14);
      beam(`${upper(e)}:wood_dark`, [x(P.snap + 0.06), P.snap + 0.06, e * 0.06], [s * P.top.x, P.top.y - 0.08, e * 0.7], 0.13, 0.14);
    }
    for (const z of [-P.z, 0, P.z]) {
      bolt(`${upper(z)}:iron`, s * (P.top.x + 0.115), P.top.y, z, s > 0 ? 'x' : '-x', 0.055);
      if (near) { board('chassis:iron', s * (sx + 0.012), sy + 0.26, z, 0.27, 0.13, 0.28, { b: 0.008, corners: false }); bolt('chassis:iron', s * (sx + 0.15), sy + 0.26, z, s > 0 ? 'x' : '-x'); }
    }
  }
  // the gables: tie beams, king posts and the ridge beam the log hangs from
  for (const e of far ? [] : [-1, 1]) {
    const z = e * P.z;
    board('ridge:wood', 0, P.top.y + 0.04, z, P.top.x * 2 + 0.2, 0.16, 0.16);
    beam('ridge:wood_dark', [0, P.top.y + 0.1, z], [0, T.ridge - 0.25, z], 0.15, 0.15);
  }
  board('ridge:wood_dark', 0, T.ridge - 0.19, 0.04, 0.22, 0.24, T.roof + 0.4);
  if (!far) for (const z of [-T.hang.z, T.hang.z]) {
    pen.turned('ridge:rope', '#fff', 0, T.hang.top + 0.11, z, [[0.14, -0.07], [0.18, 0], [0.14, 0.07]], { seg: near ? 10 : 6, rx: Math.PI / 2 });
  }
  // the roof: a plank backing on rafters, rows of thick hides whose lower edges curl up, barge boards, a ridge cap
  const rise = T.ridge - E.y, slope = Math.hypot(E.x, rise), tilt = Math.atan2(rise, E.x), Hd = T.hides;
  for (const [n, s] of [['roof_left', 1], ['roof_right', -1]]) {
    const at = (v, out, z) => [s * (E.x * (1 - v) + out * Math.sin(tilt)), E.y + rise * v + out * Math.cos(tilt), z]; // v up the slope, out from it
    const mid = at(0.5, 0, 0);
    board(`${n}:wood_dark`, mid[0], mid[1], 0, slope, 0.09, T.roof - 0.1, { rz: -s * tilt, long: 2 });
    if (!far) {
      for (const z of [-P.z, P.z]) beam(`${n}:wood`, at(-0.05, -0.11, z), at(0.97, -0.11, z), 0.18, 0.17);
      const rows = Hd.rows, cols = near ? Hd.cols : 3, w = T.roof / cols;
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        // one tone, a little lighter or darker from hide to hide
        const shade = ['#ffffff', '#ececec', '#f7f7f7', '#e4e4e4'][(q * 3 + r * 2 + (s > 0 ? 0 : 1)) % 4];
        const z0 = -T.roof / 2 + q * w + (r % 2 ? 0.06 : -0.04), wide = w + 0.03, v0 = r / rows - 0.02 - pen.R() * 0.03, v1 = Math.min(1, (r + 1) / rows + 0.07);
        const hem = [pen.R(), pen.R(), pen.R(), pen.R()], lift = 0.085 + pen.R() * 0.012 + (q % 2) * 0.01;
        // across: k 0..1; up the hide: 0 the curled lip, 1/2 where it turns down, 1 tucked under the row above
        const spot = (k, j, under) => { const i = Math.min(2, Math.floor(k * 3)), h = lerp(hem[i], hem[i + 1], k * 3 - i), low = v0 - h * 0.075, v = j === 0 ? low : j === 1 ? low + 0.075 : v1, out = (j === 0 ? lift + 0.105 : j === 1 ? lift + 0.01 : lift - 0.045) - (under ? Hd.thick : 0); return at(v, out, z0 + k * wide); };
        const along = (u) => (s > 0 ? 1 - u : u), nu = near ? 3 : 1;
        pen.sheet(`${n}:hide`, shade, (u, v) => { const k = along(u), a = spot(k, v <= 0.5 ? 0 : 1), b = spot(k, v <= 0.5 ? 1 : 2), t = v <= 0.5 ? v * 2 : v * 2 - 1; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }, { nu, nv: 2, one: true });
        pen.sheet(`${n}:hide`, '#9a9a9a', (u, v) => { const k = along(u), a = spot(k, 0, true), b = spot(k, 0); return [lerp(a[0], b[0], v), lerp(a[1], b[1], v), lerp(a[2], b[2], v)]; }, { nu, nv: 1, one: true });
      }
      for (const z of [-T.roof / 2, T.roof / 2]) beam(`${n}:wood`, at(-0.04, 0.09, z), at(0.99, 0.09, z), 0.12, 0.13);
      const c = at(1, 0.15, 0); board(`${n}:team`, c[0] + s * 0.17, c[1] - 0.16, 0, 0.56, 0.11, T.roof + 0.28, { rz: -s * tilt, long: 2 });
    } else {
      const p = at(0.5, 0.08, 0); board(`${n}:hide`, p[0], p[1], 0, slope * 0.96, 0.08, T.roof + 0.04, { rz: -s * tilt, long: 2 });
      const c = at(0.93, 0.14, 0); board(`${n}:team`, c[0], c[1], 0, 0.45, 0.1, T.roof + 0.2, { rz: -s * tilt, long: 2 });
    }
    // shields hung along the eave, in the side's own colour
    const S = T.shields;
    if (far) for (const z of S.z.slice(-1)) board(`${n}:team`, s * (E.x + 0.13), S.y, z, 0.1, S.r * 1.8, S.r * 1.8);
    for (const z of far ? [] : S.z) {
      const x = s * (E.x + 0.13);
      pen.turned(`${n}:team`, '#fff', x - s * 0.04, S.y, z, near ? [[0, 0], [S.r, 0], [S.r, 0.05], [S.r * 0.6, 0.11], [0, 0.135]] : [[0, 0], [S.r, 0.04], [0, 0.135]], { seg: near ? 10 : 8, rz: -s * Math.PI / 2 });
      pen.turned(`${n}:iron`, '#fff', x + s * 0.08, S.y, z, [[0.1, 0], [0.075, 0.055], [0, 0.075]], { seg: near ? 6 : 4, rz: -s * Math.PI / 2 });
    }
  }
  // the log, bound in iron, with the ram's head on its front end
  const G = T.log, len = G.front - G.back, f = G.front, y = G.y;
  pen.turned('log:wood', '#fff', 0, y, G.back, [[0, 0], [G.r * 0.9, 0], [G.r, 0.1], [G.r * 0.97, len], [0, len]], { seg: near ? 12 : far ? 5 : 8, rx: Math.PI / 2 });
  if (!far) for (const z of [G.back + 0.2, -T.hang.z - 0.17, -T.hang.z + 0.17, T.hang.z - 0.17, T.hang.z + 0.17, f - 0.3]) pen.turned('log:iron', '#fff', 0, y, z, [[G.r, -0.065], [G.r + 0.03, -0.045], [G.r + 0.03, 0.045], [G.r, 0.065]], { seg: near ? 10 : 7, rx: Math.PI / 2 });
  if (near) for (const z of [-T.hang.z, T.hang.z]) pen.turned('log:rope', '#fff', 0, y, z, [[G.r, -0.09], [G.r + 0.045, 0], [G.r, 0.09]], { seg: 10, rx: Math.PI / 2 });
  if (far) {
    board('log:team', 0, y + 0.08, f + 0.45, 0.95, 1.05, 0.9); board('log:team', 0, y - 0.12, f + 1.05, 0.6, 0.55, 0.5);
    for (const s of [-1, 1]) board('log:wood_pale', s * 0.66, y + 0.16, f + 0.4, 0.36, 0.72, 0.72);
    return;
  }
  pen.turned('log:iron', '#fff', 0, y, f - 0.1, [[G.r + 0.04, 0], [G.r + 0.09, 0.12], [G.r + 0.02, 0.26]], { seg: near ? 12 : 8, rx: Math.PI / 2 });
  pen.cushion('log:team', '#fff', 0, y + 0.1, f + 0.46, 0.96, 1.04, 0.92, { seg: near ? 14 : 9, e: 0.6, ey: 0.75 });                 // skull
  pen.cushion('log:team', '#fff', 0, y - 0.14, f + 0.96, 0.62, 0.62, 0.74, { seg: near ? 12 : 8, e: 0.55, ey: 0.75, rx: 0.3 });     // muzzle
  board('log:iron', 0, y + 0.43, f + 0.86, 0.3, 0.46, 0.13, { rx: -0.8, b: 0.04 });                                                 // brow plate
  board('log:iron', 0, y - 0.38, f + 1.2, 0.34, 0.05, 0.14, { rx: 0.3, b: 0.01 });                                                  // mouth
  for (const s of [-1, 1]) {
    pen.cushion('log:iron', '#fff', s * 0.4, y + 0.2, f + 0.84, 0.15, 0.13, 0.15, { seg: near ? 8 : 5, e: 1, ey: 1 });             // eyes
    if (near) { pen.cushion('log:iron', '#fff', s * 0.14, y - 0.14, f + 1.33, 0.11, 0.09, 0.07, { seg: 6, e: 1, ey: 1 }); bolt('log:iron', s * 0.12, y + 0.56, f + 0.78, 'y', 0.05); }
    // horns: from the crown, back, down and round to point forward again, thick and ridged
    const n = near ? 11 : 7, p = (k) => { const a = 1.5 + k * 4.65, r = 0.46 - 0.2 * k; return [s * (0.3 + 0.48 * Math.sqrt(k)), y + 0.17 + r * Math.sin(a), f + 0.42 + r * Math.cos(a)]; }, rad = (k) => 0.19 - 0.15 * k;
    for (let i = 0; i < n; i++) pen.rod(i % 3 === 2 ? 'log:wood' : 'log:wood_pale', '#fff', p(i / n), p((i + 1.1) / n), rad(i / n), { r1: rad((i + 1) / n), seg: near ? 8 : 5, open: i > 0 && i < n - 1 });
  }
}

function drawRopes(pen, level) {
  for (const n of ['rope_front', 'rope_back']) pen.rod(`${n}:rope`, '#fff', [0, 0, 0], [0, 1, 0], level === 2 ? 0.06 : R.hang.rope, { seg: level === 0 ? 7 : 4 });
}

export const ram = {
  fixed: ['root', 'chassis', 'ridge', 'left', 'left_back', 'right', 'roof_left', 'roof_right'], shade: SIEGE_SHADE.ram,
  name: 'ram', radius: 4.6, seed: 5, joints: JOINTS, acts: RAM.acts,
  draw(pen, level) { draw(pen, level); drawRopes(pen, level); },
  anchors: {
    head: { joint: 'log', at: [0, R.log.y - 0.14, R.log.front + 1.34] },
    ...Object.fromEntries([1.7, 0, -1.7].flatMap((z, i) => [[`crew_${i * 2 + 1}`, { joint: 'root', at: [0.7, 0, z] }], [`crew_${i * 2 + 2}`, { joint: 'root', at: [-0.7, 0, z] }]])),
  },
  pose(J, c) {
    POSE[c.act](J, c);
    if (c.act !== 'wreck') { const w = (c.dist + J.p[ID.wheels_back * 8 + 6]) / R.wheel.r; J.turn(ID.wheels_front, w); J.turn(ID.wheels_back, w); J.turn(ID.wheel_off, w); }
  },
};
