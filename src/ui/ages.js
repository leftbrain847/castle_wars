// The age you are in and the time to the next one, under the small map. Nothing shows unless the rules have ages switched on.
import { UI } from '../config/ui.js';
import { AGES } from '../config/ages.js';
import { ageProgress } from '../enemy/ages.js';
import { h, text, show, setVar } from './dom.js';
import { clock } from './build_logic.js';

/** { name, next, share } for the card, or null while this game has no ages. */
export function ageLine(state, rules) {
  if (!rules.ages?.on || state.settings?.ages?.on === false || !state.clock) return null;
  const age = Math.min(state.clock.age ?? 0, AGES.length - 1), at = state.clock.nextAt;
  const more = Number.isFinite(at) && at > 0;
  return { name: AGES[age].name, next: more ? `${AGES[age + 1]?.name ?? 'Next'} in ${clock(at - state.t)}` : 'The last age', share: ageProgress(state) };
}

export function ageCard({ root, rules }) {
  const name = h('b'), next = h('span', { class: 'cw-num' }), bar = h('span', { class: 'cw-bar' }, h('i'));
  const el = h('div', { class: 'cw-age', 'aria-label': 'Age' }, name, bar, next);
  root.append(el);
  show(el, false);
  let slow = 0;
  return {
    update(state, dt) {
      if ((slow -= dt) > 0) return;
      slow = 1 / UI.update.slowHz;
      const a = ageLine(state, rules);
      show(el, a);
      if (a) { text(name, a.name); text(next, a.next); setVar(bar, '--v', a.share.toFixed(3)); }
    },
    destroy() { el.remove(); },
  };
}
