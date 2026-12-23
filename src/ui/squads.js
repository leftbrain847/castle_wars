// Tap a squad, plant a flag. A card for each squad along the bottom, a pin over each on the field.
import { UI } from '../config/ui.js';
import { ACT } from '../sim/state.js';
import { h, s, text, show, flag as cls, setVar } from './dom.js';
import { icon } from './icons.js';
import { DOING, SIGN, cardNames, doing, fightingSquads, kindName, pickPin, spreadFlags, squadName, strength } from './squad_logic.js';

const C = UI.squads, ATTACKS = new Set([ACT.attack, ACT.shoot]);

export function squadLayer({ root, view, marks, order, onPick = () => {} }) {
  let state = null, slow = 0;
  const cards = new Map(), pins = new Map(), flags = new Map(), fighting = new Set();
  const field = h('div', { class: 'cw-field' }), strip = h('div', { class: 'cw-strip' });
  const all = h('button', { class: 'cw-squad cw-everyone', type: 'button', 'aria-pressed': 'false', onclick: () => (marks.all ? clear() : pickAll()) }, icon('all'), h('b', {}, 'All'));
  const what = h('p', { 'aria-live': 'polite' });
  const back = h('button', { class: 'cw-soft', type: 'button', onclick: fallBack }, icon('back'), 'Fall back');
  const bar = h('div', { class: 'cw-card cw-orders' }, what, back, h('button', { class: 'cw-soft cw-x', type: 'button', 'aria-label': 'Done', onclick: clear }, icon('close')));
  const el = h('section', { class: 'cw-squads', 'aria-label': 'Your squads' }, bar, strip);
  strip.append(all);
  root.prepend(field);
  root.append(el);
  clear();

  const mine = () => state.squads.filter((q) => q.side === 0 && q.n > 0);
  const chosen = () => (marks.all ? mine() : mine().filter((q) => q.id === marks.selected));
  function clear() { marks.selected = -1; marks.all = false; slow = 0; }
  function pick(id) { onPick(); marks.selected = id; marks.all = false; slow = 0; }
  function pickAll() { onPick(); marks.selected = -1; marks.all = true; slow = 0; }

  function send(x, z, how) {
    for (const f of spreadFlags(chosen(), x, z)) order({ type: 'flag', squad: f.squad, x: f.x, z: f.z, order: how });
  }
  function fallBack() {
    const home = state.castles.find((c) => c.id === state.sides[0].castleId);
    if (home) send(home.x, home.z, 'fall_back');
  }
  function card(q) {
    const c = { count: h('b', { class: 'cw-num' }), now: h('span'), sign: h('i', { class: 'cw-sign' }), act: '' };
    c.el = h('button', {
      class: 'cw-squad', type: 'button', 'aria-pressed': 'false',
      onclick: () => { const sq = state.squads.find((k) => k.id === q.id); if (marks.selected === q.id && sq) view.lookAt(sq.x, sq.z); else pick(q.id); },
    }, icon(kindName(q.kind)), c.count, c.now, h('span', { class: 'cw-bar' }, h('i')), c.sign);
    return c;
  }
  function pin(q) {
    const p = { id: q.id, own: q.side === 0, sx: 0, sy: 0, seen: false };
    p.el = h('div', { class: 'cw-pin cw-sqpin' + (p.own ? '' : ' foe') }, icon(kindName(q.kind)));
    field.append(p.el);
    return p;
  }
  function flagPin() {
    const f = h('div', { class: 'cw-pin cw-flag' }, s('svg', { viewBox: '0 0 40 56' },
      s('ellipse', { cx: 8, cy: 52, rx: 8, ry: 3, fill: 'rgba(0,0,0,.35)' }), s('rect', { x: 6, y: 2, width: 4, height: 50, rx: 2, fill: '#fff', stroke: 'rgba(12,16,20,.45)', 'stroke-width': 1 }),
      s('path', { d: 'M10 4C18 0 25 9 37 5V24C25 28 18 19 10 23Z', fill: 'var(--team)', stroke: 'var(--on-team)', 'stroke-width': 1.6 })));
    field.append(f);
    return f;
  }
  const drop = (map, live) => { for (const [id, v] of map) if (!live.has(id)) { (v.el ?? v).remove(); map.delete(id); } };

  function refresh() {
    fightingSquads(state.units, ATTACKS, fighting);
    const live = new Set(), own = mine(), names = cardNames(own);
    if (marks.selected >= 0 && !own.some((q) => q.id === marks.selected)) clear();
    for (const q of own) {
      live.add(q.id);
      let c = cards.get(q.id);
      if (!c) { cards.set(q.id, (c = card(q))); strip.append(c.el); }
      const act = doing(q, fighting.has(q.id)), on = marks.all || q.id === marks.selected;
      text(c.count, q.n); text(c.now, names.get(q.id));
      if (c.act !== act) { c.act = act; c.sign.replaceChildren(...(SIGN[act] ? [icon(SIGN[act])] : [])); } setVar(c.el, '--v', strength(q).toFixed(2));
      cls(c.el, 'on', on); cls(c.el, 'hurt', act === 'broken'); cls(c.el, 'fight', act === 'fight');
      c.el.setAttribute('aria-pressed', on); c.el.setAttribute('aria-label', `${names.get(q.id)}, ${q.n} of ${q.size}, ${DOING[act].toLowerCase()}`);
    }
    drop(cards, live);
    show(all, own.length > 1); cls(all, 'on', marks.all); all.setAttribute('aria-pressed', marks.all);
    const sel = chosen();
    show(bar, sel.length);
    if (sel.length) text(what, marks.all ? 'Everyone: tap where they should go' : `${names.get(sel[0].id)}: tap where they should go`);
  }

  return {
    clear,
    tap(t) {
      const list = [...pins.values()], own = pickPin(list.filter((p) => p.own), t.clientX, t.clientY, UI.tap.squad);
      const picked = marks.all || marks.selected >= 0;
      if (own && !marks.all && own.id !== marks.selected) return pick(own.id);
      // right on its pin lets a chosen squad go; a tap beside it is ground, so a flag can go close by
      if (own && !marks.all && Math.hypot(own.sx - t.clientX, own.sy - t.clientY) <= UI.tap.letGo) return clear();
      if (!picked) return undefined;
      const foe = pickPin(list.filter((p) => !p.own), t.clientX, t.clientY, C.enemyTap), sq = foe && state.squads.find((q) => q.id === foe.id);
      return sq ? send(sq.x, sq.z, 'attack') : send(t.x, t.z, 'march');
    },
    update(st, dt) {
      if (state !== st) { state = st; clear(); }
      slow -= dt;
      if (slow <= 0) { slow = 1 / UI.update.slowHz; refresh(); }
      const live = new Set(), flying = new Set();
      for (const q of st.squads) {
        if (q.n <= 0) continue;
        live.add(q.id);
        let p = pins.get(q.id);
        if (!p) pins.set(q.id, (p = pin(q)));
        const at = view.project(q.x, st.map.height(q.x, q.z) + C.pinHeight, q.z);
        p.sx = at.x; p.sy = at.y; p.seen = at.visible;
        p.el.style.visibility = at.visible ? 'visible' : 'hidden';
        if (at.visible) p.el.style.transform = `translate(${at.x}px,${at.y}px)`;
        const on = p.own && (marks.all || q.id === marks.selected);
        cls(p.el, 'on', on); setVar(p.el, '--v', strength(q).toFixed(2));
        if (!on || !q.flag) continue;
        flying.add(q.id);
        let f = flags.get(q.id);
        if (!f) flags.set(q.id, (f = flagPin()));
        const spot = q.flag.x + ',' + q.flag.z;
        if (f._spot !== spot) { f._spot = spot; const g = f.firstChild; g.style.animation = 'none'; g.getBoundingClientRect(); g.style.animation = ''; } // plays the drop again
        const a = view.project(q.flag.x, st.map.height(q.flag.x, q.flag.z), q.flag.z);
        f.style.visibility = a.visible ? 'visible' : 'hidden';
        if (a.visible) f.style.transform = `translate(${a.x}px,${a.y}px)`;
      }
      drop(pins, live); drop(flags, flying);
    },
    destroy() { clear(); field.remove(); el.remove(); },
  };
}
