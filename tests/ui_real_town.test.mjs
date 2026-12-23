// The HUD against the real town and sim, so a change of name on either side fails here and not on a phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/sim/game.js';
import * as town from '../src/town/index.js';
import { BUILDINGS, RECRUITS } from '../src/config/town.js';
import { ICONS } from '../src/ui/icons.js';
import { playerCastle, sheetRows, threat } from '../src/ui/build_logic.js';
import { makeMap, siteReport } from '../src/map/index.js';
import { siteRows, siteSearch } from '../src/ui/site_words.js';
import { addSquad } from '../src/sim/state.js';
import { attackNews } from '../src/ui/map_logic.js';
import { hasTown, homesLine, moodOf } from '../src/ui/grow_logic.js';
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
test('tapping the attack notice goes to the enemy nearest the castle, or to where the warning came from', () => {
  const s = found();
  assert.equal(threat(s), null);
  s.director.coming = { points: [{ x: 200, z: -90 }] };
  assert.deepEqual(threat(s), { x: 200, z: -90 });
  addSquad(s, { side: 1, kind: 'spear', x: 150, z: 0 }); const near = addSquad(s, { side: 1, kind: 'spear', x: 60, z: 0 });
  assert.equal(threat(s).id, near.id);
  near.n = 0;
  assert.equal(threat(s).x > 100, true, 'a fallen squad is no threat');
});
