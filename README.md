# Vowel Heist

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/claracare101-prog/vowel-heist/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/claracare101-prog/vowel-heist/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word game for make.fun's [Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) bounty.

**The vowel thief struck again.** Every word arrives with its vowels ripped out — `C_MPUT_R` is really `COMPUTER` — and you steal them back one letter at a time before the clock runs out.

## How to play

1. Each round shows a word with its vowels hidden, plus a hint for what it means.
2. Type the missing vowels in order, left to right — `A E I O U` on the keyboard, or click the vowel buttons.
3. Green: the vowel is stolen back (+10 points). Finish a word: +100 × streak multiplier and +4 seconds.
4. Red: wrong vowel, −3 seconds, streak gone. Streak ×2 at 4 in a row, ×3 at 8.
5. Five words, sixty seconds a round. Later rounds steal more vowels from longer words.

## Play it

Serve `game/` with any static server and open `index.html` — no install, no network:

```sh
node serve.ts
# open http://localhost:8080
```

## Structure

- `game/src/words.js` — the word bank (218 common English words, written for this game) and the vowel-stealing mask
- `game/src/round.js` — one round's rules: score, streak, timer, word flow
- `game/src/input.js` — keyboard and vowel-button input
- `game/src/render.js` — every screen, painted from state
- `game/src/hud.js` — the score, timer, streak and progress numbers
- `game/src/game.js` — the screen state machine and the round clock
- `game/src/shots.js` — the four staged screenshot scenes, played through the real rules
- `game/src/config.js` — tuning constants; `game/src/random.js` — seeded random

Screenshots live in `screenshots/` (cover first: how-to-play, round in progress, ×3 streak, round results). `scripts/capture.py` retakes them from the live game.

The original vowel smuggler in `game/art/thief.svg` wears a crooked red cap,
a violet coat and a domino mask; the sack spells A E I O U in hand-drawn paths.
The illustration appears in the real menu, instructions, play and results
screens. It needs no fonts, external assets or network requests. On narrower
windows it gives the word and controls the space. This v6.3 art revision keeps
the v6.2 round rules and screenshot scenes intact.

## License

MIT — see [LICENSE](LICENSE).
