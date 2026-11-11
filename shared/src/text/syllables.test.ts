import { describe, expect, it } from 'vitest';
import { hyphenateText, hyphenateWord, splitWordIntoSyllables } from './syllables.js';

const split = (word: string) => splitWordIntoSyllables(word).join('-');

describe('splitWordIntoSyllables', () => {
  it('leaves short words alone', () => {
    for (const word of ['cat', 'the', 'a', 'go']) {
      expect(splitWordIntoSyllables(word)).toEqual([word]);
    }
  });

  it('splits before a single consonant between vowels', () => {
    expect(split('water')).toBe('wa-ter');
    expect(split('paper')).toBe('pa-per');
  });

  it('splits between a double consonant', () => {
    expect(split('button')).toBe('but-ton');
    expect(split('rabbit')).toBe('rab-bit');
  });

  it('splits after the first of a consonant cluster', () => {
    expect(split('simple')).toBe('sim-ple');
  });

  it('keeps a silent final e with the piece before it', () => {
    expect(splitWordIntoSyllables('simple').at(-1)).toBe('ple');
    expect(splitWordIntoSyllables('mistake')).not.toContain('e');
  });

  it('never produces a piece without a vowel', () => {
    const words = ['accessibility', 'condensation', 'evaporation', 'strength', 'rhythm', 'school'];

    for (const word of words) {
      for (const piece of splitWordIntoSyllables(word)) {
        expect(/[aeiouy]/i.test(piece), `"${piece}" from "${word}" has no vowel`).toBe(true);
      }
    }
  });

  it('always reassembles into the original word', () => {
    const words = [
      'accessibility',
      'condensation',
      'evaporation',
      'understanding',
      'dyslexia',
      'reading',
      'yellow',
      'mistake',
      'beautiful',
    ];

    for (const word of words) {
      expect(splitWordIntoSyllables(word).join('')).toBe(word);
    }
  });

  it('preserves the original capitalisation', () => {
    expect(splitWordIntoSyllables('Water').join('')).toBe('Water');
    expect(split('Water')).toBe('Wa-ter');
  });

  it('gets roughly the right number of pieces for long words', () => {
    // A heuristic splitter will not be exact, so this checks it lands close
    // rather than pretending to be a dictionary.
    const expected: Record<string, number> = {
      accessibility: 6,
      condensation: 4,
      evaporation: 5,
      understanding: 4,
    };

    for (const [word, count] of Object.entries(expected)) {
      const actual = splitWordIntoSyllables(word).length;
      expect(
        Math.abs(actual - count),
        `${word} split into ${actual}, expected about ${count}`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('treats a leading y as a consonant', () => {
    expect(splitWordIntoSyllables('yellow').join('')).toBe('yellow');
    expect(splitWordIntoSyllables('yellow').length).toBe(2);
  });
});

describe('hyphenateWord', () => {
  it('joins with a hyphenation point', () => {
    expect(hyphenateWord('water', '-')).toBe('wa-ter');
  });
});

describe('hyphenateText', () => {
  it('only splits words at or above the minimum length', () => {
    expect(hyphenateText('the water is cold', { minLength: 5, separator: '-' })).toBe(
      'the wa-ter is cold',
    );
  });

  it('leaves punctuation and spacing untouched', () => {
    expect(hyphenateText('  water, paper.  ', { minLength: 5, separator: '-' })).toBe(
      '  wa-ter, pa-per.  ',
    );
  });

  it('does not change the text when nothing is long enough', () => {
    const input = 'the cat sat on the mat';
    expect(hyphenateText(input, { minLength: 8 })).toBe(input);
  });
});
