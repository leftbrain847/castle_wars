// A small flat world for town tests, until the real sim and map are here. Not a test itself.
export function fakeMap({ water = () => false, slope = () => 0, height = () => 0 } = {}) {
  return { size: 400, cell: 2, height, slope, isWater: water };
}
export function fakeState({ seed = 1, map = fakeMap(), sides = 2 } = {}) {
  let a = seed | 0;
  const rng = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cap = 64;
  return {
    v: 1, seed, t: 0, rng, status: 'play', map,
    sides: Array.from({ length: sides }, (_, id) => ({ id, color: '#2f6fde', xp: 0, isPlayer: id === 0, unlocked: new Set(), castleId: null })),
    castles: [], squads: [],
    units: { n: 0, x: new Float32Array(cap), z: new Float32Array(cap), side: new Uint8Array(cap), hp: new Float32Array(cap) },
    problems: [], caravan: null, events: [],
  };
}
export function run(state, seconds, step, dt = 0.1) {
  const seen = [];
  for (let i = 0; i < Math.round(seconds / dt); i++) { state.events.length = 0; state.t += dt; step(state, dt); seen.push(...state.events); }
  return seen;
}
export function addEnemies(state, n, x, z, side = 1) {
  const u = state.units;
  for (let i = 0; i < n; i++) { const k = u.n++; u.x[k] = x; u.z[k] = z; u.side[k] = side; u.hp[k] = 10; }
}
