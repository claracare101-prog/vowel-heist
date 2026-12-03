// The screenshot scenes behind ?shot=howto|playing|streak|results. Each one plays
// the real rules forward from a fresh round with the seeded deal — typing real
// vowels through the game's own input path — so every frame is what a short
// game really looks like, and the same seed always gives the same frame.
import { VOWELS } from './config.js';
import { currentWord, tick } from './round.js';

/** Type every missing vowel of the current word, in order, through the game. */
function solveCurrentWord(game) {
  const word = currentWord(game.round);
  if (!word) return;
  for (const vowel of word.missing) game.playVowel(vowel);
}

/** A wrong vowel: any vowel that is not the one the current word needs. */
function aWrongVowel(game) {
  const word = currentWord(game.round);
  const needed = word.missing[word.typed];
  return VOWELS.find((vowel) => vowel !== needed);
}

/**
 * Stage `name` on the game and leave it painted. The clock is frozen by the
 * boot code, so the staged seconds stay put for the screenshot.
 */
export function stageShot(name, game) {
  if (name === 'howto') {
    game.goHowto();
    return;
  }

  game.startRound(1);
  if (name === 'results') {
    // A clean full round: every word solved, no misses.
    while (game.screen === 'play') solveCurrentWord(game);
    return;
  }

  if (name === 'streak') {
    // One early miss (red trace stays on screen), then clean play up to a x3
    // streak: four words solved (eight vowels in a row), the fifth one vowel in.
    game.playVowel(aWrongVowel(game));
    solveCurrentWord(game);
    solveCurrentWord(game);
    solveCurrentWord(game);
    solveCurrentWord(game);
    const word = currentWord(game.round);
    game.playVowel(word.missing[0]);
    tick(game.round, 28);
    return;
  }

  // 'playing' (and any unknown name): one word solved, the next one vowel in,
  // thirteen seconds already on the clock.
  solveCurrentWord(game);
  const word = currentWord(game.round);
  game.playVowel(word.missing[0]);
  tick(game.round, 13);
}
