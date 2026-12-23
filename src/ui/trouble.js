// One town problem at a time: what it is, how long is left, what it costs to fix.
import { UI } from '../config/ui.js';
import { h, text, show, setVar } from './dom.js';
import { icon } from './icons.js';

export function troubleCard({ parent, view, order, onTrouble = () => {} }) {
  let now = null, began = 0, pic = icon('fire');
  const name = h('b'), fix = h('button', { class: 'cw-go', type: 'button', onclick: () => { if (now) order({ type: 'solve', problem: now.id }); } });
  const line = h('p', { class: 'cw-dim' }), where = h('button', { class: 'cw-where', type: 'button', onclick: () => { if (Number.isFinite(now?.x)) view.lookAt(now.x, now.z); } }, pic, name);
  const left = h('span', { class: 'cw-bar' }, h('i'));
  const el = h('section', { class: 'cw-card cw-trouble', role: 'status' }, h('div', { class: 'cw-row' }, where, fix), line, left);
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
      const [says, verb] = UI.problems[p.kind] ?? ['', 'Fix it'], cost = Math.ceil(p.cost ?? 0);
      text(name, p.name ?? p.kind); text(line, `${p.what ?? says}${Number.isFinite(p.endsAt) ? ` ${Math.max(0, Math.ceil(p.endsAt - state.t))} s left.` : ''}`); text(fix, `${verb} · ${cost} XP`);
      fix.disabled = state.sides[0].xp < cost;
      show(left, Number.isFinite(p.endsAt));
      setVar(left, '--v', Math.max(0, Math.min(1, (p.endsAt - state.t) / Math.max(0.1, p.endsAt - began))).toFixed(2));
    },
  };
}
