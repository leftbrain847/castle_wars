import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UI } from '../src/config/ui.js';
import { theme, contrast, apart, colorById, foeOf } from '../src/ui/palette.js';
import { siteRows, siteVerdict, siteSearch } from '../src/ui/site_words.js';
import { fakeMap, fakeRules } from './ui_demo/fake.js';

test('every army faces one it can be told apart from, colour-blind or not', () => {
  for (const c of UI.colors) {
    const foe = foeOf(c);
    assert.notEqual(foe.id, c.id);
    assert.ok(apart(c.hex, foe.hex) >= UI.foeMinDistance, `${c.id} v ${foe.id}: ${apart(c.hex, foe.hex).toFixed(1)}`);
  }
});
test('text is readable on every team colour and panel', () => {
  for (const c of UI.colors) {
    const t = theme(c.hex, foeOf(c).hex);
    assert.ok(contrast(t['--team'], t['--on-team']) >= 4.4, `${c.id} button ${contrast(t['--team'], t['--on-team']).toFixed(2)}`);
    for (const p of ['--panel', '--panel-up']) assert.ok(contrast(t[p], '#f4f6f3') >= 7, `${c.id} ${p}`);
  }
});
test('unknown colours fall back instead of breaking the page', () => {
  assert.equal(colorById('nope').id, UI.colors[0].id);
  assert.equal(colorById('#b3261e').hex, '#b3261e');
});

test('a strong small spot says both what it gives and what it costs', () => {
  const rep = { ok: true, height: 12, water: 90, room: 900, forest: 0.1, ways: 2 };
  assert.equal(siteVerdict(rep), 'Easy to defend, but you will soon need to expand or move.');
  assert.deepEqual(siteRows(rep).map((r) => r.word), ['Commanding', 'Far', 'Tight', 'Two ways in', 'Some trees']);
});
test('missing fields give no row, no water gives a row, a refusal gives its reason', () => {
  assert.deepEqual(siteRows({ ok: true, height: 2 }).map((r) => r.id), ['height']);
  assert.equal(siteRows({ ok: true, water: Infinity })[0].word, 'None near');
  assert.equal(siteVerdict({ ok: true }), 'Plant the yurt here?', 'no facts, no claims');
  assert.equal(siteVerdict({ ok: false, why: 'That is open water.' }), 'That is open water.');
});
test('the search finds good spots, spread out, a few each frame', () => {
  const map = fakeMap(), search = siteSearch(map, fakeRules.siteReport);
  let frames = 1;
  while (!search.step()) frames++;
  assert.ok(frames >= (UI.site.grid ** 2) / UI.site.perFrame - 1, 'work is spread over frames');
  assert.ok(search.best.length > 1);
  for (const [i, a] of search.best.entries()) {
    assert.ok(fakeRules.siteReport(map, a.x, a.z).ok);
    for (const b of search.best.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= map.size * UI.site.apart);
  }
  assert.ok(search.best[0].score >= search.best.at(-1).score);
});
