import { splitSentences, splitWords } from '../text/readability.js';

/**
 * E3 — comprehension questions generated from the passage.
 *
 * The brief asks for comprehension questions but never says who writes them,
 * which would otherwise leave the practice module without content. Generating
 * them from what the reader is actually reading fills that hole and keeps
 * practice relevant.
 *
 * This is the mock provider's implementation: cloze questions, where a
 * content word is removed from a sentence and offered among distractors drawn
 * from the same passage. Distractors from the same text are much better than
 * random words — they are plausible, so the question tests comprehension
 * rather than vocabulary.
 */

// The shape is already defined by the API schema; this module produces it
// rather than declaring a second, drifting copy of it.
import type { GeneratedQuestion } from '../schemas/ai.js';

const STOP_WORDS = new Set([
  'the',
  'and',
  'that',
  'this',
  'with',
  'from',
  'they',
  'have',
  'been',
  'were',
  'what',
  'when',
  'where',
  'which',
  'their',
  'there',
  'then',
  'than',
  'into',
  'about',
  'would',
  'could',
  'should',
  'these',
  'those',
  'such',
  'some',
  'also',
  'because',
  'after',
  'before',
  'while',
  'being',
  'does',
  'each',
  'other',
]);

function contentWords(text: string): string[] {
  return splitWords(text)
    .map((word) => word.toLowerCase())
    .filter((word) => word.length >= 5 && !STOP_WORDS.has(word) && /^[a-z]+$/.test(word));
}

/**
 * Deterministic shuffle.
 *
 * Seeded rather than random so the same passage always produces the same
 * questions: a demo that changes under you between rehearsal and viva is worse
 * than one that is predictable, and a cached question must match what was
 * stored.
 */
function seededShuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let state = seed || 1;

  for (let i = out.length - 1; i > 0; i -= 1) {
    state = (state * 1664525 + 1013904223) % 4294967296;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function seedFrom(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 4294967296;
  }
  return hash;
}

export function generateQuestions(passage: string, count = 5): GeneratedQuestion[] {
  const sentences = splitSentences(passage).filter((s) => splitWords(s).length >= 8);
  const pool = [...new Set(contentWords(passage))];

  if (sentences.length === 0 || pool.length < 4) return [];

  const questions: GeneratedQuestion[] = [];
  const used = new Set<string>();
  const seed = seedFrom(passage);

  for (const sentence of sentences) {
    if (questions.length >= count) break;

    // The answer is the least common content word in the sentence: the one
    // that carries the most meaning and is least guessable from the rest.
    const candidates = contentWords(sentence).filter((word) => !used.has(word));
    if (candidates.length === 0) continue;

    const answer = candidates.reduce((longest, word) =>
      word.length > longest.length ? word : longest,
    );
    used.add(answer);

    const distractors = seededShuffle(
      pool.filter((word) => word !== answer && !sentence.toLowerCase().includes(word)),
      seed + questions.length,
    ).slice(0, 3);

    if (distractors.length < 3) continue;

    const options = seededShuffle([answer, ...distractors], seed + questions.length * 7);
    const prompt = sentence.replace(new RegExp(`\\b${answer}\\b`, 'i'), '………');

    questions.push({
      prompt: `Which word belongs in the gap? "${prompt.trim()}"`,
      options,
      correctIndex: options.indexOf(answer),
    });
  }

  return questions;
}

/**
 * Word-recognition exercises: a word from the reader's own text, offered among
 * words that look similar enough to be worth telling apart.
 */
export function similarWords(target: string, pool: string[], count = 3): string[] {
  const scored = pool
    .filter((word) => word !== target && Math.abs(word.length - target.length) <= 3)
    .map((word) => ({ word, distance: editDistance(target, word) }))
    .filter((entry) => entry.distance > 0 && entry.distance <= 4)
    .sort((a, b) => a.distance - b.distance);

  return scored.slice(0, count).map((entry) => entry.word);
}

export function editDistance(a: string, b: string): number {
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
