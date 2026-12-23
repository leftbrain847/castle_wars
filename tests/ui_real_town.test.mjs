// The HUD against the real town and sim, so a change of name on either side fails here and not on a phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/sim/game.js';
import * as town from '../src/town/index.js';
import { BUILDINGS, RECRUITS } from '../src/config/town.js';
import { ICONS } from '../src/ui/icons.js';
import { playerCastle, sheetRows } from '../src/ui/build_logic.js';
import { makeMap, siteReport } from '../src/map/index.js';
import { siteRows, siteSearch } from '../src/ui/site_words.js';
import { cardNames } from '../src/ui/squad_logic.js';
import { addSquad } from '../src/sim/state.js';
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
