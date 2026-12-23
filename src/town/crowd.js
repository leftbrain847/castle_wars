// Population pressure: how much of the flat ground inside the walls is used up, and who still arrives.
// Enemy castles use this too, so nothing here assumes a side.
import { KIND_BY_ID } from '../config/battle.js';
import { BUILDINGS, CROWD, TOWN } from '../config/town.js';
import { buildable, emit, heartOf, outerRing, sideOf } from './util.js';
import { addPeople } from './people.js';

const NOT_SOLDIERS = new Set(['worker', 'croc']);

// Square metres inside the outer ring that can be built on.
export function measureGround(state, castle) {
  const { x, z } = castle;
  const { r } = outerRing(castle);
  const step = CROWD.sample;
  const n = Math.ceil(r / step);
  let cells = 0;
  for (let i = -n; i < n; i++) {
    for (let j = -n; j < n; j++) {
      const dx = (i + 0.5) * step;
      const dz = (j + 0.5) * step;
      if (dx * dx + dz * dz <= r * r && buildable(state.map, x + dx, z + dz)) cells++;
    }
  }
  castle.town.flat = cells * step * step;
  castle.town.measured = groundKey(castle);
}

const groundKey = (castle) => `${castle.x}|${castle.z}|${outerRing(castle).r}|${castle.moat >= 1}`;

const levelIndex = (level) => {
  let i = 0;
  while (i + 1 < CROWD.levels.length && level >= CROWD.levels[i + 1].at) i++;
  return i;
};

// Called several times a frame by the HUD: one pass over the buildings and no more.
export function crowding(castle) {
  const { town, x, z } = castle;
  const r = outerRing(castle)?.r ?? 0;
  let homes = 0;
  let used = 0;
  for (const b of castle.buildings ?? []) {
    const spec = BUILDINGS[b.kind];
    if (b.done >= 1 && b.hp > 0) homes += spec.homes;
    const inside = spec.spot === 'inside' && (b.x - x) ** 2 + (b.z - z) ** 2 <= r * r;
    if (inside) used += Math.PI * spec.r * spec.r * CROWD.pathShare;
  }
  const people = town.people.length;
  used += people * CROWD.personSpace * (CROWD.grander[castle.stage] ?? 1) + Math.max(0, people - homes) * CROWD.roughSleeper + (town.soldiers || 0) * CROWD.soldierSpace;
  const flat = town.flat || 0;
  const level = flat > 0 ? used / flat : 0;
  const { mood, buildSpeed, problemRate } = CROWD.levels[levelIndex(level)];
  const suggest = level < CROWD.suggestAt ? [] : ['expand', 'move'];
  return { people, homes, level, mood, buildSpeed, problemRate, canRecruit: level < 1, suggest, flat, used };
}

export function crowdStep(state, castle, dt) {
  const { town } = castle;
  if (town.away) return; // on carts: nobody arrives and the count stands
  if (town.measured !== groundKey(castle)) measureGround(state, castle);
  town.arriveIn = (town.arriveIn > 0 ? town.arriveIn : arriveWait(state, castle)) - dt;
  town.tick = (town.tick || 0) + dt;
  const second = town.tick >= 1 - 1e-6;
  if (second) {
    countSoldiers(state, castle);
    payTown(state, castle, town.tick);
    town.tick = 0;
  }
  if (town.arriveIn <= 1e-6) arrive(state, castle);
  if (second) watchMood(state, castle);
}

function arriveWait(state, castle) {
  let granaries = 0;
  for (const b of castle.buildings) if (b.kind === 'granary' && b.done >= 1 && b.hp > 0) granaries++;
  let faster = 1;
  for (const e of castle.town.effects) if (e.arrivals && e.until > state.t) faster *= e.arrivals;
  const { people, homes } = crowding(castle);
  faster *= 1 + people / CROWD.growBy;
  if (people >= homes) faster /= CROWD.overSlow * (1 + (people - homes) / spare(homes));
  return (CROWD.arriveSec * Math.max(CROWD.granaryFloor, 1 - CROWD.granaryFaster * granaries)) / faster;
}

// How many more than its homes a town will take before word gets round that there is nowhere to sleep.
const spare = (homes) => Math.max(CROWD.overLeast, homes * CROWD.overHomes);

function arrive(state, castle) {
  castle.town.arriveIn = 0; // the next step starts a fresh wait
  if (castle.town.people.length >= TOWN.folk.max) return;
  const { people, homes, level } = crowding(castle);
  if (people >= homes + spare(homes) || level >= CROWD.stopArrivalsAt || enemiesInside(state, castle)) return;
  addPeople(state, castle, 1);
  emit(state, 'arrived', castle.x, castle.z, { castle: castle.id });
}

function enemiesInside(state, castle) {
  const u = state.units;
  const r2 = outerRing(castle).r ** 2;
  for (let i = 0; i < u.n; i++) {
    if (u.kind[i] === 0 || u.hp[i] <= 0 || u.side[i] === castle.side) continue;
    if ((u.x[i] - castle.x) ** 2 + (u.z[i] - castle.z) ** 2 <= r2) return true;
  }
  return false;
}

function countSoldiers(state, castle) {
  const u = state.units;
  const r2 = (outerRing(castle).r + CROWD.soldierReach) ** 2;
  let n = 0;
  for (let i = 0; i < u.n; i++) {
    if (u.kind[i] === 0 || u.hp[i] <= 0 || u.side[i] !== castle.side) continue;
    if (NOT_SOLDIERS.has(KIND_BY_ID[u.kind[i]].name)) continue;
    if ((u.x[i] - castle.x) ** 2 + (u.z[i] - castle.z) ** 2 <= r2) n++;
  }
  castle.town.soldiers = n;
}

// What the town earns by itself: a little from everyone in a home you built, more from each market.
// Those the yurt or keep holds pay nothing, so it is building that pays.
function payTown(state, castle, seconds) {
  const side = sideOf(state, castle);
  if (!side) return;
  const { people, homes } = crowding(castle);
  side.xp += Math.max(0, Math.min(people, homes) - (BUILDINGS[heartOf(castle)?.kind]?.homes ?? 0)) * TOWN.xpPerFolk * seconds;
  for (const b of castle.buildings) {
    if (b.kind === 'market' && b.done >= 1 && b.hp > 0) side.xp += BUILDINGS.market.xpPerSec * seconds;
  }
}

// One 'crowded' event each time the mood worsens. It must ease well off before the same news is told again.
function watchMood(state, castle) {
  const { town } = castle;
  const { level, mood } = crowding(castle);
  const was = town.moodAt || 0;
  const now = levelIndex(level);
  if (now > was) {
    town.moodAt = now;
    emit(state, 'crowded', castle.x, castle.z, { castle: castle.id, mood });
  } else if (now < was && level < CROWD.levels[was].at - CROWD.calmBy) {
    town.moodAt = now;
  }
}
