// The renderer: every screen is plain DOM, painted from the game state. It owns
// the tiles, the HUD numbers, the feedback banner and the results list — the game
// loop never touches the DOM itself.
import { CLEAN_GETAWAY_BONUS, VAULT_WORD_BONUS, VOWELS } from './config.js';
import { currentWord, multiplierFor } from './round.js';
import { secondsLeft, streakLabel, timeFraction, timerClass, wordProgress } from './hud.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_RESULTS = 'results';
export const SCREEN_PAUSE = 'pause';

const SCREEN_IDS = {
  [SCREEN_MENU]: 'screen-menu',
  [SCREEN_HOWTO]: 'screen-howto',
  [SCREEN_PLAY]: 'screen-play',
  [SCREEN_RESULTS]: 'screen-results',
  [SCREEN_PAUSE]: 'screen-pause',
};

export function createRenderer() {
  const el = (id) => document.getElementById(id);
  const screens = {
    [SCREEN_MENU]: el('screen-menu'),
    [SCREEN_HOWTO]: el('screen-howto'),
    [SCREEN_PLAY]: el('screen-play'),
    [SCREEN_RESULTS]: el('screen-results'),
    [SCREEN_PAUSE]: el('screen-pause'),
  };
  const status = el('status');
  let shown = null;

  function show(screen) {
    if (shown === screen) return;
    for (const [name, node] of Object.entries(screens)) {
      node.classList.toggle('active', name === screen);
    }
    shown = screen;
  }

  /** One letter tile: a consonant, a blank, a recovered vowel or a wrong guess. */
  function tile(letter, state, isCurrent) {
    const span = document.createElement('span');
    span.className = 'tile';
    if (state === 'blank') {
      span.classList.add('blank');
      if (isCurrent) span.classList.add('current');
      span.textContent = '_';
    } else if (state === 'right') {
      span.classList.add('right');
      span.textContent = letter;
    } else if (state === 'picked') {
      // Revealed by a lockpick: gold, not green — the player did not guess it.
      span.classList.add('picked');
      span.textContent = letter;
    } else if (state === 'wrong') {
      span.classList.add('wrong');
      span.textContent = letter;
    } else {
      span.textContent = letter;
    }
    return span;
  }

  /** Paint the current word: consonants in place, stolen vowels as blanks. */
  function paintTiles(round) {
    const box = el('tiles');
    box.replaceChildren();
    // While the Vault Word has the focus, the main word dims and its next
    // blank stops pulsing — the pulse belongs to the word being typed.
    box.classList.toggle('dim', round.vaultFocus && !round.vaultSolved);
    const word = currentWord(round);
    if (!word) return;
    let slot = 0;
    for (let i = 0; i < word.word.length; i += 1) {
      const letter = word.word[i];
      if (word.masked[i] === '_') {
        const state = word.slots[slot];
        const isCurrent = !round.vaultFocus && slot === word.typed && state !== 'wrong';
        // A wrong guess shows the guessed letter in red on its slot.
        const shownLetter = state === 'wrong' ? round.lastGuess ?? letter : letter;
        box.appendChild(tile(shownLetter, state === 'empty' ? 'blank' : state, isCurrent));
        slot += 1;
      } else {
        box.appendChild(tile(letter, 'letter', false));
      }
    }
  }

  function paintDots(round) {
    const box = el('dots');
    box.replaceChildren();
    for (let i = 0; i < round.words.length; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'dot' + (i < round.wordIndex ? ' done' : i === round.wordIndex ? ' now' : '');
      box.appendChild(dot);
    }
  }

  function paintHud(round) {
    el('hud-score').textContent = String(round.score);
    const timeEl = el('hud-time');
    timeEl.textContent = String(secondsLeft(round));
    timeEl.classList.toggle('urgent', timerClass(round) === 'urgent');
    const streakEl = el('hud-streak');
    streakEl.textContent = streakLabel(round) || '—';
    streakEl.parentElement.classList.toggle('hot', multiplierFor(round.streak) >= 3);
    el('hud-words').textContent = wordProgress(round);
    el('timer-fill').style.width = `${Math.round(timeFraction(round) * 100)}%`;
    el('timer-bar').classList.toggle('urgent', timerClass(round) === 'urgent');
  }

  function paintFeedback(round) {
    const banner = el('feedback');
    banner.className = `feedback ${round.lastEvent.kind}`;
    banner.textContent = round.lastEvent.text;
    const miss = el('last-miss');
    miss.textContent = round.lastMiss
      ? `✗ Last miss: ${round.lastMiss.letter} on ${round.lastMiss.word} — the thief kept ${round.lastMiss.expected} (−3s, streak lost)`
      : '';
  }

  function paintLoot(round) {
    const box = el('loot');
    box.replaceChildren();
    if (!round.wordsSolved.length) return;
    const cap = document.createElement('span');
    cap.className = 'cap';
    cap.textContent = 'RECOVERED THIS ROUND';
    box.appendChild(cap);
    for (const word of round.wordsSolved) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = `${word} ✓`;
      box.appendChild(chip);
    }
  }

  function paintLockpick(round) {
    const button = el('lockpick-btn');
    button.textContent = `🔓 LOCKPICK ×${round.lockpicks} (L)`;
    button.disabled = round.lockpicks <= 0;
  }

  /** The Vault Word panel: the round's long bonus word, all vowels stolen. */
  function paintVault(round) {
    const panel = el('vault');
    const vault = round.vault;
    panel.classList.toggle('focused', round.vaultFocus && !round.vaultSolved);
    panel.classList.toggle('solved', round.vaultSolved);
    panel.replaceChildren();
    // The safe dial on the steel door: the vault's signature motif, on every
    // play frame — focused or not, solved or not.
    const dial = document.createElement('span');
    dial.className = 'vault-dial';
    dial.setAttribute('aria-hidden', 'true');
    panel.appendChild(dial);
    const label = document.createElement('div');
    label.className = 'vault-label';
    // Cracking in progress: the label turns into the alarm — red pulse on the
    // panel (CSS) + the risk spelled out below, so the player feels the +300
    // is on the line. No score or timer rule changes; focus is free.
    label.textContent = round.vaultSolved
      ? `🔒 VAULT WORD CRACKED: ${vault.word} ✓ +${VAULT_WORD_BONUS}`
      : round.vaultFocus
        ? `🔒 CRACKING THE VAULT WORD… +${VAULT_WORD_BONUS} ON THE LINE`
        : `🔒 VAULT WORD · CRACK IT FOR +${VAULT_WORD_BONUS} BONUS`;
    panel.appendChild(label);
    if (!round.vaultSolved) {
      const tilesBox = document.createElement('div');
      tilesBox.className = 'vault-tiles';
      let slot = 0;
      for (let i = 0; i < vault.word.length; i += 1) {
        const letter = vault.word[i];
        if (vault.masked[i] === '_') {
          const state = vault.slots[slot];
          const isCurrent = round.vaultFocus && slot === vault.typed && state !== 'wrong';
          const shownLetter = state === 'wrong' ? round.lastGuess ?? letter : letter;
          tilesBox.appendChild(tile(shownLetter, state === 'empty' ? 'blank' : state, isCurrent));
          slot += 1;
        } else {
          tilesBox.appendChild(tile(letter, 'letter', false));
        }
      }
      panel.appendChild(tilesBox);
      const hint = document.createElement('div');
      hint.className = 'vault-hint';
      hint.innerHTML = `Hint: <b>${vault.hint}</b>`;
      panel.appendChild(hint);
      const foot = document.createElement('div');
      foot.className = 'vault-foot';
      foot.textContent = round.vaultFocus
        ? 'CRACKING… — one wrong vowel costs 3s and kills the Clean Getaway · press V to go back'
        : 'Press V or tap here to crack it — every vowel stolen';
      panel.appendChild(foot);
    }
  }

  function paintPlay(round) {
    const word = currentWord(round);
    el('play-round').textContent =
      `ROUND ${round.roundNumber} · THE THIEF STOLE ${word ? word.missing.length : 0} VOWEL${word && word.missing.length === 1 ? '' : 'S'}`;
    el('play-hint').innerHTML = word ? `Hint: <b>${word.hint}</b>` : '';
    paintTiles(round);
    paintDots(round);
    paintHud(round);
    paintFeedback(round);
    paintLoot(round);
    paintLockpick(round);
    paintVault(round);
  }

  function paintResults(round, best, isNewBest) {
    const solved = round.endReason === 'solved';
    el('results-badge').textContent = solved ? 'ROUND COMPLETE' : "TIME'S UP";
    el('results-title').textContent = solved ? 'THE VAULT IS YOURS!' : 'THE THIEF SLIPS AWAY…';
    el('results-score').textContent = String(round.score);
    el('results-sub').textContent =
      solved
        ? `Every word recovered in round ${round.roundNumber}. The crew is getting bolder — next round steals more.`
        : `You recovered ${round.wordsSolved.length} of ${round.words.length} words before the clock ran out.`;
    el('results-best').textContent = isNewBest ? `★ NEW BEST SCORE: ${best} ★` : `Best score: ${best}`;
    el('results-bonus').textContent = round.cleanGetaway
      ? `★ CLEAN GETAWAY — no misses this round: +${CLEAN_GETAWAY_BONUS} bonus ★`
      : '';
    const vaultLine = el('results-vault');
    vaultLine.textContent = round.vaultSolved
      ? `🔒 VAULT WORD CRACKED: ${round.vault.word} ✓ +${VAULT_WORD_BONUS} bonus`
      : `🔒 VAULT WORD: ${round.vault.word} ✗ — the +${VAULT_WORD_BONUS} stayed locked in the vault`;
    vaultLine.classList.toggle('missed', !round.vaultSolved);
    el('stat-words').textContent = `${round.wordsSolved.length} / ${round.words.length}`;
    el('stat-vowels').textContent = String(round.vowelsRecovered);
    el('stat-streak').textContent = `x${multiplierFor(round.bestStreak)} · ${round.bestStreak}`;
    const total = round.vowelsRecovered + round.vowelsMissed;
    el('stat-acc').textContent = total === 0 ? '—' : `${Math.round((round.vowelsRecovered / total) * 100)}%`;
    const list = el('solved-list');
    list.replaceChildren();
    for (const entry of round.words) {
      const li = document.createElement('li');
      const solvedWord = round.wordsSolved.includes(entry.word);
      li.className = solvedWord ? 'solved' : 'failed';
      const maskedSpan = document.createElement('span');
      maskedSpan.className = 'masked';
      maskedSpan.textContent = `${entry.masked} → `;
      li.appendChild(maskedSpan);
      li.appendChild(document.createTextNode(`${entry.word} ${solvedWord ? '✓' : '✗'}`));
      list.appendChild(li);
    }
  }

  return {
    show,
    paintPlay,
    paintResults,
    /** HUD-only repaint for the running clock: no tiles are rebuilt. */
    paintClock(round) {
      paintHud(round);
    },
    /** The menu's best-score line. */
    paintBest(best) {
      const line = el('menu-best');
      line.textContent = best > 0 ? `BEST SCORE: ${best}` : 'NO HEIST YET — YOUR FIRST SCORE AWAITS';
    },
    announce(message) {
      status.textContent = message;
    },
    /** Expose the vowel keys for the how-to footer (kept in one place). */
    vowelKeys: VOWELS,
  };
}
