// The HUD against the real town and sim, so a change of name on either side fails here and not on a phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/sim/game.js';
import * as town from '../src/town/index.js';
import { BUILDINGS, RECRUITS } from '../src/config/town.js';
import { ICONS } from '../src/ui/icons.js';
import { armyLine, attackLine, cancelOrder, foesOut, jobInfo, playerCastle, sheetRows } from '../src/ui/build_logic.js';
import { castleSites, makeMap, siteReport } from '../src/map/index.js';
import { bestOf, nextOpen, siteRows, siteSearch } from '../src/ui/site_words.js';
import { cardNames, escortOrders } from '../src/ui/squad_logic.js';
import { rules } from '../src/rules.js';
import { readFileSync, readdirSync } from 'node:fs';
import { reason } from '../src/ui/words.js';
import { addCastle, addSquad } from '../src/sim/state.js';
import { attackNews } from '../src/ui/map_logic.js';
import { caravanLine, hasTown, homesLine, moodOf, moodWords, moveCost, ringRange, ringWords } from '../src/ui/grow_logic.js';
import { fakeMap } from './ui_demo/fake.js';

const found = () => { const s = newGame({ seed: 5, color: 'gold', foe: 'purple', systems: { makeMap: fakeMap } }); step(s, 0.1, [{ type: 'found', x: 0, z: 0 }]); assert.equal(s.status, 'play'); return s; };
const run = (s, secs, orders = []) => { const seen = []; for (let i = 0; i < secs * 10; i++) { step(s, 0.1, i ? [] : orders); seen.push(...s.events); } return seen; };
const by = (list) => Object.fromEntries(list.map((r) => [r.kind, r]));

test('the real sheet has all three tabs, each thing once, each with a name, a line and an icon', () => {
  const r = sheetRows(found(), town);
  for (const tab of ['town', 'walls', 'army']) assert.ok(r[tab].length, tab);
  assert.equal(r.army.length, Object.keys(RECRUITS).length);
  const all = [...r.town, ...r.walls, ...r.army];
  assert.equal(new Set(all.map((q) => q.group + q.kind)).size, all.length);
  for (const q of all) { assert.ok(q.name && q.line, q.kind); assert.ok(ICONS.includes(q.kind), q.kind); assert.equal(q.placed, q.group !== 'army' && q.kind in BUILDINGS, q.kind); }
});
test('a shortfall is a number, a missing need is words', () => {
  const s = found(); s.sides[0].xp = 5;
  const r = by(sheetRows(s, town).town);
  assert.ok(r.tent.short > 0 && !/not enough/i.test(r.tent.line));
  assert.match(by(sheetRows(s, town).army).spear.line, /barracks/i);
});
test('build where the HUD suggests, then recruit, the way the buttons do', () => {
  const s = found(), c = playerCastle(s), spot = town.suggestSpot(s, c, 'barracks');
  assert.ok(spot && town.canPlace(s, c, 'barracks', spot.x, spot.z).ok);
  s.sides[0].xp = 500;
  const events = run(s, 120, [{ type: 'build', castle: c.id, kind: 'barracks', x: spot.x, z: spot.z }]);
  assert.ok(!events.some((e) => e.type === 'refused' && !e.order?.side), 'refused');
  assert.ok(events.some((e) => e.type === 'built' && e.kind === 'barracks'));
  assert.equal(by(sheetRows(s, town).army).spear.ok, true);
  const before = s.squads.length;
  assert.ok(run(s, 0.2, [{ type: 'recruit', kind: 'spear' }]).some((e) => e.type === 'recruited'));
  assert.ok(s.squads.length > before);
});
test('the people count and mood come from the real town', () => { const c = town.crowding(playerCastle(found())); assert.ok(hasTown(c)); assert.ok(moodOf(c)); });
test('an attack is over only when nobody is left', () => {
  const s = found(), over = { type: 'attack_over', x: 0, z: 0 };
  assert.equal(attackNews(over, s), 'The attack is over.');
  addSquad(s, { side: 1, kind: 'spear', x: 60, z: 60 });
  assert.equal(attackNews(over, s), null);
});
test('people without a home are counted', () => {
  assert.equal(homesLine({ people: 17, homes: 8 }), '17 people, 9 of them without a home');
  assert.equal(homesLine({ people: 7, homes: 8 }), '7 people, homes for 8');
});
test('on a real map the best spots are strong, and the small ones are called small', () => {
  const words = new Set();
  for (const seed of [1]) { // one map shows all three sizes; more only slows the tests running beside this one
    const map = makeMap(seed), search = siteSearch(map, siteReport);
    while (!search.step());
    assert.ok(search.best.length >= 3, `seed ${seed}`);
    for (const b of search.best) { const rows = siteRows(siteReport(map, b.x, b.z)); assert.equal(rows.length, 5); words.add(rows.find((r) => r.id === 'room').word); }
  }
  assert.ok(words.has('Tight') && words.size >= 3, [...words].join());
});
test('expand the way the slider does: the offered size is allowed, and the town takes it', () => {
  const s = found(), c = playerCastle(s), g = ringRange(c), offer = town.expandReport(s, c.id);
  s.sides[0].xp = 400;
  const r = Math.min(g.max, Math.max(g.min, Math.round(offer.r))), rep = town.expandReport(s, c.id, r);
  assert.equal(rep.ok, true, rep.why);
  assert.match(ringWords(g.now, r, rep), /^\d+ m further out, with \d+ m² more to build on\./);
  assert.ok(run(s, 0.2, [{ type: 'expand', castle: c.id, r }]).some((e) => e.type === 'expanded'));
  assert.equal(ringRange(c).now, r);
  for (const edge of [g.min, g.max]) assert.ok(!['too_small', 'too_big'].includes(town.expandReport(found(), 1, edge).why));
});
test('move the way the card does: too near is refused in words, a good spot shows price and time, and the carts set off', () => {
  const map = makeMap(1), s = newGame({ seed: 1, systems: { makeMap: () => map } }), search = siteSearch(map, siteReport);
  while (!search.step());
  const [home, ...rest] = search.best;
  step(s, 0.1, [{ type: 'found', x: home.x, z: home.z }]); assert.equal(s.status, 'play');
  const c = playerCastle(s), near = town.moveReport(s, c.id, c.x + 10, c.z);
  assert.equal(near.ok, false); assert.ok(near.why.includes(' '));
  s.sides[0].xp = 400;
  const to = rest.map((b) => ({ ...b, r: town.moveReport(s, c.id, b.x, b.z) })).find((b) => b.r.ok);
  assert.ok(to, 'none of the best spots can be reached');
  assert.match(moveCost(to.r), /^Costs 30 XP\..*on the road, and the carts can be attacked\.$/);
  run(s, 20, [{ type: 'move', castle: c.id, x: to.x, z: to.z }]);
  assert.ok(s.caravan); assert.match(caravanLine(s.caravan), /^(Loading the carts|On the road, \d+ m to go)$/);
});
test('same-kind squads get numbers, and the town card puts homes before space', () => {
  const s = found(); addSquad(s, { side: 0, kind: 'spear', x: 5, z: 40 });
  const own = s.squads.filter((q) => q.side === 0), names = [...cardNames(own).values()];
  assert.equal(new Set(names).size, own.length); assert.ok(names.includes('Spearmen 2') && names.includes('Archers'));
  assert.equal(moodWords({ people: 15, homes: 12, level: 0.3, mood: 'roomy' })[0], 'Short of homes');
  assert.equal(moodWords({ people: 5, homes: 12, level: 0.3, mood: 'roomy' })[0], 'Room to spare');
  assert.equal(moodWords({ people: 15, homes: 12, level: 1, mood: 'full' })[0], 'Full');
});
test('every refusal the town and the sim can give has its own words', () => {
  const plain = reason('no such code'), codes = new Set(['blocks_gate', 'bad_ground', 'needs_barracks', 'needs_stone']);
  const internal = ['unknown_kind', 'unknown_order', 'unknown_side']; // only a bug in the page could cause these
  for (const dir of ['town', 'sim']) for (const f of readdirSync(new URL(`../src/${dir}`, import.meta.url))) {
    for (const m of readFileSync(new URL(`../src/${dir}/${f}`, import.meta.url), 'utf8').matchAll(/(?:\bno|block)\('([a-z_]+)'|refuse\(\w+, order, '([a-z_]+)'/g)) codes.add(m[1] ?? m[2]);
  }
  assert.ok(codes.size > 25);
  for (const c of codes) if (!internal.includes(c)) assert.notEqual(reason(c), plain, c);
  assert.equal(reason('needs_range'), 'Needs an archery range first.');
});
test('soldiers at home in their own castle are not an attack; castles rising and falling are news', () => {
  const s = found(); addCastle(s, { side: 1, x: 200, z: 0 }); addSquad(s, { side: 1, kind: 'spear', x: 205, z: 8 });
  assert.equal(foesOut(s).length, 0); assert.equal(attackNews({ type: 'attack_over' }, s), 'The attack is over.');
  assert.equal(attackLine({ ...s, director: { attackers: 0, nextAt: s.t + 60 } }).kind, 'next');
  assert.equal(attackNews({ type: 'enemy_castle', x: 200, z: 0 }, s), 'They are building a castle to the east.');
  assert.equal(attackNews({ type: 'castle_fallen', side: 1, jackpot: 250.4 }, s), 'Their castle has fallen. You take 250 XP.');
});
test('the search also weighs the map lane\'s own sites', () => {
  const map = makeMap(7), sites = castleSites(map), seen = [], search = siteSearch(map, (m, x, z) => { seen.push(x + ',' + z); return null; }, undefined, sites);
  while (!search.step());
  assert.ok(sites.length); for (const q of sites) assert.ok(seen.includes(q.x + ',' + q.z));
});
test('the ground screen opens on a strong spot', () => {
  for (const seed of [1, 7]) { const map = makeMap(seed), q = bestOf(map, siteReport, castleSites(map)); assert.ok(q && siteReport(map, q.x, q.z).score > 0.4 && Math.max(Math.abs(q.x), Math.abs(q.z)) <= map.size * 0.27, `seed ${seed}`); }
  const weak = makeMap(1010), any = bestOf(weak, siteReport, castleSites(weak)); assert.ok(siteReport(weak, any.x, any.z).score > 0.4, 'looks further when the middle is weak');
  assert.equal(bestOf(null, siteReport, []), null);
});
test('stop a building and a fence half way: the refund shown is the refund paid', () => {
  const s = found(), c = playerCastle(s); s.sides[0].xp = 300;
  run(s, 1, [{ type: 'build', castle: c.id, kind: 'barracks' }, { type: 'build', castle: c.id, kind: 'stakes' }]);
  for (const job of [c.buildings.find((b) => b.kind === 'barracks'), c.town.work[0]]) {
    const info = jobInfo(job), before = s.sides[0].xp;
    assert.ok(info.back > 0 && info.name);
    const seen = run(s, 0.1, [cancelOrder(c, job)]);
    assert.ok(!seen.some((e) => e.type === 'refused'));
    assert.ok(Math.abs(s.sides[0].xp - before - info.back) < 0.5, `${info.name}: ${s.sides[0].xp - before} v ${info.back}`);
    assert.equal(cancelOrder(c, job), null, 'a job already gone sends nothing');
  }
  assert.equal(jobInfo({ kind: 'tent', done: 1, paid: 10 }), null);
});
test('the Army tab shows the ceiling only when the rules have one', () => {
  const s = found(), n = s.squads.filter((q) => q.side === 0).length;
  assert.equal(armyLine(s, {}), '');
  assert.equal(armyLine(s, { armyLimit: () => 12 }), `${n} of 12 squads`);
  assert.equal(armyLine(s, { armyLimit: () => n }), `${n} of ${n} squads. No room for more.`);
});
test('the Army tab shows the real town\'s ceiling, and stops where the town stops', () => {
  const s = found(), c = playerCastle(s), { squads, limit } = rules.armySize(s, c);
  assert.equal(armyLine(s, rules), `${squads} of ${limit} squads. More people, more squads.`);
  while (rules.armySize(s, c).squads < rules.armySize(s, c).limit) addSquad(s, { side: 0, kind: 'spear', x: 5, z: 40 });
  assert.match(armyLine(s, rules), /No room for more\. More people/);
});
test('the army marches with the carts and ends up at the new camp', () => {
  const map = makeMap(1), s = newGame({ seed: 1, systems: { makeMap: () => map } }), search = siteSearch(map, siteReport);
  while (!search.step());
  const [home, ...rest] = search.best;
  step(s, 0.1, [{ type: 'found', x: home.x, z: home.z }]); s.sides[0].xp = 400; s.director.nextAt = 1e6;
  const c = playerCastle(s), to = rest.map((b) => ({ ...b, r: town.moveReport(s, c.id, b.x, b.z) })).filter((b) => b.r.ok).sort((a, b) => a.r.seconds - b.r.seconds)[0];
  const orders = escortOrders(s, c, to.x, to.z), own = s.squads.filter((q) => q.side === 0);
  assert.equal(orders.length, own.length);
  const seen = run(s, Math.ceil(to.r.seconds) + 60, [{ type: 'move', castle: c.id, x: to.x, z: to.z }, ...orders]);
  assert.ok(!seen.some((e) => e.type === 'refused' && !e.order?.side));
  for (const q of own) assert.ok(Math.hypot(q.x - to.x, q.z - to.z) < 70, `squad ${q.id} is ${Math.hypot(q.x - to.x, q.z - to.z).toFixed(0)} m away`);
});
test('"Best spots" skips a spot an enemy castle now stands on', () => {
  const map = makeMap(1), s = newGame({ seed: 1, systems: { makeMap: () => map } }), search = siteSearch(map, siteReport);
  while (!search.step());
  const [home, ...rest] = search.best;
  step(s, 0.1, [{ type: 'found', x: home.x, z: home.z }]); s.sides[0].xp = 400;
  const c = playerCastle(s), ok = (q) => town.moveReport(s, c.id, q.x, q.z).ok, open = rest.filter(ok);
  assert.ok(open.length >= 2);
  addCastle(s, { side: 1, x: open[0].x, z: open[0].z });
  assert.equal(ok(open[0]), false);
  const [first, at] = nextOpen(open, 0, ok); assert.equal(first, open[1]); assert.equal(at, 2);
  assert.equal(nextOpen(open, 1, () => false)[0], open[1], 'with none open it still shows one, and the card says why not');
});
