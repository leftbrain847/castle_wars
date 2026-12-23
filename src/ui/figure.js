// A moulded toy spearman, drawn from the front in one plastic. Colours come from the CSS theme around it.
import { s } from './dom.js';
let n = 0;
export function toySoldier(cls = '') {
  const id = 'toy' + n++;
  const g = (name, a, b, more = {}) => s('linearGradient', { id: id + name, x1: 0, y1: 0, x2: 1, y2: 0.35, ...more },
    s('stop', { offset: 0, 'stop-color': a }), s('stop', { offset: 0.42, 'stop-color': 'var(--fig)' }), s('stop', { offset: 1, 'stop-color': b }));
  const lit = 'var(--fig-lit)', deep = 'var(--fig-deep)', body = `url(#${id}b)`, shield = `url(#${id}s)`;
  const p = (d, fill = body, extra = {}) => s('path', { d, fill, ...extra });
  return s('svg', { viewBox: '0 0 120 210', class: 'toy ' + cls, 'aria-hidden': 'true' },
    s('defs', {}, g('b', lit, deep), g('s', lit, deep, { y2: 0.8 })),
    s('ellipse', { cx: 62, cy: 197, rx: 46, ry: 10, fill: 'rgba(0,0,0,.28)' }),
    s('ellipse', { cx: 60, cy: 192, rx: 40, ry: 9, fill: deep }), s('ellipse', { cx: 60, cy: 188.5, rx: 40, ry: 9, fill: body }),
    // spear, behind the hand
    s('rect', { x: 23.4, y: 12, width: 3.6, height: 176, rx: 1.8, fill: body }), p('M25.2 0 L31 15 L25.2 24 L19.4 15 Z'),
    // legs and boots
    p('M46 134 L43 172 Q41 181 34 184 Q33 189 40 189 L54 189 Q57 188 56 182 L60 138 Z'), p('M62 138 L67 181 Q67 188 71 189 L84 189 Q90 188 87 184 Q80 181 78 172 L76 134 Z'),
    // tunic
    p('M42 74 Q60 66 79 74 L83 112 L90 148 Q61 160 32 148 L39 112 Z'), p('M39 110 Q61 118 83 110 L84 117 Q61 125 38 117 Z', deep),
    p('M52 120 L48 151 M70 120 L74 151', 'none', { stroke: deep, 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.6 }),
    // spear arm and hand
    p('M45 73 Q33 76 29 90 L22 104 Q19 111 25 113 Q31 114 34 107 L46 93 Z'), s('circle', { cx: 25.4, cy: 107, r: 6.4, fill: body }),
    // neck guard, head, helmet
    p('M46 74 Q47 58 60 58 Q74 58 75 74 Q60 82 46 74 Z', deep), s('ellipse', { cx: 60, cy: 54, rx: 12, ry: 14.5, fill: body }),
    p('M45 51 Q45 33 60 21 Q76 33 76 51 Q60 45 45 51 Z'), p('M44.5 50 Q60 43.5 76.5 50 L76.5 54.5 Q60 48 44.5 54.5 Z', deep), p('M57.8 47 L62.8 47 L62.2 62 L58.4 62 Z', body),
    s('circle', { cx: 60.4, cy: 20.5, r: 2.6, fill: body }), p('M52 33 Q55 28 58 25.5', 'none', { stroke: '#fff', 'stroke-width': 2.4, 'stroke-linecap': 'round', opacity: 0.55 }),
    // kite shield
    p('M64 86 Q82 76 101 86 Q104 120 82.5 153 Q61 120 64 86 Z', deep), p('M66.5 88 Q82 79.5 98.6 88 Q101 119 82.5 148 Q64 119 66.5 88 Z', shield),
    s('circle', { cx: 82.5, cy: 106, r: 6.2, fill: body, stroke: deep, 'stroke-width': 1.4 }), p('M82.5 86 L82.5 98 M82.5 114 L82.5 140', 'none', { stroke: deep, 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.7 }),
    p('M71 93 Q76 89 81 88.4', 'none', { stroke: '#fff', 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: 0.5 }));
}
