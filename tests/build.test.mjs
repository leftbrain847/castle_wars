import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildPage } from '../scripts/build.mjs';

test('the game builds into one page that asks for nothing outside itself', async () => {
  const html = await buildPage(fileURLToPath(new URL('..', import.meta.url)));
  assert.ok(html.length > 200_000 && html.length < 12_000_000, `${html.length} bytes`);
  const markup = html.replace(/<script>[\s\S]*<\/script>/, ''); // the page around the code
  assert.doesNotMatch(markup, /(src|href)\s*=|@import|url\(/i);
  assert.doesNotMatch(html, /<!-- BUNDLE -->/);
});
