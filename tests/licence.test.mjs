import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildPage, BUILD } from '../scripts/build.mjs';
const root = fileURLToPath(new URL('..', import.meta.url));

test('every package the page contains brings its licence text', async () => {
  const html = await buildPage(root), deps = Object.keys(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).dependencies);
  assert.match(html, /Permission is hereby granted, free of charge/); assert.match(html, /three\.js authors/i);
  for (const d of deps) assert.ok(Object.values(BUILD.licences).some((f) => f.includes(`node_modules/${d}/`)), `${d} has no licence in BUILD.licences`);
});
