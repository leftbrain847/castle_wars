// Plays the recipes in src/config/sound.js. Silent until the first touch, as phones demand; never throws if sound is missing.
import { SOUND } from '../config/sound.js';

/** How loud something is at (x, z): 1 near what you are looking at, 0 far off. */
export function loudness(x, z, focus, C = SOUND.far) {
  if (!focus || !Number.isFinite(x) || !Number.isFinite(z)) return 1;
  const d = Math.hypot(x - focus.x, z - focus.z) / Math.max(1, focus.r);
  return Math.max(0, Math.min(1, (C.none - d) / (C.none - C.full)));
}

export function createSound({ makeContext, storage = null, config = SOUND }) {
  let ctx = null, out = null, noise = null, live = 0, seed = 1;
  let on = (() => { try { return storage?.getItem(config.key) !== 'off'; } catch { return true; } })();
  const last = new Map();
  const wobble = () => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647 || 1; return (seed / 2147483647) * 2 - 1; };

  function wake() {
    if (!on) return;
    try {
      if (!ctx) {
        ctx = makeContext();
        const press = ctx.createDynamicsCompressor(); // keeps a big battle from crackling
        out = ctx.createGain(); out.gain.value = config.volume; out.connect(press); press.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = wobble();
      }
      if (ctx.state !== 'running') Promise.resolve(ctx.resume()).catch(() => {});
    } catch { ctx = null; }
  }

  function layer(l, t0, k, bend, to) {
    const t = t0 + (l.at ?? 0), end = t + l.s, g = ctx.createGain(), rise = l.rise ?? 0.003;
    const src = l.wave === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
    if (l.wave === 'noise') { src.buffer = noise; src.loop = true; src.playbackRate.value = bend; } else {
      src.type = l.wave;
      src.frequency.setValueAtTime(l.f[0] * bend, t); src.frequency.exponentialRampToValueAtTime(l.f[1] * bend, end);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(l.g * k, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, end);
    let node = src;
    if (l.pass) { const f = ctx.createBiquadFilter(); f.type = l.pass[0]; f.frequency.value = l.pass[1] * bend; f.Q.value = l.pass[2]; node.connect(f); node = f; }
    node.connect(g); g.connect(to);
    live++;
    src.onended = () => { live--; g.disconnect(); };
    if (l.wave === 'noise') src.start(t, (wobble() + 1) * 0.4); else src.start(t);
    src.stop(end + 0.02);
  }

  const sound = {
    get on() { return on; },
    get playing() { return live; },
    wake,
    close() { try { Promise.resolve(ctx?.close?.()).catch(() => {}); } catch { /* already gone */ } ctx = null; },
    set(v) { on = v; try { storage?.setItem(config.key, v ? 'on' : 'off'); } catch { /* not remembered, still works */ } if (v) wake(); else if (ctx) Promise.resolve(ctx.suspend()).catch(() => {}); },
    /** Returns true if it played. `k` is loudness 0..1, `pan` -1 left to 1 right. */
    play(name, k = 1, pan = 0) {
      const r = config.sounds[name];
      if (!r || !on || !ctx || ctx.state !== 'running' || k < config.quiet) return false;
      const now = ctx.currentTime;
      if (now - (last.get(name) ?? -Infinity) < r.gap) return false;
      if (live + r.layers.length > config.voices * (r.near ? 1 : 2)) return false; // warnings may still be heard over a full battle
      last.set(name, now);
      let to = out;
      if (pan && ctx.createStereoPanner) { to = ctx.createStereoPanner(); to.pan.value = Math.max(-1, Math.min(1, pan)); to.connect(out); }
      const bend = 1 + wobble() * (r.vary ?? 0);
      for (const l of r.layers) layer(l, now, k * (r.boost ?? 1), bend, to);
      return true;
    },
    /** One step's events. `where(x, z)` gives -1..1 across the screen. */
    hear(events, focus, where) {
      for (const e of events) {
        const r = config.sounds[e.type];
        if (r) sound.play(e.type, r.near ? loudness(e.x, e.z, focus) : 1, r.near ? where?.(e.x, e.z) ?? 0 : 0);
      }
    },
  };
  return sound;
}
