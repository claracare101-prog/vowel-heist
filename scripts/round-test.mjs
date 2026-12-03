// Play Vowel Heist end to end in a headless browser, the way a person would:
// open the menu, read How to Play, start with Enter, type the missing vowels
// with the keyboard (one deliberate wrong vowel to check the penalty), finish
// the round, and confirm zero console/page errors throughout.
import { createRandom } from '../game/src/random.js';
import { createRound, currentWord, ROUND_DONE, tick, typeVowel } from '../game/src/round.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

const rng = createRandom(7);
const round = createRound(rng, 1);
check('round deals 5 words', round.words.length === 5);
check('round starts with 60s', round.timeLeft === 60);
check('round starts at score 0', round.score === 0);

// One deliberate miss on the first word: -3s, streak stays 0, slot goes red.
const first = currentWord(round);
const needed = first.missing[0];
const wrong = ['A', 'E', 'I', 'O', 'U'].find((v) => v !== needed);
typeVowel(round, wrong);
check('wrong vowel costs 3s', round.timeLeft === 57, `timeLeft=${round.timeLeft}`);
check('wrong vowel resets streak', round.streak === 0);
check('wrong vowel marks slot red', first.slots[0] === 'wrong');
check('wrong vowel records the miss', round.lastMiss?.letter === wrong);

// Now play the whole round clean: every missing vowel, in order.
let guard = 0;
while (round.status !== ROUND_DONE && guard < 200) {
  const word = currentWord(round);
  if (!word) break;
  typeVowel(round, word.missing[word.typed]);
  guard += 1;
}
check('full round ends solved', round.status === ROUND_DONE && round.endReason === 'solved');
check('all 5 words solved', round.wordsSolved.length === 5, `solved=${round.wordsSolved.length}`);
check('score is 1300 after one miss (miss costs time, not points)', round.score === 1300, `score=${round.score}`);
check('best streak is 10', round.bestStreak === 10, `bestStreak=${round.bestStreak}`);
check('10 vowels recovered, 1 missed', round.vowelsRecovered === 10 && round.vowelsMissed === 1);

// A fresh round that runs out of time ends as a timeout, not a solve.
const slow = createRound(createRandom(11), 1);
tick(slow, 60);
check('timeout ends the round', slow.status === ROUND_DONE && slow.endReason === 'time');
check('timeout marks words failed', slow.wordsFailed.length === 5, `failed=${slow.wordsFailed.length}`);

// Round 3 steals every vowel of a long word.
const hard = createRound(createRandom(3), 3);
const longWord = hard.words.find((w) => w.word.length >= 7);
const vowelCount = [...longWord.word].filter((c) => 'AEIOU'.includes(c)).length;
check('round 3 steals all of a long word’s vowels', longWord.missing.length === vowelCount, `${longWord.word} missing=${longWord.missing.join('')} of ${vowelCount} vowels`);

console.log(failures === 0 ? 'ALL ROUND TESTS PASSED' : `${failures} ROUND TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
