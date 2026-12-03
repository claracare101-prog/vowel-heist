// One-off seed search for the Vowel Heist round-3 streak shot: find a seed whose
// round-3 deal puts a 3-vowel word in the 5th (current) slot, after staging the
// real streak scene (one early miss, four words solved, one vowel into word 5).
// Uses the game's own modules, so the deal matches the browser exactly.
import { createRandom } from '../game/src/random.js';
import { createRound, currentWord, typeVowel } from '../game/src/round.js';
import { VOWELS } from '../game/src/config.js';

const VOWEL_SET = new Set(VOWELS);

function vowelCount(word) {
  return [...word].filter((ch) => VOWEL_SET.has(ch)).length;
}

function stageStreak(seed) {
  const rng = createRandom(seed);
  const round = createRound(rng, 3);
  const wrong = (r) => {
    const w = currentWord(r);
    const needed = w.missing[w.typed];
    return VOWELS.find((v) => v !== needed);
  };
  const solve = (r) => {
    const w = currentWord(r);
    if (!w) return;
    for (const v of w.missing) typeVowel(r, v);
  };
  typeVowel(round, wrong(round));
  solve(round); solve(round); solve(round); solve(round);
  const w = currentWord(round);
  if (w) typeVowel(round, w.missing[0]);
  return round;
}

const results = [];
for (let seed = 1; seed <= 300; seed += 1) {
  const round = stageStreak(seed);
  const w = currentWord(round);
  if (!w) continue;
  const missing = w.missing.length;
  const score = round.score;
  const streak = round.streak;
  const words = round.words.map((x) => x.word);
  results.push({ seed, word: w.word, missing, score, streak, words });
}

const best = results
  .filter((r) => r.missing >= 3)
  .sort((a, b) => (b.missing - a.missing) || (b.score - a.score) || (b.word.length - a.word.length));
console.log('seeds with 3+ vowels on the current word:', best.length);
for (const r of best.slice(0, 8)) {
  console.log(`seed=${r.seed} word=${r.word} missing=${r.missing} score=${r.score} streak=${r.streak} deal=${r.words.join(',')}`);
}
const seed7 = results.find((r) => r.seed === 7);
console.log('seed 7 (current):', JSON.stringify(seed7));
