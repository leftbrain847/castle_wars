// Keeps the last map made and gets everything slow about it done at once, so it all happens behind the title.
//   const makeMapReady = keepMap(makeMap);   makeMapReady(seed) -> the same map again while the seed is the same
import { groundChanged } from './path.js';
import { castleSites } from './castle_sites.js';
import { siteReport } from './site.js';

/** Wraps makeMap. A map whose ground has been changed in play (see forgetMap) is made afresh. */
export function keepMap(makeMap) {
  let last = null, of = null;
  return (seed) => {
    if (last && of === seed && !groundChanged(last)) return last;
    last = makeMap(seed);
    of = seed;
    castleSites(last);      // the first call on a map is the slow one for both of these
    siteReport(last, 0, 0);
    return last;
  };
}
