// The HUD. Plain DOM over the canvas: it reads the state, never changes it, and hands back orders.
// How the page uses it: docs/interfaces.md, "The HUD".
import { h, setVar } from './dom.js';
import { CSS } from './style.js';
import { theme, colorById, foeOf } from './palette.js';
import { chooseScreen } from './choose.js';
import { siteScreen } from './site.js';
import { squadLayer } from './squads.js';
import { statusBar } from './status.js';
import { buildLayer } from './build.js';
import { growLayer } from './grow.js';
import { reason } from './words.js';

/** `rules` are the read-only questions the HUD may ask: { siteReport, ... }. A missing one hides what needs it. */
export function createUI({ root, view, rules = {}, newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] }) {
  const el = h('div', { class: 'cw-ui' });
  root.append(h('style', {}, CSS), el);
  const orders = [], order = (o) => { orders.push(o); };
  const marks = { selected: -1, all: false, site: null, ghost: null, ring: null };
  let site = null, squads = null, status = null, build = null, grow = null, themed = null;

  function setTheme(color, foe) {
    themed = color.id + foe.id;
    for (const [k, v] of Object.entries(theme(color.hex, foe.hex))) setVar(el, k, v);
  }
  setTheme(colorById(), foeOf(colorById()));

  function leavePlay() {
    for (const part of [squads, build, grow, status]) part?.destroy();
    squads = build = grow = status = null;
  }

  return {
    el, marks, rate: 1,
    choose({ saved = null } = {}) {
      return new Promise((onPick) => { chooseScreen({ root: el, setTheme, saved, onPick, newSeed }); });
    },
    takeOrders() { return orders.splice(0); },
    tap(t) { if (site) site.tap(t); else if (grow?.busy) grow.tap(t); else if (build?.placing) build.tap(t); else squads?.tap(t); },
    /** Call after every sim step: the state's events are only there for that step. */
    stepped(state) {
      for (const e of state.events) {
        if (e.type !== 'refused' || (e.order?.side ?? 0) !== 0) continue;
        if (site && e.order?.type === 'found') site.refused(reason(e.why)); else status?.say(reason(e.why));
      }
    },
    update(state, dt = 0) {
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
        status = statusBar({ root: el, rules, view, onPeople: () => grow.open() });
      } else if (state.status !== 'play') leavePlay();
      squads?.update(state, dt); build?.update(state, dt); grow?.update(state, dt); status?.update(state, dt);
    },
    destroy() { site?.destroy(); leavePlay(); el.remove(); },
  };
}
