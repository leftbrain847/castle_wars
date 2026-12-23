// The enemy's money: income, unlocks and what it buys for a wave. It never charges; the sim does.
import { ALWAYS, ENEMY } from '../config/enemy.js';
import { weighted } from './rng.js';

export function earn(state, dt) {
  const d = state.director, p = ENEMY.purse;
  const minutes = (state.t - d.founded) / 60;
  const rate = Math.min(p.maxPerMinute, p.perMinute + p.risePerMinute * minutes);
  const xp = (rate * ENEMY.difficultyPurse[d.difficulty] * dt) / 60;
  for (const side of state.sides) if (!side.isPlayer) side.xp += xp;
}

// Every enemy side may field what the player may at this moment, plus the ALWAYS kinds.
export function copyUnlocks(state) {
  const player = state.sides.find((s) => s.isPlayer);
  for (const side of state.sides) {
    if (side.isPlayer || upToDate(side.unlocked, player.unlocked)) continue;
    side.unlocked.clear();
    for (const kind of player.unlocked) side.unlocked.add(kind);
    for (const kind of ALWAYS) side.unlocked.add(kind);
  }
}

function upToDate(mine, players) {
  let size = players.size;
  for (const kind of ALWAYS) {
    if (!mine.has(kind)) return false;
    if (!players.has(kind)) size += 1;
  }
  for (const kind of players) if (!mine.has(kind)) return false;
  return mine.size === size;
}

const isSiege = (kind) => ENEMY.siege.includes(kind);

export function cheapestCost(kinds, unlocked) {
  let best = Infinity;
  for (const kind of unlocked) if (kinds[kind] && !isSiege(kind)) best = Math.min(best, kinds[kind].cost);
  return best;
}

// Picks the squads of one wave. `limit` = { budget, squads, soldiers }; `walled` allows siege.
// `box.style` holds the last wave's style on the way in and this one's on the way out.
export function shop(box, { kinds, unlocked, walled, opening, limit }) {
  const bought = [];
  let money = limit.budget, soldiers = limit.soldiers, siege = 0;
  const can = (kind) => unlocked.has(kind) && !!kinds[kind] && kinds[kind].cost <= money &&
    kinds[kind].squad <= soldiers && bought.length < limit.squads &&
    (!isSiege(kind) || (walled && siege < ENEMY.siegeMax && bought.length > siege));
  const buy = (kind) => {
    bought.push(kind);
    money -= kinds[kind].cost;
    soldiers -= kinds[kind].squad;
    if (isSiege(kind)) siege += 1;
  };
  box.style = chooseStyle(box, { kinds, unlocked, walled, opening, money, each: money / Math.max(1, limit.squads) });
  const style = ENEMY.tastes[box.style];
  if (style) buyLead(style, can, buy);
  for (;;) {
    let options = Object.keys(style ? style.mix : {}).filter(can);
    if (opening && style) options = options.filter((kind) => kind === style.lead);
    if (!options.length && !bought.length) options = [...unlocked].filter(can);
    if (!options.length) return bought;
    // What each place left could cost: a rich side fills them with better soldiers, a poor one with cheap ones.
    const each = money / Math.max(1, limit.squads - bought.length);
    buy(weighted(box, options, (kind) => (style?.mix[kind] ?? 1) * liked(kinds, unlocked, kind, each)));
  }
}

// How much more a dear kind is wanted when there is `each` XP for every place left.
const liked = (kinds, unlocked, kind, each) =>
  (kinds[kind].cost <= each ? (kinds[kind].cost / cheapestCost(kinds, unlocked)) ** ENEMY.richLikes : 1);

// Siege engines need an escort bought before them.
function buyLead(style, can, buy) {
  if (isSiege(style.lead)) {
    const escort = Object.keys(style.mix).find((kind) => !isSiege(kind) && can(kind));
    if (escort) buy(escort);
  }
  if (can(style.lead)) buy(style.lead);
}

function chooseStyle(box, { kinds, unlocked, walled, opening, money, each }) {
  const fits = (style) => {
    if (!unlocked.has(style.lead) || !kinds[style.lead]) return false;
    if (!isSiege(style.lead)) return kinds[style.lead].cost <= money;
    return walled && kinds[style.lead].cost + cheapestCost(kinds, unlocked) <= money;
  };
  if (opening && fits(ENEMY.tastes[ENEMY.openingStyle])) return ENEMY.openingStyle;
  const names = Object.keys(ENEMY.tastes).filter((name) => fits(ENEMY.tastes[name]));
  const fresh = names.filter((name) => name !== box.style); // not the same attack twice running
  const from = fresh.length ? fresh : names;
  return from.length ? weighted(box, from, (name) => ENEMY.tastes[name].weight * liked(kinds, unlocked, ENEMY.tastes[name].lead, each)) : null;
}
