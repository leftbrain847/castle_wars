#!/usr/bin/env node
// Plays the start of the game in a headless browser the way a thumb would, takes pictures and fails on any page error.
//   node scripts/play_through.mjs [--page dist/castle_wars.html] [--w 430] [--h 932] [--out /tmp/play] [--seconds 60]
// Without --page it runs the source files as they are, with three from --three / THREE_DIR (default node_modules/three).
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const w = +flag('w', 430), h = +flag('h', 932), out = resolve(flag('out', '/tmp/play')), seconds = +flag('seconds', 60), pageFile = flag('page');
const three = resolve(flag('three', process.env.THREE_DIR ?? join(ROOT, 'node_modules/three'))); mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.bin': 'application/octet-stream', '.webp': 'image/webp' };
const loose = () => readFileSync(join(ROOT, 'src/page/index.html'), 'utf8').replace('<!-- BUNDLE -->', '<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module" src="/repo/src/main.js"></script>');
const under = (dir, rel) => { const f = resolve(dir, rel), r = relative(dir, f); return r && !r.startsWith('..') && !isAbsolute(r) && existsSync(f) && !statSync(f).isDirectory() ? f : null; };

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_DIR ?? '/opt/node22/lib/node_modules') + '/')('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [], said = (...a) => console.log(...a);
try {
  const tab = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); tab.setDefaultTimeout(180000);
  tab.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 900))); tab.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
  await tab.route('**/*', (r) => { // nothing but our own files: a page that asks for anything else fails here
    const u = new URL(r.request().url()); if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue();
    if (u.host !== 'play.local') { errors.push(`asked for ${u.href}`); return r.abort(); }
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: pageFile ? readFileSync(resolve(pageFile), 'utf8') : loose() });
    if (u.pathname === '/favicon.ico') return r.fulfill({ status: 204, body: '' });
    const f = u.pathname.startsWith('/repo/') ? under(ROOT, u.pathname.slice(6)) : u.pathname.startsWith('/three/') ? under(three, u.pathname.slice(7)) : null;
    if (!f) { errors.push(`missing ${u.pathname}`); return r.fulfill({ status: 404, body: '' }); }
    return r.fulfill({ body: readFileSync(f), contentType: TYPES[extname(f)] ?? 'application/octet-stream' });
  });
  const shot = async (name) => { await tab.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 88 }); said('picture', name); };
  const t0 = Date.now(); await tab.goto('http://play.local/'); await tab.waitForSelector('#title.ready'); said('title ready', Date.now() - t0, 'ms here (software drawing; compare only with itself)'); await shot('1_title');
  await tab.click('#title'); await tab.waitForSelector('.cw-choose .cw-go'); await tab.waitForTimeout(700); await shot('2_colour');
  await tab.click('.cw-choose .cw-go'); await tab.waitForFunction(() => window.castle_wars && document.querySelector('#title.gone')); await tab.waitForTimeout(1500); await shot('3_ground');
  // tap spots until one can be founded on
  let ok = false; for (const [x, y] of [[0.5, 0.5], [0.4, 0.4], [0.62, 0.42], [0.3, 0.3], [0.7, 0.3], [0.5, 0.25]]) {
    await tab.touchscreen.tap(w * x, h * y); await tab.waitForTimeout(500); const go = tab.locator('.cw-site .cw-go'); if (!(await go.count()) || !(await go.isEnabled())) continue;
    if (!ok) await shot('4_spot'); await go.click(); await tab.waitForTimeout(1200); ok = await tab.evaluate(() => window.castle_wars.state.status === 'play'); if (ok) break;
  }
  if (!ok) errors.push('no tapped spot could be founded on'); else {
    await shot('5_founded');
    // the sim is quick, the software picture is not: run the seconds without drawing, then look
    const run = (s) => tab.evaluate((s) => { const { state, pic, ui } = window.castle_wars, n = s * 10; return import('/repo/src/sim/index.js').then((m) => { for (let i = 0; i < n; i++) { m.step(state, 0.1, ui.takeOrders()); pic.stepped(state); } }); }, s);
    if (!pageFile) for (let done = 0, i = 6; done < seconds; done += Math.ceil(seconds / 3), i++) { await run(Math.ceil(seconds / 3)); await tab.waitForTimeout(1200); await shot(`${i}_after_${done + Math.ceil(seconds / 3)}s`); }
    said(JSON.stringify(await tab.evaluate(() => { const { state, pic } = window.castle_wars, i = pic.renderer.info; return { t: +state.t.toFixed(1), status: state.status, units: state.units.n, castles: state.castles.length, squads: state.squads.length, draws: i.render.calls, triangles: i.render.triangles, shaders: i.programs.length, textures: i.memory.textures }; })));
  }
} catch (e) { errors.push(String(e.message ?? e).slice(0, 900)); } finally { await browser.close(); }
for (const e of [...new Set(errors)]) console.error('PROBLEM', e);
process.exit(errors.length ? 1 : 0);
