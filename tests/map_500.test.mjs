// 500 maps, each one checked for a game that can be played. Own flood fill, not the generator's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMap, castleSites, enemySites, siteReport } from '../src/map/index.js';
import { siteSearch } from '../src/ui/site_words.js';
import { png, picture } from '../scripts/map_sheet.mjs';

const SEEDS = 500, FIRST = 1001;

// Every point that can be walked to from the middle of the west edge, or the nearest walkable one to it.
function reached({ walk, n }) {
  const seen = new Uint8Array(n * n), queue = new Int32Array(n * n);
  let start = Math.floor(n / 2) * n;
  while (!walk[start]) start += n;
  let size = 1;
  seen[start] = 1;
  queue[0] = start;
  for (let head = 0; head < size; head++) {
    const k = queue[head], i = k % n;
    for (const q of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) {
      if (q >= 0 && q < n * n && walk[q] && !seen[q]) { seen[q] = 1; queue[size++] = q; }
    }
  }
  return { seen, size };
}

test(`${SEEDS} maps: attackers can come from every side, and there is good ground to choose and to fear`, () => {
  let fallbacks = 0;
  for (let seed = FIRST; seed < FIRST + SEEDS; seed++) {
    const map = makeMap(seed), { n, h, water } = map, at = `seed ${seed}`;
    assert.ok(h.every(Number.isFinite), `${at}: a height is not a number`);
    const { seen, size } = reached(map);
    const land = water.mask.reduce((sum, wet) => sum - wet, n * n);
    assert.ok(size >= land * 0.6, `${at}: only ${Math.round((100 * size) / land)}% of the land joins up`);
    for (const [side, index] of [['north', (i) => i], ['south', (i) => n * (n - 1) + i], ['west', (i) => i * n], ['east', (i) => i * n + n - 1]]) {
      let open = 0;
      for (let i = 0; i < n; i++) open += seen[index(i)];
      assert.ok(open > n * 0.2, `${at}: the ${side} edge is nearly shut`);
    }
    const sites = castleSites(map);
    assert.ok(sites.length >= 6, `${at}: ${sites.length} castle sites`);
    for (const s of sites) assert.ok(seen[Math.round((s.z + map.size / 2) / map.cell) * n + Math.round((s.x + map.size / 2) / map.cell)], `${at}: a site is cut off`);
    // the player's side: what the choose-your-ground screen would suggest
    const search = siteSearch(map, siteReport);
    while (!search.step(50));
    assert.ok(search.best.length >= 3 && search.best[0].score >= 0.6, `${at}: best suggestion scores ${search.best[0]?.score}`);
    assert.ok(enemySites(map, search.best[0]).length >= 2, `${at}: nowhere for an enemy castle`);
    fallbacks += map.fallback ? 1 : 0;
  }
  assert.ok(fallbacks <= SEEDS * 0.01, `${fallbacks} maps fell back to the plain layout`);
});

test('the map sheet writes a real PNG', () => {
  const file = png(picture(makeMap(3)), 321, 321);
  assert.equal(file.subarray(1, 4).toString(), 'PNG');
  assert.equal(file.readUInt32BE(16), 321);
  assert.ok(file.length > 20000);
});
