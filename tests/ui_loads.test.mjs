import { test } from 'node:test';
import assert from 'node:assert/strict';
test('every HUD file parses and its imports resolve (the other tests only load the parts without a page)', async () => {
  const ui = await import('../src/ui/index.js');
  assert.equal(typeof ui.createUI, 'function');
});
