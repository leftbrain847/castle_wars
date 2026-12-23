// Townsfolk and the caravan's carts live in the towns' own lists, not in state.units. This copies them into the same
// kind of slots the soldiers use, so one way of blending and drawing serves everybody. No three, no DOM.
export const FOLK_KINDS = ['none', 'worker', 'cart'];
export const FOLK_ACTS = ['idle', 'walk', 'walk', 'work', 'cheer']; // the poses for the town's words below
export const FOLK_ACTS_DRAWN = ['idle', 'walk', 'carry', 'hammer', 'cheer']; // the same words as the engine's townsfolk know them
const ACT_OF = { idle: 0, walk: 1, carry: 2, hammer: 3, cheer: 4 };

export function createFolk(cap = 400) {
  const slots = { n: 0, x: new Float32Array(cap), y: new Float32Array(cap), z: new Float32Array(cap), h: new Float32Array(cap), actT: new Float32Array(cap), speed: new Float32Array(cap), kind: new Uint8Array(cap), side: new Uint8Array(cap), act: new Uint8Array(cap), squad: new Int16Array(cap).fill(-1) };
  const where = new Map(), seen = new Uint8Array(cap); // a person keeps their slot for life, so nobody slides into somebody else
  const put = (key, p, kind, side, act, map) => {
    let i = where.get(key);
    if (i === undefined) { i = 0; while (i < cap && (slots.kind[i] || seen[i])) i++; if (i >= cap) return; where.set(key, i); }
    seen[i] = 1; slots.kind[i] = kind; slots.side[i] = side; slots.act[i] = act; slots.x[i] = p.x; slots.z[i] = p.z; slots.y[i] = map.height(p.x, p.z);
    slots.h[i] = p.h ?? 0; slots.actT[i] = p.actT ?? 0; slots.speed[i] = p.speed ?? 0; if (i >= slots.n) slots.n = i + 1;
  };
  return {
    slots,
    take(state) {
      seen.fill(0);
      for (const c of state.castles) for (const p of c.town?.people ?? []) put(c.id * 1e6 + p.id, p, 1, c.side, ACT_OF[p.act] ?? 0, state.map);
      const van = state.caravan, side = van && (state.castles.find((c) => c.id === van.castle)?.side ?? 0);
      if (van?.carts) for (let k = 0; k < van.carts.length; k++) if (!(van.carts[k].hp <= 0)) put(-1 - k, van.carts[k], 2, side, van.phase === 'walk' ? 1 : 0, state.map);
      for (const [key, i] of where) if (!seen[i]) { where.delete(key); slots.kind[i] = 0; }
      while (slots.n && !slots.kind[slots.n - 1]) slots.n--;
      return slots;
    },
  };
}
