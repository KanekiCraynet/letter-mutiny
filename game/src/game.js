// Pure round state and rules: no rendering, no input, no sound.
// A round can be driven entirely from here, which is what the screenshot
// autopilot does, and what a unit test would do.
import {
  BASE_POINTS, FUSE_START_S, HINT_COST_S, HINTS_PER_ROUND,
  INVALID_COST_S, MIN_FUSE_FOR_ASSIST_S, MILESTONES, SKIP_COST_S,
  SKIPS_PER_ROUND, STREAK_TIERS, TIME_PER_WORD_S,
} from './config.js';
import { createRandom, pickOne } from './random.js';
import { GOLDEN_LETTERS, START_WORDS, isValidMutation, unusedNeighbours } from './dictionary.js';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;

/** Multiplier for a streak value (read AFTER the word that raised it). */
export function multiplierFor(streak) {
  let mult = 1;
  for (const [min, value] of STREAK_TIERS) if (streak >= min) mult = value;
  return mult;
}

/** Rank name for a mutant count ('' below the first milestone). */
export function rankFor(count) {
  let rank = '';
  for (const milestone of MILESTONES) if (count >= milestone.count) rank = milestone.rank;
  return rank;
}

export function createRound(seed) {
  const random = createRandom(seed);
  const round = {
    seed,
    random,
    startWord: pickOne(random, START_WORDS),
    goldenLetter: pickOne(random, GOLDEN_LETTERS),
    current: '',
    typed: ['', '', '', ''],
    selected: 0,
    fuse: FUSE_START_S,
    score: 0,
    streak: 0,
    bestStreak: 0,
    found: [],
    used: new Set(),
    hintsLeft: HINTS_PER_ROUND,
    skipsLeft: SKIPS_PER_ROUND,
    goldenWords: 0,
    over: false,
    lowWarned: false,
    message: '',
    messageKind: 'info',
    messageAt: 0,
    hintWord: '',
    hintAt: 0,
    // Animation state, written by the rules and read by the renderer.
    anim: { flip: 0, shake: 0, flipWord: '', floater: null, banner: '', bannerAt: 0 },
    elapsed: 0,
    titleChain: [],
  };
  round.current = round.startWord;
  // The start word counts as used from the deal: returning to it is a
  // repeat, not a new mutation (spec §3.2.5, no repeats).
  round.used.add(round.startWord);
  return round;
}

/** Deal a fresh start word (skip, or a free dead-end rescue). */
function dealFreshWord(round, free) {
  let next = round.current;
  let guard = 0;
  while ((next === round.current || round.used.has(next)) && guard < 50) {
    next = pickOne(round.random, START_WORDS);
    guard += 1;
  }
  round.current = next;
  // A dealt word counts as used from the deal (skip / dead-end rescue):
  // returning to it later is a repeat, not a new mutation.
  round.used.add(next);
  round.typed = ['', '', '', ''];
  round.selected = 0;
  if (free) {
    round.message = `Dead end — fresh word, streak kept!`;
    round.messageKind = 'info';
  }
  return next;
}

function setMessage(round, text, kind) {
  round.message = text;
  round.messageKind = kind;
  round.messageAt = round.elapsed;
}

function checkDeadEnd(round) {
  const left = unusedNeighbours(round.current, round.used);
  if (left.length === 0) {
    dealFreshWord(round, true);
    return;
  }
  if (left.length === 1) {
    setMessage(round, `Only 1 word left from here — press 1 for a hint!`, 'warn');
  }
}

/**
 * Submit the typed word. Returns an event object the renderer and the
 * audio layer read: { kind: 'valid'|'invalid'|'none', points, golden,
 * multiplier, reason, word }.
 */
export function submitWord(round, text) {
  if (round.over) return { kind: 'none' };
  const typed = text.toUpperCase();
  if (typed.replace(/[^A-Z]/g, '').length === 0) return { kind: 'none' };
  const check = isValidMutation(round.current, typed, round.used);
  if (!check.ok) {
    round.fuse = Math.max(0, round.fuse - INVALID_COST_S);
    round.streak = 0;
    round.anim.shake = 0.2;
    round.anim.flipWord = '';
    if (check.reason === 'same') setMessage(round, `That's the same word. −2s`, 'bad');
    else if (check.reason === 'one') setMessage(round, `Change exactly ONE letter. −2s`, 'bad');
    else if (check.reason === 'used') setMessage(round, `${typed} already used. −2s`, 'bad');
    else if (check.reason === 'short') setMessage(round, `A word is 4 letters. −2s`, 'bad');
    else setMessage(round, `${typed} isn't a word. −2s`, 'bad');
    round.typed = ['', '', '', ''];
    round.selected = 0;
    if (round.fuse <= 0) round.over = true;
    return { kind: 'invalid', points: 0, golden: false, multiplier: 1, reason: check.reason, word: typed };
  }

  const golden = typed.includes(round.goldenLetter);
  round.streak += 1;
  if (round.streak > round.bestStreak) round.bestStreak = round.streak;
  const multiplier = multiplierFor(round.streak);
  let points = BASE_POINTS * multiplier;
  if (golden) points *= 2;
  round.score += points;
  if (golden) round.goldenWords += 1;
  round.fuse = Math.min(FUSE_START_S, round.fuse + TIME_PER_WORD_S);
  round.used.add(typed);
  round.found.unshift(typed);
  round.current = typed;
  round.typed = ['', '', '', ''];
  round.selected = 0;
  round.anim.flip = 0.15;
  round.anim.flipWord = typed;
  round.anim.floater = { text: `+${points}${golden ? ' ★' : ''}`, golden, at: round.elapsed };
  if (golden) setMessage(round, `${typed} — GOLD! +${points} ★`, 'gold');
  else setMessage(round, `${typed} — good! +${points}`, 'good');
  if (multiplier > 1 && multiplierFor(round.streak - 1) < multiplier) {
    round.anim.banner = `STREAK ×${multiplier}!`;
    round.anim.bannerAt = round.elapsed;
    setMessage(round, `Streak ×${multiplier} — words worth ${multiplier === 2 ? 'double' : multiplier === 3 ? 'triple' : 'five times'}!`, 'gold');
  }
  checkDeadEnd(round);
  return { kind: 'valid', points, golden, multiplier, reason: '', word: typed };
}

/** Reveal one valid unused neighbour. Costs 5 s, 2 per round. */
export function useHint(round) {
  if (round.over) return { kind: 'none' };
  if (round.hintsLeft <= 0) {
    setMessage(round, 'No hints left.', 'bad');
    return { kind: 'none' };
  }
  if (round.fuse < MIN_FUSE_FOR_ASSIST_S) {
    setMessage(round, 'Too late — fuse too short!', 'bad');
    return { kind: 'none' };
  }
  const options = unusedNeighbours(round.current, round.used);
  if (options.length === 0) {
    setMessage(round, 'No words left from here.', 'bad');
    return { kind: 'none' };
  }
  const word = pickOne(round.random, options);
  round.hintsLeft -= 1;
  round.fuse = Math.max(0, round.fuse - HINT_COST_S);
  round.hintWord = word;
  round.hintAt = round.elapsed;
  setMessage(round, `Try: ${word}  (−5s, ${round.hintsLeft} hint${round.hintsLeft === 1 ? '' : 's'} left)`, 'gold');
  if (round.fuse <= 0) round.over = true;
  return { kind: 'hint', word };
}

/** Abandon the current word for a fresh start word. Costs 5 s, 2 per round. */
export function useSkip(round) {
  if (round.over) return { kind: 'none' };
  if (round.skipsLeft <= 0) {
    setMessage(round, 'No skips left.', 'bad');
    return { kind: 'none' };
  }
  if (round.fuse < MIN_FUSE_FOR_ASSIST_S) {
    setMessage(round, 'Too late — fuse too short!', 'bad');
    return { kind: 'none' };
  }
  round.skipsLeft -= 1;
  round.fuse = Math.max(0, round.fuse - SKIP_COST_S);
  round.streak = 0;
  const word = dealFreshWord(round, false);
  setMessage(round, `Fresh word: ${word}  (−5s)`, 'info');
  if (round.fuse <= 0) round.over = true;
  return { kind: 'skip', word };
}

/** Drain the fuse by dt seconds. Returns EVENT_OVER when the round ends. */
export function tick(round, dt) {
  if (round.over) return EVENT_NONE;
  round.elapsed += dt;
  round.fuse -= dt;
  if (round.fuse <= 10 && round.fuse > 0 && !round.lowWarned) {
    round.lowWarned = true;
    setMessage(round, 'Fuse low!', 'warn');
  }
  if (round.fuse <= 0) {
    round.fuse = 0;
    round.over = true;
    return EVENT_OVER;
  }
  return EVENT_NONE;
}
