// A small seeded random generator (mulberry32): the same seed always plays the same
// match, which is what makes the ?shot= screenshot scenes reproducible.

export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** A float in [min, max). */
    range(min, max) {
      return min + next() * (max - min);
    },
    /** A float in [-spread, spread], handy for aim error and loose bounces. */
    scatter(spread) {
      return (next() * 2 - 1) * spread;
    },
    /** True with the given probability. */
    chance(probability) {
      return next() < probability;
    },
  };
}
