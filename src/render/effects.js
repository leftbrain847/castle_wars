// What a battle throws about: arrows, stones, dust, smoke, chips and splashes, drawn by the engine's battle effects.
// The sim's events (docs/interfaces.md, Battle events) are turned into them here; config EFFECTS says how big.
import { createBeastFx } from '../../vendor/3d_engine/beast_fx.js';
import { EFFECTS, LIGHT, SIM_STEP, teamColor } from '../config/render.js';

const ARROW = 1, STONE = 2, BOLT = 3; // the sim's shot kinds; 0 is an empty slot

export function createEffects({ map, sides }) {
  const [sx, sy, sz] = LIGHT.sunFrom;
  const fx = createBeastFx({ sides: sides.map((s) => teamColor(s.color)), ...EFFECTS.engine, light: { sun: [sx * 100, sy * 100, sz * 100], sunColor: LIGHT.sun } });
  let sinceFeet = 0, dice = 1; const next = () => { dice = (Math.imul(dice, 1103515245) + 12345) >>> 0; return dice / 4294967296; }; // our own dice, for looks only
  const at = { size: 1, amount: 1, kind: 'earth', power: 1, groundY: 0 };
  return {
    group: fx.group, fx,
    /** Call for every event of every sim step. */
    event(e) {
      const E = EFFECTS.events[e.type]; if (!E || !Number.isFinite(e.x) || !Number.isFinite(e.z)) return;
      const y = map.height(e.x, e.z);
      if (E.chips && map.isWater(e.x, e.z)) { at.size = E.size; fx.splash(e.x, map.water?.level ?? y, e.z, at); return; }
      if (E.dust) { at.size = E.size; at.amount = E.dust; fx.dust(e.x, y, e.z, at); }
      if (E.smoke) { at.size = E.size; at.amount = E.smoke; fx.smoke(e.x, y + (E.up ?? 1), e.z, at); }
      if (E.chips) { at.kind = E.chips; at.power = E.power ?? 1; at.groundY = y; fx.impact(e.x, y + (E.up ?? 0.3), e.z, at); }
    },
    /** One of everything, thrown behind the title, so the first clash of the game finds its shaders ready. It has faded by the time anyone looks. */
    prime(x, z) { const y = map.height(x, z); for (const kind of ['stone', 'wood', 'earth']) { at.kind = kind; at.power = 1; at.size = 0.5; at.groundY = y; fx.impact(x, y + 1, z, at); } at.amount = 1; fx.dust(x, y, z, at); fx.smoke(x, y, z, at); fx.splash(x, y, z, at); fx.trail(x, y, z, at); fx.shots.stuck(x, y - 3, z, 0, -1, 0.2, 0); },
    /** alpha: how far from the last sim step to the next. units: the sim's; a few running feet raise dust. */
    update(shots, alpha, dt, units) {
      const S = fx.shots, ahead = Math.max(0, Math.min(1, alpha)) * SIM_STEP, n = shots?.n ?? 0; S.begin();
      for (let i = 0; i < n; i++) {
        const k = shots.kind[i]; if (!k) continue; const vx = shots.vx[i], vy = shots.vy[i], vz = shots.vz[i], x = shots.x[i] + vx * ahead, y = shots.y[i] + vy * ahead, z = shots.z[i] + vz * ahead;
        if (k === STONE) { S.stone(x, y, z, shots.side[i], EFFECTS.stone, x + z); at.size = EFFECTS.trail; if (next() < dt * EFFECTS.trailsPerS) fx.trail(x, y, z, at); }
        else if (k === ARROW || k === BOLT) S.arrow(x, y, z, vx, vy, vz, shots.side[i]);
      }
      S.end();
      sinceFeet += dt; const F = EFFECTS.feet;
      if (units && units.n && sinceFeet > F.everyS) { sinceFeet = 0; for (let k = 0; k < F.tries; k++) { const i = Math.floor(next() * units.n); if (units.kind[i] && units.hp[i] > 0 && units.speed[i] > F.fromSpeed) { at.size = F.size; at.amount = F.amount; fx.dust(units.x[i], units.y[i], units.z[i], at); } } }
      fx.update(dt);
    },
    dispose() { fx.dispose(); },
  };
}
