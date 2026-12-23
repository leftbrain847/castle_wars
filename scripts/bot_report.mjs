// Plays the bots over many seeds and prints how each start went.
// node scripts/bot_report.mjs [--seeds 1-20] [--bots a,b] [--site best|worst|random] [--minutes 20]
//                             [--difficulty normal] [--out file.json]
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { BOT_NAMES, playGame, verdict } from '../src/enemy/bots.js';

const THREADS = 2;

function options(argv) {
  const out = { seeds: '1-20', bots: BOT_NAMES.join(','), site: 'best', minutes: '20', difficulty: 'normal' };
  for (let i = 0; i < argv.length; i += 2) out[argv[i].replace(/^--/, '')] = argv[i + 1];
  return out;
}

// "1-4,9" -> [1, 2, 3, 4, 9]
const seedList = (text) => text.split(',').flatMap((part) => {
  const [a, b = a] = part.split('-').map(Number);
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
});

const play = (job) => {
  const r = playGame({ ...job, now: () => performance.now() });
  return { ...r, verdict: verdict(r) };
};

const run = (jobs) => Promise.all(Array.from({ length: Math.min(THREADS, availableParallelism(), jobs.length) }, (_, n) => n)
  .map((n, _, all) => new Promise((done, fail) => {
    const mine = jobs.filter((__, i) => i % all.length === n);
    new Worker(new URL(import.meta.url), { workerData: mine }).on('message', done).on('error', fail);
  }))).then((parts) => parts.flat());

// arrive: the usual seconds from a wave mustering to its first fight. late: waves that timed out.
const middle = (list) => (list.length ? Math.round(list.sort((a, b) => a - b)[Math.floor(list.length / 2)]) : '-');

const HEAD = ['seed', 'site', 'end', 'min', 'waves', 'arrive', 'late', 'keep', 'lost us/them', 'quiet', 'xp', 'breach', 'ms', 'verdict'];
const rowOf = (r) => [
  r.seed, r.at ? `${Math.round(r.at.x)},${Math.round(r.at.z)}` : '-', r.end, (r.seconds / 60).toFixed(1), r.waves.length,
  `${middle(r.waves.map((w) => w.contactS).filter((s) => s !== null))}s`, r.waves.filter((w) => w.timedOut).length,
  `${Math.round(r.lowestKeep * 100)}%`, `${r.squadsLost.us}/${r.squadsLost.them}`, `${r.longestQuiet}s`,
  r.xp.at(-1)?.earned ?? 0, r.breaches, r.msPerStep ?? '-', r.verdict,
].map(String);

function table(rows) {
  const all = [HEAD, ...rows.map(rowOf)];
  const wide = HEAD.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  return all.map((r) => r.map((cell, i) => cell.padEnd(wide[i])).join('  ')).join('\n');
}

const total = (rows, key) => rows.reduce((sum, r) => {
  for (const [why, n] of Object.entries(r[key])) sum[why] = (sum[why] ?? 0) + n;
  return sum;
}, {});

function report(results, bots) {
  for (const bot of bots) {
    const rows = results.filter((r) => r.bot === bot).sort((a, b) => a.seed - b.seed);
    const seedsFor = (v) => rows.filter((r) => r.verdict === v).map((r) => r.seed).join(' ') || 'none';
    console.log(`\n== ${bot} ==\n${table(rows)}`);
    console.log(`impossible: ${seedsFor('impossible')}\ndull: ${seedsFor('dull')}\ntoo easy: ${seedsFor('too_easy')}`);
    console.log(`refused: ${JSON.stringify(total(rows, 'refused'))}  enemy refused: ${JSON.stringify(total(rows, 'enemyRefused'))}`);
  }
}

if (!isMainThread) parentPort.postMessage(workerData.map(play));
else {
  const o = options(process.argv.slice(2));
  const bots = o.bots.split(',');
  const jobs = bots.flatMap((bot) => seedList(o.seeds).map((seed) => (
    { seed, bot, site: o.site, minutes: Number(o.minutes), difficulty: o.difficulty })));
  const results = await run(jobs);
  report(results, bots);
  if (o.out) writeFileSync(o.out, JSON.stringify(results, null, 1));
}
