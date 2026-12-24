// Enemy castles: they appear, grow by ordinary orders, hold a garrison, send raids and fall.
// Everything kept between steps lives in state.director.fort (and state.director.ruins).
import { KINDS } from '../config/battle.js';
import { BUILDINGS, EXPAND, STAGES, WALLS, WORKS } from '../config/town.js';
import { CASTLES as C, ENEMY } from '../config/enemy.js';
import { between, pick, random, weighted } from './rng.js';
import { freeSpot, rallySpot, reach } from './ground.js';
import { enemySites } from '../map/index.js';
import { placesLeft } from './waves.js';

const TAU = Math.PI * 2;

// Fills in our fields, also for a game saved before there were enemy castles.
function fortOf(state) {
  const d = state.director;
  d.ruins ??= [];
  return (d.fort ??= {
    rng: (Number(state.seed) ^ 0xca57) | 0, // own stream, so castles do not shift the wave schedule
    nextAt: Math.max(state.t, d.founded + C.first),
    founding: null, // the spot just ordered
    bad: [],        // spots that were refused
    fund: 0,        // XP that growth and garrisons may still spend
    list: [],       // one record per standing castle
  });
}

const mine = (state) => state.castles.filter((c) => c.side === state.director.side);
const castleById = (state, id) => state.castles.find((c) => c.id === id);
const outer = (castle) => Math.max(0, ...(castle.rings ?? []).map((ring) => ring.r));
const open = (map, x, z) => !map.isWater(x, z) && map.slope(x, z) <= C.site.maxSlope;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Bare camps number their stage, the town names it.
export function stageRank(castle) {
  if (typeof castle.stage === 'number') return castle.stage;
  return Math.max(0, STAGES.indexOf(castle.stage));
}

const playerRank = (state) => Math.max(0, ...state.castles.filter((c) => c.side === 0).map(stageRank));

// Can someone at `spot` walk to the player's castle?
function walkable(map, player, spot) {
  return reach(map, player).cells.some((c) => dist(c, spot) <= ENEMY.ground.cell);
}

/** Start of the director's step: what became of last step's orders, income and fallen castles. */
export function settle(state, side, player, orders, dt) {
  const fort = fortOf(state);
  arrived(state, fort);
  for (const castle of mine(state)) if (castle.keepHp <= 0) fall(state, side, player, castle, orders);
  fort.list = fort.list.filter((r) => castleById(state, r.id));
  for (const castle of mine(state)) if (!fort.list.some((r) => r.id === castle.id)) fort.list.push(record(state, castle));
  for (const r of fort.list) {
    adopt(state, fort, side, r, orders);
    judge(state, fort, r);
  }
  earnCastles(state, side, fort, dt);
}

// Castles earn their side XP; that and a share of the ordinary income is theirs to spend.
function earnCastles(state, side, fort, dt) {
  if (!fort.list.length) return;
  const d = state.director, p = ENEMY.purse, scale = ENEMY.difficultyPurse[d.difficulty];
  const base = Math.min(p.maxPerMinute, p.perMinute + (p.risePerMinute * (state.t - d.founded)) / 60);
  const own = fort.list.length * C.income;
  side.xp += (own * scale * dt) / 60;
  // More in hand than the attacks can use: the rest goes into the castles.
  const spare = side.xp - fort.fund > C.richAt ? C.richPerMinute : 0;
  fort.fund = Math.min(C.fundMax, fort.fund + ((own + base * C.share + spare) * scale * dt) / 60);
}

/** End of the director's step, after the waves have bought: a new castle, garrisons, growth. */
export function build(state, side, player, orders) {
  const fort = fortOf(state);
  appear(state, side, player, fort, orders);
  // What this step's earlier orders will cost.
  const purse = { spent: orders.reduce((sum, o) => sum + (o.type === 'recruit' ? KINDS[o.kind].cost : 0), 0) };
  purse.spare = () => Math.min(fort.fund, side.xp - purse.spent);
  purse.take = (cost) => { purse.spent += cost; fort.fund -= cost; };
  // A wave's squads are told apart by being new, so no garrison is bought while one is arriving.
  let recruiting = !state.director.pending.length;
  for (const r of fort.list) {
    const castle = castleById(state, r.id);
    if (recruiting && garrison(state, side, castle, r, purse, orders)) recruiting = false;
    grow(state, side, castle, r, purse, orders);
  }
}

function record(state, castle) {
  return { id: castle.id, plan: 0, tries: 0, fails: 0, at: state.t + C.grow.first, since: null, sent: null,
    squads: [], hired: 0, hireAt: state.t, hiring: null, paid: 0 };
}

// --- appearing ---

function appear(state, side, player, fort, orders) {
  if (state.t < fort.nextAt || fort.founding || mine(state).length >= C.max) return;
  if (state.director.waves.some((w) => w.size === 'large')) return;
  const spot = chooseSite(state, player, fort);
  if (!spot) { fort.nextAt = state.t + C.retry; return; }
  fort.founding = spot;
  orders.push({ type: 'found', side: side.id, x: spot.x, z: spot.z });
}

// The step after a founding: the castle stands, or the spot is forgotten.
function arrived(state, fort) {
  const spot = fort.founding;
  if (!spot) return;
  fort.founding = null;
  const castle = mine(state).find((c) => c.x === spot.x && c.z === spot.z);
  if (!castle) {
    fort.bad = [...fort.bad, spot].slice(-C.ruinsKept);
    fort.nextAt = state.t + C.retry;
    return;
  }
  fort.nextAt = state.t + between(fort, C.every);
  state.events.push({ type: 'enemy_castle', x: castle.x, z: castle.z, castle: castle.id });
}

function chooseSite(state, player, fort) {
  const { map } = state;
  // Never in the middle of the player's men, wherever they happen to stand.
  const free = (s) => state.squads.every((q) => q.side !== 0 || q.n === 0 || dist(q, s) >= C.site.fromSquads);
  const standing = mine(state);
  const fits = (s) => free(s) && inBand(map, player, s) && standing.every((c) => dist(c, s) >= C.site.apart) &&
    fort.bad.every((b) => dist(b, s) >= C.site.forgetNear);
  // The real map knows its own good ground, in order of merit; a bare test map may list spots or none.
  let found = map.features
    ? enemySites(map, player, mine(state)).filter((s) => free(s) && fort.bad.every((b) => dist(b, s) >= C.site.forgetNear)).slice(0, C.site.choice)
    : (map.enemySites ?? []).filter((s) => fits(s) && walkable(map, player, s));
  if (!found.length && !map.features) found = sample(map, fort, reach(map, player).cells.filter(fits));
  if (!found.length) return null;
  const low = Math.min(...found.map((s) => map.height(s.x, s.z)));
  const best = weighted(fort, found, (s) => 1 + (map.height(s.x, s.z) - low) * C.site.highPull);
  return { x: best.x, z: best.z };
}

function inBand(map, player, s) {
  const d = dist(player, s), edge = C.site.edge;
  const min = (map.min ?? -map.size / 2) + edge;
  const max = (map.max ?? (map.min ?? -map.size / 2) + map.size) - edge;
  return d >= C.site.near && d <= C.site.far && s.x >= min && s.x <= max && s.z >= min && s.z <= max;
}

// Random reachable cells whose whole starting ring is dry and gentle.
function sample(map, fort, cells) {
  const found = [];
  for (let i = 0; i < C.site.samples * 4 && found.length < C.site.samples && cells.length; i++) {
    const s = pick(fort, cells);
    if (roomy(map, s)) found.push(s);
  }
  return found;
}

export function roomy(map, { x, z }) {
  if (!open(map, x, z)) return false;
  for (const r of [C.site.clear / 2, C.site.clear]) {
    for (let i = 0; i < 8; i++) {
      if (!open(map, x + Math.sin((i / 8) * TAU) * r, z + Math.cos((i / 8) * TAU) * r)) return false;
    }
  }
  return true;
}

// --- garrison ---

// The step after a recruit: the new squad is ours, and is told to hold where it stands.
function adopt(state, fort, side, r, orders) {
  r.squads = r.squads.filter((id) => state.squads.some((s) => s.id === id)); // the sim drops emptied squads
  const want = r.hiring;
  if (!want) return;
  r.hiring = null;
  const squad = state.squads.find((s) => s.side === side.id && s.kind === KINDS[want.kind].id && !want.known.includes(s.id));
  if (!squad) { fort.fund += KINDS[want.kind].cost; return; } // refused: back in the budget
  r.squads.push(squad.id);
  orders.push({ type: 'flag', side: side.id, squad: squad.id, x: want.x, z: want.z, order: 'march' });
}

function garrison(state, side, castle, r, purse, orders) {
  const G = C.garrison, W = ENEMY.waves;
  if (r.squads.length >= G.squads || state.t < r.hireAt || placesLeft(state, side) <= orders.filter((o) => o.type === 'recruit').length) return false;
  if (state.squads.filter((s) => s.side !== 0).length >= W.squadsAlive) return false;
  const kinds = G.kinds.filter((kind) => side.unlocked.has(kind));
  const kind = kinds[r.hired % kinds.length];
  if (!kind || KINDS[kind].cost > purse.spare()) return false;
  if (enemySoldiers(state) + KINDS[kind].squad > W.soldiersAlive) return false; // counted last: it is the slow part
  const spot = post(state.map, castle, r.squads.length);
  r.hireAt = state.t + G.every;
  r.hired += 1;
  r.hiring = { kind, x: spot.x, z: spot.z, known: state.squads.map((s) => s.id) };
  purse.take(KINDS[kind].cost);
  orders.push({ type: 'recruit', side: side.id, kind, x: spot.x, z: spot.z });
  return true;
}

function enemySoldiers(state) {
  const u = state.units;
  let count = 0;
  for (let i = 0; i < u.n; i++) if (u.hp[i] > 0 && u.side[i] !== 0) count += 1;
  return count;
}

function post(map, castle, slot) {
  const angle = (slot / C.garrison.squads) * TAU;
  const out = outer(castle) + C.garrison.out;
  const x = castle.x + Math.sin(angle) * out, z = castle.z + Math.cos(angle) * out;
  return map.isWater(x, z) ? { x: castle.x, z: castle.z } : { x, z };
}

// --- growth ---

// What the town would change if it accepted an order.
function shape(castle) {
  return JSON.stringify([
    (castle.buildings ?? []).map((b) => b.id),
    (castle.town?.work ?? []).map((w) => w.kind),
    (castle.rings ?? []).map((ring) => [ring.r, ring.wall]),
    castle.moat, castle.crocs,
  ]);
}

function judge(state, fort, r) {
  if (r.sent === null) return;
  const refused = shape(castleById(state, r.id)) === r.sent;
  r.sent = null;
  if (!refused) {
    r.tries = 0;
    r.fails = 0;
    r.plan += 1;
    return;
  }
  fort.fund += r.paid;
  r.tries += 1;
  r.fails += 1;
  r.at = state.t + Math.min(C.grow.maxWait, C.grow.retry * 2 ** (r.fails - 1));
  if (r.tries >= C.grow.tries) { r.tries = 0; r.plan += 1; }
}

// What the town will charge, from its own table. It does the charging; this only judges what can be spared.
export function price(item, castle) {
  const around = TAU * (outer(castle) + (item.step ?? 0));
  if (item.kind === 'expand') return EXPAND.costPerM * around;
  const wall = WALLS[item.kind], work = WORKS[item.kind];
  if (wall) return wall.costPerM * around;
  if (work) return work.cost ?? work.costPerM * around;
  return BUILDINGS[item.kind].cost;
}

// Skips what the town would refuse for want of a building or a better wall.
function lacks(castle, kind) {
  const { needs = [] } = BUILDINGS[kind] ?? WALLS[kind] ?? {};
  return needs.some((n) => (n.startsWith('stage:')
    ? STAGES.indexOf(n.slice(6)) > stageRank(castle)
    : BUILDINGS[n] && !(castle.buildings ?? []).some((b) => b.kind === n && b.done >= 1)));
}

// The next thing in the plan that would not take this castle past the player's.
function nextItem(state, castle, r) {
  const { plan } = C.grow, limit = playerRank(state);
  for (let i = 0; i < plan.length; i++) {
    const item = plan[r.plan % plan.length];
    const raise = C.raises[item.kind];
    if ((!raise || STAGES.indexOf(raise) <= limit) && !lacks(castle, item.kind)) return item;
    r.plan += 1;
  }
  return null;
}

function grow(state, side, castle, r, purse, orders) {
  // A game with no town wired has bare camps that cannot grow.
  if (state.systems && !state.systems.townOrder) return;
  if (state.t < r.at) return;
  const item = nextItem(state, castle, r);
  if (!item) return;
  const cost = price(item, castle);
  if (cost > purse.spare()) {
    r.since ??= state.t;
    if (state.t - r.since >= C.grow.patience) { r.plan += 1; r.since = null; }
    return;
  }
  r.since = null;
  r.at = state.t + C.grow.every;
  r.sent = shape(castle);
  r.paid = cost;
  purse.take(cost);
  orders.push(item.kind === 'expand'
    ? { type: 'expand', side: side.id, castle: castle.id, r: outer(castle) + item.step }
    : { type: 'build', side: side.id, castle: castle.id, kind: item.kind, placed: false });
}

// --- raids ---

/** After a warning: a small wave may set out from a castle. The warning then points there. */
export function raid(state, player) {
  const d = state.director, coming = d.coming;
  if (!coming || coming.raid !== undefined) return;
  coming.raid = 0;
  if (coming.size !== 'small') return;
  const castles = mine(state).filter((c) => walkable(state.map, player, c));
  const fort = fortOf(state);
  if (!castles.length || random(fort) >= C.raid.chance) return;
  const castle = pick(fort, castles);
  coming.raid = castle.id;
  coming.edge = coming.points;
  coming.points = [gathering(state.map, player, castle)];
  const warning = state.events.find((e) => e.type === 'attack_coming');
  if (warning) Object.assign(warning, coming.points[0]);
}

// Reachable ground beside the castle, on the player's side of it.
function gathering(map, player, castle) {
  const d = dist(player, castle) || 1, out = outer(castle) + C.raid.out;
  const ideal = { x: castle.x + ((player.x - castle.x) / d) * out, z: castle.z + ((player.z - castle.z) / d) * out };
  return freeSpot(reach(map, player).cells, ideal, []);
}

/** A large wave has mustered: some of each garrison marches with it, from its own side. */
export function join(state, side, player, orders) {
  const wave = state.director.waves[state.director.waves.length - 1];
  if (wave.size !== 'large') return;
  const taken = [];
  for (const r of fortOf(state).list) {
    if (!walkable(state.map, player, castleById(state, r.id))) continue;
    for (const id of r.squads.splice(0, C.raid.join)) {
      const squad = state.squads.find((s) => s.id === id);
      const from = { x: squad.x, z: squad.z };
      const rear = ENEMY.rearKinds.some((kind) => KINDS[kind].id === squad.kind);
      const rally = rallySpot(state.map, player, from, { slot: 0, count: 1, rear }, taken);
      wave.squads.push({ id, from, rally, px: from.x, pz: from.z, fell: false });
      orders.push({ type: 'flag', side: side.id, squad: id, x: rally.x, z: rally.z, order: 'march' });
    }
  }
}

// --- the fall ---

function fall(state, side, player, castle, orders) {
  const d = state.director, fort = fortOf(state), J = C.jackpot;
  const winner = state.sides.find((s) => s.isPlayer);
  const loot = Math.max(0, side.xp * J.purseShare);
  const jackpot = J.base + J.perStage * stageRank(castle) + loot;
  side.xp -= loot;
  winner.xp += jackpot;
  const { id, x, z, stage } = castle;
  state.events.push({ type: 'castle_fallen', castle: id, x, z, side: castle.side, jackpot });
  d.ruins = [...d.ruins, { x, z, stage, r: outer(castle), t: state.t }].slice(-C.ruinsKept);
  state.castles.splice(state.castles.indexOf(castle), 1);
  if (side.castleId === id) side.castleId = mine(state)[0]?.id ?? null;
  if (d.coming?.raid === id) {
    d.coming.points = d.coming.edge;
    d.coming.raid = 0;
  }
  sally(state, fort, side, player, fort.list.find((r) => r.id === id), orders);
  fort.list = fort.list.filter((r) => r.id !== id);
}

// The garrison has nothing left to guard: it goes for the player's castle.
function sally(state, fort, side, player, r, orders) {
  if (!r) return;
  adopt(state, fort, side, r, orders);
  for (const squad of r.squads) {
    orders.push({ type: 'flag', side: side.id, squad, x: player.x, z: player.z, order: 'attack' });
  }
}
