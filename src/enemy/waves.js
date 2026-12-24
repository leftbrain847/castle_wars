// The life of a wave: warned, mustered, marched to a rally point, sent in, over.
// Everything kept between steps lives in state.director.
import { KINDS } from '../config/battle.js';
import { ENEMY } from '../config/enemy.js';
import { between, pick, random } from './rng.js';
import { cheapestCost, shop } from './purse.js';
import { armyLimit, squadsOf } from '../sim/army.js';
import { freeSpot, nearest, rallySpot, rampTop, reach, uneven } from './ground.js';

const W = ENEMY.waves;
export const sizeOf = (wave) => (wave % W.largeEvery === 0 ? 'large' : 'small');

// Enemy squads out in the field. Those guarding a castle at home do not take up an attack's places.
function alive(state) {
  const u = state.units, home = new Set((state.director.fort?.list ?? []).flatMap((r) => r.squads));
  let soldiers = 0;
  for (let i = 0; i < u.n; i++) if (u.hp[i] > 0 && u.side[i] !== 0 && !home.has(u.squad[i])) soldiers += 1;
  const squads = state.squads.filter((s) => s.side !== 0 && !home.has(s.id) && headCount(u, s.id) > 0).length;
  return { soldiers, squads };
}

function headCount(u, id) {
  let count = 0;
  for (let i = 0; i < u.n; i++) if (u.squad[i] === id && u.hp[i] > 0) count += 1;
  return count;
}

// The sim holds every side to the same number of squads, guards at home included.
// (That is the sim's rule, so a state with no sim behind it, as in some tests, has none.)
export const placesLeft = (state, side) => (state.systems ? armyLimit(state, side.id) - squadsOf(state, side.id) : Infinity);

function canRaise(state, side, kinds) {
  if (side.xp < cheapestCost(kinds, side.unlocked)) return false;
  const living = alive(state);
  return living.squads < W.squadsAlive && living.soldiers < W.soldiersAlive && placesLeft(state, side) > 0;
}

// Warns ahead of the next attack, but only once it is able to pay for one.
// `d.nextAt` is pushed back while it cannot, so the screen always shows a time still to come.
export function warn(state, side, castle, kinds) {
  const d = state.director, wave = d.wave + 1, size = d.size;
  if (d.coming || state.t < d.nextAt - W.warn[size]) return;
  if (stillFighting(d, state.t) || !canRaise(state, side, kinds)) { d.nextAt = state.t + W.retry + W.warn[size]; return; }
  d.nextAt = Math.max(d.nextAt, state.t + W.warn[size]);
  d.coming = { wave, size, points: musterPoints(d, state.map, castle, wave, size) };
  const { x, z } = d.coming.points[0];
  state.events.push({ type: 'attack_coming', x, z, size, wave, inSeconds: d.nextAt - state.t });
}

// One attack at a time: the next waits for the last to be beaten, but not for ever,
// so a siege that drags on does not keep the player safe from the rest.
function stillFighting(d, now) {
  const last = d.waves[d.waves.length - 1];
  return !!last && now - last.began < W.waitForLast;
}

function musterPoints(d, map, castle, wave, size) {
  const { edge } = reach(map, castle);
  const first = pick(d, nearest(edge, W.nearShare));
  const points = [{ x: first.x, z: first.z }];
  const split = size === 'large' && wave >= W.splitFrom && random(d) < W.splitChance;
  const others = split ? edge.filter((s) => s.side !== first.side) : [];
  if (others.length) {
    const second = pick(d, nearest(others, W.nearShare));
    points.push({ x: second.x, z: second.z });
  }
  return points;
}

export function muster(state, side, castle, kinds, orders) {
  const d = state.director, coming = d.coming;
  if (!coming || state.t < d.nextAt) return;
  const list = canRaise(state, side, kinds) ? buyWave(state, side, castle, kinds, coming) : [];
  if (!list.length) { d.nextAt = state.t + W.retry; return; }
  d.known = state.squads.filter((s) => s.side === side.id).map((s) => s.id);
  placeSquads(state, side, castle, coming, list, orders);
  d.waves.push({ wave: coming.wave, size: coming.size, began: state.t, stage: 'march',
    x: coming.points[0].x, z: coming.points[0].z, tx: castle.x, tz: castle.z, squads: [] });
  state.events.push({ type: 'attack_started', ...coming.points[0], wave: coming.wave, size: coming.size });
  schedule(d, state.t);
}

function schedule(d, now) {
  d.wave = d.coming.wave;
  d.coming = null;
  d.size = sizeOf(d.wave + 1);
  const gap = between(d, W.gap) - W.gapShrink * (d.wave - 1);
  d.nextAt = now + Math.max(W.gapFloor, gap);
}

function buyWave(state, side, castle, kinds, { wave, size }) {
  const living = alive(state);
  const past = wave - 1;
  const growth = Math.floor(W.squadsAtFirst + past * W.squadsPerWave + past * past * W.squadsLater);
  const free = Math.max(0, side.xp - (state.director.fort?.fund ?? 0)); // what enemy castles have put by is theirs
  const limit = {
    // Always enough for at least the cheapest squad.
    budget: Math.min(side.xp, Math.max(free * W.spend[size], cheapestCost(kinds, side.unlocked))),
    squads: Math.min(W.squadsMax, growth, W.squadsAlive - living.squads, placesLeft(state, side)),
    soldiers: W.soldiersAlive - living.soldiers,
  };
  const walled = (castle.rings ?? []).some((ring) => ENEMY.siegeWalls.includes(ring.wall));
  // Shopping has its own random stream, so a richer purse does not shift the schedule.
  const stall = { rng: Math.floor(random(state.director) * 4294967296) | 0, style: state.director.style };
  const list = shop(stall, { kinds, unlocked: side.unlocked, walled, opening: wave === 1, limit });
  if (list.length) state.director.style = stall.style;
  return list;
}

function placeSquads(state, side, castle, coming, list, orders) {
  const { edge, cells } = reach(state.map, castle);
  const ground = coming.raid ? cells : edge; // a raid gathers beside an enemy castle, inland
  const taken = [];
  list.forEach((kind, i) => {
    const group = i % coming.points.length;
    const from = freeSpot(ground, coming.points[group], taken);
    orders.push({ type: 'recruit', side: side.id, kind, x: from.x, z: from.z });
    state.director.pending.push({ kind, group, from });
  });
}

// The step after mustering: find the new squads and send them to their rally spots.
export function enlist(state, side, castle, orders) {
  const d = state.director;
  if (!d.pending.length) return;
  const wave = d.waves[d.waves.length - 1];
  const joined = [];
  for (const squad of state.squads) {
    if (squad.side !== side.id || d.known.includes(squad.id)) continue;
    const i = d.pending.findIndex((p) => KINDS[p.kind].id === squad.kind);
    if (i >= 0) joined.push({ id: squad.id, ...d.pending.splice(i, 1)[0] });
  }
  const taken = [];
  for (const p of joined) {
    const mates = joined.filter((o) => o.group === p.group);
    const place = { slot: mates.indexOf(p), count: mates.length, rear: ENEMY.rearKinds.includes(p.kind) };
    const rally = rallySpot(state.map, castle, p.from, place, taken);
    wave.squads.push({ id: p.id, from: p.from, rally, px: p.from.x, pz: p.from.z, fell: false });
    orders.push({ type: 'flag', side: side.id, squad: p.id, x: rally.x, z: rally.z, order: 'march' });
  }
  d.pending.length = 0; // whatever did not appear was refused by the sim
  d.lookAt = state.t;
}

// Twice a second: where each squad is, who is gone, who broke, and whether to charge.
export function command(state, side, castle, orders) {
  const d = state.director;
  if (d.pending.length || state.t < d.lookAt) return;
  d.lookAt = state.t + ENEMY.march.lookEvery;
  for (let i = d.waves.length - 1; i >= 0; i--) {
    const wave = d.waves[i];
    look(state, wave);
    if (beaten(state, wave) || state.t - wave.began >= W.maxTime) {
      d.waves.splice(i, 1);
      state.events.push({ type: 'attack_over', x: wave.x, z: wave.z, wave: wave.wave, size: wave.size });
      continue;
    }
    retreatBroken(state, side, wave, orders);
    climbed(state, side, castle, wave, orders);
    charge(state, side, castle, wave, orders);
  }
  if (state.t >= (d.pushAt ?? 0)) push(state, side, castle, orders);
}

// Now and then: anyone in the attack who has stopped is sent in again, and so is
// whoever is left of an attack that ran out of time. Garrisons stay where they are.
function push(state, side, castle, orders) {
  const d = state.director;
  d.pushAt = state.t + ENEMY.march.pushEvery;
  const busy = new Set(); // not ours to move: still marching, or guarding a castle
  for (const wave of d.waves) if (wave.stage === 'march') for (const s of wave.squads) busy.add(s.id);
  for (const r of d.fort?.list ?? []) for (const id of r.squads) busy.add(id);
  for (const squad of state.squads) {
    if (squad.side !== side.id || squad.order !== 'hold' || squad.broken || busy.has(squad.id)) continue;
    if (Math.hypot(squad.x - castle.x, squad.z - castle.z) < ENEMY.march.atWalls || !headCount(state.units, squad.id)) continue;
    sendIn(state, side, castle, { id: squad.id, px: squad.x, pz: squad.z }, orders);
  }
}

// Nobody left, or only men on the run: a lone survivor must not hold up the next attack.
const beaten = (state, wave) => wave.squads.every((s) => s.fell && state.squads.find((q) => q.id === s.id)?.broken);

// Drops dead squads and updates each survivor's average position.
function look(state, wave) {
  const u = state.units;
  for (let i = wave.squads.length - 1; i >= 0; i--) {
    const s = wave.squads[i];
    let x = 0, z = 0, count = 0;
    for (let k = 0; k < u.n; k++) {
      if (u.squad[k] !== s.id || u.hp[k] <= 0) continue;
      x += u.x[k]; z += u.z[k]; count += 1;
    }
    if (!count || !state.squads.some((q) => q.id === s.id)) wave.squads.splice(i, 1);
    else { s.px = x / count; s.pz = z / count; s.n = count; }
  }
}

/** Soldiers in the attacks now on, without the garrisons at home: what the player should be told about. */
export const attackers = (d) => d.waves.reduce((sum, wave) => sum + wave.squads.reduce((n, s) => n + (s.n ?? 0), 0), 0);

function retreatBroken(state, side, wave, orders) {
  for (const s of wave.squads) {
    if (s.fell || !state.squads.find((q) => q.id === s.id).broken) continue;
    s.fell = true;
    orders.push({ type: 'flag', side: side.id, squad: s.id, x: s.from.x, z: s.from.z, order: 'fall_back' });
  }
}

function charge(state, side, castle, wave, orders) {
  const m = ENEMY.march;
  if (wave.stage === 'march') {
    const there = wave.squads.filter((s) => Math.hypot(s.px - s.rally.x, s.pz - s.rally.z) <= m.arrive);
    if (there.length < wave.squads.length * m.arrivedShare && state.t - wave.began < m.timeout) return;
  } else if (wave.tx === castle.x && wave.tz === castle.z) return; // already charging this castle
  wave.stage = 'attack';
  wave.tx = castle.x;
  wave.tz = castle.z;
  for (const s of wave.squads) if (!s.fell) sendIn(state, side, castle, s, orders);
}

// To a castle on high ground they climb first, in good order. Told to attack from below, they would stop
// under the cliff, facing men they can see and not reach, while the archers up there shoot.
function sendIn(state, side, castle, s, orders) {
  const top = rampTop(state.map, castle, s.px, s.pz);
  s.climbing = !!top;
  const { x, z } = top ?? castle;
  orders.push({ type: 'flag', side: side.id, squad: s.id, x, z, order: top ? 'march' : 'attack' });
}

// Whoever has reached the top goes in.
function climbed(state, side, castle, wave, orders) {
  for (const s of wave.squads) if (s.climbing && !s.fell && !uneven(state.map, castle, s.px, s.pz)) sendIn(state, side, castle, s, orders);
}
