/* The chain rules: the pure heart of WORDLINK. The board model is the only
   truth — the view only replays what these functions decide. */
import { MIN_WORD, basePoints, chainMultiplier } from './config.js';
import { isWord } from './words.js';

/** Why a word is rejected, or null when it plays. */
export function rejectReason(word, requiredStart) {
  if (word.length < MIN_WORD) return `Too short — words need at least ${MIN_WORD} letters.`;
  if (requiredStart && word[0] !== requiredStart) {
    return `The chain needs a word starting with “${requiredStart.toUpperCase()}”.`;
  }
  if (!isWord(word)) return `“${word.toUpperCase()}” is not in the word list.`;
  return null;
}

/** Points for playing `word` as the `chain`-th link (chain starts at 1). */
export function pointsFor(word, chain) {
  return basePoints(word.length) * chainMultiplier(chain);
}

/**
 * Apply a played word to the game state (pure: returns a new state object).
 * `state` holds: rack, used (tile indexes), word, score, chain, words,
 * longestWord, level, timeLeft, requiredStart, hintsLeft.
 */
export function applyWord(state, word, newRack) {
  const chain = state.chain + 1;
  const gained = pointsFor(word, chain);
  const words = state.words + 1;
  const level = 1 + Math.floor(words / 4);
  const leveledUp = level > state.level;
  return {
    ...state,
    rack: newRack,
    used: [],
    word: '',
    score: state.score + gained,
    chain,
    bestChain: Math.max(state.bestChain, chain),
    words,
    longestWord: word.length > state.longestWord.length ? word : state.longestWord,
    level,
    timeLeft: state.timeLeft + (leveledUp ? 10 : 0),
    requiredStart: word[word.length - 1],
    lastGain: gained,
    leveledUp,
  };
}

/** Fresh round state (before the first word, any start letter goes). */
export function freshState(rack) {
  return {
    rack,
    used: [],
    word: '',
    score: 0,
    chain: 0,
    bestChain: 0,
    words: 0,
    longestWord: '',
    level: 1,
    timeLeft: 90,
    requiredStart: null,
    hintsLeft: 3,
    lastGain: 0,
    leveledUp: false,
  };
}
