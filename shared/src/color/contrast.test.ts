import { describe, expect, it } from 'vitest';
import { contrastRatio, contrastVerdict, parseHexColor, relativeLuminance } from './contrast.js';
import { DEFAULT_READER_PREFERENCES } from '../schemas/preferences.js';

describe('parseHexColor', () => {
  it('accepts six-digit hex with or without a hash', () => {
    expect(parseHexColor('#ff8800')).toEqual({ r: 255, g: 136, b: 0 });
    expect(parseHexColor('ff8800')).toEqual({ r: 255, g: 136, b: 0 });
  });

  it('rejects anything else', () => {
    expect(parseHexColor('#fff')).toBeNull();
    expect(parseHexColor('rebeccapurple')).toBeNull();
    expect(parseHexColor('')).toBeNull();
  });
});

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBeCloseTo(0, 5);
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 5);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21);
  });

  it('is 1 for identical colours', () => {
    expect(contrastRatio('#336699', '#336699')).toBe(1);
  });

  it('is order independent', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(contrastRatio('#ffffff', '#000000'));
  });

  it('computes mid-grey on white', () => {
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.5, 1);
  });

  it('returns null for an unparseable colour', () => {
    expect(contrastRatio('nope', '#ffffff')).toBeNull();
  });
});

describe('contrastVerdict', () => {
  it('grades against the WCAG thresholds', () => {
    expect(contrastVerdict('#000000', '#ffffff')).toBe('AAA');
    expect(contrastVerdict('#767676', '#ffffff')).toBe('AA');
    expect(contrastVerdict('#949494', '#ffffff')).toBe('AA_LARGE_ONLY');
    expect(contrastVerdict('#cccccc', '#ffffff')).toBe('FAIL');
    expect(contrastVerdict('not-a-colour', '#ffffff')).toBe('UNKNOWN');
  });

  /**
   * The app ships a default reading theme, so that theme must itself pass the
   * standard the settings screen holds the user to.
   */
  it('passes AA for the shipped default reader theme', () => {
    const { fgColor, bgColor } = DEFAULT_READER_PREFERENCES;
    const ratio = contrastRatio(fgColor, bgColor);

    expect(ratio).not.toBeNull();
    expect(ratio!).toBeGreaterThanOrEqual(4.5);
    expect(['AA', 'AAA']).toContain(contrastVerdict(fgColor, bgColor));
  });
});
