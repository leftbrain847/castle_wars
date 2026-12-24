import { test } from 'node:test';
import assert from 'node:assert/strict';
test('every HUD file parses and its imports resolve (the other tests only load the parts without a page)', async () => {
  const ui = await import('../src/ui/index.js');
  assert.equal(typeof ui.createUI, 'function');
});
test('a long row of squads scrolls inside the screen instead of widening the HUD', async () => {
  const { CSS } = await import('../src/ui/style.js');
  const rule = (name) => CSS.match(new RegExp(`(?:^|\\n)\\${name}\\{([^}]*)\\}`))?.[1] ?? '';
  assert.match(rule('.cw-squads'), /grid-template-columns:minmax\(0,1fr\)/); // without it the row's full width becomes the HUD's
  assert.match(rule('.cw-strip'), /overflow-x:auto/); assert.match(rule('.cw-strip'), /max-width:100%/);
});
