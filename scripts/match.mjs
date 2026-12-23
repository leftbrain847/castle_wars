// Balance reports from headless fights: node scripts/match.mjs table|siege|speed
import { performance } from 'node:perf_hooks';
import { setUpFight, setUpSiege, runFight, tally } from '../src/sim/match.js';
import { step } from '../src/sim/index.js';
import { isAlive } from '../src/sim/state.js';
import { KINDS, STEP, WALL_HP } from '../src/config/battle.js';

const REPORT = Object.freeze({
  budget: 480, // XP each side spends in the table
  seeds: 3,
  maxS: 180,
  siegeS: 300,
  fair: Object.freeze([0.25, 0.75]),
  kinds: Object.freeze(['spear', 'sword', 'archer', 'cavalry', 'elephant']),
  // [winner, loser] pairs that are meant to be lopsided.
  counters: Object.freeze([['spear', 'cavalry'], ['spear', 'elephant'], ['cavalry', 'archer'], ['sword', 'spear']]),
  // Allowed either way: archers beat slow foot only at range and undisturbed.
  free: Object.freeze([['archer', 'spear'], ['archer', 'sword']]),
  mixes: Object.freeze({
    'sword 40': [{ kind: 'sword', count: 40 }],
    'sword 20 ram 1': [{ kind: 'sword', count: 20 }, { kind: 'ram', count: 1 }],
    'sword 20 trebuchet 2': [{ kind: 'sword', count: 20 }, { kind: 'trebuchet', count: 2 }],
    'archer 16 elephant 2': [{ kind: 'archer', count: 16 }, { kind: 'elephant', count: 2 }],
  }),
  speedUnits: Object.freeze([100, 200, 400, 800]),
  speedKinds: Object.freeze(['spear', 'sword', 'archer', 'cavalry']),
  speedGap: 6,
  warmSteps: 30,
  timedSteps: 100,
  budgetMs: 4, // at 400 units
});

const print = (line = '') => process.stdout.write(`${line}\n`);
const row = (cells, widths) => cells.map((c, i) => String(c).padEnd(widths[i])).join('  ').trimEnd();
const worst = (problems) => print(`Worst problems: ${problems.length ? problems.join('; ') : 'none found'}.`);
const pct = (share) => `${Math.round(share * 100)}%`;
const has = (pairs, a, b) => pairs.some(([x, y]) => x === a && y === b);

/** Figures of a kind that `budget` XP buys, to the nearest one. */
const bought = (kind) => Math.max(1, Math.round((REPORT.budget * KINDS[kind].squad) / KINDS[kind].cost));

function table() {
  const { kinds } = REPORT;
  const cells = {};
  const problems = [];
  let stalemates = 0;
  let fights = 0;
  kinds.forEach((a, i) => {
    kinds.slice(i).forEach((b) => {
      const t = tally({
        a: [{ kind: a, count: bought(a) }], b: [{ kind: b, count: bought(b) }], maxS: REPORT.maxS,
      }, REPORT.seeds);
      stalemates += t.stalemates;
      fights += t.fights;
      cells[`${a} ${b}`] = { share: t.win[0], seconds: t.seconds };
      if (a !== b) cells[`${b} ${a}`] = { share: t.win[1], seconds: t.seconds };
      if (t.stalemates === t.fights) return; // no result, so nothing to say about balance
      if (a === b) {
        const gap = Math.abs(t.win[0] - t.win[1]);
        if (gap > REPORT.fair[1] - REPORT.fair[0]) problems.push({ size: gap, text: `${a} mirror favours one side by ${pct(gap)}` });
        return;
      }
      for (const [x, y, share] of [[a, b, t.win[0]], [b, a, t.win[1]]]) {
        if (has(REPORT.counters, x, y)) {
          if (share <= 0.5) problems.push({ size: 1 - share, text: `${x} should beat ${y}, wins ${pct(share)}` });
        } else if (!has(REPORT.counters, y, x) && !has(REPORT.free, x, y) && share > REPORT.fair[1]) {
          problems.push({ size: share, text: `${x} beats ${y} ${pct(share)}` });
        }
      }
    });
  });
  print(`Equal XP (${REPORT.budget}): row's win share / mean seconds. ${REPORT.seeds} seeds, both ends.`);
  const widths = [16, ...kinds.map(() => 12)];
  print(row(['', ...kinds], widths));
  for (const a of kinds) {
    print(row([`${a} x${bought(a)}`, ...kinds.map((b) => {
      const c = cells[`${a} ${b}`];
      return `${pct(c.share)} / ${Math.round(c.seconds)}s`;
    })], widths));
  }
  print();
  const named = problems.sort((p, q) => q.size - p.size).slice(0, 5).map((p) => p.text);
  if (stalemates) named.unshift(`${stalemates} of ${fights} fights were stalemates`);
  worst(named);
}

function siege() {
  const walls = Object.keys(WALL_HP);
  const widths = [24, ...walls.map(() => 14)];
  const fallen = Object.fromEntries(walls.map((w) => [w, 0]));
  print(`Empty garrison: seconds until the keep falls (first breach). "-" means not within ${REPORT.siegeS}s.`);
  print(row(['attackers', ...walls], widths));
  for (const [name, attackers] of Object.entries(REPORT.mixes)) {
    print(row([name, ...walls.map((wall) => {
      const r = runFight(setUpSiege({ wall, attackers }), { maxS: REPORT.siegeS });
      if (r.end === 'keep') fallen[wall]++;
      const fell = r.end === 'keep' ? `${Math.round(r.seconds)}s` : '-';
      return r.breachAt === null ? fell : `${fell} (${Math.round(r.breachAt)}s)`;
    })], widths));
  }
  print();
  const never = walls.filter((w) => !fallen[w]);
  worst(never.length ? [`no attacker mix takes the keep behind: ${never.join(', ')}`] : []);
}

function living(state) {
  let n = 0;
  for (let i = 0; i < state.units.n; i++) if (isAlive(state.units, i)) n++;
  return n;
}

function speed() {
  const problems = [];
  const widths = [8, 10, 10, 12];
  print(`Milliseconds per step, two sides in contact, ${REPORT.timedSteps} steps of ${STEP}s on this machine.`);
  print(row(['units', 'ms mean', 'ms worst', 'alive after'], widths));
  for (const units of REPORT.speedUnits) {
    const count = units / 2 / REPORT.speedKinds.length;
    const army = REPORT.speedKinds.map((kind) => ({ kind, count: Math.round(count) }));
    const state = setUpFight({ a: army, b: army, gap: REPORT.speedGap });
    for (let i = 0; i < REPORT.warmSteps; i++) step(state, STEP);
    let total = 0;
    let max = 0;
    for (let i = 0; i < REPORT.timedSteps; i++) {
      const from = performance.now();
      step(state, STEP);
      const ms = performance.now() - from;
      total += ms;
      max = Math.max(max, ms);
    }
    const mean = total / REPORT.timedSteps;
    print(row([units, mean.toFixed(3), max.toFixed(3), living(state)], widths));
    if (units === 400 && mean > REPORT.budgetMs) problems.push(`${mean.toFixed(2)} ms at 400 units, budget ${REPORT.budgetMs}`);
  }
  print();
  worst(problems);
}

const commands = { table, siege, speed };
const command = process.argv[2];
if (Object.hasOwn(commands, command ?? '')) commands[command]();
else {
  print('usage: node scripts/match.mjs table|siege|speed');
  process.exitCode = 1;
}
