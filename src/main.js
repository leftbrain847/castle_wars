// The page: title, pick a side, then the frame loop that joins the sim, the picture and the HUD.
import { newGame, step, save, load } from './sim/game.js';
import { ACT } from './sim/state.js';
import { KIND_BY_ID, STEP, FIGHT, ARCHERY, SIEGE } from './config/battle.js';
import { createUI, describeSave } from './ui/index.js';
import { pictureSteps, createPicture } from './render/index.js';
import { attachGestures } from './render/gestures.js';
import { createClock } from './clock.js';
import { createSaves, SAVES } from './saves.js';
import * as town from './town/index.js';
import * as ground from './map/index.js';
import { keepMap } from './map/ready.js';
import { rules } from './rules.js';
import { VIEW } from './config/view.js';
import { teamColor } from './config/render.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view'), title = $('title'), said = $('said'), bar = title.querySelector('#bar i');
const names = { kindList: KIND_BY_ID, blows: { attack: FIGHT.blowAt, shoot: ARCHERY.looseAt, engine: SIEGE.loadShare + (1 - SIEGE.loadShare) * SIEGE.releaseAt }, acts: Object.keys(ACT).sort((a, b) => ACT[a] - ACT[b]) };
// the map and town the page plays with; game.js joins the rest (tests/page.test.mjs checks these four)
const systems = { makeMap: ground.makeMap, findPath: ground.findPath, townOrder: town.townOrder, townStep: town.townStep };
const kept = { ...systems, makeMap: keepMap(systems.makeMap) }; // the map behind the title is the one played: made, walked and weighed up once
const frame = () => new Promise((ok) => requestAnimationFrame(ok));
const say = (text, share) => { said.textContent = text; if (share != null) bar.style.transform = `scaleX(${share})`; };
const saves = createSaves((() => { try { return localStorage; } catch { return null; } })());
const freshSeed = () => (Date.now() ^ (Math.random() * 2 ** 32)) >>> 0;

const tapped = () => new Promise((ok) => { title.disabled = false; title.addEventListener('click', ok, { once: true }); });

async function makePicture(state, from = null) {
  from?.dispose(state); const { P, scene, steps } = pictureSteps({ canvas, state, names, from });
  for (let i = 0; i < steps.length; i++) { say(steps[i][0], i / (steps.length + 1)); await frame(); steps[i][1](); }
  say('Making it shine', steps.length / (steps.length + 1)); await frame();
  const pic = createPicture({ P, scene });
  if (P.renderer.compileAsync) await P.renderer.compileAsync(scene, P.camera);
  return pic;
}

let carrying = false; // from picking "Carry on" until that game's first frame is drawn

async function start() {
  let state = newGame({ seed: freshSeed(), systems: kept }), pic = await makePicture(state), running = false, hands = null, last = 0, sinceSave = 0;
  let spare = state.seed; // the map drawn behind the title is the first one played, so it is only built once
  const clock = createClock(STEP), fit = () => pic.resize(innerWidth, innerHeight, devicePixelRatio); fit(); addEventListener('resize', fit);
  pic.draw(state, 1, 0); // the first draw behind the title, so the first one the player sees is quick
  title.classList.add('ready'); say('Tap to start', 1); await tapped(); title.classList.add('gone');

  const view = { project: (x, y, z) => pic.view.project(x, y, z, innerWidth, innerHeight, {}), focus: () => pic.view.focus(), get yaw() { return pic.view.yaw; },
    lookAt: (x, z, o = {}) => pic.view.goTo(x, z, o.r > 0 ? { dist: Math.max(pic.view.dist, pic.view.distFor(o.r, innerWidth, innerHeight)) } : {}) };
  const ui = createUI({ root: $('ui'), view, rules, newSeed: () => { const s = spare; spare = freshSeed(); return s; }, onNew: () => { running = false; saves.clear(); play(null).catch(failed); } });
  const keep = () => { if (running && state.status === 'play') saves.write(save(state)); };

  /** From the colour pick to the first frame of a game: the first one, a carried-on one, or another after losing. */
  async function play(saved) {
    const pick = await ui.choose({ saved }); let next = null;
    title.classList.remove('gone', 'ready'); title.disabled = true; say('Laying out the land', 0); await frame(); await frame(); // another map takes a moment: the title is up before it starts
    carrying = !!pick.load; if (pick.load) { try { next = load(pick.load, { systems: kept }); } catch (e) { console.warn(e.message); saves.clear(); } }
    next ??= newGame({ seed: pick.seed ?? freshSeed(), color: pick.color, foe: pick.foe, ages: pick.ages, systems: kept });
    document.documentElement.style.setProperty('--team', teamColor(next.sides[0].color));
    hands?.detach(); state = next; pic = await makePicture(state, pic); fit(); ui.takeOrders(); ui.rate = 1; clock.reset();
    const own = state.castles.find((c) => c.id === state.sides[0].castleId); // a carried-on game opens on your castle, a new one high over the map
    pic.view.goTo(own?.x ?? 0, own?.z ?? 0, { dist: own ? VIEW.dist.start : VIEW.dist.site, clear: !!own });
    hands = attachGestures(canvas, pic.view, { onTap(px, py) { const p = pic.pick(px, py); if (p) ui.tap({ x: p.x, z: p.z, clientX: px, clientY: py }); } });
    for (let i = 0; i < 2; i++) { pic.draw(state, 1, 0.02, ui.marks); await frame(); } // everything is drawn once before the title lifts
    title.classList.add('gone'); last = performance.now(); sinceSave = 0; running = true; requestAnimationFrame(loop);
  }

  /** The yurt's door and gate face the player, so the town goes up behind it and not in front. */
  const facing = (o) => (o.type === 'found' && o.gateAngle === undefined ? { ...o, gateAngle: pic.view.clearYaw(o.x, o.z, VIEW.dist.start) + Math.PI } : o);
  function turn() {
    step(state, STEP, ui.takeOrders().map(facing)); pic.stepped(state); ui.stepped(state);
    for (const e of state.events) if (e.type === 'founded' && e.castle === state.sides[0].castleId) pic.view.goTo(e.x, e.z, { dist: VIEW.dist.start, clear: true });
    if (state.status === 'lost' || state.status === 'won') saves.clear();
  }
  function loop(now) {
    if (!running) return; if (carrying) { try { frameOf(now); } catch (e) { running = false; failed(e); } } else frameOf(now);
    if (running) requestAnimationFrame(loop);
  }
  function frameOf(now) {
    const dt = Math.min(0.25, Math.max(0, now - last) / 1000); last = now;
    const a = clock.advance(dt, ui.rate, turn); pic.draw(state, a, dt, ui.marks); ui.update(state, dt); carrying = false;
    if ((sinceSave += dt) > SAVES.everyS) { sinceSave = 0; keep(); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); if (running) ui.pause(); } last = performance.now(); }); addEventListener('pagehide', keep);
  window.castle_wars = { get state() { return state; }, get pic() { return pic; }, get running() { return running; }, ui, turn }; // for the play-through script

  const json = saves.read(), what = json && describeSave(json);
  await play(what ? { json, what } : null);
}
const failed = (e) => { console.error(e); if (carrying) saves.clear(); // a save that can't be played is not offered again
  title.classList.remove('gone', 'ready'); title.disabled = true; say('Something went wrong. Reload to try again.'); };

start().catch(failed);
