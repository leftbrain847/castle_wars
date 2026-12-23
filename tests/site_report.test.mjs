import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMap, siteReport, forgetSites } from '../src/map/index.js';
import { MAP, SITE } from '../src/config/map.js';
import { TOWN } from '../src/config/town.js';
import { UI } from '../src/config/ui.js';
import { siteSearch } from '../src/ui/site_words.js';

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
const maps = SEEDS.map((s) => makeMap(s));
const half = MAP.size / 2;
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

function* spots(step, to = half) {
  for (let z = -to; z <= to; z += step) for (let x = -to; x <= to; x += step) yield [x, z];
}

// The flat point of a plateau tier nearest its middle.
function topOf(map, tier) {
  let best = null;
  for (let dz = -tier.r; dz <= tier.r; dz += 2) {
    for (let dx = -tier.r; dx <= tier.r; dx += 2) {
      const x = tier.x + dx, z = tier.z + dz, d = Math.hypot(dx, dz);
      if (Math.abs(map.height(x, z) - tier.height) < 0.3 && map.slope(x, z) < 0.1 && (!best || d < best.d)) best = { x, z, d };
    }
  }
  return best;
}
const tops = (map) => map.features.plateaus.flatMap((p) => p.tiers.map((tier) => ({ p, tier, at: topOf(map, tier) })))
  .filter((t) => t.at);

// Open meadow: low, gentle, no water, hill or plateau anywhere near.
function meadows(map) {
  const { plateaus, hills, dunes, lakes } = map.features;
  const out = [];
  for (const [x, z] of spots(16, half - 80)) {
    const clear = [...plateaus, ...hills, ...dunes, ...lakes].every((f) => Math.hypot(f.x - x, f.z - z) > f.r * 1.5 + 60);
    if (clear) out.push([x, z]);
  }
  return out;
}

test('every field is finite and in range, anywhere on the map', () => {
  for (const map of maps.slice(0, 10)) {
    for (const [x, z] of spots(20)) {
      const r = siteReport(map, x, z), at = `seed ${map.seed} at ${x},${z}`;
      assert.equal(typeof r.ok, 'boolean', at);
      assert.equal(r.ok, r.why === '', at);
      for (const k of ['score', 'height', 'room', 'forest', 'ways']) assert.ok(Number.isFinite(r[k]), `${at}: ${k}`);
      assert.ok(r.water >= 0, `${at}: water`); // Infinity is allowed
      assert.ok(r.score >= 0 && r.score <= 1, at);
      assert.ok(r.forest >= 0 && r.forest <= 1, at);
      assert.ok(r.room >= 0 && r.room <= Math.PI * (SITE.roomRadius + SITE.step) ** 2, at);
      assert.ok(Number.isInteger(r.ways) && r.ways >= 0 && r.ways <= SITE.ways.most, at);
    }
  }
});

test('water, steep ground, the map edge and points off the map are refused with a reason', () => {
  let wet = 0, steep = 0;
  for (const map of maps.slice(0, 10)) {
    for (const [x, z] of spots(6, half - SITE.edge)) {
      const water = map.isWater(x, z), sheer = map.slope(x, z) > TOWN.maxSlope;
      if (!water && !sheer) continue;
      const r = siteReport(map, x, z);
      assert.equal(r.ok, false);
      assert.equal(r.score, 0);
      if (water) { wet++; assert.match(r.why, /water/); assert.equal(r.water, 0); } else { steep++; assert.match(r.why, /steep/); }
    }
    for (const [x, z] of [[half, 0], [0, -half], [half - 10, half - 10], [1000, 0], [NaN, 0]]) {
      const r = siteReport(map, x, z);
      assert.equal(r.ok, false);
      assert.match(r.why, /edge/);
    }
  }
  assert.ok(wet > 100 && steep > 100, `${wet} wet, ${steep} steep`);
});

test('water distance matches a search of every water point', () => {
  const map = maps[0];
  const wet = [];
  map.water.mask.forEach((v, k) => { if (v) wet.push([-half + (k % map.n) * map.cell, -half + Math.floor(k / map.n) * map.cell]); });
  for (const [x, z] of spots(96, 288)) {
    const truth = map.isWater(x, z) ? 0 : Math.min(...wet.map(([a, b]) => Math.hypot(a - x, b - z)));
    assert.ok(Math.abs(siteReport(map, x, z).water - truth) <= map.cell, `${x},${z}`);
  }
});

test('plateau tops read higher, tighter and with fewer ways in than open meadow', () => {
  const high = [], low = [];
  for (const map of maps) {
    high.push(...tops(map).map((t) => siteReport(map, t.at.x, t.at.z)));
    low.push(...meadows(map).map(([x, z]) => siteReport(map, x, z)).filter((r) => r.ok));
  }
  assert.ok(high.length > 100 && low.length > 100, `${high.length} tops, ${low.length} meadow spots`);
  const of = (list, k) => median(list.map((r) => r[k]));
  assert.ok(of(high, 'height') > 8, `tops ${of(high, 'height')}`);
  assert.ok(Math.abs(of(low, 'height')) < 1.5, `meadow ${of(low, 'height')}`);
  assert.ok(of(high, 'ways') <= 3, `tops ${of(high, 'ways')}`);
  assert.ok(of(low, 'ways') > 4, `meadow ${of(low, 'ways')}`);
  assert.ok(low.filter((r) => r.ways > 4).length > low.length * 0.95, 'meadow reads as open');
  assert.ok(of(high, 'room') < of(low, 'room') * 0.8);
});

test('ways in agrees with the real ramps on at least 9 plateau tops in 10', (t) => {
  let n = 0, hit = 0, near = 0;
  for (const map of maps) {
    for (const { p, tier, at } of tops(map)) {
      // ramps whose head is on this tier
      const want = p.ramps.filter((r) => Math.abs(map.height(r.top.x, r.top.z) - tier.height) < 2.5).length;
      const got = siteReport(map, at.x, at.z).ways;
      n++;
      if (got === want) hit++;
      if (Math.abs(got - want) <= 1) near++;
    }
  }
  t.diagnostic(`ways equals ramps on ${hit}/${n} tops, within one on ${near}/${n}`);
  assert.ok(n > 100);
  assert.ok(hit >= n * 0.9, `${hit}/${n}`);
});

// The best spots on an 8 m grid, kept as far apart as the HUD keeps its own.
function strongest(map, keep = 3) {
  const found = [];
  for (const [x, z] of spots(8, 288)) {
    const r = siteReport(map, x, z);
    if (r.ok) found.push({ x, z, ...r });
  }
  found.sort((a, b) => b.score - a.score);
  const best = [];
  for (const f of found) {
    if (best.length < keep && best.every((b) => Math.hypot(b.x - f.x, b.z - f.z) >= map.size * UI.site.apart)) best.push(f);
  }
  return { best, found };
}

test('every map has three spots apart from each other scoring 0.6 or more, and the best have limited room', () => {
  const best = [], all = [];
  for (const map of maps) {
    const s = strongest(map);
    assert.equal(s.best.length, 3, `seed ${map.seed}`);
    assert.ok(s.best.every((r) => r.score >= 0.6), `seed ${map.seed}: ${s.best.map((r) => r.score.toFixed(2))}`);
    best.push(...s.best.map((r) => r.room));
    all.push(...s.found.map((r) => r.room));
  }
  assert.ok(median(best) < median(all) * 0.6, `best ${median(best)} m², anywhere ${median(all)} m²`);
});

// The HUD asks on a coarser grid (63 m), so it can step over a small plateau top.
test('the HUD search offers at least three usable spots on every map, the first one strong', () => {
  for (const map of maps) {
    const search = siteSearch(map, siteReport);
    while (!search.step()) { /* a few each frame in the game */ }
    assert.ok(search.best.length >= 3, `seed ${map.seed}`);
    assert.ok(search.best.every((s) => siteReport(map, s.x, s.z).ok), `seed ${map.seed}`);
    assert.ok(search.best[0].score >= 0.6, `seed ${map.seed}: ${search.best[0].score}`);
  }
});

test('the same seed and spot give the same answer, cache or no cache', () => {
  const map = maps[2], again = makeMap(map.seed);
  const read = (m) => [...spots(48, 288)].map(([x, z]) => siteReport(m, x, z));
  const first = read(map);
  assert.deepEqual(read(map), first);
  forgetSites(map);
  assert.deepEqual(read(map), first);
  assert.deepEqual(read(again), first);
});

test('forgetSites picks up changed ground', () => {
  const map = makeMap(5);
  const [x, z] = meadows(map)[0];
  const before = siteReport(map, x, z);
  // dig a pond 20 to 26 metres east
  for (let k = 0; k < map.h.length; k++) {
    const a = -half + (k % map.n) * map.cell, b = -half + Math.floor(k / map.n) * map.cell;
    if (a >= x + 20 && a <= x + 26 && Math.abs(b - z) <= 6) { map.h[k] = map.water.level - 1; map.water.mask[k] = 1; map.walk[k] = 0; }
  }
  forgetSites(map);
  const after = siteReport(map, x, z);
  assert.ok(before.water > 40, `${before.water}`);
  assert.ok(Math.abs(after.water - 20) <= map.cell, `${after.water}`);
});

test('works at the corners and just outside them', () => {
  for (const map of maps.slice(0, 5)) {
    for (const x of [-half - 5, -half, half, half + 5]) {
      for (const z of [-half - 5, -half, half, half + 5]) {
        const r = siteReport(map, x, z);
        assert.equal(r.ok, false);
        assert.ok(Number.isFinite(r.height) && Number.isFinite(r.room) && Number.isFinite(r.ways));
      }
    }
  }
});
