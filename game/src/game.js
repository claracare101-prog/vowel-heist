// The game itself: the screen state machine (menu, how-to, playing, paused,
// results), the round clock, and the best score. It wires input to the round
// rules and tells the renderer what to paint — nothing else.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createRound, currentWord, ROUND_DONE, focusMain, focusVault, tick, typeVowel, useLockpick } from './round.js';
import { ACTION_CONFIRM, ACTION_LOCKPICK, ACTION_PAUSE, ACTION_VAULT, createInput } from './input.js';
import {
  SCREEN_HOWTO,
  SCREEN_MENU,
  SCREEN_PAUSE,
  SCREEN_PLAY,
  SCREEN_RESULTS,
  createRenderer,
} from './render.js';

/**
 * Build the game. `options.seed` fixes the word deal (screenshots, playtests);
 * `options.freezeClock` holds the round timer still (staged scenes).
 */
export function createGame(options = {}) {
  const renderer = createRenderer();
  const input = createInput();
  const seed = Number.isInteger(options.seed)
    ? options.seed
    : (Math.random() * 4294967296) >>> 0;
  const rng = createRandom(seed);
  const freezeClock = options.freezeClock === true;

  let screen = SCREEN_MENU;
  let round = null;
  let roundNumber = 1;
  let best = readBest();
  let lastFrame = performance.now();

  function readBest() {
    try {
      return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    } catch {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch {
      // Storage can be off (private windows): the best score lasts this visit only.
    }
  }

  function goMenu() {
    screen = SCREEN_MENU;
    renderer.show(SCREEN_MENU);
    renderer.paintBest(best);
    renderer.announce('Vowel Heist. Press Enter to start, or open How to Play.');
  }

  function goHowto() {
    screen = SCREEN_HOWTO;
    renderer.show(SCREEN_HOWTO);
    renderer.announce('How to play. The thief stole the vowels. Type them back in order.');
  }

  function startRound(number) {
    roundNumber = number;
    round = createRound(rng, roundNumber);
    screen = SCREEN_PLAY;
    renderer.show(SCREEN_PLAY);
    renderer.paintPlay(round);
    renderer.announce(`Round ${roundNumber}. Five words, sixty seconds.`);
  }

  function endRound() {
    const isNewBest = round.score > best;
    if (isNewBest) {
      best = round.score;
      saveBest(best);
    }
    screen = SCREEN_RESULTS;
    renderer.show(SCREEN_RESULTS);
    renderer.paintResults(round, best, isNewBest);
    renderer.announce(
      `Round over. Score ${round.score}. ${round.wordsSolved.length} of ${round.words.length} words recovered.`,
    );
  }

  function pauseGame() {
    if (screen !== SCREEN_PLAY) return;
    screen = SCREEN_PAUSE;
    renderer.show(SCREEN_PAUSE);
    renderer.announce('Paused.');
  }

  function resumeGame() {
    if (screen !== SCREEN_PAUSE) return;
    lastFrame = performance.now();
    screen = SCREEN_PLAY;
    renderer.show(SCREEN_PLAY);
    renderer.paintPlay(round);
    renderer.announce('Playing.');
  }

  /** One typed vowel: feed it to the round, repaint, and end the round if done. */
  function playVowel(letter) {
    if (screen !== SCREEN_PLAY || !round) return;
    const before = round.wordIndex;
    typeVowel(round, letter);
    renderer.paintPlay(round);
    if (round.status === ROUND_DONE) endRound();
    else if (round.wordIndex !== before) {
      const word = currentWord(round);
      if (word) renderer.announce(`Next word: ${word.masked}. Hint: ${word.hint}.`);
    }
  }

  /** One lockpick: reveal the next vowel, repaint, end the round if it finished. */
  function playLockpick() {
    if (screen !== SCREEN_PLAY || !round) return;
    useLockpick(round);
    renderer.paintPlay(round);
    if (round.status === ROUND_DONE) endRound();
  }

  /** Switch the typing focus between the main word and the Vault Word. */
  function toggleVaultFocus() {
    if (screen !== SCREEN_PLAY || !round) return;
    if (round.vaultFocus) focusMain(round);
    else focusVault(round);
    renderer.paintPlay(round);
    renderer.announce(
      round.vaultFocus
        ? `Vault Word: ${round.vault.masked}. Hint: ${round.vault.hint}.`
        : 'Back to the main word.',
    );
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_LOCKPICK) {
      if (screen === SCREEN_PLAY) playLockpick();
    }
    if (actions & ACTION_VAULT) {
      if (screen === SCREEN_PLAY) toggleVaultFocus();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) pauseGame();
      else if (screen === SCREEN_PAUSE) resumeGame();
      return;
    }
    if (!(actions & ACTION_CONFIRM)) return;
    if (screen === SCREEN_MENU || screen === SCREEN_HOWTO) startRound(1);
    else if (screen === SCREEN_RESULTS) startRound(roundNumber + 1);
    else if (screen === SCREEN_PAUSE) resumeGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - lastFrame) / 1000, 0.25);
    lastFrame = now;
    handleActions();
    for (const letter of input.takeTyped()) playVowel(letter);
    if (screen === SCREEN_PLAY && round) {
      if (!freezeClock) tick(round, elapsed);
      // The clock moves every frame; repaint the HUD numbers with it — and
      // repaint once more after staging, so a frozen clock still shows its
      // staged seconds.
      renderer.paintClock(round);
      if (round.status === ROUND_DONE) endRound();
    }
  }

  // Buttons: every [data-action] on the page routes through here.
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'start') startRound(1);
    else if (action === 'howto') goHowto();
    else if (action === 'menu') goMenu();
    else if (action === 'pause') pauseGame();
    else if (action === 'lockpick') playLockpick();
    else if (action === 'vault') toggleVaultFocus();
    else if (action === 'focus-main') {
      if (round) {
        focusMain(round);
        renderer.paintPlay(round);
      }
    } else if (action === 'resume') resumeGame();
    else if (action === 'next-round') startRound(roundNumber + 1);
  });

  // Leaving the tab pauses a running round rather than letting time run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) pauseGame();
  });

  goMenu();
  requestAnimationFrame(frame);

  // ---- the shot stager's hooks: drive the real game, never a fake frame ----
  return {
    get screen() {
      return screen;
    },
    get round() {
      return round;
    },
    get best() {
      return best;
    },
    startRound,
    goHowto,
    goMenu,
    playVowel,
    playLockpick,
    endRound,
    /** Vault focus, for the shot stager and playtests: drive the real game. */
    focusVault() {
      if (screen !== SCREEN_PLAY || !round) return;
      focusVault(round);
      renderer.paintPlay(round);
    },
    focusMain() {
      if (screen !== SCREEN_PLAY || !round) return;
      focusMain(round);
      renderer.paintPlay(round);
    },
  };
}
