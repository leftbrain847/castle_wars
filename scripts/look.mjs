#!/usr/bin/env node
// Headless pictures of the game's drawing code.
//   node scripts/look.mjs world --q view=game --w 430 --h 932 --out x.jpg
//   node scripts/look.mjs path/to/page.js --w 932 --h 430 --out x.jpg
// A page is a module whose default export gets { canvas, w, h, params } and returns the picture as a data URL
// (or nothing, having drawn once on the canvas). Repo files are served under /repo/, three under 'three'.
// Flags or env: --three / THREE_DIR (default node_modules/three), PLAYWRIGHT_DIR.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { dirname, extname, resolve, relative, isAbsolute, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), flags = {};
let page;
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) flags[args[i].slice(2)] = args[++i];
  else page = args[i];
}
if (!page) { console.error('usage: node scripts/look.mjs <page.js | world> [--w 430] [--h 932] [--out x.jpg] [--q view=far] [--three dir]'); process.exit(2); }
const w = +(flags.w || 430), h = +(flags.h || 932), out = flags.out || 'look.jpg';
const three = resolve(flags.three || process.env.THREE_DIR || resolve(ROOT, 'node_modules/three'));
if (!existsSync(resolve(three, 'build/three.module.js'))) { console.error(`three not found in ${three}; set THREE_DIR`); process.exit(2); }

// named scenes built in: the land, trees, castles and light on the made-up game
const SCENES = {
  world: `
import * as THREE from 'three';
import { fakeState } from '/repo/tests/fixtures/fake_state.mjs';
import { createLand } from '/repo/src/render/land.js';
import { createTrees } from '/repo/src/render/trees.js';
import { createCastles } from '/repo/src/render/castles.js';
import { createLight } from '/repo/src/render/light.js';
import { VIEW } from '/repo/src/config/view.js';
export default function ({ canvas, w, h, params }) {
  const state = fakeState(), scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h, false);
  if (params.get('extras')) { // a second castle with the later kinds, damage, a breach and half-built things
    const c = state.castles[0], add = (id, kind, x, z, ry = 0, done = 1) => c.buildings.push({ id, kind, x, z, ry, done, hp: 100 });
    add(20, 'gatehouse', 0, 32); add(21, 'tower', 32, 0); add(22, 'watchtower', -32, 0); add(23, 'granary', -22, -12, 0, 0.6);
    add(24, 'stables', 20, 16, -2.3); add(25, 'workshop', -20, -2, 1.5); add(26, 'elephant_yard', 0, -23, 0); add(27, 'tent', 12, 22);
    c.rings[1].segs = c.rings[1].segs.map((v, i) => (i === 2 || i === 21 ? 0 : i === 1 || i === 3 || i === 20 ? 200 : 500));
    c.rings[0].segs = c.rings[0].segs.map((v, i) => (i === 2 ? 0 : i === 3 ? 60 : 150));
  }
  const light = createLight(scene, renderer, { phone: true }), land = createLand(state.map), trees = createTrees(state.map), castles = createCastles({ map: state.map, sides: state.sides });
  scene.add(land.group, trees.group, castles.group);
  const view = params.get('view') || 'game';
  const views = { // focus x, focus z, distance, yaw
    game: [0, 12, VIEW.dist.start, 0], far: [0, -20, 560, 0], max: [0, 0, VIEW.dist.max, 0], wall: [8, 30, 28, 0.45],
    camp: [80, -130, 50, 0.3], lake: [-105, 20, 90, -0.5], town: [0, -2, 52, 0.25], forest: [40, -95, 60, 0],
  };
  let [fx, fz, dist, yaw] = views[view] || views.game;
  dist = +(params.get('dist') || dist); yaw = +(params.get('yaw') || yaw);
  const k = Math.max(0, Math.min(1, (dist - VIEW.dist.min) / (VIEW.dist.max - VIEW.dist.min)));
  const pitch = VIEW.pitch.near + (VIEW.pitch.far - VIEW.pitch.near) * k, fy = state.map.height(fx, fz) + VIEW.ground.lift;
  const camera = new THREE.PerspectiveCamera(VIEW.fov, w / h, VIEW.near, VIEW.far);
  camera.position.set(fx + Math.sin(yaw) * Math.cos(pitch) * dist, fy + Math.sin(pitch) * dist, fz + Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(fx, fy, fz);
  castles.update(state); trees.clear(state.castles); trees.update({ x: fx, z: fz }, camera, 0); land.update(camera, 0); light.update({ x: fx, y: fy, z: fz }, dist);
  renderer.render(scene, camera);
  console.log('stats', JSON.stringify({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, trees: trees.count, programs: renderer.info.programs.length }));
  return canvas.toDataURL('image/jpeg', 0.92);
}`,
};

const pageFile = SCENES[page] ? null : resolve(page);
if (pageFile && !existsSync(pageFile)) { console.error(`no page or scene "${page}"; scenes: ${Object.keys(SCENES)}`); process.exit(2); }
const q = new URLSearchParams(flags.q || '');
const entry = pageFile ? `/page/${basename(pageFile)}` : '/scene.js';
const html = `<!doctype html><meta charset=utf-8><style>html,body{margin:0}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<canvas id=c width=${w} height=${h}></canvas>
<script type=module>
import draw from '${entry}';
const canvas = document.getElementById('c');
window.picture = (await draw({ canvas, w: ${w}, h: ${h}, params: new URLSearchParams(${JSON.stringify(q.toString())}) })) || canvas.toDataURL('image/jpeg', 0.92);
</script>`;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
// only files inside the folder a route stands for
const inside = (dir, rel) => { const f = resolve(dir, rel), r = relative(dir, f); return r && r !== '..' && !r.startsWith('..' + sep) && !isAbsolute(r) ? f : null; };
const routes = { '/repo/': ROOT, '/three/': three, ...(pageFile ? { '/page/': dirname(pageFile) } : {}) };

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_DIR || '/opt/node22/lib/node_modules/') + '/')('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
try {
  const tab = await browser.newPage({ viewport: { width: w, height: h } });
  tab.on('pageerror', (e) => { failed = true; console.error('page error:', String(e.stack || e).slice(0, 1200)); });
  tab.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log(m.type(), t.slice(0, 600)); });
  await tab.route('http://look.local/**', (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    if (path === '/') return route.fulfill({ contentType: 'text/html', body: html });
    if (path === '/scene.js' && SCENES[page]) return route.fulfill({ contentType: 'text/javascript', body: SCENES[page] });
    const prefix = Object.keys(routes).find((p) => path.startsWith(p)), file = prefix && inside(routes[prefix], path.slice(prefix.length));
    if (!file || !existsSync(file) || statSync(file).isDirectory()) { if (path !== '/favicon.ico') { failed = true; console.error('missing file:', path); } return route.fulfill({ status: 404, body: '' }); }
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] || 'application/octet-stream' });
  });
  const started = Date.now();
  await tab.goto('http://look.local/');
  const deadline = Date.now() + 240000;
  while (!failed && !(await tab.evaluate(() => !!window.picture))) {
    if (Date.now() > deadline) throw new Error('timed out waiting for the picture');
    await tab.waitForTimeout(200);
  }
  if (!failed) {
    const url = await tab.evaluate(() => window.picture);
    writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
    console.log(out, `${w}x${h}`, Date.now() - started, 'ms');
  }
} catch (e) {
  failed = true; console.error(String(e.message || e));
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
