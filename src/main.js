// The page: title, pick a side, then the frame loop that joins the sim, the picture and the HUD.
import { newGame, step, save, load } from './sim/game.js';
import { ACT } from './sim/state.js';
import { KIND_BY_ID, STEP } from './config/battle.js';
import { createUI } from './ui/index.js';
import { pictureSteps, createPicture } from './render/index.js';
import { attachGestures } from './render/gestures.js';
import { createClock } from './clock.js';
import { createSaves, SAVES } from './saves.js';
import * as town from './town/index.js';
import * as ground from './map/index.js';
import { VIEW } from './config/view.js';
import { teamColor } from './config/render.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view'), title = $('title'), said = $('said'), bar = title.querySelector('#bar i');
const names = { kinds: KIND_BY_ID.map((k) => k.name), acts: Object.keys(ACT).sort((a, b) => ACT[a] - ACT[b]) };
// the map and town the page plays with; game.js joins the rest (tests/page.test.mjs checks these four)
const systems = { makeMap: ground.makeMap, findPath: ground.findPath, townOrder: town.townOrder, townStep: town.townStep };
const frame = () => new Promise((ok) => requestAnimationFrame(ok));
const say = (text, share) => { said.textContent = text; if (share != null) bar.style.transform = `scaleX(${share})`; };
const saves = createSaves((() => { try { return localStorage; } catch { return null; } })());
const freshSeed = () => (Date.now() ^ (Math.random() * 2 ** 32)) >>> 0;

/** The save, with the one line the colour pick shows about it; null when there is none worth carrying on. */
function savedGame() {
  const json = saves.read(); if (!json) return null;
  try { const min = Math.max(1, Math.round(JSON.parse(json).t / 60)); return { json, what: min === 1 ? 'one minute in' : `${min} minutes in` }; } catch { saves.clear(); return null; }
}
const tapped = () => new Promise((ok) => { title.disabled = false; title.addEventListener('click', ok, { once: true }); });

async function makePicture(state, renderer = null) { // one renderer for the page's whole life: its shaders stay ready for the next game
  const { P, scene, steps } = pictureSteps({ canvas, state, names, renderer });
  for (let i = 0; i < steps.length; i++) { say(steps[i][0], i / (steps.length + 1)); await frame(); steps[i][1](); }
  say('Making it shine', steps.length / (steps.length + 1)); await frame();
  const pic = createPicture({ P, scene });
  if (P.renderer.compileAsync) await P.renderer.compileAsync(scene, P.camera);
  return pic;
}

async function start() {
  let state = newGame({ seed: freshSeed(), systems }), pic = await makePicture(state);
  const view = { project: (x, y, z) => pic.view.project(x, y, z, innerWidth, innerHeight, {}), lookAt: (x, z) => pic.view.goTo(x, z), focus: () => pic.view.focus() };
  const fit = () => pic.resize(innerWidth, innerHeight, devicePixelRatio); fit(); addEventListener('resize', fit);
  pic.draw(state, 1, 0);
  title.classList.add('ready'); say('Tap to start', 1); await tapped(); title.classList.add('gone');

  const ui = createUI({ root: $('ui'), view, rules: { ...ground, ...town } }), saved = savedGame(), pick = await ui.choose({ saved });
  // the ground on screen is only right for the seed it was made from: another seed or a saved game is drawn again
  let next = null;
  if (pick.load) { try { next = load(pick.load, { systems }); } catch (e) { console.warn(e.message); saves.clear(); } }
  next ??= newGame({ seed: pick.seed ?? state.seed, color: pick.color, foe: pick.foe, systems });
  document.documentElement.style.setProperty('--team', teamColor(next.sides[0].color));
  title.classList.remove('gone', 'ready'); title.disabled = true; pic.dispose(); state = next; pic = await makePicture(state, pic.renderer); fit(); title.classList.add('gone');

  const own = state.castles.find((c) => c.id === state.sides[0].castleId); // a carried-on game opens on your castle, a new one high over the map
  pic.view.goTo(own?.x ?? 0, own?.z ?? 0, { dist: own ? VIEW.dist.start : VIEW.dist.site });
  const clock = createClock(STEP); let last = performance.now(), sinceSave = 0;
  attachGestures(canvas, pic.view, { onTap(px, py) { const p = pic.pick(px, py); if (p) ui.tap({ x: p.x, z: p.z, clientX: px, clientY: py }); } });
  const keep = () => { if (state.status === 'play') saves.write(save(state)); else if (state.status === 'lost' || state.status === 'won') saves.clear(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); last = performance.now(); }); addEventListener('pagehide', keep);

  window.castle_wars = { get state() { return state; }, pic, ui, clock }; // for the play-through script
  const loop = (now) => {
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    const a = clock.advance(dt, ui.rate ?? 1, () => { step(state, STEP, ui.takeOrders()); pic.stepped(state); for (const e of state.events) if (e.type === 'founded' && e.castle === state.sides[0].castleId) pic.view.goTo(e.x, e.z, { dist: VIEW.dist.start }); });
    pic.draw(state, a, dt); ui.update(state, dt);
    if ((sinceSave += dt) > SAVES.everyS) { sinceSave = 0; keep(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

start().catch((e) => { console.error(e); title.classList.remove('gone'); say('The game could not start. Reload to try again.'); });
