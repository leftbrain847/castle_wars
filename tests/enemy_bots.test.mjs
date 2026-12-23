// The balance bots: deterministic, honest (orders only, only what a player could do) and well behaved.
import { test } from 'node:test';
import assert from 'node:assert';
import { BOT_NAMES, makeBot, playGame, siteList, verdict } from '../src/enemy/bots.js';
import { BOT } from '../src/config/bots.js';
import { KINDS } from '../src/config/battle.js';
import { BUILDINGS, RECRUITS, WALLS } from '../src/config/town.js';
import { save } from '../src/sim/index.js';
import { makeMap as realMap, findPath } from '../src/map/index.js';
import { makeMap as flatMap, findPath as straight } from '../src/sim/flat_map.js';
import { townOrder } from '../src/town/index.js';

// ---- a tiny stand-in town: building always works for the price and unlocks its recruits ----

const outer = (c) => c.rings.at(-1);
const priceOf = (castle, kind) => BUILDINGS[kind]?.cost ?? Math.ceil(WALLS[kind].costPerM * 2 * Math.PI * outer(castle).r);

function buildOptions(state) {
  const castle = state.castles.find((c) => c.id === state.sides[0].castleId);
  return [...Object.keys(BUILDINGS), 'stakes', 'palisade', 'stone'].map((kind) => {
    const cost = priceOf(castle, kind);
    return { kind, cost, ok: cost <= state.sides[0].xp, reason: cost <= state.sides[0].xp ? undefined : 'xp' };
  });
}

function fakeTown(state, order, sideId) {
  if (order.type === 'found') return townOrder(state, order, sideId); // founding is the real one
  const side = state.sides.find((s) => s.id === sideId);
  const castle = state.castles.find((c) => c.id === side.castleId);
  if (order.type === 'recruit') {
    const { cost, squad } = KINDS[order.kind];
    if (!side.unlocked.has(order.kind) || side.xp < cost) return { ok: false, reason: 'xp' };
    side.xp -= cost;
    return { ok: true, kind: order.kind, count: squad, x: castle.x, z: castle.z + 4 };
  }
  if (order.type !== 'build') return { ok: false, reason: 'not_ready' };
  const cost = priceOf(castle, order.kind);
  if (side.xp < cost) return { ok: false, reason: 'xp' };
  side.xp -= cost;
  if (WALLS[order.kind]) Object.assign(outer(castle), { wall: order.kind, hp: WALLS[order.kind].hp * 24, segs: undefined });
  else {
    castle.buildings.push({ id: 100 + castle.buildings.length, kind: order.kind, x: castle.x, z: castle.z, done: 1, hp: BUILDINGS[order.kind].hp });
    for (const [kind, r] of Object.entries(RECRUITS)) if (r.from === order.kind) side.unlocked.add(kind);
  }
  return { ok: true };
}

const stand = { townOrder: fakeTown, townStep: null, buildOptions, crowding: () => ({ level: 0 }) };
const flat = { ...stand, makeMap: flatMap, findPath: straight };
const made = new Map();
const cachedMap = (seed) => made.get(seed) ?? made.set(seed, realMap(seed)).get(seed);

// ---- tests ----

test('the same seed and bot play the same game', () => {
  const play = () => playGame({ seed: 7, bot: 'sensible', minutes: 6, systems: flat });
  const first = play();
  assert.ok(first.orders.build > 0 && first.orders.recruit > 0 && first.orders.flag > 0, JSON.stringify(first.orders));
  assert.deepEqual(play(), first);
  assert.deepEqual(JSON.parse(JSON.stringify(first)), first, 'plain data');
});

test('bots send only what a player could, and never touch the state', () => {
  for (const name of BOT_NAMES) {
    const seen = new Set();
    let thinks = 0;
    const bot = makeBot(name, { seed: 3, rules: flat });
    const watched = {
      ...bot,
      think(state) {
        const before = thinks++ % 97 === 0 ? save(state) : null;
        const orders = bot.think(state);
        if (before) assert.equal(save(state), before, `${name} changed the state`);
        for (const o of orders) {
          seen.add(o.type);
          assert.equal(o.side, undefined, 'a bot only speaks for the player');
          if (o.type === 'flag') assert.equal(state.squads.find((q) => q.id === o.squad)?.side, 0);
          else if (o.type === 'recruit') {
            assert.ok(state.sides[0].unlocked.has(o.kind) && KINDS[o.kind].cost <= state.sides[0].xp, `${name} ${o.kind}`);
          } else if (o.type === 'build') {
            const castle = state.castles.find((c) => c.id === o.castle);
            assert.ok(buildOptions(state, castle).find((r) => r.kind === o.kind)?.ok, `${name} ${o.kind}`);
            assert.equal(o.placed, false);
          } else assert.fail(`${name} sent ${o.type}`);
        }
        return orders;
      },
    };
    const r = playGame({ seed: 3, bot: watched, minutes: 6, systems: flat });
    assert.deepEqual(r.refused, {}, name);
    if (name === 'idle') assert.equal(seen.size, 0);
    else assert.ok(seen.has('build'), `${name} built nothing`);
  }
});

test('a bot pays for cheap town trouble after its delay, and expands when crowded', () => {
  const castle = { id: 1, x: 0, z: 0, buildings: [], rings: [{ r: 15, wall: 'none', gates: [0] }] };
  const state = {
    t: 0, status: 'play', events: [], squads: [], castles: [castle], units: { n: 0 },
    sides: [{ id: 0, xp: 100, castleId: 1, unlocked: new Set() }], problems: [{ id: 5, cost: 20 }, { id: 6, cost: 80 }],
  };
  const bot = makeBot('sensible', { rules: { crowding: () => ({ level: 0.9 }) } });
  assert.deepEqual(bot.think(state).map((o) => o.type), ['expand']);
  state.t = 10;
  const orders = bot.think(state);
  assert.deepEqual(orders.map((o) => [o.type, o.problem ?? o.r]), [['solve', 5], ['expand', 25]]);
  state.events = orders.map((order) => ({ type: 'refused', order, why: 'not_ready' }));
  state.t = 20;
  assert.deepEqual(bot.think(state), [], 'refused orders wait');
});

test('a town that refuses everything is not nagged', () => {
  const stubborn = (state, order, sideId) => {
    if (order.type !== 'found') return { ok: false, reason: 'no_room' };
    const done = townOrder(state, order, sideId);
    for (const kind of Object.keys(RECRUITS)) state.sides[0].unlocked.add(kind);
    return done;
  };
  for (const name of BOT_NAMES) {
    const r = playGame({ seed: 2, bot: name, minutes: 6, systems: { ...flat, townOrder: stubborn } });
    const refused = Object.values(r.refused).reduce((a, b) => a + b, 0);
    assert.ok(refused <= (BOT.refusedPerMinute + 2) * (r.seconds / 60 + 1), `${name}: ${refused} refused`);
  }
});

test('every bot founds on real maps', () => {
  for (let seed = 1; seed <= 8; seed++) {
    for (const name of BOT_NAMES) {
      const r = playGame({ seed, bot: name, minutes: 1 / 600, systems: { ...stand, makeMap: cachedMap, findPath } });
      assert.ok(r.end !== 'no_site' && r.at, `${name} seed ${seed}`);
    }
  }
});

test('the three kinds of start are different ground', () => {
  const map = cachedMap(1);
  const [best] = siteList(map, 'best');
  const [worst] = siteList(map, 'worst');
  assert.ok(best.score > worst.score);
  assert.deepEqual(siteList(map, 'random', { rng: 4 }), siteList(map, 'random', { rng: 4 }));
});

// On the flat stand-in ground. On the real map some seeds survive: see scripts/bot_report.mjs.
test('doing nothing loses within 20 minutes on normal', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const r = playGame({ seed, bot: 'idle', minutes: 20, systems: flat });
    assert.equal(r.end, 'lost', `seed ${seed}`);
    assert.ok(r.waves.length >= 1 && r.waves[0].contactS > 0 && r.waves[0].xp > 0);
  }
});

test('verdicts on made-up games', () => {
  const game = (over) => ({ end: 'survived', waves: Array(8).fill({}), lowestKeep: 0.6, squadsLost: { us: 2, them: 9 }, longestQuiet: 40, ...over });
  assert.equal(verdict(game({})), 'fair');
  assert.equal(verdict(game({ end: 'lost', waves: [{}, {}, {}] })), 'impossible');
  assert.equal(verdict(game({ end: 'no_site' })), 'impossible');
  assert.equal(verdict(game({ end: 'lost' })), 'hard');
  assert.equal(verdict(game({ lowestKeep: 0.2 })), 'hard');
  assert.equal(verdict(game({ lowestKeep: 0.95, squadsLost: { us: 0, them: 4 } })), 'too_easy');
  assert.equal(verdict(game({ lowestKeep: 0.95 })), 'dull');
  assert.equal(verdict(game({ squadsLost: { us: 0, them: 4 } })), 'dull');
  assert.equal(verdict(game({ longestQuiet: 140 })), 'dull');
});

test('a keep that was never touched is not dull if the fighting cost squads', () => {
  const r = { end: 'survived', waves: Array(8).fill({}), lowestKeep: 1, squadsLost: { us: 8, them: 20 }, longestQuiet: 40 };
  assert.equal(verdict(r), 'fair');
});
