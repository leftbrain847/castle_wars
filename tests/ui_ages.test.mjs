import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AGES, AGE_MINUTES } from '../src/config/ages.js';
import { SOUND } from '../src/config/sound.js';
import { agesStep } from '../src/enemy/ages.js';
import { ageLine } from '../src/ui/ages.js';
import { attackNews } from '../src/ui/map_logic.js';
import { rules } from '../src/rules.js';

const S = AGE_MINUTES * 60, game = (t) => ({ t, sides: [{ id: 0, unlocked: new Set() }, { id: 1, unlocked: new Set() }], events: [], settings: { ages: { on: true } } });
const at = (t) => { const s = game(t); agesStep(s, 0.1); return s; };

test('nothing about ages shows until the rules switch them on, or when this game has them off', () => {
  const s = at(S + 5);
  assert.equal(ageLine(s, {}), null); assert.equal(ageLine(s, { ages: { on: false } }), null);
  assert.equal(ageLine({ ...s, settings: { ages: { on: false } } }, { ages: { on: true } }), null);
  if (!rules.ages?.on) assert.equal(ageLine(s, rules), null, 'the game as it is now');
});
test('the card names the age, the next one and the time left, from the real clock', () => {
  const on = { ages: { on: true } }, a = ageLine(at(S + 60), on);
  assert.equal(a.name, AGES[1].name);
  assert.equal(a.next, `${AGES[2].name} in ${AGE_MINUTES - 1}:00`);
  assert.ok(Math.abs(a.share - 1 / AGE_MINUTES) < 1e-9);
  const last = ageLine(at(S * (AGES.length + 3)), on);
  assert.deepEqual([last.name, last.next, last.share], [AGES.at(-1).name, 'The last age', 1]);
});
test('opening an age is news with a sound', () => {
  const s = at(S + 1), e = s.events.find((q) => q.type === 'age_opened');
  assert.match(attackNews(e, s), new RegExp(AGES[1].name)); assert.ok(SOUND.sounds.age_opened);
});
