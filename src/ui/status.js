// Along the top: XP, people, the next attack. And one line for "no, because...".
import { UI } from '../config/ui.js';
import { h, text, show, flag } from './dom.js';
import { icon } from './icons.js';
import { attackLine, playerCastle } from './build_logic.js';
import { troubleCard } from './trouble.js';
import { attackSpot } from './map_logic.js';
import { caravanLine, hasTown, moodOf, peopleText } from './grow_logic.js';

export function statusBar({ root, rules, view, order, onPeople, onTrouble }) {
  const xp = h('b', { class: 'cw-num' }), folk = h('b', { class: 'cw-num' }), toast = h('p', { class: 'cw-card cw-toast', role: 'status' }), next = h('b', { class: 'cw-num' }), mood = h('span'), way = h('span', { class: 'cw-num' });
  let caravan = null, worst = 0, foe = null, home = null;
  const people = h('button', { class: 'cw-card cw-chip cw-people', type: 'button', onclick: () => onPeople() }, icon('person'), folk, mood);
  const road = h('button', { class: 'cw-card cw-chip', type: 'button', onclick: () => { if (caravan) view.lookAt(caravan.x, caravan.z); } }, icon('cart'), way);
  const attack = h('button', { class: 'cw-card cw-chip cw-attack', type: 'button', onclick: () => { // there, and with a second tap home again
    if (!foe) return;
    const f = view.focus(), there = Math.hypot(f.x - foe.x, f.z - foe.z) < UI.status.thereM, to = there && home ? home : foe;
    view.lookAt(to.x, to.z);
  } }, icon('horn'), next);
  const el = h('header', { class: 'cw-status' }, h('div', { class: 'cw-card cw-chip cw-xp', 'aria-label': 'XP' }, icon('xp'), xp), people, attack, road, h('div', { class: 'cw-says' }, toast));
  show(toast, false);
  root.append(el);
  const trouble = troubleCard({ parent: el, view, order, onTrouble });
  let slow = 0, left = 0;
  return {
    el,
    hush() { left = 0; show(toast, false); },
    say(line) { text(toast, line); show(toast, true); left = UI.status.toastS; },
    update(state, dt) {
      if (left > 0 && (left -= dt) <= 0) show(toast, false);
      if ((slow -= dt) > 0) return;
      slow = 1 / UI.update.slowHz;
      trouble.update(state);
      text(xp, Math.floor(state.sides[0].xp));
      const castle = home = playerCastle(state), c = castle && rules.crowding ? rules.crowding(castle) : null;
      show(people, hasTown(c));
      if (hasTown(c)) {
        const m = moodOf(c), bad = state.caravan ? 0 : UI.grow.nudgeAt.indexOf(m) + 1; // on carts nobody is crowded, and homes mean nothing
        text(folk, state.caravan ? c.people : peopleText(c)); show(mood, bad); text(mood, UI.grow.moods[m][0]);
        people.setAttribute('aria-label', `${c.people} people, ${UI.grow.moods[m][0].toLowerCase()}. Expand or move`);
        flag(people, 'soon', bad);
        if (bad > worst && !state.caravan) this.say(UI.grow.nudge[m]);
        worst = bad;
      }
      if (state.caravan && !caravan) view.lookAt(state.caravan.x, state.caravan.z); // see them set off
      caravan = state.caravan;
      show(road, caravan); if (caravan) text(way, caravanLine(caravan));
      const a = attackLine(state);
      show(attack, a.kind !== 'none'); text(next, a.text);
      foe = attackSpot(state); attack.disabled = !foe; attack.setAttribute('aria-label', foe ? `${a.text}. Go there` : a.text);
      flag(attack, 'soon', a.kind === 'soon'); flag(attack, 'now', a.kind === 'now');
    },
    destroy() { el.remove(); },
  };
}
