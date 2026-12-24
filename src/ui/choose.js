// First screen: pick your plastic, see who you face, or carry on with the saved game.
import { UI } from '../config/ui.js';
import { h, text } from './dom.js';
import { colorById, foeOf } from './palette.js';
import { toySoldier } from './figure.js';

/** `saved` is null or { json, what }: `what` is one line such as "14 minutes in". */
export function chooseScreen({ root, setTheme, saved, onPick, newSeed, ages = false }) {
  let color = colorById(UI.startColor);
  const name = h('p', { class: 'cw-name cw-dim' });
  const picks = UI.colors.map((c) => h('button', {
    class: 'cw-pick', type: 'button', role: 'radio', 'aria-label': c.name, style: { '--c': c.hex },
    onclick: () => pick(c), onkeydown: (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = (UI.colors.indexOf(color) + step + UI.colors.length) % UI.colors.length;
      pick(UI.colors[i]); picks[i].focus();
    },
  }, h('i')));
  let withAges = true;
  const agesKey = h('button', { class: 'cw-soft cw-agekey', type: 'button', role: 'switch', onclick: () => { withAges = !withAges; agesWords(); } });
  const agesWords = () => { text(agesKey, withAges ? UI.ages.on : UI.ages.off); agesKey.setAttribute('aria-checked', withAges); };
  agesWords();
  const done = (choice) => { el.remove(); onPick(choice); };
  const el = h('section', { class: 'cw-choose', 'aria-label': 'Pick your army' },
    h('h1', {}, 'Pick your army'),
    h('div', { class: 'cw-stage' }, toySoldier(), toySoldier('foe')),
    h('div', { class: 'cw-sprue', role: 'radiogroup', 'aria-label': 'Colour' }, picks), name,
    h('div', { class: 'cw-acts' }, ages && agesKey,
      saved && h('button', { class: 'cw-soft', type: 'button', onclick: () => done({ load: saved.json }) }, `Carry on: ${saved.what}`),
      h('button', { class: 'cw-go', type: 'button', onclick: () => done({ color: color.id, foe: foeOf(color).id, seed: newSeed(), ...(ages && { ages: withAges }) }) },
        saved ? 'Start a new war' : 'Find some ground')));
  function pick(c) {
    color = c;
    setTheme(c, foeOf(c));
    text(name, `${c.name} against ${foeOf(c).name.toLowerCase()}`);
    picks.forEach((b, i) => { const on = UI.colors[i] === c; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  }
  pick(color);
  root.append(el);
  return { destroy: () => el.remove() };
}
