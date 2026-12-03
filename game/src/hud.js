// The heads-up display: score, timer bar, streak flame, word progress and round.
// One small module owns every HUD number so the renderer never recomputes them.
import { ROUND_SECONDS } from './config.js';
import { multiplierFor } from './round.js';

/** Whole seconds left, never below zero. */
export function secondsLeft(round) {
  return Math.max(0, Math.ceil(round.timeLeft));
}

/** Fraction of the round's time still on the clock (0..1), for the timer bar. */
export function timeFraction(round) {
  return Math.max(0, Math.min(1, round.timeLeft / ROUND_SECONDS));
}

/** The streak label: empty below the first step-up, "x2 · 5 in a row" above. */
export function streakLabel(round) {
  const mult = multiplierFor(round.streak);
  if (mult <= 1) return round.streak > 0 ? `${round.streak} in a row` : '';
  return `x${mult} · ${round.streak} in a row`;
}

/** "3 / 5" — the word the player is on, capped at the last word when done. */
export function wordProgress(round) {
  const shown = Math.min(round.wordIndex + 1, round.words.length);
  return `${shown} / ${round.words.length}`;
}

/** Timer colour: gold while comfortable, red when the thief is nearly away. */
export function timerClass(round) {
  return secondsLeft(round) <= 10 ? 'urgent' : 'calm';
}
