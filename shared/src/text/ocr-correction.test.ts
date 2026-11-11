import { describe, expect, it } from 'vitest';
import { candidatesFor, correctOcrText, wordErrorRate } from './ocr-correction.js';

const DICTIONARY = new Set([
  'the',
  'military',
  'modern',
  'reform',
  'and',
  'clear',
  'door',
  'was',
  'known',
  'for',
  'his',
  'interest',
  'world',
  'lo',
]);

describe('candidatesFor', () => {
  it('offers the rn to m repair', () => {
    expect(candidatesFor('rnilitary')).toContain('military');
  });

  it('offers the vv to w repair', () => {
    expect(candidatesFor('vvorld')).toContain('world');
  });

  it('offers zero to letter o', () => {
    expect(candidatesFor('d00r')).toContain('door');
  });

  it('offers nothing for a word with no confusable sequence', () => {
    expect(candidatesFor('reform')).toEqual([]);
  });
});

describe('correctOcrText', () => {
  it('corrects a word whose repair is a real word', () => {
    const result = correctOcrText('the rnilitary reform', DICTIONARY);

    expect(result.text).toBe('the military reform');
    expect(result.corrections).toHaveLength(1);
    expect(result.corrections[0]).toMatchObject({
      original: 'rnilitary',
      suggestion: 'military',
      confidence: 'corrected',
    });
  });

  it('leaves words that are already correct completely alone', () => {
    const input = 'the modern reform was known for his interest';
    expect(correctOcrText(input, DICTIONARY).text).toBe(input);
    expect(correctOcrText(input, DICTIONARY).corrections).toEqual([]);
  });

  it('flags a word it cannot repair rather than guessing', () => {
    const result = correctOcrText('the zqxwv reform', DICTIONARY);

    expect(result.text).toBe('the zqxwv reform');
    expect(result.corrections[0]).toMatchObject({ original: 'zqxwv', confidence: 'uncertain' });
  });

  it('keeps punctuation and spacing exactly as they were', () => {
    const result = correctOcrText('  the   rnilitary,  reform.  ', DICTIONARY);
    expect(result.text).toBe('  the   military,  reform.  ');
  });

  it('preserves capitalisation', () => {
    expect(correctOcrText('Rnilitary reform', DICTIONARY).text).toBe('Military reform');
    expect(correctOcrText('RNILITARY', DICTIONARY).text).toBe('MILITARY');
  });

  it('does not treat numbers as misread words', () => {
    const result = correctOcrText('the 1526 reform', DICTIONARY);
    expect(result.text).toContain('1526');
  });

  it('records an index for each correction, so the review screen can mark it', () => {
    const result = correctOcrText('the rnilitary zqxwv', DICTIONARY);
    expect(result.corrections.map((c) => c.index)).toEqual([1, 2]);
  });
});

describe('wordErrorRate', () => {
  it('is zero for an exact match', () => {
    expect(wordErrorRate('the cat sat', 'the cat sat')).toBe(0);
  });

  it('is one third when one word in three is wrong', () => {
    expect(wordErrorRate('the cat sat', 'the bat sat')).toBeCloseTo(1 / 3, 5);
  });

  it('ignores case', () => {
    expect(wordErrorRate('The Cat', 'the cat')).toBe(0);
  });

  it('does not punish every later word for one dropped word', () => {
    // A positional comparison would score this 3/4; an alignment scores 1/4.
    expect(wordErrorRate('the cat sat down', 'the sat down')).toBeCloseTo(0.25, 5);
  });

  it('falls after correction, which is the number the report quotes', () => {
    const truth = 'the military reform was known for his interest';
    const rawOcr = 'the rnilitary reform vvas known for his interest';

    const before = wordErrorRate(truth, rawOcr);
    const after = wordErrorRate(
      truth,
      correctOcrText(rawOcr, new Set([...DICTIONARY, 'was'])).text,
    );

    expect(before).toBeGreaterThan(0);
    expect(after).toBeLessThan(before);
    expect(after).toBe(0);
  });
});
