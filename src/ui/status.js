// Along the top: XP, people, the next attack. And one line for "no, because...".
import { UI } from '../config/ui.js';
import { h, text, show, flag } from './dom.js';
import { icon } from './icons.js';
import { attackLine, playerCastle } from './build_logic.js';

export function statusBar({ root }) {
  const xp = h('b', { class: 'cw-num' }), folk = h('b', { class: 'cw-num' }), next = h('b', { class: 'cw-num' });
  const people = h('div', { class: 'cw-card cw-chip', 'aria-label': 'People' }, icon('person'), folk);
  const attack = h('div', { class: 'cw-card cw-chip cw-attack', role: 'status' }, icon('horn'), next);
  const el = h('header', { class: 'cw-status' }, h('div', { class: 'cw-card cw-chip', 'aria-label': 'XP' }, icon('xp'), xp), people, attack);
  const toast = h('p', { class: 'cw-card cw-toast', role: 'status' });
  show(toast, false);
  root.append(el, toast);
  let slow = 0, left = 0;
  return {
    el,
    say(line) { text(toast, line); show(toast, true); left = UI.status.toastS; },
    update(state, dt) {
      if (left > 0 && (left -= dt) <= 0) show(toast, false);
      if ((slow -= dt) > 0) return;
      slow = 1 / UI.update.slowHz;
      text(xp, Math.floor(state.sides[0].xp));
      const town = playerCastle(state)?.town, n = town?.people?.length;
      show(people, n !== undefined); if (n !== undefined) text(folk, n);
      const a = attackLine(state);
      show(attack, a.kind !== 'none'); text(next, a.text);
      flag(attack, 'soon', a.kind === 'soon'); flag(attack, 'now', a.kind === 'now');
    },
    destroy() { el.remove(); toast.remove(); },
  };
}
