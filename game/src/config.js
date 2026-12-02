/* WORDLINK tuning: one place for every number the rules use. */
export const ROUND_SECONDS = 90;
export const RACK_SIZE = 7;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const LEVEL_EVERY_WORDS = 4;
export const LEVEL_BONUS_SECONDS = 10;
export const HINTS_PER_ROUND = 3;
export const HINT_COST = 15;
export const MAX_MULTIPLIER = 5;
export const BEST_KEY = 'wordlink-best-score';
export const TICK_MS = 100;

/** Points for a word of `length` before the chain multiplier. */
export function basePoints(length) {
  return length * 10 + Math.max(0, length - MIN_WORD) * 5;
}

/** Chain multiplier for a chain of `chain` links (1 on the first word). */
export function chainMultiplier(chain) {
  return Math.min(MAX_MULTIPLIER, Math.max(1, chain));
}
