// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh round for a fixed amount of simulated
// time, steered by a greedy autopilot: from the current word it takes the
// unused neighbour with the most neighbours of its own, preferring words
// that contain the golden letter, so the chain is long and the streak is
// real. The staged frame is what a short game really looks like, and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { neighboursOf, unusedNeighbours } from './dictionary.js';
import { submitWord, tick } from './game.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The autopilot's next word: most neighbours first, golden words first. */
export function autopilotNext(round) {
  const options = unusedNeighbours(round.current, round.used);
  if (options.length === 0) return null;
  let best = options[0];
  let bestScore = -1;
  for (const word of options) {
    const score = neighboursOf(word).length * 10 + (word.includes(round.goldenLetter) ? 5 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = word;
    }
  }
  return best;
}

/** Greedy chain from a word, without touching the round: for the title. */
export function greedyChain(startWord, goldenLetter, used, length) {
  const chain = [startWord];
  const seen = new Set(used);
  seen.add(startWord);
  let current = startWord;
  while (chain.length < length) {
    const options = neighboursOf(current).filter((w) => !seen.has(w));
    if (options.length === 0) break;
    let best = options[0];
    let bestScore = -1;
    for (const word of options) {
      const score = neighboursOf(word).length * 10 + (word.includes(goldenLetter) ? 5 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = word;
      }
    }
    chain.push(best);
    seen.add(best);
    current = best;
  }
  return chain;
}

/** Advance the round by `seconds` of simulated fuse time. */
function advance(round, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (tick(round, STEP)) return true;
  }
  return round.over;
}

/**
 * Set `round` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw and the best score to show.
 * Play: 5 valid mutations over ~20 s of simulated time, so the fuse reads
 * about 0:50 (60 - 20 + 5 x 2). End: the autopilot keeps playing until
 * the fuse empties, so the end panel shows a real, respectable score.
 */
export function stageShot(name, round) {
  round.titleChain = greedyChain(round.startWord, round.goldenLetter, new Set(), 4);
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    const gap = 4; // seconds of fuse time between moves
    for (let move = 0; move < 5; move += 1) {
      if (advance(round, gap)) break;
      const next = autopilotNext(round);
      if (!next) break;
      submitWord(round, next);
    }
    if (!round.over) advance(round, 0.5);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // End shot: play on until the fuse runs out.
  let guard = 0;
  while (!round.over && guard < 400) {
    if (advance(round, 5)) break;
    const next = autopilotNext(round);
    if (next) submitWord(round, next);
    guard += 1;
  }
  return { screen: SCREEN_END, best: round.score };
}
