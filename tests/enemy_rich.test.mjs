// What an enemy does with XP to spare.
import { test } from 'node:test';
import assert from 'node:assert';
import { shop } from '../src/enemy/purse.js';
import { ALL, KINDS } from './enemy_helpers.mjs';

function average(budget) {
  let cost = 0, squads = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const limit = { budget, squads: 6, soldiers: 180 };
    const list = shop({ rng: seed * 7919, style: null }, { kinds: KINDS, unlocked: new Set(ALL), walled: true, opening: false, limit });
    const spent = list.reduce((sum, kind) => sum + KINDS[kind].cost, 0);
    assert.ok(spent <= budget);
    cost += spent; squads += list.length;
  }
  return cost / squads;
}

test('a rich enemy fills its places with better soldiers than a poor one', () => {
  assert.ok(average(900) > average(180) * 1.3, `${average(180)} then ${average(900)}`);
});
