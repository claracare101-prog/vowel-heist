// One round of Vowel Heist: five words, sixty seconds, and a streak that pays.
// Pure state and rules — no DOM here — so the same code drives real play and the
// staged screenshot scenes.
import {
  POINTS_PER_VOWEL,
  POINTS_PER_WORD,
  ROUND_SECONDS,
  STREAK_FOR_X2,
  STREAK_FOR_X3,
  TIME_BONUS_SECONDS,
  TIME_PENALTY_SECONDS,
  WORDS_PER_ROUND,
} from './config.js';
import { dealWords, maskWord } from './words.js';

export const ROUND_PLAYING = 'playing';
export const ROUND_DONE = 'done';

/** Multiplier paid on the current streak: x2 at 4 in a row, x3 at 8. */
export function multiplierFor(streak) {
  if (streak >= STREAK_FOR_X3) return 3;
  if (streak >= STREAK_FOR_X2) return 2;
  return 1;
}

/**
 * Start a round: deal the words, hide their vowels, reset score and streak.
 * `rng` is the seeded generator, so the same seed deals the same round.
 */
export function createRound(rng, roundNumber) {
  const dealt = dealWords(rng, roundNumber, WORDS_PER_ROUND);
  return {
    roundNumber,
    status: ROUND_PLAYING,
    timeLeft: ROUND_SECONDS,
    score: 0,
    streak: 0,
    bestStreak: 0,
    vowelsRecovered: 0,
    vowelsMissed: 0,
    wordsSolved: [],
    wordsFailed: [],
    words: dealt.map((entry) => {
      const masked = maskWord(entry.w, roundNumber);
      return {
        word: entry.w,
        hint: entry.h,
        masked: masked.masked,
        missing: masked.missing,
        // One slot per stolen vowel: 'empty' | 'right' | 'wrong'.
        slots: masked.missing.map(() => 'empty'),
        typed: 0,
      };
    }),
    wordIndex: 0,
    // The letter of the most recent wrong guess, shown red on its slot.
    lastGuess: null,
    // The last miss of the round, kept on screen so the player sees what it cost.
    lastMiss: null,
    // Last thing that happened, for the feedback banner: { kind, text }.
    lastEvent: { kind: 'info', text: 'Type the missing vowels, left to right.' },
  };
}

/** The word the player is working on right now (null once the round is done). */
export function currentWord(round) {
  return round.words[round.wordIndex] ?? null;
}

/** The next vowel the player must type for the current word. */
export function nextMissingVowel(round) {
  const word = currentWord(round);
  if (!word) return null;
  return word.missing[word.typed] ?? null;
}

/**
 * Type one vowel. Correct: the slot turns green, the streak grows, points land.
 * Wrong: the slot flashes red, three seconds are stolen back, the streak dies.
 * Finishing a word pays the word bonus, adds bonus seconds and moves on.
 * Returns the event the feedback banner should show.
 */
export function typeVowel(round, letter) {
  if (round.status !== ROUND_PLAYING) return round.lastEvent;
  const word = currentWord(round);
  if (!word) return round.lastEvent;
  const expected = word.missing[word.typed];
  if (!expected) return round.lastEvent;

  if (letter === expected) {
    round.lastGuess = null;
    word.slots[word.typed] = 'right';
    word.typed += 1;
    round.streak += 1;
    round.bestStreak = Math.max(round.bestStreak, round.streak);
    round.vowelsRecovered += 1;
    const mult = multiplierFor(round.streak);
    const points = POINTS_PER_VOWEL * mult;
    round.score += points;
    if (word.typed === word.missing.length) {
      const bonus = POINTS_PER_WORD * mult;
      round.score += bonus;
      round.timeLeft = Math.min(ROUND_SECONDS, round.timeLeft + TIME_BONUS_SECONDS);
      round.wordsSolved.push(word.word);
      round.lastEvent = {
        kind: 'word',
        text: `${word.word} recovered! +${bonus} points, +${TIME_BONUS_SECONDS}s`,
      };
      advanceWord(round);
    } else {
      round.lastEvent = {
        kind: 'right',
        text: `${letter} stolen back! +${points}${mult > 1 ? ` (streak x${mult})` : ''}`,
      };
    }
  } else {
    round.lastGuess = letter;
    round.lastMiss = { letter, word: word.word, expected };
    word.slots[word.typed] = 'wrong';
    round.streak = 0;
    round.vowelsMissed += 1;
    round.timeLeft = Math.max(0, round.timeLeft - TIME_PENALTY_SECONDS);
    round.lastEvent = {
      kind: 'wrong',
      text: `${letter} is not here! The thief keeps ${expected} — minus ${TIME_PENALTY_SECONDS}s`,
    };
    if (round.timeLeft <= 0) endRound(round, 'time');
  }
  return round.lastEvent;
}

/** Move to the next word; when the last word is solved the round ends. */
function advanceWord(round) {
  round.wordIndex += 1;
  if (round.wordIndex >= round.words.length) endRound(round, 'solved');
}

/** Count down; at zero the round ends and any unfinished word is marked lost. */
export function tick(round, seconds) {
  if (round.status !== ROUND_PLAYING) return;
  round.timeLeft = Math.max(0, round.timeLeft - seconds);
  if (round.timeLeft <= 0) endRound(round, 'time');
}

function endRound(round, reason) {
  round.status = ROUND_DONE;
  round.endReason = reason;
  const word = currentWord(round);
  if (word && reason === 'time') round.wordsFailed.push(word.word);
  for (let i = round.wordIndex + 1; i < round.words.length; i += 1) {
    round.wordsFailed.push(round.words[i].word);
  }
  round.lastEvent = {
    kind: reason === 'solved' ? 'word' : 'info',
    text: reason === 'solved' ? 'Every word recovered — the vault is yours!' : 'Time is up — the thief slips away…',
  };
}
