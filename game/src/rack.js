/* The letter rack: builds a 7-tile rack that always hides at least one
   playable word, and always contains the letter the chain demands next. */
import { RACK_SIZE } from './config.js';
import { WORDS, wordsStartingWith } from './words.js';

/** English letter frequencies, for filler tiles. */
const FILLER = 'eeeeeeeeeeeeaaaaaaaaaiiiiiiiiioooooooonnnnnnrrrrrrttttttllllssssuuuuddddggggbbccmmppffhhvvwwyykjxqz';

function shuffle(array, rng) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/** A rack that can play `seedWord` (its letters are all in the rack). */
export function buildRack(seedWord, rng) {
  const tiles = seedWord.split('');
  while (tiles.length < RACK_SIZE) {
    tiles.push(FILLER[Math.floor(rng() * FILLER.length)]);
  }
  return shuffle(tiles.slice(0, RACK_SIZE), rng);
}

/**
 * Pick a seed word the player can actually play next: any word when
 * `requiredStart` is null, else a word starting with that letter, at most
 * 7 letters so it fits the rack. Falls back to any word of that letter.
 */
export function pickSeedWord(requiredStart, rng) {
  const pool = requiredStart
    ? wordsStartingWith(requiredStart).filter((w) => w.length >= 3 && w.length <= RACK_SIZE)
    : WORDS.filter((w) => w.length >= 3 && w.length <= RACK_SIZE);
  const list = pool.length > 0 ? pool : WORDS.filter((w) => w.length >= 3 && w.length <= RACK_SIZE);
  return list[Math.floor(rng() * list.length)];
}

/** All dictionary words playable from `rack` (letters used at most once each). */
export function playableWords(rack) {
  const counts = {};
  for (const letter of rack) counts[letter] = (counts[letter] || 0) + 1;
  const fits = (word) => {
    const need = {};
    for (const letter of word) {
      need[letter] = (need[letter] || 0) + 1;
      if (need[letter] > (counts[letter] || 0)) return false;
    }
    return true;
  };
  return WORDS.filter((w) => w.length >= 3 && fits(w));
}

/** A playable word that obeys the chain rule, or null when none exists. */
export function hintWord(rack, requiredStart) {
  const options = playableWords(rack).filter(
    (w) => !requiredStart || w[0] === requiredStart,
  );
  if (options.length === 0) return null;
  options.sort((a, b) => b.length - a.length);
  return options[0];
}
