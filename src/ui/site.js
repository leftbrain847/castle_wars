// Choose your ground: tap a spot, read what it offers, plant the yurt.
import { UI } from '../config/ui.js';
import { h, s, text, show, setVar } from './dom.js';
import { bestOf, nextOpen, siteRows, siteVerdict, siteSearch } from './site_words.js';
import { moveCost } from './grow_logic.js';
import { reason } from './words.js';

/**
 * `move` is null for the first camp. To move a town: { report(x, z) -> { ok, why, cost, back, seconds }, near(x, z) -> bool, go(x, z), cancel() }.
 * The search for best spots leaves out only what is too near: asking for a road to every spot would stall the game.
 */
export function siteScreen({ root, view, rules, marks, order, move = null }) {
  const map = () => state?.map;
  let state = null, spot = null, rep = null, search = null, bestAt = 0, asked = null;
  const facts = ['height', 'water', 'room', 'ways', 'forest'].map((id) => {
    const f = { id, name: h('span', { class: 'cw-dim' }), word: h('b'), note: h('span', { class: 'cw-dim cw-num' }), bar: h('span', { class: 'cw-bar' }, h('i')) };
    f.el = h('div', { class: 'cw-fact' }, f.name, f.word, f.note, f.bar);
    return f;
  });
  const price = h('p', { class: 'cw-dim cw-num' }), verdict = h('p', { 'aria-live': 'polite' }), list = h('div', { class: 'cw-facts' }, facts.map((f) => f.el));
  const go = h('button', { class: 'cw-go', type: 'button', onclick: plant }, move ? 'Move here' : 'Plant the yurt');
  const next = h('button', { class: 'cw-soft', type: 'button', onclick: nextBest }, 'Best spots');
  const card = h('section', { class: 'cw-card cw-site', 'aria-label': 'This spot' }, verdict, list, price, h('div', { class: 'cw-row' }, move && h('button', { class: 'cw-soft', type: 'button', onclick: move.cancel }, 'Stay'), next, go));
  show(price, false);
  const top = h('header', { class: 'cw-top' }, h('h1', {}, move ? 'Find new ground' : 'Choose your ground'), h('p', {}, 'Drag to look around. Tap a spot to weigh it up.'));
  const pin = h('div', { class: 'cw-pin' }, s('svg', { viewBox: '0 0 44 58', class: 'cw-sitepin' },
    s('path', { d: 'M22 57 L7 36 Q1 28 2 21 Q4 2 22 1.5 Q40 2 42 21 Q43 28 37 36 Z', fill: 'var(--team)', stroke: 'var(--on-team)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
    s('path', { d: 'M10 27 Q22 6 34 27 L32 32 L12 32 Z M19.5 32 L19.5 24 L24.5 24 L24.5 32 Z', fill: 'var(--on-team)', 'fill-rule': 'evenodd' })));
  pin.style.visibility = 'hidden';
  const el = h('div', {}, pin, top, card);
  root.append(el);
  blank();

  function blank() { text(verdict, move ? 'Tents, stores and your army come along. Stone stays behind.' : 'High ground is strong, but it fills up. Water nearby means a moat later.'); show(list, false); go.disabled = true; }
  function look(m, x, z) {
    const site = rules.siteReport?.(m, x, z) ?? { ok: true };
    if (!move || site.ok === false) return site;
    const go = move.report(x, z);
    return { ...site, ok: go.ok !== false, why: reason(go.why), cost: go.cost, back: go.back, seconds: go.seconds };
  }
  function plant() {
    if (!spot || rep?.ok === false) return;
    if (move) { move.go(spot.x, spot.z); return; }
    asked = spot; order({ type: 'found', x: spot.x, z: spot.z });
  }
  function weigh(x, z) {
    spot = { x, z };
    rep = look(map(), x, z);
    const rows = siteRows(rep);
    for (const f of facts) {
      const r = rows.find((q) => q.id === f.id);
      show(f.el, r);
      if (r) { text(f.name, r.name); text(f.word, r.word); text(f.note, r.note); f.bar.style.visibility = f.id === 'ways' || f.id === 'forest' ? 'hidden' : ''; setVar(f.bar, '--v', r.strength); }
    }
    text(verdict, siteVerdict(rep));
    show(list, rep.ok !== false && rows.length);
    show(price, move && rep.ok !== false);
    if (move && rep.ok !== false) text(price, moveCost(rep));
    go.disabled = rep.ok === false;
    marks.site = { x, z, ok: rep.ok !== false };
  }
  function nextBest() {
    const b = search?.best;
    if (!b?.length) return;
    const [at, after] = nextOpen(b, bestAt, (q) => look(map(), q.x, q.z).ok !== false);
    bestAt = after;
    view.lookAt(at.x, at.z);
    weigh(at.x, at.z);
  }
  return {
    tap(t) { weigh(t.x, t.z); },
    /** The sim said no after all: say why instead of leaving the button looking broken. */
    refused(why) { if (asked) { text(verdict, why); go.disabled = true; asked = null; } },
    update(st) {
      if (state !== st) { state = st; spot = rep = null; bestAt = 0; blank(); const sites = rules.castleSites?.(st.map) ?? []; search = rules.siteReport ? siteSearch(st.map, move ? (m, x, z) => (move.near(x, z) ? null : rules.siteReport(m, x, z)) : look, UI.site, sites) : null;
        const first = move ? null : bestOf(st.map, rules.siteReport, sites); // open on a strong spot, not on empty grass
        if (first) view.lookAt(first.x, first.z);
      }
      if (search && !search.done) search.done = search.step();
      const ready = search?.done && search.best.length > 0;
      show(next, rules.siteReport); next.disabled = !ready;
      if (!spot) { pin.style.visibility = 'hidden'; return; }
      const p = view.project(spot.x, st.map.height(spot.x, spot.z), spot.z);
      pin.style.visibility = p.visible ? 'visible' : 'hidden';
      if (p.visible) pin.style.transform = `translate(${p.x}px,${p.y}px)`;
    },
    destroy() { marks.site = null; el.remove(); },
  };
}
