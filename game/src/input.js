// Keyboard and mouse input. Vowel keys (A E I O U) are the game: each one is a
// guess, queued once per press so a held key never double-counts. Enter and Space
// confirm (start, next round), P pauses, L spends a lockpick, V switches the
// focus to the Vault Word and back, and the on-screen vowel buttons do the same
// as the keys for mouse players.
import { VOWELS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_LOCKPICK = 4;
export const ACTION_VAULT = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const LOCKPICK = new Set(['KeyL']);
const VAULT = new Set(['KeyV']);
const VOWEL_CODES = new Set(VOWELS.map((vowel) => `Key${vowel}`));

export function createInput() {
  let actions = 0;
  const typed = [];

  function pushVowel(letter) {
    typed.push(letter);
  }

  window.addEventListener('keydown', (event) => {
    if (VOWEL_CODES.has(event.code)) {
      if (!event.repeat) pushVowel(event.code.slice(3));
      event.preventDefault();
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (LOCKPICK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_LOCKPICK;
      event.preventDefault();
    } else if (VAULT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_VAULT;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });

  // The vowel buttons under the word: clicking one types that vowel.
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-vowel]');
    if (button) pushVowel(button.dataset.vowel);
  });

  return {
    /** Vowel letters typed since the last call, in order. */
    takeTyped() {
      const taken = typed.slice();
      typed.length = 0;
      return taken;
    },
    /** One-shot presses (confirm / pause) since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
