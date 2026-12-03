// Boot: read ?seed=N and ?shot=howto|playing|streak|results from the URL. A shot
// stages its scene through the real game, paints it, and sets
// documentElement.dataset.ready so a screenshot knows the frame is done;
// without a shot the game runs its normal loop.
import { createGame } from './game.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : undefined;

const game = createGame({ seed, freezeClock: shot !== null });

// The stager's hooks, for playtests and the screenshot script to read.
window.__vowelHeist = {
  get screen() {
    return game.screen;
  },
  get score() {
    return game.round ? game.round.score : 0;
  },
  get timeLeft() {
    return game.round ? game.round.timeLeft : null;
  },
  get streak() {
    return game.round ? game.round.streak : 0;
  },
  /** Lockpicks left this round (playtest hook). */
  get lockpicks() {
    return game.round ? game.round.lockpicks : 0;
  },
  /** The current word's missing vowels, in order (playtest hook). */
  get missing() {
    const word = game.round?.words?.[game.round.wordIndex];
    return word ? word.missing.slice(word.typed) : null;
  },
  /** The round's Vault Word: its remaining vowels, focus and solved state (playtest hook). */
  get vault() {
    const round = game.round;
    if (!round) return null;
    return {
      word: round.vault.word,
      missing: round.vault.missing.slice(round.vault.typed),
      focus: round.vaultFocus,
      solved: round.vaultSolved,
    };
  },
};

if (shot) {
  stageShot(shot, game);
  // Two paints settle the tiles and the HUD before the screenshot is taken.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.documentElement.dataset.ready = 'true';
    });
  });
} else {
  document.documentElement.dataset.ready = 'true';
}
