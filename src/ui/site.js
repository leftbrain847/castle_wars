// Choose your ground: tap a spot, read what it offers, plant the yurt.
import { h, s, text, show, setVar } from './dom.js';
import { siteRows, siteVerdict, siteSearch } from './site_words.js';

export function siteScreen({ root, view, rules, marks, order }) {
  const map = () => state?.map;
  let state = null, spot = null, rep = null, search = null, bestAt = 0, asked = null;
  const facts = ['height', 'water', 'room', 'ways', 'forest'].map((id) => {
    const f = { id, name: h('span', { class: 'cw-dim' }), word: h('b'), note: h('span', { class: 'cw-dim cw-num' }), bar: h('span', { class: 'cw-bar' }, h('i')) };
    f.el = h('div', { class: 'cw-fact' }, f.name, f.word, f.note, f.bar);
    return f;
  });
  const verdict = h('p', { 'aria-live': 'polite' }), list = h('div', { class: 'cw-facts' }, facts.map((f) => f.el));
  const go = h('button', { class: 'cw-go', type: 'button', onclick: () => { if (spot && rep?.ok !== false) { asked = spot; order({ type: 'found', x: spot.x, z: spot.z }); } } }, 'Plant the yurt');
  const next = h('button', { class: 'cw-soft', type: 'button', onclick: nextBest }, 'Strong spots');
  const card = h('section', { class: 'cw-card cw-site', 'aria-label': 'This spot' }, verdict, list, h('div', { class: 'cw-row' }, next, go));
  const top = h('header', { class: 'cw-top' }, h('h1', {}, 'Choose your ground'), h('p', {}, 'Drag to look around. Tap a spot to weigh it up.'));
  const pin = h('div', { class: 'cw-pin' }, s('svg', { viewBox: '0 0 44 58', class: 'cw-sitepin' },
    s('path', { d: 'M22 57 L7 36 Q1 28 2 21 Q4 2 22 1.5 Q40 2 42 21 Q43 28 37 36 Z', fill: 'var(--team)', stroke: '#fff', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
    s('path', { d: 'M10 27 Q22 6 34 27 L32 32 L12 32 Z M19.5 32 L19.5 24 L24.5 24 L24.5 32 Z', fill: '#fff', 'fill-rule': 'evenodd' })));
  pin.style.visibility = 'hidden';
  const el = h('div', {}, pin, top, card);
  root.append(el);
  blank();

  function blank() { text(verdict, 'High ground is strong, but it fills up. Water nearby means a moat later.'); show(list, false); go.disabled = true; }
  function weigh(x, z) {
    spot = { x, z };
    rep = rules.siteReport?.(map(), x, z) ?? { ok: true };
    const rows = siteRows(rep);
    for (const f of facts) {
      const r = rows.find((q) => q.id === f.id);
      show(f.el, r);
      if (r) { text(f.name, r.name); text(f.word, r.word); text(f.note, r.note); setVar(f.bar, '--v', r.strength); }
    }
    text(verdict, siteVerdict(rep));
    show(list, rep.ok !== false && rows.length);
    go.disabled = rep.ok === false;
    marks.site = { x, z, ok: rep.ok !== false };
  }
  function nextBest() {
    const b = search?.best;
    if (!b?.length) return;
    const at = b[bestAt++ % b.length];
    view.lookAt(at.x, at.z);
    weigh(at.x, at.z);
  }
  return {
    active: false,
    tap(t) { weigh(t.x, t.z); },
    /** The sim said no after all: say why instead of leaving the button looking broken. */
    refused(why) { if (asked) { text(verdict, why); go.disabled = true; asked = null; } },
    update(st) {
      if (state !== st) { state = st; spot = rep = null; bestAt = 0; blank(); search = rules.siteReport ? siteSearch(st.map, rules.siteReport) : null; }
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
