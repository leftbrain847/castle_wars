// Stand-ins for the map and the rules, just real enough to use the HUD. Not used by the game.
import { newGame, step } from '../../src/sim/index.js';
import { addSquad } from '../../src/sim/state.js';
import { STEP } from '../../src/config/battle.js';
const bump = (x, z, a, b, r) => Math.max(0, 1 - Math.hypot(x - a, z - b) / r);
export function fakeMap() {
  const height = (x, z) => 2 + 1.5 * Math.sin(x * 0.02) * Math.cos(z * 0.025) + 14 * Math.min(1, 2.2 * bump(x, z, 90, -110, 75)) + 7 * bump(x, z, -120, 90, 90) - 8 * Math.min(1, 2 * bump(x, z, -60, -70, 70)) - 7 * Math.min(1, 2 * bump(x, z, 130, 60, 55));
  return { size: 640, cell: 2, height, inside: (x, z) => Math.abs(x) <= 320 && Math.abs(z) <= 320, isWater: (x, z) => height(x, z) < -1.2, slope: (x, z) => Math.hypot(height(x + 2, z) - height(x - 2, z), height(x, z + 2) - height(x, z - 2)) / 4 };
}
export const fakeRules = {
  get ages() { return { on: !!globalThis.AGES_BENCH }; }, // set it in the console to try the ages on the bench
  buildOptions: (state) => [
    { kind: 'tent', name: 'Tent', cost: 10, ok: true, spot: 'inside' }, { kind: 'house', name: 'House', cost: 25, ok: false, reason: 'Needs a stake fence first.', spot: 'inside' },
    { kind: 'well', name: 'Well', cost: 20, ok: true, spot: 'inside' }, { kind: 'granary', name: 'Granary', cost: 35, ok: true, spot: 'inside' }, { kind: 'market', name: 'Market', cost: 50, ok: false, reason: 'Needs a stake fence first.', spot: 'inside' },
    { kind: 'barracks', name: 'Barracks', cost: 45, ok: true, spot: 'inside' }, { kind: 'workshop', name: 'Workshop', cost: 130, ok: state.sides[0].xp >= 130, reason: 'xp', spot: 'inside' },
    { kind: 'stakes', name: 'Stake fence', cost: 33, ok: true }, { kind: 'palisade', name: 'Palisade', cost: 85, ok: false, reason: 'Needs a barracks first.' }, { kind: 'moat', name: 'Moat', cost: 170, ok: false, reason: 'Needs a stone wall first.' },
  ],
  recruitOptions: () => [{ kind: 'spear', name: 'Spearmen', cost: 30, ok: true }, { kind: 'archer', name: 'Archers', cost: 45, ok: false, reason: 'Needs an archery range first.' }],
  crowding: (castle) => { const people = castle.town.crowd ?? 9; return { people, homes: 44, level: people / 44, mood: people > 43 ? 'full' : people > 34 ? 'crowded' : 'roomy', suggest: [] }; },
  expandReport: (state, id, r) => (r > 31 ? { ok: false, why: 'crooked', cost: 0 } : { ok: true, cost: r * 1.6 }),
  moveReport: (state, id, x, z) => { const c = state.castles.find((q) => q.id === id); return Math.hypot(x - c.x, z - c.z) < 60 ? { ok: false, why: 'too_close' } : { ok: true, cost: 30, back: 85 }; },
  suggestSpot: (state, castle) => ({ x: castle.x + 6, z: castle.z + 5 }),
  canPlace: (state, castle, kind, x, z) => (Math.hypot(x - castle.x, z - castle.z) < 13 ? { ok: true } : { ok: false, reason: 'outside' }),
  siteReport(map, x, z) {
    if (map.isWater(x, z)) return { ok: false, why: 'That’s open water.', score: 0 };
    if (map.slope(x, z) > 0.32) return { ok: false, why: 'Too steep to build on.', score: 0 };
    let around = 0, water = Infinity, flat = 0;
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; around += map.height(x + Math.sin(a) * 60, z + Math.cos(a) * 60) / 16; }
    for (let r = 5; r < 160 && water === Infinity; r += 5) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; if (map.isWater(x + Math.sin(a) * r, z + Math.cos(a) * r)) water = r; }
    for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const a = x + i * 5, b = z + j * 5; if (!map.isWater(a, b) && map.slope(a, b) < 0.25 && Math.abs(map.height(a, b) - map.height(x, z)) < 4) flat += 25; }
    const height = map.height(x, z) - around, ways = height > 6 ? 2 : 5;
    return { ok: true, score: Math.min(1, height / 14) * 0.5 + (water < 60 ? 0.35 : 0) + flat / 60000, height, water, room: flat, forest: 0.2, ways };
  },
};
/** A real game from the sim on the stand-in map, with an enemy band walking in once you have founded. */
export function makeFake({ map = fakeMap(), color = 'blue', foe = 'red', seed = 1, after = null, attack = true }) {
  const state = newGame({ seed, color, systems: { makeMap: () => map } });
  state.sides[1].color = foe;
  let due = 0;
  const waiting = [];
  Object.defineProperty(state, 'obey', { value: (o) => { waiting.push(o); } });
  Object.defineProperty(state, 'advance', { value(dt) {
    due = Math.min(0.5, due + dt);
    if (!waiting.length && due < STEP) return;
    const before = state.status;
    for (const o of waiting) if (o.type === 'build' && o.x !== undefined) { const c = state.castles[0]; c.buildings.push({ id: 900 + c.buildings.length, kind: o.kind, x: o.x, z: o.z, ry: 0, done: 0, hp: 1 }); state.sides[0].xp -= 20; }
    for (const o of waiting) if (o.type === 'move') { const c = state.castles[0]; state.caravan = { castle: c.id, phase: 'walk', x: c.x, z: c.z, toX: o.x, toZ: o.z, carts: [] }; }
    for (const c of state.castles) for (const b of c.buildings) b.done = Math.min(1, b.done + 0.01);
    step(state, STEP, waiting.splice(0)); after?.(state); due = Math.max(0, due - STEP);
    if (before === 'site' && state.status === 'play') {
      const c = state.castles[0];
      state.director = { nextAt: state.t + 95, size: 'small' };
      if (!attack) return;
      for (const [i, kind] of ['spear', 'sword', 'archer', 'elephant'].entries()) {
        const q = addSquad(state, { side: 1, kind, x: c.x - 40 + i * 26, z: c.z + 80, h: Math.PI });
        if (q) { q.flag = { x: c.x, z: c.z }; q.order = 'attack'; }
      }
    }
  } });
  return state;
}
