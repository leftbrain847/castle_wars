// The sim moves 10 times a second and the screen draws up to 60: this fills the gap. Pure (no three), so Node can test it.
import { SIM_STEP, UNITS_LOOK } from '../config/render.js';

export const SNAP = 6; // metres in one step beyond which a slot holds someone else, or was teleported
const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.round(a / TAU);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createBlend(cap, { snap = SNAP, turnRate = UNITS_LOOK.turnRate } = {}) {
  const f = () => new Float32Array(cap), b = () => new Uint8Array(cap);
  const keep = () => ({ x: f(), y: f(), z: f(), h: f(), actT: f(), act: b(), kind: b(), side: b() });
  let prev = keep(), cur = keep(), n = 0;
  const head = f();
  const own = { n: 0, x: f(), y: f(), z: f(), h: f(), actT: f() };

  /** Call once after every sim step. */
  function take(units) {
    const old = n, was = cur;
    cur = prev; prev = was; // swap, so nothing is made per step
    n = Math.min(units.n, cap);
    for (let i = 0; i < n; i++) {
      cur.x[i] = units.x[i]; cur.y[i] = units.y[i]; cur.z[i] = units.z[i]; cur.h[i] = units.h[i];
      cur.act[i] = units.act[i]; cur.kind[i] = units.kind[i]; cur.side[i] = units.side[i];
      cur.actT[i] = units.actT ? units.actT[i] : 0;
      const dx = cur.x[i] - prev.x[i], dz = cur.z[i] - prev.z[i];
      // slots get emptied, reused and swapped: never slide one figure into another's place
      if (i >= old || cur.kind[i] !== prev.kind[i] || cur.side[i] !== prev.side[i] || dx * dx + dz * dz > snap * snap) {
        prev.x[i] = cur.x[i]; prev.y[i] = cur.y[i]; prev.z[i] = cur.z[i]; prev.h[i] = cur.h[i];
        prev.act[i] = cur.act[i]; prev.kind[i] = cur.kind[i]; prev.side[i] = cur.side[i]; prev.actT[i] = cur.actT[i];
        head[i] = wrap(cur.h[i]);
      }
    }
  }

  /** alpha: how far from the last step to the next (0..1). dt: seconds since the last draw. Fills out.x, y, z, h, actT. */
  function at(alpha, dt, out = own) {
    const a = clamp01(alpha), most = turnRate * Math.max(0, dt);
    out.actT ??= new Float32Array(cap); // made once, on the first draw
    for (let i = 0; i < n; i++) {
      out.x[i] = prev.x[i] + (cur.x[i] - prev.x[i]) * a;
      out.y[i] = prev.y[i] + (cur.y[i] - prev.y[i]) * a;
      out.z[i] = prev.z[i] + (cur.z[i] - prev.z[i]) * a;
      const want = prev.h[i] + wrap(cur.h[i] - prev.h[i]) * a, d = wrap(want - head[i]);
      head[i] = wrap(head[i] + (d > most ? most : d < -most ? -most : d));
      out.h[i] = head[i];
      // the act's clock too, or a lunge would move in ten jerks a second
      const gone = cur.actT[i] - prev.actT[i];
      out.actT[i] = cur.act[i] === prev.act[i] && gone >= 0 && gone <= SIM_STEP * 2 ? prev.actT[i] + gone * a : cur.actT[i];
    }
    out.n = n;
    return out;
  }

  return { cap, take, at, out: own };
}

/**
 * A figure's simple motion, as offsets in its own frame: x sideways, y up, z forward (metres);
 * rx leans forward (+) or back (-), ry twists, rz leans sideways (radians); fall runs 0..1 as it goes down.
 */
export function poseOf(actName, actT, t, seed, out) {
  const s = seed * 2.39996, T = actT || 0; // golden angle: neighbours never move in step
  out.x = out.y = out.z = out.rx = out.ry = out.rz = out.fall = 0;
  const bob = UNITS_LOOK.bob;
  switch (actName) {
    case 'walk': {
      const p = t * 7.5 + s;
      out.y = Math.abs(Math.sin(p)) * bob; out.rz = Math.sin(p) * 0.06; out.rx = 0.04; out.ry = Math.sin(p) * 0.05;
      break;
    }
    case 'run': {
      const p = t * 11 + s;
      out.y = Math.abs(Math.sin(p)) * bob * 1.8; out.rx = 0.22 + Math.sin(p * 2) * 0.03; out.rz = Math.sin(p) * 0.08;
      break;
    }
    case 'attack': {
      // draw back, strike fast, recover
      const c = (T / 0.9 + (seed % 7) / 23) % 1;
      const k = c < 0.35 ? -0.35 * Math.sin((c / 0.35) * Math.PI / 2) : c < 0.5 ? -0.35 + 1.35 * ((c - 0.35) / 0.15) : 1 - (c - 0.5) / 0.5;
      out.z = k * 0.45; out.rx = k * 0.32; out.ry = -k * 0.25; out.y = Math.max(0, k) * 0.03;
      break;
    }
    case 'shoot': {
      const c = (T / 1.6 + (seed % 5) / 17) % 1;
      const k = c < 0.7 ? Math.sin((c / 0.7) * Math.PI / 2) : Math.max(0, 1 - (c - 0.7) / 0.12);
      out.rx = -0.2 * k; out.z = -0.08 * k;
      break;
    }
    case 'hit': {
      const k = Math.max(0, 1 - T / 0.35);
      out.rx = -0.38 * k; out.z = -0.18 * k; out.rz = (seed & 1 ? 0.12 : -0.12) * k;
      break;
    }
    case 'fall': {
      const k = clamp01(T / UNITS_LOOK.fallSeconds), e = k * k; // speeds up like a real topple, then lies still
      out.fall = e; out.rx = -1.5 * e; out.y = 0.14 * e; out.ry = ((seed % 9) - 4) * 0.09 * e;
      break;
    }
    case 'climb': {
      const p = t * 5 + s;
      out.rx = 0.16; out.y = Math.abs(Math.sin(p)) * bob; out.x = Math.sin(p) * 0.08; out.rz = Math.sin(p) * 0.14;
      break;
    }
    case 'cheer': {
      const p = t * 6 + s;
      out.y = Math.max(0, Math.sin(p)) * bob * 3.5; out.ry = Math.sin(p * 0.5) * 0.35; out.rx = -0.08;
      break;
    }
    case 'work': {
      // swing down quickly, come up slowly
      const c = (t / 0.9 + (seed % 11) / 11) % 1, k = c < 0.25 ? c / 0.25 : 1 - (c - 0.25) / 0.75;
      out.rx = 0.42 * k; out.y = -0.05 * k;
      break;
    }
    case 'load': {
      const p = t * 2.4 + s, k = 0.5 - 0.5 * Math.cos(p);
      out.rx = 0.3 * k; out.ry = Math.sin(p * 0.5) * 0.2; out.y = -0.04 * k;
      break;
    }
    default: { // idle
      const p = t * 1.3 + s;
      out.rz = Math.sin(p) * 0.025; out.rx = Math.sin(p * 0.7) * 0.015; out.ry = Math.sin(p * 0.43) * 0.08;
    }
  }
  return out;
}
