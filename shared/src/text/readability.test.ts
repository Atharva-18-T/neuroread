import { describe, expect, it } from 'vitest';
import {
  analyzeText,
  countSyllables,
  readingEaseLabel,
  scoreReadability,
  splitSentences,
  splitWords,
} from './readability.js';

describe('countSyllables', () => {
  it('treats words of three letters or fewer as one syllable', () => {
    expect(countSyllables('the')).toBe(1);
    expect(countSyllables('cat')).toBe(1);
    expect(countSyllables('a')).toBe(1);
  });

  it('counts vowel groups in longer words', () => {
    expect(countSyllables('accessibility')).toBe(6);
    expect(countSyllables('reading')).toBe(2);
    expect(countSyllables('simplify')).toBe(3);
  });

  it('ignores a silent trailing e', () => {
    expect(countSyllables('simple')).toBe(2);
    expect(countSyllables('mistake')).toBe(2);
  });

  it('returns zero for text with no letters', () => {
    expect(countSyllables('123')).toBe(0);
    expect(countSyllables('')).toBe(0);
  });
});

describe('splitWords', () => {
  it('keeps hyphens and apostrophes inside words', () => {
    expect(splitWords("it's well-known")).toEqual(["it's", 'well-known']);
  });

  it('drops punctuation-only tokens', () => {
    expect(splitWords('Hello, world! -- ok')).toEqual(['Hello', 'world', 'ok']);
  });
});

describe('splitSentences', () => {
  it('splits on terminators', () => {
    expect(splitSentences('One. Two! Three?')).toEqual(['One.', 'Two!', 'Three?']);
  });

  it('does not split on a known abbreviation', () => {
    expect(splitSentences('Dr. Khan arrived. He was late.')).toEqual([
      'Dr. Khan arrived.',
      'He was late.',
    ]);
  });

  it('treats a fragment with no terminator as a sentence', () => {
    expect(splitSentences('no full stop here')).toEqual(['no full stop here']);
  });
});

describe('analyzeText', () => {
  it('counts words, sentences and syllables', () => {
    expect(analyzeText('The cat sat on the mat.')).toEqual({
      words: 6,
      sentences: 1,
      syllables: 6,
      characters: 23,
    });
  });

  it('reports zeroes for empty text', () => {
    expect(analyzeText('')).toEqual({ words: 0, sentences: 0, syllables: 0, characters: 0 });
  });
});

describe('scoreReadability', () => {
  // 6 words, 1 sentence, 6 syllables:
  //   FRE = 206.835 - 1.015(6) - 84.6(1)  = 116.145
  //   FK  = 0.39(6) + 11.8(1) - 15.59     = -1.45
  it('applies the Flesch formulas', () => {
    const score = scoreReadability('The cat sat on the mat.');
    expect(score.fleschReadingEase).toBeCloseTo(116.15, 1);
    expect(score.fleschKincaidGrade).toBeCloseTo(-1.45, 2);
  });

  it('scores a dense sentence as much harder than a simple one', () => {
    const simple = scoreReadability('The dog ran fast. It was fun.');
    const dense = scoreReadability(
      'Notwithstanding the aforementioned considerations, the committee ' +
        'determined that implementation of the recommended accessibility ' +
        'modifications necessitated substantial additional appropriations.',
    );

    expect(dense.fleschKincaidGrade).toBeGreaterThan(simple.fleschKincaidGrade);
    expect(dense.fleschReadingEase).toBeLessThan(simple.fleschReadingEase);
  });

  it('returns zeroes rather than NaN for empty text', () => {
    expect(scoreReadability('   ')).toEqual({ fleschReadingEase: 0, fleschKincaidGrade: 0 });
  });
});

describe('readingEaseLabel', () => {
  it('bands the score into plain language', () => {
    expect(readingEaseLabel(95)).toBe('Very easy');
    expect(readingEaseLabel(65)).toBe('Fairly easy');
    expect(readingEaseLabel(10)).toBe('Very difficult');
  });
});
