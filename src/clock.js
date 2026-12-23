// Turns real time into whole sim steps. Pure, so it is tested without a page.
//   const clock = createClock(0.1); clock.advance(dt, rate, () => step(...)) -> alpha 0..1 between the last two steps
export function createClock(stepS, { most = 5 } = {}) {
  let owed = 0;
  return {
    /** Runs the steps that are due. After a long pause (a call, another app) it drops the backlog instead of racing. */
    advance(dt, rate, run) {
      owed += Math.max(0, dt) * Math.max(0, rate); let n = 0;
      while (owed >= stepS - 1e-9 && n < most) { run(); owed -= stepS; n++; }
      if (owed >= stepS) owed = 0;
      return Math.min(1, Math.max(0, owed / stepS));
    },
    reset() { owed = 0; },
  };
}
