/**
 * E9 — OCR post-correction (plan section 9.6).
 *
 * Reading text off a photograph produces a predictable family of mistakes:
 * `rn` read as `m`, `cl` as `d`, zero as the letter O. This pass fixes the
 * ones it is confident about and flags the rest for the reader to check,
 * rather than silently guessing — the review screen exists precisely because
 * a silent wrong guess is worse than a visible uncertain one.
 *
 * Word error rate before and after this pass, over a fixed set of scanned
 * images, is one of the measured numbers for the report's results chapter.
 */

/** Confusable substitutions, as (wrong, right) applied to a whole word. */
const CONFUSIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/rn/g, 'm'],
  [/vv/g, 'w'],
  [/cl/g, 'd'],
  [/\|/g, 'l'],
  [/0/g, 'o'],
  [/1/g, 'l'],
  [/5/g, 's'],
  [/8/g, 'B'],
];

export type CorrectionConfidence = 'corrected' | 'uncertain';

export interface WordCorrection {
  /** Index of the word in the token stream, for highlighting in the review screen. */
  index: number;
  original: string;
  suggestion: string;
  confidence: CorrectionConfidence;
}

export interface CorrectionResult {
  text: string;
  corrections: WordCorrection[];
}

function stripPunctuation(word: string): { core: string; prefix: string; suffix: string } {
  const match = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(word);
  return { prefix: match?.[1] ?? '', core: match?.[2] ?? word, suffix: match?.[3] ?? '' };
}

function matchCase(source: string, replacement: string): string {
  if (source === source.toUpperCase() && source !== source.toLowerCase()) {
    return replacement.toUpperCase();
  }
  if (source[0] && source[0] === source[0].toUpperCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/** Candidate repairs for one word, best first. */
export function candidatesFor(word: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const lower = word.toLowerCase();

  for (const [pattern, replacement] of CONFUSIONS) {
    if (!pattern.test(lower)) {
      pattern.lastIndex = 0;
      continue;
    }
    pattern.lastIndex = 0;

    const candidate = lower.replace(pattern, replacement);
    if (candidate !== lower && !seen.has(candidate)) {
      seen.add(candidate);
      out.push(candidate);
    }
  }

  return out;
}

/**
 * Corrects a block of OCR output against a dictionary.
 *
 * A word already in the dictionary is left alone. A word that is not, but
 * whose repaired form is, is corrected with confidence. A word that is in
 * neither is left as it is and flagged, because the reader can see the page
 * and we cannot.
 */
export function correctOcrText(text: string, dictionary: ReadonlySet<string>): CorrectionResult {
  const tokens = text.split(/(\s+)/);
  const corrections: WordCorrection[] = [];
  let wordIndex = -1;

  const corrected = tokens.map((token) => {
    if (/^\s*$/.test(token) || token === '') return token;

    wordIndex += 1;
    const { prefix, core, suffix } = stripPunctuation(token);
    if (core.length < 2) return token;

    const lower = core.toLowerCase();
    if (dictionary.has(lower)) return token;

    // Pure numbers are data, not misread words.
    if (/^\p{N}+$/u.test(core)) return token;

    for (const candidate of candidatesFor(core)) {
      if (dictionary.has(candidate)) {
        corrections.push({
          index: wordIndex,
          original: core,
          suggestion: candidate,
          confidence: 'corrected',
        });
        return prefix + matchCase(core, candidate) + suffix;
      }
    }

    corrections.push({
      index: wordIndex,
      original: core,
      suggestion: core,
      confidence: 'uncertain',
    });
    return token;
  });

  return { text: corrected.join(''), corrections };
}

/**
 * Word error rate: the share of words that differ from the reference.
 *
 * A length-aware comparison rather than a positional one, so a single dropped
 * word does not score every word after it as wrong. This is the measure
 * reported before and after correction.
 */
export function wordErrorRate(reference: string, hypothesis: string): number {
  const ref = reference.toLowerCase().split(/\s+/).filter(Boolean);
  const hyp = hypothesis.toLowerCase().split(/\s+/).filter(Boolean);

  if (ref.length === 0) return hyp.length === 0 ? 0 : 1;

  // Levenshtein over words, one row at a time.
  let previous = Array.from({ length: hyp.length + 1 }, (_, i) => i);

  for (let i = 1; i <= ref.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= hyp.length; j += 1) {
      const cost = ref[i - 1] === hyp[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (current[j - 1] ?? 0) + 1,
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }

  return (previous[hyp.length] ?? 0) / ref.length;
}
