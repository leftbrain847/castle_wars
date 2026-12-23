// Stand-ins for the map and the rules, just real enough to use the HUD. Not used by the game.
const bump = (x, z, a, b, r) => Math.max(0, 1 - Math.hypot(x - a, z - b) / r);
export function fakeMap() {
  const height = (x, z) => 2 + 1.5 * Math.sin(x * 0.02) * Math.cos(z * 0.025) + 14 * Math.min(1, 2.2 * bump(x, z, 90, -110, 75)) + 7 * bump(x, z, -120, 90, 90) - 8 * Math.min(1, 2 * bump(x, z, -60, -70, 70)) - 7 * Math.min(1, 2 * bump(x, z, 130, 60, 55));
  return { size: 640, cell: 2, height, isWater: (x, z) => height(x, z) < -1.2, slope: (x, z) => Math.hypot(height(x + 2, z) - height(x - 2, z), height(x, z + 2) - height(x, z - 2)) / 4 };
}
export const fakeRules = {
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
export function makeFake({ color = 'blue', foe = 'red', seed = 1 }) {
  const state = {
    v: 1, seed, t: 0, status: 'site', map: fakeMap(), events: [], squads: [], castles: [], problems: [], caravan: null, director: {},
    sides: [{ id: 0, color, xp: 140, isPlayer: true, castleId: null }, { id: 1, color: foe, xp: 0 }],
  };
  Object.defineProperty(state, 'obey', { value: (o) => { if (o.type === 'found') state.status = 'play'; } });
  return state;
}
