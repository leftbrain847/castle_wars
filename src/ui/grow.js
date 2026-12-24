// The town is filling up: push the wall out, or pack up and move.
import { UI } from '../config/ui.js';
import { MOVE } from '../config/town.js';
import { h, text, show, flag, setVar } from './dom.js';
import { icon } from './icons.js';
import { playerCastle } from './build_logic.js';
import { homesLine, moodWords, ready, ringRange, ringWords } from './grow_logic.js';
import { escortOrders } from './squad_logic.js';
import { groundRing } from './ring.js';
import { siteScreen } from './site.js';
import { reason } from './words.js';

export function growLayer({ root, view, rules, marks, order, onOpen }) {
  let state = null, mode = null, slow = 0, site = null, ring = null, can = null;
  const x = () => h('button', { class: 'cw-soft cw-x', type: 'button', 'aria-label': 'Close', onclick: close }, icon('close'));
  // first card: how full, and the two ways out
  const title = h('h2'), count = h('p', { class: 'cw-num' }), why = h('p', { class: 'cw-dim' }), bar = h('span', { class: 'cw-bar' }, h('i'));
  const outNote = h('span', { class: 'cw-dim' }), out = h('button', { type: 'button', onclick: () => go('expand') }, h('b', {}, 'Expand'), outNote);
  const away = h('button', { type: 'button', onclick: () => go('move') }, h('b', {}, 'Move'), h('span', { class: 'cw-dim' }, 'Pack the carts for new ground'));
  const card = h('section', { class: 'cw-card cw-grow', 'aria-label': 'Your town' }, h('header', {}, title, x()), count, bar, why, h('div', { class: 'cw-pair' }, out, away));
  // second card: how far out
  const size = h('p', { 'aria-live': 'polite' }), slide = h('input', { class: 'cw-slide', type: 'range', step: UI.grow.step, 'aria-label': 'How far out', oninput: () => setRing(+slide.value) });
  const yes = h('button', { class: 'cw-go', type: 'button', onclick: () => { if (can?.ok !== false) { order({ type: 'expand', castle: playerCastle(state).id, r: ring }); close(); } } });
  const wall = h('section', { class: 'cw-card cw-grow', 'aria-label': 'Expand' }, h('header', {}, h('h2', {}, 'Push the wall out'), x()), size, slide, yes);
  const drawn = groundRing(view), field = h('div', { class: 'cw-field' }, drawn.el);
  root.prepend(field);
  root.append(card, wall);
  go(null);

  function go(to) {
    mode = to; slow = 0;
    show(card, to === 'town'); show(wall, to === 'expand'); drawn.hide();
    flag(root, 'cw-busy', to); flag(root, 'cw-moving', to === 'move');
    marks.ring = null;
    if (site) { site.destroy(); site = null; }
    if (to === 'expand') {
      const c = playerCastle(state), g = ringRange(c);
      if (!g) { go('town'); return; }
      slide.min = g.min; slide.max = g.max; const first = Math.min(g.max, Math.max(g.min, Math.round(rules.expandReport?.(state, c.id)?.r || g.start))); // the town knows a good size
      slide.value = first; setRing(first); view.lookAt(c.x, c.z, { r: g.max });
    }
    if (to === 'move') {
      const c = playerCastle(state);
      site = siteScreen({ root, view, rules, marks, order, move: {
        report: (a, b) => rules.moveReport?.(state, c.id, a, b) ?? { ok: false, why: 'not_ready' },
        near: (a, b) => Math.hypot(a - c.x, b - c.z) < MOVE.minDistance,
        go: (a, b) => { order({ type: 'move', castle: c.id, x: a, z: b }); for (const o of escortOrders(state, c, a, b)) order(o); close(); }, cancel: () => go('town'),
      } });
    }
  }
  function close() { go(null); }
  function setRing(r) {
    const c = playerCastle(state);
    ring = r;
    can = rules.expandReport?.(state, c.id, r) ?? { ok: false, why: 'not_ready' };
    const ok = can.ok !== false;
    text(size, ok ? ringWords(ringRange(c).now, r, can) : reason(can.why));
    text(yes, can.cost ? `Expand · ${Math.ceil(can.cost)} XP` : 'Expand'); yes.disabled = !ok;
    marks.ring = { x: c.x, z: c.z, r, ok };
  }
  function refresh() {
    const castle = playerCastle(state), c = castle && rules.crowding?.(castle);
    if (!c) { close(); return; }
    if (mode === 'expand') { setRing(ring); return; }
    const g = ringRange(castle), busy = !!state.caravan;
    const say = moodWords(c);
    text(title, say[0]); text(why, busy ? 'The town is on the move.' : say[1]);
    text(count, homesLine(c));
    setVar(bar, '--v', Math.max(0, Math.min(1, c.level)).toFixed(2));
    show(out, !g || ready(rules.expandReport?.(state, castle.id, g.start))); show(away, ready(rules.moveReport?.(state, castle.id, castle.x, castle.z)));
    out.disabled = !g || busy; away.disabled = busy;
    text(outNote, g ? 'Push the wall out' : 'The wall can’t go further');
  }
  return {
    get busy() { return !!mode; },
    open() { onOpen(); go('town'); },
    close() { if (mode) close(); },
    tap(t) { if (site) site.tap(t); },
    update(st, dt) {
      if (state !== st) { state = st; if (mode) close(); }
      if (!mode) return;
      if (site) { site.update(st); return; }
      if ((slow -= dt) <= 0) { slow = 1 / UI.update.slowHz; refresh(); }
      if (mode !== 'expand' || !marks.ring) return;
      drawn.draw(st.map, marks.ring.x, marks.ring.z, ring, marks.ring.ok);
    },
    destroy() { close(); for (const e of [field, card, wall]) e.remove(); },
  };
}
