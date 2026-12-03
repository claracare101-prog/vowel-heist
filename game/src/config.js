// Vowel Heist — tuning constants. One place for every number the rules use, so
// balancing the round never means hunting through the game logic.
export const VOWELS = ['A', 'E', 'I', 'O', 'U'];

export const ROUND_SECONDS = 60;
export const WORDS_PER_ROUND = 5;
export const TIME_BONUS_SECONDS = 4;
export const TIME_PENALTY_SECONDS = 3;

export const POINTS_PER_VOWEL = 10;
export const POINTS_PER_WORD = 100;

/** Lockpicks per round: a scarce reveal for the vowel you cannot guess. */
export const LOCKPICKS_PER_ROUND = 2;

/** Bonus for a solved round with zero misses: the clean getaway. */
export const CLEAN_GETAWAY_BONUS = 250;

/** Bonus for cracking the round's Vault Word: one long word, all vowels stolen. */
export const VAULT_WORD_BONUS = 300;

/** Shortest word the vault deals: the Vault Word is always a long word. */
export const VAULT_MIN_LENGTH = 8;

/** Streak of correct vowels needed before the multiplier steps up. */
export const STREAK_FOR_X2 = 4;
export const STREAK_FOR_X3 = 8;

/** How many vowels the thief steals, by round: early rounds leave some vowels
 *  showing so the word stays guessable; later rounds steal them all. */
export function maxStolenVowels(roundNumber) {
  if (roundNumber <= 1) return 2;
  if (roundNumber === 2) return 3;
  return 99;
}

/** Word-length window the thief picks from, by round. */
export function lengthWindow(roundNumber) {
  if (roundNumber <= 1) return [4, 6];
  if (roundNumber === 2) return [5, 7];
  if (roundNumber === 3) return [6, 8];
  return [7, 10];
}

export const BEST_KEY = 'vowel-heist-best';
