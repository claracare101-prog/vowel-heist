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

  // Round 3 for the streak scene: longer words (6-8 letters) and every vowel
  // stolen, so the frame shows the game's escalation, not just round 1.
  game.startRound(name === 'streak' ? 3 : 1);
  if (name === 'results') {
    // A clean full round — with the Vault Word cracked in the middle, so the
    // results frame shows the +300 bonus line and the bigger score.
    for (let i = 0; i < 4; i += 1) solveCurrentWord(game);
    game.focusVault();
    const vault = game.round.vault;
    for (const vowel of vault.missing.slice()) game.playVowel(vowel);
    while (game.screen === 'play') solveCurrentWord(game);
    return;
  }

  if (name === 'streak') {
    // Round 3: one early miss (red trace stays on screen), then clean play up
    // to a x3 streak — four longer words solved (all vowels stolen), the fifth
    // one vowel in, twenty-eight seconds on the clock.
    game.playVowel(aWrongVowel(game));
    solveCurrentWord(game);
    solveCurrentWord(game);
    solveCurrentWord(game);
    solveCurrentWord(game);
    const word = currentWord(game.round);
    game.playVowel(word.missing[0]);
    tick(game.round, 28);
    // End on the Vault Word: focus is free (no score, no time), and the final
    // frame shows the crack in progress — red pulsing panel, CRACKING label,
    // risk line — so the cue is visible in the screenshot, not just in code.
    game.focusVault();
    return;
  }

  // 'playing' (and any unknown name): one word solved, the next word's first
  // vowel opened with a lockpick — the gold tile and the x1 button show the
  // mechanic in use — thirteen seconds already on the clock.
  solveCurrentWord(game);
  game.playLockpick();
  tick(game.round, 13);
}
