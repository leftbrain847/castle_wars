#!/usr/bin/env node
// Build the game as ONE self-contained page: three.js, the engine and all game code inline, nothing fetched from
// anywhere, so the day snapshot passes the sprint site check. Same way as undercover's scripts/build.mjs.
//   node scripts/build.mjs            -> dist/castle_wars.html (not committed; snapshot it)
//   node scripts/build.mjs --split    -> dist/split/ (index.html and its script as separate files; serve over http)
import { build as esbuild } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const BUILD = {
  entry: 'src/main.js', template: 'src/page/index.html', out: 'dist/castle_wars.html', splitOut: 'dist/split', marker: '<!-- BUNDLE -->',
  licences: { 'three.js': 'node_modules/three/LICENSE' }, // code by others: its licence text travels inside the page, as MIT asks
  target: ['es2020', 'safari15'],
  define: { 'import.meta.url': '"file:///castle_wars/"' }, // engine kits name folders from it; an inlined page has not got one
  loader: { '.bin': 'binary', '.webp': 'dataurl', '.png': 'dataurl' }, // assets go inside the page
};
const options = (root, C) => ({ entryPoints: [join(root, C.entry)], bundle: true, minify: true, define: C.define, loader: C.loader, target: C.target, legalComments: 'inline', logLevel: 'silent' });
const template = (root, C) => {
  const t = readFileSync(join(root, C.template), 'utf8'); if (!t.includes(C.marker)) throw new Error(`template has no ${C.marker}`);
  const notes = Object.entries(C.licences).map(([name, file]) => `<!--\n${name}\n\n${readFileSync(join(root, file), 'utf8').replace(/--+/g, '-').trim()}\n-->`).join('\n');
  return t.replace(C.marker, () => `${notes}\n${C.marker}`);
};

/** The whole game as one HTML text. */
export async function buildPage(root, C = BUILD) {
  const res = await esbuild({ ...options(root, C), format: 'iife', write: false });
  const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'); // a literal end tag in the code would end the script early
  return template(root, C).replace(C.marker, () => `<script>${js}</script>`);
}

/** The same page with its script beside it. Returns the folder. */
export async function buildSplit(root, C = BUILD, out = join(root, C.splitOut)) {
  rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  const res = await esbuild({ ...options(root, C), format: 'esm', outdir: out, entryNames: '[name]-[hash]', metafile: true });
  const main = basename(Object.keys(res.metafile.outputs).find((f) => f.endsWith('.js')));
  writeFileSync(join(out, 'index.html'), template(root, C).replace(C.marker, () => `<script type="module" src="${main}"></script>`)); return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  if (process.argv.includes('--split')) console.log(`build: ${await buildSplit(root)}`);
  else { const html = await buildPage(root), out = join(root, BUILD.out); mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, html); console.log(`build: ${out} (${(html.length / 1024).toFixed(0)} KB)`); }
}
