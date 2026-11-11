import { CONTRAST_AA_LARGE_TEXT, CONTRAST_AA_NORMAL_TEXT } from '../constants.js';

/**
 * E5 - WCAG contrast ratio (plan section 9.7).
 *
 * The reading-settings screen lets the user pick any foreground and background
 * colour. Showing the live ratio means the app can warn them when a
 * combination is unreadable instead of silently letting them build one - which
 * matters more here than in most apps, since the whole product is about
 * legibility.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function parseHexColor(hex: string): Rgb | null {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m?.[1]) return null;

  const value = Number.parseInt(m[1], 16);
  return {
    r: (value >> 16) & 0xff,
    g: (value >> 8) & 0xff,
    b: value & 0xff,
  };
}

/** WCAG 2.x relative luminance. */
export function relativeLuminance({ r, g, b }: Rgb): number {
  const channel = (raw: number): number => {
    const c = raw / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };

  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Ratio between 1 (identical) and 21 (black on white). */
export function contrastRatio(foreground: string, background: string): number | null {
  const fg = parseHexColor(foreground);
  const bg = parseHexColor(background);
  if (!fg || !bg) return null;

  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);

  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export type ContrastVerdict = 'AAA' | 'AA' | 'AA_LARGE_ONLY' | 'FAIL' | 'UNKNOWN';

export function contrastVerdict(foreground: string, background: string): ContrastVerdict {
  const ratio = contrastRatio(foreground, background);
  if (ratio === null) return 'UNKNOWN';
  if (ratio >= 7) return 'AAA';
  if (ratio >= CONTRAST_AA_NORMAL_TEXT) return 'AA';
  if (ratio >= CONTRAST_AA_LARGE_TEXT) return 'AA_LARGE_ONLY';
  return 'FAIL';
}

export function contrastMessage(verdict: ContrastVerdict): string {
  switch (verdict) {
    case 'AAA':
      return 'Excellent contrast.';
    case 'AA':
      return 'Good contrast at any text size.';
    case 'AA_LARGE_ONLY':
      return 'Only readable at larger text sizes. Try a darker text colour.';
    case 'FAIL':
      return 'Too low to read comfortably. Try a darker text or lighter background.';
    case 'UNKNOWN':
      return 'Pick a colour to see its contrast.';
  }
}
