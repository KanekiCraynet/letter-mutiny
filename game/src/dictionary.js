// The dictionary: the word set, the neighbour graph, and every validity
// rule for a mutation. No scoring, no timer, no drawing lives here.
import { WORDS_TEXT, FALLBACK_START_WORDS } from './words.js';
import { WORD_LENGTH } from './config.js';

export const WORDS = WORDS_TEXT.split(',').filter((w) => w.length === WORD_LENGTH);
export const WORD_SET = new Set(WORDS);

// The twelve letters a golden letter may be drawn from: the most common
// letters in the start pool, so the golden letter is always reachable.
export const GOLDEN_LETTERS = ['E', 'A', 'R', 'T', 'O', 'I', 'N', 'S', 'L', 'C', 'U', 'P'];

/** All words that differ from `word` in exactly one position. */
export function neighboursOf(word, set = WORD_SET) {
  const out = [];
  for (let i = 0; i < WORD_LENGTH; i += 1) {
    for (let code = 65; code <= 90; code += 1) {
      const letter = String.fromCharCode(code);
      if (letter === word[i]) continue;
      const candidate = word.slice(0, i) + letter + word.slice(i + 1);
      if (set.has(candidate)) out.push(candidate);
    }
  }
  return out;
}

/** How many positions differ between two words. */
export function letterDiff(a, b) {
  let diff = 0;
  for (let i = 0; i < WORD_LENGTH; i += 1) if (a[i] !== b[i]) diff += 1;
  return diff;
}

// Start-word pool: words with at least 10 neighbours, so the player always
// has at least 10 legal first moves. Computed once, at load time.
export const START_POOL = WORDS.filter((w) => neighboursOf(w).length >= 10);
if (START_POOL.length < 50) {
  console.error(`letter-mutiny: start pool only ${START_POOL.length} words (need >= 50); using fallback hubs`);
}
export const START_WORDS = START_POOL.length >= 50 ? START_POOL : FALLBACK_START_WORDS;

/**
 * Validate a submitted word against the current word.
 * Returns { ok: true } or { ok: false, reason } where reason is one of
 * 'short' | 'same' | 'one' | 'word' | 'used'.
 */
export function isValidMutation(current, candidate, usedSet) {
  const word = candidate.toUpperCase();
  if (word.length !== WORD_LENGTH) return { ok: false, reason: 'short' };
  if (word === current) return { ok: false, reason: 'same' };
  if (letterDiff(current, word) !== 1) return { ok: false, reason: 'one' };
  if (!WORD_SET.has(word)) return { ok: false, reason: 'word' };
  if (usedSet.has(word)) return { ok: false, reason: 'used' };
  return { ok: true, reason: '' };
}

/** Unused neighbours of `word`, in dictionary order. */
export function unusedNeighbours(word, usedSet) {
  return neighboursOf(word).filter((w) => !usedSet.has(w) && w !== word);
}
