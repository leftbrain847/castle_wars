// The HUD. Plain DOM over the canvas: it reads the state, never changes it, and hands back orders.
// How the page uses it: docs/interfaces.md, "The HUD".
import { h, setVar, text } from './dom.js';
import { CSS } from './style.js';
import { theme, colorById, foeOf } from './palette.js';
import { chooseScreen } from './choose.js';
import { siteScreen } from './site.js';
import { squadLayer } from './squads.js';
import { statusBar } from './status.js';
import { buildLayer } from './build.js';
import { growLayer } from './grow.js';
import { reason } from './words.js';
import { createSound } from './sound.js';
import { SOUND } from '../config/sound.js';
import { minimap } from './minimap.js';
import { ageCard } from './ages.js';
import { gameMenu } from './menu.js';
import { attackNews } from './map_logic.js';
export { describeSave } from './map_logic.js';

/** `onNew()` is called when the player asks to give up this game and start over; left out, the page reloads. */
/** `rules` are the read-only questions the HUD may ask: { siteReport, ... }. A missing one hides what needs it. */
export function createUI({ root, view, rules = {}, onNew = () => location.reload(), newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] }) {
  const el = h('div', { class: 'cw-ui' });
  const style = h('style', {}, CSS);
  root.append(style, el);
  const sound = createSound({
    makeContext: () => new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(),
    storage: (() => { try { return localStorage; } catch { return null; } })(),
  });
  const orders = [], order = (o) => { orders.push(o); sound.play(SOUND.orders[o.type]); };
  // Phones allow sound only from inside a touch, and stop it again after a call or another app.
  const wake = () => sound.wake(), press = (e) => { if (e.target.closest?.('button')) sound.play('tap'); };
  for (const type of ['pointerdown', 'pointerup', 'keydown']) globalThis.addEventListener(type, wake, true);
  el.addEventListener('click', press);
  const soundKey = h('button', { class: 'cw-soft', type: 'button', onclick: () => { sound.set(!sound.on); text(soundKey, soundWord()); } });
  const soundWord = () => (sound.on ? 'Sound: on' : 'Sound: off');
  text(soundKey, soundWord());
  const across = (state) => (x, z) => { const p = view.project(x, state.map.height(x, z), z); return Math.max(-1, Math.min(1, (p.x / Math.max(1, el.clientWidth)) * 2 - 1)) * 0.7; };
  const marks = { selected: -1, all: false, site: null, ghost: null, ring: null };
  let site = null, squads = null, status = null, build = null, grow = null, map = null, age = null, menu = null, game = null, themed = null;

  function setTheme(color, foe) {
    themed = color.id + foe.id;
    for (const [k, v] of Object.entries(theme(color.hex, foe.hex))) setVar(el, k, v);
  }
  setTheme(colorById(), foeOf(colorById()));

  function leavePlay() {
    for (const part of [squads, build, grow, map, age, status]) part?.destroy();
    squads = build = grow = map = age = status = null;
  }

  // Without `stepped`, `update` listens for itself: at normal speed a frame is shorter than a step, so little is missed.
  let wired = false, heardAt = -1;
  function hear(state) {
    if (state.events.length) sound.hear(state.events, view.focus(), across(state));
    for (const e of state.events) {
      const news = attackNews(e, state);
      if (news) status?.say(news);
      if (e.type === 'moved' && e.castle === state.sides[0].castleId) view.lookAt(e.x, e.z);
      if (e.type !== 'refused' || (e.order?.side ?? 0) !== 0) continue;
      if (site && e.order?.type === 'found') site.refused(reason(e.why)); else { status?.say(reason(e.why)); sound.play('no'); }
    }
  }

  const ui = {
    el, marks, sound, rate: 1,
    choose({ saved = null } = {}) {
      menu?.hide(); leavePlay(); site?.destroy(); site = null; orders.length = 0; ui.rate = 1;
      return new Promise((onPick) => { chooseScreen({ root: el, setTheme, saved, onPick, newSeed, ages: !!rules.ages?.on }); });
    },
    /** Opens the pause screen: call it when the page is hidden. */
    pause() { menu?.pause(); },
    takeOrders() { return orders.splice(0); },
    tap(t) { if (site) site.tap(t); else if (grow?.busy) grow.tap(t); else if (build?.placing) build.tap(t); else squads?.tap(t); },
    /** Call after every sim step: the state's events are only there for that step. */
    stepped(state) { wired = true; hear(state); },
    update(state, dt = 0) {
      if (!wired && (state.t !== heardAt || state.status === 'site')) { heardAt = state.t; hear(state); }
      if (game !== state) { game = state; leavePlay(); site?.destroy(); site = null; } // another game: nothing of the last one stays
      const c = colorById(state.sides[0].color), f = colorById(state.sides[1]?.color ?? foeOf(c).id);
      if (themed !== c.id + f.id) setTheme(c, f);
      if (state.status === 'site') site ??= siteScreen({ root: el, view, rules, marks, order });
      else if (site) { site.destroy(); site = null; }
      if (site) {
        site.update(state);
      }
      if (state.status === 'play' && !squads) {
        squads = squadLayer({ root: el, view, marks, order, onPick: () => { build.close(); grow.close(); } });
        build = buildLayer({ root: el, view, rules, marks, order, onOpen: () => { squads.clear(); grow.close(); } });
        grow = growLayer({ root: el, view, rules, marks, order, onOpen: () => { squads.clear(); build.close(); } });
        map = minimap({ root: el, view });
        age = ageCard({ root: el, rules });
        status = statusBar({ root: el, rules, view, order, onTrouble: () => sound.play('trouble'), onPeople: () => { grow.open(); status.hush(); } });
      } else if (state.status !== 'play') leavePlay();
      squads?.update(state, dt); build?.update(state, dt); grow?.update(state, dt); map?.update(state, dt); age?.update(state, dt);
      menu ??= gameMenu({ root: el, setRate: (r) => { ui.rate = r; }, onNew, extras: [soundKey] });
      menu.update(state); status?.update(state, dt);
    },
    destroy() { site?.destroy(); leavePlay(); menu?.destroy(); el.remove(); style.remove(); sound.close(); for (const type of ['pointerdown', 'pointerup', 'keydown']) globalThis.removeEventListener(type, wake, true); },
  };
  return ui;
}
