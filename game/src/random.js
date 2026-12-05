// A small seeded random number generator (mulberry32): the same seed
// always gives the same start word, the same golden letter and the same
// hint order, which is what makes every round replayable with ?seed=N.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one element of `items` using `random`, uniformly. */
export function pickOne(random, items) {
  return items[Math.floor(random() * items.length)];
}
