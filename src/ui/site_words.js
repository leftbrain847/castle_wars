// Turns a site report into words a player can weigh up. Pure: no DOM.
import { UI } from '../config/ui.js';

const row = (table, v) => table.find(([max]) => v <= max) ?? table[table.length - 1];
const metres = (v) => `${Math.round(v)} m`;

/** Rows for the card, in a fixed order. A field the report leaves out gives no row. */
export function siteRows(rep, cfg = UI.site) {
  const rows = [];
  const add = (id, name, value, note) => {
    if (!Number.isFinite(value)) return;
    const [, word, strength] = row(cfg[id], value);
    rows.push({ id, name, word, strength, note });
  };
  add('height', 'Height', rep.height, metres(Math.abs(rep.height)) + (rep.height < 0 ? ' below' : ' up'));
  if (rep.water === Infinity) rows.push({ id: 'water', name: 'Water', word: cfg.water.at(-1)[1], strength: cfg.water.at(-1)[2], note: '' });
  add('water', 'Water', rep.water, metres(rep.water));
  add('room', 'Room', rep.room, `${Math.round(rep.room / 100) * 100} m²`);
  add('ways', 'Ways in', rep.ways, '');
  add('forest', 'Trees', rep.forest, '');
  return rows;
}

const GOOD = { height: 'easy to defend', water: 'close to water', room: 'space for a big town', ways: 'hard to reach' };
const BAD = { height: 'attackers come at you on the level', water: 'water is a long walk', room: 'you will soon need to expand or move', ways: 'they can come from every side' };

/** One plain sentence: what the spot is good for, and what it will cost you. */
export function siteVerdict(rep, cfg = UI.site) {
  if (rep.ok === false) return rep.why || 'You can’t build here.';
  const rows = siteRows(rep, cfg);
  if (!rows.length) return 'Plant the yurt here?'; // nothing is known about the spot, so nothing is claimed
  const good = rows.filter((r) => r.strength >= cfg.strong && GOOD[r.id]).sort((a, b) => b.strength - a.strength)[0];
  const bad = rows.filter((r) => r.strength <= cfg.weak && BAD[r.id]).sort((a, b) => a.strength - b.strength)[0];
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  if (good && bad) return `${cap(GOOD[good.id])}, but ${BAD[bad.id]}.`;
  if (good) return `${cap(GOOD[good.id])}, with no real weakness.`;
  if (bad) return `Plain ground: ${BAD[bad.id]}.`;
  return 'Fair ground, nothing special.';
}

/** Looks for the best spots a few at a time. Call `step()` each frame until it returns true, then read `best`. */
export function siteSearch(map, siteReport, cfg = UI.site) {
  const n = cfg.grid, lo = map.size * (cfg.edge - 0.5), span = map.size * (1 - 2 * cfg.edge), found = [];
  let i = 0;
  const search = {
    best: [],
    step(count = cfg.perFrame) {
      for (; count > 0 && i < n * n; count--, i++) {
        const x = lo + (span * (i % n)) / (n - 1), z = lo + (span * Math.floor(i / n)) / (n - 1), rep = siteReport(map, x, z);
        if (rep?.ok) found.push({ x, z, score: rep.score ?? 0 });
      }
      if (i < n * n) return false;
      if (!search.best.length) {
        found.sort((a, b) => b.score - a.score || a.x - b.x || a.z - b.z);
        for (const f of found) {
          if (search.best.length >= cfg.keep) break;
          if (search.best.every((b) => Math.hypot(b.x - f.x, b.z - f.z) >= map.size * cfg.apart)) search.best.push(f);
        }
      }
      return true;
    },
  };
  return search;
}
