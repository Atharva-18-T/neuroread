import type { Readability } from '../schemas/documents.js';

/**
 * E1 - readability measurement (plan section 9.1).
 *
 * This is what turns "the AI simplifies text" into a number the report can
 * defend: the same function runs on the original and on every simplified
 * version, so the grade-level reduction is measured rather than claimed.
 *
 * Syllable counting is the standard English vowel-group heuristic. It is
 * approximate by nature - "business" and "poem" are both counted wrongly - and
 * the report should say so. It is consistent, which is what matters for
 * comparing two versions of the same passage.
 */

const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'vs',
  'etc',
  'eg',
  'ie',
  'fig',
  'no',
  'approx',
]);

export function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length === 0) return 0;
  if (w.length <= 3) return 1;

  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return groups ? groups.length : 1;
}

export function splitWords(text: string): string[] {
  return text.split(/[^A-Za-z0-9'-]+/).filter((w) => /[A-Za-z0-9]/.test(w));
}

/**
 * Sentence splitting with an abbreviation guard, so "Dr. Khan arrived." counts
 * as one sentence rather than two. Shared with the speech chunker (9.3).
 */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let buffer = '';

  const tokens = text.split(/(\s+)/);
  for (const token of tokens) {
    buffer += token;

    const match = /([A-Za-z]+)[.!?]+["')\]]*\s*$/.exec(buffer);
    if (!match) continue;

    const lastWord = (match[1] ?? '').toLowerCase();
    const endsWithSingleDot = /[^.!?][.]["')\]]*\s*$/.test(buffer);

    // "Dr." or a single initial such as "A." does not end a sentence.
    if (endsWithSingleDot && (ABBREVIATIONS.has(lastWord) || lastWord.length === 1)) continue;

    const trimmed = buffer.trim();
    if (trimmed.length > 0) out.push(trimmed);
    buffer = '';
  }

  const tail = buffer.trim();
  if (tail.length > 0) out.push(tail);

  return out;
}

export interface TextStats {
  words: number;
  sentences: number;
  syllables: number;
  characters: number;
}

export function analyzeText(text: string): TextStats {
  const words = splitWords(text);
  const sentences = splitSentences(text);

  return {
    words: words.length,
    // A fragment with no terminator is still one sentence for scoring purposes.
    sentences: Math.max(sentences.length, words.length > 0 ? 1 : 0),
    syllables: words.reduce((sum, w) => sum + countSyllables(w), 0),
    characters: text.length,
  };
}

/**
 * Flesch Reading Ease and Flesch-Kincaid Grade Level.
 *
 *   FRE = 206.835 - 1.015 x (words/sentences) - 84.6 x (syllables/words)
 *   FK  =   0.39  x (words/sentences) + 11.8  x (syllables/words) - 15.59
 *
 * Empty text scores 0/0 rather than NaN, so a blank document cannot poison an
 * average on the progress screen.
 */
export function scoreReadability(text: string): Readability {
  const { words, sentences, syllables } = analyzeText(text);

  if (words === 0 || sentences === 0) {
    return { fleschReadingEase: 0, fleschKincaidGrade: 0 };
  }

  const wordsPerSentence = words / sentences;
  const syllablesPerWord = syllables / words;

  return {
    fleschReadingEase: round2(206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord),
    fleschKincaidGrade: round2(0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59),
  };
}

/** Plain-language band for the reader-facing badge. */
export function readingEaseLabel(fleschReadingEase: number): string {
  if (fleschReadingEase >= 90) return 'Very easy';
  if (fleschReadingEase >= 70) return 'Easy';
  if (fleschReadingEase >= 60) return 'Fairly easy';
  if (fleschReadingEase >= 50) return 'Medium';
  if (fleschReadingEase >= 30) return 'Difficult';
  return 'Very difficult';
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Flesch-Kincaid is a formula, not a bounded scale: a sentence long enough
 * will score 25, and "reading grade 25" is meaningless to a reader. The number
 * stays unclamped in the database, because that is the measurement, but
 * anything shown to a person is clamped to the range the scale was built for.
 */
export const MIN_DISPLAY_GRADE = 1;
export const MAX_DISPLAY_GRADE = 18;

export function gradeLabel(grade: number | null): string {
  if (grade === null) return 'not measured';
  const rounded = Math.round(grade);
  if (rounded > MAX_DISPLAY_GRADE) return `${MAX_DISPLAY_GRADE}+`;
  return String(Math.max(MIN_DISPLAY_GRADE, rounded));
}
