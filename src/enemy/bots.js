// Bots that play the player's side with no screen, to find dull or impossible starts and to tune the enemy.
// A bot reads the state and answers with orders, as a player would; it never changes the state.
import { BOT, BOTS, SITE, GAME, VERDICT } from '../config/bots.js';
import { KINDS, STEP, KEEP_HP } from '../config/battle.js';
import { BUILDINGS, WALL_ORDER, RECRUITS, EXPAND, MOVE, TOWN } from '../config/town.js';
import { newGame, step } from '../sim/index.js';
import * as ground from '../map/index.js';
import { townOrder, townStep, buildOptions, crowding, expandReport } from '../town/index.js';
import { directorInit, directorStep } from './index.js';
import { ENEMY } from '../config/enemy.js';
import { random, pick } from './rng.js';

export const BOT_NAMES = Object.keys(BOTS);
const TAU = Math.PI * 2;

// ---------- choosing ground ----------

/** A stand-in for the map's own siteReport: height, water, room and safe sides, 0..1 together. */
export function roughReport(map, x, z) {
  if (map.isWater(x, z) || map.slope(x, z) > TOWN.maxSlope) return { ok: false, score: 0 };
  const flatAt = (a, b) => !map.isWater(a, b) && map.slope(a, b) <= TOWN.maxSlope;
  let flat = 0, all = 0;
  for (let dx = -SITE.flatR; dx <= SITE.flatR; dx += SITE.step) {
    for (let dz = -SITE.flatR; dz <= SITE.flatR; dz += SITE.step) {
      if (Math.hypot(dx, dz) > SITE.flatR) continue;
      all += 1;
      if (flatAt(x + dx, z + dz)) flat += 1;
    }
  }
  let around = 0, shut = 0, water = Infinity;
  for (let i = 0; i < 16; i++) {
    const sin = Math.sin((i / 16) * TAU), cos = Math.cos((i / 16) * TAU);
    around += map.height(x + sin * SITE.farR, z + cos * SITE.farR) / 16;
    if (!flatAt(x + sin * SITE.farR, z + cos * SITE.farR)) shut += 1 / 16;
    for (let d = 10; d <= SITE.waterFar; d += 10) {
      if (map.isWater(x + sin * d, z + cos * d)) { water = Math.min(water, d); break; }
    }
  }
  const height = map.height(x, z) - around;
  const room = flat / all, w = SITE.weights;
  const score = w.height * Math.max(0, Math.min(1, height / SITE.highAt))
    + w.water * Math.max(0, 1 - water / SITE.waterFar) + w.room * room + w.safe * shut;
  return { ok: room >= MOVE.minFlat, score, height, water };
}

const ranked = new WeakMap(); // map -> spots, best first

function sites(map) {
  if (ranked.has(map)) return ranked.get(map);
  const report = map.features ? ground.siteReport : roughReport; // the flat test map has no features to report on
  const spots = [...(map.sites ?? [])];
  if (!spots.length) {
    const lo = map.size * (SITE.edge - 0.5), gap = (map.size * (1 - 2 * SITE.edge)) / (SITE.grid - 1);
    for (let i = 0; i < SITE.grid; i++) for (let j = 0; j < SITE.grid; j++) spots.push({ x: lo + i * gap, z: lo + j * gap });
    for (const p of map.features?.plateaus ?? []) spots.push({ x: p.x, z: p.z });
  }
  const scored = spots.map((s) => ({ x: s.x, z: s.z, ...report(map, s.x, s.z) }))
    .filter((s) => s.ok !== false)
    .map((s) => ({ x: s.x, z: s.z, score: s.score ?? 0 }))
    .sort((a, b) => b.score - a.score || a.x - b.x || a.z - b.z);
  ranked.set(map, scored);
  return scored;
}

/** Spots to try in turn: `best`, `worst` or `random`. */
export function siteList(map, how, box) {
  const all = sites(map);
  if (how === 'worst') return all.slice(-SITE.tries).reverse();
  if (how === 'random') return Array.from({ length: Math.min(SITE.tries, all.length) }, () => pick(box, all));
  return all.slice(0, SITE.tries);
}

// ---------- what a player can see ----------

const mine = (state) => state.castles.find((c) => c.id === state.sides[0].castleId);
const outer = (castle) => castle.rings[castle.rings.length - 1];
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Middle and head count of every squad, from the figures on the field. */
function squadViews(state) {
  const u = state.units, at = new Map();
  for (let i = 0; i < u.n; i++) {
    if (!u.kind[i] || u.hp[i] <= 0) continue;
    const s = at.get(u.squad[i]) ?? at.set(u.squad[i], { x: 0, z: 0, n: 0 }).get(u.squad[i]);
    s.x += u.x[i]; s.z += u.z[i]; s.n += 1;
  }
  const views = [];
  for (const q of state.squads) {
    const s = at.get(q.id);
    if (s) views.push({ id: q.id, side: q.side, squad: q, x: s.x / s.n, z: s.z / s.n, n: s.n });
  }
  return views;
}

// ---------- remembering ----------

const orderKey = (o) => `${o.type}:${o.kind ?? o.problem ?? o.squad ?? ''}`;

function refusedNow(memory, t, order, why) {
  const key = orderKey(order);
  const times = (memory.blocked[key]?.times ?? 0) + 1;
  const wait = why === 'not_ready' ? BOT.backoffMaxS : Math.min(BOT.backoffMaxS, BOT.backoffS * 2 ** (times - 1));
  memory.blocked[key] = { times, until: t + wait };
  memory.refusals.push(t);
  if (order.type === 'flag') delete memory.sent[order.squad];
}

const blocked = (memory, t, order) => t < (memory.blocked[orderKey(order)]?.until ?? 0);

/** Reads this step's events: warnings, attacks ending, and orders that were turned down. */
function watch(memory, state) {
  for (const e of state.events) {
    if (e.type === 'attack_coming') memory.warning = { x: e.x, z: e.z, at: state.t };
    else if (e.type === 'attack_over') memory.warning = null;
    else if (e.type === 'refused' && !e.order?.side) refusedNow(memory, state.t, e.order, e.why);
  }
}

// ---------- spending ----------

const has = (castle, kind) => {
  const wall = WALL_ORDER.indexOf(kind);
  if (wall > 0) {
    const coming = (castle.town?.work ?? []).some((w) => w.kind === 'wall' && WALL_ORDER.indexOf(w.to) >= wall);
    return coming || WALL_ORDER.indexOf(outer(castle).wall) >= wall ? Infinity : 0;
  }
  return castle.buildings.filter((b) => b.kind === kind).length;
};

const poor = (row, xp) => (row.cost ?? 0) > xp;
// Out of reach only because of the price (the town's rows say why; the tests' stand-in gives a reason).
const moneyOnly = (row, xp) => poor(row, xp) && ([TOWN.why?.xp, undefined, ''].includes(row.why) || row.reason === 'xp');

/** The next thing on the plan: an order, or null when saving up or nothing is on offer. */
function nextBuild(memory, state, castle, plan, rules) {
  const rows = rules.buildOptions?.(state) ?? [];
  const xp = state.sides[0].xp;
  for (const [kind, want] of plan) {
    const row = rows.find((r) => r.kind === kind);
    if (!row || has(castle, kind) >= want) continue;
    const order = { type: 'build', castle: castle.id, kind, placed: false };
    if (blocked(memory, state.t, order)) continue;
    if (moneyOnly(row, xp)) return null;
    if (row.ok !== false && !poor(row, xp)) return { order, cost: row.cost ?? BUILDINGS[kind]?.cost ?? 0 };
  }
  return null;
}

function nextSoldiers(memory, state, mix) {
  const side = state.sides[0];
  const owned = {};
  for (const q of state.squads) if (q.side === 0) owned[q.kind] = (owned[q.kind] ?? 0) + 1;
  let best = null, bestShare = Infinity;
  for (const [kind, weight] of Object.entries(mix)) {
    if (!side.unlocked.has(kind) || !RECRUITS[kind] || blocked(memory, state.t, { type: 'recruit', kind })) continue;
    // the bot's own rng breaks ties between equally wanted kinds
    const share = ((owned[KINDS[kind].id] ?? 0) + random(memory) * 0.5) / weight;
    if (share < bestShare && KINDS[kind].cost <= side.xp) { best = kind; bestShare = share; }
  }
  return best && { order: { type: 'recruit', kind: best }, cost: KINDS[best].cost };
}

/** One purchase at most: soldiers or town, whichever is behind its share of the spending. */
function shop(memory, state, castle, style, rules) {
  memory.refusals = memory.refusals.filter((t) => state.t - t < 60);
  if (memory.refusals.length >= BOT.refusedPerMinute) return [];
  const share = memory.warning && style.warnedArmy !== undefined ? style.warnedArmy : style.army;
  const full = rules.crowding?.(castle)?.canRecruit === false;
  const soldiers = () => (share > 0 && !full && !(memory.hired >= style.most) ? nextSoldiers(memory, state, style.mix) : null);
  const town = () => nextBuild(memory, state, castle, style.plan, rules);
  const armyTurn = memory.army < share * (memory.army + memory.town + 1);
  const first = armyTurn ? soldiers() : town();
  const bought = first ?? (armyTurn ? town() : soldiers());
  if (!bought) return [];
  if (bought.order.type === 'recruit') memory.hired += 1;
  memory[bought.order.type === 'recruit' ? 'army' : 'town'] += bought.cost;
  return [bought.order];
}

/** Town trouble: pay for cheap problems, push the wall out when crowded. */
function tend(memory, state, castle, style, rules) {
  const orders = [], xp = state.sides[0].xp;
  for (const p of state.problems ?? []) {
    memory.seen[p.id] ??= state.t;
    const order = { type: 'solve', castle: castle.id, problem: p.id };
    if (state.t - memory.seen[p.id] >= style.delayS && p.cost <= xp * style.solveShare && !blocked(memory, state.t, order)) orders.push(order);
  }
  const level = rules.crowding?.(castle)?.level ?? 0;
  const r = Math.min(EXPAND.maxRing, outer(castle).r + EXPAND.suggestStep);
  const order = { type: 'expand', castle: castle.id, r };
  if (level >= style.crowded && r > outer(castle).r && !blocked(memory, state.t, order)) {
    const report = rules.expandReport?.(state, castle.id, r);
    if (!report || (report.ok && report.cost <= xp)) orders.push(order);
  }
  return orders;
}

// ---------- squads ----------

/** Where squad number `i` waits: by the gate, or facing the attack; archers a step behind. */
function post(castle, angle, i, count, rear) {
  const ring = outer(castle), p = BOT.post;
  const out = ring.wall === 'none' ? ring.r + p.out : ring.r - p.in;
  const r = Math.max(p.min, out - (rear ? p.rearBy : 0));
  const a = angle + ((i - (count - 1) / 2) * p.apart) / Math.max(r, p.apart);
  return { x: castle.x + Math.sin(a) * r, z: castle.z + Math.cos(a) * r, order: 'march' };
}

function goal(state, style, castle, view, foes) {
  if (style.meet) {
    const close = foes.filter((f) => near(f, castle) <= style.meet);
    if (close.length) {
      const f = close.reduce((a, b) => (near(a, view) <= near(b, view) ? a : b));
      return { x: f.x, z: f.z, order: 'attack' };
    }
  }
  if (!style.strong || foes.some((f) => near(f, castle) <= style.meet)) return null;
  const soldiers = state.squads.reduce((n, q) => n + (q.side === 0 ? q.n : 0), 0);
  const target = state.castles.find((c) => c.side !== 0 && c.keepHp > 0);
  return target && soldiers >= style.strong ? { x: target.x, z: target.z, order: 'attack' } : null;
}

/** One flag for each squad whose job has moved. */
function command(memory, state, castle, style) {
  if (!style.moves) return [];
  const views = squadViews(state);
  const foes = views.filter((v) => v.side !== 0);
  const own = views.filter((v) => v.side === 0 && !v.squad.broken);
  const w = memory.warning;
  const facing = style.faces && w && state.t - w.at >= style.delayS
    ? Math.atan2(w.x - castle.x, w.z - castle.z) : outer(castle).gates[0] ?? 0;
  const orders = [];
  own.forEach((view, i) => {
    const rear = view.squad.kind === KINDS.archer.id || view.squad.kind === KINDS.trebuchet.id;
    const to = goal(state, style, castle, view, foes) ?? post(castle, facing, i, own.length, rear);
    if (view.squad.flag === null && view.squad.order === 'hold') delete memory.sent[view.id]; // rallied: it lost its flag
    const last = memory.sent[view.id];
    if (last && last.order === to.order && near(last, to) <= BOT.reflag) return;
    const order = { type: 'flag', squad: view.id, x: to.x, z: to.z, order: to.order };
    if (blocked(memory, state.t, order)) return;
    memory.sent[view.id] = to;
    orders.push(order);
  });
  return orders;
}

// ---------- the bots ----------

const hash = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/**
 * { name, choose(state) -> found order | null, think(state) -> orders }. Call think after every step:
 * it listens each time and acts at most once a second. `rules` are the town's read-only questions.
 */
export function makeBot(name, { seed = 1, site = 'best', rules = {} } = {}) {
  const style = BOTS[name];
  if (!style) throw new Error(`unknown bot ${name}`);
  const memory = {
    rng: (seed ^ hash(name)) | 0, next: 0, tried: 0, spots: null, warning: null,
    army: 0, town: 0, hired: 0, blocked: {}, refusals: [], sent: {}, seen: {},
  };
  return {
    name,
    choose(state) {
      memory.spots ??= siteList(state.map, site, { rng: (seed ^ 0x51e) | 0 });
      const spot = memory.spots[memory.tried++];
      return spot ? { type: 'found', x: spot.x, z: spot.z } : null;
    },
    think(state) {
      watch(memory, state);
      const castle = mine(state);
      if (state.status !== 'play' || !castle || state.t < memory.next) return [];
      memory.next = state.t + BOT.thinkS;
      return [
        ...(style.delayS !== undefined ? tend(memory, state, castle, style, rules) : []),
        ...shop(memory, state, castle, style, rules),
        ...command(memory, state, castle, style),
      ];
    },
  };
}

// ---------- playing a game ----------

const round = (v, k = 10) => Math.round(v * k) / k;
const keepShare = (c) => Math.max(0, c.keepHp) / (c.keepMax ?? KEEP_HP);

function newRecord() {
  return {
    waves: [], open: [], squads: new Map(), xp: [], earned: 0, lowestKeep: 1, breaches: 0, lost: { us: 0, them: 0 },
    quiet: 0, longestQuiet: 0, refused: {}, enemyRefused: {}, orders: {}, castles: new Set(), taken: new Set(),
  };
}

// Seconds from the wave's first contact to `t`; null if its soldiers never got here.
const sinceContact = (wave, t) => (wave.contactS === null ? null : round(t - wave.at - wave.contactS));

function waveEvent(rec, state, e, castle) {
  if (e.type === 'attack_started') {
    const wave = {
      wave: e.wave, size: e.size, at: round(state.t), xp: 0, squads: 0,
      contactS: null, seconds: null, timedOut: false,
      lost: { us: 0, them: 0 }, lowestKeep: round(keepShare(castle), 100), breaches: 0, over: false,
    };
    rec.waves.push(wave);
    rec.open.push(wave);
  } else if (e.type === 'attack_over') {
    const i = rec.open.findIndex((w) => w.wave === e.wave);
    if (i < 0) return;
    const [wave] = rec.open.splice(i, 1);
    wave.over = true;
    wave.seconds = sinceContact(wave, state.t);
    wave.timedOut = state.t - wave.at >= ENEMY.waves.maxTime - 1;
  }
}

function readEvents(rec, state, castle) {
  for (const e of state.events) {
    const wave = rec.open[rec.open.length - 1];
    if (e.type === 'attack_started' || e.type === 'attack_over') waveEvent(rec, state, e, castle);
    else if (e.type === 'recruited' && e.side !== 0 && wave) {
      const squad = state.squads.find((q) => q.id === e.squad);
      wave.xp += KINDS[e.kind].cost;
      wave.squads += 1;
      if (squad) rec.squads.set(squad.id, { side: squad.side, wave });
    } else if (e.type === 'castle_fallen') rec.taken.add(e.castle);
    else if (e.type === 'xp' && e.side === 0) rec.earned += e.xp;
    else if (e.type === 'breach' && Math.hypot(e.x - castle.x, e.z - castle.z) <= outer(castle).r + 1) {
      rec.breaches += 1;
      for (const w of rec.open) w.breaches += 1;
    } else if (e.type === 'refused') {
      const book = e.order?.side ? rec.enemyRefused : rec.refused;
      book[e.why] = (book[e.why] ?? 0) + 1;
    }
  }
}

/** Squads that were on the field and are not any more. */
function countLosses(rec, state) {
  const living = new Set();
  for (const q of state.squads) {
    living.add(q.id);
    if (!rec.squads.has(q.id)) rec.squads.set(q.id, { side: q.side, wave: null });
  }
  for (const [id, info] of rec.squads) {
    if (living.has(id) || info.gone) continue;
    info.gone = true;
    const who = info.side === 0 ? 'us' : 'them';
    const wave = info.wave ?? rec.open[rec.open.length - 1];
    rec.lost[who] += 1;
    if (wave) wave.lost[who] += 1;
  }
}

/** Is there anything at all to spend on? */
function canSpend(state, castle, rules) {
  const { xp, unlocked } = state.sides[0];
  if ([...unlocked].some((k) => RECRUITS[k] && KINDS[k].cost <= xp)) return true;
  if ((state.problems ?? []).some((p) => p.cost <= xp)) return true;
  return (rules.buildOptions?.(state) ?? []).some((r) => r.ok !== false && !poor(r, xp));
}

function enemyNear(state, castle) {
  const u = state.units;
  for (let i = 0; i < u.n; i++) {
    if (u.kind[i] && u.side[i] !== 0 && u.hp[i] > 0 && Math.hypot(u.x[i] - castle.x, u.z[i] - castle.z) <= GAME.nearM) return true;
  }
  return false;
}

/** A wave has arrived when one of its squads is in a fight or at the keep. */
function contacts(rec, state, castle) {
  for (const q of state.squads) {
    const wave = rec.squads.get(q.id)?.wave;
    if (!wave || wave.contactS !== null) continue;
    if (q.engaged || near(q, castle) <= GAME.contactM) wave.contactS = round(state.t - wave.at);
  }
}

/** The once-a-second notes: arrivals, quiet stretches and the enemy's castles. */
function everySecond(rec, state, castle, rules) {
  contacts(rec, state, castle);
  rec.quiet = enemyNear(state, castle) || canSpend(state, castle, rules) ? 0 : rec.quiet + 1;
  rec.longestQuiet = Math.max(rec.longestQuiet, rec.quiet);
  for (const c of state.castles) {
    if (c.side === 0) continue;
    rec.castles.add(c.id);
  }
}

function note(rec, state, rules) {
  const castle = mine(state);
  readEvents(rec, state, castle);
  countLosses(rec, state);
  const share = keepShare(castle);
  if (state.t < GAME.settleS) return; // the yurt is still going up: that is no damage
  rec.lowestKeep = Math.min(rec.lowestKeep, share);
  for (const w of rec.open) w.lowestKeep = Math.min(w.lowestKeep, round(share, 100));
}

/** The real game's pieces; `systems` replaces any of them (tests pass a stand-in town). */
function wire(systems, difficulty) {
  const all = {
    makeMap: ground.makeMap, findPath: ground.findPath, townOrder, townStep,
    buildOptions, crowding, expandReport, directorInit, directorStep, ...systems,
  };
  const init = all.directorInit;
  if (difficulty && init) all.directorInit = (state) => { state.difficulty = difficulty; init(state); };
  return all;
}

function result(rec, state, extra) {
  return {
    ...extra,
    seconds: round(state.t),
    waves: rec.waves.map((w) => ({ ...w, seconds: w.seconds ?? sinceContact(w, state.t) })),
    xp: rec.xp,
    lowestKeep: round(rec.lowestKeep, 100),
    breaches: rec.breaches,
    squadsLost: rec.lost,
    longestQuiet: rec.longestQuiet,
    orders: rec.orders,
    refused: rec.refused,
    enemyRefused: rec.enemyRefused,
    enemyCastles: { seen: rec.castles.size, taken: rec.taken.size },
  };
}

/**
 * One whole game, no screen. `bot` is a name or a bot; `now` is an optional millisecond clock
 * (without it msPerStep is null, and the answer is the same every time).
 */
export function playGame({ seed = 1, bot = 'sensible', site = 'best', minutes = GAME.minutes, systems = {}, difficulty = 'normal', now, onOrders } = {}) {
  const sys = wire(systems, difficulty);
  const state = newGame({ seed, systems: sys });
  const player = typeof bot === 'string' ? makeBot(bot, { seed, site, rules: sys }) : bot;
  const extra = { seed, bot: player.name, site, difficulty, at: null };
  for (let order = player.choose(state); order && state.status === 'site'; order = state.status === 'site' && player.choose(state)) {
    step(state, STEP, [order]);
    if (state.status === 'play') extra.at = { x: round(order.x), z: round(order.z) };
  }
  const rec = newRecord();
  if (state.status === 'site') return result(rec, state, { ...extra, end: 'no_site', msPerStep: null });
  const steps = Math.round((minutes * 60) / STEP), second = Math.round(1 / STEP), sample = Math.round(GAME.sampleS / STEP);
  let spent = 0, taken = 0;
  for (; taken < steps && state.status === 'play'; taken++) {
    const orders = player.think(state);
    onOrders?.(orders, state);
    for (const o of orders) rec.orders[o.type] = (rec.orders[o.type] ?? 0) + 1;
    const from = now?.();
    step(state, STEP, orders);
    if (now) spent += now() - from;
    note(rec, state, sys);
    if (taken % second === 0) everySecond(rec, state, mine(state), sys);
    if ((taken + 1) % sample === 0) rec.xp.push({ t: round(state.t), held: Math.floor(state.sides[0].xp), earned: rec.earned });
  }
  const end = state.status === 'play' ? 'survived' : state.status;
  return result(rec, state, { ...extra, end, msPerStep: now && taken ? round(spent / taken, 1000) : null });
}

/** 'impossible' | 'hard' | 'too_easy' | 'dull' | 'fair', by the thresholds in config/bots.js. */
export function verdict(r) {
  if (r.end === 'no_site') return 'impossible';
  if (r.end === 'lost') return r.waves.length < VERDICT.earlyWave ? 'impossible' : 'hard';
  if (r.lowestKeep < VERDICT.hardKeep) return 'hard';
  const safe = r.lowestKeep >= VERDICT.dullKeep, unhurt = r.squadsLost.us === 0;
  if (safe && unhurt) return 'too_easy';
  return (safe && r.squadsLost.us < VERDICT.costly) || unhurt || r.longestQuiet > VERDICT.dullQuietS ? 'dull' : 'fair';
}
