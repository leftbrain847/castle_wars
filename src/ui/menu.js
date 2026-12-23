// Pause, speed, starting over, and the last screen.
import { UI } from '../config/ui.js';
import { h, text, show, flag } from './dom.js';
import { icon } from './icons.js';
import { tally } from './map_logic.js';

export function gameMenu({ root, setRate, onNew, extras = [] }) {
  let speed = 0, paused = false, sure = false, status = '';
  const fast = h('button', { class: 'cw-key', type: 'button', 'aria-label': 'Speed', onclick: () => { speed = (speed + 1) % UI.speeds.length; apply(); } });
  const pause = h('button', { class: 'cw-key', type: 'button', 'aria-label': 'Pause', onclick: () => { paused = true; apply(); } }, icon('pause'));
  const keys = h('div', { class: 'cw-corner' }, fast, pause);
  const title = h('h1'), note = h('p', { class: 'cw-dim' }), time = h('b', { class: 'cw-num' }), waves = h('b', { class: 'cw-num' }), faced = h('span', { class: 'cw-dim' });
  const score = h('div', { class: 'cw-tally' }, h('div', {}, waves, faced), h('div', {}, time, h('span', { class: 'cw-dim' }, 'held')));
  const on = h('button', { class: 'cw-go', type: 'button', onclick: () => { paused = false; sure = false; apply(); } }, 'Carry on');
  const again = h('button', { class: 'cw-soft', type: 'button', onclick: () => {
    if (status === 'play' && !sure) { sure = true; apply(); return; } // giving up a running game takes two taps
    onNew();
  } });
  const card = h('div', { class: 'cw-card', role: 'dialog', 'aria-modal': 'true' }, title, score, note, on, extras, again), el = h('div', { class: 'cw-menu' }, card);
  root.append(keys, el);

  function apply() {
    const over = status === 'lost' || status === 'won';
    show(keys, status === 'play' && !paused); show(el, (paused && status === 'play') || over); show(on, !over); show(score, over);
    for (const x of extras) show(x, !over);
    text(fast, `${UI.speeds[speed]}×`); flag(fast, 'on', speed > 0);
    text(title, status === 'lost' ? 'The keep has fallen' : status === 'won' ? 'The land is yours' : 'Paused');
    text(note, over ? 'A new map is waiting.' : sure ? 'This castle will be gone for good.' : 'The game saves itself on this device.');
    text(again, over ? 'Start a new war' : sure ? 'Yes, start over' : 'Start over');
    again.className = over ? 'cw-go' : 'cw-soft';
    setRate(over || (paused && status === 'play') ? 0 : UI.speeds[speed]);
  }
  return {
    update(state) {
      if (state.status === status) return;
      status = state.status; paused = sure = false;
      if (status === 'site') speed = 0;
      const t = tally(state);
      text(time, t.time); text(waves, t.waves); text(faced, t.waves === 1 ? 'attack faced' : 'attacks faced');
      apply();
    },
    /** Out of the way for the colour pick; the next game's status brings it back. */
    hide() { status = ''; show(el, false); show(keys, false); },
    pause() { if (status === 'play') { paused = true; apply(); } },
    destroy() { keys.remove(); el.remove(); },
  };
}
