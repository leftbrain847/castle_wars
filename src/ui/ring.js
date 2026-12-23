// A dashed circle lying on the ground, drawn over the picture.
import { UI } from '../config/ui.js';
import { flag, s } from './dom.js';
import { circle } from './grow_logic.js';

export function groundRing(view, cls = '') {
  const line = s('path'), el = s('svg', { class: 'cw-ring ' + cls, 'aria-hidden': 'true' }, line), pts = [];
  el.style.display = 'none';
  return {
    el,
    hide() { el.style.display = 'none'; },
    draw(map, x, z, r, ok = true) {
      let d = '';
      for (const p of circle(x, z, r, UI.grow.ringPoints, pts)) { const q = view.project(p.x, map.height(p.x, p.z), p.z); d += `${d ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }
      line.setAttribute('d', d + 'Z'); el.style.display = ''; flag(el, 'bad', !ok);
    },
  };
}
