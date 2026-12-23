// The build sheet: pick a thing, tap where it goes, see it go up.
import { UI } from '../config/ui.js';
import { h, text, show, flag, setVar } from './dom.js';
import { icon } from './icons.js';
import { armyLine, cancelOrder, jobInfo, playerCastle, sheetRows } from './build_logic.js';
import { groundRing } from './ring.js';
import { outerRing } from './grow_logic.js';
import { reason } from './words.js';

export function buildLayer({ root, view, rules, marks, order, onOpen }) {
  let state = null, tab = 'town', open = false, stocked = false, look = 0, slow = 0, placing = null, spot = null, job = null;
  const rows = new Map(), works = new Map();
  const tabs = UI.build.tabs.map(([id, name]) => h('button', { type: 'button', role: 'tab', onclick: () => { tab = id; list.scrollTop = 0; refresh(); } }, name));
  const list = h('div', { class: 'cw-list', role: 'tabpanel' }), empty = h('p', { class: 'cw-dim cw-empty' }, 'Nothing here yet.'), army = h('p', { class: 'cw-army cw-num' });
  const sheet = h('section', { class: 'cw-card cw-sheet', 'aria-label': 'Build' },
    h('div', { class: 'cw-tabs', role: 'tablist' }, tabs, h('button', { class: 'cw-x', type: 'button', 'aria-label': 'Close', onclick: close }, icon('close'))), army, empty, list);
  const button = h('button', { class: 'cw-go cw-build', type: 'button', onclick: toggle }, icon('hammer'), 'Build');
  const line = h('p', { 'aria-live': 'polite' }), yes = h('button', { class: 'cw-go', type: 'button', onclick: confirm });
  const bar = h('div', { class: 'cw-card cw-orders cw-placing' }, line, yes, h('button', { class: 'cw-soft cw-x', type: 'button', 'aria-label': 'Cancel', onclick: stopPlacing }, icon('close')));
  const jobLine = h('p', { 'aria-live': 'polite' }), jobStop = h('button', { class: 'cw-soft', type: 'button', onclick: () => { const o = job && cancelOrder(playerCastle(state), job); if (o) order(o); closeJob(); } });
  const jobBar = h('div', { class: 'cw-card cw-orders cw-placing' }, jobLine, jobStop, h('button', { class: 'cw-soft cw-x', type: 'button', 'aria-label': 'Close', onclick: closeJob }, icon('close')));
  const ghost = h('div', { class: 'cw-pin cw-ghost' }), inside = groundRing(view, 'cw-inside'), field = h('div', { class: 'cw-field' }, inside.el, ghost);
  root.prepend(field);
  root.append(button, bar, jobBar, sheet);
  show(jobBar, false);
  show(sheet, false); show(bar, false); show(ghost, false);

  function toggle() { if (open) close(); else { stopPlacing(); onOpen(); open = true; show(sheet, true); show(button, false); refresh(); } }
  function close() { open = false; show(sheet, false); stopPlacing(); }
  function stopPlacing() { placing = spot = null; inside.hide(); marks.ghost = null; show(bar, false); show(ghost, false); show(button, !open && stocked); }

  /** The pin over a job was tapped: offer to stop it. */
  function openJob(j) { if (open || placing) close(); onOpen(); job = j; show(button, false); jobTexts(); }
  function closeJob() { job = null; show(jobBar, false); show(button, !open && !placing && stocked); }
  function jobTexts() {
    const i = jobInfo(job);
    if (!i) { closeJob(); return; }
    show(jobBar, true); text(jobLine, `${i.name}: ${100 - i.left}% built`); text(jobStop, i.back ? `Stop, ${i.back} XP back` : 'Stop');
  }
  const workPin = (kind, j) => { const w = h('button', { class: 'cw-pin cw-work', type: 'button', 'aria-label': 'Being built. Stop it?', onclick: () => openJob(w.job) }, icon(kind)); w.job = j; field.append(w); return w; };

  function choose(r) {
    if (!r.ok) return;
    const castle = playerCastle(state);
    if (r.group === 'army') { order({ type: 'recruit', kind: r.kind }); slow = 0; return; }
    if (!r.placed) { order({ type: 'build', castle: castle.id, kind: r.kind }); close(); return; }
    close();
    placing = r;
    ghost.replaceChildren(icon(r.kind)); show(bar, true); show(button, false);
    text(yes, `Build · ${r.cost} XP`);
    const s = rules.suggestSpot?.(state, castle, r.kind);
    view.lookAt(castle.x, castle.z, { r: outerRing(castle) }); // the whole ring in view, since anywhere in it will do
    if (s) at(s.x, s.z); else { text(line, `${r.name}: tap where it goes`); yes.disabled = true; }
  }
  function at(x, z) {
    const can = rules.canPlace?.(state, playerCastle(state), placing.kind, x, z) ?? { ok: true };
    spot = { x: can.x ?? x, z: can.z ?? z, ok: can.ok !== false }; // the rules may snap it to a wall or gate
    marks.ghost = { kind: placing.kind, x: spot.x, z: spot.z, ok: spot.ok, ry: can.ry ?? 0 };
    text(line, spot.ok ? `${placing.name}: here, or tap inside the ring` : reason(can.reason ?? can.why));
    yes.disabled = !spot.ok;
    flag(ghost, 'bad', !spot.ok); show(ghost, true);
  }
  function confirm() {
    if (!spot?.ok) return;
    order({ type: 'build', castle: playerCastle(state).id, kind: placing.kind, x: spot.x, z: spot.z });
    stopPlacing();
  }

  function rowEl(kind) {
    const r = { name: h('b'), line: h('span', { class: 'cw-dim' }), cost: h('b', { class: 'cw-num' }), short: h('span', { class: 'cw-num' }), star: icon('xp'), data: null };
    r.el = h('button', { class: 'cw-item', type: 'button', onclick: () => choose(r.data) }, h('span', { class: 'cw-badge' }, icon(kind)), h('span', { class: 'cw-text' }, r.name, r.line), h('span', { class: 'cw-cost' }, r.star, r.cost, r.short));
    return r;
  }
  function refresh() {
    const data = sheetRows(state, rules);
    UI.build.tabs.forEach(([id], i) => { const on = id === tab; flag(tabs[i], 'on', on); tabs[i].setAttribute('aria-selected', on); });
    const live = new Set();
    data[tab].forEach((d, i) => {
      const id = d.group + d.kind;
      live.add(id);
      let r = rows.get(id);
      if (!r) rows.set(id, (r = rowEl(d.kind)));
      r.data = d;
      text(r.name, d.name); text(r.line, d.line); text(r.cost, d.cost || 'Free'); r.star.style.display = d.cost ? '' : 'none';
      show(r.short, d.short); if (d.short) text(r.short, `${d.short} short`);
      flag(r.el, 'no', !d.ok); r.el.setAttribute('aria-disabled', !d.ok);
      if (list.children[i] !== r.el) list.insertBefore(r.el, list.children[i] ?? null);
    });
    for (const [id, r] of rows) if (!live.has(id)) { r.el.remove(); rows.delete(id); }
    UI.build.tabs.forEach(([id], i) => show(tabs[i], data[id].length));
    if (!data[tab].length) { const other = UI.build.tabs.find(([id]) => data[id].length); if (other) { tab = other[0]; refresh(); return; } }
    const many = tab === 'army' ? armyLine(state, rules) : '';
    show(army, many); text(army, many);
    show(empty, !data[tab].length); show(list, data[tab].length);
  }
  const place = (el, x, y, z) => { const p = view.project(x, y, z); el.style.visibility = p.visible ? 'visible' : 'hidden'; if (p.visible) el.style.transform = `translate(${p.x}px,${p.y}px)`; };

  return {
    get placing() { return !!placing; },
    tap(t) { at(t.x, t.z); },
    close() { if (open || placing) close(); if (job) closeJob(); },
    update(st, dt) {
      if (state !== st) { state = st; close(); closeJob(); }
      if (job) jobTexts();
      if (!open && (look -= dt) <= 0) { // no button while there is nothing to build
        look = 1; stocked = Object.values(sheetRows(st, rules)).some((r) => r.length);
        show(button, stocked && !placing && !job);
      }
      if (open && (slow -= dt) <= 0) { slow = 1 / UI.update.slowHz; refresh(); }
      const own = playerCastle(st), bare = own && own.rings.length > 1 && own.rings.at(-1).wall === 'none' && !st.caravan; // a marked line with no wall yet stays in sight
      if (own && (placing || bare)) inside.draw(st.map, own.x, own.z, outerRing(own)); else inside.hide();
      if (spot) place(ghost, spot.x, st.map.height(spot.x, spot.z), spot.z);
      const live = new Set();
      for (const b of playerCastle(st)?.buildings ?? []) {
        if (!(b.done < 1)) continue;
        live.add(b.id);
        let w = works.get(b.id);
        if (!w) { works.set(b.id, (w = workPin('hammer', b))); }
        setVar(w, '--v', b.done.toFixed(2));
        place(w, b.x, st.map.height(b.x, b.z) + 4, b.z);
      }
      // walls, moats and the like go up all round: one pin where the ring faces you
      const home = playerCastle(st);
      for (const [i, j] of (home?.town?.work ?? []).entries()) {
        const id = `job${i}${j.to ?? j.kind}`, r = home.rings[j.ring]?.r ?? outerRing(home), px = home.x + (i - (home.town.work.length - 1) / 2) * 7, pz = home.z + r;
        live.add(id);
        let w = works.get(id);
        if (!w) { works.set(id, (w = workPin(j.to ?? j.kind, j))); }
        w.job = j;
        setVar(w, '--v', (j.done ?? 0).toFixed(2));
        place(w, px, st.map.height(px, pz) + 4, pz);
      }
      for (const [id, w] of works) if (!live.has(id)) { w.remove(); works.delete(id); }
    },
    destroy() { stopPlacing(); for (const e of [field, button, bar, jobBar, sheet]) e.remove(); },
  };
}
