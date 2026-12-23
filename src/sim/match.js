// Headless fights and sieges for balance reports. Pure and deterministic.
// Side 0 is always `a` (or the garrison), side 1 is `b` (or the attackers).
import { newGame, step } from './index.js';
import { addCastle, addSquad, isAlive } from './state.js';
import { makeRng } from './rng.js';
import {
  STEP, CAMP_RADIUS, FLAT_MAP, FORM_ASPECT, KINDS, KIND_BY_ID,
} from '../config/battle.js';

export const MATCH = Object.freeze({
  gap: 40,        // metres between the two front ranks, or from the wall to the attackers
  maxS: 180,      // sim seconds before a fight is a stalemate
  lineWidth: 60,  // a longer line of squads wraps into a rank behind
  squadGap: 2,
  rankDepth: 12,
  jitter: 1,      // metres a seed may shift each squad, so seeds differ
  jitterSalt: 0x5f3759df,
});

const NO_LANES = Object.freeze({ townOrder: null, townStep: null, directorInit: null, directorStep: null });

/** Level dry ground, so a fight measures the units and not the land. */
function flatMap({ size = FLAT_MAP.size } = {}) {
  const points = (size / FLAT_MAP.cell + 1) ** 2;
  const zero = () => 0;
  return {
    size, cell: FLAT_MAP.cell, h: new Float32Array(points), water: new Uint8Array(points),
    forest: new Uint8Array(points), kinds: new Uint8Array(points), sites: [{ x: 0, z: 0 }],
    height: zero, slope: zero, isWater: () => false,
    inside: (x, z) => Math.abs(x) <= size / 2 && Math.abs(z) <= size / 2,
  };
}

// `map`: { flat: true, size } (default), or { flat: false } for the game's own map.
function blankGame(seed, map = {}, systems = {}) {
  const ground = map.flat === false ? {} : { makeMap: () => flatMap(map), findPath: null };
  const state = newGame({ seed, systems: { ...NO_LANES, ...ground, ...systems } });
  state.status = 'play';
  return state;
}

/** Cuts a roster into squads no bigger than the kind's own squad size. */
function squadsOf(roster) {
  const out = [];
  for (const { kind, count } of roster) {
    const stats = Object.hasOwn(KINDS, kind) ? KINDS[kind] : null;
    if (!stats?.squad) throw new Error(`unknown kind ${kind}`);
    if (!Number.isInteger(count) || count < 0) throw new Error(`bad count for ${kind}: ${count}`);
    for (let left = count; left > 0; left -= stats.squad) {
      const n = Math.min(left, stats.squad);
      out.push({ kind, count: n, width: Math.ceil(Math.sqrt(n * FORM_ASPECT)) * stats.spacing });
    }
  }
  return out;
}

function ranksOf(squads) {
  const ranks = [];
  let width = Infinity;
  for (const squad of squads) {
    if (width + MATCH.squadGap + squad.width > MATCH.lineWidth) {
      ranks.push([]);
      width = -MATCH.squadGap;
    }
    ranks.at(-1).push(squad);
    width += MATCH.squadGap + squad.width;
  }
  return ranks;
}

/**
 * Lines a roster up `dist` metres from the origin toward `angle`, facing back at it.
 * Jitter is in the side's own frame, so swapping ends is an exact half turn.
 */
function place(state, side, roster, { dist, angle, rng }) {
  const dx = Math.sin(angle);
  const dz = Math.cos(angle);
  const made = [];
  ranksOf(squadsOf(roster)).forEach((rank, r) => {
    const total = rank.reduce((sum, q) => sum + q.width, 0) + MATCH.squadGap * (rank.length - 1);
    let across = -total / 2;
    for (const { kind, count, width } of rank) {
      const lat = across + width / 2 + rng.range(-MATCH.jitter, MATCH.jitter);
      const out = dist + r * MATCH.rankDepth + rng.range(-MATCH.jitter, MATCH.jitter);
      across += width + MATCH.squadGap;
      const x = dx * out + dz * lat;
      const z = dz * out - dx * lat;
      const squad = addSquad(state, { side, kind, count, x, z, h: angle + Math.PI });
      if (!squad || squad.n !== count) throw new Error('too many units for the field');
      made.push(squad);
    }
  });
  return made;
}

function centreOf(squads) {
  let x = 0;
  let z = 0;
  let n = 0;
  for (const q of squads) {
    x += q.x * q.n;
    z += q.z * q.n;
    n += q.n;
  }
  return n ? { x: x / n, z: z / n } : { x: 0, z: 0 };
}

function attack(squads, at) {
  for (const squad of squads) {
    squad.flag = { x: at.x, z: at.z };
    squad.order = 'attack';
  }
}

const jitterRng = (seed) => makeRng((seed ^ MATCH.jitterSalt) >>> 0);

export function setUpFight({ seed = 1, a, b, gap = MATCH.gap, mirror = false, map, systems } = {}) {
  const state = blankGame(seed, map, systems);
  const rng = jitterRng(seed);
  const first = place(state, 0, a, { dist: gap / 2, angle: mirror ? 0 : Math.PI, rng });
  const second = place(state, 1, b, { dist: gap / 2, angle: mirror ? Math.PI : 0, rng });
  const firstAt = centreOf(first);
  attack(first, centreOf(second));
  attack(second, firstAt);
  return state;
}

/** `angle` is where the attack comes from; the default is opposite the gate at 0. */
export function setUpSiege({
  seed = 1, wall = 'none', garrison = [], attackers = [], gap = MATCH.gap,
  r = CAMP_RADIUS, angle = Math.PI, map, systems,
} = {}) {
  const state = blankGame(seed, map, systems);
  const castle = addCastle(state, { side: 0, x: 0, z: 0, r, wall });
  state.sides[0].castleId = castle.id;
  const rng = jitterRng(seed);
  place(state, 0, garrison, { dist: 0, angle: angle + Math.PI, rng }).forEach((q) => { q.h = angle; });
  attack(place(state, 1, attackers, { dist: r + gap, angle, rng }), castle);
  return state;
}

/** Living units of each side, by kind id, and their hit points. */
function census(state) {
  const u = state.units;
  const sides = [0, 1].map(() => ({ n: 0, hp: 0, kinds: new Array(KIND_BY_ID.length).fill(0) }));
  for (let i = 0; i < u.n; i++) {
    const side = sides[u.side[i]];
    if (!side || !isAlive(u, i)) continue;
    side.n++;
    side.hp += u.hp[i];
    side.kinds[u.kind[i]]++;
  }
  return sides;
}

/**
 * Steps until a side is beaten or time is up. A side with a castle is beaten only when its keep falls.
 * `xp[s]` is what side s's kills are worth by KINDS[kind].xp. `end` is 'wiped', 'keep' or 'time'.
 */
export function runFight(state, { maxS = MATCH.maxS } = {}) {
  const start = census(state);
  const startHp = start.map((s) => s.kinds.reduce((sum, n, id) => sum + n * KIND_BY_ID[id].hp, 0));
  const castle = state.castles.find((c) => c.id === state.sides[0].castleId);
  const steps = Math.round(maxS / STEP);
  let now = start;
  let taken = 0;
  let breachAt = null;
  let winner = null;
  let end = 'time';
  for (;;) {
    if (castle && castle.keepHp <= 0) {
      [winner, end] = [1, 'keep'];
      break;
    }
    const beaten = [!castle && now[0].n === 0, now[1].n === 0];
    if (beaten[0] || beaten[1]) {
      winner = beaten[0] && beaten[1] ? null : beaten[0] ? 1 : 0;
      end = 'wiped';
      break;
    }
    if (taken >= steps) break;
    step(state, STEP);
    taken++;
    if (breachAt === null && state.events.some((e) => e.type === 'breach')) breachAt = taken * STEP;
    now = census(state);
  }
  const lostKinds = start.map((s, side) => s.kinds.map((n, id) => Math.max(0, n - now[side].kinds[id])));
  const worth = (kinds) => kinds.reduce((sum, n, id) => sum + n * KIND_BY_ID[id].xp, 0);
  return {
    winner,
    end,
    seconds: Math.round(taken * STEP * 10) / 10,
    breachAt: breachAt === null ? null : Math.round(breachAt * 10) / 10,
    alive: now.map((s) => s.n),
    lost: lostKinds.map((kinds) => kinds.reduce((sum, n) => sum + n, 0)),
    xp: [worth(lostKinds[1]), worth(lostKinds[0])],
    hpLeft: now.map((s, side) => (startHp[side] ? s.hp / startHp[side] : 0)),
  };
}

/** Every seed from both ends. `seeds` is a list, or how many (1, 2, ...). */
export function tally(spec, seeds = 3) {
  const list = Array.isArray(seeds) ? seeds : Array.from({ length: seeds }, (_, i) => i + 1);
  const wins = [0, 0];
  let seconds = 0;
  let stalemates = 0;
  let fights = 0;
  for (const seed of list) {
    for (const mirror of [false, true]) {
      const result = runFight(setUpFight({ ...spec, seed, mirror }), { maxS: spec.maxS });
      if (result.winner !== null) wins[result.winner]++;
      if (result.end === 'time') stalemates++;
      seconds += result.seconds;
      fights++;
    }
  }
  return {
    fights,
    win: wins.map((w) => (fights ? w / fights : 0)),
    seconds: fights ? seconds / fights : 0,
    stalemates,
  };
}
