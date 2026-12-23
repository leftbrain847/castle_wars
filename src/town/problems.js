// The town's small troubles, one at a time, each with a fair cause. Only the player's castle has them.
import { BUILDINGS, CROWD, PROBLEMS, TOWN } from '../config/town.js';
import { castleOf, emit, finished, no, ok, outerRing, pay, sideOf } from './util.js';
import { crowding } from './crowd.js';
import * as people from './people.js';

const { kinds } = PROBLEMS;

export function problemStep(state, dt) {
  expireEffects(state);
  const side = state.sides.find((s) => s.isPlayer);
  const castle = side && (castleOf(state, side.castleId) ?? state.castles.find((c) => c.side === side.id));
  if (!castle?.town?.people) return;
  const { town } = castle;
  town.nextProblem ??= state.t + PROBLEMS.firstAfter;
  const open = state.problems[0];
  if (!open && state.t < town.nextProblem) return;
  if (!quiet(state, castle)) {
    state.problems.length = 0; // nobody is blamed for what a battle or a move interrupts
    town.nextProblem = state.t + PROBLEMS.retryAfter;
    return;
  }
  if (!open) begin(state, castle);
  else if (open.kind === 'fire' && !burn(state, castle, open, dt)) lose(state, castle, open);
  else if (state.t >= open.endsAt) lose(state, castle, open);
}

function expireEffects(state) {
  for (const castle of state.castles) {
    const effects = castle.town?.effects;
    if (!effects) continue;
    for (let i = effects.length - 1; i >= 0; i--) if (effects[i].until <= state.t) effects.splice(i, 1);
  }
}

// No large attack and not on the move.
function quiet(state, castle) {
  if (state.caravan || castle.town.away || state.director?.attack === 'large') return false;
  const u = state.units;
  const r2 = (outerRing(castle).r + PROBLEMS.quietRadius) ** 2;
  let near = 0;
  for (let i = 0; i < u.n; i++) {
    if (u.kind[i] === 0 || u.hp[i] <= 0 || u.side[i] === castle.side) continue;
    if ((u.x[i] - castle.x) ** 2 + (u.z[i] - castle.z) ** 2 <= r2 && ++near >= PROBLEMS.largeAttack) return false;
  }
  return true;
}

function waterNear(state, x, z, within) {
  if (state.map.isWater(x, z)) return true;
  for (let d = 5; d <= within; d += 5) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      if (state.map.isWater(x + Math.sin(a) * d, z + Math.cos(a) * d)) return true;
    }
  }
  return false;
}

const damped = (state, castle, x, z) => finished(castle, 'well') || waterNear(state, x, z, kinds.fire.waterWithin);

const burnable = (castle) => castle.buildings.filter((b) => {
  const spec = BUILDINGS[b.kind];
  if (b.done < 1 || b.hp <= 0 || spec.spot !== 'inside' || kinds.fire.fireproof.includes(b.kind)) return false;
  return !spec.heart || castle.keepHp > castle.keepMax * kinds.fire.heartFloor;
});

// How likely each trouble is right now; 0 where it has no cause.
function weights(state, castle) {
  const folk = castle.town.people.length;
  const { x, z } = castle;
  const fires = burnable(castle).length > 0;
  return {
    fire: fires ? kinds.fire.weight * (damped(state, castle, x, z) ? kinds.fire.waterShare : 1) : 0,
    thirst: finished(castle, 'well') || waterNear(state, x, z, kinds.thirst.waterWithin) ? 0 : kinds.thirst.weight,
    sickness: folk >= kinds.sickness.minFolk ? kinds.sickness.weight * crowding(castle).problemRate : 0,
    theft: sideOf(state, castle).xp >= kinds.theft.minXp ? kinds.theft.weight : 0,
    feud: folk >= kinds.feud.minFolk ? kinds.feud.weight : 0,
    festival: kinds.festival.weight,
  };
}

function pick(state, castle) {
  const w = weights(state, castle);
  const possible = Object.keys(w).filter((k) => w[k] > 0);
  const fresh = possible.filter((k) => k !== castle.town.lastProblem);
  const from = fresh.length ? fresh : possible;
  let roll = state.rng() * from.reduce((sum, k) => sum + w[k], 0);
  return from.find((k) => (roll -= w[k]) < 0) ?? from[from.length - 1];
}

function begin(state, castle) {
  const kind = pick(state, castle);
  if (!kind) return;
  const { name, what, cost, limit } = kinds[kind];
  const problem = { id: state.nextId++, kind, castle: castle.id, name, what, cost, x: castle.x, z: castle.z, endsAt: state.t + limit };
  if (kind === 'fire') {
    const list = burnable(castle);
    const b = list[state.rng.int(list.length)];
    Object.assign(problem, { building: b.id, x: b.x, z: b.z });
  } else if (kind !== 'festival') {
    const half = outerRing(castle).r / 2;
    problem.x += state.rng.range(-half, half);
    problem.z += state.rng.range(-half, half);
  }
  castle.town.lastProblem = kind;
  state.problems.push(problem);
  emit(state, 'problem', problem.x, problem.z, { castle: castle.id, problem: problem.id, kind });
}

// Burns for one step. False once the building is gone.
function burn(state, castle, problem, dt) {
  const b = castle.buildings.find((o) => o.id === problem.building);
  if (!b) return false;
  const spec = BUILDINGS[b.kind];
  const { burnShare, waterShare, limit, heartFloor } = kinds.fire;
  const full = spec.heart ? castle.keepMax : spec.hp;
  const harm = (full * burnShare * dt * (damped(state, castle, b.x, b.z) ? waterShare : 1)) / limit;
  if (spec.heart) {
    castle.keepHp = Math.min(castle.keepHp, Math.max(castle.keepMax * heartFloor, castle.keepHp - harm));
    return true;
  }
  b.hp = Math.max(0, b.hp - harm);
  return b.hp > 0;
}

// Closes the open problem and books the next one.
function close(state, castle, type, problem) {
  state.problems.length = 0;
  const [least, most] = PROBLEMS.every;
  const gap = state.rng.range(least, most) / crowding(castle).problemRate;
  castle.town.nextProblem = state.t + Math.max(PROBLEMS.minGap, gap);
  emit(state, type, problem.x, problem.z, { castle: castle.id, problem: problem.id, kind: problem.kind });
}

const slow = (state, castle, kind) => {
  castle.town.effects.push({ kind, until: state.t + kinds[kind].slowFor, buildSpeed: kinds[kind].slow });
};

function leave(state, castle, n) {
  const spare = Math.min(n, castle.town.people.length - PROBLEMS.keepFolk);
  if (spare > 0) people.removePeople?.(state, castle, spare);
}

const UNSOLVED = {
  thirst: (state, castle) => leave(state, castle, kinds.thirst.leave),
  sickness: (state, castle) => { leave(state, castle, kinds.sickness.lose); slow(state, castle, 'sickness'); },
  theft: (state, castle) => {
    const side = sideOf(state, castle);
    side.xp -= Math.min(side.xp * kinds.theft.stealShare, kinds.theft.stealMax);
  },
  feud: (state, castle) => slow(state, castle, 'feud'),
};

function lose(state, castle, problem) {
  UNSOLVED[problem.kind]?.(state, castle);
  close(state, castle, 'problem_lost', problem);
}

function celebrate(state, castle) {
  const { newcomers, fasterFor, faster } = kinds.festival;
  const room = TOWN.folk.max - castle.town.people.length;
  if (room > 0 && crowding(castle).level < CROWD.stopArrivalsAt) people.addPeople(state, castle, Math.min(newcomers, room));
  castle.town.effects.push({ kind: 'festival', until: state.t + fasterFor, buildSpeed: faster });
}

function cheer(castle, x, z) {
  for (const p of castle.town.people) {
    if ((p.x - x) ** 2 + (p.z - z) ** 2 <= PROBLEMS.cheerRadius ** 2) { p.act = 'cheer'; p.actT = 0; }
  }
}

export function solve(state, castle, problemId) {
  const problem = state.problems.find((p) => p.id === problemId && p.castle === castle.id);
  if (!problem) return no('no_problem');
  if (!pay(state, castle, problem.cost)) return no('xp');
  if (problem.kind === 'festival') celebrate(state, castle);
  cheer(castle, problem.x, problem.z);
  close(state, castle, 'problem_solved', problem);
  return ok();
}
