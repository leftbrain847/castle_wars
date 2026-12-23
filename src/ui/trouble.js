// One town problem at a time: what it is, how long is left, what it costs to fix.
import { UI } from '../config/ui.js';
import { h, text, show, setVar } from './dom.js';
import { icon } from './icons.js';

export function troubleCard({ parent, view, order, onTrouble = () => {} }) {
  let now = null, began = 0, pic = icon('fire');
  const name = h('b'), what = h('span', { class: 'cw-dim' }), fix = h('button', { class: 'cw-go', type: 'button', onclick: () => { if (now) order({ type: 'solve', problem: now.id }); } });
  const where = h('button', { class: 'cw-where', type: 'button', onclick: () => { if (Number.isFinite(now?.x)) view.lookAt(now.x, now.z); } }, pic, h('span', {}, name, what));
  const left = h('span', { class: 'cw-bar' }, h('i'));
  const el = h('section', { class: 'cw-card cw-trouble', role: 'status' }, where, left, fix);
  parent.append(el);
  show(el, false);
  return {
    update(state) {
      const p = state.problems?.[0] ?? null;
      if (p?.id !== now?.id) {
        began = state.t;
        if (p) { const next = icon(p.kind); pic.replaceWith(next); pic = next; onTrouble(); }
      }
      now = p;
      show(el, p);
      if (!p) return;
      const [line, verb] = UI.problems[p.kind] ?? ['', 'Fix it'], cost = Math.ceil(p.cost ?? 0);
      text(name, p.name ?? p.kind); text(what, p.what ?? line); text(fix, `${verb} · ${cost} XP`);
      fix.disabled = state.sides[0].xp < cost;
      show(left, Number.isFinite(p.endsAt));
      setVar(left, '--v', Math.max(0, Math.min(1, (p.endsAt - state.t) / Math.max(0.1, p.endsAt - began))).toFixed(2));
    },
  };
}
