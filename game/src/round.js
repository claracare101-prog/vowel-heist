// One round of Vowel Heist: five words, sixty seconds, and a streak that pays.
// Pure state and rules — no DOM here — so the same code drives real play and the
// staged screenshot scenes.
import {
  CLEAN_GETAWAY_BONUS,
  LOCKPICKS_PER_ROUND,
  POINTS_PER_VOWEL,
  POINTS_PER_WORD,
  ROUND_SECONDS,
  STREAK_FOR_X2,
  STREAK_FOR_X3,
  TIME_BONUS_SECONDS,
  TIME_PENALTY_SECONDS,
  VAULT_WORD_BONUS,
  WORDS_PER_ROUND,
} from './config.js';
import { dealVaultWord, dealWords, maskWord } from './words.js';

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
  // The Vault Word: one long word per round, every vowel stolen, dealt from
  // the same seeded stream so a seed replays it exactly.
  const vaultEntry = dealVaultWord(rng, dealt.map((entry) => entry.w));
  const vaultMasked = maskWord(vaultEntry.w, 99);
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
        // One slot per stolen vowel: 'empty' | 'right' | 'wrong' | 'picked'.
        slots: masked.missing.map(() => 'empty'),
        typed: 0,
      };
    }),
    wordIndex: 0,
    // The Vault Word: a long bonus word on the side of the round. Solving it
    // pays VAULT_WORD_BONUS on top of the per-vowel points; ignoring it costs
    // nothing — the round still ends on the five regular words.
    vault: {
      word: vaultEntry.w,
      hint: vaultEntry.h,
      masked: vaultMasked.masked,
      missing: vaultMasked.missing,
      // Same slot states as a regular word: 'empty' | 'right' | 'wrong' | 'picked'.
      slots: vaultMasked.missing.map(() => 'empty'),
      typed: 0,
    },
    vaultFocus: false,
    vaultSolved: false,
    // Lockpicks left this round: each one reveals the next vowel for free.
    lockpicks: LOCKPICKS_PER_ROUND,
    lockpicksUsed: 0,
    vowelsPicked: 0,
    // True when the round was solved with zero misses: the clean getaway paid.
    cleanGetaway: false,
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

/** The word typed vowels go to: the Vault Word while it has the focus, else the current regular word. */
export function focusedWord(round) {
  if (round.vaultFocus && !round.vaultSolved) return round.vault;
  return currentWord(round);
}

/** Put the focus on the Vault Word (a no-op once it is cracked). */
export function focusVault(round) {
  if (round.status !== ROUND_PLAYING || round.vaultSolved) return false;
  round.vaultFocus = true;
  return true;
}

/** Put the focus back on the current regular word. */
export function focusMain(round) {
  round.vaultFocus = false;
  return true;
}

/** The next vowel the player must type for the current word. */
export function nextMissingVowel(round) {
  const word = currentWord(round);
  if (!word) return null;
  return word.missing[word.typed] ?? null;
}

/**
 * Type one vowel into the focused word. Correct: the slot turns green, the
 * streak grows, points land. Wrong: the slot flashes red, three seconds are
 * stolen back, the streak dies. Finishing a regular word pays the word bonus,
 * adds bonus seconds and moves on; cracking the Vault Word pays its +300
 * bonus instead and the round carries on — the vault never ends the round.
 * Returns the event the feedback banner should show.
 */
export function typeVowel(round, letter) {
  if (round.status !== ROUND_PLAYING) return round.lastEvent;
  const word = focusedWord(round);
  if (!word) return round.lastEvent;
  const isVault = word === round.vault;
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
      if (isVault) {
        round.score += VAULT_WORD_BONUS;
        round.vaultSolved = true;
        round.vaultFocus = false;
        round.lastEvent = {
          kind: 'vault',
          text: `🔒 VAULT WORD cracked! ${word.word} +${VAULT_WORD_BONUS} bonus`,
        };
        return round.lastEvent;
      }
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

/**
 * Spend a lockpick: reveal the next missing vowel for free. No points, no
 * streak step — the streak is kept exactly as it is — and it rescues a slot
 * left red by a wrong guess. Finishing a word this way still pays the word
 * bonus and the time bonus: the word is recovered. Out of lockpicks, or with
 * nothing left to reveal, this is a no-op. Returns the feedback event.
 * The decision is the point: burn a scarce pick on a hard word, or risk a
 * guess and lose the streak — and a miss — to the clean getaway.
 */
export function useLockpick(round) {
  if (round.status !== ROUND_PLAYING) return round.lastEvent;
  const word = focusedWord(round);
  if (!word) return round.lastEvent;
  const isVault = word === round.vault;
  const expected = word.missing[word.typed];
  if (!expected) return round.lastEvent;
  if (round.lockpicks <= 0) {
    round.lastEvent = {
      kind: 'info',
      text: 'No lockpicks left — guess the vowel or lose the streak trying.',
    };
    return round.lastEvent;
  }
  round.lockpicks -= 1;
  round.lockpicksUsed += 1;
  round.vowelsPicked += 1;
  round.lastGuess = null;
  word.slots[word.typed] = 'picked';
  word.typed += 1;
  if (word.typed === word.missing.length) {
    if (isVault) {
      round.score += VAULT_WORD_BONUS;
      round.vaultSolved = true;
      round.vaultFocus = false;
      round.lastEvent = {
        kind: 'pick',
        text: `🔓 Lockpick! ${expected} revealed — VAULT WORD cracked! ${word.word} +${VAULT_WORD_BONUS} bonus`,
      };
      return round.lastEvent;
    }
    const mult = multiplierFor(round.streak);
    const bonus = POINTS_PER_WORD * mult;
    round.score += bonus;
    round.timeLeft = Math.min(ROUND_SECONDS, round.timeLeft + TIME_BONUS_SECONDS);
    round.wordsSolved.push(word.word);
    round.lastEvent = {
      kind: 'pick',
      text: `🔓 Lockpick! ${expected} revealed — ${word.word} recovered! +${bonus} points, +${TIME_BONUS_SECONDS}s`,
    };
    advanceWord(round);
  } else {
    round.lastEvent = {
      kind: 'pick',
      text: `🔓 Lockpick! ${expected} revealed — free, but no points. ${round.lockpicks} left.`,
    };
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
  // A solved round with zero misses is a clean getaway: the crew left no
  // trace, and the vault pays extra.
  if (reason === 'solved' && round.vowelsMissed === 0) {
    round.cleanGetaway = true;
    round.score += CLEAN_GETAWAY_BONUS;
  }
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
