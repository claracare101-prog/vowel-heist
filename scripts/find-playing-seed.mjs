// One-off seed search for the Vowel Heist round-1 playing shot: find a seed
// whose round-1 deal puts a RARE (new bank) 6-letter word in the 2nd slot,
// with every word stealing exactly 2 vowels (keeps the round-test 1300 math
// and the results shot's "10 vowels" intact), and at least 2 rare words in
// the round so the results list reads less generic. Uses the game's own
// modules, so the deal matches the browser exactly.
import { createRandom } from '../game/src/random.js';
import { createRound, currentWord, tick, typeVowel } from '../game/src/round.js';

const RARE = new Set([
  'VAULT', 'LOOT', 'HEIST', 'ONYX', 'JADE', 'OPAL', 'PEARL', 'RUBY',
  'IVORY', 'VIPER', 'COBRA', 'FALCON', 'YACHT', 'QUILL', 'JEWEL', 'TOPAZ',
  'AGATE', 'SIREN', 'HYDRA', 'LASER', 'BANDIT', 'ROBBER', 'OUTLAW',
  'JIGSAW', 'VOODOO', 'ZEPHYR', 'MERLIN', 'JASPER', 'VELVET', 'SPHINX',
  'KRAKEN', 'GOBLIN', 'PHOENIX', 'GRIFFIN', 'PEGASUS', 'UNICORN', 'MERMAID',
  'EMERALD', 'SAPPHIRE', 'MIDNIGHT', 'DISGUISE', 'PICKLOCK',
]);

function stagePlaying(seed) {
  const rng = createRandom(seed);
  const round = createRound(rng, 1);
  const solve = (r) => {
    const w = currentWord(r);
    if (!w) return;
    for (const v of w.missing) typeVowel(r, v);
  };
  solve(round);
  const w = currentWord(round);
  if (w) typeVowel(round, w.missing[0]);
  tick(round, 13);
  return round;
}

const results = [];
for (let seed = 1; seed <= 1000; seed += 1) {
  const round = stagePlaying(seed);
  const words = round.words.map((x) => x.word);
  // Every word must steal exactly 2 vowels (round-test 1300 math).
  if (!round.words.every((x) => x.missing.length === 2)) continue;
  const word2 = round.words[1];
  if (!RARE.has(word2.word)) continue;
  const rareCount = words.filter((w) => RARE.has(w)).length;
  if (rareCount < 2) continue;
  const avgLen = words.reduce((a, w) => a + w.length, 0) / words.length;
  results.push({
    seed, word2: word2.word, score: round.score, streak: round.streak,
    rareCount, avgLen, deal: words.join(','),
  });
}

results.sort((a, b) =>
  (b.word2.length - a.word2.length) || (b.rareCount - a.rareCount) ||
  (b.avgLen - a.avgLen) || (a.seed - b.seed));
console.log('qualifying seeds:', results.length);
for (const r of results.slice(0, 10)) {
  console.log(`seed=${r.seed} word2=${r.word2} score=${r.score} streak=${r.streak} rare=${r.rareCount} avgLen=${r.avgLen.toFixed(1)} deal=${r.deal}`);
}
const seed7 = results.find((r) => r.seed === 7);
console.log('seed 7 (old):', JSON.stringify(seed7 ?? null));
