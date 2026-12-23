#!/usr/bin/env node
// Plays the start of the game in a headless browser the way a thumb would, takes pictures and fails on any page error.
//   node scripts/play_through.mjs [--page dist/castle_wars.html] [--w 430] [--h 932] [--out /tmp/play] [--seconds 60] [--idle yes]
// --seconds: how long to go on after the first building; the game may end before that. --idle yes: build nothing.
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
    // the sim is quick, the software picture is not: run the time without drawing it, then look
    const run = (s) => tab.evaluate((s) => { const g = window.castle_wars; for (let i = 0; i < s * 10 && g.state.status === 'play'; i++) g.turn(); return g.state.status; }, s);
    const facts = () => tab.evaluate(() => { const { state } = window.castle_wars, c = state.castles[0]; return { t: Math.round(state.t), status: state.status, xp: Math.round(state.sides[0].xp), built: c?.buildings.map((b) => b.kind + (b.done < 1 ? '*' : '')), squads: state.squads.filter((q) => !q.side).length, wave: state.director.wave, keep: Math.round(c?.keepHp ?? 0) }; });
    const press = async (sel, what) => { const b = tab.locator(sel).first(); if (!(await b.count()) || !(await b.isVisible()) || !(await b.isEnabled())) { said('not there yet:', what); return false; } await b.tap(); await tab.waitForTimeout(350); return true; };
    // plant a flag with the first squad, on empty ground: a tap on its own marker lets go of it instead
    if (await press('.cw-strip .cw-squad:not(.cw-everyone)', 'a squad')) { await tab.touchscreen.tap(w * 0.24, h * (w > h ? 0.5 : 0.64)); await tab.waitForTimeout(400); const f = await tab.evaluate(() => window.castle_wars.state.squads.some((q) => !q.side && q.flag)); if (!f) errors.push('tapping the ground did not plant a flag'); await shot('6_flag'); await press('.cw-orders .cw-x', 'done with the squad'); }
    // build the first thing on the list that can be paid for, then hire
    const build = async (tabName, label) => { if (!(await press('.cw-build', 'Build'))) return false; await press(`.cw-tabs button:has-text("${tabName}")`, tabName); const row = tab.locator('.cw-item:not([disabled]):not([aria-disabled="true"])').filter({ hasText: label }).first(); if (!(await row.count())) { said('cannot buy', label); await press('.cw-sheet .cw-x', 'close'); return false; } await row.tap(); await tab.waitForTimeout(500); await press('.cw-placing .cw-go', `place ${label}`); await tab.waitForTimeout(500); await press('.cw-sheet .cw-x', 'close'); return true; };
    if (flag('idle') === undefined) { if (await press('.cw-build', 'Build')) { await shot('7_build_list'); await press('.cw-sheet .cw-x', 'close'); } await build('Town', 'Barracks'); await run(5); await tab.waitForTimeout(500); await shot('8_building'); await run(60); await build('Army', 'Spear'); await run(5); }
    said(JSON.stringify(await facts())); await tab.waitForTimeout(600); await shot('9_town');
    let n = 10; for (let t = 0; t < seconds; t += 60) { const st = await run(60); if (t % 180 === 0 || st !== 'play') { await tab.waitForTimeout(900); said(JSON.stringify(await facts())); await shot(`${n++}_${Math.round(t + 60)}s`); } if (st !== 'play') break; }
    if ((await facts()).status !== 'play') { await tab.waitForTimeout(600); if (!(await press('.cw-menu .cw-go:has-text("Start a new war")', 'Start a new war'))) errors.push('no way to start again after the end'); else { await tab.waitForSelector('.cw-choose .cw-go'); await tab.tap('.cw-choose .cw-go'); await tab.waitForFunction(() => window.castle_wars.running && window.castle_wars.state.status === 'site'); await tab.waitForTimeout(900); await shot(`${n++}_again`); said('started again'); } }
    said(JSON.stringify(await tab.evaluate(() => { const { state, pic } = window.castle_wars, i = pic.renderer.info; return { t: +state.t.toFixed(1), status: state.status, units: state.units.n, castles: state.castles.length, squads: state.squads.length, draws: i.render.calls, triangles: i.render.triangles, shaders: i.programs.length, textures: i.memory.textures }; })));
  }
} catch (e) { errors.push(String(e.message ?? e).slice(0, 900)); } finally { await browser.close(); }
for (const e of [...new Set(errors)]) console.error('PROBLEM', e);
process.exit(errors.length ? 1 : 0);
