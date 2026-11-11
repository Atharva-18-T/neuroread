import { splitWordIntoSyllables } from '../text/syllables.js';

/**
 * Spelling practice.
 *
 * The reader hears a word and types it. Marking that is more delicate than
 * marking a multiple choice: "wrong" is useless feedback for someone who got
 * six letters out of seven right, and it is exactly the kind of flat judgement
 * this product is supposed to avoid.
 *
 * So an attempt is compared letter by letter, and the response says what was
 * close and where it went astray.
 */

export type SpellingVerdict = 'correct' | 'nearly' | 'incorrect';

export interface SpellingResult {
  verdict: SpellingVerdict;
  /** The target, split so the reader can see how it is built. */
  syllables: string[];
  /** Per-letter marks against the target, for showing the word back. */
  letters: Array<{ letter: string; typed: string | null; correct: boolean }>;
  /** One sentence of plain feedback. */
  message: string;
}

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

/** Levenshtein distance, used only to decide whether an attempt was close. */
export function letterDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (current[j - 1] ?? 0) + 1,
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }

  return previous[b.length] ?? 0;
}

export function checkSpelling(target: string, attempt: string): SpellingResult {
  const wanted = normalise(target);
  const typed = normalise(attempt);
  const syllables = splitWordIntoSyllables(target.trim());

  const letters = [...wanted].map((letter, index) => ({
    letter,
    typed: typed[index] ?? null,
    correct: typed[index] === letter,
  }));

  if (typed === wanted) {
    return {
      verdict: 'correct',
      syllables,
      letters,
      message: 'Spelled exactly right.',
    };
  }

  const distance = letterDistance(wanted, typed);

  // One or two letters out of a word of any length is "nearly". For a short
  // word, two wrong letters is most of it, so the allowance scales down.
  const allowance = wanted.length <= 4 ? 1 : 2;

  if (distance <= allowance) {
    const firstWrong = letters.find((entry) => !entry.correct);
    return {
      verdict: 'nearly',
      syllables,
      letters,
      message: firstWrong
        ? `Very close. Look at the "${firstWrong.letter}" — the rest is right.`
        : 'Very close. Check the ending.',
    };
  }

  return {
    verdict: 'incorrect',
    syllables,
    letters,
    message:
      syllables.length > 1
        ? `Not quite. Try it in parts: ${syllables.join('‐')}.`
        : 'Not quite. Listen once more and try again.',
  };
}

/**
 * The SM-2 grade for a spelling attempt.
 *
 * A near miss is treated as a pass with a low grade rather than a failure:
 * the word comes back soon, but the reader is not told they knew nothing.
 */
export function spellingQuality(verdict: SpellingVerdict, timeMs: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (verdict === 'correct') return timeMs <= 6_000 ? 5 : 4;
  if (verdict === 'nearly') return 3;
  return timeMs > 12_000 ? 0 : 1;
}
